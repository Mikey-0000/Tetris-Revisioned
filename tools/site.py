#!/usr/bin/env python3
"""Build everything you can publish.   Usage: python3 tools/site.py
  site/                  the multi-file website (what GitHub Pages serves): installable, works offline (PWA)
  dist/tetris.html       one single file (also what you send to a friend)
  dist/tetris-itch.zip   the single file as index.html in a zip, ready to upload to itch.io (HTML5 game)
Nothing is uploaded anywhere: that part is yours (see README.md > Publish)."""
import hashlib, os, re, shutil, subprocess, sys, zipfile
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
os.chdir(root)
subprocess.check_call([sys.executable, 'tools/build.py'])

html = open('index.html', encoding='utf-8').read()
scripts = re.findall(r'<script src="([^"]+)"></script>', html)
styles = re.findall(r'<link rel="stylesheet" href="([^"]+)">', html)
files = ['index.html', 'manifest.webmanifest', 'sw.js', 'classic/index.html'] + styles + scripts + sorted('icons/' + f for f in os.listdir('icons'))
files = list(dict.fromkeys(files))

# a fingerprint of everything, so a new release replaces the cached copy on people's devices
h = hashlib.sha1()
for f in sorted(files):
    if f != 'sw.js':
        h.update(f.encode()); h.update(open(f, 'rb').read())
version = h.hexdigest()[:10]

shutil.rmtree('site', ignore_errors=True)
for f in files:
    os.makedirs(os.path.dirname(os.path.join('site', f)) or 'site', exist_ok=True)
    shutil.copy(f, os.path.join('site', f))
sw = open('sw.js', encoding='utf-8').read()
sw = sw.replace("const VERSION = 'dev';", "const VERSION = '%s';" % version)
sw = sw.replace("/*JS*/", ", " + ", ".join("'%s'" % f for f in scripts))
open('site/sw.js', 'w', encoding='utf-8').write(sw)
open('site/.nojekyll', 'w').write('')

with zipfile.ZipFile('dist/tetris-itch.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    z.write('dist/tetris.html', 'index.html')
print('site/ %d files, version %s; dist/tetris-itch.zip %d KB' % (len(files) + 1, version, os.path.getsize('dist/tetris-itch.zip') // 1024))
