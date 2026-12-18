// replay.js: record a game as the list of keys you pressed, then play it back exactly.
// This works because the game is deterministic: same seed + same key presses at the same steps = same game.
// Needs: main.js state (mode, runSeeds, simStep, replaying...), storage via `store`.
const REPLAY_KEY = 'tetris-replays';
const REPLAY_MAX_SAVED = 5;
const REPLAY_ACTIONS = ['left', 'right', 'down', 'rotate', 'drop', 'hold'];
let replaySpeed = 1;
let recording = null;            // the game being recorded: { mode, s1, s2, ai, puzzle, inputs: [[step, player, actionIndex], ...] }
let replayData = null;           // the replay being watched
let replayPos = 0;

function beginRecording(opts) {
  if (replaying) return;       // watching a replay: startMode was called by the replay itself
  if (mode === 'rogue' || mode === 'practice') { recording = null; return; }   // the boosts you pick happen between steps, so a run cannot be replayed
  recording = {
    mode, s1: runSeeds.s1, s2: runSeeds.s2, ai: aiLevel,
    puzzle: mode === 'puzzle' ? (customPuzzle ? encodePuzzle(customPuzzle) : null) : null,
    puzzleIdx: mode === 'puzzle' && !customPuzzle ? puzzleIdx : 0,
    rules: runRules || runVs, pack: packId,
    inputs: [], date: Date.now(),
  };
}
// called from input.js for every action a player does
function recordInput(game, name) {
  if (!recording || replaying) return;
  const a = REPLAY_ACTIONS.indexOf(name);
  if (a < 0) return;
  recording.inputs.push([simStep, game === g2 ? 2 : 1, a]);
}

// ---------- storage ----------
// packed text: "step.player.action;step.player.action;..." keeps a long game small
const packInputs = (inputs) => inputs.map((i) => i[0] + '.' + i[1] + '.' + i[2]).join(';');
function unpackInputs(s) {
  if (typeof s !== 'string' || !s) return [];
  const out = [];
  for (const part of s.split(';')) {
    const [a, b, c] = part.split('.').map(Number);
    if (Number.isInteger(a) && (b === 1 || b === 2) && c >= 0 && c < REPLAY_ACTIONS.length) out.push([a, b, c]);
  }
  return out;
}
function loadReplays() {
  try {
    const a = JSON.parse(store.get(REPLAY_KEY) || '[]');
    return Array.isArray(a) ? a.filter((r) => r && typeof r.mode === 'string' && Object.prototype.hasOwnProperty.call(MODE_NAMES, r.mode) && typeof r.inputs === 'string' && Number.isFinite(r.s1)) : [];
  } catch (e) { return []; }
}
function saveReplays(list) { store.set(REPLAY_KEY, JSON.stringify(list.slice(0, REPLAY_MAX_SAVED + 1))); }

// The newest finished game is always kept as "last game" (slot 0, flagged auto). Saved ones are kept up to 5.
function finishRecording(summary) {
  if (!recording || replaying) return;
  const r = Object.assign({}, recording, { inputs: packInputs(recording.inputs), summary, auto: true });
  const rest = loadReplays().filter((x) => !x.auto);
  saveReplays([r, ...rest]);
  lastReplayId = r.date;
  if (typeof considerBest === 'function') considerBest(r);
}
let lastReplayId = null;
function saveLastReplay() {   // the "Save replay" button: pin the newest game
  const list = loadReplays();
  const r = list.find((x) => x.date === lastReplayId);
  if (!r) return false;
  const pinned = list.filter((x) => !x.auto && x.date !== r.date);
  r.auto = false;
  saveReplays([...pinned, r].sort((a, b) => b.date - a.date).slice(0, REPLAY_MAX_SAVED));
  return true;
}
function deleteReplay(date) { saveReplays(loadReplays().filter((r) => r.date !== date)); }

// ---------- playback ----------
function startReplay(r) {
  const inputs = unpackInputs(r.inputs);
  let puzzle = null;
  if (r.puzzle) { puzzle = parsePuzzle(r.puzzle); if (!puzzle) return false; }
  if (r.mode === 'puzzle' && !puzzle) { packId = PACKS.some((p) => p.id === r.pack) ? r.pack : 'classic'; puzzleIdx = Math.max(0, Math.min(packList().length - 1, r.puzzleIdx | 0)); }
  if (r.mode === 'cpu' && AI_LEVELS[r.ai]) aiLevel = r.ai;
  flushStats();                         // count the zen / trainer session you are leaving
  hidePanel(); paused = false;
  const hl = cleanHighlight(r.highlight);
  replayData = { inputs, mode: r.mode, from: hl ? hl.from : 0, stop: hl ? hl.stop : 0, fast: !!(hl && hl.from > 0) };
  replayPos = 0; replaySpeed = replayData.fast ? 16 : 1;
  replaying = true;
  startMode(r.mode, { s1: r.s1, s2: r.s2, puzzle, rules: r.rules, vs: r.rules });
  g1.tag.textContent = 'REPLAY · ' + MODE_NAMES[r.mode];
  refreshReplayUI();
  return true;
}
function feedReplay() {   // called at the start of each step: do the key presses that were made at this step
  if (!replayData) return;
  if (replayData.fast && simStep >= replayData.from) { replayData.fast = false; replaySpeed = 1; refreshReplayUI(); notice('Highlight', 'The highlight starts here.'); }   // skipped quickly up to here
  if (replayData.stop && simStep >= replayData.stop && !replayData.stopped) { replayData.stopped = true; paused = true; refreshReplayUI(); notice('Highlight', 'The highlight ends here. Press Play to keep watching.'); }
  const list = replayData.inputs;
  while (replayPos < list.length && list[replayPos][0] <= simStep) {
    const [, p, a] = list[replayPos++];
    (p === 2 && (mode === 'versus' || mode === 'online') ? g2 : g1).act(REPLAY_ACTIONS[a]);
  }
}
function exitReplay() {
  if (!replaying) return;
  if (replayData && replayData.live) { replaying = false; replayData = null; replaySpeed = 1; specStop(); ended = true; startMode('marathon'); return; }   // leaving a match you were watching
  replaying = false; replayData = null; replaySpeed = 1;
  ended = true;                         // so the replayed game is not counted as a session
  startMode(mode === 'puzzle' && customPuzzle ? 'puzzle' : mode, customPuzzle ? { puzzle: customPuzzle } : null);
}
function setReplaySpeed(s) { replaySpeed = s; refreshReplayUI(); }
function refreshReplayUI() {
  const bar = $('replayBar');
  if (!bar) return;
  bar.classList.toggle('show', !!replaying);
  [1, 2, 4].forEach((s) => $('rpSpeed' + s).classList.toggle('active', replaySpeed === s));
  $('rpPause').textContent = paused ? 'Play' : 'Pause';
}

// ---------- panel ----------
function replayTitle(r) {
  const s = r.summary || {};
  const d = new Date(r.date);
  const when = d.getDate() + '/' + (d.getMonth() + 1) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return (r.auto ? 'Last game' : 'Saved') + ' · ' + MODE_NAMES[r.mode] + ' · ' + (s.text || '') + ' · ' + when;
}
function renderReplays() {
  const box = $('replayList');
  while (box.firstChild) box.removeChild(box.firstChild);
  const list = loadReplays();
  $('replayEmpty').classList.toggle('hidden', list.length > 0);
  list.forEach((r) => {
    const row = el('div', 'rrow');
    row.appendChild(el('span', '', replayTitle(r)));
    const w = el('button', 'primary', tr('Watch')); w.addEventListener('click', () => startReplay(r));
    const an = el('button', '', tr('Analyse')); an.addEventListener('click', () => openAnalysis(r));
    const h = el('button', '', tr('Highlight')); h.addEventListener('click', () => openHighlight(r));
    const l = el('button', '', tr('Link')); l.addEventListener('click', () => { shareReplay(r, $('replayLinkBox'), l); });
    const d = el('button', '', tr('Delete')); d.addEventListener('click', () => { deleteReplay(r.date); renderReplays(); });
    row.appendChild(w); row.appendChild(an); row.appendChild(h); row.appendChild(l); row.appendChild(d);
    box.appendChild(row);
  });
}
// ---------- highlight editor: pick the part of a game to share ----------
let hlReplay = null;
const replaySteps = (r) => { const l = unpackInputs(r.inputs); return Math.max((r.summary && r.summary.steps) | 0, l.length ? l[l.length - 1][0] + 60 : 60); };
function openHighlight(r) {
  hlReplay = r;
  const n = replaySteps(r);
  $('hlFrom').max = n; $('hlStop').max = n;
  $('hlFrom').value = 0; $('hlStop').value = n;
  $('hlBox').classList.remove('hidden'); $('hlShare').textContent = 'Copy highlight link';
  refreshHighlight();
}
function highlightRange() { const f = parseInt($('hlFrom').value, 10) || 0, s = parseInt($('hlStop').value, 10) || 0; return { from: Math.min(f, Math.max(0, s - 60)), stop: Math.max(s, 60) }; }
function refreshHighlight() {
  const h = highlightRange();
  $('hlText').textContent = 'From ' + fmtTime(h.from * STEP_MS, true) + ' to ' + fmtTime(h.stop * STEP_MS, true) + ' (' + fmtTime((h.stop - h.from) * STEP_MS, true) + ' long)';
}
PANEL_HOOKS.replays = () => { renderReplays(); $('hlBox').classList.add('hidden'); hlReplay = null; };
function bindReplay() {
  $('rpExit').addEventListener('click', () => exitReplay());
  $('rpPause').addEventListener('click', () => { if (replaying) { paused = !paused; appEl.classList.toggle('paused', false); refreshReplayUI(); } });
  [1, 2, 4].forEach((s) => $('rpSpeed' + s).addEventListener('click', () => setReplaySpeed(s)));
  $('saveReplay').addEventListener('click', (e) => { $('saveReplay').textContent = saveLastReplay() ? 'Replay saved ✓' : 'Could not save'; e.currentTarget.blur(); });
  ['hlFrom', 'hlStop'].forEach((id) => $(id).addEventListener('input', refreshHighlight));
  $('hlShare').addEventListener('click', () => { if (hlReplay) shareReplay(hlReplay, $('replayLinkBox'), $('hlShare'), cleanHighlight(highlightRange())); });
  $('hlWatch').addEventListener('click', () => { if (hlReplay) startReplay(Object.assign({}, hlReplay, { highlight: cleanHighlight(highlightRange()) })); });
  $('replaysClose').addEventListener('click', closePanel);
}
