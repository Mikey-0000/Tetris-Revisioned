#!/usr/bin/env python3
"""Bundle the project into ONE shareable HTML file: dist/tetris.html
Usage: python3 tools/build.py
Inlines css/*.css and js/*.js (in the order index.html lists them) and embeds classic/index.html
as base64 (CLASSIC_B64) so the single file needs nothing else."""
import base64, os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
read = lambda p: open(os.path.join(root, p), encoding='utf-8').read()
html = read('index.html')

def inline_css(m):
    return '<style>\n' + read(m.group(1)).rstrip() + '\n</style>'
# the single file has no neighbours: no manifest / separate icons (the icon goes inside as a data URI)
icon = base64.b64encode(open(os.path.join(root, 'icons', 'favicon-32.png'), 'rb').read()).decode()
html = re.sub(r'<link rel="manifest"[^>]*>\n?', '', html)
html = re.sub(r'<link rel="apple-touch-icon"[^>]*>\n?', '', html)
html = re.sub(r'<link rel="icon"[^>]*>', '<link rel="icon" type="image/png" href="data:image/png;base64,%s">' % icon, html)
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_css, html)

b64 = base64.b64encode(read('classic/index.html').encode('utf-8')).decode()
first = True
def inline_js(m):
    global first
    src = m.group(1)
    pre = ''
    if src == 'js/views.js':
        pre = '<script>const CLASSIC_B64 = "%s";</script>\n' % b64
    return pre + '<script>\n' + read(src).rstrip() + '\n</script>'
html = re.sub(r'<script src="([^"]+)"></script>', inline_js, html)

os.makedirs(os.path.join(root, 'dist'), exist_ok=True)
out = os.path.join(root, 'dist', 'tetris.html')
open(out, 'w', encoding='utf-8').write(html)
print('wrote', os.path.relpath(out, root), '%d KB' % (len(html.encode()) // 1024))
