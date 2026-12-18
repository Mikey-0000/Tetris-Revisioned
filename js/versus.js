// versus.js: options for the two-board modes (2 Players, vs Computer, Online 2P): how messy garbage is, whether combos
// attack, how strong attacks are, and a handicap that halves the garbage one player receives.
// Needs: util.js, menu.js (PANEL_HOOKS). The options travel with replays, and the host sends them in Online 2P.
const VS_KEY = 'tetris-vs';
const VS_DEFAULT = { messy: 0, combo: true, attack: 100, help: 'none' };   // messy: % chance each garbage row gets a new hole; attack: % of normal
const VS_ATTACK = [50, 100, 150], VS_HELP = ['none', 'p1', 'p2'];
function cleanVs(v) {
  const out = { ...VS_DEFAULT };
  if (!v || typeof v !== 'object') return out;
  const m = Number(v.messy);
  if (v.messy != null && Number.isFinite(m)) out.messy = Math.min(100, Math.max(0, Math.round(m / 10) * 10));
  if (typeof v.combo === 'boolean') out.combo = v.combo;
  if (VS_ATTACK.includes(v.attack)) out.attack = v.attack;
  if (VS_HELP.includes(v.help)) out.help = v.help;
  return out;
}
let vsOpts = (() => { try { return cleanVs(JSON.parse(store.get(VS_KEY) || '{}')); } catch (e) { return cleanVs(null); } })();
function setVs(name, value) { vsOpts = cleanVs({ ...vsOpts, [name]: value }); store.set(VS_KEY, JSON.stringify(vsOpts)); renderVs(); }
const isDefaultVs = (v) => v.messy === 0 && v.combo && v.attack === 100 && v.help === 'none';
function renderVs() {
  $('vsMessy').value = vsOpts.messy; $('vsMessyV').textContent = vsOpts.messy + '%';
  $('vsCombo').textContent = 'Combos attack: ' + (vsOpts.combo ? 'on' : 'off');
  Array.from($('vsAttack').children).forEach((b) => b.classList.toggle('primary', Number(b.dataset.v) === vsOpts.attack));
  Array.from($('vsHelp').children).forEach((b) => b.classList.toggle('primary', b.dataset.v === vsOpts.help));
}
PANEL_HOOKS.vs = renderVs;
function bindVs() {
  $('btnVs').addEventListener('click', (e) => { openPanel('vs'); e.currentTarget.blur(); });
  $('vsMessy').addEventListener('input', () => setVs('messy', Number($('vsMessy').value)));
  $('vsCombo').addEventListener('click', () => setVs('combo', !vsOpts.combo));
  VS_ATTACK.forEach((a) => { const b = el('button', '', a + '%'); b.dataset.v = a; b.addEventListener('click', () => setVs('attack', a)); $('vsAttack').appendChild(b); });
  [['none', 'Even'], ['p1', 'Help Player 1'], ['p2', 'Help Player 2']].forEach(([id, label]) => { const b = el('button', '', label); b.dataset.v = id; b.addEventListener('click', () => setVs('help', id)); $('vsHelp').appendChild(b); });
  $('vsReset').addEventListener('click', () => { vsOpts = cleanVs(null); store.set(VS_KEY, JSON.stringify(vsOpts)); renderVs(); });
  $('vsClose').addEventListener('click', closePanel);
}
