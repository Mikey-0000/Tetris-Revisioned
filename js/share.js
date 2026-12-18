// share.js: send a replay as a link, and race a "ghost" of your best run.
// A replay is just seeds + key presses, so it fits in a link:   tetris.html#replay=...
// Needs: replay.js (packInputs, startReplay...), puzzles.js, rules.js, leaderboard.js (better), main.js state.
const REPLAY_LINK_VERSION = 1;
const REPLAY_LINK_MAX_INPUTS = 40000;
const BEST_KEY = 'tetris-best';
const notice = (name, desc) => showToast({ name, desc, quiet: true });   // a message in the corner (no jingle)

// ---------- a replay as text ----------
// each key press = 1 character (who pressed what, in base 36) + how many steps after the one before (base 36), joined by commas
function replayToText(r, hl) {   // hl = { from, stop } (steps) makes it a highlight: the link starts playing at 'from' and stops at 'stop'
  const inputs = unpackInputs(r.inputs);
  let prev = 0;
  const body = inputs.map(([step, p, a]) => {
    const d = step - prev; prev = step;
    return ((p - 1) * REPLAY_ACTIONS.length + a).toString(36) + d.toString(36);
  }).join(',');
  return JSON.stringify([REPLAY_LINK_VERSION, r.mode, r.s1, r.s2 || 0, r.ai || '', r.pack || '', r.puzzleIdx | 0, r.rules || null, r.puzzle || null, r.summary && r.summary.text ? String(r.summary.text).slice(0, 30) : '', body].concat(cleanHighlight(hl) ? [cleanHighlight(hl)] : []));
}
// A highlight is { from, stop }: both are step numbers (60 per second), from < stop, or null when it is not valid.
function cleanHighlight(h) {
  if (!h || typeof h !== 'object') return null;
  const from = h.from | 0, stop = h.stop | 0;
  if (!(Number.isInteger(h.from) && Number.isInteger(h.stop)) || from < 0 || stop <= from || stop > 60 * 60 * 60) return null;
  return { from, stop };
}
// Returns a replay object that startReplay() accepts, or null when the text is not a valid replay (links come from strangers).
function parseReplayText(text) {
  let a;
  try { a = JSON.parse(text); } catch (e) { return null; }
  if (!Array.isArray(a) || (a.length !== 11 && a.length !== 12) || a[0] !== REPLAY_LINK_VERSION) return null;
  const [, m, s1, s2, ai, pack, pIdx, rules, puzzle, label, body, hlRaw] = a;
  if (a.length === 12 && !cleanHighlight(hlRaw)) return null;
  if (typeof m !== 'string' || !Object.prototype.hasOwnProperty.call(MODE_NAMES, m) || m === 'zen' || m === 'trainer') return null;
  const seed = (n) => Number.isInteger(n) && n >= 0 && n <= 4294967295;
  if (!seed(s1) || !seed(s2)) return null;
  if (typeof body !== 'string' || body.length > REPLAY_LINK_MAX_INPUTS * 5) return null;
  const parts = body === '' ? [] : body.split(',');
  if (parts.length > REPLAY_LINK_MAX_INPUTS) return null;
  const out = [];
  let step = 0;
  for (const part of parts) {
    if (!/^[0-9a-b][0-9a-z]{1,6}$/.test(part)) return null;
    const code = parseInt(part[0], 36), d = parseInt(part.slice(1), 36);
    step += d;
    out.push(step + '.' + (code >= REPLAY_ACTIONS.length ? 2 : 1) + '.' + (code % REPLAY_ACTIONS.length));
  }
  let puz = null;
  if (puzzle != null) { if (typeof puzzle !== 'string' || !parsePuzzle(puzzle)) return null; puz = puzzle; }
  const r = {
    mode: m, s1, s2, ai: AI_LEVELS[ai] ? ai : 'medium',
    pack: PACKS.some((p) => p.id === pack) ? pack : 'classic',
    puzzleIdx: Number.isInteger(pIdx) && pIdx >= 0 && pIdx < 200 ? pIdx : 0,
    rules: m === 'custom' ? cleanRules(rules) : (m === 'versus' || m === 'cpu' || m === 'online') && rules ? cleanVs(rules) : null, puzzle: puz,
    inputs: out.join(';'), date: 0, summary: { text: typeof label === 'string' ? label.slice(0, 30) : '' }, shared: true, highlight: a.length === 12 ? cleanHighlight(hlRaw) : null,
  };
  return r;
}
function replayLink(r, hl) {
  const base = typeof location !== 'undefined' ? location.href.split('#')[0] : '';
  return base + '#replay=' + encodeURIComponent(replayToText(r, hl));
}
function loadReplayFromHash() {
  const h = typeof location !== 'undefined' ? location.hash : '';
  if (!h.startsWith('#replay=')) return false;
  let text = '';
  try { text = decodeURIComponent(h.slice(8)); } catch (e) { return false; }
  const r = parseReplayText(text);
  if (!r) { notice('Replay link', 'That replay link is not valid.'); return false; }
  return startReplay(r);
}
function shareReplay(r, box, btn, hl) {
  if (!r) { if (btn) btn.textContent = 'No game to share yet'; return Promise.resolve(false); }
  return copyText(replayLink(r, hl), box).then((ok) => { if (btn) btn.textContent = ok ? 'Link copied ✓' : 'Copy the link below'; return ok; });
}

// ---------- best runs (for the ghost) ----------
function loadBest() {
  try {
    const o = JSON.parse(store.get(BEST_KEY) || '{}');
    const out = {};
    if (o && typeof o === 'object') for (const m of GHOST_MODES) {
      const b = o[m];
      if (b && typeof b.inputs === 'string' && Number.isFinite(b.value) && Number.isInteger(b.steps) && b.steps > 0 && Number.isFinite(b.s1)) out[m] = b;
    }
    return out;
  } catch (e) { return {}; }
}
// called when a game has been saved as a replay: keep it if it beats the best run of that mode
function considerBest(r) {
  const s = r.summary || {};
  if (!GHOST_MODES.includes(r.mode) || !Number.isFinite(s.value) || !(s.value > 0) || !(s.steps > 0)) return false;
  if ((r.mode === 'sprint' || r.mode === 'cheese') && !s.won) return false;   // only finished runs make a ghost
  const all = loadBest(), old = all[r.mode];
  if (old && !better(r.mode, s.value, old.value)) return false;
  all[r.mode] = { mode: r.mode, s1: r.s1, s2: r.s2, inputs: r.inputs, value: s.value, steps: s.steps, text: s.text || String(s.value), rules: null, date: r.date };
  store.set(BEST_KEY, JSON.stringify(all));
  return true;
}
// ---------- racing the ghost ----------
function raceBest(m) {
  m = m || mode;
  const b = loadBest()[m];
  if (!GHOST_MODES.includes(m) || !b) { notice('Race your best', GHOST_MODES.includes(m) ? 'Finish a game in this mode first. Then you can race it.' : 'Racing is not available in this mode.'); return false; }
  hidePanel(); paused = false; appEl.classList.remove('paused');
  startMode(m, { ghost: Object.assign({}, b, { list: unpackInputs(b.inputs), pos: 0 }) });
  return true;
}
function feedGhost() {   // at the start of each step: do the key presses your best run made at this step
  if (!ghost || simStep > ghost.steps) return;
  const list = ghost.list;
  while (ghost.pos < list.length && list[ghost.pos][0] <= simStep) {
    const [, p, a] = list[ghost.pos++];
    if (p === 1) { sfxQuiet = true; g2.act(REPLAY_ACTIONS[a]); sfxQuiet = false; }
  }
}
function ghostVerdict() {
  if (!ghost) return '';
  const info = gameInfo();
  const timeMode = mode === 'sprint' || mode === 'cheese';
  if (timeMode && !info.won) return ' · Your ghost won the race.';
  if (info.value === ghost.value) return ' · A tie with your ghost.';
  const win = better(mode, info.value, ghost.value);
  const gap = Math.abs(info.value - ghost.value);
  const txt = timeMode || mode === 'survival' ? fmtTime(gap, true) : gap + ' points';
  return win ? ' · You beat your ghost by ' + txt + '!' : ' · Your ghost won by ' + txt + '.';
}
function bindShare() {
  $('btnGhost').addEventListener('click', (e) => { raceBest(GHOST_MODES.includes(mode) ? mode : 'marathon'); e.currentTarget.blur(); });
  $('raceBest').addEventListener('click', (e) => { raceBest(); e.currentTarget.blur(); });
  $('shareReplay').addEventListener('click', (e) => { shareReplay(loadReplays().find((r) => r.date === lastReplayId), $('replayShareBox'), $('shareReplay')); e.currentTarget.blur(); });
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('hashchange', loadReplayFromHash);
}
