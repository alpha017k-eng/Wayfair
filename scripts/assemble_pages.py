#!/usr/bin/env python3
"""Build-time helper: assembles the 17 real, separately-linkable .html pages
from the fragments in scripts/_extracted/ (produced by extract_views.py) plus
src/style.css (the previously-inline CSS). Not shipped itself — running it
regenerates the site's page files. Re-run after editing any fragment or after
re-extracting from a changed index.html.
"""
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRAG = os.path.join(ROOT, 'scripts', '_extracted')
# Only these page keys correspond 1:1 to a top-nav item; every other page
# (product, cart, checkout, auth, dashboards, legal pages, ...) shows the
# header with no nav link highlighted — matches the old showView() behavior,
# which only ever toggled `.active` on the exact data-nav match.
NAV_HIGHLIGHT_KEYS = {'home', 'shop', 'track', 'sellinfo', 'contact'}

def frag(name):
    with open(os.path.join(FRAG, name + '.html'), encoding='utf-8') as f:
        return f.read()

HEAD_TOP = frag('head_top')          # DOCTYPE..title..favicon..fonts (title line replaced per page)
HEAD_THEME = frag('head_theme_script')  # pre-paint theme script + </head>
TOP_CHROME = frag('top_chrome')      # <div id="appShell"> + promo ribbon + header
SUPPORT_MODAL = frag('support_modal')
PRODUCT_MODAL = frag('product_modal')
ID_MODAL = frag('id_modal')
SUPPORT_FAB = frag('support_fab')
FOOTER = frag('footer')
BOTTOM_TAIL = frag('bottom_tail')    # </appShell>, cloudLoadingScreen, scripts, tilt script, </body></html>
ADMIN_GATE = frag('admin_gate')

# name -> (output filename, view fragment id, short page-title label or None
# for the home page, needs_admin_extras). The label becomes both the static
# <title> (label — Project2, for pre-JS/SEO) and <body data-page-title> so
# applyStoreName() in legacy-ui.js can rebuild the tab title around whatever
# store name is actually configured (admin can rename the store).
STORE_NAME = 'Project2'
PAGES = [
    ('home',         'index.html',            'view-home',         None, False),
    ('shop',         'shop.html',             'view-shop',         'Shop All Furniture', False),
    ('product',      'product.html',          'view-product',      'Product Details', False),
    ('cart',         'cart.html',             'view-cart',         'Your Cart', False),
    ('checkout',     'checkout.html',         'view-checkout',     'Checkout', False),
    ('ordersuccess', 'order-success.html',    'view-ordersuccess', 'Order Confirmed', False),
    ('track',        'track-order.html',      'view-track',        'Track Your Order', False),
    ('sellinfo',     'sell-with-us.html',     'view-sellinfo',     'Sell With Us', False),
    ('auth',         'login.html',            'view-auth',         'Sign In or Register', False),
    ('sellersuccess','seller-registered.html','view-sellersuccess','Seller Registered', False),
    ('custdash',     'account.html',          'view-custdash',     'My Account', False),
    ('sellerdash',   'seller-dashboard.html', 'view-sellerdash',   'Seller Dashboard', False),
    ('admindash',    'admin.html',            'view-admindash',    'Admin Panel', True),
    ('contact',      'contact.html',          'view-contact',      'Contact Us', False),
    ('about',        'about.html',            'view-about',        'About Us', False),
    ('terms',        'terms.html',            'view-terms',        'Terms of Service', False),
    ('privacy',      'privacy.html',          'view-privacy',      'Privacy Policy', False),
]

# Mirrors the PAGE_URLS map in src/legacy-ui.js — used to give every
# data-nav anchor a real, working href (ctrl-click / hover-preview / no-JS
# friendly) instead of the old SPA's placeholder href="#". The click handler
# in legacy-ui.js still intercepts and does its own (possibly query-string-
# enriched) navigation, so this only improves the fallback/plain-link case.
PAGE_URLS_PY = {
    'home': 'index.html', 'shop': 'shop.html', 'product': 'product.html', 'cart': 'cart.html',
    'checkout': 'checkout.html', 'ordersuccess': 'order-success.html', 'track': 'track-order.html',
    'sellinfo': 'sell-with-us.html', 'auth': 'login.html', 'sellersuccess': 'seller-registered.html',
    'custdash': 'account.html', 'sellerdash': 'seller-dashboard.html', 'admindash': 'admin.html',
    'contact': 'contact.html', 'about': 'about.html', 'terms': 'terms.html', 'privacy': 'privacy.html',
}

def fix_nav_hrefs(html):
    def repl_with_placeholder(m):
        target = m.group(1)
        url = PAGE_URLS_PY.get(target, 'index.html')
        return f'<a href="{url}" data-nav="{target}"'
    def repl_bare(m):
        target = m.group(1)
        url = PAGE_URLS_PY.get(target, 'index.html')
        return f'<a href="{url}" data-nav="{target}"'
    html = re.sub(r'<a href="#" data-nav="(\w+)"', repl_with_placeholder, html)
    html = re.sub(r'<a data-nav="(\w+)"', repl_bare, html)
    return html

def make_head(page_label):
    full_title = f'{page_label} — {STORE_NAME}' if page_label else STORE_NAME
    head = HEAD_TOP.replace('<title>Project2</title>', f'<title>{full_title}</title>')
    head += '<link rel="stylesheet" href="src/style.css">\n'
    head += HEAD_THEME
    return head

def make_top_chrome(page_key):
    chrome = TOP_CHROME
    # Strip the hardcoded "Showroom" active class the raw fragment carries
    # (it was only ever correct for the home page in the original monolith).
    # Desktop nav also carries a permanent "magnetic" class (hover-follow
    # effect) that "active" needs to coexist with; mobile nav has no such
    # class, so both forms have to be handled.
    chrome = chrome.replace('data-nav="home" class="active magnetic"', 'data-nav="home" class="magnetic"')
    chrome = chrome.replace('data-nav="home" class="active"', 'data-nav="home"')
    if page_key in NAV_HIGHLIGHT_KEYS:
        # Add "active" to both the desktop nav and mobile nav links for this
        # page's matching data-nav target (each appears once per <nav>) —
        # merge into an existing class="..." (desktop's "magnetic") or add
        # a fresh one (mobile has none).
        pattern = re.compile(r'(<a href="#" data-nav="%s")(?: class="([^"]*)")?(>)' % re.escape(page_key))
        chrome = pattern.sub(lambda m: f'{m.group(1)} class="active {m.group(2)}"{m.group(3)}' if m.group(2) else f'{m.group(1)} class="active"{m.group(3)}', chrome)
    return chrome

def make_page(page_key, view_frag_id, page_label, needs_admin_extras):
    view_html = frag(view_frag_id)
    # every standalone page shows its one-and-only view, so it must carry
    # the 'active' class the old SPA toggled at runtime (CSS: .view{display:none} .view.active{display:block})
    view_html = view_html.replace('class="view"', 'class="view active"', 1)

    parts = []
    parts.append(make_head(page_label))
    page_title_attr = f' data-page-title="{page_label}"' if page_label else ''
    parts.append(f'<body data-page="{page_key}"{page_title_attr}>\n')
    if needs_admin_extras:
        parts.append(ADMIN_GATE + '\n')
    parts.append(make_top_chrome(page_key) + '\n')
    parts.append(view_html)
    parts.append(SUPPORT_MODAL + '\n')
    if needs_admin_extras:
        parts.append(PRODUCT_MODAL + '\n')
    # The order-detail modal (#orderDetailModal / #orderDetailBody) is opened
    # by openOrderDetail(orderId, role) from BOTH the admin dashboard's order
    # table (role:'admin') and the seller dashboard's order table
    # (role:'seller' — see the [data-vieworder] click handler wired in
    # renderMyOrders()/sellerdash rendering). It has to be on the page markup
    # for either one to have anywhere to render into, so it can't be gated
    # behind needs_admin_extras (which also controls the admin-only
    # add/edit-product modal) — it needs its own, broader condition.
    if needs_admin_extras or page_key == 'sellerdash':
        parts.append(ID_MODAL + '\n')
    parts.append(SUPPORT_FAB + '\n')
    parts.append(FOOTER + '\n')
    parts.append(BOTTOM_TAIL)
    return fix_nav_hrefs(''.join(parts))

def main():
    for page_key, outfile, view_frag_id, page_label, needs_admin_extras in PAGES:
        html = make_page(page_key, view_frag_id, page_label, needs_admin_extras)
        outpath = os.path.join(ROOT, outfile)
        with open(outpath, 'w', encoding='utf-8') as f:
            f.write(html)
        print(f'wrote {outfile} ({len(html)} bytes)')

if __name__ == '__main__':
    main()
