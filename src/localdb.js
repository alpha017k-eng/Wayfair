/* ============================================================
   Heritage Wood Market — local data layer (localStorage "database")

   This replaces the Firebase Auth / Firestore / Cloud Functions / Storage
   stack from the previous version of this app with a single flat
   key-value store backed by the browser's localStorage — no server,
   no account, no npm install required. Every "collection" (products,
   sellers, customers, orders, wallets, chat, notifications...) is just
   a JSON blob under its own key, exactly like the original pre-Firebase
   prototype this app started as (see the old MIGRATION_PLAN.md for the
   full history) — restored here on purpose, because for a demo store
   that only ever runs in one visitor's own browser, a client-side
   "trust model" (like AuraStore's) is the right level of complexity:
   there is no second party to defraud.

   Load this file BEFORE src/legacy-ui.js — everything below is declared
   at top level (no module wrapper) so legacy-ui.js can reference these
   names directly as globals, the same way every classic <script> tag on
   a page shares one global scope.

   SECURITY, going into a real deploy:
   - No admin password ships with this app. #admin shows a one-time
     "create admin account" form (setupAdminSvc) instead of a default
     login on a fresh store — see the ADMIN GATE section of
     src/legacy-ui.js. The old shipped admin/admin123 default is gone.
   - Every function below that changes or reads something only admin (or
     only that specific seller) should touch checks session/role itself
     — HWM_requireAdmin() below, or an explicit session.id comparison —
     rather than trusting that the UI only ever calls it from an
     admin-gated screen. That's what stops a signed-in customer/seller
     from calling e.g. adminAdjustWalletSvc or callSetSellerVerification
     straight from devtools and granting themselves admin-level effects.
   - The honest limit of all that: this is still a pure static frontend.
     Every function's source, and this whole trust model, is fully
     visible and editable from the browser's devtools — nothing running
     only in a visitor's own browser can stop that visitor from reading
     their own localStorage or calling `session = {role:'admin',...}`
     directly. Right now that only ever affects that visitor's own local
     copy of the store (localStorage is per-browser, there's no shared
     backend yet — see the note above), so there's no one else's data to
     protect. Real enforcement — the kind that matters once this store
     has real, shared, multi-visitor data — has to live somewhere a
     visitor's browser can't edit: that's what Firebase Auth + Firestore
     Security Rules are for. The role checks in this file are written to
     be a straight copy into that ruleset when this gets wired up, not a
     replacement for it.
============================================================ */

/* ---- tiny reactive core: every write fans out to whoever is listening
   (chat panels, notification bells, the current view's re-render hook),
   batched onto one microtask so a loop of many writes (e.g. bulk import,
   catalog seeding) only triggers one re-render instead of hundreds. ---- */
const HWM_listeners = new Set();
let HWM_changeScheduled = false;
function HWM_emitChange(){
  if(HWM_changeScheduled) return;
  HWM_changeScheduled = true;
  Promise.resolve().then(()=>{
    HWM_changeScheduled = false;
    HWM_listeners.forEach(fn=>{ try{ fn(); }catch(e){ console.error(e); } });
  });
}
function HWM_onChange(fn){ HWM_listeners.add(fn); return ()=> HWM_listeners.delete(fn); }
// Registers a "watch": onChange(compute()) fires once on the next microtask
// (never synchronously — a caller that reacts to onChange by registering
// another watch, e.g. a nav-badge render that re-arms a chat-meta listener,
// would otherwise recurse infinitely before the registration ever returns)
// and again every time the store changes thereafter.
function HWM_watch(compute, onChange){
  Promise.resolve().then(()=> onChange(compute()));
  return HWM_onChange(()=> onChange(compute()));
}
// Other browser tabs writing to the same localStorage (e.g. this store open
// in two windows at once) fire a native 'storage' event — piggyback on it so
// every open tab stays live, not just the one that made the change.
window.addEventListener('storage', (e)=>{ if(e.key && e.key.indexOf(HWM_NS)===0) HWM_emitChange(); });

/* ---- flat key/value store, namespaced in localStorage ---- */
const HWM_NS = 'hwm_db::';
const S = {
  get(key){
    try{ const v = localStorage.getItem(HWM_NS+key); return v ? JSON.parse(v) : null; }
    catch(e){ return null; }
  },
  set(key, val){
    try{
      localStorage.setItem(HWM_NS+key, JSON.stringify(val));
      HWM_emitChange();
      return true;
    }catch(e){
      console.error('[localdb] localStorage write failed — storage may be full.', e);
      return false;
    }
  },
  del(key){
    try{ localStorage.removeItem(HWM_NS+key); }catch(e){ /* ignore */ }
    HWM_emitChange();
    return true;
  },
  // every stored key that starts with `prefix`, stripped of our namespace
  list(prefix){
    const out = [];
    for(let i=0;i<localStorage.length;i++){
      const k = localStorage.key(i);
      if(!k || k.indexOf(HWM_NS)!==0) continue;
      const shortKey = k.slice(HWM_NS.length);
      if(shortKey.indexOf(prefix)===0) out.push(shortKey);
    }
    return out;
  }
};
function getAll(prefix){ return S.list(prefix).map(k=>S.get(k)).filter(Boolean); }
const uid = (p)=> p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,7);

/* ---- per-device cart (unchanged concept from before: never shared, never synced) ---- */
const LOCAL_PREFIX = 'hwm_local::';
const Local = {
  get(key){ try{ const v = localStorage.getItem(LOCAL_PREFIX+key); return v ? JSON.parse(v) : null; }catch(e){ return null; } },
  set(key, val){ try{ localStorage.setItem(LOCAL_PREFIX+key, JSON.stringify(val)); return true; }catch(e){ return null; } },
  del(key){ try{ localStorage.removeItem(LOCAL_PREFIX+key); return true; }catch(e){ return null; } }
};

/* ---- passwords are stored in plain text on purpose, matching this app's
   original pre-Firebase design (see MIGRATION_PLAN.md's own audit of it) —
   the seller/admin account screens further down this file already read and
   compare these fields directly (currentSeller.password, admin_creds.password),
   so hashing here would just break those existing screens for no real
   security gain in a demo that only ever runs in one visitor's own browser. ---- */

/* ============================================================
   AUTH — replaces src/services/auth.js + Firebase Auth entirely.
   Session lives in-memory + localStorage; "role" is derived from
   which record the signed-in id belongs to (see resolveRole below).
============================================================ */
const SESSION_KEY = 'hwm_session';
let session = (function(){
  try{ const raw = localStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) : null; }catch(e){ return null; }
})();
const HWM_authListeners = new Set();
function onAuthChange(cb){
  HWM_authListeners.add(cb);
  cb({ user: session ? { uid: session.id } : null, role: session ? session.role : null });
  return ()=> HWM_authListeners.delete(cb);
}
function HWM_notifyAuth(){
  try{ if(session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY); }catch(e){}
  HWM_authListeners.forEach(cb=> cb({ user: session ? { uid: session.id } : null, role: session ? session.role : null }));
  HWM_emitChange();
}
function getCurrentUser(){ return session ? { uid: session.id } : null; }
function getCurrentRole(){ return session ? session.role : null; }
function clearSession(){ authLogout(); }
// True for ANY signed-in seller account regardless of verification status —
// including a pending/rejected/frozen seller, who is signed in with
// session.role:'customer' under the hood (see authLogin) purely so they can
// reach Seller Support before being verified. That's a login mechanism, not
// a real shopper: this is the one true test of "is this actually a seller",
// used everywhere the site must not treat a seller account as a buyer too
// (topbar, customer presence/geo stamping, cart/checkout/My-Account access).
function isSellerAccount(){
  if(!session) return false;
  const rec = S.get(session.id);
  return !!(rec && rec.role==='seller');
}

function HWM_authError(message, code){ const e = new Error(message); e.code = code; return e; }
function HWM_emailTaken(email){
  const e = String(email||'').toLowerCase();
  return getAll('seller').some(s=>(s.email||'').toLowerCase()===e) ||
         getAll('customer').some(c=>(c.email||'').toLowerCase()===e);
}

async function fetchMyProfile(){
  if(!session) return null;
  return S.get(session.id);
}

async function signUpCustomer({ email, password, name, phone, country, city }){
  if(!email || !password || !name) throw HWM_authError('Name, email and password are required.', 'auth/invalid-argument');
  if(HWM_emailTaken(email)) throw HWM_authError('An account with this email already exists.', 'auth/email-already-in-use');
  if(String(password).length < 6) throw HWM_authError('Password must be at least 6 characters.', 'auth/weak-password');
  const id = uid('customer');
  const customer = {
    id, role:'customer', name, email: String(email).toLowerCase(), phone: phone||'',
    country: country||'', city: city||'', password, createdAt: Date.now(),
  };
  S.set(id, customer);
  session = { role:'customer', id };
  HWM_notifyAuth();
  return { uid: id };
}

async function signUpSeller({ email, password, shopName, name, phone }){
  if(!email || !password || !name || !shopName) throw HWM_authError('Name, shop name, email and password are required.', 'auth/invalid-argument');
  if(HWM_emailTaken(email)) throw HWM_authError('An account with this email already exists.', 'auth/email-already-in-use');
  if(String(password).length < 6) throw HWM_authError('Password must be at least 6 characters.', 'auth/weak-password');
  const id = uid('seller');
  const seller = {
    id, role:'seller', name, email: String(email).toLowerCase(), phone: phone||'', shopName,
    password, referral:'', status:'pending', verified:false,
    creditScore:500, rating:0, walletAvailable:0, walletHistory:[], visitorCount:0,
    adminSeen:false, createdAt: Date.now(),
    // Profit-share ratio (%), decided by admin at verification and editable any
    // time after from the seller's admin detail panel — starts at the store
    // default until admin sets one explicitly (see HWM_sellerProfitRatio /
    // adminSetSellerProfitRatioSvc below).
    profitRatioPct: HWM_PROFIT_RATIO*100,
  };
  S.set(id, seller);
  // Signed in immediately as a plain shopper while the application is reviewed —
  // mirrors the previous Firebase-Auth-account-created-at-signup behavior.
  session = { role:'customer', id };
  HWM_notifyAuth();
  return { uid: id };
}

async function authLogin({ email, password }){
  const emailLc = String(email||'').trim().toLowerCase();
  if(!emailLc || !password) throw HWM_authError('Email and password are required.', 'auth/invalid-credential');

  // 1) admin — no shipped default credential. Until someone completes the
  // #admin first-run "create admin account" form (setupAdminSvc below),
  // admin_creds simply doesn't exist and this branch never matches, same as
  // any other wrong login.
  const creds = S.get('admin_creds');
  if(creds && emailLc === String(creds.username||'').toLowerCase() && password === creds.password){
    session = { role:'admin', id:'admin' };
    HWM_notifyAuth();
    return { uid:'admin' };
  }
  // 2) seller (role granted only once verified — a pending/rejected/frozen
  //    seller can still "log in" as a plain shopper, same as right after signup)
  const seller = getAll('seller').find(s=> (s.email||'').toLowerCase()===emailLc);
  if(seller){
    if(password !== seller.password) throw HWM_authError('Incorrect email or password.', 'auth/invalid-credential');
    session = { role: seller.status==='verified' ? 'seller' : 'customer', id: seller.id };
    HWM_notifyAuth();
    return { uid: seller.id };
  }
  // 3) customer
  const customer = getAll('customer').find(c=> (c.email||'').toLowerCase()===emailLc);
  if(customer){
    if(password !== customer.password) throw HWM_authError('Incorrect email or password.', 'auth/invalid-credential');
    session = { role:'customer', id: customer.id };
    HWM_notifyAuth();
    return { uid: customer.id };
  }
  throw HWM_authError('No account found with this email.', 'auth/user-not-found');
}

async function authLogout(){
  session = null;
  HWM_notifyAuth();
}

async function resetPassword(){
  throw HWM_authError('Password reset isn’t available in this offline demo — contact Support instead.', 'auth/unsupported');
}

/* ---- one-time admin account creation — replaces the old shipped
   admin/admin123 default. The #admin gate (src/legacy-ui.js) shows this
   setup form instead of a login form whenever admin_creds doesn't exist
   yet, so the store owner — not a public README — is the one who sets the
   real admin password, on whichever browser gets to #admin first. Once
   admin_creds exists, this always fails (setup is a one-time action). ---- */
async function setupAdminSvc({ username, password }){
  if(S.get('admin_creds')) throw HWM_fail('An admin account already exists for this store.', 'already-exists');
  const uname = String(username||'').trim();
  if(!uname) throw HWM_authError('Choose a username.', 'auth/invalid-argument');
  if(String(password||'').length < 8) throw HWM_authError('Password must be at least 8 characters.', 'auth/weak-password');
  S.set('admin_creds', { username: uname, password: String(password) });
  session = { role:'admin', id:'admin' };
  HWM_notifyAuth();
  return { uid:'admin' };
}

/* ============================================================
   ORDERS — replaces src/services/orders.js + the Cloud Functions in
   functions/index.js (placeOrder / assignOrderToSeller / updateOrderStatus).
   All the same business rules (server-authoritative price, atomic stock
   check, wallet credit exactly once) run here instead — synchronously,
   since there's no second client that could race it.

   Status flow: unassigned -> pending (assigned to a seller) -> pick ->
   on-the-way -> completed, or cancelled at any point before completed.
   (Matches the seller/admin dashboards' own labels — "pending" is the
   assigned-but-not-yet-picked step, not the pre-assignment state.)
   pending -> pick is the one transition a seller can trigger themselves —
   it holds the order's actual amount from their wallet (see the escrow
   block inside updateOrderStatusSvc below). Every other transition
   (pick -> on-the-way -> completed, or -> cancelled from any
   not-yet-completed status) is admin-only.
============================================================ */
const HWM_PROFIT_RATIO = 0.25; // seller keeps 25% of order total — matches every "(25%)" label in the dashboards

function HWM_fail(message, code){ return HWM_authError(message, code); }
// Every admin-only service function below calls this first. It's the same
// shape a Firestore security rule / Cloud Function auth check will take once
// this app is wired up to Firebase — keeping it centralized here means that
// port is a straight copy, not a rediscovery of which functions needed it.
function HWM_requireAdmin(){
  if(!session || session.role!=='admin') throw HWM_fail('Admin access required.', 'permission-denied');
}
// Per-seller profit share: falls back to the store default (HWM_PROFIT_RATIO)
// for any seller record created before this feature existed, or with no
// override set. Returns a 0..1 fraction (profitRatioPct is stored as 0..100).
function HWM_sellerProfitRatio(seller){
  const pct = seller && Number.isFinite(seller.profitRatioPct) ? seller.profitRatioPct : HWM_PROFIT_RATIO*100;
  return Math.max(0, Math.min(100, pct)) / 100;
}
// Admin sets (or updates) one seller's profit-share ratio — first decided
// when the seller is verified, changeable at any time after from the same
// seller-detail panel. Only future orders are affected: orders already
// completed keep the sellerEarning they were credited with, and any order
// already assigned to this seller but not yet completed keeps the ratio
// that was in effect when it was assigned (matches how a real payout
// agreement would work — a rate change doesn't retroactively rewrite money
// already in flight).
async function adminSetSellerProfitRatioSvc(sellerId, pct){
  HWM_requireAdmin();
  const seller = S.get(sellerId);
  if(!seller || seller.role!=='seller') throw HWM_fail('Seller not found.', 'not-found');
  const n = Number(pct);
  if(!Number.isFinite(n) || n<0 || n>100) throw HWM_fail('Profit share must be a number between 0 and 100.', 'invalid-argument');
  seller.profitRatioPct = Math.round(n*10)/10; // one decimal place is plenty
  S.set(sellerId, seller);
  return { ok:true, profitRatioPct: seller.profitRatioPct };
}

async function placeOrderSvc({ cart, name, address, country, city, phone, payment }){
  if(!session || session.role!=='customer') throw HWM_fail('Please log in again to place this order.', 'unauthenticated');
  if(!Array.isArray(cart) || !cart.length) throw HWM_fail('Your cart is empty.', 'invalid-argument');
  if(!address || !country || !city || !phone || !name) throw HWM_fail('Delivery details are incomplete.', 'invalid-argument');

  const items = [];
  let total = 0;
  // server-authoritative price/stock check — the client's cart total is a preview only
  for(const line of cart){
    const p = S.get(line.productId);
    if(!p) throw HWM_fail('One of the items in your cart is no longer available.', 'not-found');
    const qty = Number(line.qty);
    if(!Number.isInteger(qty) || qty<=0) throw HWM_fail('Invalid quantity.', 'invalid-argument');
    if((p.stock||0) < qty) throw HWM_fail(`Only ${p.stock||0} left of ${p.name} — please update your cart.`, 'failed-precondition');
    total += p.price*qty;
    items.push({ productId:p.id, name:p.name, price:p.price, qty, sellerId:p.sellerId||null });
  }
  // decrement stock atomically (single-threaded JS — no race to guard against here)
  for(const line of cart){
    const p = S.get(line.productId);
    p.stock = Math.max(0, (p.stock||0) - Number(line.qty));
    S.set(p.id, p);
  }
  // No seller is known yet at creation time, so this is a placeholder at the
  // store default ratio — assignOrderToSellerSvc recomputes it against the
  // specific seller's own ratio once one is assigned.
  const sellerEarning = Math.round(total * HWM_PROFIT_RATIO);
  const orderId = uid('order');
  const order = {
    id: orderId, customerId: session.id, customerName: name, address, country, city, phone,
    payment: payment||'cod', total, sellerEarning, sellerProfitRatioPct: HWM_PROFIT_RATIO*100, status:'unassigned',
    assignedSellerId:null, assignedSellerName:null, walletCredited:false,
    items, itemCount: items.length, createdAt: Date.now(),
  };
  S.set(orderId, order);
  return { ok:true, orderId };
}

async function assignOrderToSellerSvc(orderId, sellerId){
  HWM_requireAdmin();
  const order = S.get(orderId);
  if(!order) throw HWM_fail('Order not found.', 'not-found');
  const seller = S.get(sellerId);
  if(!seller || seller.status!=='verified') throw HWM_fail('Seller is not active.', 'failed-precondition');
  if(order.status!=='unassigned') throw HWM_fail('Order is already assigned.', 'failed-precondition');
  order.status = 'pending';
  order.assignedSellerId = sellerId;
  order.assignedSellerName = seller.shopName;
  // sellerEarning was only a placeholder (store default ratio) at order-creation
  // time, since no seller was known yet — recompute it now against this
  // specific seller's own profit-share ratio, and remember that ratio on the
  // order so every later screen (order card, order detail, payouts table)
  // can show the real percentage instead of a hardcoded one.
  const ratio = HWM_sellerProfitRatio(seller);
  order.sellerProfitRatioPct = Math.round(ratio*1000)/10;
  order.sellerEarning = Math.round(order.total * ratio);
  S.set(orderId, order);
  const notifId = uid('notif');
  S.set(notifId, {
    id: notifId, userId: sellerId, type:'order_assigned',
    message: `Order ${orderId} ($${Number(order.total).toLocaleString()}) — ${order.items.map(i=>i.name+' ×'+i.qty).join(', ')}`,
    read:false, createdAt: Date.now(),
  });
  return { ok:true };
}

const HWM_SELLER_ALLOWED_NEXT = { pending:['pick'] };
async function updateOrderStatusSvc(orderId, newStatus){
  if(!session) throw HWM_fail('You must be signed in.', 'unauthenticated');
  const order = S.get(orderId);
  if(!order) throw HWM_fail('Order not found.', 'not-found');
  const role = session.role;
  if(role==='seller'){
    if(order.assignedSellerId !== session.id) throw HWM_fail('Not your order.', 'permission-denied');
    const allowed = HWM_SELLER_ALLOWED_NEXT[order.status] || [];
    if(!allowed.includes(newStatus)) throw HWM_fail(`Cannot move order from ${order.status} to ${newStatus}.`, 'failed-precondition');
  } else if(role!=='admin'){
    throw HWM_fail('Not allowed to change order status.', 'permission-denied');
  }

  // A seller marking an order "picked" pays the order's actual amount out of
  // their own wallet — held as escrow while the order is picked/on-the-way,
  // released back (plus their profit share) when admin marks it completed, or
  // refunded in full if admin cancels it instead. Same mechanics the "direct
  // sell" flow already uses (see confirmDirectSellBtn in legacy-ui.js), now
  // applied uniformly so every order — not just direct sales — follows the
  // "seller pays to pick, admin controls everything after" rule.
  if(newStatus==='pick' && order.status==='pending' && !order.escrowAmount){
    const seller = S.get(order.assignedSellerId);
    if(!seller) throw HWM_fail('Seller not found.', 'not-found');
    const needed = order.total || 0;
    if((seller.walletAvailable||0) < needed){
      throw HWM_fail(`Insufficient balance — you need $${needed.toLocaleString()} available to pick this order (you currently have $${(seller.walletAvailable||0).toLocaleString()}).`, 'failed-precondition');
    }
    seller.walletAvailable -= needed;
    seller.walletHistory = (seller.walletHistory||[]).concat([{ type:'order_hold', orderId, amount:-needed, at:Date.now(), note:'Order marked picked — held from wallet' }]);
    S.set(seller.id, seller);
    order.escrowAmount = needed;
  }

  order.status = newStatus;
  if(newStatus==='completed' && !order.walletCredited && order.assignedSellerId){
    const seller = S.get(order.assignedSellerId);
    if(seller){
      // Release whatever was held (escrowAmount — 0 for older orders that never
      // held anything) plus the seller's profit share, exactly once per order.
      const credit = (order.escrowAmount||0) + (order.sellerEarning||0);
      seller.walletAvailable = (seller.walletAvailable||0) + credit;
      seller.walletHistory = (seller.walletHistory||[]).concat([{ type:'order', orderId, amount:credit, at:Date.now() }]);
      S.set(seller.id, seller);
      order.walletCredited = true;
    }
  } else if(newStatus==='cancelled' && !order.walletCredited && order.escrowAmount && order.assignedSellerId){
    const seller = S.get(order.assignedSellerId);
    if(seller){
      // No sale happened, so only the held principal comes back — no profit share.
      const refund = order.escrowAmount;
      seller.walletAvailable = (seller.walletAvailable||0) + refund;
      seller.walletHistory = (seller.walletHistory||[]).concat([{ type:'refund', orderId, amount:refund, at:Date.now(), note:'Order cancelled — held funds returned' }]);
      S.set(seller.id, seller);
      order.walletCredited = true; // marks this order's wallet settlement as done — no further hold/credit applies
    }
  }
  S.set(orderId, order);
  return { ok:true, newStatus };
}

/* ============================================================
   WALLET — replaces src/services/wallet.js + the wallet-touching
   Cloud Functions. Balances live denormalized on the seller record
   itself (seller.walletAvailable), same field every dashboard table
   already reads; walletHistory is that seller's own ledger.
============================================================ */
async function adminAdjustWalletSvc(sellerId, amount, note){
  HWM_requireAdmin();
  const seller = S.get(sellerId);
  if(!seller) throw HWM_fail('Seller not found.', 'not-found');
  const amt = Number(amount);
  if(!amt) throw HWM_fail('A non-zero amount is required.', 'invalid-argument');
  const resulting = (seller.walletAvailable||0) + amt;
  if(resulting < 0) throw HWM_fail('Adjustment would make balance negative.', 'failed-precondition');
  seller.walletAvailable = resulting;
  seller.walletHistory = (seller.walletHistory||[]).concat([{ type:'recharge', amount:amt, note: note||'', at:Date.now() }]);
  S.set(seller.id, seller);
  const notifId = uid('notif');
  S.set(notifId, { id: notifId, userId: sellerId, type:'wallet_adjustment', message:`Your wallet was adjusted by $${amt}.`, read:false, createdAt: Date.now() });
  return { ok:true };
}

async function requestWithdrawalSvc(amount, account, note){
  if(!session || session.role!=='seller') throw HWM_fail('You must be a signed-in seller.', 'permission-denied');
  const amt = Number(amount);
  if(!amt || amt<=0) throw HWM_fail('A positive amount is required.', 'invalid-argument');
  if(!account) throw HWM_fail('Payout account details are required.', 'invalid-argument');
  const seller = S.get(session.id);
  if(!seller || (seller.walletAvailable||0) < amt) throw HWM_fail('Insufficient balance.', 'failed-precondition');
  seller.walletAvailable -= amt;
  seller.walletHistory = (seller.walletHistory||[]).concat([{ type:'withdrawal_hold', amount:-amt, at:Date.now(), note:'Withdrawal requested' }]);
  S.set(seller.id, seller);
  const withdrawalId = uid('withdraw');
  S.set(withdrawalId, {
    // sellerNote is optional free text the seller may leave for admin when
    // requesting a payout (e.g. a preferred account or timing request) —
    // distinct from the walletHistory "note" above, which is just an
    // internal ledger label and never seller-authored.
    id: withdrawalId, sellerId: session.id, sellerName: seller.shopName, amount: amt, account,
    sellerNote: String(note||'').trim().slice(0,300),
    status:'pending', createdAt: Date.now(),
  });
  return { ok:true, withdrawalId };
}

async function approveWithdrawalSvc(withdrawalId, approve){
  HWM_requireAdmin();
  const w = S.get(withdrawalId);
  if(!w) throw HWM_fail('Withdrawal not found.', 'not-found');
  if(w.status!=='pending') throw HWM_fail('Withdrawal already processed.', 'failed-precondition');
  if(approve){
    w.status = 'completed';
  } else {
    const seller = S.get(w.sellerId);
    if(seller){
      seller.walletAvailable = (seller.walletAvailable||0) + w.amount;
      seller.walletHistory = (seller.walletHistory||[]).concat([{ type:'refund', amount:w.amount, at:Date.now(), note:'Withdrawal rejected — funds returned' }]);
      S.set(seller.id, seller);
    }
    w.status = 'rejected';
  }
  w.processedAt = Date.now();
  S.set(withdrawalId, w);
  return { ok:true };
}

async function getWalletBalance(userId){
  // Any signed-in seller may read their own balance; only admin may read someone else's.
  if(!session) throw HWM_fail('You must be signed in.', 'unauthenticated');
  if(session.role!=='admin' && session.id!==userId) throw HWM_fail('Not allowed to view this wallet.', 'permission-denied');
  const seller = S.get(userId);
  return seller ? (seller.walletAvailable||0) : 0;
}
async function listMyWithdrawalsSvc(sellerId){
  if(!session) throw HWM_fail('You must be signed in.', 'unauthenticated');
  if(session.role!=='admin' && session.id!==sellerId) throw HWM_fail('Not allowed to view another seller\'s withdrawals.', 'permission-denied');
  const withdrawals = getAll('withdraw_').filter(w=>w.sellerId===sellerId).sort((a,b)=>b.createdAt-a.createdAt);
  return { withdrawals, nextCursor:null };
}
async function listAllWithdrawalsSvc(){
  HWM_requireAdmin();
  const withdrawals = getAll('withdraw_').sort((a,b)=>b.createdAt-a.createdAt);
  return { withdrawals, nextCursor:null };
}
/* ============================================================
   SELLER VERIFICATION — replaces the setSellerVerification Cloud Function.
============================================================ */
async function callSetSellerVerification(sellerId, approve){
  HWM_requireAdmin();
  const seller = S.get(sellerId);
  if(!seller) throw HWM_fail('Seller not found.', 'not-found');
  seller.status = approve ? 'verified' : 'rejected';
  seller.verified = !!approve;
  S.set(sellerId, seller);
  const notifId = uid('notif');
  S.set(notifId, {
    id: notifId, userId: sellerId, type:'seller_verification',
    message: approve ? 'Your seller application was approved!' : 'Your seller application was not approved.',
    read:false, createdAt: Date.now(),
  });
  return { data: { ok:true } };
}

/* ============================================================
   NOTIFICATIONS — replaces src/services/notifications.js. "Watching" is
   just: recompute this user's list on every store change, since a change
   is always cheap here (no network round trip to save on).
============================================================ */
function watchMyNotificationsSvc(userId, onChange){
  const compute = ()=> getAll('notif_').filter(n=>n.userId===userId).sort((a,b)=>b.createdAt-a.createdAt).slice(0,50);
  return HWM_watch(compute, onChange);
}
async function markNotificationReadSvc(notificationId){
  if(!session) return;
  const n = S.get(notificationId);
  if(!n || n.userId!==session.id) return; // only the owner can mark their own notification read
  n.read = true; n.readAt = Date.now();
  S.set(notificationId, n);
}

/* ============================================================
   CHAT — replaces src/services/chat.js. A conversation is one S key
   (id = "seller_<uid>" or "buyer_<uid>", deterministic — same idea as
   the old chatKey()); its messages live under a second key so a long
   thread doesn't force-rewrite conversation metadata on every message.
   An index array tracks which conversation ids exist, for the admin
   inbox's "recent conversations" list.
============================================================ */
// Conversation records are stored under a 'conv::' prefix, NOT the bare
// convId ("seller_<uid>" / "buyer_<uid>") — a bare key would collide with
// getAll('seller')'s S.list('seller') prefix scan (a seller's own id, e.g.
// "seller_demo1", would otherwise get storage-key-prefix-matched by a
// conversation id like "seller_seller_demo1" and show up as a phantom
// seller everywhere). Every helper below hides this indirection.
function HWM_convIndexAdd(convId){
  const idx = S.get('__conv_index') || [];
  if(!idx.includes(convId)){ idx.push(convId); S.set('__conv_index', idx); }
}
// Shared with src/legacy-ui.js (the chat composer's client-side size hint before
// upload) so the two never disagree about the real cap enforced below.
const CHAT_ATTACHMENT_MAX_BYTES = 3*1024*1024; // localStorage-safe cap — well under the old 15MB Storage limit
const ChatSvc = {
  conversationId(kind, ownerId){ return `${kind}_${ownerId}`; },

  async ensureConversation(convId, participantIds){
    if(!S.get('conv::'+convId)){
      S.set('conv::'+convId, { id: convId, participantIds, createdAt: Date.now() });
    }
    HWM_convIndexAdd(convId);
    return convId;
  },

  async sendMessage(convId, senderId, senderRole, text, attachmentFile){
    // A signed-in user may only ever send as themselves, in their own real role —
    // otherwise a customer's browser console could spoof senderRole:'admin' and
    // have their message render as "Support Team" to anyone who later reads this
    // thread (a real phishing vector once conversations are shared over Firebase,
    // not just a local one-visitor demo). Seed-data calls at first load run with
    // no session yet, so they're unaffected.
    if(session){
      if(senderId !== session.id) throw HWM_fail('Cannot send a message as someone else.', 'permission-denied');
      let expectedRole;
      if(session.role==='admin') expectedRole = 'admin';
      else if(session.role==='seller') expectedRole = 'seller';
      else{
        // A seller who isn't verified yet is signed in with role:'customer' under
        // the hood (see signUpSeller/authLogin below) until admin approves them —
        // but they still own that seller identity and need to be able to message
        // Seller Support about it. So senderRole 'seller' is allowed here whenever
        // the session's own account really is a seller record, not only once
        // session.role has been promoted to 'seller' by verification.
        const ownRecord = S.get(session.id);
        expectedRole = (ownRecord && ownRecord.role==='seller') ? 'seller' : 'buyer';
      }
      if(senderRole !== expectedRole) throw HWM_fail('Not allowed to send as that role.', 'permission-denied');
    }
    let attachment = null;
    if(attachmentFile){
      const maxBytes = CHAT_ATTACHMENT_MAX_BYTES;
      if(attachmentFile.size > maxBytes) throw HWM_fail(`Attachment must be under ${Math.round(maxBytes/1024/1024)}MB in this offline demo.`, 'invalid-argument');
      const dataUrl = await new Promise((resolve, reject)=>{
        const r = new FileReader();
        r.onload = ()=> resolve(r.result);
        r.onerror = ()=> reject(new Error('Could not read that file.'));
        r.readAsDataURL(attachmentFile);
      });
      attachment = { url: dataUrl, name: attachmentFile.name, type: attachmentFile.type };
    }
    const msgKey = 'msgs::'+convId;
    const list = S.get(msgKey) || [];
    const message = { id: uid('msg'), senderId, senderRole, text: text||'', attachment, createdAt: Date.now() };
    list.push(message);
    S.set(msgKey, list);

    const conv = S.get('conv::'+convId) || { id: convId, participantIds:[] };
    conv.lastMessageAt = message.createdAt;
    conv.lastMessageText = message.text ? message.text.slice(0,200) : (attachment ? '📎 Attachment' : '');
    conv.lastMessageSenderId = senderId;
    conv.lastMessageSenderRole = senderRole || null;
    S.set('conv::'+convId, conv);
    HWM_convIndexAdd(convId);
  },

  // Automated "Hi <name>, how can I help you?" welcome — inserted once, the
  // moment a customer or seller opens a brand-new support thread for the
  // first time (see openChatPanel() in src/legacy-ui.js), so they never land
  // on a blank chat. This intentionally skips sendMessage()'s "you can only
  // send as yourself" identity check: it isn't text typed by whoever's tab is
  // open, it's a scripted system greeting shown as coming from Support —
  // exactly like a real helpdesk's canned auto-reply — not a spoofed message.
  // The list.length guard makes it a no-op on anything but a truly empty
  // thread, so it can never overwrite or duplicate into a real conversation.
  async sendAutoGreeting(convId, text){
    const msgKey = 'msgs::'+convId;
    const list = S.get(msgKey) || [];
    if(list.length) return;
    const message = { id: uid('msg'), senderId:'admin', senderRole:'admin', text: String(text||''), attachment:null, createdAt: Date.now(), autoGreeting:true };
    list.push(message);
    S.set(msgKey, list);
    const conv = S.get('conv::'+convId) || { id: convId, participantIds:[] };
    conv.lastMessageAt = message.createdAt;
    conv.lastMessageText = message.text.slice(0,200);
    conv.lastMessageSenderId = 'admin';
    conv.lastMessageSenderRole = 'admin';
    S.set('conv::'+convId, conv);
    HWM_convIndexAdd(convId);
  },

  watchLatestMessages(convId, onChange){
    const compute = ()=> (S.get('msgs::'+convId) || []).slice(-100);
    return HWM_watch(compute, onChange);
  },

  // ---- admin moderation of Live Support conversations ----
  // Admin can edit or delete any message in a thread (support-desk moderation —
  // e.g. fixing a typo'd reply or removing something posted by mistake), and can
  // back-date/forward-date their OWN replies specifically (data-entry correction
  // for messages that came in through another channel first). All three are
  // admin-only and update the same conv "last message" preview when the message
  // they touch is the most recent one, so the thread list stays consistent.
  async editMessage(convId, msgId, newText){
    HWM_requireAdmin();
    const msgKey = 'msgs::'+convId;
    const list = S.get(msgKey) || [];
    const idx = list.findIndex(m=>m.id===msgId);
    if(idx===-1) throw HWM_fail('Message not found.', 'not-found');
    list[idx] = { ...list[idx], text: String(newText||''), editedAt: Date.now() };
    S.set(msgKey, list);
    const conv = S.get('conv::'+convId);
    if(conv && idx===list.length-1){ conv.lastMessageText = list[idx].text.slice(0,200); S.set('conv::'+convId, conv); }
  },

  async deleteMessage(convId, msgId){
    HWM_requireAdmin();
    const msgKey = 'msgs::'+convId;
    const list = S.get(msgKey) || [];
    const next = list.filter(m=>m.id!==msgId);
    if(next.length===list.length) throw HWM_fail('Message not found.', 'not-found');
    S.set(msgKey, next);
    const conv = S.get('conv::'+convId);
    if(conv){
      const last = next[next.length-1];
      conv.lastMessageText = last ? (last.text ? last.text.slice(0,200) : (last.attachment?'📎 Attachment':'')) : '';
      conv.lastMessageAt = last ? last.createdAt : conv.lastMessageAt;
      conv.lastMessageSenderId = last ? last.senderId : conv.lastMessageSenderId;
      conv.lastMessageSenderRole = last ? last.senderRole : conv.lastMessageSenderRole;
      S.set('conv::'+convId, conv);
    }
  },

  async setMessageTime(convId, msgId, newTimeMs){
    HWM_requireAdmin();
    const msgKey = 'msgs::'+convId;
    const list = S.get(msgKey) || [];
    const idx = list.findIndex(m=>m.id===msgId);
    if(idx===-1) throw HWM_fail('Message not found.', 'not-found');
    if(list[idx].senderRole!=='admin') throw HWM_fail('Only an admin reply\'s own timestamp can be changed.', 'permission-denied');
    if(!newTimeMs || isNaN(newTimeMs)) throw HWM_fail('Enter a valid date and time.', 'invalid-argument');
    list[idx] = { ...list[idx], createdAt: newTimeMs };
    list.sort((a,b)=>a.createdAt-b.createdAt);
    S.set(msgKey, list);
    const conv = S.get('conv::'+convId);
    const last = list[list.length-1];
    if(conv && last){ conv.lastMessageAt = last.createdAt; S.set('conv::'+convId, conv); }
  },

  async loadOlderMessages(){ return []; }, // no pagination needed — everything already fits in one localStorage read

  async markConversationRead(convId, userId){
    const conv = S.get('conv::'+convId) || { id: convId, participantIds:[] };
    conv['lastRead_'+userId] = Date.now();
    S.set('conv::'+convId, conv);
  },

  watchRecentConversations(onChange, max=50){
    const compute = ()=>{
      const idx = S.get('__conv_index') || [];
      return idx.map(id=>S.get('conv::'+id)).filter(c=>c && c.lastMessageAt).sort((a,b)=>b.lastMessageAt-a.lastMessageAt).slice(0,max);
    };
    return HWM_watch(compute, onChange);
  },

  watchConversationMeta(convId, onChange){
    return HWM_watch(()=> S.get('conv::'+convId), onChange);
  },

  conversationHasUnreadFor(conv, userId){
    if(!conv || !conv.lastMessageAt) return false;
    if(conv.lastMessageSenderId===userId) return false;
    const lastRead = conv['lastRead_'+userId] || 0;
    return conv.lastMessageAt > lastRead;
  },
};
