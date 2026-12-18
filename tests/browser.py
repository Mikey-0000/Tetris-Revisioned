#!/usr/bin/env python3
"""Real-browser smoke tests (Chrome via Playwright): every mode, every theme, every panel, phone layout, real key presses,
and the offline (PWA) behaviour. Skipped automatically if Playwright / Chrome are missing.
Run:  python3 tests/browser.py"""
import asyncio, http.server, os, shutil, socketserver, subprocess, sys, threading
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
try:
    from playwright.async_api import async_playwright
except Exception:
    print('skipped: playwright is not installed'); sys.exit(0)
chrome = next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser') if os.path.exists(p)), None)
if not chrome:
    print('skipped: no Chrome found'); sys.exit(0)

subprocess.check_call([sys.executable, os.path.join(root, 'tools', 'site.py')], stdout=subprocess.DEVNULL)
site = os.path.join(root, 'site')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=site, **k)
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/index.html' % port
passed = failed = 0
def ok(name, cond):
    global passed, failed
    if cond: passed += 1
    else: failed += 1; print('FAIL', name)

async def fresh(b, w=1280, h=800, touch=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
    pg = await ctx.new_page(); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'favicon' not in m.text and 'ERR_' not in m.text and '403' not in m.text else None)
    await pg.goto(URL); await pg.evaluate('setHelp(false)')
    return ctx, pg, errors

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
        ctx, pg, errors = await fresh(b)
        modes = await pg.evaluate("Array.from(document.querySelectorAll('#modes button')).map(b=>b.dataset.mode)")
        ok('mode buttons found', len(modes) >= 14)
        for m in modes:
            await pg.evaluate("document.querySelector('#modes button[data-mode=%s]').click()" % m)
            await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('ArrowUp'); await pg.keyboard.press('Space')
            await asyncio.sleep(0.15)
            st = await pg.evaluate("[mode, document.querySelectorAll('.board').length, g1.pieces]")
            ok('mode %s starts and takes real key presses' % m, st[0] == m and st[1] >= 1 and (st[2] >= 1 or m in ('zen', 'trainer', 'puzzle', 'versus', 'cpu')))
        themes = await pg.evaluate("THEMES")
        for t in themes:
            await pg.evaluate("setTheme('%s'); document.querySelector('#modes button[data-mode=marathon]').click()" % t)
            await pg.keyboard.press('Space'); await asyncio.sleep(0.05)
            ok('theme %s applied' % t, await pg.evaluate("document.body.dataset.theme") == t)
        panels = ['settings', 'stats', 'replays', 'maker', 'rules', 'online', 'net']
        for name in panels:
            await pg.evaluate("openPanel('%s')" % name)
            vis = await pg.evaluate("document.getElementById('panel-%s').classList.contains('show')" % name)
            ok('panel %s opens' % name, vis)
            await pg.evaluate('closePanel()')
        ok('no errors on the desktop page', errors == [])
        if errors: print(errors[:5])
        await ctx.close()

        # phone, portrait: nothing wider than the screen, in several themes and modes
        ctx, pg, errors = await fresh(b, 390, 844, True)
        for t in ['neon', 'notebook', 'matrix', 'newsprint']:
            for m in ['marathon', 'versus', 'puzzle']:
                await pg.evaluate("setTheme('%s'); startMode('%s')" % (t, m)); await asyncio.sleep(0.1)
                w = await pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth, document.querySelector('.board').getBoundingClientRect().width]")
                ok('phone %s/%s: no sideways scroll' % (t, m), w[0] <= w[1] + 1)
        await pg.evaluate("setTheme('neon'); startMode('marathon')")
        bw = await pg.evaluate("document.querySelector('.board').getBoundingClientRect().width")
        ok('phone: the board is big enough to use', bw >= 180)
        ok('no errors on the phone page', errors == [])
        await ctx.close()

        # offline: the second visit works with the network cut
        ctx, pg, errors = await fresh(b)
        await pg.evaluate("navigator.serviceWorker.ready.then(() => 1)"); await asyncio.sleep(1.5)
        await pg.reload(); await asyncio.sleep(0.8)
        await ctx.set_offline(True); await pg.reload(); await asyncio.sleep(1)
        ok('works offline after the first visit', await pg.evaluate("typeof startMode") == 'function' and await pg.title() == 'Tetris')
        await ctx.close()

        # a replay link from one page plays in another
        ctx, pg, errors = await fresh(b)
        await pg.evaluate("startMode('marathon',{s1:42}); for(let i=0;i<60;i++){perform(g1,['left','rotate','right'][i%3]);perform(g1,'drop');for(let k=0;k<4;k++)tick(STEP_MS)} for(let i=0;i<500;i++)tick(STEP_MS)")
        link = await pg.evaluate("replayLink(loadReplays()[0])"); score = await pg.evaluate("g1.score")
        ok('a finished game made a replay link', '#replay=' in link)
        ctx2, pg2, e2 = await fresh(b)
        await pg2.goto(link); await pg2.evaluate('setHelp(false)'); await pg2.evaluate("for(let i=0;i<3000;i++)tick(STEP_MS)")
        ok('the link replays to the same score in another browser', await pg2.evaluate("[replaying, g1.score]") == [True, score])
        await ctx.close(); await ctx2.close(); await b.close()
asyncio.run(main())
print('%d passed, %d failed' % (passed, failed)); sys.exit(1 if failed else 0)
