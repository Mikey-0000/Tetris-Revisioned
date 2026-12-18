// online.js: worldwide leaderboards, using a tiny Cloudflare Worker you deploy yourself (see worker/README.md).
// Off by default. Nothing is sent anywhere until you switch it on and paste your Worker address in "Online scores".
// Needs: util.js, leaderboard.js, main.js state.
const ONLINE_KEY = 'tetris-online';
const ONLINE_MODES = ['marathon', 'sprint', 'ultra', 'hard', 'survival', 'daily', 'weekly', 'cheese', 'invisible', 'flip', 'blitz'];
let onlineFetch = (typeof fetch === 'function') ? (...a) => fetch(...a) : null;   // (tests swap this for a fake)

function cleanOnlineUrl(u) {   // only https (or http for local testing), no spaces, no trailing slash
  if (typeof u !== 'string') return '';
  u = u.trim().replace(/\/+$/, '');
  return /^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~\-\/]*)?$/.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[A-Za-z0-9._~\-\/]*)?$/.test(u) ? u : '';
}
function loadOnline() {
  let raw = {};
  try { raw = JSON.parse(store.get(ONLINE_KEY) || '{}') || {}; } catch (e) { raw = {}; }
  const url = cleanOnlineUrl(raw.url);
  return { on: raw.on === true && !!url, url, verify: raw.verify === true };
}
let online = loadOnline();
function setOnline(patch) {
  const next = Object.assign({}, online, patch);
  next.url = cleanOnlineUrl(next.url);
  next.on = next.on === true && !!next.url; next.verify = next.verify === true;
  online = next;
  store.set(ONLINE_KEY, JSON.stringify(online));
  return online;
}
// the number that goes on the board for a finished game, or null when there is nothing to send
function onlineValue(m, g, won) {
  if (!ONLINE_MODES.includes(m)) return null;
  if (m === 'sprint' || m === 'cheese') return won ? Math.round(g.time) : null;
  if (m === 'survival') return Math.round(g.time) > 0 ? Math.round(g.time) : null;
  return g.score > 0 ? g.score : null;
}
const onlineDay = (m) => (m === 'daily' ? todayKey() : m === 'weekly' ? weekKey() : '');
let onlineBusy = false;
function onlineSay(text, good) {
  const e = $('onlineMsg'); if (!e) return;
  e.textContent = text; e.classList.toggle('bad', good === false); e.classList.toggle('good', good === true);
}
async function onlineSubmit(m, name, value, replayText) {
  if (!online.on || !onlineFetch) return { ok: false, why: 'off' };
  if (!ONLINE_MODES.includes(m) || !(value > 0)) return { ok: false, why: 'nothing to send' };
  const body = { mode: m, name: String(name || 'Player').slice(0, 10), value: Math.round(value), day: onlineDay(m) };
  if (online.verify && typeof replayText === 'string') body.replay = replayText;   // the server re-plays it to check the score
  try {
    const res = await onlineFetch(online.url + '/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json();
    if (!res.ok || !j || j.ok !== true) return { ok: false, why: (j && j.error) || 'server said no' };
    return { ok: true, rank: j.rank | 0 };
  } catch (e) { return { ok: false, why: 'offline' }; }
}
async function onlineTop(m) {
  if (!online.on || !onlineFetch || !ONLINE_MODES.includes(m)) return null;
  try {
    const q = '?mode=' + encodeURIComponent(m) + (m === 'daily' || m === 'weekly' ? '&day=' + encodeURIComponent(onlineDay(m)) : '');
    const res = await onlineFetch(online.url + '/scores' + q);
    const j = await res.json();
    if (!res.ok || !j || !Array.isArray(j.scores)) return null;
    return j.scores.filter((s) => s && typeof s.name === 'string' && Number.isFinite(s.value)).slice(0, 10).map((s) => ({ name: s.name.slice(0, 10), value: s.value }));
  } catch (e) { return null; }
}
async function showWorld(m) {
  m = m || mode; worldMode = m;
  const box = $('worldList');
  while (box.firstChild) box.removeChild(box.firstChild);
  if (!online.on) { box.appendChild(el('li', '', 'Online scores are off. Switch them on in "Online scores".')); return; }
  box.appendChild(el('li', '', 'Loading…'));
  const list = await onlineTop(m);
  while (box.firstChild) box.removeChild(box.firstChild);
  if (!list) { box.appendChild(el('li', '', 'Could not reach the server.')); return; }
  if (!list.length) box.appendChild(el('li', '', 'No scores yet. Be the first!'));
  list.forEach((s) => box.appendChild(el('li', '', s.name + ' — ' + fmtValue(m, s.value))));
  $('worldTitle').textContent = 'Worldwide · ' + MODE_NAMES[m] + (m === 'daily' || m === 'weekly' ? ' · ' + onlineDay(m) : '');
}
// the game-over screen: a button to send this result
function offerOnline() {
  const b = $('sendWorld'); if (!b) return;
  const v = replaying ? null : onlineValue(mode, g1, gameInfo().won);
  pendingOnline = v ? { mode, value: v } : null;
  b.classList.toggle('hidden', !(online.on && v));
  b.textContent = 'Send to world board';
  b.disabled = false;
}
let pendingOnline = null;
async function sendWorld() {
  if (!pendingOnline || onlineBusy) return;
  onlineBusy = true;
  const b = $('sendWorld'); b.disabled = true; b.textContent = 'Sending…';
  const rep = online.verify ? loadReplays().find((x) => x.date === lastReplayId && x.mode === pendingOnline.mode) : null;
  const r = await onlineSubmit(pendingOnline.mode, store.get('tetris-name') || (nameInput.value || '').trim() || 'Player', pendingOnline.value, rep ? replayToText(rep) : undefined);
  onlineBusy = false;
  b.textContent = r.ok ? 'Sent ✓ rank #' + r.rank : 'Failed: ' + r.why;
  b.disabled = !!r.ok;
}
function renderOnline() {
  $('onlineToggle').textContent = 'Online scores: ' + (online.on ? 'on' : 'off');
  $('onlineUrl').value = online.url;
  $('onlineVerify').textContent = 'Send replay for checking: ' + (online.verify ? 'on' : 'off');
  showWorld(GHOST_MODES.includes(mode) || mode === 'daily' || mode === 'weekly' ? mode : 'marathon');
}
PANEL_HOOKS.online = () => { onlineSay(''); renderOnline(); };
function bindOnline() {
  $('btnOnline').addEventListener('click', (e) => { openPanel('online'); e.currentTarget.blur(); });
  $('onlineSave').addEventListener('click', () => {
    const url = cleanOnlineUrl($('onlineUrl').value);
    if (!url) { setOnline({ on: false, url: '' }); onlineSay('That is not a valid address. It should look like https://tetris-scores.yourname.workers.dev', false); renderOnline(); return; }
    setOnline({ url });
    onlineSay('Address saved. Now switch online scores on.', true); renderOnline();
  });
  $('onlineToggle').addEventListener('click', () => {
    if (!online.url) { onlineSay('Save your Worker address first.', false); return; }
    setOnline({ on: !online.on }); onlineSay(online.on ? 'On: your finished games can be sent to the world board.' : 'Off: nothing is sent.', true); renderOnline();
  });
  $('onlineVerify').addEventListener('click', () => { setOnline({ verify: !online.verify }); onlineSay(online.verify ? 'Your replay goes with each score, so a server that checks replays can accept it.' : 'Only the score is sent.', true); renderOnline(); });
  $('sendWorld').addEventListener('click', sendWorld);
  $('onlineClose').addEventListener('click', closePanel);
  $('worldPrev').addEventListener('click', () => { const i = ONLINE_MODES.indexOf(worldMode); worldMode = ONLINE_MODES[(i + ONLINE_MODES.length - 1) % ONLINE_MODES.length]; showWorld(worldMode); });
  $('worldNext').addEventListener('click', () => { const i = ONLINE_MODES.indexOf(worldMode); worldMode = ONLINE_MODES[(i + 1) % ONLINE_MODES.length]; showWorld(worldMode); });
}
let worldMode = 'marathon';
