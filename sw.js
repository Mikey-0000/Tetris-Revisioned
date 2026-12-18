// sw.js: makes the game work offline once it has been opened. (tools/site.py stamps VERSION with a fingerprint of the
// files, so a new release replaces the old cache.) Cache-first for the game's own files.
const VERSION = 'dev';
const CACHE = 'tetris-' + VERSION;
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'css/base.css', 'css/themes.css', 'css/layout.css', 'classic/index.html',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png' /*JS*/];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('tetris-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;   // (the online score server is never cached)
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
