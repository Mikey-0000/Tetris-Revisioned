// pwa.js: registers the service worker (offline play) when the game is served over http(s) as a website.
// Opened straight from disk, or as the single-file build, it does nothing.
function registerPwa() {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return false;
    if (!document.querySelector || !document.querySelector('link[rel="manifest"]')) return false;
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline play just stays off */ });
    return true;
  } catch (e) { return false; }
}
