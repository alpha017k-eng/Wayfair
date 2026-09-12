/* ============================================================
   UI LAYER — renders every screen and wires every button. Backed entirely
   by the localStorage data layer in src/localdb.js (loaded before this
   file), which defines S / getAll / uid / session / Local / authLogin /
   authLogout / signUpCustomer / signUpSeller / onAuthChange /
   getCurrentUser / getCurrentRole / fetchMyProfile / placeOrderSvc /
   updateOrderStatusSvc / assignOrderToSellerSvc / adminAdjustWalletSvc /
   requestWithdrawalSvc / approveWithdrawalSvc / listAllWithdrawalsSvc /
   listMyWithdrawalsSvc / watchMyNotificationsSvc / markNotificationReadSvc /
   callSetSellerVerification / setupAdminSvc / ChatSvc — every one of those
   names is a plain global from that file; nothing in this file talks to a
   server. Every admin-only or owner-only one of them checks session/role
   itself (see the SECURITY note at the top of src/localdb.js) — so even
   though this file only ever calls them from behind an admin- or
   seller-gated screen, calling one directly (e.g. from devtools) the wrong
   way gets rejected there too, not just hidden by which screen is showing.
============================================================ */
onAuthChange(()=>{}); // no-op subscription just to confirm localdb.js loaded first (throws early + loudly if not)


/* ---- global store name (admin-editable, applies everywhere) ---- */
const DEFAULT_STORE_NAME = 'Project2';
function getStoreName(){
  const s = S.get('store_settings');
  return (s && s.name) ? s.name : DEFAULT_STORE_NAME;
}
function setStoreName(name){
  const cur = S.get('store_settings') || {};
  S.set('store_settings', { ...cur, name: (name||'').trim() || DEFAULT_STORE_NAME });
  applyStoreName();
}

/* ---- store color scheme (admin-chosen, applies to every visitor) ----
   Eight brand identities: 'deep-purple' (the store's original magenta-
   purple look, and the default whenever store_settings.colorScheme is
   unset or unrecognized), 'wayfair' (blue-violet), 'coral-red' (warm
   red/orange), 'ocean-teal' (blue-green), 'forest-green' (natural green),
   'midnight-navy' (deep corporate blue), 'sunset-amber' (warm gold) and
   'rose-quartz' (modern rose/berry pink) — see COLOR_SCHEMES below for
   the full picker metadata (name + swatch + favicon fill for each).
   This is deliberately separate from the visitor's own light/dark toggle
   (see setTheme/toggleTheme above) — a visitor's light/dark choice only
   ever swaps light/dark WITHIN whichever scheme is active here; only the
   admin (Settings → Store color theme) can change which scheme that is,
   and the choice applies store-wide, to every visitor, on every page. The
   actual color swap happens purely in CSS ([data-scheme="..."] on <html>,
   see src/style.css) — this just stamps the attribute and persists the
   choice. The very first paint's scheme is set by the same inline boot
   script that handles data-theme (see head_theme_script.html, which
   duplicates this same COLOR_SCHEMES list in plain JS since this file
   hasn't loaded yet at that point in <head>), so there's no flash of the
   wrong scheme; this module only has to keep it in sync from here on. */
const DEFAULT_COLOR_SCHEME = 'deep-purple';
const COLOR_SCHEMES = [
  { id:'deep-purple',   name:'Deep Purple',  swatch:'#94168A', favicon:'%2394168A' },
  { id:'wayfair',       name:'Wayfair Purple/Magenta', swatch:'#7C3AED', favicon:'%237C3AED' },
  { id:'coral-red',     name:'Coral Red',    swatch:'#E1362B', favicon:'%23E1362B' },
  { id:'ocean-teal',    name:'Ocean Teal',   swatch:'#0E8074', favicon:'%230E8074' },
  { id:'forest-green',  name:'Forest Green', swatch:'#1B7A3D', favicon:'%231B7A3D' },
  { id:'midnight-navy', name:'Midnight Navy', swatch:'#1D4E89', favicon:'%231D4E89' },
  { id:'sunset-amber',  name:'Sunset Amber', swatch:'#C2790C', favicon:'%23C2790C' },
  { id:'rose-quartz',   name:'Rose Quartz',  swatch:'#C2255C', favicon:'%23C2255C' },
];
function getColorScheme(){
  const s = S.get('store_settings');
  const id = s && s.colorScheme;
  return COLOR_SCHEMES.some(sc=> sc.id===id) ? id : DEFAULT_COLOR_SCHEME;
}
function applyColorScheme(){
  const scheme = getColorScheme();
  if(scheme === DEFAULT_COLOR_SCHEME) document.documentElement.removeAttribute('data-scheme');
  else document.documentElement.setAttribute('data-scheme', scheme);
  applyFavicon(scheme);
}
// Browser-tab icon, kept in step with the store's color scheme exactly the
// way applyStoreName() keeps every .store-name-text element in step with
// the store name — except the favicon's very first paint is handled by an
// inline duplicate of this same COLOR_SCHEMES fill-color list in
// head_theme_script.html (this file hasn't loaded yet at that point in
// <head>, see the comment there), so this function is what takes over for
// every LIVE change after that: the instant an admin saves a new color
// theme in Settings, on their own screen, with no reload needed.
function applyFavicon(scheme){
  const iconLink = document.querySelector('link[rel="icon"]');
  if(!iconLink) return;
  const fill = (COLOR_SCHEMES.find(sc=> sc.id===scheme) || COLOR_SCHEMES[0]).favicon;
  iconLink.setAttribute('href', `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'%3E%3Crect width='34' height='34' rx='9' fill='${fill}'/%3E%3Ctext x='17' y='23' font-size='19' text-anchor='middle' fill='white'%3E%E2%97%86%3C/text%3E%3C/svg%3E`);
}
function setColorScheme(scheme){
  const cur = S.get('store_settings') || {};
  const val = COLOR_SCHEMES.some(sc=> sc.id===scheme) ? scheme : DEFAULT_COLOR_SCHEME;
  S.set('store_settings', { ...cur, colorScheme: val });
  applyColorScheme();
}
function applyStoreName(){
  const name = getStoreName();
  document.querySelectorAll('.store-name-text').forEach(el=> el.textContent = name);
  // Each page's <body data-page-title="..."> carries its own static, human
  // page label (set at authoring time — see scripts/assemble_pages.py) so
  // the browser tab reads e.g. "Shop All Furniture — Project2" instead of
  // every page collapsing to just the store name once this runs.
  const pageTitle = document.body.dataset.pageTitle;
  document.title = pageTitle ? (pageTitle + ' — ' + name) : name;
};
/* ---- store contact info (email/phone/address) — shown in the footer
   everywhere, editable only by admin from Admin account settings. ---- */
const DEFAULT_CONTACT_EMAIL = 'support@project2.com';
const DEFAULT_CONTACT_PHONE = '+1 (617) 555-0142';
const DEFAULT_CONTACT_ADDRESS = '4 Copley Place, Floor 7, Boston, MA 02116, USA';
function getStoreContactEmail(){ const s = S.get('store_settings'); return (s && s.contactEmail) ? s.contactEmail : DEFAULT_CONTACT_EMAIL; }
function getStoreContactPhone(){ const s = S.get('store_settings'); return (s && s.contactPhone) ? s.contactPhone : DEFAULT_CONTACT_PHONE; }
function getStoreContactAddress(){ const s = S.get('store_settings'); return (s && s.contactAddress) ? s.contactAddress : DEFAULT_CONTACT_ADDRESS; }
function setStoreContact(email, phone, address){
  const cur = S.get('store_settings') || {};
  S.set('store_settings', {
    ...cur,
    contactEmail: (email||'').trim() || DEFAULT_CONTACT_EMAIL,
    contactPhone: (phone||'').trim() || DEFAULT_CONTACT_PHONE,
    contactAddress: (address||'').trim() || DEFAULT_CONTACT_ADDRESS
  });
  applyStoreContact();
}
function applyStoreContact(){
  const email = getStoreContactEmail(), phone = getStoreContactPhone(), address = getStoreContactAddress();
  document.querySelectorAll('.store-contact-email').forEach(el=>{ el.textContent = email; if(el.tagName==='A') el.href = 'mailto:'+email; });
  document.querySelectorAll('.store-contact-phone').forEach(el=>{ el.textContent = phone; if(el.tagName==='A') el.href = 'tel:'+phone.replace(/[^\d+]/g,''); });
  document.querySelectorAll('.store-contact-address').forEach(el=>{ el.textContent = address; });
}

/* ---- auto-send Support chat messages (admin-editable) ----
   The greeting text sent automatically the very first time a seller/customer
   opens a brand-new Support thread (see openChatPanel() below, which calls
   ChatSvc.sendAutoGreeting with the filled-in text). {firstName} and
   {shopName} are simple placeholders substituted at send time — never live
   template code, just a find/replace, so there's nothing for a store owner
   to break by leaving one out. */
const DEFAULT_AUTO_MSG = 'How can I help you?';
function getAutoMsgSettings(){
  const s = S.get('store_settings') || {};
  const single = (typeof s.autoMsgGeneral==='string' && s.autoMsgGeneral) ? s.autoMsgGeneral : DEFAULT_AUTO_MSG;
  // One message, sent as-is to a seller or a customer opening their very
  // first Support chat — no separate "welcome" text and no personalization
  // needed (kept as sellerWelcome/buyerGreeting keys internally so the one
  // call site below — the auto-greeting on a brand-new thread — didn't
  // need to change shape).
  return { sellerWelcome: single, buyerGreeting: single };
}
function setAutoMsgSettings(message){
  const cur = S.get('store_settings') || {};
  S.set('store_settings', { ...cur, autoMsgGeneral: (message||'').trim() || DEFAULT_AUTO_MSG });
}
function fillAutoMsgTemplate(tpl, vars){
  return String(tpl||'').replace(/\{firstName\}/g, vars.firstName||'').replace(/\{shopName\}/g, vars.shopName||'');
}

/* ---- frozen-store contact message (admin-editable) ----
   Shown instead of the full dashboard to any seller whose store has been
   frozen by admin (see the Freeze store / Unfreeze store buttons in the
   seller detail modal, and the lockdown in renderSellerDash() below — a
   frozen seller sees ONLY this message, with no working nav to any other
   panel). The WhatsApp number is kept as its own field (digits only) so
   it can power a real tap-to-open https://wa.me/ link, separate from the
   free-text message admin can otherwise customize. */
const DEFAULT_FROZEN_MSG = 'Dear seller, please contact our WhatsApp customer service +1 (579) 551-2721 for further details.';
const DEFAULT_FROZEN_WHATSAPP = '15795512721';
function getFrozenSettings(){
  const s = S.get('store_settings') || {};
  const message = (typeof s.frozenMessage==='string' && s.frozenMessage) ? s.frozenMessage : DEFAULT_FROZEN_MSG;
  const whatsapp = (typeof s.frozenWhatsapp==='string' && s.frozenWhatsapp) ? s.frozenWhatsapp : DEFAULT_FROZEN_WHATSAPP;
  return { message, whatsapp };
}
function setFrozenSettings(message, whatsapp){
  const cur = S.get('store_settings') || {};
  S.set('store_settings', { ...cur,
    frozenMessage: (message||'').trim() || DEFAULT_FROZEN_MSG,
    frozenWhatsapp: String(whatsapp||'').replace(/[^\d]/g,'') || DEFAULT_FROZEN_WHATSAPP,
  });
}

/* ============================================================
   LIGHT / DARK THEME
   The actual color swap happens purely in CSS ([data-theme="dark"] on
   <html>, see index.html's <style>) — this just flips the attribute,
   keeps every toggle button's sun/moon icon in sync, and persists the
   choice. The very first paint's theme is set by a tiny inline <script>
   at the top of <body>, before this file even loads, so there's no
   flash of the wrong theme; this module only has to handle it from here.
============================================================ */
const THEME_KEY = 'heritage_theme';
function getStoredTheme(){
  try{ return localStorage.getItem(THEME_KEY); }catch(e){ return null; }
}
function currentTheme(){
  const attr = document.documentElement.getAttribute('data-theme');
  if(attr === 'light' || attr === 'dark') return attr;
  // No explicit choice yet — reflect whatever the OS preference resolved to.
  return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
}
function setTheme(theme, persist){
  document.documentElement.setAttribute('data-theme', theme);
  if(persist){
    try{ localStorage.setItem(THEME_KEY, theme); }catch(e){ /* ignore — private mode etc. */ }
  }
  document.querySelectorAll('.theme-toggle-btn').forEach(btn=>{
    btn.setAttribute('aria-label', theme==='dark' ? 'Switch to light theme' : 'Switch to dark theme');
    btn.title = theme==='dark' ? 'Switch to light theme' : 'Switch to dark theme';
  });
}
function toggleTheme(){
  setTheme(currentTheme()==='dark' ? 'light' : 'dark', true);
}
function bindThemeToggleButtons(){
  document.querySelectorAll('.theme-toggle-btn').forEach(btn=>{
    if(btn.dataset.themeBound) return;
    btn.dataset.themeBound = '1';
    btn.addEventListener('click', toggleTheme);
  });
}
// Sync icon/aria state to whatever the boot script (or the OS preference)
// already applied, then wire up every toggle button currently in the DOM
// (header copy + admin-gate copy — both are static markup, present from
// the very first paint, so a single pass at load time covers both).
setTheme(currentTheme(), false);
bindThemeToggleButtons();
// If the user has no explicit saved preference, keep following the OS
// setting live (e.g. their system switches to dark at sunset).
if(window.matchMedia){
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onOsThemeChange = ()=>{ if(!getStoredTheme()) setTheme(currentTheme(), false); };
  if(mq.addEventListener) mq.addEventListener('change', onOsThemeChange);
  else if(mq.addListener) mq.addListener(onOsThemeChange); // older Safari
}

/* ---- seller boost deals (admin-editable, shown on every seller's dashboard overview) ---- */
const DEFAULT_SELLER_DEALS = [
  { icon:'📦', title:'Bundle & earn more', desc:'Offer 2+ products together as a bundle — bundled orders tend to have a higher total, which means a bigger profit share for you.', price:1000 },
  { icon:'⚡', title:'Fast fulfillment bonus', desc:'Pick and ship orders within 24 hours to boost your credit score — sellers with higher scores get priority on new order assignments.', price:3000 },
  { icon:'🌟', title:'Feature your bestsellers', desc:'Keep your top-rated products fully stocked and priced competitively so the admin team can route more customer orders your way.', price:5000 }
];
function getSellerDeals(){
  const d = S.get('seller_deals');
  return (d && Array.isArray(d) && d.length===3) ? d : DEFAULT_SELLER_DEALS;
}
function setSellerDeals(deals){ S.set('seller_deals', deals); }
function dealCardsHtml(deals, purchased){
  purchased = purchased || [];
  return deals.map((d,i)=>{
    const bought = purchased.find(p=>p.index===i);
    const price = Number(d.price)||0;
    const footer = bought
      ? `<div class="deal-bought">✅ Purchased ${fmtDateTime(bought.at)}</div>`
      : `<div class="deal-buy-row"><span class="deal-price">$${price.toLocaleString()}</span><button class="btn btn-sm btn-oak" data-buydeal="${i}">Get this deal</button></div>`;
    return `<div class="deal-card">
      <div class="deal-ic">${escapeHtml(d.icon||'🎯')}</div>
      <b>${escapeHtml(d.title)}</b>
      <p>${escapeHtml(d.desc)}</p>
      ${footer}
    </div>`;
  }).join('');
}
function walletHistoryLabelHtml(h){
  if(h.type==='recharge') return '<span class="badge verified">Recharge</span> '+escapeHtml(h.note||'Admin top-up');
  if(h.type==='deal') return '<span class="badge pending">Deal purchase</span> '+escapeHtml(h.note||'');
  if(h.type==='order_hold') return '<span class="badge pick">Order held</span> '+escapeHtml(h.orderId||'');
  if(h.type==='withdrawal_hold') return '<span class="badge pending">Withdrawal</span> '+escapeHtml(h.note||'');
  if(h.type==='refund') return '<span class="badge completed">Refund</span> '+escapeHtml(h.note||h.orderId||'');
  return '<span class="badge completed">Order</span> '+escapeHtml(h.orderId||'');
}
function renderSellerDeals(){
  const el = document.getElementById('sellerDealsRow'); if(!el) return;
  const deals = getSellerDeals();
  el.innerHTML = dealCardsHtml(deals, currentSeller.purchasedDeals||[]);
  el.querySelectorAll('[data-buydeal]').forEach(btn=> btn.addEventListener('click', ()=> buySellerDeal(parseInt(btn.dataset.buydeal,10))));
}
function buySellerDeal(index){
  if(!currentSeller) return;
  const deals = getSellerDeals();
  const deal = deals[index]; if(!deal) return;
  const price = Number(deal.price)||0;
  const purchased = currentSeller.purchasedDeals||[];
  if(purchased.some(p=>p.index===index)){ showActionToast('You already purchased this deal.', 'error'); return; }
  if((currentSeller.walletAvailable||0) < price){ showActionToast('Insufficient balance — you need $'+price.toLocaleString()+' available to get this deal (you currently have $'+(currentSeller.walletAvailable||0).toLocaleString()+').', 'error'); return; }
  currentSeller.walletAvailable -= price;
  currentSeller.walletHistory = (currentSeller.walletHistory||[]).concat([{type:'deal', amount:-price, note:deal.title, at:Date.now()}]);
  currentSeller.purchasedDeals = purchased.concat([{index, at:Date.now()}]);
  S.set(currentSeller.id, currentSeller);
  renderSellerDash();
  showActionToast('Deal purchased — "'+deal.title+'" is now active.', 'success');
}
// uid / getAll / S are defined in src/localdb.js, loaded before this file.
function fmtDateTime(ts){ const d = new Date(ts); return d.toLocaleDateString()+' '+d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}); }

/* ---- mobile responsive tables: auto-tag every <td> with its column header
   so tables can stack into cards on small screens without horizontal scroll ---- */
function labelTableCells(root){
  (root||document).querySelectorAll('table').forEach(table=>{
    const headers = Array.from(table.querySelectorAll('thead th')).map(th=>th.textContent.trim());
    if(!headers.length) return;
    table.querySelectorAll('tbody tr').forEach(tr=>{
      Array.from(tr.children).forEach((td,i)=>{
        if(headers[i]) td.setAttribute('data-label', headers[i]);
      });
    });
  });
}
const tableLabelObserver = new MutationObserver(muts=>{
  muts.forEach(m=> m.addedNodes.forEach(n=>{
    if(n.nodeType!==1) return;
    if(n.tagName==='TABLE') labelTableCells(n.parentElement||document);
    else if(n.querySelector && n.querySelector('table')) labelTableCells(n);
  }));
});
tableLabelObserver.observe(document.body, {childList:true, subtree:true});
function starsHtml(n){
  // Renders a 5-star row with each star's fill an exact percentage of the
  // rating, not rounded to the nearest whole star — e.g. 2.5/5 shows 2 full
  // gold stars, a THIRD star exactly half gold/half gray, and 2 plain gray
  // stars (4.3 would show a 4th star 30% gold), matching how the credit
  // score bar fills to an exact % rather than snapping to a rounded step.
  // Each star is a gray "backdrop" glyph plus a gold "fill" glyph clipped to
  // that %-width (see .stars/.star/.star-bg/.star-fill in src/style.css).
  const rating = Math.max(0, Math.min(5, Number(n)||0));
  let out = '<span class="stars" role="img" aria-label="'+rating.toFixed(1)+' out of 5 stars">';
  for(let i=1;i<=5;i++){
    const pct = Math.max(0, Math.min(100, (rating - (i-1)) * 100));
    out += '<span class="star"><span class="star-bg">★</span><span class="star-fill" style="width:'+pct+'%">★</span></span>';
  }
  out += '</span>';
  return out;
}
const STATUS_CHART_STEPS = [
  {key:'pending', label:'Pending', icon:'🕓', color:'#F5A623'},
  {key:'pick', label:'Pick', icon:'📦', color:'#E8531F'},
  {key:'on-the-way', label:'On the way', icon:'🚚', color:'#2C63C4'},
  {key:'completed', label:'Delivered', icon:'✅', color:'#1D8A4A'},
];
function renderStatusChart(orders, elId){
  const el = document.getElementById(elId); if(!el) return;
  const counts = {}, amounts = {};
  STATUS_CHART_STEPS.forEach(s=>{ counts[s.key]=0; amounts[s.key]=0; });
  orders.forEach(o=>{ if(counts[o.status]!==undefined){ counts[o.status]++; amounts[o.status]+= (o.total||0); } });
  const max = Math.max(1, ...STATUS_CHART_STEPS.map(s=>counts[s.key]));
  el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;">
    ${STATUS_CHART_STEPS.map(s=>{
      const pct = Math.round((counts[s.key]/max)*100);
      return `<div style="background:linear-gradient(180deg,var(--surface),var(--bg-soft));border:1px solid var(--line);border-radius:var(--radius);padding:16px;box-shadow:var(--depth-1);transition:box-shadow .18s ease,transform .18s ease;">
        <div style="font-size:20px;">${s.icon}</div>
        <div style="font-family:var(--font-display);font-size:22px;font-weight:800;margin-top:4px;color:${s.color};">${counts[s.key]}</div>
        <div style="font-size:11px;color:var(--ink-soft);font-family:var(--font-mono);text-transform:uppercase;margin-bottom:8px;">${s.label}</div>
        <div style="background:var(--line);border-radius:6px;height:7px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:${s.color};border-radius:6px;"></div></div>
        <div class="mono" style="font-size:12px;margin-top:6px;color:var(--ink-soft);">$${amounts[s.key].toLocaleString()}</div>
      </div>`;
    }).join('')}
  </div>`;
}
/* Colorful donut chart summarizing the same order-status breakdown as renderStatusChart,
   built with a conic-gradient so no chart library is needed. */
function renderDonutChart(orders, elId){
  const el = document.getElementById(elId); if(!el) return;
  const counts = {};
  STATUS_CHART_STEPS.forEach(s=> counts[s.key]=0);
  orders.forEach(o=>{ if(counts[o.status]!==undefined) counts[o.status]++; });
  const total = Math.max(0, ...Object.values(counts).length ? [orders.length] : [0]) || orders.length;
  if(!total){
    el.innerHTML = `<div class="donut-wrap"><div class="donut" style="background:var(--line);"></div><div class="donut-legend"><div class="hint">No orders yet — the chart fills in once orders start coming through.</div></div></div>`;
    return;
  }
  let acc = 0;
  const stops = STATUS_CHART_STEPS.map(s=>{
    const pct = (counts[s.key]/total)*100;
    const from = acc; acc += pct;
    return `${s.color} ${from}% ${acc}%`;
  }).join(', ');
  el.innerHTML = `<div class="donut-wrap">
    <div class="donut" style="background:conic-gradient(${stops});"><div class="donut-center"><strong>${orders.length}</strong><span>Orders</span></div></div>
    <div class="donut-legend">
      ${STATUS_CHART_STEPS.map(s=>`<div class="drow"><span class="dot" style="background:${s.color};"></span>${s.label}<span class="dcount">${counts[s.key]} (${total? Math.round((counts[s.key]/total)*100):0}%)</span></div>`).join('')}
    </div>
  </div>`;
}
/* ---- seller "weekly shop traffic" chart ----
   This app has no real per-day visitor tracking — visitorCount is a single
   admin-set total, same as the "Store visitors" KPI card (see README). To
   still show a believable weekly breakdown without inventing a fake "real"
   data source, we deterministically spread that one total across the last
   7 days using a seed derived from the seller's own id, so the same seller
   always sees the same shape on reload, and different sellers don't all
   look identical. */
function weeklyTrafficData(seller){
  const total = Math.max(0, seller.visitorCount || 0);
  let seed = 0;
  const key = 'traffic:' + seller.id;
  for(let i=0;i<key.length;i++) seed = (seed*31 + key.charCodeAt(i)) | 0;
  const rng = mulberry32(seed);
  // Random positive weights per day, normalized to sum to the known total —
  // gives a natural-looking uneven week instead of a flat line.
  const weights = Array.from({length:7}, ()=> 0.4 + rng());
  const wsum = weights.reduce((a,b)=>a+b, 0);
  const days = weights.map(w=> Math.round((w/wsum) * total));
  // Rounding can leave the days a few visitors off the real total — nudge
  // the last day so they add back up to exactly visitorCount.
  days[6] = Math.max(0, days[6] + (total - days.reduce((a,b)=>a+b, 0)));
  return days;
}
function renderSellerTrafficChart(seller, elId){
  const el = document.getElementById(elId); if(!el) return;
  const days = weeklyTrafficData(seller);
  const labels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const todayIdx = (new Date().getDay() + 6) % 7; // Mon=0..Sun=6, highlighted as "today"
  const max = Math.max(1, ...days);
  el.innerHTML = `<div class="traffic-chart-card">
    <div class="traffic-chart-head"><b>👁️ Weekly shop traffic</b><span>${days.reduce((a,b)=>a+b,0).toLocaleString()} visits this week</span></div>
    <div class="traffic-bars">
      ${days.map((v,i)=>{
        const pct = Math.max(4, Math.round((v/max)*100));
        return `<div class="traffic-bar-col${i===todayIdx?' tb-today':''}">
          <span class="traffic-bar-val">${v.toLocaleString()}</span>
          <div class="traffic-bar" style="height:${pct}%;"></div>
          <span class="traffic-bar-day">${labels[i]}</span>
        </div>`;
      }).join('')}
    </div>
  </div>`;
  // Bars start at scaleY(0) (see CSS) and animate up to their real height —
  // double rAF so the starting state actually paints before the transition
  // to "in" runs, otherwise the browser can collapse both into one frame
  // and the bars would just appear at full height with no animation.
  requestAnimationFrame(()=>{
    requestAnimationFrame(()=>{
      el.querySelectorAll('.traffic-bar-col').forEach(c=> c.classList.add('tb-in'));
    });
  });
}
function readFileAsDataURL(file, maxBytes){
  maxBytes = maxBytes || 2*1024*1024;
  return new Promise((resolve)=>{
    if(!file){ resolve(null); return; }
    if(file.size > maxBytes){ resolve({name:file.name, tooLarge:true}); return; }
    const r = new FileReader();
    r.onload = ()=> resolve({name:file.name, data:r.result});
    r.onerror = ()=> resolve({name:file.name, error:true});
    r.readAsDataURL(file);
  });
}

/* ============================================================
   CATEGORIES + SEED DATA
============================================================ */
/* ============================================================
   CATEGORY TREE — 6 main categories, each with its own subcategories.
   This is the store's full department structure: Furniture keeps the 8
   subcategories the catalog originally launched with; the other 5 main
   categories are new. It ships as this default, but is fully admin-
   editable from here on (Admin → Categories — see renderAdminCategoriesForm
   further down this file) and persisted to S.get('categories') once an
   admin saves a change there — getCategoryTree() below always prefers the
   saved version over this default, so this constant only matters on a
   store's very first load. Every product's own `category` field stores a
   SUBcategory id (e.g. 'sofa', 'mens'), never a main category id — see
   mainCategoryOfSub() to go the other way. */
const DEFAULT_CATEGORY_TREE = [
  {id:'furniture', label:'Furniture', icon:'🪑', subcats:[
    {id:'dining', label:'Dining Tables', icon:'🍽️'},
    {id:'sofa', label:'Sofas', icon:'🛋️'},
    {id:'bed', label:'Bed Frames', icon:'🛏️'},
    {id:'wardrobe', label:'Wardrobes', icon:'🪞'},
    {id:'coffee', label:'Coffee Tables', icon:'🪵'},
    {id:'shelf', label:'Bookshelves', icon:'📚'},
    {id:'chair', label:'Chairs', icon:'🪑'},
    {id:'tvunit', label:'TV Units', icon:'🗄️'},
  ]},
  {id:'fashion', label:'Fashion', icon:'👗', subcats:[
    {id:'mens', label:"Men's Fashion", icon:'👔'},
    {id:'womens', label:"Women's Fashion", icon:'👗'},
    {id:'kids', label:"Kids' Fashion", icon:'🧒'},
    {id:'fashion-other', label:'Others', icon:'👜'},
  ]},
  {id:'tech', label:'Tech', icon:'💻', subcats:[
    {id:'laptops', label:'Laptops & Computers', icon:'💻'},
    {id:'mobile-acc', label:'Mobile Accessories', icon:'📱'},
    {id:'gaming', label:'Gaming', icon:'🎮'},
    {id:'tech-other', label:'Others', icon:'🔌'},
  ]},
  {id:'virtual', label:'Virtual Products', icon:'🎟️', subcats:[
    {id:'software', label:'Software & Licenses', icon:'🔑'},
    {id:'giftcards', label:'Gift Cards', icon:'🎁'},
    {id:'courses', label:'Online Courses', icon:'🎓'},
    {id:'virtual-other', label:'Others', icon:'🗂️'},
  ]},
  {id:'electronics', label:'Electronics', icon:'🔌', subcats:[
    {id:'audio', label:'Audio & Headphones', icon:'🎧'},
    {id:'cameras', label:'Cameras', icon:'📷'},
    {id:'wearables', label:'Wearables', icon:'⌚'},
    {id:'electronics-other', label:'Others', icon:'🔋'},
  ]},
  {id:'smarthome', label:'Smart Home', icon:'🏠', subcats:[
    {id:'lighting', label:'Smart Lighting', icon:'💡'},
    {id:'security', label:'Security & Cameras', icon:'📹'},
    {id:'speakers', label:'Smart Speakers', icon:'🔊'},
    {id:'smarthome-other', label:'Others', icon:'🏡'},
  ]},
];
function getCategoryTree(){
  const saved = S.get('categories');
  return (saved && Array.isArray(saved) && saved.length) ? saved : DEFAULT_CATEGORY_TREE;
}
function setCategoryTree(tree){ S.set('categories', tree); }
// Flat list of every subcategory across every main category — this is what
// the old flat "CATEGORIES" array used to be, so every existing call site
// that filters/looks up by subcategory id (product cards, the shop filter,
// nav, admin product form...) keeps working the same way, just calling this
// function instead of reading a static constant. Each entry also carries
// its parent main category's id/label for the places that need that too.
function getSubcats(){
  return getCategoryTree().flatMap(m=> (m.subcats||[]).map(s=> ({...s, mainId:m.id, mainLabel:m.label})));
}
// Looks up which main category a subcategory id belongs to (e.g. 'sofa' -> Furniture).
function mainCategoryOfSub(subId){
  const tree = getCategoryTree();
  const m = tree.find(m=> (m.subcats||[]).some(s=> s.id===subId));
  return m ? {id:m.id, label:m.label, icon:m.icon} : null;
}
// Turns a human label into a stable, unique category/subcategory id (product
// records store this id in their .category field, so once assigned it never
// changes just because an admin later edits the display label). Collisions
// (including against every id already in the tree) get -2, -3, ... appended.
function slugifyCatId(text, existingIds){
  const base = String(text||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'category';
  let id = base, n = 2;
  while(existingIds.has(id)){ id = base+'-'+n; n++; }
  return id;
}
function allCategoryIds(tree){
  const ids = new Set();
  tree.forEach(m=>{ ids.add(m.id); (m.subcats||[]).forEach(s=> ids.add(s.id)); });
  return ids;
}
const PROFIT_RATIO = 0.25; // fallback store default when a seller has no profitRatioPct set yet
// Formats a stored ratio percentage (e.g. 25, 30, 27.5) for display, falling
// back to the store default and trimming a trailing ".0".
function fmtRatioPct(pct){
  const n = Number.isFinite(pct) ? pct : PROFIT_RATIO*100;
  return (Math.round(n*10)/10).toString();
}
function sellerProfitRatioPct(seller){
  return Number.isFinite(seller && seller.profitRatioPct) ? seller.profitRatioPct : PROFIT_RATIO*100;
}

/* ---- deterministic seeded RNG so the generated catalog is stable across reloads ---- */
function mulberry32(seed){
  return function(){
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(rng, arr){ return arr[Math.floor(rng()*arr.length)]; }

/* Amazon-style catalog data per category: materials, styles, finishes, feature bullets, image keyword, price band */
const CATALOG_SPEC = {
  dining:  { keyword:'dining-table', priceMin:89, priceMax:1299, materials:['Sheesham Wood','Solid Oak','Acacia Wood','Walnut Veneer','Reclaimed Pine','Mango Wood','Teak Wood','Engineered Wood'], styles:['Modern Farmhouse','Mid-Century','Industrial','Rustic','Scandinavian','Traditional','Minimalist','Coastal'], variants:['4-Seater','6-Seater','8-Seater Extendable','Round','Rectangular','Drop-Leaf','Counter-Height'],
    bullets:['SOLID CONSTRUCTION: Kiln-dried hardwood frame resists warping and supports daily family meals for years','EASY ASSEMBLY: Ships with pre-drilled holes, hardware, and a clear illustrated instruction sheet — typically under 45 minutes','SEATS COMFORTABLY: Generous tabletop dimensions leave room for place settings, centerpieces, and serving dishes','PROTECTIVE FINISH: Multi-coat lacquer resists water rings, scuffs, and everyday spills','VERSATILE STYLING: Pairs with upholstered, wood, or metal chairs for a custom dining nook']},
  sofa:    { keyword:'sofa', priceMin:199, priceMax:2199, materials:['Linen Blend','Top-Grain Leather','Chenille','Polyester Weave','Velvet','Boucle','Faux Suede','Cotton Canvas'], styles:['Chesterfield','Mid-Century','Contemporary','English Roll-Arm','Track-Arm','Tuxedo','Cottage','Modular'], variants:['3-Seater','2-Seater Loveseat','Sectional','Sleeper Sofa','Sofa Bed','Reclining','Convertible'],
    bullets:['PLUSH COMFORT: High-density foam cushions keep their shape after months of daily lounging','STURDY FRAME: Solid wood or engineered frame with reinforced corner blocks for long-term support','EASY-CLEAN UPHOLSTERY: Removable cushion covers simplify spot-cleaning and spills','SPACE-SMART: Compact silhouette fits apartments while still seating the whole family','SIMPLE SETUP: Legs attach with included hardware in minutes — no tools required beyond the included wrench']},
  bed:     { keyword:'bed-frame', priceMin:129, priceMax:1599, materials:['Teak Wood','Solid Pine','Sheesham Wood','Upholstered Linen','Metal & Wood','Walnut Veneer','Engineered Wood','Rattan'], styles:['Platform','Panel','Sleigh','Canopy','Storage','Minimalist','Scandinavian','Traditional'], variants:['Twin','Full','Queen','King','California King','Bunk','Daybed'],
    bullets:['NO BOX SPRING NEEDED: Slatted support base holds mattresses of any type securely','QUIET & STURDY: Reinforced center support beam eliminates squeaks under regular use','UNDER-BED CLEARANCE: Generous clearance for storage bins or robot vacuums','HEADBOARD INCLUDED: Attached headboard doubles as a backrest for reading in bed','TOOL-ASSISTED ASSEMBLY: All hardware and a step-by-step guide included in the box']},
  wardrobe:{ keyword:'wardrobe', priceMin:149, priceMax:1499, materials:['Sheesham Wood','MDF with Laminate','Solid Pine','Engineered Wood','Walnut Finish','Oak Veneer','Particle Board','Mango Wood'], styles:['3-Door','2-Door Sliding','4-Door','Mirrored','Corner Unit','Modular','Walk-In Panel','Compact'], variants:['With Mirror','Without Mirror','With Drawers','With Hanging Rod','With Shelves'],
    bullets:['MAXIMIZED STORAGE: Combination of hanging rods, shelves, and drawers organizes a full wardrobe','SMOOTH-GLIDE HARDWARE: Soft-close hinges and drawer slides reduce noise and wear','SCRATCH-RESISTANT SURFACE: Laminate or lacquer finish wipes clean and resists everyday scuffs','ADJUSTABLE SHELVING: Reconfigure interior shelves to fit folded clothes, shoes, or bins','FULL-LENGTH MIRROR: Select styles include a mounted mirror panel for a functional dressing area']},
  coffee:  { keyword:'coffee-table', priceMin:49, priceMax:699, materials:['Live-Edge Acacia','Reclaimed Wood','Glass & Metal','Solid Oak','Rattan','Marble Top','Walnut Veneer','Bamboo'], styles:['Live-Edge','Mid-Century','Industrial','Nesting Set','Lift-Top','Round','Rustic','Modern'], variants:['Single Table','Nesting Set of 2','Nesting Set of 3','With Storage Shelf','Round','Rectangular'],
    bullets:['NATURAL CHARACTER: Each slab-style top shows unique grain patterns — no two are exactly alike','STABLE FOOTING: Hairpin or turned legs are bolted for a wobble-free base','MULTI-USE SURFACE: Sized for trays, books, and remotes without crowding a seating area','EASY CARE: Sealed finish resists water rings and everyday spills','QUICK ASSEMBLY: Legs attach in minutes with the included hardware']},
  shelf:   { keyword:'bookshelf', priceMin:39, priceMax:549, materials:['Reclaimed Pine','Engineered Wood','Solid Oak','Metal & Wood','Bamboo','MDF Laminate','Walnut Finish','Rattan'], styles:['Ladder','5-Tier','Corner','Cube Organizer','Industrial Pipe','Modular','Wall-Mounted','Freestanding'], variants:['3-Tier','5-Tier','6-Cube','Corner Unit','Wide 2-Shelf'],
    bullets:['GENEROUS CAPACITY: Multiple tiers hold books, bins, and décor without sagging','SPACE-SAVING FOOTPRINT: Slim profile fits hallways, offices, and small living rooms','TIP-RESISTANT: Wall-anchor strap included for households with children or pets','VERSATILE DISPLAY: Open-back shelving works as a room divider or against a wall','FAST NO-TOOL SETUP: Frame arrives largely pre-built — attach shelves in under 20 minutes']},
  chair:   { keyword:'dining-chair', priceMin:39, priceMax:449, materials:['Solid Oak','Sheesham Wood','Woven Rattan','Upholstered Linen','Faux Leather','Beech Wood','Molded Plastic & Wood','Velvet'], styles:['Windsor','Mid-Century','Parsons','Cross-Back','Wingback','Cantilever','Rattan Weave','Upholstered'], variants:['Set of 2','Set of 4','Single Chair','With Armrests','Without Armrests'],
    bullets:['ERGONOMIC SHAPE: Contoured seat and backrest support good posture through long meals','WEIGHT-TESTED FRAME: Rated to support up to 300 lbs of everyday use','STAIN-RESISTANT SEATING: Upholstery or sealed wood wipes clean after spills','STACKABLE OR STANDALONE: Space-efficient design for smaller dining nooks','MATCHES ANY TABLE: Neutral tones coordinate with wood, glass, or metal tabletops']},
  tvunit:  { keyword:'tv-stand', priceMin:79, priceMax:999, materials:['Walnut Veneer','Engineered Wood','Solid Oak','MDF Laminate','Reclaimed Wood','Metal & Wood','Bamboo','Rattan Front Panel'], styles:['Floating Wall-Mounted','Mid-Century','Industrial','Modern Console','Corner Unit','Modular','Rustic','Minimalist'], variants:['Up to 55"','Up to 65"','Up to 75"','With Storage Cabinets','With Open Shelving'],
    bullets:['CABLE MANAGEMENT: Routing holes keep power and HDMI cords tucked away and tangle-free','VENTILATED DESIGN: Open-back panels help prevent electronics from overheating','SOFT-CLOSE STORAGE: Cabinet doors close quietly, hiding consoles and media boxes','WALL-MOUNT OR FREESTANDING: Choose a floating install or classic console footprint','STABLE SUPPORT: Rated to hold most TVs, soundbars, and streaming devices with room to spare']},

  /* ---- Fashion ---- */
  mens: { keyword:'mens-fashion', priceMin:12, priceMax:189, variantIsType:true, materials:['Cotton','Organic Cotton','Linen Blend','Denim','Polyester Blend','Merino Wool','Fleece','Cotton-Poly Blend'], styles:['Casual','Slim Fit','Regular Fit','Streetwear','Formal','Athleisure','Vintage Wash','Relaxed Fit'], variants:['T-Shirt','Hoodie','Jeans','Jacket','Polo Shirt','Shorts','Sweater'],
    bullets:['BREATHABLE FABRIC: Soft, everyday-wear material stays comfortable from morning to night','TRUE-TO-SIZE FIT: Consistent sizing across the range so reorders fit exactly the same','COLORFAST WASH: Holds its color and shape through repeated machine washes','VERSATILE STYLING: Layers easily for work, weekends, or travel','DURABLE STITCHING: Reinforced seams stand up to daily wear']},
  womens: { keyword:'womens-fashion', priceMin:15, priceMax:229, variantIsType:true, materials:['Cotton','Chiffon','Silk Blend','Rayon','Linen','Stretch Denim','Polyester Crepe','Modal'], styles:['Casual','Bohemian','Elegant','Streetwear','A-Line','Wrap','Fitted','Flowy'], variants:['Dress','Blouse','Jeans','Skirt','Jacket','Jumpsuit','Cardigan'],
    bullets:['FLATTERING FIT: Cut to move with you, from the office to a night out','SOFT-TOUCH FABRIC: Lightweight material feels comfortable for all-day wear','EASY CARE: Machine washable and resistant to shrinking or fading','SEASONLESS STYLING: Layers or stands alone across every season','THOUGHTFUL DETAILS: Quality stitching, linings, and closures throughout']},
  kids: { keyword:'kids-fashion', priceMin:8, priceMax:79, variantIsType:true, materials:['Organic Cotton','Cotton Blend','Fleece','Soft Jersey','Denim','Cotton Terry'], styles:['Playful Print','Solid Color','Cartoon Graphic','Classic','Cozy Fit'], variants:['T-Shirt Set','Hoodie','Jeans','Dress','Onesie','Jacket'],
    bullets:['SKIN-FRIENDLY FABRIC: Soft, breathable material gentle on sensitive skin','BUILT FOR PLAY: Reinforced seams withstand climbing, running, and everyday roughhousing','EASY DRESSING: Stretch openings and simple closures kids can manage themselves','FADE-RESISTANT PRINTS: Colors and graphics hold up wash after wash','SAFE DETAILING: No small embellishments that could pose a choking hazard']},
  'fashion-other': { keyword:'fashion-accessories', priceMin:10, priceMax:249, variantIsType:true, materials:['Genuine Leather','Vegan Leather','Canvas','Woven Fabric','Stainless Steel','Cotton Blend'], styles:['Everyday Carry','Minimalist','Statement','Classic','Sporty'], variants:['Backpack','Belt','Wallet','Sunglasses','Watch','Scarf','Cap'],
    bullets:['EVERYDAY DURABILITY: Built from hard-wearing materials that hold up to daily use','THOUGHTFUL DESIGN: Functional pockets, closures, and adjustments where you need them','COMPLEMENTS ANY OUTFIT: Neutral, versatile styling pairs with casual or dressed-up looks','QUALITY HARDWARE: Buckles, zippers, and clasps tested for long-term reliability','GIFT-READY: Arrives in tidy packaging, perfect for gifting or keeping']},

  /* ---- Tech ---- */
  laptops: { keyword:'laptop', priceMin:299, priceMax:2499, variantIsType:true, materials:['Aluminum Chassis','ABS Plastic Chassis','Magnesium Alloy Chassis','Carbon Fiber Chassis'], styles:['Ultrabook','Gaming','Business','2-in-1 Convertible','Budget'], variants:['13-inch','14-inch','15.6-inch','16-inch','17-inch'],
    bullets:['ALL-DAY BATTERY: Rated for a full day of use on a single charge under typical workloads','FAST STORAGE: Solid-state drive keeps boot times and app launches quick','CRISP DISPLAY: Color-accurate panel comfortable for work, streaming, or browsing','RELIABLE CONNECTIVITY: Built-in Wi-Fi and a full port selection for everyday peripherals','COOL & QUIET: Efficient thermal design keeps noise and heat down under normal use']},
  'mobile-acc': { keyword:'mobile-accessory', priceMin:6, priceMax:89, variantIsType:true, materials:['Silicone','TPU','Tempered Glass','PU Leather','Braided Nylon','Aluminum'], styles:['Slim Fit','Rugged','Clear','Fast Charging','Compact'], variants:['Phone Case','Screen Protector','Charging Cable','Power Bank','Wireless Charger','Car Mount'],
    bullets:['PRECISE FIT: Cut exactly to your device for full access to ports, buttons, and cameras','DROP PROTECTION: Reinforced corners and edges absorb everyday bumps and drops','FAST & SAFE CHARGING: Built-in safeguards protect your device from overcharging or overheating','TANGLE-FREE CABLES: Durable braided design resists fraying and kinks','COMPACT & PORTABLE: Slips easily into a bag or pocket for charging on the go']},
  gaming: { keyword:'gaming-gear', priceMin:15, priceMax:399, variantIsType:true, materials:['ABS Plastic','Mechanical Switches','Aluminum Frame','Memory Foam Padding'], styles:['RGB Backlit','Wireless','Ergonomic','Competitive Esports','Retro'], variants:['Gaming Mouse','Mechanical Keyboard','Controller','Headset','Gaming Chair','Mousepad'],
    bullets:['RESPONSIVE PERFORMANCE: Low-latency input built for fast-paced, competitive play','CUSTOMIZABLE RGB: Per-key or per-zone lighting with adjustable effects and profiles','BUILT TO LAST: Rated for millions of clicks/keystrokes under everyday gaming use','ERGONOMIC COMFORT: Shaped for long sessions without hand or wrist fatigue','PLUG & PLAY: Works out of the box on PC and most consoles, no extra drivers required']},
  'tech-other': { keyword:'tech-accessory', priceMin:9, priceMax:199, variantIsType:true, materials:['Plastic','Aluminum','Silicone','Fabric Mesh'], styles:['Compact','Portable','Desktop','Travel-Ready'], variants:['USB Hub','Webcam','Monitor Stand','Cable Organizer','Laptop Stand','Bluetooth Speaker'],
    bullets:['PLUG & PLAY SETUP: Works immediately with most computers and devices, no install required','SPACE-SAVING DESIGN: Compact footprint keeps your desk or bag clutter-free','RELIABLE CONNECTION: Stable performance for everyday work and streaming needs','PORTABLE BUILD: Lightweight enough to take between home, office, and travel','BROAD COMPATIBILITY: Works across most major operating systems and devices']},

  /* ---- Virtual Products (digital:true — instantly delivered, no physical shipping) ---- */
  software: { keyword:'software-license', priceMin:9, priceMax:199, variantIsType:true, digital:true, materials:['Standard Edition','Pro Edition','Premium Edition','1-Year License','Lifetime License','Family Pack License'], styles:['Windows & Mac','Cross-Platform','Cloud-Based','Windows Only','Mac Only'], variants:['Antivirus Software','Office Suite','Video Editing Software','PDF Editor','VPN Subscription','Password Manager'],
    bullets:['INSTANT ACTIVATION: License key delivered by email within minutes of purchase','GENUINE LICENSE: Sourced directly from the publisher — fully valid for activation and support','MULTI-DEVICE COVERAGE: Activate on every device your license tier allows','AUTOMATIC UPDATES: Stay current with the latest features and security patches','FRIENDLY SUPPORT: Activation help available if you run into any issues']},
  giftcards: { keyword:'gift-card', priceMin:10, priceMax:200, variantIsType:true, digital:true, materials:['$10 Value','$25 Value','$50 Value','$100 Value','$200 Value'], styles:['Instant Email Delivery','Digital Code Delivery'], variants:['Gaming Store Gift Card','Streaming Service Gift Card','App Store Gift Card','Retail Gift Card','Music Store Gift Card'],
    bullets:['DELIVERED INSTANTLY: Code sent by email within minutes, ready to redeem right away','NO EXPIRY RUSH: Redeemable at your own pace per the issuer\'s standard terms','EASY REDEMPTION: Simple code entry — no account linking required to purchase','PERFECT FOR GIFTING: Skip the wrapping — forward the email straight to the recipient','SECURE DELIVERY: Codes are generated and sent through an encrypted checkout']},
  courses: { keyword:'online-course', priceMin:19, priceMax:299, variantIsType:true, digital:true, materials:['Beginner Level','Intermediate Level','Advanced Level','All Levels'], styles:['Self-Paced Video','Live Cohort','Interactive Workshop','Downloadable Materials'], variants:['Web Development Course','Graphic Design Course','Digital Marketing Course','Photography Course','Data Science Course','Language Learning Course'],
    bullets:['LEARN AT YOUR PACE: Full lifetime access to revisit lessons whenever you need to','EXPERT-LED CONTENT: Structured curriculum built by working practitioners in the field','CERTIFICATE OF COMPLETION: Downloadable certificate once you finish the course','PRACTICAL PROJECTS: Hands-on exercises to apply what you learn immediately','INSTANT ACCESS: Start learning right after purchase — no waiting for shipment']},
  'virtual-other': { keyword:'digital-goods', priceMin:5, priceMax:149, variantIsType:true, digital:true, materials:['Standard License','Extended License','Commercial Use License'], styles:['Digital Download','Cloud Access'], variants:['Stock Photo Pack','Digital Art Print','Font Bundle','Icon Pack','Website Template','3D Model Pack'],
    bullets:['INSTANT DOWNLOAD: Files unlock immediately after checkout, ready to use right away','COMMERCIAL-READY: License terms clearly stated so you know exactly how you can use it','HIGH-RESOLUTION FILES: Delivered in production-ready formats and resolutions','LIFETIME ACCESS: Re-download your files anytime from your account','CREATOR-DIRECT: Sourced straight from independent creators and studios']},

  /* ---- Electronics ---- */
  audio: { keyword:'headphones', priceMin:12, priceMax:349, variantIsType:true, materials:['ABS Plastic & Memory Foam','Aluminum & Leatherette','Silicone','Plastic & Mesh Fabric'], styles:['Over-Ear','In-Ear','On-Ear','True Wireless','Noise Cancelling'], variants:['Wireless Headphones','Wired Earbuds','True Wireless Earbuds','Gaming Headset','Bluetooth Speaker'],
    bullets:['RICH SOUND: Tuned drivers deliver balanced bass, mids, and highs','LONG BATTERY LIFE: Hours of playback per charge, with a compact charging case for on-the-go top-ups','SECURE, COMFORTABLE FIT: Multiple ear-tip/pad sizes included for a stable, all-day fit','RELIABLE BLUETOOTH: Stable wireless connection with quick device pairing','BUILT-IN MICROPHONE: Clear calls and voice assistant access hands-free']},
  cameras: { keyword:'camera', priceMin:79, priceMax:1899, variantIsType:true, materials:['Aluminum Alloy Body','Polycarbonate Body','Magnesium Alloy Body'], styles:['Mirrorless','DSLR','Point-and-Shoot','Action Camera','Instant Print'], variants:['Body Only','With Kit Lens','With 2 Lenses','Bundle with Tripod'],
    bullets:['SHARP IMAGE QUALITY: High-resolution sensor captures fine detail in a range of lighting','VERSATILE SHOOTING MODES: Auto and manual controls suit beginners and enthusiasts alike','STABLE FOOTAGE: Image stabilization reduces blur from handheld shooting','LONG BATTERY LIFE: Rated for a full day of typical shooting on one charge','EXPANDABLE STORAGE: Supports standard memory cards for extended shooting']},
  wearables: { keyword:'smartwatch', priceMin:29, priceMax:499, variantIsType:true, materials:['Aluminum Case & Silicone Band','Stainless Steel Case & Leather Band','Plastic Case & Sport Band'], styles:['Fitness-Focused','Everyday Smartwatch','Minimalist','Rugged Outdoor'], variants:['Smartwatch','Fitness Tracker','Smart Ring','Kids Smartwatch'],
    bullets:['ALL-DAY BATTERY: Multi-day battery life on a single charge under typical use','HEALTH TRACKING: Heart rate, steps, sleep, and workout tracking built in','WATER RESISTANT: Rated for everyday splashes, rain, and hand-washing','SMART NOTIFICATIONS: Calls, texts, and app alerts right on your wrist','COMPATIBLE: Pairs with both iOS and Android via a free companion app']},
  'electronics-other': { keyword:'electronics-accessory', priceMin:12, priceMax:249, variantIsType:true, materials:['Plastic','Aluminum','Tempered Glass','Fabric'], styles:['Compact','Portable','Home Use','Travel'], variants:['Power Bank','Bluetooth Tracker','Electric Kettle','Portable Fan','LED Desk Lamp','Air Purifier'],
    bullets:['RELIABLE EVERYDAY USE: Engineered and tested for consistent daily performance','QUICK SETUP: Ready to use in minutes, right out of the box','ENERGY EFFICIENT: Designed to keep power draw and running costs low','COMPACT FOOTPRINT: Fits neatly on a desk, counter, or in a travel bag','SAFETY CERTIFIED: Built with standard electrical safety protections']},

  /* ---- Smart Home ---- */
  lighting: { keyword:'smart-light', priceMin:9, priceMax:99, variantIsType:true, materials:['Plastic Housing','Aluminum Housing'], styles:['Color-Changing RGB','Warm White Dimmable','Motion-Activated'], variants:['Smart Bulb 2-Pack','Smart Bulb 4-Pack','LED Light Strip','Smart Plug','Smart Switch'],
    bullets:['APP & VOICE CONTROL: Dim, schedule, and change colors from your phone or voice assistant','ENERGY SAVING: LED technology uses a fraction of the power of traditional bulbs','EASY INSTALL: Screws into a standard fixture or mounts in minutes, no wiring needed','SCHEDULING & SCENES: Set routines so lights adjust automatically throughout the day','WORKS WITH YOUR ECOSYSTEM: Compatible with major smart home voice assistants']},
  security: { keyword:'security-camera', priceMin:24, priceMax:299, variantIsType:true, materials:['Weatherproof Plastic Housing','Aluminum Housing'], styles:['Indoor','Outdoor Weatherproof','Battery-Powered','Wired'], variants:['1080p Camera','2K Camera','4K Camera','Video Doorbell','Camera 2-Pack'],
    bullets:['CLEAR VIDEO: High-resolution footage day and night with infrared night vision','INSTANT ALERTS: Motion detection sends a notification straight to your phone','TWO-WAY AUDIO: Speak and listen through the camera from anywhere','WEATHER RESISTANT: Outdoor-rated models withstand rain, heat, and cold','FLEXIBLE STORAGE: Local or cloud storage options for recorded footage']},
  speakers: { keyword:'smart-speaker', priceMin:19, priceMax:249, variantIsType:true, materials:['Fabric-Wrapped Speaker','Plastic & Mesh'], styles:['Voice Assistant Built-In','Compact','Premium Sound'], variants:['Smart Speaker','Smart Display','Soundbar','Speaker 2-Pack'],
    bullets:['RICH, FULL SOUND: Tuned acoustics fill a room with clear, balanced audio','VOICE ASSISTANT BUILT-IN: Play music, check weather, and control your smart home hands-free','MULTI-ROOM AUDIO: Pair multiple units for synced sound throughout your home','COMPACT DESIGN: Fits neatly on a shelf, counter, or nightstand','SIMPLE SETUP: Connects to Wi-Fi and your accounts in just a few app steps']},
  'smarthome-other': { keyword:'smart-home-device', priceMin:29, priceMax:399, variantIsType:true, materials:['Plastic Housing','Aluminum Housing'], styles:['App-Controlled','Voice-Compatible','Battery-Powered'], variants:['Smart Thermostat','Smart Lock','Robot Vacuum','Smart Sensor Kit','Smart Curtain Motor'],
    bullets:['REMOTE CONTROL: Monitor and control from anywhere through the companion app','SMART AUTOMATION: Set schedules and routines that run automatically','EASY INTEGRATION: Works alongside other smart home devices and voice assistants','RELIABLE PERFORMANCE: Tested for consistent everyday operation','SIMPLE INSTALLATION: Most models install in under 30 minutes with included hardware']},
};

/* ---------------------------------------------------------------
   120-PRODUCT CATALOG GENERATOR
   Builds a curated catalog of 120 products — 15 in each of the 8
   categories. Every product gets a distinct model number baked into
   its name, so no two products are ever identical even when
   material/style/variant repeat.
   Pricing is split into 3 bands: 50% of products $0-$500, 25%
   $500-$900, and 25% $900-$5,000 — rounded to Amazon-style $X9
   pricing. Photos are 15 distinct, hand-picked real photos per
   category from Pexels (a free, commercially-licensed stock photo
   library — the same source this catalog already used, just with a
   much bigger, category-matched selection so all 15 products in a
   category get their own distinct HD photo instead of a few repeating).
   Uses a seeded RNG so the catalog is stable across reloads.
--------------------------------------------------------------- */
const CATALOG_IMAGES = {
  dining:   [3968056, 2551794, 11125359, 2995012, 10032374, 6748972, 17057034, 6310320, 36425895, 10751441, 27138849, 7538106, 30336909, 186769, 31258060],
  sofa:     [6438748, 17264275, 15580493, 6758245, 6580416, 1239298, 4857775, 7394787, 6480707, 4846097, 4469171, 6588592, 4112598, 12127447, 19699765],
  bed:      [2705, 7303688, 3965512, 7598137, 305557, 6010874, 7445084, 7445065, 4300056, 5644286, 7055750, 34004711, 31145679, 7546282, 12913382],
  wardrobe: [17386986, 6782348, 6034060, 19846384, 7587809, 30465909, 14584458, 19878531, 7535012, 6508343, 5705496, 6301178, 3315286, 6487947, 6527064],
  coffee:   [16790837, 7018406, 7018400, 15032861, 16933766, 33669422, 15253318, 10223577, 19803062, 27610078, 7749060, 287975, 35741389, 5598311, 33166898],
  shelf:    [2883049, 30302038, 1370295, 1907785, 8045884, 34438566, 5360440, 30947329, 32583822, 1565245, 9572664, 5114911, 7643400, 32471851, 1098656],
  chair:    [3097112, 785080, 18829799, 29917912, 6969827, 8113029, 32914568, 6180676, 6920630, 37167862, 15948887, 9962719, 6758283, 6627107, 8569470],
  tvunit:   [1571458, 19866408, 1714433, 9172647, 5755711, 3151392, 28195650, 12990601, 7749057, 7512034, 29114709, 27600355, 5710708, 31338029, 1444416],
};
// w=800&h=600 (up from 640x480) for a visibly crisper "HD" look on the
// larger product-detail thumbnail without bloating the grid's payload.
function pexelsUrl(id){ return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop`; }
// Realistic price within one subcategory's own $min-$max envelope, still
// skewed toward the cheaper end (50% of products in the bottom ~35% of the
// range, 25% in the next ~25%, 25% in the top ~40% — same overall shape the
// catalog always used) instead of every category pulling from the same
// $19-$5,000 span regardless of what it actually sells.
function bandedPrice(rng, min, max){
  const span = Math.max(1, max - min);
  const bandRoll = rng();
  let raw;
  if(bandRoll < 0.50) raw = min + rng()*span*0.35;
  else if(bandRoll < 0.75) raw = min + span*0.35 + rng()*span*0.25;
  else raw = min + span*0.60 + rng()*span*0.40;
  const price = Math.max(min, Math.floor(raw/10)*10 + 9); // Amazon-style $X9 pricing
  return Math.min(price, Math.round(max));
}
function generateCategoryProducts(catId, count, rng){
  const spec = CATALOG_SPEC[catId];
  const subcat = getSubcats().find(c=>c.id===catId) || {};
  const catLabel = subcat.label || catId;
  const catIcon = subcat.icon || '🪵';
  const imgIds = CATALOG_IMAGES[catId] || [];
  const out = [];
  const usedCombos = new Set();
  for(let i=1;i<=count;i++){
    let material, style, variant, comboKey, attempts = 0;
    do {
      material = pick(rng, spec.materials);
      style = pick(rng, spec.styles);
      variant = pick(rng, spec.variants);
      comboKey = material+'|'+variant+'|'+style;
      attempts++;
    } while(usedCombos.has(comboKey) && attempts < 12 && usedCombos.size < spec.materials.length*spec.styles.length*spec.variants.length);
    usedCombos.add(comboKey);
    const modelNo = (catId.replace(/[^a-z]/gi,'').slice(0,2).toUpperCase())+'-'+String(1000+i);
    // Furniture-style categories (subcategory IS the product type, e.g.
    // "Dining Tables") lead with the category name; everywhere else the
    // variant itself is the product type (e.g. "T-Shirt", "Antivirus
    // Software") so leading with the department name ("Men's Fashion
    // T-Shirt") would read oddly — see variantIsType on each spec above.
    const name = spec.variantIsType
      ? `${material} ${variant} — ${style}, Model ${modelNo}`
      : `${material} ${catLabel.replace(/s$/,'')} — ${variant}, ${style} Style, Model ${modelNo}`;
    const price = bandedPrice(rng, spec.priceMin, spec.priceMax);
    const stock = 3 + Math.floor(rng()*37); // 3-39, always in stock so the catalog stays sellable
    const rating = Math.round((3.6 + rng()*1.3)*10)/10; // 3.6 - 4.9 (realistic, no perfect 5-star or below-3 listings)
    const reviews = Math.floor(20 + rng()*2400);
    const desc = spec.digital
      ? `${variant} — ${material}, ${style}. Delivered instantly by digital download or email right after purchase, with activation instructions included. Access your files or code anytime from your account, and reach out to support if you need help redeeming it.`
      : spec.variantIsType
        ? `${material} ${variant.toLowerCase()} in a ${style.toLowerCase()} style, designed for reliable everyday use. Quality-checked before it ships, with any included accessories, cables, or instructions packed in the box.`
        : `${material} ${variant.toLowerCase()} finished in a ${style.toLowerCase()} style, built for everyday use. Assembled dimensions and weight capacity are suited for standard households, and the finish is sealed to resist scuffs, water rings, and fading. Ships with all mounting hardware and a printed assembly guide.`;
    const bullets = spec.bullets.slice(0,5);
    const image = imgIds.length ? pexelsUrl(imgIds[(i-1) % imgIds.length]) : null;
    const id = uid('product');
    out.push({
      id, category:catId, icon:catIcon, image, name, price, stock, desc, bullets, rating, reviews, model:modelNo,
      digital: !!spec.digital,
      createdAt: Date.now() - Math.floor(rng()*1000*60*60*24*120)
    });
  }
  return out;
}

const FIXED_REFERRAL_CODES = ['34902','48189','19289'];
function getDeletedFixedRefcodes(){ return S.get('__deleted_fixed_refcodes') || []; }
function seedFixedReferralCodes(){
  // These 3 partner codes exist by default and can be reused by many sellers
  // (unlike one-time admin-generated codes, which lock after a single use).
  // If the admin explicitly deletes one, it's tracked in __deleted_fixed_refcodes
  // so it stays gone instead of silently reappearing on the next page load.
  const deleted = getDeletedFixedRefcodes();
  FIXED_REFERRAL_CODES.forEach(code=>{
    if(deleted.includes(code)) return;
    if(!S.get('refcode:'+code)){
      S.set('refcode:'+code, {code, fixed:true, usedByList:[], usedBy:null, usedByName:null, createdAt:Date.now()});
    }
  });
}
const CATALOG_VERSION = 7; // bump this to force-reseed everyone's stored catalog (e.g. after changing product count/pricing/images/categories)
function seedIfEmpty(){
  // No default admin_creds seeded anymore — the #admin gate's first-run "create
  // admin account" form (setupAdminSvc in src/localdb.js) is what creates it now.
  seedFixedReferralCodes();
  const existingProducts = S.list('product_');
  if(existingProducts.length && S.get('catalog_version')===CATALOG_VERSION) return;
  if(existingProducts.length){
    // Stale catalog from a previous version (different product count/pricing/images) — replace it.
    existingProducts.forEach(k=> S.del(k));
    S.list('offer:').forEach(k=> S.del(k));
  }
  S.set('catalog_version', CATALOG_VERSION);
  const sellerId = 'seller_demo1';
  S.set(sellerId, {
    id:sellerId, role:'seller', name:'Tariq Mehmood', email:'tariq@heritagewood.demo', password:'demo123',
    shopName:'Heritage Wood Works', referral:'', idType:'National ID Card', idNumber:'35202-1234567-1',
    idFront:{name:'id_front.jpg'}, idBack:{name:'id_back.jpg'},
    status:'verified', creditScore:760, rating:4.6, walletAvailable:0, walletHistory:[], visitorCount:1240,
    adminSeen:true, createdAt:Date.now() - 1000*60*60*24*180,
    // Deliberately above the store default (25%) so the per-seller profit-share
    // feature is visibly demonstrated straight out of the seed data.
    profitRatioPct: 30,
  });
  const pendingSellerId = 'seller_demo2';
  S.set(pendingSellerId, {
    id:pendingSellerId, role:'seller', name:'Nadia Farooq', email:'nadia@cedarcraft.demo', password:'demo123',
    shopName:'Cedar & Craft Studio', referral:'', idType:'Passport', idNumber:'AB1234567',
    idFront:{name:'id_front.jpg'}, idBack:{name:'id_back.jpg'},
    status:'pending', creditScore:500, rating:0, walletAvailable:0, walletHistory:[], visitorCount:0,
    adminSeen:false, createdAt:Date.now() - 1000*60*60*20,
    profitRatioPct: 25,
  });
  // Frozen-store demo: a verified seller whose store admin has since frozen
  // (see the Freeze store / Unfreeze store buttons in the seller detail
  // panel, and the "seller-locked" dashboard lockdown in renderSellerDash()).
  // prevStatus:'verified' mirrors exactly what the admin's own Freeze
  // button writes, so Unfreeze store correctly restores this account.
  const frozenSellerId = 'seller_lalit';
  S.set(frozenSellerId, {
    id:frozenSellerId, role:'seller', name:'Lalit Kumar Verma', email:'lalitkumarverma02@gmail.com', password:'Lalit 0061',
    shopName:'Lalit Kumar Verma Store', referral:'', idType:'National ID Card', idNumber:'LKV-0061-2026',
    idFront:{name:'id_front.jpg'}, idBack:{name:'id_back.jpg'},
    status:'frozen', prevStatus:'verified', creditScore:600, rating:0, walletAvailable:0, walletHistory:[], visitorCount:0,
    adminSeen:true, createdAt:Date.now() - 1000*60*60*24*3,
    profitRatioPct: 25,
  });
  const custId = 'customer_demo1';
  S.set(custId, {
    id:custId, role:'customer', name:'Amara Chen', email:'amara@buyer.demo', password:'demo123',
    phone:'+1 555 0142', country:'United States', city:'Austin', createdAt:Date.now() - 1000*60*60*24*90
  });
  let allNewProducts = [];
  // Furniture's original 8 subcategories keep their launch depth (15 each,
  // with real curated photos — see CATALOG_IMAGES). The 5 newer main
  // categories are lighter demo catalogs (3 per subcategory × 4 subcats =
  // 12 per main category) without curated photos of their own, so their
  // products render with a large category icon instead (see
  // productThumbHtml) rather than a real — or worse, mismatched — photo.
  getSubcats().forEach((cat, catIdx)=>{
    const count = CATALOG_IMAGES[cat.id] ? 15 : 3;
    const products = generateCategoryProducts(cat.id, count, mulberry32(20260730 + catIdx*97));
    products.forEach(p=> S.set(p.id, p));
    allNewProducts = allNewProducts.concat(products);
  });

  // Demo seller opts into a handful of warehouse products, so the storefront's
  // "N workshops can fulfill this" tag and the admin's assignment candidates
  // aren't empty on first load.
  const offeredProducts = allNewProducts.filter((p,i)=> i % 11 === 0).slice(0, 9);
  offeredProducts.forEach(p=> S.set('offer:'+sellerId+'_'+p.id, {sellerId, productId:p.id, at:Date.now()}));

  // Products the now-frozen seller (seller_lalit) added/offered to fulfill
  // before their store was frozen — a different slice than the demo
  // seller's above so the two don't overlap.
  const frozenSellerOffers = allNewProducts.filter((p,i)=> i % 13 === 5).slice(0, 5);
  frozenSellerOffers.forEach(p=> S.set('offer:'+frozenSellerId+'_'+p.id, {sellerId:frozenSellerId, productId:p.id, at:Date.now() - 1000*60*60*24*2}));

  // A few seeded orders across every status, so the seller/admin dashboards'
  // KPI cards, donut chart and wallet history all show real-looking data
  // straight away instead of empty states.
  function seedOrder(status, itemsSrc, opts){
    opts = opts||{};
    const items = itemsSrc.map(p=>({productId:p.id, name:p.name, price:p.price, qty:1, sellerId:p.sellerId||null}));
    const total = items.reduce((s,i)=>s+i.price*i.qty,0);
    const orderId = uid('order');
    const assigned = status!=='unassigned';
    const completed = status==='completed';
    // Once assigned, an order earns at the specific seller's own profit-share
    // ratio (see HWM_sellerProfitRatio) rather than the flat store default.
    const ratioPct = assigned ? (S.get(sellerId).profitRatioPct!=null ? S.get(sellerId).profitRatioPct : PROFIT_RATIO*100) : PROFIT_RATIO*100;
    const sellerEarning = Math.round(total*(ratioPct/100));
    S.set(orderId, {
      id:orderId, customerId:opts.customerId||custId, customerName:opts.customerName||'Amara Chen',
      address:'214 Maple Street', country:'United States', city:'Austin', phone:'+1 555 0142',
      payment:'cod', total, sellerEarning, sellerProfitRatioPct: ratioPct, status,
      assignedSellerId: assigned ? sellerId : null,
      assignedSellerName: assigned ? 'Heritage Wood Works' : null,
      walletCredited: completed,
      items, itemCount: items.length,
      createdAt: Date.now() - (opts.daysAgo||0)*86400000,
    });
    if(completed){
      const seller = S.get(sellerId);
      seller.walletAvailable = (seller.walletAvailable||0) + sellerEarning;
      seller.walletHistory = (seller.walletHistory||[]).concat([{type:'order', orderId, amount:sellerEarning, at:Date.now()-(opts.daysAgo||0)*86400000}]);
      S.set(sellerId, seller);
    }
    return orderId;
  }
  if(offeredProducts.length >= 4){
    seedOrder('completed', [offeredProducts[0]], {daysAgo:6});
    seedOrder('completed', [offeredProducts[1], offeredProducts[2]], {daysAgo:3});
    seedOrder('on-the-way', [offeredProducts[3]], {daysAgo:1});
    seedOrder('pick', [offeredProducts[0]], {daysAgo:0});
    seedOrder('pending', [offeredProducts[1]], {daysAgo:0});
  }
  if(allNewProducts.length){
    seedOrder('unassigned', [allNewProducts[allNewProducts.length-1]], {daysAgo:0, customerName:'Guest checkout'});
  }
  // Live Support/Messages intentionally starts with no seeded conversation —
  // admin's message threads should only ever show real buyer/seller chats,
  // not a scripted demo exchange (see removeSeedDemoConversation() below,
  // which also cleans this up for stores that were seeded before this change).
}

/* One-time cleanup: earlier versions of this store seeded a scripted demo
   conversation ("Hi! When will my last withdrawal be processed?" / admin's
   reply) between the demo seller and admin, purely so the chat UI had
   something to render on first load. Admin's Live Support panel should only
   ever contain real conversations, so this removes that specific seeded
   thread — once — from any browser that already has it stored, without
   touching anything else (including a real conversation an admin has since
   had with that same demo seller). Guarded by a flag so it never re-runs
   and never touches a legitimate conversation created after this cleanup. */
function removeSeedDemoConversation(){
  if(S.get('__cleanup_demo_chat_v1')) return;
  S.set('__cleanup_demo_chat_v1', true);
  const convId = ChatSvc.conversationId('seller', 'seller_demo1');
  const msgs = S.get('msgs::'+convId);
  const isUntouchedSeed = Array.isArray(msgs) && msgs.length === 2
    && msgs[0] && msgs[0].text === 'Hi! When will my last withdrawal be processed?'
    && msgs[1] && msgs[1].senderId === 'admin';
  if(isUntouchedSeed){
    S.del('msgs::'+convId);
    S.del('conv::'+convId);
    const idx = S.get('__conv_index') || [];
    const next = idx.filter(id=> id !== convId);
    if(next.length !== idx.length) S.set('__conv_index', next);
  }
}

/* One-time cleanup: an earlier version of this store gave every seller's
   Seller Support thread the same generic "Hi <name>, how can I help you?"
   auto-greeting used for buyers, before it was changed to a richer
   registration-confirmation message ("...has been registered successfully
   ... Seller Support is active ... your dashboard stays locked until we
   verify"). A seller who first opened their thread before that change is
   stuck with the old wording forever otherwise — sendAutoGreeting() only
   ever writes the FIRST message of a thread, so the improved text never
   retroactively reaches them. This walks every seller account once, finds
   a first message that still has the old generic shape, and rewrites it in
   place to the current template — never touches a thread whose greeting
   already matches, and never touches anything a real person typed. */
function fixStaleSellerAutoGreetings(){
  if(S.get('__fixed_seller_greetings_v1')) return;
  S.set('__fixed_seller_greetings_v1', true);
  getAll('seller').forEach(seller=>{
    const convId = ChatSvc.conversationId('seller', seller.id);
    const msgKey = 'msgs::'+convId;
    const list = S.get(msgKey);
    if(!Array.isArray(list) || !list.length) return;
    const first = list[0];
    if(!first || !first.autoGreeting || first.senderRole!=='admin') return;
    if(/has been registered successfully/.test(first.text||'')) return; // already the current wording
    const firstName = (partyDisplayName('seller', seller.id, true) || '').trim().split(' ')[0] || partyDisplayName('seller', seller.id);
    const shopName = seller.shopName || 'your store';
    first.text = `Hi ${firstName}, welcome! 🎉 "${shopName}" has been registered successfully. Seller Support is active here anytime you need help. You can log in to your account now, but the rest of your seller dashboard stays locked until we verify your documents — usually under 24 hours.`;
    S.set(msgKey, list);
    // Only the conversation-list preview (admin's Messages panel) needs
    // updating too, and only if that first message is still the LATEST one —
    // otherwise a real reply since then is what should keep showing there.
    if(list.length===1){
      const conv = S.get('conv::'+convId);
      if(conv){ conv.lastMessageText = first.text.slice(0,200); S.set('conv::'+convId, conv); }
    }
  });
}

/* ============================================================
   CART (session/saveSession/clearSession now live near the top of this file,
   wired to real Firebase Auth state instead of a localStorage flag)
============================================================ */
let cart = Local.get('active_cart') || [];
function saveCart(){ Local.set('active_cart', cart); }

/* ============================================================
   NAVIGATION
   This is a real multi-page site now — every "view" is its own .html
   file (see PAGE_URLS), not a div toggled in place. showView()/routeTo()
   keep their old names and call signature (name[, query]) so every
   existing call site elsewhere in this file works unchanged; what they
   DO changed from "toggle a div" to "navigate the browser there". The
   optional `query` string (no leading '?') carries whatever the
   destination page's own initPage() needs to read back from
   location.search on load — a product id, a category filter, an order
   id to display, which dashboard panel to land on, etc.
============================================================ */
const PAGE_URLS = {
  home:'index.html', shop:'shop.html', product:'product.html', cart:'cart.html',
  checkout:'checkout.html', ordersuccess:'order-success.html', track:'track-order.html',
  sellinfo:'sell-with-us.html', auth:'login.html', sellersuccess:'seller-registered.html',
  custdash:'account.html', sellerdash:'seller-dashboard.html', admindash:'admin.html',
  contact:'contact.html', about:'about.html', terms:'terms.html', privacy:'privacy.html',
};
function pageUrl(name, query){ return (PAGE_URLS[name] || 'index.html') + (query ? ('?' + query) : ''); }
function showView(name, query){ window.location.href = pageUrl(name, query); }
const hamburgerBtnEl = document.getElementById('hamburgerBtn');
if(hamburgerBtnEl) hamburgerBtnEl.addEventListener('click', ()=>{
  // Inside a dashboard (seller / admin / customer), the header's ☰ opens
  // that dashboard's own section drawer (Overview, Orders, My Products…)
  // instead of the site's storefront menu — one hamburger, context aware.
  const activeView = document.querySelector('.view.active');
  const viewId = activeView ? activeView.id : '';
  if(viewId==='view-sellerdash'){ toggleDashDrawer('sellerNavBackdrop'); return; }
  if(viewId==='view-admindash'){ toggleDashDrawer('adminNavBackdrop'); return; }
  if(viewId==='view-custdash'){ toggleDashDrawer('custNavBackdrop'); return; }
  document.getElementById('mobileNav').classList.toggle('show');
});
function triggerHeaderLogout(){ const btn = document.getElementById('logoutBtn'); if(btn) btn.click(); }
document.querySelectorAll('.dash-logout-link').forEach(a=>{
  a.addEventListener('click', (e)=>{
    e.preventDefault();
    closeDashDrawer('sellerNavBackdrop'); closeDashDrawer('adminNavBackdrop'); closeDashDrawer('custNavBackdrop');
    triggerHeaderLogout();
  });
});
document.addEventListener('click', (e)=>{
  const navEl = e.target.closest('[data-nav]');
  if(navEl){
    e.preventDefault();
    const target = navEl.dataset.nav;
    if(target==='auth' && navEl.dataset.authtab) showView('auth', 'tab='+encodeURIComponent(navEl.dataset.authtab));
    else routeTo(target);
    return;
  }
  // Delegated handler for any category shortcut (department tiles, hero collage,
  // header mega-nav flyout, footer category links) — jumps to Shop pre-filtered.
  const catEl = e.target.closest('[data-shopcat]');
  if(catEl){
    e.preventDefault();
    routeTo('shop', 'cat='+encodeURIComponent(catEl.dataset.shopcat));
    return;
  }
  // Delegated handler for "Shop by Price" chips on the home page — jumps to
  // Shop pre-filtered by the same price bands the Shop page's own filter uses.
  const priceEl = e.target.closest('[data-shopprice]');
  if(priceEl){
    e.preventDefault();
    routeTo('shop', 'price='+encodeURIComponent(priceEl.dataset.shopprice));
  }
});
// Buyer-only destinations a seller account must never land on — whatever
// entry point sent them there (a stray link, a leftover cart, browser back)
// — since a seller (verified or still pending) is not also a shopper here.
const BUYER_ONLY_TARGETS = ['cart', 'checkout', 'custdash'];
function routeTo(target, query){
  if(BUYER_ONLY_TARGETS.includes(target) && session && isSellerAccount()){
    target = 'sellerdash';
  }
  showView(target, query);
}

/* ============================================================
   HEADER / TOPBAR
============================================================ */
// Logged-out account icon — Login + Sell With Us merged into one button.
// It's a direct gateway, not a chooser: clicking it goes straight to the
// sign-in page (data-nav="auth" is picked up by the existing delegated
// [data-nav] click handler below), and that page's own tabs are where the
// user actually decides Login vs. Sell With Us — no popup menu in between.
function acctMenuHtml(){
  return `<button class="acct-menu-btn" id="acctMenuBtn" type="button" data-nav="auth" aria-label="Login or sell with us">
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>
  </button>`;
}
function renderTopbar(){
  const box = document.getElementById('topbarActions');
  if(!box) return;
  // A pending/rejected/frozen seller is signed in with session.role:'customer'
  // under the hood until admin verifies them (see authLogin) — purely so the
  // login mechanism can let them reach Seller Support. That is NOT a real
  // shopper, and the header must never present them as one: no cart, no "My
  // Account", nothing buyer-flavored — only their own Seller Panel, exactly
  // like a verified seller's header (just flagged as still pending).
  if(session && isSellerAccount()){
    const ownRecord = S.get(session.id);
    const stillPending = ownRecord.status !== 'verified';
    // The notification bell only has content wired up for a verified seller
    // session (role:'seller') — a still-pending seller (role:'customer' under
    // the hood) gets the plain Seller Panel button with no bell, rather than
    // an inert icon that never populates.
    const bellHtml = session.role==='seller' ? notifBellHtml() : '';
    box.innerHTML = `${bellHtml}<button class="pill pill-ghost" data-nav="sellerdash">🏪 Seller Panel${stillPending ? '<span class="unread-dot" title="Needs attention" style="margin-left:6px;"></span>' : ''}</button>
      <button class="pill pill-solid" id="logoutBtn">Log out</button>`;
    if(session.role==='seller'){ bindNotifBell(); sellerHeartbeat(); renderNotifBell(); }
  } else if(session && session.role==='customer'){
    box.innerHTML = `<button class="cart-btn" id="cartBtnTop">🛒<span class="cart-badge" id="cartCount">0</span></button>
      <button class="pill pill-ghost" data-nav="custdash">My Account</button>
      <button class="pill pill-solid" id="logoutBtn">Log out</button>`;
    customerHeartbeat();
  } else {
    // Login and Sell With Us merged into one account icon — a single,
    // professional circular button that goes straight to the sign-in page,
    // where the actual Login-vs-Sell-With-Us choice is made via its own
    // tabs (see acctMenuHtml() above).
    box.innerHTML = `<button class="cart-btn" id="cartBtnTop">🛒<span class="cart-badge" id="cartCount">0</span></button>
      ${acctMenuHtml()}`;
  }
  const cartBtn = document.getElementById('cartBtnTop');
  if(cartBtn) cartBtn.addEventListener('click', ()=>{ showView('cart'); });
  const logoutBtn = document.getElementById('logoutBtn');
  if(logoutBtn) logoutBtn.addEventListener('click', ()=>{ clearSession(); showView('home'); });
  updateCartCount();
}
function updateCartCount(){ const el = document.getElementById('cartCount'); if(el) el.textContent = cart.reduce((s,l)=>s+l.qty,0); }

/* ============================================================
   HOME
============================================================ */
function renderHome(){
  renderHeroVisual();
  renderFeaturedBrands();
  renderTestimonials();

  const products = getAll('product_');
  const homeEmpty = !products.length;

  // ---- Today's Big Deals: every product gets a deterministic, stable
  // "percent off" derived from its id (so it never flickers on re-render),
  // sorted so the steepest real discounts show first.
  const withPct = products.map(p=>({p, pct: pctOffForId(p.id)}));
  withPct.sort((a,b)=> b.pct - a.pct);
  renderRail('dealsRail', homeEmpty ? '' : withPct.slice(0,12).map(d=>railCard(d.p, {pct:d.pct})).join(''));

  // ---- New Arrivals: most recently listed first.
  const arrivals = products.slice().sort((a,b)=> (b.createdAt||0) - (a.createdAt||0)).slice(0,12);
  renderRail('arrivalsRail', homeEmpty ? '' : arrivals.map(p=>railCard(p)).join(''));

  // ---- Trending in <department>: whichever category has the most combined
  // reviews wins the rail's heading, then its own products sorted by reviews.
  const catTotals = {};
  products.forEach(p=>{ catTotals[p.category] = (catTotals[p.category]||0) + Number(p.reviews||0); });
  const trendingCatId = Object.keys(catTotals).sort((a,b)=> catTotals[b]-catTotals[a])[0];
  const trendingCat = getSubcats().find(c=>c.id===trendingCatId);
  document.getElementById('trendingRailTitle').textContent = trendingCat ? `Trending in ${trendingCat.label}` : 'Trending Now';
  const trendingProducts = products.filter(p=>p.category===trendingCatId).sort((a,b)=> Number(b.reviews||0)-Number(a.reviews||0)).slice(0,12);
  renderRail('trendingRail', homeEmpty ? '' : trendingProducts.map(p=>railCard(p)).join(''));

  // ---- Top Rated Picks: highest rating (tie-broken by review count).
  const topRated = products.slice().sort((a,b)=> (Number(b.rating||0)-Number(a.rating||0)) || (Number(b.reviews||0)-Number(a.reviews||0))).slice(0,12);
  renderRail('topRatedRail', homeEmpty ? '' : topRated.map(p=>railCard(p)).join(''));

  bindProductCards(document.getElementById('view-home'));
  bindRailArrows();
}
/* Deterministic 15–60% "off" figure derived from a product id, so deal
   badges/strikethrough prices stay stable across re-renders instead of
   reshuffling every time renderHome() runs. */
function pctOffForId(id){
  let h = 0;
  for(let i=0;i<id.length;i++){ h = (h*31 + id.charCodeAt(i)) >>> 0; }
  return 15 + (h % 46);
}
function renderRail(elId, html){
  const el = document.getElementById(elId);
  if(!el) return;
  el.innerHTML = html || emptyHtml('No products listed yet.');
}
/* Compact product tile sized for a horizontal "deal rail" carousel —
   shares productThumbHtml/starsHtml with the full-size productCard(). */
function railCard(p, opts){
  opts = opts || {};
  const stockLow = p.stock <= 5;
  const ratingLine = (p.rating!=null) ? `${starsHtml(p.rating)} <span style="font-size:11px;color:var(--ink-soft);">${Number(p.rating).toFixed(1)}</span>` : '';
  const pct = opts.pct;
  const original = pct ? Math.round(p.price/(1-pct/100)) : null;
  return `<div class="rail-card" data-openproduct="${p.id}">
    <div class="card">
      ${pct ? `<div class="sale-flag">-${pct}%</div>` : ''}
      <div class="thumb">${productThumbHtml(p)}</div>
      <div class="body">
        <div class="cat">${(getSubcats().find(c=>c.id===p.category)||{label:p.category}).label}</div>
        <h4 title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h4>
        ${ratingLine ? `<div style="display:flex;align-items:center;gap:6px;">${ratingLine}</div>` : ''}
        <div class="price">
          <span>${original ? `<span class="price-was">$${original.toLocaleString()}</span>` : ''}<b>$${Number(p.price).toLocaleString()}</b></span>
          <span class="stock-tag ${stockLow?'low':''}">${p.stock>0? p.stock+' left':'Out'}</span>
        </div>
      </div>
    </div>
  </div>`;
}
/* Hero collage: one tile per featured main category, so the hero itself
   reads as "everything, not just furniture". Furniture keeps a real photo
   from the seeded catalog's own image set (a curated look no other main
   category has photos for yet); the rest get a colored gradient tile with
   that category's icon, each tagged with the same deterministic discount
   used on the deal rail. */
const HERO_TILE_GRADIENTS = {
  fashion: 'linear-gradient(135deg, #c2185b, #7b1fa2)',
  tech: 'linear-gradient(135deg, #1565c0, #283593)',
  virtual: 'linear-gradient(135deg, #00897b, #3949ab)',
  electronics: 'linear-gradient(135deg, #6a1b9a, #4527a0)',
  smarthome: 'linear-gradient(135deg, #00838f, #2e7d32)',
};
function renderHeroVisual(){
  const el = document.getElementById('heroVisual');
  if(!el) return;
  const tree = getCategoryTree();
  const furnitureMain = tree.find(m=>m.id==='furniture');
  const others = tree.filter(m=>m.id!=='furniture');
  const picks = [furnitureMain, ...others].filter(Boolean).slice(0,4);
  el.innerHTML = picks.map(main=>{
    if(main.id==='furniture'){
      const imgIds = CATALOG_IMAGES['sofa'] || [];
      const img = imgIds.length ? pexelsUrl(imgIds[0]) : '';
      const pct = pctOffForId('hero-furniture');
      return `<div class="tile${img?' img':''}" data-shopcat="main:furniture" ${img?`style="background-image:url('${img}')"`:''}>
        ${img ? `<span class="tile-tag">${escapeHtml(main.label)} · up to ${pct}% off</span>` : escapeHtml(main.icon||'🪵')}
      </div>`;
    }
    const pct = pctOffForId('hero-'+main.id);
    const grad = HERO_TILE_GRADIENTS[main.id] || 'linear-gradient(135deg, var(--brand), var(--ink))';
    return `<div class="tile tile-grad" data-shopcat="main:${main.id}" style="background:${grad}">
      <span class="tile-icon">${escapeHtml(main.icon||'')}</span>
      <span class="tile-tag">${escapeHtml(main.label)} · up to ${pct}% off</span>
    </div>`;
  }).join('');
}
/* Featured Brands rail: a handful of workshop/partner cards, each either a
   bold colored "wordmark" (name in a signature color, no icon badge) or —
   once an admin sets one — an uploaded/linked logo image instead. Admin-
   editable from Settings → Featured Brands (see renderAdminBrandsForm /
   admSaveBrandsBtn below); getFeaturedBrands() falls back to this seeded
   default set until the admin saves their own. 'ink' as a color means "use
   the theme's neutral text color" instead of a fixed hex, so that card
   reads as a stark black-on-white / white-on-black wordmark in both
   themes, the same way a monochrome logo would, rather than going
   invisible in dark mode the way a hardcoded near-black hex would. */
const DEFAULT_FEATURED_BRANDS = [
  {name:'Heritage Wood Works', color:'#E8720C', logo:''},
  {name:'Birchline & Sons', color:'#1B3FA8', logo:''},
  {name:'Northline Apparel Co.', color:'ink', logo:''},
  {name:'Pulse Electronics', color:'#D4202C', logo:''},
  {name:'Maple & Mortise', color:'#F2760D', logo:''},
  {name:'Cedar & Craft Studio', color:'#2E8B57', logo:''},
  {name:'Nimbus Tech Supply', color:'#16878C', logo:''},
  {name:'Haven Smart Living', color:'#6E7FA3', logo:''},
];
function getFeaturedBrands(){
  const d = S.get('featured_brands');
  return (d && Array.isArray(d) && d.length) ? d : DEFAULT_FEATURED_BRANDS;
}
function setFeaturedBrands(list){ S.set('featured_brands', list); }
function renderFeaturedBrands(){
  const el = document.getElementById('brandsRail');
  if(!el) return;
  el.innerHTML = getFeaturedBrands().map(b=>{
    if(b.logo){
      return `<div class="brand-card"><img class="bc-logo" src="${escapeHtml(b.logo)}" alt="${escapeHtml(b.name)}"><div class="bc-sub">Shop ${escapeHtml(b.name)}</div></div>`;
    }
    const colorCss = b.color === 'ink' ? 'var(--ink)' : (b.color || 'var(--ink)');
    return `<div class="brand-card"><div class="bc-name" style="color:${colorCss};">${escapeHtml(b.name)}</div><div class="bc-sub">Shop ${escapeHtml(b.name)}</div></div>`;
  }).join('');
}

/* ---- admin: Featured Brands editor (Settings panel) ----
   adminBrandsDraft holds the in-progress edit array so add/remove/reorder
   can freely re-render the whole form without losing edits already typed
   into other rows — syncBrandsDraftFromDom() pulls current input values
   back into it before every structural change (and before Save). Reset to
   null whenever the Settings panel is (re)opened, so a fresh visit always
   starts from what's actually saved (see fillAdminSettingsForm). */
let adminBrandsDraft = null;
function renderAdminBrandsForm(){
  const el = document.getElementById('admBrandsForm'); if(!el) return;
  if(!adminBrandsDraft) adminBrandsDraft = getFeaturedBrands().map(b=>({...b}));
  el.innerHTML = adminBrandsDraft.map((b,i)=>{
    const isInk = b.color === 'ink';
    const preview = b.logo
      ? `<img class="abc-preview-logo" src="${escapeHtml(b.logo)}" alt="">`
      : `<div class="abc-preview-swatch" style="background:${isInk ? 'var(--ink)' : (b.color||'#999')};"></div>`;
    return `<div class="admin-brand-edit" data-i="${i}">
      <div class="abe-top">
        ${preview}
        <div class="field" style="flex:1;margin-bottom:0;"><label>Brand name</label><input class="admBrandName" data-i="${i}" value="${escapeHtml(b.name||'')}" maxlength="40"></div>
      </div>
      <div class="field"><label>Logo image <span style="font-weight:400;color:var(--ink-soft);">(paste an image link, or upload a picture — either fills this in; leave blank for the colored wordmark instead)</span></label>
        <div class="field-row" style="align-items:center;">
          <input class="admBrandLogo" data-i="${i}" value="${escapeHtml(b.logo||'')}" placeholder="https://…" style="flex:1;">
          <label class="btn btn-outline btn-sm" style="cursor:pointer;margin:0;">Upload<input type="file" accept="image/*" class="admBrandLogoFile" data-i="${i}" style="display:none;"></label>
          ${b.logo ? `<button type="button" class="btn btn-outline btn-sm admBrandLogoClear" data-i="${i}">Clear</button>` : ''}
        </div>
      </div>
      <div class="field-row" style="align-items:center;">
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;"><input type="checkbox" class="admBrandInk" data-i="${i}" ${isInk?'checked':''}> Match site text color</label>
        <div class="field" style="max-width:120px;margin-bottom:0;"><label>Wordmark color</label><input type="color" class="admBrandColor" data-i="${i}" value="${isInk?'#000000':(b.color||'#B4652A')}" ${isInk?'disabled':''}></div>
      </div>
      <div class="abe-actions">
        <button type="button" class="btn btn-outline btn-sm admBrandUp" data-i="${i}" ${i===0?'disabled':''}>↑ Move up</button>
        <button type="button" class="btn btn-outline btn-sm admBrandDown" data-i="${i}" ${i===adminBrandsDraft.length-1?'disabled':''}>↓ Move down</button>
        <button type="button" class="btn btn-danger btn-sm admBrandRemove" data-i="${i}" ${adminBrandsDraft.length<=1?'disabled':''}>Remove</button>
      </div>
    </div>`;
  }).join('');
  bindAdminBrandsFormEvents();
}
function syncBrandsDraftFromDom(){
  if(!adminBrandsDraft) return;
  document.querySelectorAll('#admBrandsForm .admin-brand-edit').forEach(row=>{
    const i = parseInt(row.dataset.i, 10);
    const b = adminBrandsDraft[i]; if(!b) return;
    b.name = row.querySelector('.admBrandName').value;
    b.logo = row.querySelector('.admBrandLogo').value.trim();
    const inkChecked = row.querySelector('.admBrandInk').checked;
    b.color = inkChecked ? 'ink' : row.querySelector('.admBrandColor').value;
  });
}
function bindAdminBrandsFormEvents(){
  const el = document.getElementById('admBrandsForm'); if(!el) return;
  el.querySelectorAll('.admBrandUp').forEach(btn=> btn.addEventListener('click', ()=>{
    syncBrandsDraftFromDom();
    const i = parseInt(btn.dataset.i, 10);
    if(i>0){ const t=adminBrandsDraft[i-1]; adminBrandsDraft[i-1]=adminBrandsDraft[i]; adminBrandsDraft[i]=t; }
    renderAdminBrandsForm();
  }));
  el.querySelectorAll('.admBrandDown').forEach(btn=> btn.addEventListener('click', ()=>{
    syncBrandsDraftFromDom();
    const i = parseInt(btn.dataset.i, 10);
    if(i<adminBrandsDraft.length-1){ const t=adminBrandsDraft[i+1]; adminBrandsDraft[i+1]=adminBrandsDraft[i]; adminBrandsDraft[i]=t; }
    renderAdminBrandsForm();
  }));
  el.querySelectorAll('.admBrandRemove').forEach(btn=> btn.addEventListener('click', ()=>{
    syncBrandsDraftFromDom();
    const i = parseInt(btn.dataset.i, 10);
    if(adminBrandsDraft.length>1){ adminBrandsDraft.splice(i,1); renderAdminBrandsForm(); }
  }));
  el.querySelectorAll('.admBrandLogoClear').forEach(btn=> btn.addEventListener('click', ()=>{
    syncBrandsDraftFromDom();
    const i = parseInt(btn.dataset.i, 10);
    if(adminBrandsDraft[i]){ adminBrandsDraft[i].logo=''; renderAdminBrandsForm(); }
  }));
  el.querySelectorAll('.admBrandLogoFile').forEach(inp=> inp.addEventListener('change', async (e)=>{
    const file = e.target.files && e.target.files[0]; if(!file) return;
    const i = parseInt(inp.dataset.i, 10);
    const res = await readFileAsDataURL(file, 900*1024);
    if(!res || res.tooLarge){ alert('Please choose an image under about 900KB — it\'s stored directly in the browser.'); e.target.value=''; return; }
    if(res.error){ alert('Could not read that image — please try a different file.'); e.target.value=''; return; }
    syncBrandsDraftFromDom();
    if(adminBrandsDraft[i]) adminBrandsDraft[i].logo = res.data;
    renderAdminBrandsForm();
  }));
  el.querySelectorAll('.admBrandInk').forEach(cb=> cb.addEventListener('change', ()=>{
    syncBrandsDraftFromDom();
    renderAdminBrandsForm();
  }));
}
const admAddBrandBtnEl = document.getElementById('admAddBrandBtn');
if(admAddBrandBtnEl) admAddBrandBtnEl.addEventListener('click', ()=>{
  syncBrandsDraftFromDom();
  if(!adminBrandsDraft) adminBrandsDraft = getFeaturedBrands().map(b=>({...b}));
  if(adminBrandsDraft.length>=12){ showMsg('brandsSettingsMsg','You can have up to 12 featured brand cards.','error'); return; }
  adminBrandsDraft.push({name:'New Brand', color:'#B4652A', logo:''});
  renderAdminBrandsForm();
});
const admSaveBrandsBtnEl = document.getElementById('admSaveBrandsBtn');
if(admSaveBrandsBtnEl) admSaveBrandsBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save featured brands')) return;
  syncBrandsDraftFromDom();
  if(!adminBrandsDraft || adminBrandsDraft.some(b=>!b.name.trim())){ showMsg('brandsSettingsMsg','Every brand card needs a name.','error'); return; }
  adminBrandsDraft.forEach(b=> b.name = b.name.trim());
  setFeaturedBrands(adminBrandsDraft.map(b=>({...b})));
  showMsg('brandsSettingsMsg','Featured Brands updated — changes are live on the home page now.','success');
});

/* ---- admin: Categories editor (its own "Categories" nav panel) ----
   adminCategoriesDraft mirrors adminBrandsDraft's pattern: a working copy
   the add/remove/reorder buttons mutate directly, with syncCategoriesDraftFromDom()
   pulling in-progress text-field edits back into it before any structural
   change or Save, so re-rendering the list never loses what's mid-typing in
   another row. Reset to null whenever the panel is (re)opened (see the
   adminNav click handler below) so a fresh visit always starts from what's
   actually saved. Ids are assigned once (via slugifyCatId) and never change
   afterward, even if the label is edited later — product records store the
   id, not the label, in their .category field. */
let adminCategoriesDraft = null;
function renderAdminCategoriesForm(){
  const el = document.getElementById('admCategoriesForm'); if(!el) return;
  if(!adminCategoriesDraft) adminCategoriesDraft = getCategoryTree().map(m=>({...m, subcats:(m.subcats||[]).map(s=>({...s}))}));
  const allProducts = getAll('product_');
  el.innerHTML = adminCategoriesDraft.map((m,mi)=>{
    const prodCount = allProducts.filter(p=> (m.subcats||[]).some(s=>s.id===p.category)).length;
    return `<div class="admin-brand-edit admin-cat-card" data-mi="${mi}">
      <div class="abe-top">
        <div class="field" style="max-width:76px;margin-bottom:0;"><label>Icon</label><input class="admCatIcon" data-mi="${mi}" value="${escapeHtml(m.icon||'')}" maxlength="4"></div>
        <div class="field" style="flex:1;margin-bottom:0;"><label>Main category name</label><input class="admCatLabel" data-mi="${mi}" value="${escapeHtml(m.label||'')}" maxlength="40"></div>
      </div>
      <div class="hint" style="margin-bottom:10px;">${prodCount} product${prodCount===1?'':'s'} currently in this category</div>
      <div class="admin-subcat-list">
        ${(m.subcats||[]).map((s,si)=>{
          const subProdCount = allProducts.filter(p=>p.category===s.id).length;
          const lockedAttrs = subProdCount>0 ? 'disabled title="Reassign or delete this subcategory’s products first"' : '';
          return `<div class="admin-subcat-row" data-mi="${mi}" data-si="${si}">
            <input class="admSubIcon" data-mi="${mi}" data-si="${si}" value="${escapeHtml(s.icon||'')}" maxlength="4">
            <input class="admSubLabel" data-mi="${mi}" data-si="${si}" value="${escapeHtml(s.label||'')}" maxlength="40">
            <span class="hint">${subProdCount} item${subProdCount===1?'':'s'}</span>
            <button type="button" class="btn btn-danger btn-sm admSubRemove" data-mi="${mi}" data-si="${si}" ${lockedAttrs}>Remove</button>
          </div>`;
        }).join('')}
      </div>
      <div class="abe-actions">
        <button type="button" class="btn btn-outline btn-sm admSubAdd" data-mi="${mi}">+ Add subcategory</button>
        <button type="button" class="btn btn-danger btn-sm admCatRemove" data-mi="${mi}" ${(adminCategoriesDraft.length<=1)?'disabled title="You need at least one main category"':(prodCount>0?'disabled title="Reassign or delete this category’s products first"':'')}>Remove main category</button>
      </div>
    </div>`;
  }).join('');
  bindAdminCategoriesFormEvents();
}
function syncCategoriesDraftFromDom(){
  if(!adminCategoriesDraft) return;
  document.querySelectorAll('#admCategoriesForm .admin-cat-card').forEach(card=>{
    const mi = parseInt(card.dataset.mi, 10);
    const m = adminCategoriesDraft[mi]; if(!m) return;
    const iconInp = card.querySelector('.admCatIcon'); if(iconInp) m.icon = iconInp.value;
    const labelInp = card.querySelector('.admCatLabel'); if(labelInp) m.label = labelInp.value;
  });
  document.querySelectorAll('#admCategoriesForm .admin-subcat-row').forEach(row=>{
    const mi = parseInt(row.dataset.mi, 10), si = parseInt(row.dataset.si, 10);
    const m = adminCategoriesDraft[mi]; const s = m && m.subcats[si]; if(!s) return;
    const iconInp = row.querySelector('.admSubIcon'); if(iconInp) s.icon = iconInp.value;
    const labelInp = row.querySelector('.admSubLabel'); if(labelInp) s.label = labelInp.value;
  });
}
function bindAdminCategoriesFormEvents(){
  const el = document.getElementById('admCategoriesForm'); if(!el) return;
  el.querySelectorAll('.admSubAdd').forEach(btn=> btn.addEventListener('click', ()=>{
    syncCategoriesDraftFromDom();
    const mi = parseInt(btn.dataset.mi, 10);
    const m = adminCategoriesDraft[mi]; if(!m) return;
    const ids = allCategoryIds(adminCategoriesDraft);
    const id = slugifyCatId((m.id||'cat')+'-new', ids);
    m.subcats = m.subcats || [];
    m.subcats.push({id, label:'New subcategory', icon:'🏷️'});
    renderAdminCategoriesForm();
  }));
  el.querySelectorAll('.admSubRemove').forEach(btn=> btn.addEventListener('click', ()=>{
    if(btn.disabled) return;
    syncCategoriesDraftFromDom();
    const mi = parseInt(btn.dataset.mi, 10), si = parseInt(btn.dataset.si, 10);
    const m = adminCategoriesDraft[mi]; if(!m) return;
    if(m.subcats.length<=1){ showMsg('categoriesSettingsMsg','Each main category needs at least one subcategory.','error'); return; }
    m.subcats.splice(si, 1);
    renderAdminCategoriesForm();
  }));
  el.querySelectorAll('.admCatRemove').forEach(btn=> btn.addEventListener('click', ()=>{
    if(btn.disabled) return;
    syncCategoriesDraftFromDom();
    const mi = parseInt(btn.dataset.mi, 10);
    if(adminCategoriesDraft.length<=1){ showMsg('categoriesSettingsMsg','You need at least one main category.','error'); return; }
    adminCategoriesDraft.splice(mi, 1);
    renderAdminCategoriesForm();
  }));
}
const admAddCategoryBtnEl = document.getElementById('admAddCategoryBtn');
if(admAddCategoryBtnEl) admAddCategoryBtnEl.addEventListener('click', ()=>{
  syncCategoriesDraftFromDom();
  if(!adminCategoriesDraft) adminCategoriesDraft = getCategoryTree().map(m=>({...m, subcats:(m.subcats||[]).map(s=>({...s}))}));
  if(adminCategoriesDraft.length>=14){ showMsg('categoriesSettingsMsg','You can have up to 14 main categories.','error'); return; }
  const ids = allCategoryIds(adminCategoriesDraft);
  const mainId = slugifyCatId('new-category', ids);
  ids.add(mainId);
  const subId = slugifyCatId(mainId+'-other', ids);
  adminCategoriesDraft.push({id:mainId, label:'New Category', icon:'🏷️', subcats:[{id:subId, label:'Others', icon:'🏷️'}]});
  renderAdminCategoriesForm();
});
const admSaveCategoriesBtnEl = document.getElementById('admSaveCategoriesBtn');
if(admSaveCategoriesBtnEl) admSaveCategoriesBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save categories')) return;
  syncCategoriesDraftFromDom();
  if(!adminCategoriesDraft || !adminCategoriesDraft.length){ showMsg('categoriesSettingsMsg','You need at least one main category.','error'); return; }
  for(const m of adminCategoriesDraft){
    if(!m.label.trim()){ showMsg('categoriesSettingsMsg','Every main category needs a name.','error'); return; }
    if(!m.subcats || !m.subcats.length){ showMsg('categoriesSettingsMsg','"'+m.label.trim()+'" needs at least one subcategory.','error'); return; }
    for(const s of m.subcats){
      if(!s.label.trim()){ showMsg('categoriesSettingsMsg','Every subcategory needs a name.','error'); return; }
    }
  }
  adminCategoriesDraft.forEach(m=>{
    m.label = m.label.trim(); m.icon = (m.icon||'').trim() || '🏷️';
    m.subcats.forEach(s=>{ s.label = s.label.trim(); s.icon = (s.icon||'').trim() || '🏷️'; });
  });
  setCategoryTree(adminCategoriesDraft.map(m=>({...m, subcats:m.subcats.map(s=>({...s}))})));
  renderCatNavRow();
  renderFooterCategories();
  showMsg('categoriesSettingsMsg','Categories updated — live in the shop nav, footer, filters, and the product form now.','success');
});
const admResetCategoriesBtnEl = document.getElementById('admResetCategoriesBtn');
if(admResetCategoriesBtnEl) admResetCategoriesBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('reset categories')) return;
  if(!confirm('Reset categories to the default 6 main categories? This does not delete or move any products.')) return;
  setCategoryTree(DEFAULT_CATEGORY_TREE.map(m=>({...m, subcats:m.subcats.map(s=>({...s}))})));
  adminCategoriesDraft = null;
  renderAdminCategoriesForm();
  renderCatNavRow();
  renderFooterCategories();
  showMsg('categoriesSettingsMsg','Categories reset to defaults.','success');
});

/* "What shoppers are saying" — the app has no real review/testimonial
   data model (product ratings are seeded numbers, not authored text), so
   these are a few tasteful, clearly-generic sample quotes rather than
   invented specific claims about real people. */
const HOME_TESTIMONIALS = [
  {name:'D. Alvarez', role:'Verified buyer', stars:5, quote:"The dining table exceeded what the photos showed — solid joinery, no wobble, and it shipped faster than the estimate."},
  {name:'S. Whitfield', role:'Verified buyer', stars:5, quote:"Loved being able to message the seller directly with sizing questions before I ordered. Great communication start to finish."},
  {name:'R. Okafor', role:'Verified buyer', stars:4, quote:"Ordered a laptop bag and a smart speaker in the same order — both arrived well packed and earlier than the estimate."},
];
function renderTestimonials(){
  const el = document.getElementById('testimonialsRow');
  if(!el) return;
  el.innerHTML = HOME_TESTIMONIALS.map(t=>{
    const initials = t.name.replace(/[^A-Za-z ]/g,'').split(' ').filter(Boolean).map(w=>w[0]).join('').toUpperCase();
    return `<div class="testi-card">
      <div class="tc-stars">${starsHtml(t.stars)}</div>
      <div class="tc-quote">"${escapeHtml(t.quote)}"</div>
      <div class="tc-name"><div class="tc-avatar">${initials}</div><div class="tc-who"><b>${escapeHtml(t.name)}</b><span>${escapeHtml(t.role)}</span></div></div>
    </div>`;
  }).join('');
}
/* Scroll arrows for the home page's horizontal deal rails. */
function bindRailArrows(){
  document.querySelectorAll('.rail-arrow').forEach(btn=>{
    if(btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', ()=>{
      const scroller = document.getElementById(btn.dataset.target);
      if(!scroller) return;
      const dir = btn.dataset.dir === 'prev' ? -1 : 1;
      scroller.scrollBy({left: dir * Math.min(620, scroller.clientWidth*0.85), behavior:'smooth'});
    });
  });
}
/* Category mega-nav row under the header + the footer's category column —
   both static across the whole site, so they're built once at boot rather
   than re-rendered inside renderHome(). */
function renderCatNavRow(){
  const el = document.getElementById('catNavRow');
  if(!el) return;
  const tree = getCategoryTree();
  el.innerHTML = `<div class="cat-nav-inner">${tree.map(main=>{
    const subs = main.subcats || [];
    return `<div class="cat-nav-item">
      <a href="#" data-shopcat="main:${main.id}">${escapeHtml(main.icon||'')} ${escapeHtml(main.label)}</a>
      <div class="cat-nav-flyout">
        <div class="fly-title">Shop ${escapeHtml(main.label)}</div>
        ${subs.map(s=>`<a href="#" data-shopcat="${s.id}">${escapeHtml(s.icon||'')} ${escapeHtml(s.label)}</a>`).join('')}
        <a href="#" class="fly-all" data-shopcat="main:${main.id}">Shop all ${escapeHtml(main.label)} →</a>
      </div>
    </div>`;
  }).join('')}</div>`;
}
function renderFooterCategories(){
  const el = document.getElementById('footerCatLinks');
  if(!el) return;
  el.innerHTML = getCategoryTree().map(c=>`<a href="#" data-shopcat="main:${c.id}">${escapeHtml(c.label)}</a>`).join('');
}
/* Demo-only newsletter "signup" — nothing is actually sent anywhere; the
   email is just stashed in localStorage so the flow feels real. The site
   has a single newsletter CTA now (the home page's newsletter banner) —
   the old footer newsletter strip was removed to avoid showing two
   signup forms back to back. */
function subscribeNewsletterDemo(email){
  try{
    const key = 'hwm_newsletter_signups';
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    if(!list.includes(email)) list.push(email);
    localStorage.setItem(key, JSON.stringify(list));
  }catch(e){ /* localStorage unavailable — non-fatal for this demo flow */ }
}
const homeNewsletterForm = document.getElementById('homeNewsletterForm');
if(homeNewsletterForm){
  homeNewsletterForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    subscribeNewsletterDemo(document.getElementById('homeNewsletterEmail').value.trim());
    const msg = document.getElementById('homeNewsletterMsg');
    msg.textContent = "You're on the list — thanks for subscribing!";
    msg.style.display = 'inline';
    homeNewsletterForm.reset();
  });
}
function offerCountForProduct(pid){
  const verifiedIds = new Set(getAll('seller').filter(s=>s.status==='verified').map(s=>s.id));
  return getAll('offer:').filter(o=>o.productId===pid && verifiedIds.has(o.sellerId)).length;
}
function productThumbHtml(p, size){
  size = size||'';
  // The icon is admin-entered free text (see #pmIcon), so it's never trusted as
  // literal markup/script — data-fallback-icon (an HTML attribute, auto-escaped
  // by escapeHtml) is read back via .dataset in the onerror handler instead of
  // being spliced into an inline JS string, which would otherwise let a stray
  // quote character in the icon field break out of that string.
  const safeImg = p.image ? safeMediaUrl(p.image) : '';
  if(safeImg) return `<img src="${escapeHtml(safeImg)}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;${size}" data-fallback-icon="${escapeHtml(p.icon||'🪵')}" onerror="this.onerror=null;this.replaceWith(Object.assign(document.createElement('div'),{textContent:this.dataset.fallbackIcon,style:'font-size:44px;display:flex;align-items:center;justify-content:center;width:100%;height:100%;'}));">`;
  return escapeHtml(p.icon||'');
}
function productCard(p){
  const stockLow = p.stock <= 5;
  const offers = offerCountForProduct(p.id);
  const ratingLine = (p.rating!=null) ? `${starsHtml(p.rating)} <span style="font-size:11.5px;color:var(--ink-soft);">${Number(p.rating).toFixed(1)} (${Number(p.reviews||0).toLocaleString()})</span>` : '';
  return `<div class="card" data-openproduct="${p.id}">
    <div class="thumb">${productThumbHtml(p)}</div>
    <div class="body">
      <div class="cat">${(getSubcats().find(c=>c.id===p.category)||{label:p.category}).label}</div>
      <h4 title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h4>
      ${ratingLine ? `<div style="display:flex;align-items:center;gap:6px;">${ratingLine}</div>` : ''}
      <div class="shop">${offers? offers+' seller'+(offers>1?'s':'')+' can fulfill this' : 'Warehouse stock'}</div>
      <div class="price"><b>$${Number(p.price).toLocaleString()}</b><span class="stock-tag ${stockLow?'low':''}">${p.stock>0? p.stock+' in stock':'Out of stock'}</span></div>
    </div>
  </div>`;
}
function bindProductCards(container){ container.querySelectorAll('[data-openproduct]').forEach(el=> el.addEventListener('click', ()=> openProduct(el.dataset.openproduct))); }
function emptyHtml(msg, icon='🪵'){ return `<div class="empty"><div class="ic">${icon}</div><div>${msg}</div></div>`; }
/* Live panels (admin tables, Support thread lists, the open chat message list)
   get rebuilt on a timer or on every localStorage write anywhere in the app —
   not just when THEIR data actually changed. Writing the same markup back in
   with innerHTML still forces the browser to re-parse/re-paint the whole
   block, which is what shows up as a periodic "blink". Comparing the freshly
   built HTML string to what's already there and skipping the write when
   nothing actually changed keeps every panel exactly as live as before, with
   no felt refresh when there's nothing new to show. */
function setHtmlIfChanged(el, html){
  if(!el) return false;
  if(el.innerHTML === html) return false;
  el.innerHTML = html;
  return true;
}

/* ============================================================
   SHOP / FILTER / SEARCH
============================================================ */
/* ---- reusable "price range" chip strip: one horizontally-scrollable line of
   preset price buttons, used by the storefront filter and the admin
   create-order product picker alike (replacing a plain dropdown / bare
   min-max number fields with the same scrollable-line control everywhere a
   price range needs to be picked). ---- */
// Dual-handle price range slider — $0 to $5,000, matching the reference
// design (draggable handles, floating value bubbles, gold fill between
// them). Replaces the old row of preset price-range chip buttons
// everywhere the store filters by price. `selectedRange` and the value
// passed to `onSelect` both stay in the same "min-max" (or "min-",
// or "") string format the old chips used, so callers (filterShop,
// the admin order-picker) and priceInRange() didn't need to change.
const PRICE_SLIDER_MIN = 0;
const PRICE_SLIDER_MAX = 5000;
const PRICE_SLIDER_STEP = 10;
const PRICE_SLIDER_GAP = 50; // minimum $ kept between the two handles
function renderPriceChips(containerId, selectedRange, onSelect){
  const el = document.getElementById(containerId); if(!el) return;
  const lo = PRICE_SLIDER_MIN, hi = PRICE_SLIDER_MAX;
  let curMin = lo, curMax = hi;
  if(selectedRange){
    const [a, b] = selectedRange.split('-');
    if(a!=='') curMin = Math.min(Math.max(lo, Number(a)), hi);
    if(b!==undefined && b!=='') curMax = Math.min(Math.max(lo, Number(b)), hi);
  }
  el.innerHTML = `<div class="price-range-slider">
    <div class="prs-track"></div>
    <div class="prs-fill" data-role="prsFill"></div>
    <div class="prs-bubble" data-role="prsBubbleMin"></div>
    <div class="prs-bubble" data-role="prsBubbleMax"></div>
    <input type="range" data-role="prsMin" min="${lo}" max="${hi}" step="${PRICE_SLIDER_STEP}" value="${curMin}" aria-label="Minimum price">
    <input type="range" data-role="prsMax" min="${lo}" max="${hi}" step="${PRICE_SLIDER_STEP}" value="${curMax}" aria-label="Maximum price">
    <div class="prs-ends"><span>$${lo.toLocaleString()}</span><span>$${hi.toLocaleString()}+</span></div>
  </div>`;
  const minEl = el.querySelector('[data-role="prsMin"]');
  const maxEl = el.querySelector('[data-role="prsMax"]');
  const fillEl = el.querySelector('[data-role="prsFill"]');
  const bMin = el.querySelector('[data-role="prsBubbleMin"]');
  const bMax = el.querySelector('[data-role="prsBubbleMax"]');
  const pct = v => ((v - lo) / (hi - lo)) * 100;
  function paint(){
    const a = Number(minEl.value), b = Number(maxEl.value);
    const pa = pct(a), pb = pct(b);
    fillEl.style.left = pa + '%'; fillEl.style.width = Math.max(0, pb - pa) + '%';
    bMin.style.left = pa + '%'; bMin.textContent = '$' + a.toLocaleString();
    bMax.style.left = pb + '%'; bMax.textContent = '$' + b.toLocaleString() + (b >= hi ? '+' : '');
  }
  function emit(){
    const a = Number(minEl.value), b = Number(maxEl.value);
    let range;
    if(a <= lo && b >= hi) range = '';
    else if(b >= hi) range = a + '-';
    else range = a + '-' + b;
    onSelect(range);
  }
  minEl.addEventListener('input', ()=>{
    if(Number(minEl.value) > Number(maxEl.value) - PRICE_SLIDER_GAP) minEl.value = Math.max(lo, Number(maxEl.value) - PRICE_SLIDER_GAP);
    paint(); emit();
  });
  maxEl.addEventListener('input', ()=>{
    if(Number(maxEl.value) < Number(minEl.value) + PRICE_SLIDER_GAP) maxEl.value = Math.min(hi, Number(minEl.value) + PRICE_SLIDER_GAP);
    paint(); emit();
  });
  // Whichever handle was just grabbed goes on top, so the two thumbs stay
  // independently draggable even when they end up right next to each other.
  [minEl, maxEl].forEach(inp=> inp.addEventListener('pointerdown', ()=>{
    minEl.style.zIndex = inp===minEl ? 5 : 3;
    maxEl.style.zIndex = inp===maxEl ? 5 : 4;
  }));
  paint();
}
function priceInRange(price, range){
  if(!range) return true;
  const [minStr, maxStr] = range.split('-');
  const min = Number(minStr);
  const max = maxStr ? Number(maxStr) : Infinity;
  return Number(price) >= min && Number(price) < max;
}

let allProductsCache = [];
let shopSelectedPriceRange = '';
function renderShop(){
  allProductsCache = getAll('product_');
  const filterSel = document.getElementById('shopCatFilter');
  filterSel.innerHTML = `<option value="">All categories</option>` + getCategoryTree().map(main=>{
    const subOpts = (main.subcats||[]).map(s=>`<option value="${s.id}">${escapeHtml(s.label)}</option>`).join('');
    return `<optgroup label="${escapeHtml(main.icon||'')} ${escapeHtml(main.label)}">
      <option value="main:${main.id}">All of ${escapeHtml(main.label)}</option>
      ${subOpts}
    </optgroup>`;
  }).join('');
  renderPriceChips('shopPriceChips', shopSelectedPriceRange, (range)=>{ shopSelectedPriceRange = range; filterShop(); });
  filterShop();
}
function filterShop(){
  const cat = document.getElementById('shopCatFilter').value;
  const q = document.getElementById('shopSearch').value.toLowerCase().trim();
  let list = allProductsCache;
  if(cat.startsWith('main:')){
    const mid = cat.slice(5);
    list = list.filter(p=> (mainCategoryOfSub(p.category)||{}).id === mid);
  } else if(cat){
    list = list.filter(p=>p.category===cat);
  }
  list = list.filter(p=> priceInRange(p.price, shopSelectedPriceRange));
  if(q) list = list.filter(p=> p.name.toLowerCase().includes(q));
  const grid = document.getElementById('shopGrid');
  grid.innerHTML = list.map(productCard).join('') || emptyHtml('No products match your search.');
  bindProductCards(grid);
}
const shopCatFilterEl = document.getElementById('shopCatFilter');
if(shopCatFilterEl) shopCatFilterEl.addEventListener('change', filterShop);
function debounce(fn, wait){ let t; return function(...a){ clearTimeout(t); t = setTimeout(()=>fn.apply(this,a), wait); }; }
const shopSearchEl = document.getElementById('shopSearch');
if(shopSearchEl) shopSearchEl.addEventListener('input', debounce(filterShop, 180));

/* ---- global header search (works from any page, on desktop and mobile) ---- */
function runHeaderSearch(){
  const q = document.getElementById('headerSearchInput').value.trim();
  routeTo('shop', 'q='+encodeURIComponent(q));
}
const headerSearchBtnEl = document.getElementById('headerSearchBtn');
if(headerSearchBtnEl) headerSearchBtnEl.addEventListener('click', runHeaderSearch);
const headerSearchInputEl = document.getElementById('headerSearchInput');
if(headerSearchInputEl) headerSearchInputEl.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); runHeaderSearch(); } });

/* ============================================================
   PRODUCT DETAIL
   openProduct(id) is what product cards call on click — it just navigates
   to product.html?id=… (a real page). renderProductPage(id) is the actual
   render logic, invoked by product.html's own initPage() once it's
   already there and can read that id back out of location.search.
============================================================ */
function openProduct(id){ showView('product', 'id='+encodeURIComponent(id)); }
function renderProductPage(id){
  const p = id && S.get(id);
  if(!p){ const el = document.getElementById('productDetail'); if(el) el.innerHTML = emptyHtml('This product could not be found.'); return; }
  const verified = getAll('seller').filter(s=>s.status==='verified');
  const offeringShops = getAll('offer:').filter(o=>o.productId===p.id).map(o=>verified.find(s=>s.id===o.sellerId)).filter(Boolean);
  const shopLine = offeringShops.length ? 'Available from '+offeringShops.map(s=>escapeHtml(s.shopName)).join(', ') : 'Warehouse item — assigned to a seller after order';
  // A seller account (verified or still pending) browses the showroom same
  // as anyone, but never checks out as a buyer — no qty/cart box for them.
  const canBuy = !isSellerAccount();
  const maxQty = Math.max(1, p.stock||0);
  let qty = 1;
  document.getElementById('productDetail').innerHTML = `
    <div class="pd-grid">
      <div class="pd-side">
        ${productCard(p)}
        ${canBuy ? `
        <div class="pd-buy-box">
          <div class="qty-ctrl pd-qty-ctrl">
            <button type="button" id="pdQtyMinus" ${p.stock<=0?'disabled':''} aria-label="Decrease quantity">−</button>
            <span id="pdQtyVal">1</span>
            <button type="button" id="pdQtyPlus" ${p.stock<=0?'disabled':''} aria-label="Increase quantity">+</button>
          </div>
          <button class="btn btn-oak btn-block" id="addToCartBtn" ${p.stock<=0?'disabled':''}>Add to cart</button>
        </div>` : ''}
        <button class="btn btn-outline btn-block" data-nav="shop">← Back to showroom</button>
      </div>
      <div class="pd-main">
        <div class="eyebrow">${(getSubcats().find(c=>c.id===p.category)||{label:p.category}).label}</div>
        <h2>${escapeHtml(p.name)}</h2>
        <p class="pd-tagline">${shopLine}${p.model?` · Model: ${escapeHtml(p.model)}`:''}</p>
        <div class="pd-section">
          <h3>About</h3>
          <p>${escapeHtml(p.desc||'No description provided for this product yet.')}</p>
          ${p.bullets && p.bullets.length ? `<ul class="pd-bullets">${p.bullets.map(b=>`<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
        </div>
        <div class="pd-section">
          <h3>Rating</h3>
          ${p.rating!=null ? `
          <div class="pd-rating-box">
            <div class="pd-rating-num">${Number(p.rating).toFixed(1)}</div>
            <div>
              <div>${starsHtml(p.rating)}</div>
              <div class="hint" style="margin-top:2px;">${Number(p.reviews||0).toLocaleString()} rating${Number(p.reviews||0)===1?'':'s'}</div>
            </div>
          </div>` : `<p class="hint" style="margin:0;">No ratings yet.</p>`}
        </div>
      </div>
    </div>`;
  const qtyValEl = document.getElementById('pdQtyVal');
  const minusBtn = document.getElementById('pdQtyMinus');
  const plusBtn = document.getElementById('pdQtyPlus');
  if(minusBtn) minusBtn.addEventListener('click', ()=>{ qty = Math.max(1, qty-1); qtyValEl.textContent = qty; });
  if(plusBtn) plusBtn.addEventListener('click', ()=>{ qty = Math.min(maxQty, qty+1); qtyValEl.textContent = qty; });
  const addToCartBtn = document.getElementById('addToCartBtn');
  if(addToCartBtn) addToCartBtn.addEventListener('click', ()=>{
    const line = cart.find(l=>l.productId===p.id);
    if(line) line.qty += qty; else cart.push({productId:p.id, qty});
    saveCart(); updateCartCount();
    addToCartBtn.disabled = true;
    addToCartBtn.textContent = 'Added ✓';
    // Fast, non-blocking flourish (see window.__flyToCart in bottom_tail.html) —
    // a clone of the thumbnail travels to the header cart icon, which then
    // pulses, before the page moves on to the cart. Falls back to an instant
    // navigate if the motion layer isn't present (reduced-motion, or the
    // function failed to load for any reason) so Add to Cart never stalls.
    const thumbEl = document.querySelector('.pd-side .thumb');
    const fly = (window.__flyToCart && typeof window.__flyToCart === 'function')
      ? window.__flyToCart(thumbEl) : Promise.resolve();
    fly.then(()=> showView('cart'));
  });
}

/* ============================================================
   CART
============================================================ */
function renderCart(){
  const lines = document.getElementById('cartLines');
  if(!cart.length){ lines.innerHTML = emptyHtml('Your cart is empty.','🛒'); document.getElementById('cartSummary').innerHTML=''; return; }
  let total = 0, html='';
  for(const line of cart){
    const p = S.get(line.productId); if(!p) continue;
    const sub = p.price * line.qty; total += sub;
    html += `<div class="cart-line" data-line="${p.id}">
      <div class="thumb" style="overflow:hidden;">${productThumbHtml(p)}</div>
      <div class="info"><h4 style="font-size:14.5px;">${escapeHtml(p.name)}</h4><div class="shop">$${Number(p.price).toLocaleString()} each</div>
        <div class="qty-ctrl" style="margin-top:6px;"><button data-qty="-1" data-pid="${p.id}">−</button><span>${line.qty}</span><button data-qty="1" data-pid="${p.id}">+</button></div>
      </div>
      <div style="text-align:right;"><b class="mono">$${sub.toLocaleString()}</b><br><button class="btn btn-sm btn-outline" data-remove="${p.id}" style="margin-top:8px;">Remove</button></div>
    </div>`;
  }
  lines.innerHTML = html;
  document.getElementById('cartSummary').innerHTML = `
    <div class="row"><span>Subtotal</span><span class="mono">$${total.toLocaleString()}</span></div>
    <div class="row"><span>Delivery</span><span class="mono">Free</span></div>
    <div class="row total"><span>Total</span><span class="mono">$${total.toLocaleString()}</span></div>`;
  lines.querySelectorAll('[data-qty]').forEach(btn=> btn.addEventListener('click', ()=>{
    const pid = btn.dataset.pid, delta = parseInt(btn.dataset.qty);
    const line = cart.find(l=>l.productId===pid);
    if(line){ line.qty += delta; if(line.qty<=0) cart = cart.filter(l=>l.productId!==pid); }
    saveCart(); updateCartCount(); renderCart();
  }));
  lines.querySelectorAll('[data-remove]').forEach(btn=> btn.addEventListener('click', ()=>{
    cart = cart.filter(l=>l.productId!==btn.dataset.remove); saveCart(); updateCartCount(); renderCart();
  }));
}
const checkoutBtnEl = document.getElementById('checkoutBtn');
if(checkoutBtnEl) checkoutBtnEl.addEventListener('click', ()=>{
  if(!cart.length) return;
  // A seller account never checks out as a buyer here — send them back to
  // their own dashboard instead of into a buyer-only flow.
  if(session && isSellerAccount()){ routeTo('sellerdash'); return; }
  if(!session || session.role!=='customer'){ showView('auth', 'tab=customer'); return; }
  showView('checkout');
});

/* ============================================================
   CHECKOUT
============================================================ */
async function renderCheckout(){
  let total = 0, html='';
  for(const line of cart){
    const p = S.get(line.productId); if(!p) continue;
    const sub = p.price*line.qty; total+=sub;
    html += `<div class="review-item"><span>${escapeHtml(p.name)} × ${line.qty}</span><span class="mono">$${sub.toLocaleString()}</span></div>`;
  }
  // This total is a preview only — the Cloud Function recomputes it from
  // server-side prices at submit time, so a stale client price can never be
  // what actually gets charged.
  document.getElementById('checkoutSummary').innerHTML = html + `<div class="row total" style="margin-top:12px;"><span>Total</span><span class="mono">$${total.toLocaleString()}</span></div>`;
  if(session){
    const cust = await fetchMyProfile();
    if(cust){ document.getElementById('coName').value = cust.name||''; document.getElementById('coPhone').value = cust.phone||''; document.getElementById('coCountry').value = cust.country||''; document.getElementById('coCity').value = cust.city||''; }
  }
}
const placeOrderBtnEl = document.getElementById('placeOrderBtn');
if(placeOrderBtnEl) placeOrderBtnEl.addEventListener('click', async ()=>{
  const name = document.getElementById('coName').value.trim();
  const address = document.getElementById('coAddress').value.trim();
  const country = document.getElementById('coCountry').value.trim();
  const city = document.getElementById('coCity').value.trim();
  const phone = document.getElementById('coPhone').value.trim();
  const payment = document.getElementById('coPayment').value;
  const msg = document.getElementById('checkoutMsg');
  if(!name || !address || !country || !city || !phone){ msg.className='msg-box show msg-error'; msg.textContent='Please fill in all delivery fields.'; return; }
  if(!cart.length){ msg.className='msg-box show msg-error'; msg.textContent='Your cart is empty.'; return; }

  const placeBtn = document.getElementById('placeOrderBtn');
  placeBtn.disabled = true; // stop double-click / double-tap from submitting twice
  msg.className = 'msg-box show'; msg.textContent = 'Placing your order…';
  try{
    // Stock check, price verification, and order creation all happen atomically
    // server-side (functions/index.js placeOrder) — the client never decides
    // price, stock, or whether the order succeeds.
    const result = await placeOrderSvc({ cart, name, address, country, city, phone, payment });
    const cust = await fetchMyProfile();
    if(cust){ cust.country = country; cust.city = city; S.set(session.id, cust); }
    cart = []; saveCart(); updateCartCount();
    showView('ordersuccess', 'orderId='+encodeURIComponent(result.orderId));
  }catch(e){
    msg.className='msg-box show msg-error';
    msg.textContent = checkoutErrorMessage(e);
  }finally{
    placeBtn.disabled = false;
  }
});
function checkoutErrorMessage(e){
  const code = e && e.code || '';
  if(code.includes('failed-precondition')) return e.message || 'One or more items in your cart changed (price/stock) — please review your cart and try again.';
  if(code.includes('not-found')) return 'One of the items in your cart is no longer available.';
  if(code.includes('unauthenticated')) return 'Please log in again to place this order.';
  return 'Could not place your order — please check your connection and try again.';
}

/* ============================================================
   TRACK ORDER
============================================================ */
function renderTrack(){
  const box = document.getElementById('trackContent');
  if(!session || session.role!=='customer'){
    box.innerHTML = `<div class="empty"><div class="ic">🔒</div>Log in as a customer to track your orders.<br><br><button class="btn btn-oak" data-nav="auth">Log in</button></div>`;
    return;
  }
  const orders = getAll('order').filter(o=>o.customerId===session.id).sort((a,b)=>b.createdAt-a.createdAt);
  if(!orders.length){ box.innerHTML = emptyHtml('No orders yet — go place one!'); return; }
  box.innerHTML = orders.map(orderCardHtml).join('');
}
/* 3D order-status timeline (.otl — see style.css) — horizontal on desktop,
   vertical on mobile, with the current stage glowing. Business statuses
   (unassigned/pending/pick/on-the-way/completed) are unchanged; this only
   relabels them for a customer-facing timeline and renders that same
   status data as a connected-node track instead of a row of text badges. */
const TRACK_STEPS = [
  {s:'unassigned', label:'Order Placed'},
  {s:'pending', label:'Confirmed'},
  {s:'pick', label:'Processing'},
  {s:'on-the-way', label:'Shipped'},
  {s:'completed', label:'Delivered'},
];
function statusSteps(o){
  if(o.status==='cancelled') return `<div class="otl-cancelled">✕ This order was cancelled</div>`;
  const curIdx = TRACK_STEPS.findIndex(t=>t.s===o.status);
  return `<div class="otl">${TRACK_STEPS.map((t,i)=>{
    const cls = i < curIdx ? 'done' : i === curIdx ? 'current' : '';
    const dotContent = i < curIdx ? '✓' : (i+1);
    return `<div class="otl-step ${cls}"><div class="otl-line"></div><div class="otl-dot">${dotContent}</div><div class="otl-label">${t.label}</div></div>`;
  }).join('')}</div>`;
}
function orderCardHtml(o){
  return `<div class="trk-card">
    <div class="trk-top">
      <div>
        <div class="trk-id mono">${o.id}</div>
        <div class="trk-items">${o.items.map(i=>i.name+' ×'+i.qty).join(', ')}</div>
        <div class="trk-meta">${o.assignedSellerName? 'Handled by '+escapeHtml(o.assignedSellerName) : 'Awaiting assignment to a seller'}</div>
      </div>
      <div class="trk-total mono">$${o.total.toLocaleString()}</div>
    </div>
    ${statusSteps(o)}
  </div>`;
}

/* ============================================================
   AUTH TABS
============================================================ */
/* Heading + blurb shown in the .auth-visual illustration panel, swapped
   to match whichever auth tab is active — see setAuthTab() below. */
const AUTH_VISUAL_COPY = {
  customer: { title:'Welcome back', sub:'Log in to track orders, save favorites, and check out faster.' },
  seller: { title:'Grow your shop', sub:'Register your store, get ID-verified, and start receiving orders.' },
};
function setAuthTab(tab){
  document.querySelectorAll('[data-authtab]').forEach(b=>b.classList.toggle('active', b.dataset.authtab===tab));
  ['customer','seller'].forEach(t=>{ const el=document.getElementById('authpanel-'+t); if(el) el.style.display = (t===tab?'block':'none'); });
  const copy = AUTH_VISUAL_COPY[tab] || AUTH_VISUAL_COPY.customer;
  const titleEl = document.getElementById('authVisualTitle'), subEl = document.getElementById('authVisualSub');
  if(titleEl) titleEl.textContent = copy.title;
  if(subEl) subEl.textContent = copy.sub;
  // Swaps the whole illustration scene (see .auth-scene-customer/-seller in
  // style.css) — a fast cross-fade + rotateY, not just a recolor, so the
  // Customer <-> Seller switch reads as a genuinely different identity.
  const authVisualEl = document.getElementById('authVisual');
  if(authVisualEl) authVisualEl.dataset.role = (tab==='seller') ? 'seller' : 'customer';
}
document.querySelectorAll('.auth-tabs button[data-authtab]').forEach(b=> b.addEventListener('click', ()=> setAuthTab(b.dataset.authtab)));
document.querySelectorAll('#authpanel-customer [data-authmode], #authpanel-seller [data-authmode]').forEach(b=>{
  b.addEventListener('click', (e)=>{
    const panel = e.target.closest('.auth-panel');
    panel.querySelectorAll('[data-authmode]').forEach(x=>x.classList.toggle('active', x===b));
    const mode = b.dataset.authmode;
    if(panel.id==='authpanel-customer'){
      document.getElementById('custLoginForm').style.display = mode==='login'?'block':'none';
      document.getElementById('custSignupForm').style.display = mode==='signup'?'block':'none';
    } else {
      document.getElementById('sellerLoginForm').style.display = mode==='login'?'block':'none';
      document.getElementById('sellerSignupForm').style.display = mode==='signup'?'block':'none';
    }
  });
});
function showMsg(id, text, type='success'){ const el = document.getElementById(id); el.className = 'msg-box show msg-'+type; el.textContent = text; }

/* ---- customer signup/login ---- */
const custSignupBtnEl = document.getElementById('custSignupBtn');
if(custSignupBtnEl) custSignupBtnEl.addEventListener('click', async ()=>{
  const name = document.getElementById('custName').value.trim();
  const email = document.getElementById('custEmail').value.trim().toLowerCase();
  const country = document.getElementById('custCountry').value.trim();
  const city = document.getElementById('custCity').value.trim();
  const phone = document.getElementById('custPhone').value.trim();
  const pass = document.getElementById('custPass').value;
  if(!name||!email||!pass){ showMsg('custMsg','Please fill in all required fields.','error'); return; }
  if(!document.getElementById('custAcceptTerms').checked){ showMsg('custMsg','Please accept the Terms & Conditions to create an account.','error'); return; }
  const btn = document.getElementById('custSignupBtn');
  btn.disabled = true; btn.classList.add('is-loading'); // prevent double-submit
  try{
    // Real Firebase Auth account — no more plaintext password stored in Firestore.
    await signUpCustomer({ email, password: pass, name, phone, country, city });
  }catch(e){
    showMsg('custMsg', authErrorMessage(e), 'error');
    btn.disabled = false; btn.classList.remove('is-loading');
    return;
  }
  btn.classList.remove('is-loading'); btn.classList.add('is-success');
  showMsg('custMsg','Account created! Redirecting…','success');
  renderTopbar();
  setTimeout(()=>{ showView('home'); }, 700);
});
const custLoginBtnEl = document.getElementById('custLoginBtn');
if(custLoginBtnEl) custLoginBtnEl.addEventListener('click', async ()=>{
  const email = document.getElementById('custLoginEmail').value.trim().toLowerCase();
  const pass = document.getElementById('custLoginPass').value;
  if(!email || !pass){ showMsg('custMsg','Please enter your email and password.','error'); return; }
  const lockScope = 'customer:'+email;
  const lockedFor = loginLockRemaining(lockScope);
  if(lockedFor > 0){ showMsg('custMsg', loginLockMsg(lockedFor), 'error'); return; }
  const btn = document.getElementById('custLoginBtn');
  btn.disabled = true; btn.classList.add('is-loading');
  try{
    await authLogin({ email, password: pass }); // session updates via onAuthChange above
  }catch(e){
    recordFailedLogin(lockScope);
    const nowLocked = loginLockRemaining(lockScope);
    showMsg('custMsg', nowLocked>0 ? loginLockMsg(nowLocked) : authErrorMessage(e), 'error');
    btn.disabled = false; btn.classList.remove('is-loading');
    return;
  }
  clearLoginLock(lockScope);
  btn.classList.remove('is-loading'); btn.classList.add('is-success');
  showView('home');
  btn.disabled = false;
});
function authErrorMessage(e){
  const code = e && e.code || '';
  if(code.includes('email-already-in-use')) return 'An account with this email already exists.';
  if(code.includes('wrong-password') || code.includes('invalid-credential')) return 'Incorrect email or password.';
  if(code.includes('user-not-found')) return 'No account found with this email.';
  if(code.includes('weak-password')) return 'Password must be at least 6 characters.';
  if(code.includes('network-request-failed')) return 'Network error — please check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

/* ---- browser password manager helper (Credential Management API) ---- */
async function offerSaveCredential(username, password, displayName){
  try{
    if(window.PasswordCredential && navigator.credentials && navigator.credentials.store){
      const cred = new PasswordCredential({ id: username, password: password, name: displayName || username });
      await navigator.credentials.store(cred);
    }
  }catch(e){ /* not supported in this browser, or user dismissed — safe to ignore */ }
}

/* ---- seller registration: multi-step wizard controller ---- */
let sellStep = 1;
const SELL_STEP_COUNT = 4;
function showSellStep(n){
  sellStep = n;
  document.querySelectorAll('.sell-step').forEach(el=> el.style.display = (Number(el.dataset.step)===n ? 'block' : 'none'));
  document.querySelectorAll('#sellStepIndicator .step-dot').forEach(dot=>{
    const d = Number(dot.dataset.dot);
    dot.classList.toggle('active', d===n);
    dot.classList.toggle('done', d<n);
  });
  document.getElementById('sellStepBackBtn').style.display = n>1 ? 'inline-flex' : 'none';
  document.getElementById('sellerMsg').className = 'msg-box';
}
const sellStepBackBtnEl = document.getElementById('sellStepBackBtn');
if(sellStepBackBtnEl) sellStepBackBtnEl.addEventListener('click', ()=>{ if(sellStep>1) showSellStep(sellStep-1); });

// password strength: min 6 chars, 1 uppercase, 1 lowercase, 1 number, 1 symbol
function checkPasswordStrength(pass){
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/.test(pass);
}

function refreshSellPayModeUI(){
  const mode = document.getElementById('sellModeFee').checked ? 'fee' : 'referral';
  document.getElementById('sellReferralBlock').style.display = mode==='referral' ? 'block' : 'none';
  document.getElementById('sellFeeBlock').style.display = mode==='fee' ? 'block' : 'none';
}
const sellModeReferralEl = document.getElementById('sellModeReferral');
if(sellModeReferralEl) sellModeReferralEl.addEventListener('change', refreshSellPayModeUI);
const sellModeFeeEl = document.getElementById('sellModeFee');
if(sellModeFeeEl) sellModeFeeEl.addEventListener('change', refreshSellPayModeUI);

// referral live-check
let sellReferralValid = false;
const sellReferralEl = document.getElementById('sellReferral');
if(sellReferralEl) sellReferralEl.addEventListener('input', ()=>{
  const code = document.getElementById('sellReferral').value.trim().toUpperCase();
  const msgEl = document.getElementById('sellReferralCheckMsg');
  if(!code){ msgEl.className='msg-box'; sellReferralValid=false; return; }
  const rec = S.get('refcode:'+code);
  if(!rec){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Wrong referral code — not recognized.'; sellReferralValid=false; }
  else if(rec.usedBy && !rec.fixed){ msgEl.className='msg-box show msg-error'; msgEl.textContent='That referral code has already been used.'; sellReferralValid=false; }
  else { msgEl.className='msg-box show msg-success'; msgEl.textContent='Referral code accepted ✓'; sellReferralValid=true; }
});
const sellReferralContinueBtnEl = document.getElementById('sellReferralContinueBtn');
if(sellReferralContinueBtnEl) sellReferralContinueBtnEl.addEventListener('click', ()=>{
  const code = document.getElementById('sellReferral').value.trim().toUpperCase();
  if(!code){ showMsg('sellerMsg','Enter a referral code, or switch to the registration fee option.','error'); return; }
  const rec = S.get('refcode:'+code);
  if(!rec){ showMsg('sellerMsg','Wrong referral code — not recognized.','error'); return; }
  if(rec.usedBy && !rec.fixed){ showMsg('sellerMsg','That referral code has already been used.','error'); return; }
  showSellStep(3);
});

// coupon live-check (only relevant on the fee path)
const sellCouponEl = document.getElementById('sellCoupon');
if(sellCouponEl) sellCouponEl.addEventListener('input', ()=>{
  const code = document.getElementById('sellCoupon').value.trim().toUpperCase();
  const msgEl = document.getElementById('sellCouponCheckMsg');
  const amountEl = document.getElementById('sellFeeAmountDisplay');
  if(!code){ msgEl.className='msg-box'; amountEl.textContent = '$3,500'; return; }
  const c = S.get('coupon:'+code);
  if(!c){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Coupon code not found.'; amountEl.textContent = '$3,500'; }
  else if(c.usedBy){ msgEl.className='msg-box show msg-error'; msgEl.textContent='This coupon has already been used.'; amountEl.textContent = '$3,500'; }
  else {
    const discounted = Math.round(3500 * (1 - c.discountPct/100));
    msgEl.className='msg-box show msg-success'; msgEl.textContent = c.discountPct+'% off applied ✓';
    amountEl.textContent = '$'+discounted.toLocaleString();
  }
});
const sellFeeContinueBtnEl = document.getElementById('sellFeeContinueBtn');
if(sellFeeContinueBtnEl) sellFeeContinueBtnEl.addEventListener('click', ()=> showSellStep(3));

// STEP 1: move on when the "Next →" button is clicked
const sellStep1NextBtnEl = document.getElementById('sellStep1NextBtn');
if(sellStep1NextBtnEl) sellStep1NextBtnEl.addEventListener('click', ()=>{
  const name = document.getElementById('sellName').value.trim();
  const email = document.getElementById('sellEmail').value.trim();
  const shop = document.getElementById('sellShop').value.trim();
  const phone = document.getElementById('sellPhone').value.trim();
  if(!name || !email || !shop || !phone){ showMsg('sellerMsg','Please fill in your name, email, shop name and phone number.','error'); return; }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ showMsg('sellerMsg','Please enter a valid email address.','error'); return; }
  refreshSellPayModeUI();
  showSellStep(2);
});

// STEP 3: move on when the "Next →" button is clicked
const sellStep3NextBtnEl = document.getElementById('sellStep3NextBtn');
if(sellStep3NextBtnEl) sellStep3NextBtnEl.addEventListener('click', ()=>{
  const idNumber = document.getElementById('sellIdNumber').value.trim();
  const front = document.getElementById('sellIdFront').files.length;
  const back = document.getElementById('sellIdBack').files.length;
  if(!idNumber){ showMsg('sellerMsg','Please enter your ID number.','error'); return; }
  if(!front || !back){ showMsg('sellerMsg','Please upload both the front and back of your ID document.','error'); return; }
  showSellStep(4);
});

// STEP 4: live password-strength / match feedback (final submit happens via the button below)
function checkStep4Complete(){
  if(sellStep!==4) return;
  const p1 = document.getElementById('sellPass').value;
  const p2 = document.getElementById('sellPassConfirm').value;
  const msgEl = document.getElementById('sellPassCheckMsg');
  if(!p1 && !p2){ msgEl.className='msg-box'; return; }
  if(!checkPasswordStrength(p1)){
    msgEl.className='msg-box show msg-error';
    msgEl.textContent='Password must be at least 6 characters and include 1 uppercase letter, 1 lowercase letter, 1 number and 1 symbol.';
    return;
  }
  if(p2 && p1!==p2){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Passwords do not match.'; return; }
  if(p2 && p1===p2){ msgEl.className='msg-box show msg-success'; msgEl.textContent='Strong password ✓'; return; }
  msgEl.className='msg-box';
}
['sellPass','sellPassConfirm'].forEach(id=>{ const el = document.getElementById(id); if(el) el.addEventListener('input', checkStep4Complete); });

const sellerSignupFormElRef = document.getElementById('sellerSignupFormEl');
if(sellerSignupFormElRef) sellerSignupFormElRef.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const name = document.getElementById('sellName').value.trim();
  const email = document.getElementById('sellEmail').value.trim().toLowerCase();
  const shopName = document.getElementById('sellShop').value.trim();
  const phone = document.getElementById('sellPhone').value.trim();
  const payMode = document.getElementById('sellModeFee').checked ? 'fee' : 'referral';
  const referral = document.getElementById('sellReferral').value.trim().toUpperCase();
  const coupon = document.getElementById('sellCoupon').value.trim().toUpperCase();
  const idType = document.getElementById('sellIdType').value;
  const idNumber = document.getElementById('sellIdNumber').value.trim();
  const frontInput = document.getElementById('sellIdFront');
  const backInput = document.getElementById('sellIdBack');
  const pass = document.getElementById('sellPass').value;
  const passConfirm = document.getElementById('sellPassConfirm').value;
  const saveCreds = document.getElementById('sellSaveCredsCheckbox').checked;

  if(!name||!email||!shopName||!phone||!idNumber||!frontInput.files.length||!backInput.files.length||!pass){
    showMsg('sellerMsg','Please go back and fill in all required fields (including phone number) and upload both sides of your ID document.','error'); return;
  }
  if(!document.getElementById('sellAcceptTerms').checked){
    showMsg('sellerMsg','Please accept the Terms & Conditions to register your shop.','error'); return;
  }
  if(!checkPasswordStrength(pass)){
    showMsg('sellerMsg','Password must be at least 6 characters and include 1 uppercase letter, 1 lowercase letter, 1 number and 1 symbol.','error'); return;
  }
  if(pass!==passConfirm){ showMsg('sellerMsg','Passwords do not match.','error'); return; }

  let referralRecord = null, couponRecord = null, registrationFee = null;
  if(payMode==='referral'){
    if(!referral){ showMsg('sellerMsg','Enter a referral code, or switch to the registration fee option.','error'); return; }
    referralRecord = S.get('refcode:'+referral);
    if(!referralRecord){ showMsg('sellerMsg','Wrong referral code — not recognized.','error'); return; }
    if(referralRecord.usedBy && !referralRecord.fixed){ showMsg('sellerMsg','That referral code has already been used.','error'); return; }
  } else {
    registrationFee = 3500;
    if(coupon){
      couponRecord = S.get('coupon:'+coupon);
      if(!couponRecord){ showMsg('sellerMsg','Coupon code not found.','error'); return; }
      if(couponRecord.usedBy){ showMsg('sellerMsg','This coupon has already been used.','error'); return; }
      registrationFee = Math.round(registrationFee * (1 - couponRecord.discountPct/100));
    }
  }

  const sellSignupBtnEl = document.getElementById('sellSignupBtn');
  if(sellSignupBtnEl){ sellSignupBtnEl.disabled = true; sellSignupBtnEl.classList.add('is-loading'); }
  try{
    const user = await signUpSeller({ email, password: pass, shopName, name, phone });

    // ID documents are stored as data URLs on the seller record — this demo's
    // equivalent of the old private Storage bucket, viewable by the admin from
    // the seller-detail panel via idImg()'s `doc.data` check.
    const [idFront, idBack] = await Promise.all([
      readFileAsDataURL(frontInput.files[0], 4*1024*1024),
      readFileAsDataURL(backInput.files[0], 4*1024*1024),
    ]);
    const seller = S.get(user.uid);
    seller.idType = idType; seller.idNumber = idNumber;
    seller.idFront = idFront; seller.idBack = idBack;
    seller.referral = referralRecord ? referral : '';
    if(registrationFee!=null) seller.registrationFee = registrationFee;
    S.set(user.uid, seller);

    if(referralRecord){
      if(referralRecord.fixed){
        referralRecord.usedByList = (referralRecord.usedByList||[]).concat([{sellerId:user.uid, sellerName:name, shopEmail:email, at:Date.now()}]);
      } else {
        referralRecord.usedBy = user.uid; referralRecord.usedByName = name;
      }
      S.set('refcode:'+referral, referralRecord);
    }
    if(couponRecord){
      couponRecord.usedBy = user.uid; couponRecord.usedByName = name;
      S.set('coupon:'+coupon, couponRecord);
    }

    if(saveCreds) await offerSaveCredential(email, pass, shopName);
    if(sellSignupBtnEl){ sellSignupBtnEl.classList.remove('is-loading'); sellSignupBtnEl.classList.add('is-success'); }
    showView('sellersuccess');
  }catch(e){
    showMsg('sellerMsg', authErrorMessage(e), 'error');
    if(sellSignupBtnEl){ sellSignupBtnEl.disabled = false; sellSignupBtnEl.classList.remove('is-loading'); }
  }
});

const sellerLoginFormElRef = document.getElementById('sellerLoginFormEl');
if(sellerLoginFormElRef) sellerLoginFormElRef.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const email = document.getElementById('sellerLoginEmail').value.trim().toLowerCase();
  const pass = document.getElementById('sellerLoginPass').value;
  const saveCreds = document.getElementById('sellerLoginSaveCreds').checked;
  if(!email || !pass){ showMsg('sellerMsg','Please enter your email and password.','error'); return; }
  const lockScope = 'seller:'+email;
  const lockedFor = loginLockRemaining(lockScope);
  if(lockedFor > 0){ showMsg('sellerMsg', loginLockMsg(lockedFor), 'error'); return; }
  const sellerLoginBtnEl = document.getElementById('sellerLoginBtn');
  if(sellerLoginBtnEl){ sellerLoginBtnEl.disabled = true; sellerLoginBtnEl.classList.add('is-loading'); }
  try{
    await authLogin({ email, password: pass });
  }catch(e){
    recordFailedLogin(lockScope);
    const nowLocked = loginLockRemaining(lockScope);
    showMsg('sellerMsg', nowLocked>0 ? loginLockMsg(nowLocked) : authErrorMessage(e), 'error');
    if(sellerLoginBtnEl){ sellerLoginBtnEl.disabled = false; sellerLoginBtnEl.classList.remove('is-loading'); }
    return;
  }
  // A seller account exists at ANY status — pending, rejected, frozen, or
  // verified — so let all of them all the way into the seller dashboard.
  // renderSellerDash() itself is what draws the line: full dashboard access
  // only once verified, otherwise the status banner with Seller Support and
  // Verification still reachable (see the two panels marked as such in
  // index.html). Only an email typed here that isn't a seller account at all
  // (e.g. a shopper's email used by mistake) gets turned away.
  const acctSeller = getAll('seller').find(s=>(s.email||'').toLowerCase()===email);
  if(!acctSeller){
    showMsg('sellerMsg','No seller account found for that email.','error');
    await authLogout();
    if(sellerLoginBtnEl){ sellerLoginBtnEl.disabled = false; sellerLoginBtnEl.classList.remove('is-loading'); }
    return;
  }
  clearLoginLock(lockScope);
  if(saveCreds) await offerSaveCredential(email, pass, '');
  if(sellerLoginBtnEl){ sellerLoginBtnEl.classList.remove('is-loading'); sellerLoginBtnEl.classList.add('is-success'); }
  showView('sellerdash');
});

// reset wizard to step 1 whenever the signup panel is opened
document.querySelectorAll('#authpanel-seller [data-authmode]').forEach(b=>{
  b.addEventListener('click', ()=>{ if(b.dataset.authmode==='signup'){ showSellStep(1); refreshSellPayModeUI(); } });
});
const openSupportFromSuccessEl = document.getElementById('openSupportFromSuccess');
if(openSupportFromSuccessEl) openSupportFromSuccessEl.addEventListener('click', ()=> openSupport('seller'));

/* ============================================================
   CUSTOMER DASHBOARD
============================================================ */
document.querySelectorAll('#view-custdash .dash-nav a').forEach(a=>{
  a.addEventListener('click', ()=>{
    document.querySelectorAll('#view-custdash .dash-nav a').forEach(x=>x.classList.remove('active'));
    a.classList.add('active');
    document.querySelectorAll('#view-custdash .dash-panel').forEach(p=>p.classList.remove('active'));
    document.getElementById('panel-'+a.dataset.panel).classList.add('active');
    if(a.dataset.panel==='custChat'){ openChatPanel('custChatBox','buyer',session.id,'party'); renderCustNavBadges(); }
    updateDashMobileTitle('custNav','custPanelTitle');
    closeDashDrawer('custNavBackdrop');
  });
});
function renderCustNavBadges(){
  if(!session || session.role!=='customer') return;
  const dot = document.getElementById('custChatUnreadDot'); if(!dot) return;
  ensureChatMetaWatched('buyer', session.id);
  dot.innerHTML = threadHasUnreadFor('buyer', session.id, 'party') ? '<span class="unread-dot"></span>' : '';
}
function renderCustDash(){
  const cust = S.get(session.id); if(!cust) return;
  document.getElementById('custDashName').textContent = cust.name;
  renderCustNavBadges();
  const orders = getAll('order').filter(o=>o.customerId===session.id).sort((a,b)=>b.createdAt-a.createdAt);
  document.getElementById('custOrdersTable').innerHTML = orders.length ?
    `<table><thead><tr><th>Order</th><th>Items</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead><tbody>
      ${orders.map(o=>`<tr><td class="mono">${o.id}</td><td>${o.items.map(i=>i.name+' ×'+i.qty).join(', ')}</td><td class="mono">$${o.total.toLocaleString()}</td><td><span class="badge ${o.status}">${o.status}</span></td><td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(o.createdAt)}</td></tr>`).join('')}
    </tbody></table>` : emptyHtml('No orders yet.');
  document.getElementById('custProfileBox').innerHTML = `
    <div class="field"><label>Name</label><input value="${escapeHtml(cust.name)}" disabled></div>
    <div class="field"><label>Email</label><input value="${escapeHtml(cust.email)}" disabled></div>
    <div class="field-row">
      <div class="field"><label>Country</label><input value="${escapeHtml(cust.country||'—')}" disabled></div>
      <div class="field"><label>City</label><input value="${escapeHtml(cust.city||'—')}" disabled></div>
    </div>
    <div class="field"><label>Phone</label><input value="${escapeHtml(cust.phone||'—')}" disabled></div>`;
}

/* ============================================================
   SELLER DASHBOARD
============================================================ */
document.querySelectorAll('#sellerNav a').forEach(a=>{
  a.addEventListener('click', ()=>{
    document.querySelectorAll('#sellerNav a').forEach(x=>x.classList.remove('active'));
    a.classList.add('active');
    document.querySelectorAll('#view-sellerdash .dash-main .dash-panel').forEach(p=>p.classList.remove('active'));
    document.getElementById('panel-'+a.dataset.panel).classList.add('active');
    if(a.dataset.panel==='sellerChat'){ openChatPanel('sellerChatBox','seller',currentSeller.id,'party'); renderSellerNavBadges(); }
    if(a.dataset.panel==='sellerProfile'){ document.getElementById('sellerNewUsername').value = currentSeller.email; document.getElementById('sellerCurPass').value=''; document.getElementById('sellerNewPass').value=''; document.getElementById('sellerAccountMsg').className='msg-box'; }
    if(a.dataset.panel==='sellerOrders'){ markSellerOrderNotifsRead(); renderSellerNavBadges(); }
    updateDashMobileTitle('sellerNav','sellerPanelTitle');
    syncBottomTabsActive('sellerBottomTabs', a.dataset.panel);
    closeDashDrawer('sellerNavBackdrop');
  });
});
let currentSeller = null;
function walletPending(sellerId){
  // Pending = actual order amount held from the seller's wallet while the order is picked/on-the-way,
  // plus the profit share that will be added once admin marks the order completed.
  return getAll('order').filter(o=>o.assignedSellerId===sellerId && (o.status==='pick'||o.status==='on-the-way') && !o.walletCredited)
    .reduce((s,o)=>s+(o.escrowAmount||0)+o.sellerEarning,0);
}
const withdrawRequestBtnEl = document.getElementById('withdrawRequestBtn');
if(withdrawRequestBtnEl) withdrawRequestBtnEl.addEventListener('click', async ()=>{
  const amount = parseFloat(document.getElementById('withdrawAmount').value);
  const account = document.getElementById('withdrawAccount').value.trim();
  const note = document.getElementById('withdrawNote').value.trim();
  const msgEl = document.getElementById('withdrawMsg');
  if(!currentSeller) return;
  if(!amount || amount<=0){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Enter a valid withdrawal amount.'; return; }
  if(!account){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Please provide payout account details.'; return; }
  const btn = document.getElementById('withdrawRequestBtn');
  btn.disabled = true; // the Cloud Function also holds the funds atomically, but stop the obvious double-submit too
  try{
    // Balance check + fund hold both happen server-side, inside one transaction —
    // the client's "amount exceeds balance" check here is just a fast UX hint,
    // never the actual guard. Note is optional — plain free text for admin.
    await requestWithdrawalSvc(amount, account, note);
    document.getElementById('withdrawAmount').value=''; document.getElementById('withdrawAccount').value=''; document.getElementById('withdrawNote').value='';
    msgEl.className='msg-box show msg-success'; msgEl.textContent='Withdrawal request sent to admin.';
    renderSellerDash();
  }catch(e){
    msgEl.className='msg-box show msg-error'; msgEl.textContent = e.message || 'Could not submit withdrawal request.';
  }finally{
    btn.disabled = false;
  }
});
const sellerSaveAccountBtnEl = document.getElementById('sellerSaveAccountBtn');
if(sellerSaveAccountBtnEl) sellerSaveAccountBtnEl.addEventListener('click', ()=>{
  const msgEl = document.getElementById('sellerAccountMsg');
  const newUsername = document.getElementById('sellerNewUsername').value.trim().toLowerCase();
  const curPass = document.getElementById('sellerCurPass').value;
  const newPass = document.getElementById('sellerNewPass').value;
  if(!currentSeller) return;
  if(!curPass || curPass !== currentSeller.password){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Current password is incorrect.'; return; }
  if(!newUsername){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Username / email cannot be empty.'; return; }
  const clash = getAll('seller').find(s=>s.email===newUsername && s.id!==currentSeller.id);
  if(clash){ msgEl.className='msg-box show msg-error'; msgEl.textContent='That username / email is already in use.'; return; }
  currentSeller.email = newUsername;
  if(newPass) currentSeller.password = newPass;
  S.set(currentSeller.id, currentSeller);
  document.getElementById('sellerCurPass').value=''; document.getElementById('sellerNewPass').value='';
  msgEl.className='msg-box show msg-success'; msgEl.textContent='Account updated.';
});
function renderSellerNavBadges(){
  if(!currentSeller) return;
  const dot = document.getElementById('sellerChatUnreadDot'); if(!dot) return;
  ensureChatMetaWatched('seller', currentSeller.id);
  const hasChatUnread = threadHasUnreadFor('seller', currentSeller.id, 'party');
  dot.innerHTML = hasChatUnread ? '<span class="unread-dot"></span>' : '';
  const orderDot = document.getElementById('sellerOrdersUnreadDot');
  let hasOrderUnread = false;
  if(orderDot){
    const unreadCount = sellerOrderNotifs(currentSeller.id).filter(n=>!n.read).length;
    hasOrderUnread = !!unreadCount;
    orderDot.innerHTML = unreadCount ? `<span class="notif-count">${unreadCount>9?'9+':unreadCount}</span>` : '';
  }
  document.querySelectorAll('#sellerBottomTabs [data-panel="sellerChat"]').forEach(a=> a.classList.toggle('has-alert', hasChatUnread));
  document.querySelectorAll('#sellerBottomTabs [data-panel="sellerOrders"]').forEach(a=> a.classList.toggle('has-alert', hasOrderUnread));
}
function renderSellerDash(){
  currentSeller = S.get(session.id); if(!currentSeller) return;
  renderSellerDeals();
  document.getElementById('sellerDashName').textContent = currentSeller.name;
  document.getElementById('sellerDashShop').textContent = currentSeller.shopName;
  renderSellerNavBadges();
  const blocked = currentSeller.status !== 'verified';
  document.getElementById('sellerPending').style.display = blocked ? 'block' : 'none';
  document.getElementById('sellerFullDash').style.display = blocked ? 'none' : 'block';
  document.getElementById('sellerProfileBox').innerHTML = sellerProfileHtml(currentSeller);
  const sellerViewEl = document.getElementById('view-sellerdash');
  const supportBtnEl = document.getElementById('sellerPendingSupport');
  const waBtnEl = document.getElementById('sellerFrozenWhatsapp');
  if(blocked){
    const tagEl = document.getElementById('sellerPendingTag');
    if(currentSeller.status==='frozen'){
      // A frozen store is a hard lock, not just a "come back later" notice:
      // the seller sees this message and nothing else — no nav, no bottom
      // tabs, no Support Chat / Verification panels to click into (see
      // .seller-locked in src/style.css) — only a way to reach the store's
      // WhatsApp support number, and to log out.
      const frozen = getFrozenSettings();
      document.getElementById('sellerBlockedTitle').textContent = 'Your store has been frozen by admin';
      document.getElementById('sellerBlockedText').textContent = frozen.message;
      if(tagEl){ tagEl.className = 'dsb-tag dsb-tag-danger'; tagEl.textContent = '🔒 Frozen'; }
      if(supportBtnEl) supportBtnEl.style.display = 'none';
      if(waBtnEl){ waBtnEl.style.display = 'inline-flex'; waBtnEl.href = 'https://wa.me/' + frozen.whatsapp; }
      if(sellerViewEl) sellerViewEl.classList.add('seller-locked');
    } else {
      if(supportBtnEl) supportBtnEl.style.display = '';
      if(waBtnEl) waBtnEl.style.display = 'none';
      if(sellerViewEl) sellerViewEl.classList.remove('seller-locked');
      if(currentSeller.status==='rejected'){
        document.getElementById('sellerBlockedTitle').textContent = 'Your verification was rejected';
        document.getElementById('sellerBlockedText').textContent = 'Contact Seller Care to find out what needs correcting.';
        if(tagEl){ tagEl.className = 'dsb-tag dsb-tag-danger'; tagEl.textContent = '✕ Rejected'; }
      } else {
        document.getElementById('sellerBlockedTitle').textContent = 'Your shop is pending verification';
        document.getElementById('sellerBlockedText').textContent = "You'll get full access once our team verifies your documents. This usually takes under 24 hours.";
        if(tagEl){ tagEl.className = 'dsb-tag dsb-tag-warn'; tagEl.textContent = '⏳ Pending review'; }
      }
    }
    return;
  }
  if(sellerViewEl) sellerViewEl.classList.remove('seller-locked');
  const myOfferIds = new Set(getAll('offer:').filter(o=>o.sellerId===currentSeller.id).map(o=>o.productId));
  const allProducts = getAll('product_');
  const myProducts = allProducts.filter(p=>myOfferIds.has(p.id));
  const warehouseProducts = allProducts.filter(p=>!myOfferIds.has(p.id));
  const myOrders = getAll('order').filter(o=>o.assignedSellerId===currentSeller.id).sort((a,b)=>b.createdAt-a.createdAt);

  document.getElementById('kpiCredit').textContent = currentSeller.creditScore + '/1000';
  const creditPct = Math.max(0, Math.min(100, (currentSeller.creditScore/1000)*100));
  const creditBarEl = document.getElementById('kpiCreditBar');
  if(creditBarEl) creditBarEl.style.width = creditPct + '%';
  // Credit Score, Rating and Wallet all share the same themed purple look
  // (.kpi-credit/.kpi-rating/.kpi-wallet in style.css) — no per-score health
  // recoloring here, so the tile always matches whichever color scheme/theme
  // the store is currently using instead of overriding it with red/gold/green.
  document.getElementById('kpiStars').innerHTML = starsHtml(currentSeller.rating) + ' <span class="mono" style="font-size:12px;">'+Number(currentSeller.rating).toFixed(1)+'</span>';
  const kpiRatioEl = document.getElementById('kpiProfitRatio');
  if(kpiRatioEl) kpiRatioEl.textContent = fmtRatioPct(sellerProfitRatioPct(currentSeller)) + '%';
  document.getElementById('kpiProducts').textContent = myProducts.length;
  document.getElementById('kpiVisitors').textContent = (currentSeller.visitorCount || 0).toLocaleString();
  document.getElementById('kpiNew').textContent = myOrders.filter(o=>o.status==='pending').length;
  document.getElementById('kpiPick').textContent = myOrders.filter(o=>o.status==='pick').length;
  document.getElementById('kpiOnWay').textContent = myOrders.filter(o=>o.status==='on-the-way').length;
  document.getElementById('kpiCompleted').textContent = myOrders.filter(o=>o.status==='completed').length;

  // Wallet balance is intentionally NOT shown on the Overview dashboard (seller request) —
  // it only appears in the dedicated Wallet panel (#walletAvailLg / #walletPendLg below).
  const avail = currentSeller.walletAvailable||0, pend = walletPending(currentSeller.id);
  document.getElementById('walletAvailLg').textContent = '$' + avail.toLocaleString();
  document.getElementById('walletPendLg').textContent = '$' + pend.toLocaleString();
  const walletPctEl = document.getElementById('walletProfitSharePct');
  if(walletPctEl) walletPctEl.textContent = fmtRatioPct(sellerProfitRatioPct(currentSeller));

  document.getElementById('sellerRecentOrders').innerHTML = myOrders.length ? sellerOrdersTableHtml(myOrders.slice(0,5)) : emptyHtml('No orders assigned yet.');
  bindSellerOrderActions(document.getElementById('sellerRecentOrders'));
  document.getElementById('sellerOrdersTable').innerHTML = myOrders.length ? sellerOrdersTableHtml(myOrders) : emptyHtml('No orders assigned yet.');
  bindSellerOrderActions(document.getElementById('sellerOrdersTable'));

  document.getElementById('sellerWithdrawTable').innerHTML = `<div class="hint">Loading…</div>`;
  listMyWithdrawalsSvc(currentSeller.id).then(({withdrawals: myWithdraws})=>{
    document.getElementById('sellerWithdrawTable').innerHTML = myWithdraws.length ? `<div class="table-wrap"><table><thead><tr><th>Amount</th><th>Account</th><th>Note</th><th>Status</th><th>Requested</th></tr></thead><tbody>
      ${myWithdraws.map(w=>`<tr><td class="mono">$${w.amount.toLocaleString()}</td><td>${escapeHtml(w.account||'—')}</td><td style="max-width:220px;white-space:pre-wrap;word-break:break-word;">${w.sellerNote?escapeHtml(w.sellerNote):'<span class="hint" style="margin:0;">—</span>'}</td><td><span class="badge ${w.status==='completed'?'completed':(w.status==='rejected'?'cancelled':'pending')}">${w.status}</span></td><td style="font-size:12px;color:var(--ink-soft);">${w.createdAt?fmtDateTime(w.createdAt):''}</td></tr>`).join('')}
    </tbody></table></div>` : emptyHtml('No withdrawal requests yet.');
  }).catch(()=>{ document.getElementById('sellerWithdrawTable').innerHTML = emptyHtml('Could not load withdrawal history.'); });



  document.getElementById('sellerProductsTable').innerHTML = myProducts.length ? sellerProductsTableHtml(myProducts, currentSeller.id) : emptyHtml('You haven\'t opted into any warehouse products yet — pick some from the Warehouse Catalog page.');
  bindSellerOfferActions(document.getElementById('sellerProductsTable'));
  document.getElementById('sellerWarehouseTable').innerHTML = warehouseProducts.length ? sellerWarehouseTableHtml(warehouseProducts) : emptyHtml('No more warehouse products available — you already provide everything.');
  bindSellerOfferActions(document.getElementById('sellerWarehouseTable'));

  renderDonutChart(myOrders, 'sellerStatusDonut');
  renderSellerTrafficChart(currentSeller, 'sellerTrafficChart');
  renderStatusChart(myOrders, 'sellerStatusChart');
}
function bindSellerOfferActions(container){
  bindSelCardToggle(container);
  container.querySelectorAll('[data-addoffer]').forEach(b=> b.addEventListener('click', ()=>{
    const pid = b.dataset.addoffer;
    const p = S.get(pid);
    S.set('offer:'+currentSeller.id+'_'+pid, {sellerId:currentSeller.id, productId:pid, at:Date.now()});
    renderSellerDash();
    showActionToast((p?p.name:'Product')+' added to your shop successfully!', 'success');
  }));
  container.querySelectorAll('[data-removeoffer]').forEach(b=> b.addEventListener('click', ()=>{
    const pid = b.dataset.removeoffer;
    const p = S.get(pid);
    S.del('offer:'+currentSeller.id+'_'+pid);
    renderSellerDash();
    showActionToast((p?p.name:'Product')+' removed from your shop.', 'success');
  }));
  bindBulkSelect(container.querySelector('#whSelectAll'), container, '.whRowCheck', container.querySelector('#whBulkAddBtn'), (ids)=>{
    ids.forEach(pid=> S.set('offer:'+currentSeller.id+'_'+pid, {sellerId:currentSeller.id, productId:pid, at:Date.now()}));
    renderSellerDash();
    showActionToast(ids.length+' product'+(ids.length===1?'':'s')+' added to your shop successfully!', 'success');
  });
  bindBulkSelect(container.querySelector('#mySelectAll'), container, '.myRowCheck', container.querySelector('#myBulkRemoveBtn'), (ids)=>{
    ids.forEach(pid=> S.del('offer:'+currentSeller.id+'_'+pid));
    renderSellerDash();
    showActionToast(ids.length+' product'+(ids.length===1?'':'s')+' removed from your shop.', 'success');
  });
}
/* Generic "select all" + bulk-action wiring, reused across seller/admin product tables.
   selectAllEl: the header checkbox. scope: container to search row checkboxes in.
   rowSelector: class selector for row checkboxes. actionBtn: button enabled once >=1 row is checked.
   onRun: called with the array of checked values when actionBtn is clicked. */
function bindBulkSelect(selectAllEl, scope, rowSelector, actionBtn, onRun){
  if(!selectAllEl || !actionBtn) return;
  const rows = ()=> Array.from(scope.querySelectorAll(rowSelector));
  const refresh = ()=>{ const checked = rows().filter(r=>r.checked); actionBtn.disabled = checked.length===0; };
  selectAllEl.addEventListener('change', ()=>{ rows().forEach(r=> r.checked = selectAllEl.checked); refresh(); });
  rows().forEach(r=> r.addEventListener('change', refresh));
  actionBtn.addEventListener('click', ()=>{
    const ids = rows().filter(r=>r.checked).map(r=>r.value);
    if(!ids.length) return;
    onRun(ids);
  });
  refresh();
}
function sellerCatalogCardHtml(p, opts){
  // Same visual card the storefront shows to customers (productCard) — with a
  // bulk-select checkbox added in the corner and one action button, instead
  // of the old plain table row.
  const stockLow = p.stock <= 5;
  const offers = offerCountForProduct(p.id);
  const shopLine = opts.mode==='mine'
    ? (offers>1 ? (offers-1)+' other seller'+(offers-1>1?'s':'')+' also provide this' : 'Only you provide this')
    : (offers ? offers+' seller'+(offers>1?'s':'')+' already provide this' : 'Not offered by anyone yet');
  return `<div class="card sel-card" data-selcard="${p.id}">
    <label class="sel-check-wrap" onclick="event.stopPropagation();"><input type="checkbox" class="${opts.checkClass}" value="${p.id}"></label>
    <div class="thumb">${productThumbHtml(p)}</div>
    <div class="body">
      <div class="cat">${(getSubcats().find(c=>c.id===p.category)||{label:p.category}).label}</div>
      <h4 title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h4>
      <div class="shop">${shopLine}</div>
      <div class="price"><b>$${Number(p.price).toLocaleString()}</b><span class="stock-tag ${stockLow?'low':''}">${p.stock>0? p.stock+' in stock':'Out of stock'}</span></div>
      <button class="btn btn-sm ${opts.btnClass} sel-action-btn" ${opts.dataAttr}="${p.id}" onclick="event.stopPropagation();">${opts.btnLabel}</button>
    </div>
  </div>`;
}
// Wires up "click anywhere on the card toggles its checkbox" for a grid built
// with sellerCatalogCardHtml — mirrors the equivalent admin create-order card picker.
function bindSelCardToggle(container){
  container.querySelectorAll('[data-selcard]').forEach(card=>{
    const cb = card.querySelector('input[type=checkbox]');
    if(!cb) return;
    card.addEventListener('click', ()=>{ cb.checked = !cb.checked; card.classList.toggle('sel-active', cb.checked); });
    cb.addEventListener('change', ()=> card.classList.toggle('sel-active', cb.checked));
  });
}
function sellerWarehouseTableHtml(products){
  return `<div class="bulk-bar"><label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;"><input type="checkbox" id="whSelectAll" style="width:auto;"> Select all</label><button class="btn btn-sm btn-oak" id="whBulkAddBtn" disabled>+ Add selected to my shop</button></div>
  <div class="sel-grid">
    ${products.map(p=> sellerCatalogCardHtml(p, {mode:'warehouse', checkClass:'whRowCheck', btnClass:'btn-oak', dataAttr:'data-addoffer', btnLabel:'I can provide this'})).join('')}
  </div>`;
}
function sellerProfileHtml(s){
  const idImg = (doc)=> doc && doc.data ? `<img class="id-thumb" src="${escapeHtml(doc.data)}">` : (doc? `<div class="hint">File on record: ${escapeHtml(doc.name||'—')}</div>`:'');
  return `
    <div class="field"><label>Status</label><div><span class="badge ${s.status}">${s.status}</span></div></div>
    <div class="field-row" style="margin-top:14px;">
      <div class="field"><label>Shop name</label><input value="${escapeHtml(s.shopName)}" disabled></div>
      <div class="field"><label>Login email</label><input value="${escapeHtml(s.email)}" disabled></div>
    </div>
    ${s.logo?`<div class="field"><label>Store logo</label><img src="${escapeHtml(s.logo)}" class="id-thumb" style="max-width:80px;"></div>`:''}
    <div class="field-row">
      <div class="field"><label>ID type</label><input value="${escapeHtml(s.idType)}" disabled></div>
      <div class="field"><label>ID number</label><input value="${escapeHtml(s.idNumber)}" disabled></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Front side</label>${idImg(s.idFront)}</div>
      <div class="field"><label>Back side</label>${idImg(s.idBack)}</div>
    </div>
    <div class="field"><label>Referral code</label><input value="${escapeHtml(s.referral||'—')}" disabled></div>
    ${s.registrationFee?`<div class="field"><label>Registration fee</label><input value="$${s.registrationFee.toLocaleString()} (no-referral registration fee)" disabled></div>`:''}
    ${s.status==='pending' ? '<p style="color:var(--ink-soft);font-size:13px;margin-top:10px;">Awaiting admin review.</p>' : ''}
    ${s.status==='rejected' ? '<p style="color:var(--danger);font-size:13px;margin-top:10px;">Your verification was rejected. Contact Seller Care for details.</p>' : ''}
    ${s.status==='frozen' ? '<p style="color:var(--info);font-size:13px;margin-top:10px;">Your store is currently frozen by admin.</p>' : ''}
  `;
}
const SELLER_ORDER_STATUS_ICON = {unassigned:'❔',pending:'🆕',pick:'🧺',['on-the-way']:'🚚',completed:'✅',cancelled:'✖️'};
/* Each order renders as its own self-contained card (not a table row) — easier
   to scan on a phone and gives every order a clear, separate action area. */
/* Every order is either a real customer checkout (order.customerId is set by
   placeOrderSvc) or an order admin created directly and sent to a seller
   (customerId is null). Surfacing which one it was — in every panel that
   lists orders — is a trust signal for sellers, per admin request. No new
   data field needed; this just reads the existing one. */
function orderOriginBadgeHtml(o){
  // Per explicit admin instruction: every order always shows as a Customer
  // order in every panel, regardless of whether it was placed through
  // checkout or created directly by admin (o.customerId is still the real
  // underlying signal and is left untouched everywhere else in the data —
  // this only changes what the badge displays).
  return '<span class="badge origin-customer" title="Customer order">🛒 Customer order</span>';
}
function sellerOrdersTableHtml(orders){
  return `<div class="order-card-grid">
    ${orders.map(o=>`<div class="order-card">
      <div class="oc-top">
        <div class="oc-id-wrap" data-vieworder="${o.id}">
          <span class="oc-status-ic">${SELLER_ORDER_STATUS_ICON[o.status]||'📦'}</span>
          <span class="mono oc-id">${o.id}</span>
        </div>
        <span class="badge ${o.status}">${o.status}</span>
      </div>
      <div class="oc-body">
        <!-- Buyer identity/location deliberately not shown here — sellers trace an
             order by its order number only (see openOrderDetail's seller branch too). -->
        <div class="oc-row"><span class="oc-label">Origin</span><span class="oc-val">${orderOriginBadgeHtml(o)}</span></div>
        <div class="oc-row"><span class="oc-label">Received</span><span class="oc-val oc-date">${fmtDateTime(o.createdAt)}</span></div>
      </div>
      <div class="oc-money-row">
        <div class="oc-money"><span>Order total</span><b class="mono">$${o.total.toLocaleString()}</b></div>
        <div class="oc-money oc-money-share"><span>Your share (${fmtRatioPct(o.sellerProfitRatioPct)}%)</span><b class="mono">$${o.sellerEarning.toLocaleString()}</b></div>
      </div>
      <div class="oc-actions">
        ${o.status==='pending'?`<button class="btn btn-sm btn-moss oc-pick-btn" data-pickorder="${o.id}">Mark picked</button>`:''}
        ${o.status!=='pending'? '<span class="oc-managed">Managed by admin</span>':''}
        <button class="btn btn-sm btn-outline oc-view-btn" data-vieworder="${o.id}">View details</button>
      </div>
    </div>`).join('')}
  </div>`;
}
function bindSellerOrderActions(container){
  container.querySelectorAll('[data-vieworder]').forEach(el=> el.addEventListener('click', ()=> openOrderDetail(el.dataset.vieworder,'seller')));
  container.querySelectorAll('[data-pickorder]').forEach(b=> b.addEventListener('click', ()=>{
    const res = sellerMarkPicked(b.dataset.pickorder);
    if(!res.ok){ showActionToast(res.msg, 'error'); return; }
    renderSellerDash();
  }));
}
/* Seller picks an order: this is the ONE status change a seller can trigger — every
   other status transition is admin-only (enforced server-side now, not just here).

   ESCROW: marking an order picked holds its actual amount out of the seller's
   wallet (blocked with a clear error if they don't have enough available), then
   releases it — plus their profit share — when admin marks the order completed,
   or refunds it in full (no profit) if admin cancels it instead. All of that
   read-modify-write happens atomically inside updateOrderStatusSvc in
   src/localdb.js; this function just calls it and surfaces any error. */
function sellerMarkPicked(orderId){
  updateOrderStatusSvc(orderId, 'pick')
    .then(()=>{ renderSellerDash(); showActionToast('Order marked as picked — funds held from your wallet until it\'s completed.', 'success'); })
    .catch(e=> showActionToast(e.message || 'Could not mark this order picked.', 'error'));
  return {ok:true};
}
async function updateOrderStatus(orderId, status){
  try{
    await updateOrderStatusSvc(orderId, status);
    showActionToast('Order '+orderId+' updated to "'+status+'".', 'success');
  }catch(e){
    showActionToast(e.message || 'Could not update this order.', 'error');
  }
}
function sellerProductsTableHtml(products){
  return `<div class="bulk-bar"><label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;"><input type="checkbox" id="mySelectAll" style="width:auto;"> Select all</label><button class="btn btn-sm btn-outline" id="myBulkRemoveBtn" disabled>Remove selected</button></div>
  <div class="sel-grid">
    ${products.map(p=> sellerCatalogCardHtml(p, {mode:'mine', checkClass:'myRowCheck', btnClass:'btn-outline', dataAttr:'data-removeoffer', btnLabel:'Remove'})).join('')}
  </div>`;
}

/* ============================================================
   ORDER DETAIL MODAL (shared by seller + admin)
============================================================ */
function openOrderDetail(orderId, role){
  const o = S.get(orderId); if(!o) return;
  // Live-looks-up each item's current product record so the modal always
  // shows an up-to-date picture/category, even if the listing has since
  // changed — falls back to a generic box icon if the product was removed.
  const itemsHtml = o.items.map(i=>{
    const p = S.get(i.productId);
    const catLabel = p ? (getSubcats().find(c=>c.id===p.category)||{}).label : null;
    const lineTotal = Number(i.price) * Number(i.qty);
    return `<div class="cart-line">
      <div class="thumb">${p ? productThumbHtml(p) : '📦'}</div>
      <div class="info">
        <h4 style="font-size:14.5px;">${escapeHtml(i.name)}</h4>
        <div class="shop">${catLabel ? escapeHtml(catLabel)+' · ' : ''}$${Number(i.price).toLocaleString()} each${!p ? ' · no longer listed' : ''}</div>
        <div class="hint" style="margin-top:4px;">Qty: <b>${i.qty}</b></div>
      </div>
      <div style="text-align:right;flex-shrink:0;"><b class="mono">$${lineTotal.toLocaleString()}</b></div>
    </div>`;
  }).join('');
  const statusButtons = () => {
    if(role==='admin'){
      return `<div class="field"><label>Change status</label>
        <select id="odStatusSelect">
          ${['unassigned','pending','pick','on-the-way','completed','cancelled'].map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${s}</option>`).join('')}
        </select></div>
        <button class="btn btn-oak btn-block" id="odStatusSaveBtn">Update status</button>`;
    }
    return '';
  };
  const buyerFieldsHtml = role==='admin' ? `
    <div class="field-row">
      <div class="field"><label>Buyer name</label><input value="${escapeHtml(o.customerName)}" disabled></div>
      <div class="field"><label>Phone</label><input value="${escapeHtml(o.phone||'—')}" disabled></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Country</label><input value="${escapeHtml(o.country||'—')}" disabled></div>
      <div class="field"><label>City</label><input value="${escapeHtml(o.city||'—')}" disabled></div>
    </div>
    <div class="field"><label>Delivery address</label><input value="${escapeHtml(o.address||'—')}" disabled></div>
  ` : `
    <p class="hint" style="margin-top:0;">Buyer name, country and contact details are kept private — trace and prepare this order using its order number only.</p>
  `;
  document.getElementById('orderDetailBody').innerHTML = `
    <div class="field"><label>Order ID</label><input value="${o.id}" disabled></div>
    <div class="field"><label>Order origin</label><div>${orderOriginBadgeHtml(o)}</div></div>
    ${buyerFieldsHtml}
    <div class="field"><label>Order received</label><input value="${fmtDateTime(o.createdAt)}" disabled></div>
    <div class="field"><label>Items (${o.items.length})</label><div class="od-items-list">${itemsHtml}</div></div>
    <div class="field-row">
      <div class="field"><label>Total</label><input value="$${o.total.toLocaleString()}" disabled></div>
      <div class="field"><label>Seller profit (${fmtRatioPct(o.sellerProfitRatioPct)}%)</label><input value="$${o.sellerEarning.toLocaleString()}" disabled></div>
    </div>
    <div class="field"><label>Current status</label><div><span class="badge ${o.status}">${o.status}</span></div></div>
    ${role==='seller' ? '<p class="hint">Order status can only be changed by admin, except marking an order as picked.</p>' : ''}
    ${statusButtons()}
  `;
  document.getElementById('orderDetailModal').classList.add('show');
  const saveBtn = document.getElementById('odStatusSaveBtn');
  if(saveBtn) saveBtn.addEventListener('click', ()=>{
    const val = document.getElementById('odStatusSelect').value;
    updateOrderStatus(o.id, val, 'Status changed to "'+val+'" by admin');
    document.getElementById('orderDetailModal').classList.remove('show');
    renderAdminDash();
  });
}
const closeOrderDetailModalEl = document.getElementById('closeOrderDetailModal');
if(closeOrderDetailModalEl) closeOrderDetailModalEl.addEventListener('click', ()=> document.getElementById('orderDetailModal').classList.remove('show'));

/* ============================================================
   ADMIN DASHBOARD
============================================================ */
document.querySelectorAll('#view-admindash .dash-nav a').forEach(a=>{
  a.addEventListener('click', ()=>{
    document.querySelectorAll('#view-admindash .dash-nav a').forEach(x=>x.classList.remove('active'));
    a.classList.add('active');
    document.querySelectorAll('#view-admindash .dash-panel').forEach(p=>p.classList.remove('active'));
    document.getElementById('panel-'+a.dataset.panel).classList.add('active');
    if(a.dataset.panel==='adminSettings') fillAdminSettingsForm();
    if(a.dataset.panel==='adminCategories'){ adminCategoriesDraft = null; renderAdminCategoriesForm(); document.getElementById('categoriesSettingsMsg').className = 'msg-box'; }
    if(a.dataset.panel==='adminSellers') markAdminSellersSeen();
    if(a.dataset.panel==='adminSupportSeller'){ renderAdminThreadList('seller', 'admThreadListSeller', 'admChatPaneSeller'); renderAdminDrafts(); }
    if(a.dataset.panel==='adminSupportCustomer'){ renderAdminThreadList('buyer', 'admThreadListCustomer', 'admChatPaneCustomer'); renderAdminDrafts(); renderAdminContactRequests(); }
    if(a.dataset.panel==='adminWithdrawals') renderAdminWithdrawals();
    // Referrals + Coupons are now one combined admin page (they used to be two
    // separate nav items/panels) — both render together whenever it's opened.
    if(a.dataset.panel==='adminReferrals'){ renderAdminReferrals(); renderAdminCoupons(); }
    updateDashMobileTitle('adminNav','adminPanelTitle');
    syncBottomTabsActive('adminBottomTabs', a.dataset.panel);
    closeDashDrawer('adminNavBackdrop');
  });
});

function renderAdminDash(){
  const sellers = getAll('seller');
  const products = getAll('product_');
  const orders = getAll('order').sort((a,b)=>b.createdAt-a.createdAt);

  document.getElementById('admKpiSellers').textContent = sellers.length;
  document.getElementById('admKpiCustomers').textContent = getAll('customer').length;
  const pendingSellerCount = sellers.filter(s=>s.status==='pending').length;
  document.getElementById('admKpiPending').textContent = pendingSellerCount;
  renderAdminSecurityBanner();
  const pendingBannerEl = document.getElementById('adminPendingBanner');
  if(pendingBannerEl){
    pendingBannerEl.style.display = pendingSellerCount ? 'flex' : 'none';
    const pendingTextEl = document.getElementById('adminPendingBannerText');
    if(pendingTextEl) pendingTextEl.textContent = pendingSellerCount + (pendingSellerCount===1 ? ' seller awaiting approval' : ' sellers awaiting approval');
  }
  document.getElementById('admKpiProducts').textContent = products.length;
  document.getElementById('admKpiOrders').textContent = orders.length;

  renderDonutChart(orders, 'adminStatusDonut');
  renderStatusChart(orders, 'adminStatusChart');

  /* Top performers: good sellers (rating + completed order count) and good orders (highest value, completed) */
  const topSellers = sellers.slice().sort((a,b)=>{
    const aCompleted = orders.filter(o=>o.assignedSellerId===a.id && o.status==='completed').length;
    const bCompleted = orders.filter(o=>o.assignedSellerId===b.id && o.status==='completed').length;
    if((b.rating||0) !== (a.rating||0)) return (b.rating||0) - (a.rating||0);
    return bCompleted - aCompleted;
  }).slice(0,5);
  document.getElementById('admTopSellers').innerHTML = topSellers.length ? topSellers.map((s,i)=>{
    const completed = orders.filter(o=>o.assignedSellerId===s.id && o.status==='completed').length;
    return `<div class="leader-card"><div class="leader-rank">${i+1}</div><div><div class="li-name">${escapeHtml(s.shopName)}</div><div class="li-sub">${starsHtml(s.rating)} · ${completed} completed</div></div><div class="li-val">${s.creditScore}/1000</div></div>`;
  }).join('') : emptyHtml('No sellers yet.');

  const topOrders = orders.filter(o=>o.status==='completed').sort((a,b)=> b.total - a.total).slice(0,5);
  document.getElementById('admTopOrders').innerHTML = topOrders.length ? topOrders.map((o,i)=>
    `<div class="leader-card"><div class="leader-rank">${i+1}</div><div><div class="li-name mono">${o.id}</div><div class="li-sub">${escapeHtml(o.assignedSellerName||'—')}</div></div><div class="li-val">$${o.total.toLocaleString()}</div></div>`
  ).join('') : emptyHtml('No completed orders yet.');

  const unassigned = orders.filter(o=> !o.assignedSellerId && o.status!=='cancelled');
  document.getElementById('admUnassignedOrders').innerHTML = unassigned.length ? adminOrdersTableHtml(unassigned) : emptyHtml('All caught up — no unassigned orders.');
  bindAdminOrderActions(document.getElementById('admUnassignedOrders'));

  document.getElementById('admSellersTable').innerHTML = sellers.length ? adminSellersTableHtml(sellers) : emptyHtml('No sellers registered yet.');
  bindAdminSellerActions(document.getElementById('admSellersTable'));

  if(!document.activeElement || document.activeElement.id!=='admCustomerSearch'){
    renderAdminCustomersTable(document.getElementById('admCustomerSearch') ? document.getElementById('admCustomerSearch').value : '');
  }

  document.getElementById('admProductsTable').innerHTML = products.length ? `<div class="table-wrap">
    <div class="bulk-bar"><label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;"><input type="checkbox" id="admProdSelectAll" style="width:auto;"> Select all</label><button class="btn btn-sm btn-danger" id="admProdBulkDeleteBtn" disabled>Delete selected</button></div>
    <table><thead><tr><th></th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Offered by</th><th></th></tr></thead><tbody>
      ${products.map(p=>`<tr><td><input type="checkbox" class="admProdRowCheck" value="${p.id}" style="width:auto;"></td><td>${p.image?`<img src="${escapeHtml(p.image)}" style="width:32px;height:32px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:6px;">`:escapeHtml(p.icon||'')+' '} ${escapeHtml(p.name)}</td><td>${(getSubcats().find(c=>c.id===p.category)||{label:p.category}).label}</td><td class="mono">$${Number(p.price).toLocaleString()}</td><td class="mono">${p.stock}</td><td class="mono">${offerCountForProduct(p.id)} seller(s)</td>
        <td style="text-align:right;white-space:nowrap;"><button class="btn btn-sm btn-outline" data-editproduct="${p.id}">Edit</button> <button class="btn btn-sm btn-danger" data-delproduct="${p.id}">Delete</button></td></tr>`).join('')}
    </tbody></table></div>` : emptyHtml('No products listed yet.');
  bindAdminProductActions(document.getElementById('admProductsTable'));

  renderAdminOrdersTableOnly();

  const payoutOrders = orders.filter(o=> o.status==='completed' && !o.walletCredited);
  document.getElementById('admPayoutsTable').innerHTML = payoutOrders.length ? `
    <table><thead><tr><th>Order</th><th>Origin</th><th>Seller</th><th>Order total</th><th>Amount to credit</th><th></th></tr></thead><tbody>
      ${payoutOrders.map(o=>`<tr><td class="mono">${o.id}</td><td>${orderOriginBadgeHtml(o)}</td><td>${escapeHtml(o.assignedSellerName||'—')}</td><td class="mono">$${o.total.toLocaleString()}</td><td class="mono">$${o.sellerEarning.toLocaleString()} <span class="hint" style="font-size:11px;">(${fmtRatioPct(o.sellerProfitRatioPct)}%)</span></td>
        <td><button class="btn btn-sm btn-moss" data-creditwallet="${o.id}">Credit wallet</button></td></tr>`).join('')}
    </tbody></table>` : emptyHtml('No completed orders awaiting payout.');
  document.getElementById('admPayoutsTable').querySelectorAll('[data-creditwallet]').forEach(b=> b.addEventListener('click', ()=>{
    // Wallet crediting now happens automatically, inside the same server transaction
    // that moves an order to "completed" (see functions/index.js updateOrderStatus) —
    // it can no longer be double-triggered by a click here. If an order still shows
    // up in this list, something upstream didn't go through that transition and is
    // worth investigating rather than manually forcing a credit.
    showActionToast('Wallet crediting is now automatic when an order is marked completed. If this order is stuck, check its status/timeline rather than crediting manually.', 'info');
  }));

  // Single "Select Seller" picker drives both the recharge/deduct wallet
  // action AND the credit score/rating fields below it (see the payout
  // manager card in view-admindash.html) — one selection, not three.
  const payoutSellerSelect = document.getElementById('admPayoutSellerSelect');
  const prevPayoutSelected = payoutSellerSelect.value;
  payoutSellerSelect.innerHTML = '<option value="">Select seller by email…</option>' +
    sellers.map(s=>`<option value="${s.id}">${escapeHtml(s.email)} — ${escapeHtml(s.shopName)}</option>`).join('');
  if(prevPayoutSelected) payoutSellerSelect.value = prevPayoutSelected;

  fillQuickAssignSelectors();
  // Only do a full re-render of the product picker rows when the panel isn't mid-edit,
  // otherwise the periodic cloud sync could wipe out checkboxes/quantities the admin just set.
  if(!document.activeElement || !document.activeElement.closest('#admCreateOrderProductsTable, #admCreateOrderSearch, #admCreateOrderPriceChips')){
    renderAdminCreateOrderProducts(document.getElementById('admCreateOrderSearch') ? document.getElementById('admCreateOrderSearch').value : '');
  }

  renderAdminMessagesDot();
  renderAdminSellersDot();
}
const admRechargeBtnEl = document.getElementById('admRechargeBtn');
if(admRechargeBtnEl) admRechargeBtnEl.addEventListener('click', async ()=>{
  const sellerId = document.getElementById('admPayoutSellerSelect').value;
  const amt = parseFloat(document.getElementById('admRechargeAmt').value);
  const msgEl = document.getElementById('admRechargeMsg');
  if(!sellerId){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Select a seller by email first.'; return; }
  if(!amt || amt<=0){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Enter a valid recharge amount.'; return; }
  const seller = S.get(sellerId);
  const btn = document.getElementById('admRechargeBtn');
  btn.disabled = true;
  try{
    await adminAdjustWalletSvc(sellerId, amt, 'Manual top-up by admin');
    msgEl.className='msg-box show msg-success'; msgEl.textContent='$'+amt.toLocaleString()+' added to '+(seller?seller.shopName:'seller')+' wallet.';
    document.getElementById('admRechargeAmt').value = '';
    renderAdminDash();
  }catch(e){
    msgEl.className='msg-box show msg-error'; msgEl.textContent = e.message || 'Could not credit wallet.';
  }finally{
    btn.disabled = false;
  }
});
const admDeductBtnEl = document.getElementById('admDeductBtn');
if(admDeductBtnEl) admDeductBtnEl.addEventListener('click', async ()=>{
  const sellerId = document.getElementById('admPayoutSellerSelect').value;
  const amt = parseFloat(document.getElementById('admRechargeAmt').value);
  const msgEl = document.getElementById('admRechargeMsg');
  if(!sellerId){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Select a seller by email first.'; return; }
  if(!amt || amt<=0){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Enter a valid amount to deduct.'; return; }
  const seller = S.get(sellerId);
  const btn = document.getElementById('admDeductBtn');
  btn.disabled = true;
  try{
    // adminAdjustWalletSvc already supports negative amounts (src/localdb.js) —
    // it blocks the deduction if it would push the balance below zero.
    await adminAdjustWalletSvc(sellerId, -amt, 'Manual deduction by admin');
    msgEl.className='msg-box show msg-success'; msgEl.textContent='$'+amt.toLocaleString()+' deducted from '+(seller?seller.shopName:'seller')+' wallet.';
    document.getElementById('admRechargeAmt').value = '';
    renderAdminDash();
  }catch(e){
    msgEl.className='msg-box show msg-error'; msgEl.textContent = e.message || 'Could not deduct from wallet.';
  }finally{
    btn.disabled = false;
  }
});

/* ---- credit score & rating: moved here from the seller profile panel, which
   now only shows these read-only (see openSellerDetail). Shares the same
   #admPayoutSellerSelect picker as the recharge/deduct action above. ---- */
const admPayoutSellerSelectEl = document.getElementById('admPayoutSellerSelect');
if(admPayoutSellerSelectEl) admPayoutSellerSelectEl.addEventListener('change', ()=>{
  const id = document.getElementById('admPayoutSellerSelect').value;
  const creditInput = document.getElementById('admScoreCreditInput');
  const ratingInput = document.getElementById('admScoreRatingInput');
  document.getElementById('admScoreMsg').className = 'msg-box';
  document.getElementById('admRechargeMsg').className = 'msg-box';
  const seller = id ? S.get(id) : null;
  creditInput.value = seller ? seller.creditScore : '';
  ratingInput.value = seller ? seller.rating : '';
});
const admScoreSaveBtnEl = document.getElementById('admScoreSaveBtn');
if(admScoreSaveBtnEl) admScoreSaveBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save credit score')) return;
  const sellerId = document.getElementById('admPayoutSellerSelect').value;
  const msgEl = document.getElementById('admScoreMsg');
  if(!sellerId){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Select a seller by email first.'; return; }
  const cur = S.get(sellerId);
  if(!cur){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Seller not found.'; return; }
  const creditVal = parseInt(document.getElementById('admScoreCreditInput').value, 10);
  const ratingVal = parseFloat(document.getElementById('admScoreRatingInput').value);
  if(isNaN(creditVal) || creditVal<0 || creditVal>1000){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Credit score must be a number between 0 and 1000.'; return; }
  if(isNaN(ratingVal) || ratingVal<0 || ratingVal>5){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Rating must be a number between 0 and 5.'; return; }
  cur.creditScore = creditVal;
  cur.rating = ratingVal;
  S.set(cur.id, cur);
  msgEl.className='msg-box show msg-success'; msgEl.textContent = 'Credit score & rating updated for '+cur.shopName+'.';
  renderAdminDash();
});

async function renderAdminWithdrawals(){
  const { withdrawals: all } = await listAllWithdrawalsSvc();
  document.getElementById('admWithdrawalsTable').innerHTML = all.length ? `<div class="table-wrap"><table><thead><tr><th>Seller</th><th>Amount</th><th>Account</th><th>Note</th><th>Status</th><th>Requested</th><th></th></tr></thead><tbody>
    ${all.map(w=>`<tr><td>${escapeHtml(w.sellerName||w.sellerId||'—')}</td><td class="mono">$${w.amount.toLocaleString()}</td><td>${escapeHtml(w.account||'—')}</td><td style="max-width:220px;white-space:pre-wrap;word-break:break-word;">${w.sellerNote?escapeHtml(w.sellerNote):'<span class="hint" style="margin:0;">—</span>'}</td><td><span class="badge ${w.status==='completed'?'completed':(w.status==='rejected'?'cancelled':'pending')}">${w.status}</span></td><td style="font-size:12px;color:var(--ink-soft);">${w.createdAt?fmtDateTime(w.createdAt):''}</td>
      <td style="white-space:nowrap;text-align:right;">${w.status==='pending'?`<button class="btn btn-sm btn-moss" data-paywithdraw="${w.id}">Accept &amp; Pay</button> <button class="btn btn-sm btn-danger" data-rejectwithdraw="${w.id}">Reject</button>`:'—'}</td></tr>`).join('')}
  </tbody></table></div>` : emptyHtml('No withdrawal requests yet.');
  document.getElementById('admWithdrawalsTable').querySelectorAll('[data-paywithdraw]').forEach(b=> b.addEventListener('click', async ()=>{
    // The funds were already held out of the seller's wallet the moment they
    // requested the withdrawal (see functions/index.js requestWithdrawal) — this
    // button just marks it paid out, it does not move money again.
    b.disabled = true;
    try{ await approveWithdrawalSvc(b.dataset.paywithdraw, true); renderAdminWithdrawals(); showActionToast('Withdrawal marked as paid.', 'success'); }
    catch(e){ showActionToast(e.message || 'Could not mark this withdrawal paid.', 'error'); b.disabled = false; }
  }));
  document.getElementById('admWithdrawalsTable').querySelectorAll('[data-rejectwithdraw]').forEach(b=> b.addEventListener('click', async ()=>{
    // Rejecting refunds the held amount back to the seller's wallet automatically
    // (same Cloud Function, same transaction) — no manual balance math here.
    b.disabled = true;
    try{ await approveWithdrawalSvc(b.dataset.rejectwithdraw, false); renderAdminWithdrawals(); showActionToast('Withdrawal rejected — held funds returned to seller.', 'success'); }
    catch(e){ showActionToast(e.message || 'Could not reject this withdrawal.', 'error'); b.disabled = false; }
  }));
}
function genReferralCode(){
  return 'REF-' + Math.random().toString(36).slice(2,6).toUpperCase() + Math.floor(Math.random()*90+10);
}
function renderAdminReferrals(){
  const codes = getAll('refcode:').sort((a,b)=> (b.fixed?1:0)-(a.fixed?1:0) || b.createdAt-a.createdAt);
  document.getElementById('admReferralsTable').innerHTML = codes.length ? `<div class="table-wrap"><table><thead><tr><th>Code</th><th>Type</th><th>Status</th><th>Times used</th><th>Created</th><th></th></tr></thead><tbody>
    ${codes.map(c=>{
      const uses = c.fixed ? (c.usedByList||[]).length : (c.usedBy?1:0);
      const statusBadge = c.fixed ? `<span class="badge verified">reusable</span>` : `<span class="badge ${c.usedBy?'completed':'verified'}">${c.usedBy?'used':'available'}</span>`;
      // Admin can delete ANY referral code — the 3 default partner codes
      // included. Deleting one only stops it being accepted for new seller
      // signups going forward; any store that already registered with it
      // keeps that fact on its own record (seller.referral) and its
      // verification/approval is completely unaffected either way.
      return `<tr><td class="mono">${escapeHtml(c.code)}</td><td>${c.fixed?'Default partner code':'One-time code'}</td><td>${statusBadge}</td><td>${uses}</td><td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(c.createdAt)}</td>
      <td style="text-align:right;"><button class="btn btn-sm btn-danger" data-delrefcode="${c.code}" data-delrefcode-fixed="${c.fixed?'1':'0'}">Delete</button></td></tr>`;
    }).join('')}
  </tbody></table></div>` : emptyHtml('No referral codes yet — generate one above.');
  document.getElementById('admReferralsTable').querySelectorAll('[data-delrefcode]').forEach(b=> b.addEventListener('click', ()=>{
    if(!requireAdminUi('delete referral code')) return;
    const code = b.dataset.delrefcode;
    const isFixed = b.dataset.delrefcodeFixed === '1';
    if(isFixed){
      // Record the deletion so seedFixedReferralCodes() doesn't bring it back
      // on the next page load — an explicit admin delete has to stick.
      const deleted = getDeletedFixedRefcodes();
      if(!deleted.includes(code)) deleted.push(code);
      S.set('__deleted_fixed_refcodes', deleted);
    }
    S.del('refcode:'+code); renderAdminReferrals();
    showActionToast('Referral code '+code+' deleted successfully.', 'success');
  }));
  renderAdminReferralUsage();
}
function renderAdminReferralUsage(){
  const el = document.getElementById('admReferralUsageTable');
  if(!el) return;
  // Build one row per seller-signup that used a referral code (covers both
  // the reusable fixed codes and one-time admin-generated codes).
  const rows = [];
  getAll('refcode:').forEach(c=>{
    if(c.fixed){
      (c.usedByList||[]).forEach(u=> rows.push({code:c.code, sellerName:u.sellerName, sellerEmail:u.shopEmail, at:u.at, sellerId:u.sellerId}));
    } else if(c.usedBy){
      rows.push({code:c.code, sellerName:c.usedByName, sellerEmail:null, at:c.createdAt, sellerId:c.usedBy});
    }
  });
  rows.sort((a,b)=> b.at-a.at);
  el.innerHTML = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Code used</th><th>Seller / shop</th><th>Seller status</th><th>Signed up</th></tr></thead><tbody>
    ${rows.map(r=>{
      const seller = S.get(r.sellerId);
      const statusBadge = seller ? `<span class="badge ${seller.status==='verified'?'verified':seller.status==='rejected'?'rejected':'pending'}">${escapeHtml(seller.status||'pending')}</span>` : '—';
      return `<tr><td class="mono">${escapeHtml(r.code)}</td><td>${escapeHtml(r.sellerName||'—')}</td><td>${statusBadge}</td><td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(r.at)}</td></tr>`;
    }).join('')}
  </tbody></table></div>` : emptyHtml('No sellers have used a referral code yet.');
}
const refGenerateBtnEl = document.getElementById('refGenerateBtn');
if(refGenerateBtnEl) refGenerateBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('generate referral code')) return;
  let code = document.getElementById('refCustomCode').value.trim().toUpperCase();
  if(!code) code = genReferralCode();
  if(S.get('refcode:'+code)){ showActionToast('That code already exists.', 'error'); return; }
  S.set('refcode:'+code, {code, usedBy:null, usedByName:null, createdAt:Date.now()});
  document.getElementById('refCustomCode').value='';
  renderAdminReferrals();
  showActionToast('Referral code '+code+' generated successfully!', 'success');
});
function genCouponCode(){
  return 'SAVE' + Math.floor(Math.random()*90+10) + '-' + Math.random().toString(36).slice(2,6).toUpperCase();
}
function renderAdminCoupons(){
  const coupons = getAll('coupon:').sort((a,b)=>b.createdAt-a.createdAt);
  document.getElementById('admCouponsTable').innerHTML = coupons.length ? `<div class="table-wrap"><table><thead><tr><th>Code</th><th>Discount</th><th>Status</th><th>Used by</th><th>Created</th><th></th></tr></thead><tbody>
    ${coupons.map(c=>`<tr><td class="mono">${escapeHtml(c.code)}</td><td class="mono">${c.discountPct}%</td><td><span class="badge ${c.usedBy?'completed':'verified'}">${c.usedBy?'used':'available'}</span></td><td>${c.usedByName? escapeHtml(c.usedByName) : '—'}</td><td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(c.createdAt)}</td>
      <td style="text-align:right;"><button class="btn btn-sm btn-danger" data-delcoupon="${c.code}">Delete</button></td></tr>`).join('')}
  </tbody></table></div>` : emptyHtml('No coupons yet — generate one above.');
  document.getElementById('admCouponsTable').querySelectorAll('[data-delcoupon]').forEach(b=> b.addEventListener('click', ()=>{
    if(!requireAdminUi('delete coupon')) return;
    const code = b.dataset.delcoupon;
    S.del('coupon:'+code); renderAdminCoupons();
    showActionToast('Coupon '+code+' deleted successfully.', 'success');
  }));
}
const couponGenerateBtnEl = document.getElementById('couponGenerateBtn');
if(couponGenerateBtnEl) couponGenerateBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('generate coupon code')) return;
  let code = document.getElementById('couponCustomCode').value.trim().toUpperCase();
  if(!code) code = genCouponCode();
  if(S.get('coupon:'+code)){ showActionToast('That code already exists.', 'error'); return; }
  // Discount % is now a free-form admin-entered number (used to be a fixed 5–10% dropdown).
  const discountPct = Number(document.getElementById('couponDiscountPct').value);
  if(!discountPct || discountPct < 1 || discountPct > 100){ showActionToast('Enter a discount percentage between 1 and 100.', 'error'); return; }
  S.set('coupon:'+code, {code, discountPct, usedBy:null, usedByName:null, createdAt:Date.now()});
  document.getElementById('couponCustomCode').value='';
  renderAdminCoupons();
  showActionToast('Coupon '+code+' ('+discountPct+'% off) generated successfully!', 'success');
});
// creditSellerWallet() and adminRechargeSellerWallet() removed — both did an
// unguarded client-side read-modify-write on wallet balances (exactly the
// double-credit / corruption risk flagged in the audit). Replaced by:
//   - automatic crediting inside functions/index.js updateOrderStatus (on
//     transition to 'completed', inside the same transaction)
//   - adminAdjustWalletSvc() from src/services/wallet.js (admin top-ups),
//     wired to the #admRechargeBtn handler above
function lastSeenCellHtml(lastSeen){
  const online = isOnlineRecently(lastSeen);
  if(online) return `<span class="last-seen-cell online-text"><span class="seen-dot online"></span>Online now</span>`;
  if(!lastSeen) return `<span class="last-seen-cell"><span class="seen-dot"></span>Never visited</span>`;
  return `<span class="last-seen-cell"><span class="seen-dot"></span>${timeAgo(lastSeen)}</span>`;
}
// Exact-time version — used where admin opens a specific seller's own detail
// page, which should show precisely when they were last seen rather than a
// rounded "3h ago" (the table list elsewhere keeps the relative version).
function lastSeenExactHtml(lastSeen){
  const online = isOnlineRecently(lastSeen);
  if(online) return `<span class="last-seen-cell online-text"><span class="seen-dot online"></span>Online now</span>`;
  if(!lastSeen) return `<span class="last-seen-cell"><span class="seen-dot"></span>Never visited</span>`;
  return `<span class="last-seen-cell"><span class="seen-dot"></span>Last seen ${fmtDateTime(lastSeen)}</span>`;
}
function adminSellersTableHtml(sellers){
  return `<div class="table-wrap"><table><thead><tr><th>Shop</th><th>Owner</th><th>Email</th><th>Credit</th><th>Rating</th><th>Profit share</th><th>Wallet</th><th>Status</th><th>Last seen</th><th></th></tr></thead><tbody>
    ${sellers.map(s=>`<tr>
      <td>${s.logo?`<img src="${escapeHtml(s.logo)}" style="width:24px;height:24px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:6px;">`:''}${escapeHtml(s.shopName)}</td>
      <td>${escapeHtml(s.name)}</td>
      <td>${escapeHtml(s.email)}</td>
      <td><span class="mono">${s.creditScore}/1000</span><div class="kpi-bar-track mini"><div class="kpi-bar-fill" style="width:${Math.max(0,Math.min(100,(s.creditScore/1000)*100))}%;"></div></div></td>
      <td>${starsHtml(s.rating)}</td>
      <td class="mono">${fmtRatioPct(sellerProfitRatioPct(s))}%</td>
      <td class="mono">$${(s.walletAvailable||0).toLocaleString()}</td>
      <td><span class="badge ${s.status}">${s.status}</span></td>
      <td>${lastSeenCellHtml(s.lastSeen)}</td>
      <td style="white-space:nowrap;text-align:right;">
        <button class="btn btn-sm btn-outline" data-viewseller="${s.id}">Manage</button>
      </td>
    </tr>`).join('')}
  </tbody></table></div>`;
}
function bindAdminSellerActions(container){
  container.querySelectorAll('[data-viewseller]').forEach(b=> b.addEventListener('click', ()=> openSellerDetail(b.dataset.viewseller)));
}
function adminCustomersTableHtml(customers, orders){
  return `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Country/City</th><th>Last seen</th><th>Orders</th><th>Total spent</th><th>Joined</th></tr></thead><tbody>
    ${customers.map(c=>{
      const custOrders = orders.filter(o=>o.customerId===c.id);
      const spent = custOrders.reduce((sum,o)=> sum + (o.status!=='cancelled' ? o.total : 0), 0);
      return `<tr>
        <td>${escapeHtml(c.name)}</td>
        <td>${escapeHtml(c.email)}</td>
        <td>${escapeHtml(c.phone||'—')}</td>
        <td>${escapeHtml(c.country||'—')}, ${escapeHtml(c.city||'—')}</td>
        <td>${lastSeenCellHtml(c.lastSeen)}${isOnlineRecently(c.lastSeen) && c.geoCountry ? ` <span title="${escapeHtml(c.geoCountryName||c.geoCountry)}">${flagEmoji(c.geoCountry)}</span>` : ''}</td>
        <td class="mono">${custOrders.length}</td>
        <td class="mono">$${spent.toLocaleString()}</td>
        <td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(c.createdAt)}</td>
      </tr>`;
    }).join('')}
  </tbody></table></div>`;
}
function renderAdminCustomersTable(filterText){
  const customers = getAll('customer').sort((a,b)=> b.createdAt - a.createdAt);
  const orders = getAll('order');
  const q = (filterText||'').trim().toLowerCase();
  const list = q ? customers.filter(c=> (c.name||'').toLowerCase().includes(q) || (c.email||'').toLowerCase().includes(q)) : customers;
  setHtmlIfChanged(document.getElementById('admCustomersTable'), list.length ? adminCustomersTableHtml(list, orders) : emptyHtml(q ? 'No customers match that search.' : 'No customer accounts yet.'));
}
const admCustomerSearchEl = document.getElementById('admCustomerSearch');
if(admCustomerSearchEl) admCustomerSearchEl.addEventListener('input', ()=> renderAdminCustomersTable(document.getElementById('admCustomerSearch').value));

function renderAdminOrdersTableOnly(){
  // The "filter orders by price" controls that used to live above this table
  // were removed from the admin Orders page — this just lists every order,
  // newest first.
  const list = getAll('order').sort((a,b)=>b.createdAt-a.createdAt);
  document.getElementById('admOrdersTable').innerHTML = list.length ? adminOrdersTableHtml(list) : emptyHtml('No orders yet.');
  bindAdminOrderActions(document.getElementById('admOrdersTable'));
}
function openSellerDetail(sellerId){
  const s = S.get(sellerId); if(!s) return;
  const idImg = (doc)=> doc && doc.data ? `<img class="id-thumb" src="${escapeHtml(doc.data)}">` : (doc? `<div class="hint">File: ${escapeHtml(doc.name||'—')} ${doc.tooLarge?'(too large to preview)':''}</div>`:'<div class="hint">Not uploaded</div>');
  document.getElementById('idModalBody').innerHTML = `
    <div style="margin-bottom:12px;">${lastSeenExactHtml(s.lastSeen)}</div>
    <div class="field-row">
      <div class="field"><label>Owner name</label><input value="${escapeHtml(s.name)}" disabled></div>
      <div class="field"><label>Shop name</label><input id="sdShopName" value="${escapeHtml(s.shopName)}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Store logo</label>
        ${s.logo?`<img src="${escapeHtml(s.logo)}" class="id-thumb" style="max-width:80px;">`:'<div class="hint">No logo uploaded</div>'}
        <input type="file" id="sdLogoFile" accept="image/*" style="margin-top:6px;">
      </div>
      <div class="field"><label>&nbsp;</label><button class="btn btn-outline btn-block" id="sdSaveShopBtn">Save shop name &amp; logo</button></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Login username (email)</label><input value="${escapeHtml(s.email)}" disabled></div>
      <div class="field"><label>Login password</label><input value="${escapeHtml(s.password||'')}" disabled title="Visible to admin only so Seller Support can help a seller who forgot it — never shown anywhere else."></div>
    </div>
    <div class="field"><label>Referral code used</label><input value="${escapeHtml(s.referral||'—')}" disabled></div>
    ${s.registrationFee?`<div class="field"><label>Registration fee</label><input value="$${s.registrationFee.toLocaleString()} (no referral code used)" disabled></div>`:''}
    <div class="field-row">
      <div class="field"><label>ID type</label><input value="${escapeHtml(s.idType)}" disabled></div>
      <div class="field"><label>ID number</label><input value="${escapeHtml(s.idNumber)}" disabled></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Front side</label>${idImg(s.idFront)}</div>
      <div class="field"><label>Back side</label>${idImg(s.idBack)}</div>
    </div>
    <div class="field"><label>Status</label><div><span class="badge ${s.status}">${s.status}</span></div></div>
    <div class="field-row">
      <div class="field"><label>Credit score</label>
        <div class="mono" style="font-weight:700;margin-bottom:4px;">${s.creditScore}/1000</div>
        <div class="kpi-bar-track"><div class="kpi-bar-fill" style="width:${Math.max(0,Math.min(100,(s.creditScore/1000)*100))}%;"></div></div>
      </div>
      <div class="field"><label>Rating</label><div>${starsHtml(s.rating)} <span class="mono" style="font-size:12px;color:var(--ink-soft);">${Number(s.rating).toFixed(1)}</span></div></div>
    </div>
    <p class="hint" style="margin-bottom:14px;">Credit score and rating are read-only here — adjust them from the admin Payouts page.</p>
    <div style="border-top:1px solid var(--line);margin:14px 0;padding-top:14px;">
      <h4 style="margin-bottom:10px;">Profit share</h4>
      <p class="hint" style="margin-bottom:10px;">The percentage of every order this seller keeps, paid into their wallet once admin marks the order completed. Set when the store is verified — editable any time after. Changing it only affects orders assigned from now on; orders already assigned or completed keep the rate they were assigned at.</p>
      <div class="field-row" style="align-items:flex-end;">
        <div class="field"><label>Profit share (%)</label><input type="number" min="0" max="100" step="0.5" id="sdProfitRatio" value="${sellerProfitRatioPct(s)}"></div>
        <div class="field" style="flex:0 0 auto;"><button class="btn btn-sm btn-outline" id="sdSaveProfitRatioBtn">Save</button></div>
      </div>
      <div class="msg-box" id="sdProfitRatioMsg"></div>
    </div>
    <div style="border-top:1px solid var(--line);margin:14px 0;padding-top:14px;">
      <h4 style="margin-bottom:10px;">Store visitors</h4>
      <p class="hint" style="margin-bottom:10px;">Admin-set figure shown on the seller's own dashboard — not automatic page-view tracking.</p>
      <div class="field-row" style="align-items:flex-end;">
        <div class="field"><label>Visitor count</label><input type="number" min="0" step="1" id="sdVisitorCount" value="${s.visitorCount||0}"></div>
        <div class="field" style="flex:0 0 auto;"><button class="btn btn-sm btn-outline" id="sdSaveVisitorsBtn">Save</button></div>
      </div>
      <div class="msg-box" id="sdVisitorsMsg"></div>
    </div>
    <div style="border-top:1px solid var(--line);margin:14px 0;padding-top:14px;">
      <h4 style="margin-bottom:10px;">Store wallet</h4>
      <div class="field-row">
        <div class="field"><label>Available balance</label><input value="$${(s.walletAvailable||0).toLocaleString()}" disabled></div>
        <div class="field"><label>Pending (held on picked orders)</label><input value="$${walletPending(s.id).toLocaleString()}" disabled></div>
      </div>
      <p class="hint" style="margin-bottom:10px;">Read-only here — recharge or deduct this seller's wallet from the admin Payouts page.</p>
      ${(s.walletHistory&&s.walletHistory.length) ? `<div class="hint" style="margin:8px 0 4px;">Recent wallet activity</div><table><thead><tr><th>Source</th><th>Amount</th><th>Date</th></tr></thead><tbody>
        ${s.walletHistory.slice().reverse().slice(0,6).map(h=>`<tr><td>${walletHistoryLabelHtml(h)}</td><td class="mono">${h.amount<0?'-':'+'}$${Math.abs(h.amount).toLocaleString()}</td><td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(h.at)}</td></tr>`).join('')}
      </tbody></table>` : ''}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
      ${s.status!=='verified'?`<button class="btn btn-sm btn-moss" data-verifyseller="${s.id}">Verify — this submission looks correct</button>`:''}
      ${s.status!=='rejected'?`<button class="btn btn-sm btn-danger" data-rejectseller="${s.id}">Reject submission</button>`:''}
      ${s.status==='frozen'?`<button class="btn btn-sm btn-moss" data-unfreezeseller="${s.id}">Unfreeze store</button>`:`<button class="btn btn-sm btn-info" data-freezeseller="${s.id}">Freeze store</button>`}
    </div>
  `;
  document.getElementById('idModal').classList.add('show');
  document.getElementById('sdSaveVisitorsBtn').addEventListener('click', ()=>{
    const val = parseInt(document.getElementById('sdVisitorCount').value, 10);
    const msgEl = document.getElementById('sdVisitorsMsg');
    if(isNaN(val) || val<0){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Enter a valid, non-negative number.'; return; }
    const cur = S.get(sellerId); if(!cur) return;
    cur.visitorCount = val;
    S.set(sellerId, cur); // admin-only write in the UI — there's no separate server-side rule enforcing that in this local demo
    msgEl.className='msg-box show msg-success'; msgEl.textContent='Visitor count updated.';
  });
  document.getElementById('sdSaveProfitRatioBtn').addEventListener('click', async ()=>{
    const msgEl = document.getElementById('sdProfitRatioMsg');
    const val = document.getElementById('sdProfitRatio').value;
    try{
      const { profitRatioPct } = await adminSetSellerProfitRatioSvc(sellerId, val);
      msgEl.className='msg-box show msg-success'; msgEl.textContent=`Profit share updated to ${fmtRatioPct(profitRatioPct)}%.`;
      renderAdminDash();
    } catch(e){
      msgEl.className='msg-box show msg-error'; msgEl.textContent = e.message || 'Could not update profit share.';
    }
  });
  // Wallet recharge/deduct and credit-score/rating editing were moved to the
  // admin Payouts page (see the new "Adjust a seller's credit score & rating"
  // and "Recharge or deduct a seller's wallet" sections there) — this profile
  // panel only ever shows those numbers read-only now.
  const saveShopBtn = document.getElementById('sdSaveShopBtn');
  saveShopBtn.addEventListener('click', async ()=>{
    if(!requireAdminUi('save seller shop details')) return;
    const cur = S.get(sellerId);
    const newName = document.getElementById('sdShopName').value.trim();
    if(newName) cur.shopName = newName;
    const fileInput = document.getElementById('sdLogoFile');
    let tooLarge = false;
    if(fileInput.files.length){
      const res = await readFileAsDataURL(fileInput.files[0]);
      if(res && res.data) cur.logo = res.data;
      else if(res && res.tooLarge) { tooLarge = true; showActionToast('Logo file too large — please use an image under 2MB.', 'error'); }
    }
    S.set(sellerId, cur);
    renderAdminDash();
    openSellerDetail(sellerId);
    if(!tooLarge) showActionToast('Shop details updated successfully.', 'success');
  });
  document.getElementById('idModalBody').querySelectorAll('[data-verifyseller]').forEach(b=> b.addEventListener('click', async ()=>{
    // Goes through callSetSellerVerification (src/localdb.js) rather than a bare
    // S.set, so the seller's status flip and their login-role upgrade always happen together.
    const seller = S.get(b.dataset.verifyseller);
    try{ await callSetSellerVerification(b.dataset.verifyseller, true); }
    catch(e){ showActionToast(e.message || 'Could not verify seller.', 'error'); return; }
    document.getElementById('idModal').classList.remove('show'); renderAdminDash();
    showActionToast((seller?seller.shopName:'Seller')+' verified successfully!', 'success');
  }));
  document.getElementById('idModalBody').querySelectorAll('[data-rejectseller]').forEach(b=> b.addEventListener('click', async ()=>{
    const seller = S.get(b.dataset.rejectseller);
    try{ await callSetSellerVerification(b.dataset.rejectseller, false); }
    catch(e){ showActionToast(e.message || 'Could not reject seller.', 'error'); return; }
    document.getElementById('idModal').classList.remove('show'); renderAdminDash();
    showActionToast((seller?seller.shopName:'Seller')+'\'s submission was rejected.', 'success');
  }));
  document.getElementById('idModalBody').querySelectorAll('[data-freezeseller]').forEach(b=> b.addEventListener('click', ()=>{
    if(!requireAdminUi('freeze seller')) return;
    // NOTE: this flips the display status but does not revoke Firebase Auth
    // access — a real "suspend account" action needs its own Cloud Function
    // calling admin.auth().updateUser(uid, {disabled:true}). Flagged for
    // Phase 2/3 rather than silently implied to be a full account freeze.
    const cur = S.get(b.dataset.freezeseller); cur.prevStatus = cur.status; cur.status='frozen'; S.set(cur.id, cur); document.getElementById('idModal').classList.remove('show'); renderAdminDash();
    showActionToast(cur.shopName+"'s store has been frozen.", 'success');
  }));
  document.getElementById('idModalBody').querySelectorAll('[data-unfreezeseller]').forEach(b=> b.addEventListener('click', ()=>{
    if(!requireAdminUi('unfreeze seller')) return;
    const cur = S.get(b.dataset.unfreezeseller); cur.status = cur.prevStatus || 'verified'; S.set(cur.id, cur); document.getElementById('idModal').classList.remove('show'); renderAdminDash();
    showActionToast(cur.shopName+"'s store has been unfrozen.", 'success');
  }));
}
const closeIdModalEl = document.getElementById('closeIdModal');
if(closeIdModalEl) closeIdModalEl.addEventListener('click', ()=> document.getElementById('idModal').classList.remove('show'));

function adminOrdersTableHtml(orders){
  return `<table><thead><tr><th>Order</th><th>Origin</th><th>Buyer</th><th>Country/City</th><th>Total</th><th>Status</th><th>Assigned to</th><th>Placed</th><th></th></tr></thead><tbody>
    ${orders.map(o=>`<tr>
      <td class="mono" style="cursor:pointer;color:var(--purple-dark);" data-vieworder="${o.id}">${o.id}</td>
      <td>${orderOriginBadgeHtml(o)}</td>
      <td>${escapeHtml(o.customerName)}</td>
      <td>${escapeHtml(o.country||'—')}, ${escapeHtml(o.city||'—')}</td>
      <td class="mono">$${o.total.toLocaleString()}</td>
      <td><span class="badge ${o.status}">${o.status}</span></td>
      <td>${o.assignedSellerName? escapeHtml(o.assignedSellerName) : '—'}</td>
      <td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(o.createdAt)}</td>
      <td style="white-space:nowrap;text-align:right;">
        ${!o.assignedSellerId && o.status!=='cancelled' ? `<button class="btn btn-sm btn-oak" data-sendorder="${o.id}">Send to seller</button>` : ''}
        ${o.status!=='completed' && o.status!=='cancelled' ? `<button class="btn btn-sm btn-danger" data-cancelorder="${o.id}">Cancel</button>` : ''}
      </td>
    </tr>`).join('')}
  </tbody></table>`;
}
function bindAdminOrderActions(container){
  container.querySelectorAll('[data-vieworder]').forEach(el=> el.addEventListener('click', ()=> openOrderDetail(el.dataset.vieworder,'admin')));
  container.querySelectorAll('[data-sendorder]').forEach(b=> b.addEventListener('click', ()=> openAssignModal(b.dataset.sendorder)));
  container.querySelectorAll('[data-cancelorder]').forEach(b=> b.addEventListener('click', ()=>{ updateOrderStatus(b.dataset.cancelorder, 'cancelled', 'Cancelled by admin'); renderAdminDash(); }));
}
function openAssignModal(orderId){
  const o = S.get(orderId);
  document.getElementById('assignOrderId').value = orderId;
  document.getElementById('assignOrderSub').textContent = `Order ${orderId} — ${o.items.map(i=>i.name+' ×'+i.qty).join(', ')}`;
  const verified = getAll('seller').filter(s=>s.status==='verified');
  const productIds = new Set(o.items.map(i=>i.productId));
  const offers = getAll('offer:').filter(of=>productIds.has(of.productId));
  const offeringSellerIds = new Set(offers.map(of=>of.sellerId));
  let candidates = verified.filter(s=>offeringSellerIds.has(s.id));
  let note = candidates.length ? 'Showing sellers who can provide these items.' : 'No seller has opted into these items yet — showing all verified sellers.';
  if(!candidates.length) candidates = verified;
  document.getElementById('assignOrderSub').textContent += '  ·  '+note;
  document.getElementById('assignSellerSelect').innerHTML = candidates.length ?
    `<option value="">— select —</option>` + candidates.map(s=>`<option value="${s.id}">${escapeHtml(s.shopName)} (${escapeHtml(s.name)})</option>`).join('') :
    `<option value="">No verified sellers available</option>`;
  // Every verified seller's email is searchable here, not just candidates for these items —
  // admin may want to assign to a specific seller by email regardless of current offers.
  document.getElementById('assignSellerEmailList').innerHTML = verified.map(s=>`<option value="${escapeHtml(s.email)}">${escapeHtml(s.shopName)}</option>`).join('');
  document.getElementById('assignSellerEmail').value = '';
  document.getElementById('assignMsg').className='msg-box';
  document.getElementById('assignModal').classList.add('show');
}
const closeAssignModalEl = document.getElementById('closeAssignModal');
if(closeAssignModalEl) closeAssignModalEl.addEventListener('click', ()=> document.getElementById('assignModal').classList.remove('show'));
// Typing/picking an email auto-selects the matching seller in the dropdown too, so whichever
// field the admin used, the assign button below reads from one consistent source of truth.
const assignSellerEmailEl = document.getElementById('assignSellerEmail');
if(assignSellerEmailEl) assignSellerEmailEl.addEventListener('input', ()=>{
  const email = document.getElementById('assignSellerEmail').value.trim().toLowerCase();
  if(!email) return;
  const seller = getAll('seller').find(s=>s.status==='verified' && (s.email||'').toLowerCase()===email);
  if(seller && document.getElementById('assignSellerSelect').querySelector(`option[value="${seller.id}"]`)){
    document.getElementById('assignSellerSelect').value = seller.id;
  }
});
// Core assignment logic, shared by the order-detail modal and the Orders-panel quick-assign
// widget below. Now a thin wrapper: the actual validation (seller must be active,
// order must be unassigned) happens inside the assignOrderToSeller Cloud Function's
// transaction, not here — this function used to write the order directly, which is
// exactly the kind of unvalidated client write the security rules now block.
async function assignOrderToSeller(orderId, seller){
  if(!seller) return {ok:false, msg:'Seller not found.'};
  try{
    await assignOrderToSellerSvc(orderId, seller.id);
    return {ok:true};
  }catch(e){
    return {ok:false, msg: e.message || 'Could not assign this order.'};
  }
}
const confirmAssignBtnEl = document.getElementById('confirmAssignBtn');
if(confirmAssignBtnEl) confirmAssignBtnEl.addEventListener('click', async ()=>{
  const orderId = document.getElementById('assignOrderId').value;
  const email = document.getElementById('assignSellerEmail').value.trim().toLowerCase();
  let seller = null;
  if(email){
    seller = getAll('seller').find(s=>(s.email||'').toLowerCase()===email);
    if(!seller){ showMsg('assignMsg','No seller account found with that email.','error'); return; }
  } else {
    const sellerId = document.getElementById('assignSellerSelect').value;
    if(!sellerId){ showMsg('assignMsg','Type a seller email, or pick one from the dropdown.','error'); return; }
    seller = S.get(sellerId);
  }
  const res = await assignOrderToSeller(orderId, seller);
  if(!res.ok){ showMsg('assignMsg', res.msg, 'error'); return; }
  document.getElementById('assignModal').classList.remove('show');
  renderAdminDash();
});

/* ---- quick-assign widget on the Orders panel (order + seller email, one click — same
   pattern as the "recharge a seller's wallet by email" widget on the Payouts panel) ---- */
function fillQuickAssignSelectors(){
  const orderSel = document.getElementById('admQuickAssignOrderSelect');
  const sellerSel = document.getElementById('admQuickAssignSellerSelect');
  if(!orderSel || !sellerSel) return;
  const prevOrder = orderSel.value, prevSeller = sellerSel.value;
  const unassigned = getAll('order').filter(o=> !o.assignedSellerId && o.status!=='cancelled').sort((a,b)=>b.createdAt-a.createdAt);
  orderSel.innerHTML = '<option value="">Select an unassigned order…</option>' +
    unassigned.map(o=>`<option value="${o.id}">🛒 ${o.id} — $${o.total.toLocaleString()} — ${escapeHtml(o.customerName||'—')}</option>`).join('');
  if(prevOrder && orderSel.querySelector(`option[value="${prevOrder}"]`)) orderSel.value = prevOrder;
  const verified = getAll('seller').filter(s=>s.status==='verified');
  sellerSel.innerHTML = '<option value="">Select seller by email…</option>' +
    verified.map(s=>`<option value="${s.id}">${escapeHtml(s.email)} — ${escapeHtml(s.shopName)}</option>`).join('');
  if(prevSeller && sellerSel.querySelector(`option[value="${prevSeller}"]`)) sellerSel.value = prevSeller;
}
const admQuickAssignBtnEl = document.getElementById('admQuickAssignBtn');
if(admQuickAssignBtnEl) admQuickAssignBtnEl.addEventListener('click', async ()=>{
  const orderId = document.getElementById('admQuickAssignOrderSelect').value;
  const sellerId = document.getElementById('admQuickAssignSellerSelect').value;
  const msgEl = document.getElementById('admQuickAssignMsg');
  if(!orderId){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Select an order first.'; return; }
  if(!sellerId){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Select a seller by email first.'; return; }
  const seller = S.get(sellerId);
  const res = await assignOrderToSeller(orderId, seller);
  if(!res.ok){ msgEl.className='msg-box show msg-error'; msgEl.textContent=res.msg; return; }
  msgEl.className='msg-box show msg-success'; msgEl.textContent = 'Order '+orderId+' sent to '+seller.shopName+' ('+seller.email+').';
  renderAdminDash();
});

/* ---- create a brand-new order (admin picks products directly) and send it straight
   to a seller by email — for orders taken outside the site (phone/WhatsApp/in person) ---- */
function renderAdminCreateOrderProducts(filter){
  const wrap = document.getElementById('admCreateOrderProductsTable');
  if(!wrap) return;
  // Remember which cards were checked and their quantities before re-rendering
  // (e.g. after a search), so filtering the list doesn't lose selections made
  // before the filter was typed.
  const prevChecked = {};
  wrap.querySelectorAll('.acoProdCheck:checked').forEach(cb=>{
    const qtyInput = wrap.querySelector(`.acoQty[data-pid="${cb.value}"]`);
    prevChecked[cb.value] = qtyInput ? (parseInt(qtyInput.value,10)||1) : 1;
  });
  const q = (filter||'').toLowerCase().trim();
  let products = getAll('product_');
  if(q) products = products.filter(p=> p.name.toLowerCase().includes(q));
  products = products.filter(p=> priceInRange(p.price, admCreateOrderSelectedPriceRange));
  products.sort((a,b)=> a.name.localeCompare(b.name));
  // Same .card/.thumb/.body markup the storefront's own productCard() uses,
  // so this picker looks like the products a buyer sees — plus a selection
  // checkbox and a qty field layered on top.
  wrap.innerHTML = products.length ? products.map(p=>{
    const checked = prevChecked.hasOwnProperty(p.id);
    const qty = checked ? prevChecked[p.id] : 1;
    const stockLow = p.stock <= 5;
    return `<div class="card aco-card${checked?' aco-selected':''}" data-acocard="${p.id}">
      <label class="aco-check-wrap" onclick="event.stopPropagation();"><input type="checkbox" class="acoProdCheck" value="${p.id}" ${checked?'checked':''}></label>
      <div class="thumb">${productThumbHtml(p)}</div>
      <div class="body">
        <h4 title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h4>
        <div class="price"><b>$${Number(p.price).toLocaleString()}</b><span class="stock-tag ${stockLow?'low':''}">${p.stock>0? p.stock+' in stock':'Out of stock'}</span></div>
        <div class="field"><label>Qty</label><input type="number" class="acoQty" data-pid="${p.id}" min="1" value="${qty}" onclick="event.stopPropagation();"></div>
      </div>
    </div>`;
  }).join('') : `<div style="grid-column:1/-1;">${emptyHtml('No products match your search.')}</div>`;
  // Clicking anywhere on a card toggles its checkbox (the checkbox and qty
  // field themselves stop the click from double-toggling — see onclick above).
  wrap.querySelectorAll('[data-acocard]').forEach(card=>{
    const cb = card.querySelector('.acoProdCheck');
    card.addEventListener('click', ()=>{
      cb.checked = !cb.checked;
      card.classList.toggle('aco-selected', cb.checked);
    });
    cb.addEventListener('change', ()=> card.classList.toggle('aco-selected', cb.checked));
  });
}
let admCreateOrderSelectedPriceRange = '';
renderPriceChips('admCreateOrderPriceChips', admCreateOrderSelectedPriceRange, (range)=>{
  admCreateOrderSelectedPriceRange = range;
  renderAdminCreateOrderProducts(document.getElementById('admCreateOrderSearch').value);
});
const admCreateOrderSearchEl = document.getElementById('admCreateOrderSearch');
if(admCreateOrderSearchEl) admCreateOrderSearchEl.addEventListener('input', (e)=> renderAdminCreateOrderProducts(e.target.value));
// Step ① of the two-step admin order flow: this just CREATES the order,
// unassigned — exactly the same shape a real customer checkout produces
// (see placeOrderSvc in src/localdb.js: status:'unassigned', no seller yet).
// Step ② — sending it to a specific seller — happens afterward through the
// existing "Quick-assign an existing order" widget above (or the "Send to
// seller" button in the Unassigned orders list), both of which already go
// through assignOrderToSellerSvc and already notify the seller — so an
// admin-created order and a real customer order are now indistinguishable
// once created, and both get assigned the exact same way.
const admCreateOrderBtnEl = document.getElementById('admCreateOrderBtn');
if(admCreateOrderBtnEl) admCreateOrderBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('create order')) return;
  const msgEl = document.getElementById('admCreateOrderMsg');
  const tbody = document.getElementById('admCreateOrderProductsTable');
  const checked = [...tbody.querySelectorAll('.acoProdCheck:checked')];
  if(!checked.length){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Select at least one product.'; return; }
  const items = []; let total = 0;
  const lines = [];
  for(const cb of checked){
    const p = S.get(cb.value); if(!p) continue;
    const qtyInput = tbody.querySelector(`.acoQty[data-pid="${cb.value}"]`);
    const qty = Math.max(1, parseInt(qtyInput ? qtyInput.value : 1, 10) || 1);
    if((p.stock||0) < qty){ msgEl.className='msg-box show msg-error'; msgEl.textContent=`Only ${p.stock||0} left of ${p.name} — lower the quantity.`; return; }
    lines.push({p, qty});
    items.push({productId:p.id, name:p.name, price:p.price, qty});
    total += p.price * qty;
  }
  // Same warehouse stock every other view reads — decrement it like a normal
  // checkout would, so this "order taken outside the site" can't oversell it.
  lines.forEach(({p, qty})=>{ p.stock = Math.max(0, (p.stock||0) - qty); S.set(p.id, p); });
  const orderId = uid('order');
  const sellerEarning = Math.round(total * PROFIT_RATIO);
  // Privacy: buyer name, country and phone number are not collected in this
  // form at all — this order type is identified and traced by its order
  // number only, never by a customer identity (see openOrderDetail()'s
  // seller view too).
  const order = {
    id: orderId, customerId: null, customerName: 'Order created by admin — no customer account',
    address: document.getElementById('acoAddress').value.trim(),
    country: '',
    city: document.getElementById('acoCity').value.trim(),
    phone: '',
    payment: 'Created directly by admin',
    items, total, sellerEarning, sellerProfitRatioPct: PROFIT_RATIO*100, status: 'unassigned',
    assignedSellerId: null, assignedSellerName: null,
    walletCredited: false, createdAt: Date.now(),
    timeline: [{status:'unassigned', at:Date.now(), note:'Order created directly by admin — not yet assigned to a seller'}]
  };
  S.set(orderId, order);
  adminOrderToastedIds.add(orderId); // admin already sees the success toast below — skip the redundant "new order received" one
  // reset the form
  document.getElementById('admCreateOrderSearch').value = '';
  admCreateOrderSelectedPriceRange = '';
  renderPriceChips('admCreateOrderPriceChips', admCreateOrderSelectedPriceRange, (range)=>{
    admCreateOrderSelectedPriceRange = range;
    renderAdminCreateOrderProducts(document.getElementById('admCreateOrderSearch').value);
  });
  renderAdminCreateOrderProducts('');
  document.getElementById('acoCity').value = '';
  document.getElementById('acoAddress').value = '';
  msgEl.className='msg-box show msg-success';
  msgEl.textContent = 'Order '+orderId+' ($'+Number(total).toLocaleString()+') created successfully — '+items.map(i=>i.name+' ×'+i.qty).join(', ')+'. Now assign it to a seller above.';
  showActionToast('Order '+orderId+' created successfully! Assign it to a seller above.', 'success');
  renderAdminDash();
});

/* ---- admin product management ---- */
function fillCategorySelect(){
  document.getElementById('pmCategory').innerHTML = getCategoryTree().map(main=>{
    const subOpts = (main.subcats||[]).map(s=>`<option value="${s.id}">${escapeHtml(s.label)}</option>`).join('');
    return `<optgroup label="${escapeHtml(main.icon||'')} ${escapeHtml(main.label)}">${subOpts}</optgroup>`;
  }).join('');
}
// Deleting a product should also drop any seller offers pointing at it, so it
// disappears everywhere at once (store, admin panel, every seller's "my products" list)
// instead of leaving orphaned offer records behind.
function deleteProductEverywhere(pid){
  S.del(pid);
  getAll('offer:').filter(o=>o.productId===pid).forEach(o=> S.del('offer:'+o.sellerId+'_'+o.productId));
}
function bindAdminProductActions(container){
  container.querySelectorAll('[data-editproduct]').forEach(b=> b.addEventListener('click', ()=>{ if(!requireAdminUi('edit product')) return; openProductModal(b.dataset.editproduct); }));
  container.querySelectorAll('[data-delproduct]').forEach(b=> b.addEventListener('click', ()=>{
    if(!requireAdminUi('delete product')) return;
    if(!confirm('Delete this product?')) return;
    const p = S.get(b.dataset.delproduct);
    deleteProductEverywhere(b.dataset.delproduct);
    renderAdminDash();
    showActionToast((p?p.name:'Product')+' deleted successfully.', 'success');
  }));
  bindBulkSelect(container.querySelector('#admProdSelectAll'), container, '.admProdRowCheck', container.querySelector('#admProdBulkDeleteBtn'), (ids)=>{
    if(!requireAdminUi('bulk delete products')) return;
    if(!confirm('Delete '+ids.length+' selected product(s)? This cannot be undone.')) return;
    ids.forEach(pid=> deleteProductEverywhere(pid));
    renderAdminDash();
    showActionToast(ids.length+' product'+(ids.length===1?'':'s')+' deleted successfully.', 'success');
  });
}
const addProductBtnEl = document.getElementById('addProductBtn');
if(addProductBtnEl) addProductBtnEl.addEventListener('click', ()=>{ if(!requireAdminUi('add product')) return; openProductModal(null); });
let pmImageData = null;
function updatePmPreview(){
  const wrap = document.getElementById('pmImagePreviewWrap'), img = document.getElementById('pmImagePreview');
  const link = document.getElementById('pmImageLink').value.trim();
  const src = pmImageData || link;
  if(src){ img.src = src; wrap.style.display='block'; } else { wrap.style.display='none'; }
}
const pmImageFileEl = document.getElementById('pmImageFile');
if(pmImageFileEl) pmImageFileEl.addEventListener('change', async (e)=>{
  const file = e.target.files[0];
  if(!file) return;
  const res = await readFileAsDataURL(file);
  if(res && res.data){ pmImageData = res.data; document.getElementById('pmImageLink').value=''; updatePmPreview(); }
  else if(res && res.tooLarge){ showMsg('productMsg','Image too large — please use an image under 2MB, or paste a photo link instead.','error'); }
});
const pmImageLinkEl = document.getElementById('pmImageLink');
if(pmImageLinkEl) pmImageLinkEl.addEventListener('input', ()=>{ pmImageData = null; updatePmPreview(); });
function openProductModal(id){
  fillCategorySelect();
  document.getElementById('productMsg').className='msg-box';
  pmImageData = null;
  document.getElementById('pmImageFile').value = '';
  if(id){
    const p = S.get(id);
    document.getElementById('productModalTitle').textContent = 'Edit product';
    document.getElementById('pmId').value = id;
    document.getElementById('pmName').value = p.name;
    document.getElementById('pmCategory').value = p.category;
    document.getElementById('pmIcon').value = p.icon;
    document.getElementById('pmPrice').value = p.price;
    document.getElementById('pmStock').value = p.stock;
    document.getElementById('pmDesc').value = p.desc||'';
    document.getElementById('pmImageLink').value = p.image && p.image.startsWith('http') ? p.image : '';
    if(p.image && !p.image.startsWith('http')) pmImageData = p.image;
  } else {
    document.getElementById('productModalTitle').textContent = 'Add product';
    document.getElementById('pmId').value = '';
    document.getElementById('pmName').value = '';
    document.getElementById('pmPrice').value = '';
    document.getElementById('pmStock').value = '';
    document.getElementById('pmDesc').value = '';
    document.getElementById('pmImageLink').value = '';
  }
  updatePmPreview();
  document.getElementById('productModal').classList.add('show');
}
const closeProductModalEl = document.getElementById('closeProductModal');
if(closeProductModalEl) closeProductModalEl.addEventListener('click', ()=> document.getElementById('productModal').classList.remove('show'));
const pmSaveBtnEl = document.getElementById('pmSaveBtn');
if(pmSaveBtnEl) pmSaveBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save product')) return;
  const id = document.getElementById('pmId').value;
  const name = document.getElementById('pmName').value.trim();
  const category = document.getElementById('pmCategory').value;
  const icon = document.getElementById('pmIcon').value;
  const price = parseFloat(document.getElementById('pmPrice').value);
  const stock = parseInt(document.getElementById('pmStock').value);
  const desc = document.getElementById('pmDesc').value.trim();
  const link = document.getElementById('pmImageLink').value.trim();
  const image = pmImageData || link || null;
  if(!name || !(price > 0) || isNaN(stock) || stock < 0){ showMsg('productMsg','Please fill in name, and a price and stock of 0 or more.','error'); return; }
  const pid = id || uid('product');
  const isNew = !id;
  S.set(pid, { id:pid, category, icon, image, name, price, stock, desc, createdAt: id? S.get(id).createdAt : Date.now(), createdBy:'admin' });
  document.getElementById('productModal').classList.remove('show');
  renderAdminDash();
  showActionToast(name+(isNew?' added':' updated')+' successfully!', 'success');
});

/* ---- bulk import products (admin) ---- */
/* Proper RFC4180-style CSV parser: handles quoted fields (including
   embedded commas and newlines) and escaped "" quotes. Returns an
   array of rows, each row an array of trimmed cell strings. Also
   strips a leading UTF-8 BOM if present (common with Excel exports). */
function parseCSVText(text){
  if(!text) return [];
  if(text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for(let i = 0; i < text.length; i++){
    const ch = text[i];
    if(inQuotes){
      if(ch === '"'){
        if(text[i+1] === '"'){ field += '"'; i++; }
        else { inQuotes = false; }
      } else {
        field += ch;
      }
    } else if(ch === '"'){
      inQuotes = true;
    } else if(ch === ','){
      row.push(field); field = '';
    } else if(ch === '\n' || ch === '\r'){
      if(ch === '\r' && text[i+1] === '\n') i++;
      row.push(field); field = '';
      if(row.length > 1 || row[0] !== ''){ rows.push(row); }
      row = [];
    } else {
      field += ch;
    }
  }
  if(field !== '' || row.length){ row.push(field); if(row.length > 1 || row[0] !== ''){ rows.push(row); } }
  return rows.map(r => r.map(c => c.trim()));
}
function looksLikeHeaderRow(cells){
  const first = (cells[0]||'').trim().toLowerCase();
  return first === 'name' || first === 'product' || first === 'product name';
}
const bulkImportBtnEl = document.getElementById('bulkImportBtn');
if(bulkImportBtnEl) bulkImportBtnEl.addEventListener('click', ()=>{
  document.getElementById('bulkCatList').textContent = getSubcats().map(c=>c.id).join(', ');
  document.getElementById('bulkImportText').value = '';
  document.getElementById('bulkImportFileName').textContent = '';
  document.getElementById('bulkImportFile').value = '';
  document.getElementById('bulkImportMsg').className = 'msg-box';
  document.getElementById('bulkImportModal').classList.add('show');
});
const closeBulkImportModalEl = document.getElementById('closeBulkImportModal');
if(closeBulkImportModalEl) closeBulkImportModalEl.addEventListener('click', ()=> document.getElementById('bulkImportModal').classList.remove('show'));
const bulkImportFileEl = document.getElementById('bulkImportFile');
if(bulkImportFileEl) bulkImportFileEl.addEventListener('change', ()=>{
  const file = bulkImportFileEl.files && bulkImportFileEl.files[0];
  if(!file) return;
  const nameEl = document.getElementById('bulkImportFileName');
  if(!/\.csv$/i.test(file.name) && file.type !== 'text/csv'){
    nameEl.textContent = '';
    showMsg('bulkImportMsg', 'Please choose a .csv file.', 'error');
    bulkImportFileEl.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = ()=>{
    document.getElementById('bulkImportText').value = String(reader.result || '');
    nameEl.textContent = `Loaded: ${file.name}`;
    document.getElementById('bulkImportMsg').className = 'msg-box';
  };
  reader.onerror = ()=> showMsg('bulkImportMsg', 'Could not read that file. Try again.', 'error');
  reader.readAsText(file);
});
const bulkImportTemplateBtnEl = document.getElementById('bulkImportTemplateBtn');
if(bulkImportTemplateBtnEl) bulkImportTemplateBtnEl.addEventListener('click', ()=>{
  const sample = [
    ['name','category','price','stock','image_url','description'],
    ['Solid Oak Dining Table - 6 Seater','dining','349','20','https://example.com/photo.jpg','Kiln-dried oak table seats six comfortably.'],
    ['Cotton Crew-Neck T-Shirt','mens','24','80','','Soft breathable cotton tee, true to size.'],
    ['Wireless Noise-Cancelling Headphones','audio','129','40','','Over-ear headphones with 30-hour battery life.']
  ];
  const csv = sample.map(row => row.map(cell => {
    const s = String(cell);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
  }).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'product-import-template.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=> URL.revokeObjectURL(url), 1000);
});
const bulkImportRunBtnEl = document.getElementById('bulkImportRunBtn');
if(bulkImportRunBtnEl) bulkImportRunBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('bulk import products')) return;
  const raw = document.getElementById('bulkImportText').value;
  let rows = parseCSVText(raw);
  if(rows.length && looksLikeHeaderRow(rows[0])) rows = rows.slice(1);
  const validCatIds = new Set(getSubcats().map(c=>c.id));
  let created = 0, skipped = 0;
  rows.forEach(parts=>{
    if(parts.length < 4) { skipped++; return; }
    const name = (parts[0]||'').trim();
    const category = (parts[1]||'').trim().toLowerCase();
    const price = parseFloat(parts[2]);
    const stock = parseInt(parts[3], 10);
    const image = (parts[4]||'').trim() || null;
    const desc = (parts[5]||'').trim();
    if(!name || !validCatIds.has(category) || isNaN(price) || price<=0 || isNaN(stock) || stock<0){ skipped++; return; }
    const catObj = getSubcats().find(c=>c.id===category);
    const pid = uid('product');
    S.set(pid, { id:pid, category, icon: catObj.icon, image, name, price, stock, desc, createdAt: Date.now(), createdBy:'admin' });
    created++;
  });
  if(!created){ showMsg('bulkImportMsg','No valid rows found. Check the format and category names, then try again.','error'); return; }
  showMsg('bulkImportMsg', `Imported ${created} product${created===1?'':'s'}.` + (skipped? ` Skipped ${skipped} invalid row${skipped===1?'':'s'}.` : ''), 'success');
  renderAdminDash();
});
function fillAdminSettingsForm(){
  const creds = S.get('admin_creds') || {};
  document.getElementById('admNewUser').value = creds.username||'';
  document.getElementById('admCurPass').value = '';
  document.getElementById('admNewPass').value = '';
  document.getElementById('adminSettingsMsg').className = 'msg-box';
  setAdmColorSchemeRadio(getColorScheme());
  document.getElementById('admStoreName').value = getStoreName();
  document.getElementById('storeSettingsMsg').className = 'msg-box';
  document.getElementById('admContactEmail').value = getStoreContactEmail();
  document.getElementById('admContactPhone').value = getStoreContactPhone();
  document.getElementById('admContactAddress').value = getStoreContactAddress();
  document.getElementById('storeContactMsg').className = 'msg-box';
  document.getElementById('admAutoMsg').value = getAutoMsgSettings().sellerWelcome;
  document.getElementById('autoMsgSettingsMsg').className = 'msg-box';
  const frozenSettings = getFrozenSettings();
  document.getElementById('admFrozenMsg').value = frozenSettings.message;
  document.getElementById('admFrozenWhatsapp').value = frozenSettings.whatsapp;
  document.getElementById('frozenMsgSettingsMsg').className = 'msg-box';
  renderAdminDealsForm();
  document.getElementById('dealsSettingsMsg').className = 'msg-box';
  adminBrandsDraft = null;
  renderAdminBrandsForm();
  document.getElementById('brandsSettingsMsg').className = 'msg-box';
}
function renderAdminDealsForm(){
  const el = document.getElementById('admDealsForm'); if(!el) return;
  const deals = getSellerDeals();
  el.innerHTML = deals.map((d,i)=>`
    <div class="admin-deal-edit">
      <div class="hint" style="margin-bottom:8px;font-weight:700;color:var(--purple-dark);">Deal ${i+1}</div>
      <div class="field-row">
        <div class="field"><label>Icon</label><input class="admDealIcon" data-i="${i}" value="${escapeHtml(d.icon||'')}" maxlength="4"></div>
        <div class="field"><label>Title</label><input class="admDealTitle" data-i="${i}" value="${escapeHtml(d.title||'')}" maxlength="60"></div>
      </div>
      <div class="field"><label>Description</label><textarea class="admDealDesc" data-i="${i}" rows="2" maxlength="220">${escapeHtml(d.desc||'')}</textarea></div>
      <div class="field" style="max-width:200px;"><label>Price ($)</label><input class="admDealPrice" type="number" min="0" step="1" data-i="${i}" value="${Number(d.price)||0}"></div>
    </div>`).join('');
}
const admSaveDealsBtnEl = document.getElementById('admSaveDealsBtn');
if(admSaveDealsBtnEl) admSaveDealsBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save seller deals')) return;
  const deals = [0,1,2].map(i=>({
    icon: document.querySelector(`.admDealIcon[data-i="${i}"]`).value.trim() || '🎯',
    title: document.querySelector(`.admDealTitle[data-i="${i}"]`).value.trim(),
    desc: document.querySelector(`.admDealDesc[data-i="${i}"]`).value.trim(),
    price: Math.max(0, parseFloat(document.querySelector(`.admDealPrice[data-i="${i}"]`).value) || 0)
  }));
  if(deals.some(d=>!d.title || !d.desc)){ showMsg('dealsSettingsMsg','Every deal needs a title and description.','error'); return; }
  setSellerDeals(deals);
  showMsg('dealsSettingsMsg','Deals updated — sellers will see the new cards on their dashboard.','success');
});
// Keeps the 4 radio cards' selected/checked look in sync — either from a
// fresh render (fillAdminSettingsForm) or the admin clicking a different
// card — since the highlight is a CSS class, not something :checked alone
// can style across the whole <label> card.
function setAdmColorSchemeRadio(schemeId){
  const group = document.getElementById('admColorSchemeGroup');
  if(!group) return;
  group.querySelectorAll('.scheme-radio-option').forEach(opt=>{
    const input = opt.querySelector('input[type="radio"]');
    const isChecked = opt.dataset.schemeOption === schemeId;
    input.checked = isChecked;
    opt.classList.toggle('checked', isChecked);
  });
}
const admColorSchemeGroupEl = document.getElementById('admColorSchemeGroup');
if(admColorSchemeGroupEl) admColorSchemeGroupEl.addEventListener('change', (e)=>{
  if(e.target && e.target.name === 'admColorScheme') setAdmColorSchemeRadio(e.target.value);
});
const admSaveColorSchemeBtnEl = document.getElementById('admSaveColorSchemeBtn');
if(admSaveColorSchemeBtnEl) admSaveColorSchemeBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save store color theme')) return;
  const checked = document.querySelector('input[name="admColorScheme"]:checked');
  const val = checked ? checked.value : DEFAULT_COLOR_SCHEME;
  setColorScheme(val);
  showMsg('storeSettingsMsg', 'Store color theme updated — applies everywhere in the store (admin, seller and customer panels), for every visitor.', 'success');
});
const admSaveStoreNameBtnEl = document.getElementById('admSaveStoreNameBtn');
if(admSaveStoreNameBtnEl) admSaveStoreNameBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save store name')) return;
  const val = document.getElementById('admStoreName').value.trim();
  if(!val){ showMsg('storeSettingsMsg','Store name cannot be empty.','error'); return; }
  setStoreName(val);
  showMsg('storeSettingsMsg','Store name updated everywhere.','success');
});
const admSaveAutoMsgBtnEl = document.getElementById('admSaveAutoMsgBtn');
if(admSaveAutoMsgBtnEl) admSaveAutoMsgBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save auto-reply message')) return;
  const msg = document.getElementById('admAutoMsg').value.trim();
  if(!msg){ showMsg('autoMsgSettingsMsg','The auto-reply message is required.','error'); return; }
  setAutoMsgSettings(msg);
  showMsg('autoMsgSettingsMsg','Auto-reply message updated — used the next time someone opens a brand-new Support chat.','success');
});
const admResetAutoMsgBtnEl = document.getElementById('admResetAutoMsgBtn');
if(admResetAutoMsgBtnEl) admResetAutoMsgBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('reset auto-reply message')) return;
  document.getElementById('admAutoMsg').value = DEFAULT_AUTO_MSG;
  setAutoMsgSettings(DEFAULT_AUTO_MSG);
  showMsg('autoMsgSettingsMsg','Auto-reply message reset to default.','success');
});
const admSaveFrozenMsgBtnEl = document.getElementById('admSaveFrozenMsgBtn');
if(admSaveFrozenMsgBtnEl) admSaveFrozenMsgBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save frozen store message')) return;
  const msg = document.getElementById('admFrozenMsg').value.trim();
  const wa = document.getElementById('admFrozenWhatsapp').value.trim();
  if(!msg){ showMsg('frozenMsgSettingsMsg','The frozen store message is required.','error'); return; }
  if(!wa.replace(/[^\d]/g,'')){ showMsg('frozenMsgSettingsMsg','A WhatsApp number is required.','error'); return; }
  setFrozenSettings(msg, wa);
  renderSellerDash();
  showMsg('frozenMsgSettingsMsg','Frozen store message updated — any currently-frozen seller sees the new message immediately.','success');
});
const admResetFrozenMsgBtnEl = document.getElementById('admResetFrozenMsgBtn');
if(admResetFrozenMsgBtnEl) admResetFrozenMsgBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('reset frozen store message')) return;
  document.getElementById('admFrozenMsg').value = DEFAULT_FROZEN_MSG;
  document.getElementById('admFrozenWhatsapp').value = DEFAULT_FROZEN_WHATSAPP;
  setFrozenSettings(DEFAULT_FROZEN_MSG, DEFAULT_FROZEN_WHATSAPP);
  showMsg('frozenMsgSettingsMsg','Frozen store message reset to default.','success');
});
const admSaveContactBtnEl = document.getElementById('admSaveContactBtn');
if(admSaveContactBtnEl) admSaveContactBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save contact info')) return;
  const email = document.getElementById('admContactEmail').value.trim();
  const phone = document.getElementById('admContactPhone').value.trim();
  const address = document.getElementById('admContactAddress').value.trim();
  if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ showMsg('storeContactMsg','Enter a valid email address.','error'); return; }
  if(!phone){ showMsg('storeContactMsg','Enter a contact phone number.','error'); return; }
  if(!address){ showMsg('storeContactMsg','Enter a store address / location.','error'); return; }
  setStoreContact(email, phone, address);
  showMsg('storeContactMsg','Contact info updated in the footer everywhere.','success');
});
const admSaveSettingsBtnEl = document.getElementById('admSaveSettingsBtn');
if(admSaveSettingsBtnEl) admSaveSettingsBtnEl.addEventListener('click', ()=>{
  if(!requireAdminUi('save admin credentials')) return;
  const creds = S.get('admin_creds');
  const curPass = document.getElementById('admCurPass').value;
  const newUser = document.getElementById('admNewUser').value.trim();
  const newPass = document.getElementById('admNewPass').value;
  if(!creds || curPass !== creds.password){ showMsg('adminSettingsMsg','Current password is incorrect.','error'); return; }
  if(!newUser){ showMsg('adminSettingsMsg','Username cannot be empty.','error'); return; }
  if(newPass && newPass.length < 8){ showMsg('adminSettingsMsg','New password must be at least 8 characters.','error'); return; }
  creds.username = newUser;
  if(newPass) creds.password = newPass;
  S.set('admin_creds', creds);
  showMsg('adminSettingsMsg','Settings saved.','success');
  document.getElementById('admCurPass').value=''; document.getElementById('admNewPass').value='';
});

/* ============================================================
   CHAT / LIVE MESSAGES
   Threads are real Firestore conversations (src/services/chat.js) with a live
   onSnapshot listener on whichever single thread is open, plus one cheap
   ordered query for the admin inbox list — not a full-store poll every 2-4s.
============================================================ */
function chatConversationId(kind, ownerId){ return ChatSvc.conversationId(kind, ownerId); }
const chatMetaCache = {}; // convId -> latest conversation doc (lastMessageAt/lastRead_*), kept live by watchConversationMeta/watchRecentConversations
function sendChatMsg(kind, ownerId, from, text, media){
  const convId = chatConversationId(kind, ownerId);
  ChatSvc.ensureConversation(convId, [ownerId]).then(()=>
    ChatSvc.sendMessage(convId, session ? session.id : ownerId, from, text, media && media.file ? media.file : null)
  ).catch(e=> console.error('Could not send message:', e));
}
function markThreadRead(kind, ownerId, who){
  const convId = chatConversationId(kind, ownerId);
  const myUid = session ? session.id : null;
  if(!myUid) return;
  ChatSvc.markConversationRead(convId, myUid).catch(()=>{});
}
function threadHasUnreadFor(kind, ownerId, who){
  const convId = chatConversationId(kind, ownerId);
  const conv = chatMetaCache[convId];
  const myUid = session ? session.id : null;
  if(!myUid) return false;
  return ChatSvc.conversationHasUnreadFor(conv, myUid);
}
// Start a live per-thread meta listener the first time any code asks about a
// given thread's unread state, so nav badges update without polling.
const chatMetaWatchers = {};
function ensureChatMetaWatched(kind, ownerId){
  const convId = chatConversationId(kind, ownerId);
  if(chatMetaWatchers[convId]) return;
  chatMetaWatchers[convId] = ChatSvc.watchConversationMeta(convId, (conv)=>{
    // BUG FIX (root cause of most "hang" / "elements reset or jump" reports):
    // HWM_watch (src/localdb.js) recomputes on EVERY store write anywhere in the
    // app — a product edit, a wallet top-up, even this seller's own 4-second
    // "online now" heartbeat write — not just messages in this conversation, and
    // S.get() always hands back a brand-new object even when nothing in it
    // changed. window.__hwmRerender() below does a FULL rebuild of whichever
    // dashboard is on screen (renderSellerDash()/renderAdminDash()), which tears
    // down and recreates every table/card and rebinds every listener in it — so
    // unconditionally calling it here meant the seller or admin dashboard fully
    // rebuilt itself roughly every 4 seconds (and on every unrelated write
    // in between) even when this thread had nothing new. That's what closed open
    // native <select> dropdowns, reset bulk-select checkboxes and scroll
    // position, and made the page briefly stutter while it happened — exactly
    // the "temporarily unresponsive" / "content jumps to the wrong position"
    // symptoms. Comparing against the previously cached value for this specific
    // conversation means the expensive full re-render now only fires when this
    // thread actually has something new; the cheap nav-badge refresh below still
    // runs every time, unaffected.
    const prevConv = chatMetaCache[convId];
    const convChanged = JSON.stringify(prevConv) !== JSON.stringify(conv);
    chatMetaCache[convId] = conv;
    if(convChanged && typeof window.__hwmRerender==='function') window.__hwmRerender();
    renderCustNavBadges(); renderSellerNavBadges();
  });
}
let activeChatRef = null; // {kind, ownerId, containerId, meFrom, convId, unsubscribe, messages}
function openChatPanel(containerId, kind, ownerId, viewerRole){
  // viewerRole: 'admin' when the ADMIN is viewing/replying, 'party' when the seller/buyer who owns the thread is viewing
  const meFrom = viewerRole==='admin' ? 'admin' : (kind==='seller' ? 'seller' : 'buyer');
  if(activeChatRef && activeChatRef.unsubscribe) activeChatRef.unsubscribe(); // stop the previous thread's listener
  const convId = chatConversationId(kind, ownerId);
  const isBrandNewThread = !S.get('conv::'+convId); // true only the very first time this thread is ever opened
  activeChatRef = {kind, ownerId, containerId, meFrom, convId, messages:[], unsubscribe:null, pendingFile:null};
  ensureChatMetaWatched(kind, ownerId);
  ChatSvc.ensureConversation(convId, [ownerId]).then(()=>{
    if(!activeChatRef || activeChatRef.convId!==convId) return; // panel changed while this was in flight
    // First time a customer/seller ever opens their support chat, greet them by
    // name right away instead of leaving the thread blank — never fires when
    // it's admin opening a fresh thread from their side (nothing to greet yet).
    // A brand-new SELLER's first-ever open of this thread is, for virtually
    // every seller, the moment right after registering. There's a single
    // admin-configurable auto-reply message (Settings → Auto-reply message,
    // default "How can I help you?") sent the same way to a brand-new
    // seller or customer thread alike — no separate personalized "welcome"
    // text, per the store owner's preference.
    if(isBrandNewThread && viewerRole!=='admin'){
      const firstName = (partyDisplayName(kind, ownerId, true) || '').trim().split(' ')[0] || partyDisplayName(kind, ownerId);
      const sellerRec = kind==='seller' ? S.get(ownerId) : null;
      const shopName = sellerRec ? sellerRec.shopName : 'your store';
      ChatSvc.sendAutoGreeting(convId, fillAutoMsgTemplate(getAutoMsgSettings().sellerWelcome, {firstName, shopName}));
    }
    activeChatRef.unsubscribe = ChatSvc.watchLatestMessages(convId, (msgs)=>{
      if(!activeChatRef || activeChatRef.convId!==convId) return;
      activeChatRef.messages = msgs;
      renderChatMessagesOnly();
    });
  });
  if(session) markThreadRead(kind, ownerId, viewerRole==='admin' ? 'admin' : 'party');
  renderChatPanel();
}
/* preferPersonName: bubbles show the seller's own name ("Tariq Mehmood")
   rather than their shop name, for a warmer 1:1 support feel — the thread
   list and chat header still use the shop name everywhere else, since
   that's what lets admin tell shops apart at a glance. */
function partyDisplayName(kind, ownerId, preferPersonName){
  const rec = S.get(ownerId);
  if(kind==='seller') return rec ? (preferPersonName ? (rec.name || rec.shopName) : rec.shopName) : 'Seller';
  return rec ? rec.name : 'Customer';
}
/* WhatsApp-style double-check read ticks — shown only on the admin's own outgoing
   messages, and only to the admin, using the live conversation-level lastRead_<uid>. */
function msgTicksHtml(m, meFrom, convId){
  if(meFrom!=='admin' || m.senderRole!=='admin') return '';
  const conv = chatMetaCache[convId];
  const ownerLastRead = conv && conv[`lastRead_${activeChatRef.ownerId}`];
  const readAtMs = ownerLastRead || 0;
  const msgAtMs = m.createdAt || 0;
  const read = readAtMs >= msgAtMs && msgAtMs > 0;
  const secondCheck = read ? `<path d="M5 5.5L8.5 9L15 1.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  return `<span class="msg-ticks${read?' read':''}" title="${read?'Read':'Sent'}"><svg viewBox="0 0 16 11" width="15" height="10">
    <path d="M1 5.5L4.5 9L11 1.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${secondCheck}
  </svg></span>`;
}
/* Crisp inline-SVG "logo" icons beside each chat bubble — a headset mark for
   Support Team (on its own filled purple badge, like a real support-desk
   logo), a storefront mark for a seller thread, a person mark for a buyer
   thread (both rendered bare, no badge behind them, per the reference
   design — see .chat-row.role-party .chat-avatar in index.html). Real
   vector icons instead of emoji so they render identically and cleanly
   everywhere, not just wherever the OS/browser happens to have a matching
   emoji glyph. */
function chatAvatarIcon(senderRole, kind){
  if(senderRole==='admin'){
    // Headset mark — Support Team
    return `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="17" height="17">
      <path d="M4 13v-1a8 8 0 0 1 16 0v1" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="3" y="13" width="4.2" height="6.4" rx="2.1" fill="#fff"/>
      <rect x="16.8" y="13" width="4.2" height="6.4" rx="2.1" fill="#fff"/>
      <path d="M19 19.4v.6a3 3 0 0 1-3 3h-2.6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }
  if(kind==='seller'){
    // Storefront mark — seller thread
    return `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="24" height="24">
      <path d="M3.5 9.5 4.6 4h14.8l1.1 5.5" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M3.5 9.5a2.4 2.4 0 0 0 4.7.6 2.4 2.4 0 0 0 4.6 0 2.4 2.4 0 0 0 4.6 0 2.4 2.4 0 0 0 4.7-.6" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M5 11v8.2a.8.8 0 0 0 .8.8h12.4a.8.8 0 0 0 .8-.8V11" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M9.6 20v-4.6a1 1 0 0 1 1-1h2.8a1 1 0 0 1 1 1V20" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
    </svg>`;
  }
  // Person mark — buyer thread
  return `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="22" height="22">
    <circle cx="12" cy="8" r="3.6" stroke="currentColor" stroke-width="1.7"/>
    <path d="M4.8 20c.9-3.7 3.8-5.8 7.2-5.8s6.3 2.1 7.2 5.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`;
}
function chatBubbleHtml(m, meFrom, kind, ownerId, convId){
  let who, roleClass;
  // Admin always reads simply as "Support Team" (no store-name prefix); a
  // seller's bubble shows their own name rather than their shop name, for a
  // warmer 1:1 support feel — see partyDisplayName()'s preferPersonName.
  if(m.senderRole==='admin'){ who = 'Support Team'; roleClass = 'role-admin'; }
  else { who = partyDisplayName(kind, ownerId, true); roleClass = 'role-party'; }
  const displayWho = who + (m.senderRole===meFrom ? ' (You)' : '');
  const avatarIcon = chatAvatarIcon(m.senderRole, kind);
  const at = m.createdAt || Date.now();
  let mediaHtml = '';
  if(m.attachment){
    const t = m.attachment.type||'';
    const safeUrl = safeMediaUrl(m.attachment.url);
    if(!safeUrl) mediaHtml = `<div class="hint">Attachment removed — unsupported link.</div>`;
    else if(t.startsWith('image')) mediaHtml = `<img src="${escapeHtml(safeUrl)}">`;
    else if(t.startsWith('video')) mediaHtml = `<video src="${escapeHtml(safeUrl)}" controls></video>`;
    else mediaHtml = `<a href="${escapeHtml(safeUrl)}" download="${escapeHtml(m.attachment.name||'file')}" class="chat-file-attach">📎 ${escapeHtml(m.attachment.name||'Download file')}</a>`;
  }
  // Admin-only moderation row on the Live Support (admin Messages) panel: edit
  // or delete any message in the thread, and back-date/forward-date an admin
  // reply's own timestamp specifically (see ChatSvc.editMessage/deleteMessage/
  // setMessageTime in src/localdb.js — all three are admin-guarded there too,
  // this UI is just the front door for admin's own chat pane).
  const modHtml = meFrom==='admin' ? `<span class="chat-mod-actions">
      <button type="button" class="chat-mod-btn" data-editmsg="${m.id}" title="Edit message">✏️</button>
      <button type="button" class="chat-mod-btn" data-delmsg="${m.id}" title="Delete message">🗑️</button>
      ${m.senderRole==='admin' ? `<button type="button" class="chat-mod-btn" data-timemsg="${m.id}" title="Change date &amp; time">🕒</button>` : ''}
    </span>` : '';
  // Message timestamps (and the admin-only read ticks/edited flag riding along
  // with them) are admin-eyes-only, per how Live Support is meant to read for
  // a customer or seller — they just see a clean run of messages, no clutter.
  const timeHtml = meFrom==='admin'
    ? `<span class="t">${fmtDateTime(at)}${m.editedAt?' · edited':''}${msgTicksHtml(m, meFrom, convId)}</span>`
    : '';
  const side = m.senderRole===meFrom ? 'me' : 'them';
  return `<div class="chat-row ${side} ${roleClass}" data-msgid="${m.id}">
    <span class="chat-avatar" aria-hidden="true">${avatarIcon}</span>
    <div class="chat-bubble-col">
      <span class="chat-who">${escapeHtml(displayWho)}</span>
      <div class="chat-msg ${side} ${roleClass}">
        ${m.text?`<span class="txt">${escapeHtml(m.text)}</span>`:''}
        ${mediaHtml}
        ${timeHtml}
        ${modHtml}
      </div>
    </div>
  </div>`;
}
function renderChatPanel(){
  if(!activeChatRef) return;
  const {kind, ownerId, containerId, meFrom} = activeChatRef;
  const el = document.getElementById(containerId);
  if(!el) { if(activeChatRef.unsubscribe) activeChatRef.unsubscribe(); activeChatRef = null; return; }
  el.innerHTML = `<div class="chat-wrap">
    <div class="chat-msgs" data-role="chatMsgsInner"><div class="hint">Loading…</div></div>
    <div class="chat-attach-preview" data-role="chatAttachPreview" hidden></div>
    <div class="chat-input">
      <label class="chat-attach" title="Attach a file">📎<input type="file" data-role="chatFileInput" accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx" style="display:none;"></label>
      <input type="text" data-role="chatInputBox" placeholder="Type a message…">
      <button data-role="chatSendBtn">Send</button>
    </div>
  </div>`;
  el.querySelector('[data-role="chatSendBtn"]').addEventListener('click', ()=> sendFromActiveChat(el));
  el.querySelector('[data-role="chatInputBox"]').addEventListener('keydown', (e)=>{ if(e.key==='Enter') sendFromActiveChat(el); });
  // Picking a file just STAGES it (preview chip, removable) instead of sending
  // right away — the seller/customer can still type a message to go alongside
  // it, e.g. a photo of a damaged item with a note explaining it. Actually
  // sending (with whatever text is in the box, if any) happens from
  // sendFromActiveChat() below, same as a text-only message.
  el.querySelector('[data-role="chatFileInput"]').addEventListener('change', (e)=>{
    const file = e.target.files[0]; if(!file) return;
    const maxBytes = CHAT_ATTACHMENT_MAX_BYTES;
    if(file.size > maxBytes){ showActionToast('File too large — please use a file under '+Math.round(maxBytes/1024/1024)+'MB.', 'error'); e.target.value=''; return; }
    if(!activeChatRef) return;
    activeChatRef.pendingFile = file;
    renderChatAttachPreview(el);
  });
  // Admin messages panel: on a phone the thread list and the open chat are two
  // separate screens (master/detail) so the message input is never squeezed
  // into a 3-column layout — this back button returns to the thread list.
  if(containerId==='admChatPaneSeller' || containerId==='admChatPaneCustomer'){
    const wrapEl = el.querySelector('.chat-wrap');
    const layoutEl = el.closest('.messages-layout');
    if(wrapEl && layoutEl){
      const head = document.createElement('div');
      head.className = 'chat-mobile-head';
      head.innerHTML = `<button type="button" class="chat-back-btn" id="admChatBackBtn">← Back</button><b>${escapeHtml(partyDisplayName(kind, ownerId))}${presenceBadgeHtml(kind, S.get(ownerId))}</b>`;
      wrapEl.insertBefore(head, wrapEl.firstChild);
      head.querySelector('#admChatBackBtn').addEventListener('click', ()=> layoutEl.classList.remove('mobile-chat-open'));
      layoutEl.classList.add('mobile-chat-open');
    }
  }
  renderChatMessagesOnly();
}
/* Staged-attachment chip shown above the input row once a file is picked but
   before it's sent — a thumbnail (images) or a paperclip icon (everything
   else), the filename, and a ✕ to remove it. Re-run after every stage/unstage
   so the chip always reflects activeChatRef.pendingFile. */
function renderChatAttachPreview(scopeEl){
  if(!activeChatRef) return;
  const el = scopeEl || document.getElementById(activeChatRef.containerId);
  if(!el) return;
  const box = el.querySelector('[data-role="chatAttachPreview"]');
  if(!box) return;
  const file = activeChatRef.pendingFile;
  if(!file){ box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  const isImg = (file.type||'').startsWith('image');
  let thumbUrl = '';
  if(isImg){ try{ thumbUrl = URL.createObjectURL(file); }catch(e){ thumbUrl = ''; } }
  box.innerHTML = `<div class="chat-attach-chip">
      ${thumbUrl ? `<img src="${thumbUrl}" alt="">` : `<span class="chat-attach-chip-ic">📎</span>`}
      <span class="chat-attach-chip-name">${escapeHtml(file.name||'Attachment')}</span>
      <button type="button" class="chat-attach-chip-remove" data-role="chatAttachRemove" title="Remove attachment">✕</button>
    </div>`;
  box.querySelector('[data-role="chatAttachRemove"]').addEventListener('click', ()=>{
    if(activeChatRef) activeChatRef.pendingFile = null;
    const fileInput = el.querySelector('[data-role="chatFileInput"]');
    if(fileInput) fileInput.value = '';
    renderChatAttachPreview(el);
  });
}
/* Called every time the live listener delivers a new snapshot — updates ONLY the
   message list, never the input/quick-reply/attach controls, so someone mid-sentence
   in the text box never gets interrupted or loses what they typed. */
function renderChatMessagesOnly(){
  if(!activeChatRef) return;
  const el = document.getElementById(activeChatRef.containerId);
  if(!el) return;
  const box = el.querySelector('[data-role="chatMsgsInner"]');
  if(!box) return;
  const {kind, ownerId, meFrom, convId, messages} = activeChatRef;
  const html = messages.length ? messages.map(m=>chatBubbleHtml(m, meFrom, kind, ownerId, convId)).join('') : '<div class="hint">Say hello — our Support team usually replies quickly.</div>';
  // The live subscription fires on every localStorage write anywhere in the
  // store (another tab's heartbeat, an unrelated table refresh, etc.), not
  // just when this thread's own messages changed — so skip the rebuild
  // whenever nothing in this chat actually changed. That's what makes an
  // open chat window feel stable instead of periodically flickering.
  if(box.innerHTML === html) return;
  const wasNearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = html;
  if(wasNearBottom) box.scrollTop = box.scrollHeight;
  if(meFrom==='admin') bindChatModActions(box, convId, messages);
}
/* Admin-only: edit/delete any message, or back-date/forward-date an admin
   reply's own timestamp, from the Live Support (admin Messages) panel. The
   message list re-renders on its own via the live watchLatestMessages
   subscription once ChatSvc's admin-guarded functions write the change —
   no manual re-render needed here. */
function bindChatModActions(box, convId, messages){
  box.querySelectorAll('[data-editmsg]').forEach(b=> b.addEventListener('click', async (e)=>{
    e.stopPropagation();
    const msgId = b.dataset.editmsg;
    const cur = messages.find(m=>m.id===msgId);
    const next = prompt('Edit message text:', cur ? cur.text : '');
    if(next===null) return; // cancelled
    if(!next.trim()){ showActionToast('Message text cannot be empty.', 'error'); return; }
    try{ await ChatSvc.editMessage(convId, msgId, next.trim()); showActionToast('Message updated successfully.', 'success'); }
    catch(err){ showActionToast(err.message || 'Could not edit this message.', 'error'); }
  }));
  box.querySelectorAll('[data-delmsg]').forEach(b=> b.addEventListener('click', async (e)=>{
    e.stopPropagation();
    const msgId = b.dataset.delmsg;
    if(!confirm('Delete this message? This cannot be undone.')) return;
    try{ await ChatSvc.deleteMessage(convId, msgId); showActionToast('Message deleted successfully.', 'success'); }
    catch(err){ showActionToast(err.message || 'Could not delete this message.', 'error'); }
  }));
  box.querySelectorAll('[data-timemsg]').forEach(b=> b.addEventListener('click', async (e)=>{
    e.stopPropagation();
    const msgId = b.dataset.timemsg;
    const cur = messages.find(m=>m.id===msgId);
    const curVal = cur ? new Date(cur.createdAt - new Date(cur.createdAt).getTimezoneOffset()*60000).toISOString().slice(0,16) : '';
    const input = prompt('Enter new date & time (YYYY-MM-DD HH:MM), 24-hour clock:', curVal.replace('T',' '));
    if(input===null) return; // cancelled
    const parsed = new Date(input.trim().replace(' ', 'T'));
    if(isNaN(parsed.getTime())){ showActionToast('Could not understand that date/time — use YYYY-MM-DD HH:MM.', 'error'); return; }
    try{ await ChatSvc.setMessageTime(convId, msgId, parsed.getTime()); showActionToast('Message date & time updated successfully.', 'success'); }
    catch(err){ showActionToast(err.message || 'Could not change this message\'s time.', 'error'); }
  }));
}
function sendFromActiveChat(scopeEl){
  if(!activeChatRef) return;
  const container = scopeEl || document.getElementById(activeChatRef.containerId);
  if(!container) return;
  const input = container.querySelector('[data-role="chatInputBox"]'); if(!input) return;
  const text = input.value.trim();
  const file = activeChatRef.pendingFile || null;
  if(!text && !file) return; // nothing to send
  sendChatMsg(activeChatRef.kind, activeChatRef.ownerId, activeChatRef.meFrom, text, file ? {file} : null);
  input.value = '';
  activeChatRef.pendingFile = null;
  const fileInput = container.querySelector('[data-role="chatFileInput"]');
  if(fileInput) fileInput.value = '';
  renderChatAttachPreview(container);
}

/* ---- admin messages panel ---- */
let adminActiveThread = null; // {kind, ownerId}
let adminConversationsCache = []; // kept live by the listener started below
let adminConversationsUnsub = null;
function ensureAdminConversationsWatched(){
  if(adminConversationsUnsub) return;
  adminConversationsUnsub = ChatSvc.watchRecentConversations((convs)=>{
    adminConversationsCache = convs;
    if(document.getElementById('panel-adminSupportSeller') && document.getElementById('panel-adminSupportSeller').classList.contains('active')) renderAdminThreadList('seller', 'admThreadListSeller', 'admChatPaneSeller');
    if(document.getElementById('panel-adminSupportCustomer') && document.getElementById('panel-adminSupportCustomer').classList.contains('active')) renderAdminThreadList('buyer', 'admThreadListCustomer', 'admChatPaneCustomer');
    renderAdminMessagesDot();
  });
}
/* ---- admin: sound + toast when a new seller signs up, or a new order
   arrives unassigned — the same "every incoming notification makes a
   sound" treatment chat messages already got, extended to these two event
   types so nothing important shows up silently for admin either. Reactive
   (HWM_watch), not the 4s poll, so it fires immediately from any tab. ---- */
let adminSellerToastedIds = new Set();
let adminSellerToastWatchStarted = false;
function ensureAdminSellerSignupWatched(){
  if(adminSellerToastWatchStarted) return;
  adminSellerToastWatchStarted = true;
  let firstRun = true;
  HWM_watch(()=> getAll('seller'), (sellers)=>{
    if(firstRun){ sellers.forEach(s=> adminSellerToastedIds.add(s.id)); firstRun = false; return; }
    if(!session || session.role!=='admin') return;
    sellers.forEach(s=>{
      if(adminSellerToastedIds.has(s.id)) return;
      adminSellerToastedIds.add(s.id);
      playNotifSound();
      showWaToast({icon:'🧑‍💼', title:'New seller registered', message:s.shopName+' — '+s.email, onClick:()=>{
        const navEl = document.querySelector('#adminNav [data-panel="adminSellers"]'); if(navEl) navEl.click();
      }});
    });
  });
}
let adminOrderToastedIds = new Set();
let adminOrderToastWatchStarted = false;
function ensureAdminNewOrderWatched(){
  if(adminOrderToastWatchStarted) return;
  adminOrderToastWatchStarted = true;
  let firstRun = true;
  HWM_watch(()=> getAll('order'), (orders)=>{
    if(firstRun){ orders.forEach(o=> adminOrderToastedIds.add(o.id)); firstRun = false; return; }
    if(!session || session.role!=='admin') return;
    orders.forEach(o=>{
      if(adminOrderToastedIds.has(o.id)) return;
      adminOrderToastedIds.add(o.id);
      playNotifSound();
      showWaToast({icon:'📦', title:'New order received', message:o.id+' — $'+Number(o.total).toLocaleString(), onClick:()=>{
        const navEl = document.querySelector('#adminNav [data-panel="adminOrders"]'); if(navEl) navEl.click();
      }});
    });
  });
}
function threadLabelFor(convId){
  // convId is "seller_<uid>" or "buyer_<uid>" per ChatSvc.conversationId()
  const us = convId.indexOf('seller_')===0;
  const ownerId = convId.replace(/^seller_|^buyer_/, '');
  const kind = us ? 'seller' : 'buyer';
  const rec = S.get(ownerId);
  const label = rec ? (kind==='seller' ? rec.shopName : rec.name) : ownerId;
  return {kind, ownerId, label, rec};
}
// Small "🟢 online now, from this country" badge shown next to a buyer's name
// wherever admin views their conversation — sellers don't get a geo badge
// (they're a registered business, not a walk-in visitor to track by IP).
function presenceBadgeHtml(kind, rec){
  if(kind!=='buyer' || !rec || !isOnlineRecently(rec.lastSeen)) return '';
  const flag = rec.geoCountry ? flagEmoji(rec.geoCountry) : '🌐';
  const title = rec.geoCountryName ? `Online now — ${rec.geoCountryName}` : 'Online now';
  return `<span class="presence-badge" title="${escapeHtml(title)}"><span class="seen-dot online"></span>${flag}</span>`;
}
// kindFilter: 'seller' or 'buyer' — Seller Support and Customer Support are
// now two separate admin pages (they used to be one combined "Messages"
// panel), each showing only its own kind of conversation.
function renderAdminThreadList(kindFilter, listElId, paneElId){
  const listEl = document.getElementById(listElId); if(!listEl) return;
  const myUid = session ? session.id : null;
  const convs = adminConversationsCache.filter(conv=> threadLabelFor(conv.id).kind === kindFilter);
  const html = convs.length ? convs.map(conv=>{
    const {kind, ownerId, label, rec} = threadLabelFor(conv.id);
    const unread = myUid ? ChatSvc.conversationHasUnreadFor(conv, myUid) : false;
    return `<div class="thread-item ${adminActiveThread && adminActiveThread.kind===kind && adminActiveThread.ownerId===ownerId?'active':''}" data-thread="${kind}|${ownerId}">
      <b>${escapeHtml(label)} ${presenceBadgeHtml(kind, rec)}${unread?'<span class="unread-dot" title="Unread"></span>':''}</b>
      <p>${escapeHtml(conv.lastMessageText||'')}</p>
    </div>`;
  }).join('') : emptyHtml(kindFilter==='seller' ? 'No seller conversations yet.' : 'No customer conversations yet.');
  if(!setHtmlIfChanged(listEl, html)) return;
  listEl.querySelectorAll('[data-thread]').forEach(el=> el.addEventListener('click', ()=>{
    const [kind, ownerId] = el.dataset.thread.split('|');
    adminActiveThread = {kind, ownerId};
    markThreadRead(kind, ownerId, 'admin');
    renderAdminThreadList(kindFilter, listElId, paneElId);
    openChatPanel(paneElId, kind, ownerId, 'admin');
  }));
}
function renderAdminMessagesDot(){
  const myUid = session ? session.id : null;
  const sellerDot = document.getElementById('admSellerSupportUnreadDot');
  const custDot = document.getElementById('admCustomerSupportUnreadDot');
  const hasUnread = (kind)=> myUid && adminConversationsCache.some(conv=> threadLabelFor(conv.id).kind===kind && ChatSvc.conversationHasUnreadFor(conv, myUid));
  const sellerUnread = hasUnread('seller'), custUnread = hasUnread('buyer');
  if(sellerDot) sellerDot.innerHTML = sellerUnread ? '<span class="unread-dot" title="New message"></span>' : '';
  if(custDot) custDot.innerHTML = custUnread ? '<span class="unread-dot" title="New message"></span>' : '';
  document.querySelectorAll('#adminBottomTabs [data-panel="adminSupportCustomer"]').forEach(a=> a.classList.toggle('has-alert', !!(sellerUnread || custUnread)));
}
function renderAdminSellersDot(){
  const dot = document.getElementById('admSellersUnreadDot'); if(!dot) return;
  const hasNew = getAll('seller').some(s=> !s.adminSeen);
  dot.innerHTML = hasNew ? '<span class="unread-dot" title="New store"></span>' : '';
  document.querySelectorAll('#adminBottomTabs [data-panel="adminSellers"]').forEach(a=> a.classList.toggle('has-alert', hasNew));
}
function markAdminSellersSeen(){
  getAll('seller').filter(s=> !s.adminSeen).forEach(s=>{ s.adminSeen = true; S.set(s.id, s); });
  renderAdminSellersDot();
}
if(session && session.role==='admin'){ ensureAdminConversationsWatched(); ensureAdminSellerSignupWatched(); ensureAdminNewOrderWatched(); }
onAuthChange(({role})=>{ if(role==='admin'){ ensureAdminConversationsWatched(); ensureAdminSellerSignupWatched(); ensureAdminNewOrderWatched(); } });
setInterval(()=>{
  renderCustNavBadges(); renderSellerNavBadges();
  if(session && session.role==='admin'){ renderAdminSellersDot(); }
  if(session && session.role==='seller'){ sellerHeartbeat(); }
  if(session && session.role==='customer'){ customerHeartbeat(); }
  renderNotifBell();
  // Keep the admin Sellers table's "last seen" / online status fresh if it's on screen right now.
  if(session && session.role==='admin' && document.getElementById('panel-adminSellers') && document.getElementById('panel-adminSellers').classList.contains('active')){
    const sellers = getAll('seller');
    if(sellers.length){
      const admSellersTableEl = document.getElementById('admSellersTable');
      if(setHtmlIfChanged(admSellersTableEl, adminSellersTableHtml(sellers))){
        bindAdminSellerActions(admSellersTableEl);
      }
    }
  }
  // Keep the admin Buyer accounts table's "last seen" fresh the same way
  // (skip it while the admin is actively typing in the search box).
  if(session && session.role==='admin' && document.getElementById('panel-adminCustomers') && document.getElementById('panel-adminCustomers').classList.contains('active')){
    if(!document.activeElement || document.activeElement.id!=='admCustomerSearch'){
      renderAdminCustomersTable(document.getElementById('admCustomerSearch') ? document.getElementById('admCustomerSearch').value : '');
    }
  }
  // Keep the Live Support thread list's "online now + country" badges fresh
  // even when no new message has arrived (presence alone doesn't trigger the
  // conversations watcher — this interval is what keeps it live).
  if(session && session.role==='admin' && document.getElementById('panel-adminSupportSeller') && document.getElementById('panel-adminSupportSeller').classList.contains('active')){
    renderAdminThreadList('seller', 'admThreadListSeller', 'admChatPaneSeller');
  }
  if(session && session.role==='admin' && document.getElementById('panel-adminSupportCustomer') && document.getElementById('panel-adminSupportCustomer').classList.contains('active')){
    renderAdminThreadList('buyer', 'admThreadListCustomer', 'admChatPaneCustomer');
  }
}, 4000);

/* ---- contact form / quick support ticket list (admin) ---- */
function renderAdminContactRequests(){
  const el = document.getElementById('admContactRequests'); if(!el) return;
  const tickets = getAll('support').sort((a,b)=> b.createdAt-a.createdAt);
  el.innerHTML = tickets.length ? `<table><thead><tr><th>From</th><th>Type</th><th>Message</th><th>Received</th><th></th></tr></thead><tbody>
    ${tickets.map(t=>`<tr>
      <td><b>${escapeHtml(t.name)}</b><br><span style="font-size:11.5px;color:var(--ink-soft);">${escapeHtml(t.email)}</span></td>
      <td><span class="badge unassigned">${escapeHtml(t.type||'customer')}</span></td>
      <td style="max-width:320px;white-space:normal;">${escapeHtml(t.message)}</td>
      <td style="font-size:12px;color:var(--ink-soft);">${fmtDateTime(t.createdAt)}</td>
      <td style="text-align:right;"><button class="btn btn-sm btn-outline" data-dismisscontact="${t.id}">Dismiss</button></td>
    </tr>`).join('')}
  </tbody></table>` : emptyHtml('No contact form submissions yet.');
  el.querySelectorAll('[data-dismisscontact]').forEach(b=> b.addEventListener('click', ()=>{
    S.del(b.dataset.dismisscontact); renderAdminContactRequests();
  }));
}
/* ---- admin saved replies (drafts) — editable canned responses, admin-only ---- */
function renderAdminDrafts(){
  // Saved replies are generic (not seller/customer-specific), so the same
  // list is rendered into whichever of the two Support panels' containers
  // exist on the page.
  ['admDraftsListSeller','admDraftsListCustomer'].forEach(elId=>{
    const el = document.getElementById(elId); if(!el) return;
    const drafts = getAll('draft:').sort((a,b)=> b.updatedAt-a.updatedAt);
    el.innerHTML = drafts.length ? drafts.map(d=>`
      <div class="draft-item">
        <div class="draft-title">${escapeHtml(d.title)}</div>
        <div class="draft-text">${escapeHtml(d.text)}</div>
        <div class="draft-actions">
          <button class="btn btn-outline" data-usedraft="${d.id}">Use</button>
          <button class="btn btn-outline" data-editdraft="${d.id}">Edit</button>
          <button class="btn btn-danger" data-deldraft="${d.id}">Delete</button>
        </div>
      </div>`).join('') : '<div class="hint" style="padding:12px;">No saved replies yet — click "+ New" to add one.</div>';
    el.querySelectorAll('[data-usedraft]').forEach(b=> b.addEventListener('click', ()=>{
      const d = S.get('draft:'+b.dataset.usedraft); if(!d) return;
      if(!activeChatRef){ showActionToast('Open a conversation on the left first, then use this reply.', 'error'); return; }
      const container = document.getElementById(activeChatRef.containerId);
      const input = container && container.querySelector('[data-role="chatInputBox"]');
      if(input){ input.value = d.text; input.focus(); }
    }));
    el.querySelectorAll('[data-editdraft]').forEach(b=> b.addEventListener('click', ()=> openDraftForm(b.dataset.editdraft)));
    el.querySelectorAll('[data-deldraft]').forEach(b=> b.addEventListener('click', ()=>{
      if(confirm('Delete this saved reply?')){ S.del('draft:'+b.dataset.deldraft); renderAdminDrafts(); }
    }));
  });
}
function openDraftForm(draftId){
  const d = draftId ? S.get('draft:'+draftId) : null;
  document.getElementById('draftModalTitle').textContent = d ? 'Edit saved reply' : 'New saved reply';
  document.getElementById('draftFormId').value = draftId || '';
  document.getElementById('draftFormTitle').value = d ? d.title : '';
  document.getElementById('draftFormText').value = d ? d.text : '';
  document.getElementById('draftFormMsg').className = 'msg-box';
  document.getElementById('draftModal').classList.add('show');
}
const draftAddBtnSellerEl = document.getElementById('draftAddBtnSeller');
if(draftAddBtnSellerEl) draftAddBtnSellerEl.addEventListener('click', ()=> openDraftForm(null));
const draftAddBtnCustomerEl = document.getElementById('draftAddBtnCustomer');
if(draftAddBtnCustomerEl) draftAddBtnCustomerEl.addEventListener('click', ()=> openDraftForm(null));
const closeDraftModalEl = document.getElementById('closeDraftModal');
if(closeDraftModalEl) closeDraftModalEl.addEventListener('click', ()=> document.getElementById('draftModal').classList.remove('show'));
const draftSaveBtnEl = document.getElementById('draftSaveBtn');
if(draftSaveBtnEl) draftSaveBtnEl.addEventListener('click', ()=>{
  const title = document.getElementById('draftFormTitle').value.trim();
  const text = document.getElementById('draftFormText').value.trim();
  const msgEl = document.getElementById('draftFormMsg');
  if(!title || !text){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Please fill in both the label and the message text.'; return; }
  const existingId = document.getElementById('draftFormId').value;
  const id = existingId || uid('draft');
  S.set('draft:'+id, {id, title, text, updatedAt:Date.now()});
  document.getElementById('draftModal').classList.remove('show');
  renderAdminDrafts();
});

/* ============================================================
   SUPPORT MODAL (guest quick ticket — also opens live chat if logged in)
============================================================ */
let careTab = 'customer';
function openSupport(tab){
  if(session){
    // Check the account itself, not just session.role: a pending/rejected/
    // frozen seller is signed in with role:'customer' under the hood (see
    // authLogin) but still owns a seller record, and "Contact Seller Care"
    // for them means the real Seller Support chat, not the buyer one.
    const ownRecord = S.get(session.id);
    if(ownRecord && ownRecord.role==='seller'){
      routeTo('sellerdash', 'panel=sellerChat'); return;
    }
    if(session.role==='customer'){ routeTo('custdash', 'panel=custChat'); return; }
  }
  careTab = tab || 'customer';
  document.querySelectorAll('[data-caretab]').forEach(b=>b.classList.toggle('active', b.dataset.caretab===careTab));
  document.getElementById('supportMsg').className='msg-box';
  document.getElementById('supName').value=''; document.getElementById('supEmail').value=''; document.getElementById('supMessage').value='';
  document.getElementById('supportModal').classList.add('show');
}
const supportFabEl = document.getElementById('supportFab');
if(supportFabEl) supportFabEl.addEventListener('click', ()=> openSupport('customer'));
// "Care center" no longer has its own footer link (redesigned footer above
// doesn't include a Support column) — the support FAB button covers this
// everywhere already. Guarded rather than removed, in case a future footer
// tweak brings the link back.
const footerSupportEl = document.getElementById('footerSupport');
if(footerSupportEl) footerSupportEl.addEventListener('click', ()=> openSupport('customer'));
const closeSupportModalEl = document.getElementById('closeSupportModal');
if(closeSupportModalEl) closeSupportModalEl.addEventListener('click', ()=> document.getElementById('supportModal').classList.remove('show'));
document.querySelectorAll('[data-caretab]').forEach(b=> b.addEventListener('click', ()=>{ careTab=b.dataset.caretab; document.querySelectorAll('[data-caretab]').forEach(x=>x.classList.toggle('active',x===b)); }));
const supSendBtnEl = document.getElementById('supSendBtn');
if(supSendBtnEl) supSendBtnEl.addEventListener('click', ()=>{
  const name = document.getElementById('supName').value.trim();
  const email = document.getElementById('supEmail').value.trim();
  const message = document.getElementById('supMessage').value.trim();
  if(!name||!email||!message){ showMsg('supportMsg','Please fill in all fields.','error'); return; }
  const id = uid('support');
  S.set(id, {id, type:careTab, name, email, message, createdAt:Date.now()});
  showMsg('supportMsg','Message sent! Our '+careTab+' care team will reach out shortly.','success');
  setTimeout(()=> document.getElementById('supportModal').classList.remove('show'), 1400);
});
const sellerPendingSupportEl = document.getElementById('sellerPendingSupport');
if(sellerPendingSupportEl) sellerPendingSupportEl.addEventListener('click', ()=> openSupport('seller'));

/* ---- Contact Us page (standalone form, separate from the quick-ticket modal) ---- */
const contactPageSendBtnEl = document.getElementById('contactPageSendBtn');
if(contactPageSendBtnEl) contactPageSendBtnEl.addEventListener('click', ()=>{
  const name = document.getElementById('contactPageName').value.trim();
  const email = document.getElementById('contactPageEmail').value.trim();
  const message = document.getElementById('contactPageMessage').value.trim();
  const msgEl = document.getElementById('contactPageMsg');
  if(!name || !email || !message){ msgEl.className='msg-box show msg-error'; msgEl.textContent='Please fill in all fields.'; return; }
  const id = uid('support');
  S.set(id, {id, type:'customer', name, email, message, createdAt:Date.now()});
  msgEl.className='msg-box show msg-success'; msgEl.textContent='Message sent! Our care team will get back to you shortly.';
  document.getElementById('contactPageName').value=''; document.getElementById('contactPageEmail').value=''; document.getElementById('contactPageMessage').value='';
});

/* ============================================================
   UTIL
============================================================ */
function escapeHtml(str){ return String(str??'').replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
// Belt-and-braces for any src/href built from a stored URL (chat attachments,
// product photos, seller logos): escapeHtml alone stops attribute-breakout
// but not a hostile scheme like javascript:/vbscript: slipped into the value
// itself. Everything this app generates is a data:/blob:/http(s): URL — if a
// stored record has anything else, don't render it as a link at all.
function safeMediaUrl(url){
  const u = String(url||'').trim();
  if(/^(data:|blob:|https?:)/i.test(u)) return u;
  return '';
}

/* ============================================================
   MOBILE DASHBOARD NAV (admin + seller panels)
   On phones the sidebar becomes a slide-in drawer opened with the
   hamburger (☰) button. Overview shows first by default. Small
   ← / → arrows step to the previous/next section without opening
   the drawer.
============================================================ */
function openDashDrawer(backdropId){
  const backdrop = document.getElementById(backdropId); if(!backdrop) return;
  const side = backdrop.parentElement.querySelector('.dash-side'); if(!side) return;
  side.classList.add('open'); backdrop.classList.add('show');
}
function closeDashDrawer(backdropId){
  const backdrop = document.getElementById(backdropId); if(!backdrop) return;
  const side = backdrop.parentElement.querySelector('.dash-side'); if(!side) return;
  side.classList.remove('open'); backdrop.classList.remove('show');
}
function toggleDashDrawer(backdropId){
  const backdrop = document.getElementById(backdropId); if(!backdrop) return;
  const side = backdrop.parentElement.querySelector('.dash-side'); if(!side) return;
  side.classList.contains('open') ? closeDashDrawer(backdropId) : openDashDrawer(backdropId);
}
function updateDashMobileTitle(navId, titleId){
  const active = document.querySelector('#'+navId+' a.active');
  const titleEl = document.getElementById(titleId);
  if(active && titleEl) titleEl.textContent = active.dataset.label || active.textContent.trim();
}
function stepDashPanel(navId, dir){
  const links = Array.from(document.querySelectorAll('#'+navId+' a'));
  if(!links.length) return;
  let idx = links.findIndex(a=>a.classList.contains('active'));
  let next = idx + dir;
  if(next < 0) next = links.length - 1;
  if(next >= links.length) next = 0;
  links[next].click();
}
function setupDashMobileNav(navId, toggleBtnId, backdropId, prevBtnId, nextBtnId, titleId){
  const toggleBtn = document.getElementById(toggleBtnId);
  const backdrop = document.getElementById(backdropId);
  if(toggleBtn) toggleBtn.addEventListener('click', ()=> toggleDashDrawer(backdropId));
  if(backdrop) backdrop.addEventListener('click', ()=> closeDashDrawer(backdropId));
  const prevBtn = document.getElementById(prevBtnId);
  const nextBtn = document.getElementById(nextBtnId);
  if(prevBtn) prevBtn.addEventListener('click', ()=> stepDashPanel(navId, -1));
  if(nextBtn) nextBtn.addEventListener('click', ()=> stepDashPanel(navId, 1));
  updateDashMobileTitle(navId, titleId);
}
setupDashMobileNav('sellerNav','sellerNavToggleBtn','sellerNavBackdrop','sellerPanelPrevBtn','sellerPanelNextBtn','sellerPanelTitle');
setupDashMobileNav('adminNav','adminNavToggleBtn','adminNavBackdrop','adminPanelPrevBtn','adminPanelNextBtn','adminPanelTitle');
setupDashMobileNav('custNav','custNavToggleBtn','custNavBackdrop','custPanelPrevBtn','custPanelNextBtn','custPanelTitle');

/* ---- fixed bottom tab bar (mobile): mirrors clicks onto the real sidebar
   nav links so all existing panel-switch logic (badges, chat open, etc.)
   keeps working unchanged; "More" just opens the section drawer. ---- */
function syncBottomTabsActive(tabsId, panel){
  const tabs = document.getElementById(tabsId); if(!tabs) return;
  const links = Array.from(tabs.querySelectorAll('a[data-panel]'));
  const match = links.find(a=> a.dataset.panel===panel);
  links.forEach(a=> a.classList.remove('active'));
  if(match) match.classList.add('active');
  else { const more = tabs.querySelector('[data-panel="more"]'); if(more) more.classList.add('active'); }
}
function wireBottomTabs(tabsId, navId, backdropId){
  const tabs = document.getElementById(tabsId); if(!tabs) return;
  tabs.querySelectorAll('a[data-panel]').forEach(a=>{
    a.addEventListener('click', (e)=>{
      e.preventDefault();
      if(a.dataset.panel==='more'){ toggleDashDrawer(backdropId); return; }
      const target = document.querySelector('#'+navId+' [data-panel="'+a.dataset.panel+'"]');
      if(target) target.click();
    });
  });
}
wireBottomTabs('sellerBottomTabs','sellerNav','sellerNavBackdrop');
wireBottomTabs('adminBottomTabs','adminNav','adminNavBackdrop');
const adminPendingBannerBtn = document.getElementById('adminPendingBannerBtn');
if(adminPendingBannerBtn) adminPendingBannerBtn.addEventListener('click', ()=>{
  const el = document.querySelector('#adminNav [data-panel="adminSellers"]'); if(el) el.click();
});
// ---- failed admin login security banner: shows the most recent attempt(s)
// since it was last dismissed, with the device and (best-effort) country
// each one came from. Purely informational — the lockout itself already
// happened at the login form (see recordFailedAdminLogin / HWM_ADMIN_LOCK_MS).
function renderAdminSecurityBanner(){
  const bannerEl = document.getElementById('adminLoginWarnBanner');
  if(!bannerEl) return;
  const seenAt = Number(localStorage.getItem(HWM_ADMIN_ATTEMPTS_SEEN_KEY) || 0) || 0;
  const unseen = getAdminLoginAttempts().filter(a=> a.at > seenAt);
  if(!unseen.length){ bannerEl.style.display = 'none'; return; }
  bannerEl.style.display = 'flex';
  const latest = unseen[unseen.length-1];
  const country = latest.countryName ? `${flagEmoji(latest.countryCode)} ${latest.countryName}` : 'an unknown location';
  document.getElementById('adminLoginWarnText').textContent =
    unseen.length===1 ? 'Failed admin login attempt' : `${unseen.length} failed admin login attempts`;
  document.getElementById('adminLoginWarnSub').textContent =
    `A device (${latest.device}) from ${country} tried to log in to the admin panel and failed — ${fmtDateTime(latest.at)}.`;
}
const adminLoginWarnDismissBtn = document.getElementById('adminLoginWarnDismissBtn');
if(adminLoginWarnDismissBtn) adminLoginWarnDismissBtn.addEventListener('click', ()=>{
  dismissAdminLoginWarning();
  renderAdminSecurityBanner();
});

/* ============================================================
   WHATSAPP-STYLE TOAST NOTIFICATIONS
   Used for: new chat messages (admin <-> seller/customer) and new
   orders assigned to a seller. Appears top-of-screen, works on
   mobile and desktop, auto-dismisses, tap to jump to the thread.
============================================================ */
function ensureToastStack(){
  let stack = document.getElementById('waToastStack');
  if(!stack){ stack = document.createElement('div'); stack.id = 'waToastStack'; stack.className = 'wa-toast-stack'; document.body.appendChild(stack); }
  return stack;
}
function showWaToast(opts){
  const stack = ensureToastStack();
  const el = document.createElement('div');
  el.className = 'wa-toast';
  el.innerHTML = `<div class="wa-ic">${opts.icon||'💬'}</div>
    <div class="wa-body">
      <div class="wa-title">${escapeHtml(opts.title||'')}<small>now</small></div>
      <div class="wa-msg">${escapeHtml(opts.message||'')}</div>
    </div>`;
  el.addEventListener('click', ()=>{ if(opts.onClick) opts.onClick(); dismissWaToast(el); });
  stack.appendChild(el);
  while(stack.children.length > 3) stack.removeChild(stack.firstElementChild);
  setTimeout(()=> dismissWaToast(el), 5500);
}
function dismissWaToast(el){
  if(!el || !el.parentNode) return;
  el.classList.add('out');
  setTimeout(()=>{ if(el.parentNode) el.parentNode.removeChild(el); }, 200);
}
/* ---- action toasts: friendly, non-blocking success/error/info confirmations
   for everyday add/remove/update actions across every panel — a nicer
   replacement for a plain alert() popup. Bottom-center, its own stack so it
   never collides with the chat wa-toast stack (top-center). */
function ensureActionToastStack(){
  let stack = document.getElementById('actToastStack');
  if(!stack){ stack = document.createElement('div'); stack.id = 'actToastStack'; stack.className = 'act-toast-stack'; document.body.appendChild(stack); }
  return stack;
}
function showActionToast(message, type){
  type = type || 'success';
  const stack = ensureActionToastStack();
  const el = document.createElement('div');
  el.className = 'act-toast' + (type!=='success' ? ' act-'+type : '');
  const icon = type==='error' ? '⚠️' : type==='info' ? 'ℹ️' : '✅';
  el.innerHTML = `<span class="act-ic">${icon}</span><span>${escapeHtml(message)}</span>`;
  stack.appendChild(el);
  while(stack.children.length > 3) stack.removeChild(stack.firstElementChild);
  setTimeout(()=>{
    el.classList.add('out');
    setTimeout(()=>{ if(el.parentNode) el.parentNode.removeChild(el); }, 200);
  }, 3400);
}
const chatToastSeenAt = {}; // key: convId -> lastMessageAt (ms) already toasted, so a listener firing on unrelated changes doesn't re-toast
// Seller: piggybacks on the same conversation-meta listener that drives the nav
// unread dot (ensureChatMetaWatched) — no separate polling needed.
function maybeToastForSellerThread(conv){
  if(!conv || !session || session.role!=='seller' || !currentSeller) return;
  if(conv.lastMessageSenderId===session.id) return; // our own message, not incoming
  const atMs = conv.lastMessageAt || 0;
  if(!atMs) return;
  const key = 'seller_'+currentSeller.id;
  if(chatToastSeenAt[key]===undefined){ chatToastSeenAt[key] = atMs; return; } // first snapshot on load — don't toast history
  if(atMs <= chatToastSeenAt[key]) return;
  chatToastSeenAt[key] = atMs;
  const sellerDashViewEl = document.getElementById('view-sellerdash');
  const sellerChatPanelEl = document.getElementById('panel-sellerChat');
  const onChatPanel = !!(sellerDashViewEl && sellerDashViewEl.classList.contains('active') && sellerChatPanelEl && sellerChatPanelEl.classList.contains('active'));
  playNotifSound(); renderNotifBell();
  if(!onChatPanel){
    showWaToast({icon:'💬', title:getStoreName()+' Support Team', message: conv.lastMessageText||'', onClick:()=>{
      routeTo('sellerdash', 'panel=sellerChat');
    }});
  }
}
// Admin: piggybacks on watchRecentConversations (ensureAdminConversationsWatched).
function maybeToastForAdminConversations(convs){
  if(!session || session.role!=='admin') return;
  convs.forEach(conv=>{
    if(conv.lastMessageSenderRole==='admin') return; // our own team's message
    const atMs = conv.lastMessageAt || 0;
    if(!atMs) return;
    if(chatToastSeenAt[conv.id]===undefined){ chatToastSeenAt[conv.id] = atMs; return; }
    if(atMs <= chatToastSeenAt[conv.id]) return;
    chatToastSeenAt[conv.id] = atMs;
    const {kind, ownerId, label} = threadLabelFor(conv.id);
    const supportPanelId = kind==='seller' ? 'adminSupportSeller' : 'adminSupportCustomer';
    const listElId = kind==='seller' ? 'admThreadListSeller' : 'admThreadListCustomer';
    const paneElId = kind==='seller' ? 'admChatPaneSeller' : 'admChatPaneCustomer';
    const adminDashViewEl = document.getElementById('view-admindash');
    const adminMsgPanelEl = document.getElementById('panel-'+supportPanelId);
    const onMsgPanel = !!(adminDashViewEl && adminDashViewEl.classList.contains('active') && adminMsgPanelEl && adminMsgPanelEl.classList.contains('active'));
    playNotifSound(); renderNotifBell();
    if(!onMsgPanel){
      showWaToast({icon:'💬', title: label, message: conv.lastMessageText||'', onClick:()=>{
        // Already on admin.html — open the thread inline. From anywhere else,
        // there's no live admin dashboard DOM to click into, so just navigate
        // there with the right Support panel selected (the specific thread
        // isn't preserved across that jump, same tradeoff as the seller/
        // customer equivalents of this toast).
        if(document.body.dataset.page==='admindash'){
          const navEl = document.querySelector('#view-admindash .dash-nav [data-panel="'+supportPanelId+'"]'); if(navEl) navEl.click();
          setTimeout(()=>{
            adminActiveThread = {kind, ownerId};
            markThreadRead(kind, ownerId, 'admin');
            renderAdminThreadList(kind, listElId, paneElId);
            openChatPanel(paneElId, kind, ownerId, 'admin');
          }, 30);
        } else {
          routeTo('admindash', 'panel='+supportPanelId);
        }
      }});
    }
  });
}

/* ============================================================
   SELLER ORDER NOTIFICATIONS — now created server-side, inside the
   assignOrderToSeller Cloud Function (functions/index.js), via the same
   notifications collection everything else uses. sendOrderNotifToSeller /
   sellerOrderNotifs / checkSellerOrderToasts (which wrote to the blocked
   "ordernotif" prefix) are gone; see renderSellerNotifBell above for the
   live read side, and sellerToastWatcher below for the toast-on-arrival UX.
============================================================ */
let sellerToastedIds = new Set();
// Every notification type a seller can receive plays the same sound + toast on
// arrival — not just order assignments — so nothing shows up silently.
const SELLER_NOTIF_TOAST_META = {
  order_assigned: { icon:'📦', title:'New order assigned!', panel:'sellerOrders' },
  wallet_adjustment: { icon:'💰', title:'Wallet updated', panel:'sellerWallet' },
};
function sellerToastWatcher(items){
  if(!(session && session.role==='seller' && currentSeller)) return;
  items.filter(n=> !n.read && !sellerToastedIds.has(n.id)).forEach(n=>{
    sellerToastedIds.add(n.id);
    const meta = SELLER_NOTIF_TOAST_META[n.type] || { icon:'🔔', title:'New notification', panel:'sellerOverview' };
    playNotifSound();
    showWaToast({icon:meta.icon, title:meta.title, message:n.message, onClick:()=>{
      routeTo('sellerdash', 'panel='+encodeURIComponent(meta.panel));
    }});
  });
}

/* ============================================================
   NOTIFICATION BELL (header) + SOUND + SELLER "LAST SEEN"
   - A persistent bell icon lives in the header for both the admin
     and the seller, showing an unread badge and a WhatsApp-style
     dropdown of recent messages / new orders (separate from the
     auto-dismissing toast popups above, which still fire too).
   - A short two-tone chime plays whenever a new message/order
     notification arrives, in addition to the toast + bell badge.
   - Sellers silently "check in" every few seconds while they have
     the store open in their browser, so the admin's Sellers table
     can show a live "Online now" / "last seen Xm ago" status.
============================================================ */
let audioCtx = null;
function playNotifSound(){
  try{
    if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended'){ audioCtx.resume(); }
    const now = audioCtx.currentTime;
    [[0,880],[0.14,1046.5]].forEach(([delay,freq])=>{
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now+delay);
      gain.gain.linearRampToValueAtTime(0.16, now+delay+0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now+delay+0.13);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now+delay); osc.stop(now+delay+0.15);
    });
  }catch(e){ /* audio unavailable — fail silently */ }
}
// Browsers block audio until a user gesture; this quietly unlocks it on first click/tap.
document.addEventListener('click', ()=>{ if(audioCtx && audioCtx.state==='suspended') audioCtx.resume(); }, {once:true});

function timeAgo(ts){
  if(!ts) return 'Never';
  const s = Math.floor((Date.now()-ts)/1000);
  if(s<15) return 'Just now';
  if(s<60) return s+'s ago';
  const m = Math.floor(s/60); if(m<60) return m+'m ago';
  const h = Math.floor(m/60); if(h<24) return h+'h ago';
  const d = Math.floor(h/24); if(d<7) return d+'d ago';
  return new Date(ts).toLocaleDateString();
}
function isOnlineRecently(ts){ return !!ts && (Date.now()-ts) < 60000; }

function sellerHeartbeat(){
  if(!(session && session.role==='seller')) return;
  const sv = S.get(session.id); if(!sv) return;
  sv.lastSeen = Date.now();
  S.set(session.id, sv);
  currentSeller = sv;
}

/* ---- customer presence + IP-based country (so admin's live chat can show
   "this buyer is on the store right now, from <country>") ----
   Country comes from a one-time, best-effort lookup against a free public
   IP-geolocation API — this is a demo running purely client-side with no
   server of its own, so there's no way to read a visitor's real IP from our
   own backend; if the lookup fails or is blocked (offline, ad-blocker, no
   network), we just skip the flag rather than guess. */
let geoLookupStarted = false;
let detectedGeo = null; // {code:'US', name:'United States'} once resolved
function flagEmoji(countryCode){
  const code = String(countryCode||'').trim().toUpperCase();
  if(!/^[A-Z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(...[...code].map(ch=> 0x1F1E6 + (ch.charCodeAt(0)-65)));
}
function ensureGeoLookup(){
  if(geoLookupStarted) return;
  geoLookupStarted = true;
  fetch('https://get.geojs.io/v1/ip/geo.json')
    .then(r=> r.ok ? r.json() : null)
    .then(data=>{
      if(!data || !data.country_code) return;
      detectedGeo = { code: data.country_code, name: data.country || data.country_code };
      stampGeoOnCurrentCustomer();
    })
    .catch(()=>{ /* offline / blocked — no flag, no error shown to the shopper */ });
}
function stampGeoOnCurrentCustomer(){
  // A pending/rejected/frozen seller is signed in with session.role:'customer'
  // under the hood (see authLogin) purely so they can reach Seller Support —
  // that's not a real shopper, so it must never get buyer presence/geo data
  // stamped onto its own account record. isSellerAccount() is the real test.
  if(!detectedGeo || !(session && session.role==='customer') || isSellerAccount()) return;
  const c = S.get(session.id); if(!c) return;
  if(c.geoCountry===detectedGeo.code) return; // already stamped, avoid a needless write
  c.geoCountry = detectedGeo.code;
  c.geoCountryName = detectedGeo.name;
  S.set(session.id, c);
}
function customerHeartbeat(){
  if(!(session && session.role==='customer') || isSellerAccount()) return;
  const c = S.get(session.id); if(!c) return;
  c.lastSeen = Date.now();
  if(detectedGeo){ c.geoCountry = detectedGeo.code; c.geoCountryName = detectedGeo.name; }
  S.set(session.id, c);
  ensureGeoLookup();
}

/* ---- security hardening: role guard for admin-only UI actions ----
   The admin panel's buttons live in the DOM the whole time (every panel does,
   this is a single-page app that just toggles which one is visible), so
   hiding a button from a seller/customer's *view* never stopped it from
   being reachable via the browser console. Every mutating admin action below
   checks this first — real enforcement for a shared backend still belongs
   server-side (same as the HWM_requireAdmin() calls in src/localdb.js), but
   this closes the client-side hole today, which matters most for exactly the
   thing sellers were just told they can no longer do: edit product data. */
function requireAdminUi(actionLabel){
  if(!(session && session.role==='admin')){
    console.warn('Blocked admin-only action ('+(actionLabel||'unknown')+') — no admin session.');
    return false;
  }
  return true;
}

function notifBellHtml(){
  return `<div class="notif-bell-wrap" id="notifBellWrap">
    <button class="notif-bell-btn" id="notifBellBtn" type="button" aria-label="Notifications">🔔<span class="notif-bell-badge" id="notifBellBadge" style="display:none;">0</span></button>
    <div class="notif-backdrop" id="notifBackdrop"></div>
    <div class="notif-dropdown" id="notifDropdown"></div>
  </div>`;
}
function closeNotifDropdown(){
  const dd = document.getElementById('notifDropdown');
  const backdrop = document.getElementById('notifBackdrop');
  if(dd) dd.classList.remove('open');
  if(backdrop) backdrop.classList.remove('show');
}
// BUG FIX: bindNotifBell() runs again every time the header re-renders (login,
// logout, signup, admin-gate — see renderTopbar()/showAdminGateOrDash()). The
// bell button/dropdown are freshly recreated markup each time, so binding
// clicks directly to them was already safe, but the old code also added a
// brand new `document`-level "click outside closes the dropdown" listener on
// every single call — and a document-level listener is never garbage
// collected just because the elements it closed over got replaced. Over a
// session with several logins/logouts (easy to hit while testing 3 different
// demo roles) this accumulated one permanent duplicate listener per cycle,
// each one doing wasted work on every click anywhere on the site forever.
// Fixed by registering that one listener exactly once for the page's
// lifetime, and having it look up the *current* bell/dropdown by id each time
// it fires instead of closing over whichever pair existed when it was bound.
let notifBellOutsideClickBound = false;
function bindNotifBell(){
  const btn = document.getElementById('notifBellBtn');
  const dd = document.getElementById('notifDropdown');
  const backdrop = document.getElementById('notifBackdrop');
  if(!btn || !dd) return;
  btn.addEventListener('click', (e)=>{
    e.stopPropagation();
    const willOpen = !dd.classList.contains('open');
    if(willOpen){
      // Mobile: anchor the sheet to the header's actual bottom edge (its height
      // differs between the storefront and a dashboard's colored mobile header)
      // instead of a fixed guess, so it always starts right below the header —
      // never mid-way through the sticky stepper bar underneath it.
      const header = document.querySelector('header.site');
      if(header) document.documentElement.style.setProperty('--notif-dd-top', (header.getBoundingClientRect().bottom + 8) + 'px');
      renderNotifBell();
    }
    dd.classList.toggle('open', willOpen);
    if(backdrop) backdrop.classList.toggle('show', willOpen);
  });
  if(backdrop) backdrop.addEventListener('click', closeNotifDropdown);
  if(!notifBellOutsideClickBound){
    notifBellOutsideClickBound = true;
    document.addEventListener('click', (e)=>{
      const curDd = document.getElementById('notifDropdown');
      const curBtn = document.getElementById('notifBellBtn');
      if(curDd && curDd.classList.contains('open') && !curDd.contains(e.target) && e.target!==curBtn) closeNotifDropdown();
    });
  }
}
function notifItemsHtml(items, emptyText){
  return `<div class="notif-dd-head">Notifications</div>` + (items.length ? items.map(i=>`
    <div class="notif-item ${i.unread?'unread':''}" data-notifidx="${i._idx}">
      <div class="notif-ic">${i.icon}</div>
      <div class="notif-body"><b>${escapeHtml(i.title)}</b><p>${escapeHtml(i.message)}</p><span>${timeAgo(i.at)}</span></div>
      ${i.unread?'<span class="unread-dot"></span>':''}
    </div>`).join('') : `<div class="notif-empty">${emptyText}</div>`);
}
function getAdminNotifItems(){
  const myUid = session ? session.id : null;
  return adminConversationsCache.filter(c=>c.lastMessageAt).map(conv=>{
    const parts = (conv.id||'').split('_');
    const kind = parts[0], ownerId = parts.slice(1).join('_');
    return {
      icon: kind==='seller' ? '🧑\u200d💼' : '🧑',
      kind, ownerId,
      title: partyDisplayName(kind, ownerId),
      message: conv.lastMessageText || '',
      at: conv.lastMessageAt || Date.now(),
      unread: myUid ? ChatSvc.conversationHasUnreadFor(conv, myUid) : false,
    };
  }).sort((a,b)=>b.at-a.at).slice(0,12);
}
function renderAdminNotifBell(){
  const badge = document.getElementById('notifBellBadge');
  const dd = document.getElementById('notifDropdown');
  const wrap = document.getElementById('notifBellWrap');
  if(!badge || !dd || !wrap) return;
  const items = getAdminNotifItems();
  items.forEach((it,i)=> it._idx = i);
  const unreadCount = items.filter(i=>i.unread).length;
  badge.style.display = unreadCount ? 'flex' : 'none';
  badge.textContent = unreadCount>9 ? '9+' : String(unreadCount);
  wrap.classList.toggle('has-unread', !!unreadCount);
  dd.innerHTML = notifItemsHtml(items, 'No conversations yet.');
  dd.querySelectorAll('[data-notifidx]').forEach(el=> el.addEventListener('click', ()=>{
    const it = items[parseInt(el.dataset.notifidx,10)]; if(!it) return;
    dd.classList.remove('open');
    const supportPanelId = it.kind==='seller' ? 'adminSupportSeller' : 'adminSupportCustomer';
    const listElId = it.kind==='seller' ? 'admThreadListSeller' : 'admThreadListCustomer';
    const paneElId = it.kind==='seller' ? 'admChatPaneSeller' : 'admChatPaneCustomer';
    const navEl = document.querySelector('#view-admindash .dash-nav [data-panel="'+supportPanelId+'"]'); if(navEl) navEl.click();
    setTimeout(()=>{
      adminActiveThread = {kind:it.kind, ownerId:it.ownerId};
      markThreadRead(it.kind, it.ownerId, 'admin');
      renderAdminThreadList(it.kind, listElId, paneElId); renderAdminMessagesDot();
      openChatPanel(paneElId, it.kind, it.ownerId, 'admin');
      renderAdminNotifBell();
    }, 30);
  }));
}
let sellerNotifsCache = []; // kept live by watchMyNotificationsSvc once a seller session starts
let sellerNotifsUnsub = null;
let sellerNotifsWatchedFor = null; // seller id the live subscription above actually belongs to
function ensureSellerNotifsWatched(){
  if(!currentSeller) return;
  if(sellerNotifsUnsub && sellerNotifsWatchedFor===currentSeller.id) return;
  // BUG FIX: the old guard was just `if(sellerNotifsUnsub) return`, so once any
  // seller had subscribed, no other seller ever could — logging out and back in
  // as a *different* seller in the same tab (e.g. switching between the two demo
  // seller logins) kept delivering the first seller's notifications/order badges
  // forever, since the closure above still only ever asked for that first
  // seller's id. Tear down the previous subscription and reset its caches before
  // starting a fresh one whenever the signed-in seller has actually changed.
  if(sellerNotifsUnsub) sellerNotifsUnsub();
  sellerNotifsCache = [];
  sellerToastedIds = new Set();
  sellerNotifsWatchedFor = currentSeller.id;
  sellerNotifsUnsub = watchMyNotificationsSvc(currentSeller.id, (items)=>{
    sellerNotifsCache = items;
    sellerToastWatcher(items);
    renderSellerNotifBell();
    renderSellerNavBadges();
  });
}
// Order-assignment notifications for the "Orders" nav badge — a thin filter
// over the same live notifications cache the bell dropdown uses.
function sellerOrderNotifs(sellerId){
  ensureSellerNotifsWatched();
  return sellerNotifsCache.filter(n=> n.type==='order_assigned');
}
function markSellerOrderNotifsRead(){
  if(!currentSeller) return;
  sellerOrderNotifs(currentSeller.id).filter(n=>!n.read).forEach(n=> markNotificationReadSvc(n.id));
}
// Used when admin creates + sends an order directly to a seller (outside the
// normal assignOrderToSellerSvc path — see #admCreateOrderBtn).
function sendOrderNotifToSeller(sellerId, orderId, message){
  const notifId = uid('notif');
  S.set(notifId, { id: notifId, userId: sellerId, type:'order_assigned', message, read:false, createdAt: Date.now() });
}
function renderSellerNotifBell(){
  if(!currentSeller) return;
  ensureSellerNotifsWatched();
  const badge = document.getElementById('notifBellBadge');
  const dd = document.getElementById('notifDropdown');
  const wrap = document.getElementById('notifBellWrap');
  if(!badge || !dd || !wrap) return;
  const convId = chatConversationId('seller', currentSeller.id);
  const conv = chatMetaCache[convId];
  const items = [];
  if(conv && conv.lastMessageAt){
    items.push({icon:'💬', type:'chat', title:getStoreName()+' Support Team', message: conv.lastMessageText||'', at: conv.lastMessageAt || Date.now(), unread: threadHasUnreadFor('seller', currentSeller.id, 'party')});
  }
  sellerNotifsCache.forEach(n=> items.push({
    icon: n.type==='order_assigned' ? '📦' : n.type==='wallet_adjustment' ? '💰' : '🔔',
    type: n.type==='order_assigned' ? 'order' : 'general',
    notifId: n.id,
    title: n.type==='order_assigned' ? 'New order assigned' : n.type,
    message: n.message,
    at: n.createdAt || Date.now(),
    unread: !n.read,
  }));
  items.sort((a,b)=>b.at-a.at);
  const trimmed = items.slice(0,12);
  trimmed.forEach((it,i)=> it._idx = i);
  const unreadCount = trimmed.filter(i=>i.unread).length;
  badge.style.display = unreadCount ? 'flex' : 'none';
  badge.textContent = unreadCount>9 ? '9+' : String(unreadCount);
  wrap.classList.toggle('has-unread', !!unreadCount);
  dd.innerHTML = notifItemsHtml(trimmed, 'No notifications yet.');
  dd.querySelectorAll('[data-notifidx]').forEach(el=> el.addEventListener('click', ()=>{
    const it = trimmed[parseInt(el.dataset.notifidx,10)]; if(!it) return;
    dd.classList.remove('open');
    if(it.notifId) markNotificationReadSvc(it.notifId).catch(()=>{});
    const panel = it.type==='order' ? 'sellerOrders' : it.type==='chat' ? 'sellerChat' : 'sellerOrders';
    if(it.type==='chat' && currentSeller) markThreadRead('seller', currentSeller.id, 'party');
    routeTo('sellerdash', 'panel='+encodeURIComponent(panel));
  }));
}
function renderNotifBell(){
  if(session && session.role==='admin') renderAdminNotifBell();
  else if(session && session.role==='seller') renderSellerNotifBell();
}

/* ============================================================
   ADMIN GATE (separate hash-based route: yourfile.html#admin)

   No admin password ships with this app anymore — the first person to open
   #admin on a fresh store (empty admin_creds) gets a one-time "create admin
   account" form instead of a login form (see setupAdminSvc in
   src/localdb.js). After that, #admin always shows the normal login form.

   LOCKOUT: this is still a plain client-side form, so it can't stop someone
   with devtools open from bypassing it entirely (no static frontend can —
   real protection needs a server, which is what wiring this up to Firebase
   Auth + security rules will give it). What it CAN stop is casual/scripted
   brute-forcing of the visible login form: 3 wrong passwords in a row locks
   the form for 30 minutes, tracked in localStorage so it survives a reload.
============================================================ */
const HWM_ADMIN_LOCK_KEY = 'hwm_admin_login_lock';
const HWM_ADMIN_MAX_ATTEMPTS = 3;
const HWM_ADMIN_LOCK_MS = 30*60*1000;
// Same brute-force throttle as the admin gate above, generalized to per-account
// (per-email) lockout for the seller and customer login forms — a stranger
// hammering one shopper's password shouldn't get unlimited free guesses either.
const HWM_LOGIN_MAX_ATTEMPTS = 5;
const HWM_LOGIN_LOCK_MS = 5*60*1000;
function loginLockKey(scope){ return 'hwm_login_lock::'+scope; }
function getLoginLock(scope){
  try{ return JSON.parse(localStorage.getItem(loginLockKey(scope))) || {count:0, lockedUntil:0}; }
  catch(e){ return {count:0, lockedUntil:0}; }
}
function setLoginLock(scope, state){ try{ localStorage.setItem(loginLockKey(scope), JSON.stringify(state)); }catch(e){} }
function recordFailedLogin(scope){
  const state = getLoginLock(scope);
  state.count = (state.count||0) + 1;
  if(state.count >= HWM_LOGIN_MAX_ATTEMPTS){ state.lockedUntil = Date.now() + HWM_LOGIN_LOCK_MS; state.count = 0; }
  setLoginLock(scope, state);
}
function clearLoginLock(scope){ setLoginLock(scope, {count:0, lockedUntil:0}); }
function loginLockRemaining(scope){
  const state = getLoginLock(scope);
  const remaining = (state.lockedUntil||0) - Date.now();
  if(remaining <= 0 && state.lockedUntil) clearLoginLock(scope);
  return Math.max(0, remaining);
}
function loginLockMsg(remaining){
  const mins = Math.ceil(remaining/60000);
  return `Too many failed attempts — try again in ${mins} minute${mins===1?'':'s'}.`;
}
function getAdminLoginLock(){
  try{ return JSON.parse(localStorage.getItem(HWM_ADMIN_LOCK_KEY)) || {count:0, lockedUntil:0}; }
  catch(e){ return {count:0, lockedUntil:0}; }
}
function setAdminLoginLock(state){ try{ localStorage.setItem(HWM_ADMIN_LOCK_KEY, JSON.stringify(state)); }catch(e){} }
function recordFailedAdminLogin(){
  const state = getAdminLoginLock();
  state.count = (state.count||0) + 1;
  if(state.count >= HWM_ADMIN_MAX_ATTEMPTS){ state.lockedUntil = Date.now() + HWM_ADMIN_LOCK_MS; state.count = 0; }
  setAdminLoginLock(state);
  logAdminLoginAttempt();
}
// ---- friendly "which device" label from the user agent — just enough to put
// a recognizable name in the security warning banner, not fingerprinting.
function getDeviceLabel(){
  const ua = navigator.userAgent || '';
  let os = 'Unknown device';
  if(/iPhone/i.test(ua)) os = 'iPhone';
  else if(/iPad/i.test(ua)) os = 'iPad';
  else if(/Android/i.test(ua)) os = 'Android device';
  else if(/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
  else if(/Windows/i.test(ua)) os = 'Windows PC';
  else if(/Linux/i.test(ua)) os = 'Linux PC';
  let browser = 'a browser';
  if(/Edg\//i.test(ua)) browser = 'Edge';
  else if(/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if(/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if(/CriOS/i.test(ua)) browser = 'Chrome';
  else if(/Firefox\//i.test(ua)) browser = 'Firefox';
  else if(/Safari\//i.test(ua)) browser = 'Safari';
  return browser + ' on ' + os;
}
// ---- failed-admin-login attempt log — capped history in localStorage, read
// by the admin Overview security banner (renderAdminSecurityBanner below) so
// the store owner can see which device/country tried and failed, not just
// that the form got locked.
const HWM_ADMIN_ATTEMPTS_KEY = 'hwm_admin_login_attempts';
const HWM_ADMIN_ATTEMPTS_SEEN_KEY = 'hwm_admin_login_attempts_seen_at';
function getAdminLoginAttempts(){
  try{ return JSON.parse(localStorage.getItem(HWM_ADMIN_ATTEMPTS_KEY)) || []; }
  catch(e){ return []; }
}
function logAdminLoginAttempt(){
  const list = getAdminLoginAttempts();
  list.push({
    at: Date.now(),
    device: getDeviceLabel(),
    countryCode: detectedGeo ? detectedGeo.code : null,
    countryName: detectedGeo ? detectedGeo.name : null,
  });
  while(list.length > 20) list.shift();
  try{ localStorage.setItem(HWM_ADMIN_ATTEMPTS_KEY, JSON.stringify(list)); }catch(e){}
}
function dismissAdminLoginWarning(){
  try{ localStorage.setItem(HWM_ADMIN_ATTEMPTS_SEEN_KEY, String(Date.now())); }catch(e){}
}
function clearAdminLoginLock(){ setAdminLoginLock({count:0, lockedUntil:0}); }
// Returns remaining lockout milliseconds (0 if not locked), clearing a stale lock as a side effect.
function adminLoginLockRemaining(){
  const state = getAdminLoginLock();
  const remaining = (state.lockedUntil||0) - Date.now();
  if(remaining <= 0 && state.lockedUntil) clearAdminLoginLock();
  return Math.max(0, remaining);
}
function showAdminGateOrDash(){
  // admin.html's own bootstrap (called from boot() — see initPage()): this
  // page always shows either the admin login/first-run-setup gate or the
  // dashboard itself, decided purely by whether an admin session exists —
  // there is no #admin hash trick to gate anymore, admin.html IS the admin
  // entry point now that it's a real, separately-linkable page.
  const appShellEl = document.getElementById('appShell');
  if(appShellEl) appShellEl.style.display = 'none';
  const adminGateEl = document.getElementById('adminGate');
  if(adminGateEl) adminGateEl.style.display = 'none';
  if(session && session.role==='admin'){
    const appShellShowEl = document.getElementById('appShell');
    if(appShellShowEl) appShellShowEl.style.display = 'block';
    renderAdminDash();
    applyPanelFromQuery('#view-admindash .dash-nav', new URLSearchParams(location.search));
    // restrict topbar so admin only sees admin controls when inside admin route
    const topbarActionsEl = document.getElementById('topbarActions');
    if(topbarActionsEl) topbarActionsEl.innerHTML = `${notifBellHtml()}<span class="pill pill-ghost">Admin Panel</span><button class="pill pill-solid" id="logoutBtn">Log out</button>`;
    bindNotifBell(); renderNotifBell();
    const logoutBtnEl = document.getElementById('logoutBtn');
    if(logoutBtnEl) logoutBtnEl.addEventListener('click', ()=>{ clearSession(); showAdminGateOrDash(); });
  } else {
    const adminGateFlexEl = document.getElementById('adminGate');
    if(adminGateFlexEl) adminGateFlexEl.style.display = 'flex';
    const gateMsgEl = document.getElementById('gateMsg');
    if(gateMsgEl) gateMsgEl.className = 'msg-box';
    const hasAdmin = !!S.get('admin_creds');
    const gateLoginBoxEl = document.getElementById('gateLoginBox');
    if(gateLoginBoxEl) gateLoginBoxEl.style.display = hasAdmin ? 'block' : 'none';
    const gateSetupBoxEl = document.getElementById('gateSetupBox');
    if(gateSetupBoxEl) gateSetupBoxEl.style.display = hasAdmin ? 'none' : 'block';
    const gateSubtitleEl = document.getElementById('gateSubtitle');
    if(gateSubtitleEl) gateSubtitleEl.textContent = hasAdmin ? 'Admin control panel access' : 'First-time setup — create the admin account';
    if(hasAdmin) renderAdminLoginLockState();
    // Best-effort — so a device/country is already known by the time a failed
    // attempt on this visit gets logged (see logAdminLoginAttempt above).
    ensureGeoLookup();
  }
}
function renderAdminLoginLockState(){
  const remaining = adminLoginLockRemaining();
  const btn = document.getElementById('gateLoginBtn');
  if(!btn) return;
  if(remaining > 0){
    btn.disabled = true;
    showMsg('gateMsg', `Too many failed attempts — try again in ${Math.ceil(remaining/60000)} minute${Math.ceil(remaining/60000)===1?'':'s'}.`, 'error');
    setTimeout(renderAdminLoginLockState, Math.min(remaining, 15000));
  } else {
    btn.disabled = false;
  }
}
const gateLoginBtnEl = document.getElementById('gateLoginBtn');
if(gateLoginBtnEl) gateLoginBtnEl.addEventListener('click', async ()=>{
  if(adminLoginLockRemaining() > 0){ renderAdminLoginLockState(); return; }
  const u = document.getElementById('gateUser').value.trim(); // now treated as email
  const p = document.getElementById('gatePass').value;
  const btn = document.getElementById('gateLoginBtn');
  btn.disabled = true;
  try{
    await authLogin({ email: u, password: p });
  }catch(e){
    recordFailedAdminLogin();
    const remaining = adminLoginLockRemaining();
    if(remaining > 0) renderAdminLoginLockState();
    else { showMsg('gateMsg', authErrorMessage(e), 'error'); btn.disabled = false; }
    return;
  }
  if(getCurrentRole()!=='admin'){
    recordFailedAdminLogin();
    const remaining = adminLoginLockRemaining();
    await authLogout();
    if(remaining > 0) renderAdminLoginLockState();
    else { showMsg('gateMsg','This account does not have admin access.','error'); btn.disabled = false; }
    return;
  }
  clearAdminLoginLock();
  showAdminGateOrDash();
  btn.disabled = false;
});
const gateSetupBtnEl = document.getElementById('gateSetupBtn');
if(gateSetupBtnEl) gateSetupBtnEl.addEventListener('click', async ()=>{
  const username = document.getElementById('gateSetupUser').value.trim();
  const pass = document.getElementById('gateSetupPass').value;
  const pass2 = document.getElementById('gateSetupPass2').value;
  const btn = document.getElementById('gateSetupBtn');
  if(pass !== pass2){ showMsg('gateMsg','Passwords don\'t match.','error'); return; }
  btn.disabled = true;
  try{
    await setupAdminSvc({ username, password: pass });
  }catch(e){
    showMsg('gateMsg', e.message || 'Could not create the admin account.', 'error');
    btn.disabled = false;
    return;
  }
  showAdminGateOrDash();
  btn.disabled = false;
});

/* ============================================================
   BOOT
   Every page loads this same legacy-ui.js. <body data-page="…"> (one of
   the PAGE_URLS keys, set per-page in each .html file) says which page
   this actually is; initPage() reads that plus whatever handoff data the
   previous page left in location.search (see showView() above) and
   renders just that page's own content. admin.html is the one page that
   doesn't go through initPage() at all — it always runs its own login-
   gate-or-dashboard split instead (see showAdminGateOrDash()).
============================================================ */
function applyPanelFromQuery(navScopeSelector, qs){
  // Reproduces "land directly on a specific dashboard panel", e.g. a chat
  // notification linking straight to the Chat panel — by simulating a
  // click on that panel's own nav link, the same way a person would get
  // there, rather than duplicating each dashboard's panel-switch logic.
  const panel = qs.get('panel');
  if(!panel) return;
  const el = document.querySelector(navScopeSelector+' [data-panel="'+panel+'"]');
  if(el) el.click();
}
function initPage(page){
  const qs = new URLSearchParams(location.search);
  if(page==='home') renderHome();
  else if(page==='shop'){
    if(qs.get('price')) shopSelectedPriceRange = qs.get('price');
    renderShop();
    const catSel = document.getElementById('shopCatFilter');
    if(catSel && qs.get('cat')) catSel.value = qs.get('cat');
    const searchInp = document.getElementById('shopSearch');
    if(searchInp && qs.get('q')) searchInp.value = qs.get('q');
    if(qs.get('cat') || qs.get('q')) filterShop();
  }
  else if(page==='product') renderProductPage(qs.get('id'));
  else if(page==='cart') renderCart();
  else if(page==='checkout'){
    // Reachable only via the Checkout button in the old SPA (which gated on
    // session there); now that it's a real, directly-loadable URL, a guest
    // could otherwise land here straight from a bookmark or the address bar.
    if(!session || session.role!=='customer'){ showView('auth', 'tab=customer'); return; }
    renderCheckout();
  }
  else if(page==='ordersuccess'){ const idEl = document.getElementById('successOrderId'); if(idEl) idEl.textContent = qs.get('orderId') || ''; }
  else if(page==='track') renderTrack();
  else if(page==='custdash'){
    if(!session || session.role!=='customer'){ showView('auth', 'tab=customer'); return; }
    renderCustDash(); applyPanelFromQuery('#view-custdash', qs);
  }
  else if(page==='sellerdash'){
    // A pending/rejected/frozen seller has session.role:'customer' under the
    // hood (see authLogin) — only isSellerAccount() correctly recognizes
    // them as a real seller who should reach this page (renderSellerDash()
    // itself decides whether to show the blocked banner or the full dash).
    // A literal session.role!=='seller' check here would wrongly bounce a
    // non-verified-but-real seller straight back to the login page.
    if(!session || !isSellerAccount()){ showView('auth', 'tab=seller'); return; }
    renderSellerDash(); applyPanelFromQuery('#sellerNav', qs);
  }
  else if(page==='auth') setAuthTab(qs.get('tab')==='seller' ? 'seller' : 'customer');
  // sellinfo, sellersuccess, contact, about, terms, privacy are static content — nothing to initialize.
}
async function boot(){
  // Everything this store needs — catalog, a verified demo seller, a demo
  // customer, admin credentials, a few sample orders — lives in this
  // browser's own localStorage. seedIfEmpty() fills it in once per browser
  // (or after a CATALOG_VERSION bump); nothing here ever calls a server.
  seedIfEmpty();
  removeSeedDemoConversation();
  fixStaleSellerAutoGreetings();
  const cloudLoadingScreenEl = document.getElementById('cloudLoadingScreen');
  if(cloudLoadingScreenEl) cloudLoadingScreenEl.style.display = 'none';
  applyStoreName();
  applyColorScheme();
  applyStoreContact();
  renderCatNavRow();
  renderFooterCategories();
  ensureGeoLookup();
  const page = document.body.dataset.page || 'home';
  if(page==='admindash'){
    showAdminGateOrDash();
  } else {
    renderTopbar();
    initPage(page);
  }
  window.__hwmRerender = ()=>{ refreshCurrentViewFromCloud(); };
}
function refreshCurrentViewFromCloud(){
  try{
    const page = document.body.dataset.page;
    if(session && session.role==='admin' && page==='admindash') renderAdminDash();
    else if(session && isSellerAccount() && page==='sellerdash') renderSellerDash();
    else if(page==='home') renderHome();
  }catch(e){ /* view not ready yet — ignore */ }
}
boot();
