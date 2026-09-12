# Hagjir

A fully static, zero-build, zero-account demo marketplace for wood/furniture —
three roles (customer, seller, admin), seller verification, wallet/credit
score, order assignment, and live-feeling chat/support, all running entirely
in your browser. No `npm install`, no Firebase project, no server, no
signup/API keys of any kind.

## How to run it

This is a genuine multi-page website — every screen (Home, Shop, Product,
Cart, Checkout, Track Order, Sell With Us, Login/Register, My Account,
Seller Dashboard, Admin Panel, Contact, About, Terms, Privacy) is its own
real, separately-linkable `.html` file at the project root, not one big
single-page app. There's no build step, no bundler, and no backend of any
kind — it's plain HTML/CSS/JS you can host anywhere static files are served
(or open straight from disk).

Any of these work:

- **Just open it.** Double-click `index.html` — it works directly from
  `file://`, no server needed (this app uses plain `<script>` tags, not ES
  modules, specifically so that works). Every other page (`shop.html`,
  `cart.html`, `admin.html`, etc.) opens the same way — you can bookmark,
  refresh, or share a direct link to any one of them.
- **Or serve it** (identical behavior, some browsers are pickier about
  `file://`):
  ```bash
  cd heritagewoodmarket
  python3 -m http.server 8080
  ```
  then open http://localhost:8080/.
- **Or deploy it as-is** to any static host (GitHub Pages, Netlify, S3, a
  plain nginx `root`, …) — upload the folder, point the host at
  `index.html`, done. No server-side runtime, no environment variables, no
  database to provision.

That's it. There's nothing to install and nothing to configure.

## What changed from the previous version

This app used to run on Firebase (Auth + Firestore + Cloud Functions +
Storage) and needed a real Firebase project, environment variables, and
`npm install` + a build step to run at all — which meant the delivered zip
just didn't open for anyone who tried to double-click `index.html`.

It's now backed entirely by **`src/localdb.js`**, a small localStorage
"database" (flat key/value store, the same shape this app's data layer has
always had) that replaces every Firebase call with an equivalent local one —
signup/login, checkout with server-side-style stock/price checks, order
status transitions, wallet crediting, withdrawals, seller verification, and
chat, all still going through the same call sites `src/legacy-ui.js` always
used. The reskinned visual theme, dashboard layout (KPI cards, credit-score
hero, donut chart, WhatsApp-style chat bubbles), branding, copy, and product
catalog are all unchanged.

Because everything lives in **your browser's own localStorage**, this is a
single-visitor demo, the same trust model as any other pure front-end demo
store: there's no second party for one browser tab to defraud, so writes
that used to require a Cloud Function transaction (stock checks, wallet
crediting, seller verification) now just happen directly, synchronously, in
`src/localdb.js`. That's the one deliberate simplification — everything else
(referral codes, coupons, direct seller sales, admin-created orders, seller
deals) works end-to-end.

Data resets only if you clear your browser's site data for this page, or
open it in a different browser/profile — it's seeded fresh (99 products
across 8 categories, a verified demo seller, a pending demo seller, a demo
customer, a handful of sample orders in every status, and a sample support
chat) the first time it loads there.

## Demo logins

| Role | Email / username | Password |
|---|---|---|
| Seller (verified) | `tariq@heritagewood.demo` | `demo123` |
| Seller (pending — try verifying this one as admin) | `nadia@cedarcraft.demo` | `demo123` |
| Customer | `amara@buyer.demo` | `demo123` |

Or just sign up as a new customer or seller from the site itself — new
seller signups start "pending" until an admin verifies them.

**Admin has no default login.** Open `admin.html` — on a fresh store (nobody
has set one up yet) you'll get a one-time "create admin account" form
instead of a login form; whatever username/password you choose there
becomes the real admin login from then on. This replaces the old shipped
`admin` / `admin123` default, which is a bad idea to ship to a public repo
and a live deploy. See "Security notes" below.

## Security notes (read this before you deploy)

This pass hardened everything that's actually fixable in a pure static
frontend, and is honest below about what still needs a backend.

**What changed:**
- **No shipped admin password.** `admin.html` now shows a one-time "create
  admin account" form on a fresh store instead of a working default — see "Demo
  logins" above.
- **Login lockout.** 5 wrong admin-login attempts in a row locks the form
  for 5 minutes (tracked in `localStorage`, survives a reload).
- **Every admin-only or owner-only function checks who's calling, not just
  which screen called it.** Before this pass, several service functions in
  `src/localdb.js` (`assignOrderToSellerSvc`, `adminAdjustWalletSvc`,
  `approveWithdrawalSvc`, `callSetSellerVerification`,
  `listAllWithdrawalsSvc`, and a chat-send path that let a signed-in
  customer/seller send a message tagged as `admin`/"Support Team") only
  looked safe because the UI happened to call them from an admin-gated
  screen — calling them directly (open devtools, call the function by name)
  worked regardless of who was signed in. They all now check
  `session`/`role` themselves.
- **A seller's password is no longer shown to admin in plaintext** in the
  seller-detail panel.
- **XSS audit.** Every place a seller/customer-entered field (shop name,
  buyer name, chat text, uploaded images/ID docs, product icon text, chat
  attachment URLs) gets written into the page now goes through the existing
  `escapeHtml()` helper — a few spots didn't before, including one where a
  stray quote character in an admin-entered product icon could have broken
  out of an inline event-handler string.

**What this doesn't and can't do:** this is still a 100%-client-side app —
every function above, and the whole login flow, is fully visible and
editable from the browser's own devtools. Nothing that runs only in a
visitor's own browser can stop that visitor from reading their own
`localStorage` or typing `session = {role:'admin', id:'admin'}` directly
into the console. Right now that's not a real vulnerability, because
`localStorage` is per-browser — there's no shared backend yet, so every
visitor only ever has admin-level access to their *own* private, local copy
of the store, never anyone else's data. **Real enforcement — the kind that
matters once this store has real, shared, multi-visitor data — has to come
from a server.** That's exactly what wiring this up to Firebase (Auth +
Firestore Security Rules) will give it: the role checks added in this pass
were written to be a straight copy into that ruleset, not a replacement for
it. Until that's done, treat every role check in this codebase as UX, not
a security boundary.

## Mobile dashboard redesign (seller + admin)

On phones (≤900px), the Seller and Admin dashboards now feel like a native
app instead of a squeezed-down desktop layout:

- **Bold colored top bar** — the shared header takes on the purple brand
  gradient while a dashboard is open (storefront search/category rows tuck
  away), with a section-stepper strip right under it.
- **Banner callouts** — the seller Overview leads with a "✓ Verified seller"
  ribbon on the credit-score/rating card (or a status card for
  pending/frozen/rejected shops); the admin Overview leads with a "sellers
  awaiting approval" alert card that jumps straight to the Sellers panel.
- **Fixed bottom tab bar** — Overview / Orders / Products / Chat / More for
  sellers, Overview / Sellers / Orders / Messages / More for admins, with
  unread-badge dots and safe-area padding for notched phones. "More" opens
  the existing section drawer for every other panel (Wallet, Verification,
  Customers, Payouts, etc.).
- **Admin live chat, master/detail on mobile** — the 3-column desktop
  messages layout becomes a thread list first, then a full-screen chat with
  a "← Back" button, so the message box is never squeezed or hidden.

Desktop dashboards (>900px) are unchanged — everything above is scoped to
mobile-only CSS/JS.

## Light/dark theme

There's a sun/moon toggle button in the header topbar, next to the
cart/notification-bell icons — it's static markup outside the part of the
header that re-renders per screen, so it's present on every page: the
storefront, both auth screens, the seller dashboard, the admin dashboard,
and (as its own copy, top-right) the `#admin` login gate that has no shared
header at all. Clicking it flips the whole site between themes instantly.

- **How it works**: the color palette is entirely CSS custom properties on
  `:root` in `src/style.css`. A `:root[data-theme="dark"]`
  block right after it overrides every color-bearing token (backgrounds,
  text, borders, semantic success/warn/danger/info colors, shadows) for
  dark mode, so the rest of the ~1900-line stylesheet re-themes itself
  automatically — nothing else needed to change per-selector. Purple
  *brand-fill* tokens used by self-contained purple-gradient widgets (hero,
  buttons, KPI cards, the dashboard side-nav, footer, admin gate) are left
  alone, since they already carry white text and read fine on a dark page;
  a separate `--accent` token handles brand-purple *text* sitting on a
  neutral page surface (nav links, prices, icons) so it can lighten for
  dark mode without touching those purple-filled widgets.
- **Persistence**: the choice is saved to `localStorage` under
  `heritage_theme` (`"light"` or `"dark"`). A tiny inline `<script>` at the
  very top of `<body>` reads that key and stamps `data-theme` on `<html>`
  before the rest of the page renders, so there's no flash of the wrong
  theme on load or reload. If nothing is saved yet, the page instead
  follows the OS-level `prefers-color-scheme` media query (and keeps
  following it live if the OS setting changes) — the first explicit click
  on the toggle always overrides and persists from then on.

## Project layout

Every page below is a complete, standalone `.html` file — same shared
`<head>` (title + `src/style.css`), same header/footer, same two `<script>`
tags at the bottom, different body content:

| Page | File |
|---|---|
| Home / Showroom | `index.html` |
| Shop (all furniture) | `shop.html` |
| Product detail | `product.html` (`?id=...`) |
| Cart | `cart.html` |
| Checkout | `checkout.html` |
| Order confirmed | `order-success.html` (`?orderId=...`) |
| Track order | `track-order.html` |
| Sell With Us (marketing) | `sell-with-us.html` |
| Login / register (customer + seller) | `login.html` (`?tab=customer\|seller`) |
| Seller registered (success) | `seller-registered.html` |
| My Account (customer dashboard) | `account.html` |
| Seller Dashboard | `seller-dashboard.html` (`?panel=...`) |
| Admin Panel | `admin.html` (`?panel=...`) |
| Contact Us | `contact.html` |
| About Us | `about.html` |
| Terms of Service | `terms.html` |
| Privacy Policy | `privacy.html` |

Supporting files:

- `src/style.css` — the entire visual theme (previously an inline `<style>`
  block duplicated across every page); one shared stylesheet, linked from
  every page's `<head>`.
- `src/localdb.js` — the entire local data layer: auth, orders, wallet,
  notifications, chat, seller verification. Loaded first, on every page.
- `src/legacy-ui.js` — every screen's rendering + event wiring, plus the
  catalog/seed-data generator, plus the small router (`PAGE_URLS`,
  `showView()`/`routeTo()`, `initPage()`) that ties the pages together —
  see "How navigation works" below. Loaded second, on every page; talks
  only to the globals `src/localdb.js` defines (`S`, `getAll`, `authLogin`,
  `placeOrderSvc`, `ChatSvc`, etc.) — never to a server.
- `scripts/` — build-time helpers used to generate the pages above from a
  single source of truth (not needed to run the site, only to rebuild it
  after editing shared chrome or a view's markup): `extract_views.py` slices
  the original one-file layout into fragments, `assemble_pages.py` stitches
  those fragments into the 17 files listed above. Re-run
  `python3 scripts/assemble_pages.py` after changing anything in
  `scripts/_extracted/`.

### How navigation works

Every link/button that moves you between pages (nav bar, product cards,
"Add to cart", category tiles, dashboard side-nav, …) still calls the same
`showView(name)` / `routeTo(name)` functions this app has always used
internally — they just do a real `window.location.href = '<page>.html'`
now instead of toggling a `<div>`. Anything a page needs to know from
wherever the user came from (a product id, a search/category filter, an
order id to display, which dashboard panel to land on) travels as a normal
URL query string, e.g. `product.html?id=…`, `shop.html?cat=Sofas`,
`seller-dashboard.html?panel=sellerChat` — so every one of those states is
itself a real, bookmarkable, shareable URL, not something only reachable by
clicking through the app first. Everything else — cart contents, login
session, the whole product/order catalog — lives in this browser's
`localStorage` (see `src/localdb.js`), which every page reads fresh on
load, so it stays in sync as you move from page to page.

## Order status & seller wallet fix

The seller/admin order flow is: a customer's order starts **unassigned**,
admin **assigns** it to a seller (status becomes **pending** — this is what
the seller sees as "a new order came in"), the seller **pays the order's
actual amount out of their own wallet** to mark it **picked**, and every
status after that (**on-the-way**, **completed**, or **cancelled**) is
admin-only. That payment is a real escrow hold, not just a status label:

- **Marking an order picked now actually holds the money.** Previously,
  `sellerMarkPicked` only flipped the status — no funds ever left the
  seller's wallet for a normal (non-direct-sale) order, even though the
  dashboard's "Pending (held on picked orders)" wallet stat already assumed
  they had been. Picking an order now debits the order's full amount from
  the seller's `walletAvailable` (blocked with a clear "you need $X, you
  have $Y" error if their balance is too low), exactly like the existing
  "sell directly" feature already did.
- **Completing an order now pays back the right amount.** The wallet
  credit on completion used to be just the seller's 25% profit share — the
  money held at pick time was never returned, so every direct sale
  permanently drained the seller's wallet by its wholesale cost. Completion
  now releases the full held amount *plus* the profit share, matching what
  the "Pending" wallet stat always displayed.
- **Cancelling an order now refunds the seller.** If admin cancels an order
  after it's been picked, the money held from the seller's wallet is
  refunded in full (no profit, since no sale went through) instead of
  disappearing. This previously affected every cancelled "direct sale."
- **Direct-sell and admin-created orders now decrement real stock.** Both
  "seller sells directly from the warehouse" and "admin creates an order
  and sends it to a seller" skipped the stock check/decrement that normal
  checkout always runs, so warehouse quantities silently drifted from what
  had actually been sold, and either flow could be used to sell past zero
  stock with no warning. Both now decrement stock like a normal checkout,
  and admin-created orders are blocked with a clear message if the
  requested quantity exceeds what's left.

All of the above lives in `updateOrderStatusSvc` (`src/localdb.js`) and the
two order-creation handlers in `src/legacy-ui.js` (`confirmDirectSellBtn`,
`admCreateOrderBtn`) — nothing in the UI or the rest of the data model
needed to change.

## Latest polish pass

- **Mobile dashboard header**: the seller/admin dashboard header now stays
  on one row at narrow widths (390px and down to 360px) — the notification
  bell and theme toggle sit opposite the logo/store name instead of
  wrapping onto a second line, with the store name truncating gracefully
  if it's long.
- **KPI card coloring**: on the seller Overview and admin Overview, only
  the **Credit Score** and **Rating** cards (plus the existing Wallet card)
  keep the solid brinjal-purple fill. Every other KPI card (Total
  Products, Store Visitors, Profit Ratio, New/Pick/On-the-way/Completed
  orders, Sellers/Customers/Pending/Products/Orders totals on admin) is
  back to the neutral `var(--surface)` card style with a purple-tinted
  icon chip and purple accent number — see `.kpi` / `.kpi-credit` /
  `.kpi-rating` / `.kpi-wallet` in `src/style.css`.
- **Home page**: the old circular "Shop by department" tile row is gone
  (category browsing still lives in the header mega-nav and the footer).
  In its place, the bottom of the home page now has: a **Featured Brands**
  rail (workshop/partner name cards with scroll arrows), a **Shop by
  Price** chip row that jumps to the Shop page pre-filtered by price
  range (new `[data-shopprice]` delegated click handler, reusing the Shop
  page's existing price-band filter), a **What Shoppers Are Saying**
  testimonials grid, and a **newsletter signup banner** — all in the
  site's own brinjal/purple palette. The footer's old duplicate newsletter
  strip was folded into that one banner (plus a small "Connect With Us"
  social-icon row was added to the footer) so there's a single newsletter
  CTA on the page instead of two.
- **Motion & consistency**: extended the site's existing hover-lift/shadow
  pattern (`translateY(-4px) scale(1.012)` + `box-shadow` growth) to the
  new brand cards, price chips, and testimonial cards, and added
  transitions to rail arrows and footer links that didn't have them
  before. No new chart-SVG keyframe animation was added (donut/pie charts
  stay non-animated, per this project's known headless-Chromium
  regression), and everything new still respects the site's global
  `prefers-reduced-motion` override.

## Seller panel redesign — elevated purple + gold theme

- **Notification dropdown no longer overlaps the mobile dashboard header.**
  The bell dropdown (seller + admin) is now backed by a tap-to-dismiss
  backdrop and repositions itself under the real header height on phones.
  The actual root cause, though, was a CSS stacking-context bug: `header.site`
  is `position:sticky` with its own `z-index`, so everything nested inside it
  — including the dropdown, no matter how high its own `z-index` was — could
  never out-stack a sibling with a higher `z-index` (the mobile section
  stepper bar). Raising the header's own `z-index` above the stepper's fixed
  the dropdown everywhere it's used, on both roles' dashboards.
- **Wallet balance removed from the seller Overview.** It previously showed
  in two places on that screen (a KPI card and a mini "Store wallet"
  widget) — both are gone. Wallet balance now lives only in the dedicated
  Wallet panel, where sellers already go to request withdrawals.
- **"Boost your store" moved below the operational sections.** Overview now
  leads with the seller's actual numbers — Orders at a glance, Order
  pipeline, Recent orders — before the promotional deals row.
- **Orders are now individual cards, not a table**, on both the Overview's
  "Recent orders" and the full Orders tab, on mobile and desktop. Each card
  shows the order id, a colored status stripe, customer/region/date, the
  order total, the seller's 25% share in gold, and its own action button
  ("Mark picked" for pending orders, "View details" always).
- **A new elevated "3D" theme, scoped to the seller panel only** (every rule
  lives under `#view-sellerdash` in `src/style.css`, so the
  storefront, customer dashboard, and admin dashboard are untouched). It
  keeps the site's brinjal-purple brand identity but adds real depth —
  layered shadows, hover-lift, and a light pointer-only tilt on KPI cards —
  plus a new warm gold/amber accent (`--gold`, `--gold-dark`, `--depth-gold`
  custom properties, with light/dark-mode variants) reserved for money
  figures, the active nav item, and highlight accents. The Products/
  Warehouse tables and account/verification forms got the same section-head
  and card-elevation treatment for visual consistency across the whole
  panel. Everything still respects `prefers-reduced-motion`.

## Wallet cards, withdrawal notes, Support chat redesign & auto-replies

- **Wallet: Available and Pending are now two separate stat cards**, not one
  card with two inline numbers — `.wallet-stat-grid` / `.wallet-stat-card` in
  `index.html`, responsive on both desktop (side by side) and mobile (stacked
  full-width), on the seller Wallet panel. Available keeps the purple/gold
  "money" treatment; Pending gets its own warm gold-tinted card so the two
  are easy to tell apart at a glance.
- **Withdrawal requests can carry an optional Note.** A new `Note` textarea
  on the seller's "Request a withdrawal" form (nothing is required — it's
  purely optional context, e.g. "please use my usual account") is saved as
  `sellerNote` on the withdrawal record (`requestWithdrawalSvc` in
  `src/localdb.js`, capped at 300 chars) and shown as its own column on both
  the seller's own withdrawal history table and the admin Withdrawals panel.
- **Seller Support / Live Support chat redesigned** to a named-avatar +
  speech-bubble layout (round icon beside the bubble, a bold sender label
  above it, a small tail nub pointing at the avatar) in the site's own
  purple/gold theme — shared by `chatBubbleHtml()` in `src/legacy-ui.js`, so
  the seller's Support Chat, the admin's Live Support pane, and the customer
  support chat all read as one consistent, professionally themed component
  rather than three different-looking chat widgets.
- **Attach a file alongside a message, not instead of one.** Picking a file
  in the chat composer now stages it as a removable preview chip (thumbnail
  for images, a paperclip chip otherwise) instead of sending immediately
  with blank text — whatever's typed in the box is sent together with the
  attachment when Send is pressed, same as a real messaging app. The actual
  attachment size cap (`CHAT_ATTACHMENT_MAX_BYTES`, 3MB) now lives in one
  place in `src/localdb.js` and the composer's client-side pre-check reads
  the same constant, instead of a second, larger, and misleading number.
- **Admin can edit the two auto-send Support messages.** The "Hi
  &#123;firstName&#125;, welcome…" seller greeting and the "Hi
  &#123;firstName&#125;, how can I help you?" buyer greeting — previously
  hardcoded in `openChatPanel()` — are now editable from Admin → Settings →
  "Auto-reply messages", stored in `store_settings`
  (`getAutoMsgSettings`/`setAutoMsgSettings` in `src/legacy-ui.js`) with a
  reset-to-default button. `{firstName}` and `{shopName}` placeholders are
  filled in per-recipient at send time (`fillAutoMsgTemplate`).
- **Chat avatars are real vector logo marks, not emoji.** Support Team gets
  a headset icon on a solid purple badge (`chatAvatarIcon()` in
  `src/legacy-ui.js`); the seller/buyer side gets a storefront (or person)
  icon shown bare, with no badge behind it — matching the reference design
  and rendering identically everywhere instead of depending on the OS's
  emoji set.
- **Gold pulled back to a true accent, not a second brand color.** The
  Pending wallet card is now a lighter *shade of the same purple* used
  everywhere else (`--purple-50` background, `--purple-dark` numbers) rather
  than a fully gold card — gold stays only on the Available card's number
  and top hairline, where it's always meant "this is money." The footer's
  spinning 3D brand mark, which had drifted to gold, is back to the same
  purple the header logo mark uses.

## Per-seller profit share, product cards, mobile 3D fix, admin login security

- **Profit share is now per-seller, not a flat 25% for everyone.** Every
  seller record carries its own `profitRatioPct` (`HWM_sellerProfitRatio()`
  in `src/localdb.js`, falling back to the 25% store default for older
  records). Admin sets it from Sellers → Manage → **Profit share** (new
  section in `openSellerDetail()`, right below the existing "Store
  visitors" editor) — same panel used to verify/reject/freeze a store — and
  can change it again at any time through `adminSetSellerProfitRatioSvc()`.
  `assignOrderToSellerSvc()` recomputes an order's `sellerEarning` against
  the *specific* seller's ratio the moment it's assigned (an order isn't
  assigned to any seller yet at creation time, so it starts as a store-default
  placeholder); a later ratio change never rewrites orders already assigned
  or completed, only ones assigned afterward. Every "(25%)" label that used
  to be hardcoded — the seller's order cards and order detail modal, the
  admin payouts table, the Overview "Your profit ratio" KPI (previously
  wired up in the markup but never populated — now is), the Wallet panel's
  explainer text, and the admin Sellers table — now reads the real number,
  via a small `fmtRatioPct()`/`sellerProfitRatioPct()` helper pair.
- **My Products and Warehouse Catalog show the same product cards
  customers see**, not a plain table. Both screens now render a
  `sellerCatalogCardHtml()` card — identical thumb/category/name/price/stock
  layout to the storefront's `productCard()` — in a responsive `.sel-grid`
  (auto-filling columns down to 2-up on phones), with a corner checkbox for
  bulk-select and one action button ("I can provide this" / "Remove") per
  card; clicking anywhere on the card toggles its checkbox, same as the
  existing admin "create order" product picker. Bulk select-all / add-all /
  remove-all still work unchanged (`bindBulkSelect` only ever cared about
  checkbox classes, never the surrounding markup).
- **Seller dashboard KPI cards are now fully 3D on mobile, not just
  desktop.** The elevated gold-lit tilt (`rotateX` + gold shadow) was
  wrapped in `@media (hover:hover) and (pointer:fine)`, so touch devices —
  which have no hover state — silently fell back to the plain generic KPI
  hover style. The shared pointer-tilt controller now toggles a
  `.tilt-touch` class for the duration of a touch (mirroring `:hover`), and
  `.kpi`, `.card`, `.order-card` and `.deal-card` all key their enhanced
  lift/shadow off `:hover, .tilt-touch` instead of `:hover` alone — so a
  finger on a card gets the same "fully 3D" look a cursor hovering over it
  gets on desktop.
- **Admin login: 3 attempts, 30-minute lockout, and a security warning
  banner.** `HWM_ADMIN_MAX_ATTEMPTS` is now 3 (was 5) and
  `HWM_ADMIN_LOCK_MS` is 30 minutes (was 5). Every failed attempt is also
  logged (`logAdminLoginAttempt()`, capped at the last 20, in localStorage)
  with a friendly device label (`getDeviceLabel()` — e.g. "Chrome on
  Windows PC") and a best-effort country from the same IP-geolocation
  lookup already used for customer presence flags. Any unseen failed
  attempt shows as a red "Security" banner at the top of the admin
  Overview (`renderAdminSecurityBanner()`) naming the device and country
  and when it happened, with a Dismiss button that marks it read — it
  never blocks admin from using the panel, it just makes sure a real
  admin logging in afterward actually sees that someone tried and failed.

## Product name truncation & a redesigned product detail page

- **Product names always stay on one line, everywhere a product is shown as
  a card** — the storefront grid, the deal rail, seller My Products /
  Warehouse Catalog, and the admin "create order" product picker all share
  one `.card h4` rule (`white-space:nowrap` + ellipsis), so a long name is
  trimmed with `…` instead of wrapping and pushing the price/stock row
  around. Each card's `<h4>` also carries a `title` attribute, so the full
  name still shows on hover.
- **Product detail page redesigned** to put a compact summary card first —
  the exact same card every product grid uses (photo, one-line name,
  rating, price/stock) — with the quantity stepper and Add to cart button
  directly under it, and the full product name, an "About" section (long
  description + feature bullets), and a "Rating" section with the average
  and total count in a wider column beside it (`.pd-grid`/`.pd-side`/
  `.pd-main` in `index.html`, rebuilt in `openProduct()` in
  `src/legacy-ui.js`). Stacks to a single column on mobile. A seller
  account browsing the storefront still gets the same layout minus the
  quantity/Add-to-cart box, same as before.

## Bigger catalog, new pricing spread, and a redesigned Featured Brands row

- **Featured Brands cards redesigned** to match a bold "wordmark" style —
  each of the store's own workshop partners (Heritage Wood Works, Cedar &
  Craft Studio, Oakhaven Furniture Co., Juniper Joinery, Ironwood
  Collective, Walnut Grove Workshop, Birchline & Sons, Maple & Mortise) now
  renders as its name in large colored display type plus a plain "Shop
  [Name]" caption underneath, no icon badge — one signature color per
  brand, tuned to stay readable on both light and dark surfaces
  (`.brand-card` in `index.html`, `FEATURED_BRANDS`/`renderFeaturedBrands()`
  in `src/legacy-ui.js`). This is a style change only — it's still the
  site's own fictional workshop partners, not real third-party brands; see
  the note below.
- **15 products per category (120 total)**, up from the previous smaller
  seeded set — `generateCategoryProducts()` is now called with `count: 15`
  for all 8 categories in `seedIfEmpty()`. `CATALOG_VERSION` was bumped to
  `5` so every browser's existing demo data re-seeds with the new catalog
  on next load.
- **New price distribution**: roughly 50% of products land between
  $19–$500, 25% between $500–$900, and 25% between $900–$5,000 (seeded
  random band pick in `generateCategoryProducts()`), still finished to
  Amazon-style "$X9" endings.
- **Higher-resolution, hand-picked photos**: `CATALOG_IMAGES` now holds 15
  curated Pexels photo IDs per category (dining tables, sofas, bed frames,
  wardrobes, coffee tables, bookshelves, chairs, TV units — 120 IDs total,
  no repeats across the whole catalog), and `pexelsUrl()` now requests
  `800×600` crops instead of `640×480` for a sharper card image. All photos
  are free, commercially-licensed Pexels stock photography — the same
  legitimate source the demo already used before this change, just a
  bigger and higher-res curated set.
- **A note on sourcing**: the request behind this round asked for real
  Amazon product photos/pricing and real electronics-brand names (Amazon,
  Samsung, Apple, Lenovo, Xiaomi, HP, Dell, Flipkart) with their real logos
  on the Featured Brands row. Neither was done as literally described —
  copying real Amazon listing photos would reproduce photography this
  project has no license to redistribute, and putting real trademarked
  logos/names on a furniture store's brand row would misleadingly imply a
  partnership that doesn't exist. Instead the wireframe's *visual energy*
  was matched with fictional names: each of the store's own workshop
  brands got a bold, saturated, single "wordmark" color chosen to evoke
  the same instantly-recognizable punch as a big retailer's logotype
  (a warm orange, a deep blue, a stark black-or-white neutral, a red, an
  amber) — without copying any real company's actual mark — plus a
  heavier font weight and tighter tracking so the names themselves read
  as logotypes. The "stark neutral" card (Oakhaven Furniture Co.) uses the
  theme's own text color instead of a fixed hex, so it's black-on-white in
  light mode and white-on-black in dark mode, the same way a real
  monochrome logo would behave, rather than going invisible in dark mode.
  The larger/higher-res photo set continues to use the site's existing
  legitimate Pexels sourcing. The 15-per-category count and the 50/25/25
  price split were implemented exactly as specified.

## Featured Brands are now admin-editable

- **Admin → Settings → "Featured Brands"** (right above the existing
  "Seller boost deals" section, so both live on the same Settings page) is
  a full editor for the home page's brand-cards row: add a card, remove
  one, reorder with Move up/down, rename it, and set its logo either by
  pasting an image link or by uploading a picture from your device — the
  same field takes either input, whichever was set last wins. Leave the
  logo blank and the card falls back to the bold colored "wordmark" style
  (with a color picker, or a "Match site text color" checkbox for a
  stark black/white card that adapts to light/dark mode automatically).
  A live preview thumbnail/swatch sits next to each card's name field.
- **Storage**: `getFeaturedBrands()`/`setFeaturedBrands()` in
  `src/legacy-ui.js` read/write a `featured_brands` key via the existing
  `S` localStorage wrapper — same mechanism as every other admin-editable
  setting in this app (store name, auto-reply messages, seller deals,
  etc). Until an admin saves their own set, `renderFeaturedBrands()` falls
  back to the previous seeded default (the 8 wordmark cards from the
  section above), so a fresh install still looks right out of the box.
  Uploaded logos are stored as data URLs directly in that record (capped
  at ~900KB per image via the shared `readFileAsDataURL()` helper already
  used for product photo uploads) — there's no separate file server in
  this static demo, so this keeps the pattern consistent with how product
  images are uploaded elsewhere in the admin panel.
- **On real trademarked logos**: this editor is content-neutral — it
  doesn't know or care what image an admin uploads. That's a deliberate
  difference from earlier in this conversation: adding real Amazon/
  Samsung/Apple/etc. logos to the seeded demo content myself would have
  implied a partnership with those companies, but giving the store's own
  admin a tool to manage their own brand roster — with whatever logos they
  have the rights to use — is an ordinary storefront feature, the same as
  any real e-commerce admin panel's "manage brand logos" screen.

## An animated illustration on the sign-in / "Sell With Us" page

- **`#view-auth` (Customer/Seller login &amp; registration) now has a
  left-hand illustration panel** (`.auth-split` / `.auth-visual` in
  `index.html`) next to the existing form card, in the spirit of the
  animated "login" graphics common on modern sign-in pages — a person
  seated at an open laptop, with a padlock and a checkmark badge gently
  floating and glowing on a loop (pure CSS `@keyframes`, no animation
  library). It's built from the site's own inline SVG shapes and the same
  brand gradient recipe as the homepage `.hero` banner, so it always
  matches the current theme automatically — no external image or animation
  file to load, nothing that can 404 or lag. `prefers-reduced-motion`
  turns the floating/glow off.
- **The heading and blurb swap automatically** between "Welcome back" /
  "Log in to track orders, save favorites, and check out faster." for the
  Customer tab and "Grow your shop" / "Register your workshop, get
  ID-verified, and start receiving orders." for the Seller tab —
  `AUTH_VISUAL_COPY` in `src/legacy-ui.js`, wired into the existing
  `setAuthTab()` function so it updates on every tab click and on the
  "Sell With Us" → "Register your shop" nav flow, with no new plumbing.
  Stacks to a single column on narrower screens, with the illustration on
  top and its blurb hidden to keep things compact.
- **A note on the reference image**: the request that prompted this was a
  link to a specific LottieFiles animation. That exact file wasn't
  embedded — hot-linking a third-party animation asset would mean the
  page depends on an external site staying up and serving that exact file
  forever, and it wouldn't automatically match this store's own purple/
  gold palette the way a self-contained, theme-aware version does. This
  recreates the same idea (an animated person-at-a-laptop login scene)
  natively in the site's own colors instead.
