#!/usr/bin/env python3
"""One-off extraction helper: slices the monolithic index.html into its
constituent shared chrome + per-view content blocks, using tag-depth
counting to find each view's exact matching closing </div> (since several
views are one-liners and some span 400+ lines). Writes each piece to
scripts/_extracted/ as its own .html fragment for the MPA conversion to
assemble from. This script is a build-time helper, not shipped in the
final site.
"""
import re, os

SRC = 'index.html'
OUT = 'scripts/_extracted'
os.makedirs(OUT, exist_ok=True)

with open(SRC, encoding='utf-8') as f:
    lines = f.readlines()  # 1-indexed via lines[i-1]

def line(n):
    return lines[n-1]

def find_view_span(start_line_1idx):
    """start_line_1idx: the 1-indexed line containing the view's opening
    <div class="view" ...> tag. Returns (start, end) 1-indexed inclusive
    line range covering the whole view block, found by counting <div and
    </div> occurrences (handles multiple tags per line)."""
    depth = 0
    i = start_line_1idx
    started = False
    while i <= len(lines):
        text = line(i)
        opens = len(re.findall(r'<div\b', text))
        closes = len(re.findall(r'</div>', text))
        depth += opens - closes
        started = True
        if started and depth == 0:
            return (start_line_1idx, i)
        i += 1
    raise RuntimeError(f'unterminated view starting at {start_line_1idx}')

# Locate every view's opening line by id
view_ids = ['home','shop','product','cart','checkout','ordersuccess','track',
            'sellinfo','privacy','about','terms','contact','auth','sellersuccess',
            'custdash','sellerdash','admindash']

spans = {}
for vid in view_ids:
    pat = re.compile(r'<div class="view( active)?" id="view-%s"' % re.escape(vid))
    found = None
    for idx, text in enumerate(lines, start=1):
        if pat.search(text):
            found = idx
            break
    if found is None:
        raise RuntimeError(f'view-{vid} not found')
    spans[vid] = find_view_span(found)

for vid, (s, e) in spans.items():
    with open(f'{OUT}/view-{vid}.html', 'w', encoding='utf-8') as f:
        f.writelines(lines[s-1:e])
    print(f'view-{vid}: lines {s}-{e} ({e-s+1} lines)')

# Shared static slices (1-indexed inclusive ranges), from the boundary scan:
def dump(name, s, e):
    with open(f'{OUT}/{name}.html', 'w', encoding='utf-8') as f:
        f.writelines(lines[s-1:e])
    print(f'{name}: lines {s}-{e}')

dump('head_top', 1, 9)                # DOCTYPE..before <style>
dump('style_block', 11, 1414)         # inside <style>...</style> (exclusive of tags)
dump('head_theme_script', 1416, 1432) # </style> through </head>  (includes the pre-paint theme IIFE + </head>)
dump('admin_gate', 1436, 1465)
dump('top_chrome', 1468, 1503)        # <div id="appShell"> through </header>
dump('support_modal', 2482, 2500)
dump('product_modal', 2501, 2561)
dump('id_modal', 2562, 2593)
dump('support_fab', 2594, 2594)
dump('footer', 2596, 2621)
dump('bottom_tail', 2622, 2769)       # /appShell close, cloudLoadingScreen, scripts, tilt script, </body></html>

print('done')
