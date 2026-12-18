// views.js: the Modern | Classic switch.
// The classic game is a normal page (classic/index.html) shown in an iframe. Leaving the tab unloads it,
// so it never keeps running in the background. In the single-file build (tools/build.py) the page is
// embedded as CLASSIC_B64 instead.
// Needs: util.js. Uses appEl from main.js when called.

let viewClassic = false;

function classicSource() {
  return new TextDecoder().decode(Uint8Array.from(atob(CLASSIC_B64), (c) => c.charCodeAt(0)));
}

function setView(view) {
  viewClassic = view === 'classic';
  if (typeof refreshKeypad === 'function') refreshKeypad();
  $('viewModern').classList.toggle('active', !viewClassic);
  $('viewClassic').classList.toggle('active', viewClassic);
  appEl.classList.toggle('hidden', viewClassic);
  const frame = $('classicFrame');
  frame.classList.toggle('hidden', !viewClassic);
  const bundled = typeof CLASSIC_B64 !== 'undefined';
  if (viewClassic) {
    frame.onload = () => { try { frame.contentWindow.focus(); } catch (e) { /* ignore */ } };
    if (bundled) frame.srcdoc = classicSource(); else frame.src = 'classic/index.html';
  } else {
    frame.onload = null;
    if (bundled) frame.srcdoc = ''; else frame.src = 'about:blank';
  }
}

$('viewModern').addEventListener('click', (e) => { setView('modern'); e.currentTarget.blur(); });
$('viewClassic').addEventListener('click', (e) => { setView('classic'); e.currentTarget.blur(); });
