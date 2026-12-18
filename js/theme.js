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
// A gallery of ready-made themes. Each is just ten colours, so it can also be shared as a link like your own.
const THEME_GALLERY = [
  { name: 'Sakura', c: { bg: '#2b1030', text: '#ffe6f2', accent: '#ff8fc8', I: '#8fe9ff', O: '#fff0a6', T: '#d3a0ff', S: '#9bf0b8', Z: '#ff7fa3', J: '#8fa8ff', L: '#ffb98a' } },
  { name: 'Midnight', c: { bg: '#050816', text: '#c9d4ff', accent: '#5b7cff', I: '#4de1ff', O: '#ffd84d', T: '#9b6bff', S: '#43e08f', Z: '#ff4d6a', J: '#4d6bff', L: '#ff9a4d' } },
  { name: 'Forest', c: { bg: '#0d2418', text: '#e3f5dc', accent: '#6fd36f', I: '#8af0d8', O: '#ecd36a', T: '#c08cf0', S: '#5fdc6a', Z: '#e8685a', J: '#6aa6ef', L: '#e8a24a' } },
  { name: 'Lava', c: { bg: '#240800', text: '#ffe4cc', accent: '#ff5a1f', I: '#ffd23f', O: '#ffe9a0', T: '#ff8a5c', S: '#ffb347', Z: '#ff2e2e', J: '#e85d04', L: '#ff9f1c' } },
  { name: 'Mint', c: { bg: '#e8f7f1', text: '#15423a', accent: '#2bb597', I: '#2bb5d9', O: '#f2c14e', T: '#9a6fd6', S: '#3fbf7a', Z: '#e5566b', J: '#4f7fe0', L: '#ee8a3c' } },
  { name: 'Grape', c: { bg: '#1c0a33', text: '#eadcff', accent: '#a259ff', I: '#6fe3ff', O: '#ffe36a', T: '#c58bff', S: '#79f0a4', Z: '#ff6b9a', J: '#7b8cff', L: '#ffa76b' } },
  { name: 'Monochrome', c: { bg: '#111111', text: '#eeeeee', accent: '#ffffff', I: '#ffffff', O: '#d0d0d0', T: '#b0b0b0', S: '#909090', Z: '#707070', J: '#505050', L: '#e0e0e0' } },
  { name: 'Sunrise', c: { bg: '#3a1230', text: '#fff0e0', accent: '#ffb347', I: '#ffe08a', O: '#fff3b0', T: '#ff9ecb', S: '#ffc46b', Z: '#ff6b6b', J: '#c77dff', L: '#ff8c42' } },
];
function importThemeText(text) {   // a whole link, just the #theme=... part, or the 10 colours: -> applies it, or returns false
  const m = typeof text === 'string' ? /#theme=[0-9a-fA-F-]+/.exec(text.slice(0, 500)) : null;
  const t = m ? parseThemeHash(m[0]) : null;
  if (!t) return false;
  useMyTheme(t);
  return true;
}
function renderGallery() {
  const box = $('themeGallery'); while (box.firstChild) box.removeChild(box.firstChild);
  THEME_GALLERY.forEach((g) => {
    const b = el('button', 'gal'); b.title = g.name; b.setAttribute('aria-label', 'Use theme ' + g.name);
    const sw = el('span', 'swatch'); sw.style.background = g.c.bg;
    ['I', 'O', 'T', 'S', 'Z', 'J', 'L'].forEach((k) => { const i = el('i'); i.style.background = g.c[k]; sw.appendChild(i); });
    b.appendChild(sw); b.appendChild(el('span', '', g.name));
    b.addEventListener('click', () => { useMyTheme(g.c); renderThemeMaker(); });
    box.appendChild(b);
  });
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
  renderGallery();
  $('themeImport').addEventListener('click', () => { $('themeImportMsg').textContent = importThemeText($('themeImportBox').value) ? 'Theme applied ✓' : 'That is not a theme link.'; renderThemeMaker(); });
  $('themeReset').addEventListener('click', () => { useMyTheme(MYTHEME_DEFAULT); renderThemeMaker(); });
  $('themeShare').addEventListener('click', () => { store.set(MYTHEME_KEY, JSON.stringify(myTheme)); copyText(themeLink(), $('themeLink')).then((ok) => { $('themeShare').textContent = ok ? 'Link copied ✓' : 'Copy the link below'; }); });
  $('themeClose').addEventListener('click', closePanel);
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('hashchange', loadThemeFromHash);
}
