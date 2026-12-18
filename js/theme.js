// theme.js: "My theme": pick the colours, keep it, and share it as a link (#theme=...). Also the High contrast theme lives in css.
// Needs: util.js, menu.js (PANEL_HOOKS), main.js (setTheme).
const MYTHEME_KEY = 'tetris-mytheme';
const MYTHEME_FIELDS = ['bg', 'text', 'accent', 'I', 'O', 'T', 'S', 'Z', 'J', 'L'];
const MYTHEME_LABELS = { bg: 'Background', text: 'Text', accent: 'Board glow', I: 'I piece', O: 'O piece', T: 'T piece', S: 'S piece', Z: 'Z piece', J: 'J piece', L: 'L piece' };
const MYTHEME_DEFAULT = { bg: '#101a3a', text: '#dbe6ff', accent: '#4f9dff', I: '#22e5ff', O: '#ffe14d', T: '#b45cff', S: '#3dff7a', Z: '#ff4d6d', J: '#4d7cff', L: '#ff9f3d' };
const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
function cleanTheme(o) {
  const out = { ...MYTHEME_DEFAULT };
  if (o && typeof o === 'object') MYTHEME_FIELDS.forEach((k) => { if (isHex(o[k])) out[k] = o[k].toLowerCase(); });
  return out;
}
let myTheme = (() => { try { return cleanTheme(JSON.parse(store.get(MYTHEME_KEY) || '{}')); } catch (e) { return cleanTheme(null); } })();
function applyMyTheme() {   // the colours become CSS variables that the "mine" theme in layout.css reads
  const s = document.body.style;
  MYTHEME_FIELDS.forEach((k) => s.setProperty('--my-' + k, myTheme[k]));
}
function themeLink() {
  const base = typeof location !== 'undefined' ? location.href.split('#')[0] : '';
  return base + '#theme=' + MYTHEME_FIELDS.map((k) => myTheme[k].slice(1)).join('-');
}
function parseThemeHash(h) {   // "#theme=aaaaaa-bbbbbb-..." (10 colours) -> a theme, or null
  if (typeof h !== 'string' || !h.startsWith('#theme=')) return null;
  const parts = h.slice(7).split('-');
  if (parts.length !== MYTHEME_FIELDS.length || !parts.every((p) => /^[0-9a-fA-F]{6}$/.test(p))) return null;
  const o = {}; MYTHEME_FIELDS.forEach((k, i) => { o[k] = '#' + parts[i]; });
  return cleanTheme(o);
}
function useMyTheme(t) {
  myTheme = cleanTheme(t); store.set(MYTHEME_KEY, JSON.stringify(myTheme));
  applyMyTheme(); setTheme('mine');
}
function loadThemeFromHash() {
  const t = parseThemeHash(typeof location !== 'undefined' ? location.hash : '');
  if (!t) return false;
  useMyTheme(t);
  return true;
}
function renderThemeMaker() {
  MYTHEME_FIELDS.forEach((k) => { $('th-' + k).value = myTheme[k]; });
}
PANEL_HOOKS.theme = () => { $('themeLink').classList.add('hidden'); renderThemeMaker(); };
function bindTheme() {
  applyMyTheme();
  const grid = $('themeGrid');
  MYTHEME_FIELDS.forEach((k) => {
    const row = el('label', 'colorrow'); row.appendChild(el('span', '', MYTHEME_LABELS[k]));
    const inp = el('input'); inp.type = 'color'; inp.id = 'th-' + k; inp.value = myTheme[k];
    inp.addEventListener('input', () => { myTheme = cleanTheme({ ...myTheme, [k]: inp.value }); applyMyTheme(); if (document.body.dataset.theme !== 'mine') setTheme('mine'); });
    inp.addEventListener('change', () => store.set(MYTHEME_KEY, JSON.stringify(myTheme)));
    row.appendChild(inp); grid.appendChild(row);
  });
  $('btnTheme').addEventListener('click', (e) => { openPanel('theme'); e.currentTarget.blur(); });
  $('themeReset').addEventListener('click', () => { useMyTheme(MYTHEME_DEFAULT); renderThemeMaker(); });
  $('themeShare').addEventListener('click', () => { store.set(MYTHEME_KEY, JSON.stringify(myTheme)); copyText(themeLink(), $('themeLink')).then((ok) => { $('themeShare').textContent = ok ? 'Link copied ✓' : 'Copy the link below'; }); });
  $('themeClose').addEventListener('click', closePanel);
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('hashchange', loadThemeFromHash);
}
