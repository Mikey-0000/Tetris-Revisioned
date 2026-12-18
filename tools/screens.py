"""Makes the README screenshots in docs/screens/ with a real browser (Playwright + Chrome).
   python3 tools/screens.py [out_dir]
   Needs:  pip install playwright   and a Chrome/Chromium (set CHROME=/path if it is not found).
   The GitHub workflow .github/workflows/screenshots.yml runs this and uploads the pictures."""
import asyncio, functools, http.server, os, shutil, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'screens'))
CHROME = os.environ.get('CHROME') or next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(p)), None)

def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    h.log_message = lambda *a, **k: None
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

PLAY = "(n)=>{for(let i=0;i<n;i++){perform(g1,['left','right','rotate'][i%3]);perform(g1,'drop');for(let k=0;k<4;k++)tick(STEP_MS)}}"

async def main():
    os.makedirs(OUT, exist_ok=True)
    srv = serve(); url = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]
    async with async_playwright() as p:
        kw = {'executable_path': CHROME} if CHROME else {}
        b = await p.chromium.launch(args=['--no-sandbox'], **kw)
        async def page(w, h, theme='neon', mobile=False):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile)
            pg = await ctx.new_page(); await pg.goto(url)
            await pg.evaluate("(t)=>{setHelp(false); setTheme(t)}", theme); return pg
        async def shot(pg, name):
            await asyncio.sleep(.4); await pg.screenshot(path=os.path.join(OUT, name + '.png'))
        pg = await page(1280, 800); await pg.evaluate("startMode('marathon',{s1:11})"); await pg.evaluate(PLAY, 9); await shot(pg, 'marathon')
        pg = await page(1280, 800, 'matrix'); await pg.evaluate("startMode('invisible',{s1:3})"); await pg.evaluate(PLAY, 6); await shot(pg, 'invisible-matrix')
        pg = await page(1280, 800, 'chalk'); await pg.evaluate("setPack('tspin')"); await shot(pg, 'tspin-pack-chalkboard')
        pg = await page(1280, 800, 'notebook'); await pg.evaluate("openPanel('rules')"); await shot(pg, 'custom-rules')
        pg = await page(1280, 800); await pg.evaluate("openPanel('net')"); await shot(pg, 'online-2p')
        pg = await page(1280, 800, 'ocean'); await pg.evaluate("startMode('marathon',{s1:5})"); await pg.evaluate(PLAY, 40)
        await pg.evaluate("for(let i=0;i<900;i++)tick(STEP_MS)"); await pg.evaluate("raceBest('marathon')"); await pg.evaluate(PLAY, 3); await shot(pg, 'ghost-race')
        pg = await page(390, 844, 'neon', True); await pg.evaluate("startMode('marathon',{s1:7})"); await pg.evaluate(PLAY, 6); await shot(pg, 'mobile')
        pg = await page(1280, 800, 'contrast'); await pg.evaluate("startMode('marathon',{s1:21})"); await pg.evaluate(PLAY, 8); await shot(pg, 'high-contrast')
        pg = await page(1280, 800); await pg.evaluate("useMyTheme({bg:'#2b1055',text:'#ffe8f5',accent:'#ff6ec7',I:'#7df9ff',O:'#fff176',T:'#d17bff',S:'#7dffa1',Z:'#ff6e8e',J:'#7d9bff',L:'#ffb067'})")
        await pg.evaluate("startMode('weekly')"); await pg.evaluate(PLAY, 7); await shot(pg, 'my-theme-weekly')
        await b.close()
    srv.shutdown()
    print('wrote', len(os.listdir(OUT)), 'pictures to', OUT)
asyncio.run(main())
