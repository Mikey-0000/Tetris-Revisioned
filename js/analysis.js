// analysis.js: look back at a finished game. It plays the replay again on a hidden board, asks the computer where it
// would have put each piece, and reports: the moves that cost you most, your stack height over time, and your finesse
// (how many key presses you used compared with the fewest possible). Also lets you jump to a moment or practise from it.
// Needs: ai.js, game.js (judge: lastPlaced/lastLoss), replay.js, share.js (cleanHighlight), modes.js.
const ANALYSIS_MODES = ['marathon', 'ultra', 'hard', 'invisible', 'flip', 'blitz', 'survival', 'sprint', 'cheese', 'daily', 'weekly', 'custom'];
const ANALYSIS_MAX_STEPS = 60 * 60 * 15;   // 15 minutes of play

// ---------- finesse ----------
// The fewest key presses to put a piece in its final spot, if gravity is ignored. A tap (left / right / rotate) is one press and
// so is holding a direction until the wall (DAS). Returns { cost, plan } or null when the spot cannot be reached this way.
function finesseBest(game, kind, target) {
  const turn = (cells) => cells.map(([x, y]) => [3 - y, x]);
  const key = (cells, x) => x + '|' + cells.map((c) => c.join(',')).join(';');
  const tkey = key(target.cells, target.x);
  const start = { cells: SHAPES[kind], x: 3, cost: 0, plan: [] };
  const seen = new Set([key(start.cells, start.x)]);
  let layer = [start];
  while (layer.length) {
    const next = [];
    for (const s of layer) {
      if (key(s.cells, s.x) === tkey) return { cost: s.cost, plan: s.plan };
      const tries = [];
      if (game.fits(s.cells, s.x - 1, 0)) tries.push([s.cells, s.x - 1, 'L']);
      if (game.fits(s.cells, s.x + 1, 0)) tries.push([s.cells, s.x + 1, 'R']);
      let x = s.x; while (game.fits(s.cells, x - 1, 0)) x--; if (x < s.x - 1) tries.push([s.cells, x, 'DAS←']);
      x = s.x; while (game.fits(s.cells, x + 1, 0)) x++; if (x > s.x + 1) tries.push([s.cells, x, 'DAS→']);
      const turned = turn(s.cells);
      for (const dx of [0, -1, 1, -2, 2]) if (game.fits(turned, s.x + dx, 0)) { tries.push([turned, s.x + dx, '⟳']); break; }
      for (const [cells, nx, label] of tries) {
        const k = key(cells, nx);
        if (seen.has(k)) continue;
        seen.add(k); next.push({ cells, x: nx, cost: s.cost + 1, plan: s.plan.concat(label) });
      }
    }
    layer = next;
  }
  return null;
}
// How many separate presses did the player make? events = [{ name, step }] for left/right/rotate (a held key repeats quickly: one press).
function countPresses(events) {
  let n = 0, prev = null, size = 0;
  for (const e of events) {
    if (e.name === 'rotate') { n++; prev = null; continue; }
    const gap = prev ? e.step - prev.step : 999;
    const sameRun = prev && prev.name === e.name && (gap <= 4 || (size === 1 && gap <= 14));   // repeats are about 2 steps apart, the first repeat comes after the DAS delay
    if (sameRun) size++; else { n++; size = 1; }
    prev = e;
  }
  return n;
}

// ---------- the analysis itself ----------
const rowsOf = (grid) => grid.map((r) => r.map((c) => (c ? 'X' : '.')).join('')).reverse();   // bottom row first, like puzzles
const stackHeight = (grid) => { const i = grid.findIndex((r) => r.some(Boolean)); return i < 0 ? 0 : ROWS - i; };
function analysisGame(r) {
  const gm = new Game(3, document.createElement('div'));
  const week = r.mode === 'weekly' ? weekFromSeed(r.s1) || weekKey() : '';
  const cfg = { hard: { startLevel: HARD_START_LEVEL, hideGhost: true, hideNext: true }, survival: { survival: true }, cheese: { cheese: CHEESE_ROWS },
    invisible: { fxMode: 'invisible' }, flip: { fxMode: 'flip' }, blitz: { blitz: true }, weekly: week ? weeklyTwist(week).cfg : null,
    custom: { rules: cleanRules(r.rules) } }[r.mode];
  gm.configure(Object.assign({ seed: r.s1, trainer: true }, cfg));
  gm.reset();
  return gm;
}
// Runs `stepsPerSlice` steps at a time. onDone(result) when finished; onProgress(0..1) in between. slice = false runs it all at once (tests).
function analyseReplay(r, onDone, opts) {
  opts = opts || {};
  if (!r || !ANALYSIS_MODES.includes(r.mode)) { onDone(null); return; }
  const inputs = unpackInputs(r.inputs);
  const lastStep = inputs.length ? inputs[inputs.length - 1][0] : 0;
  const known = r.summary && r.summary.steps > 0;   // a saved game knows how long it ran; for a link, play on a little after the last key press
  const maxStep = Math.min(ANALYSIS_MAX_STEPS, known ? r.summary.steps + 1 : lastStep + 60);
  const gm = analysisGame(r);
  const pieces = [];
  let pos = 0, step = 0, events = [], usedHold = false, lastEnd = 0;
  gm.onJudge = (good) => {
    const p = gm.lastPlaced;
    const before = gm.grid;     // the piece is not on the board yet
    const fin = !usedHold ? finesseBest(gm, p.kind, p) : null;
    const actual = countPresses(events);
    pieces.push({
      n: pieces.length + 1, step, from: lastEnd, kind: p.kind, good, loss: gm.lastLoss || 0, why: good ? '' : gm.lastWhy || '',
      height: stackHeight(before), rows: rowsOf(before), queue: gm.queue.slice(0, 5),
      finesse: fin ? { best: fin.cost, actual, plan: fin.plan, perfect: actual <= fin.cost } : null,
    });
    events = []; usedHold = false; lastEnd = step;
  };
  const prevQuiet = sfxQuiet; sfxQuiet = true;
  const slice = opts.slice === false ? Infinity : 2500;
  const run = () => {
    sfxQuiet = true;
    for (let n = 0; n < slice && step < maxStep && !gm.over; n++, step++) {
      while (pos < inputs.length && inputs[pos][0] <= step) {
        const name = REPLAY_ACTIONS[inputs[pos++][2]];
        const did = gm.act(name);
        if (did && (name === 'left' || name === 'right' || name === 'rotate')) events.push({ name, step });
        if (did && name === 'hold') { usedHold = true; events = []; }
      }
      gm.update(STEP_MS);
    }
    sfxQuiet = prevQuiet;
    const done = gm.over || step >= maxStep;
    if (!done) { if (opts.onProgress) opts.onProgress(step / maxStep); setTimeout(run, 0); return; }
    onDone(summariseAnalysis(r, pieces, gm, step));
  };
  run();
}
function summariseAnalysis(r, pieces, gm, steps) {
  const n = pieces.length;
  const losses = pieces.filter((p) => p.loss > 0).map((p) => p.loss).sort((a, b) => a - b);
  const cut = losses.length ? losses[Math.floor(losses.length * 0.8)] : Infinity;   // the worst fifth of your misses
  pieces.forEach((p) => { p.big = p.loss > 0 && p.loss >= cut; });
  const fin = pieces.filter((p) => p.finesse);
  const secs = Math.max(1, gm.time / 1000);
  return {
    mode: r.mode, pieces, score: gm.score, lines: gm.lines, seconds: secs, pps: n / secs,
    matched: pieces.filter((p) => p.good).length, accuracy: n ? Math.round((100 * pieces.filter((p) => p.good).length) / n) : 0,
    worst: pieces.filter((p) => p.big).sort((a, b) => b.loss - a.loss).slice(0, 5),
    finesse: { rated: fin.length, perfect: fin.filter((p) => p.finesse.perfect).length, extra: fin.reduce((a, p) => a + Math.max(0, p.finesse.actual - p.finesse.best), 0),
      worst: fin.filter((p) => !p.finesse.perfect).sort((a, b) => (b.finesse.actual - b.finesse.best) - (a.finesse.actual - a.finesse.best)).slice(0, 3) },
    steps,
  };
}

// ---------- practise from a moment ----------
function practiceOptions(snap) {   // snap: { rows (bottom first), kind, queue }
  return { startRows: snap.rows.slice(0, ROWS - 2), firstPieces: [snap.kind].concat(snap.queue) };
}
function practiceFrom(snap) {
  hidePanel(); paused = false; appEl.classList.remove('paused');
  if (replaying) { replaying = false; replayData = null; replaySpeed = 1; }
  startMode('practice', { practice: practiceOptions(snap) });
}
function takeOverNow() {   // from the replay bar: continue the board that is on the screen
  if (!replaying || !g1.piece) return false;
  practiceFrom({ rows: rowsOf(g1.grid), kind: g1.piece.kind, queue: g1.queue.slice(0, 5) });
  return true;
}
function watchMoment(r, p) {
  const hl = cleanHighlight({ from: Math.max(0, p.step - 150), stop: p.step + 240 });
  hidePanel(); startReplay(Object.assign({}, r, { highlight: hl }));
}

// ---------- the panel ----------
let analysisFor = null, analysisResult = null;
function openAnalysis(r) {
  analysisFor = r; analysisResult = null;
  openPanel('analysis');
  $('anBody').classList.add('hidden');
  $('anStatus').textContent = ANALYSIS_MODES.includes(r.mode) ? 'Replaying the game and asking the computer about every piece…' : 'Analysis works for single-player games, not ' + MODE_NAMES[r.mode] + '.';
  if (!ANALYSIS_MODES.includes(r.mode)) return;
  analyseReplay(r, (res) => { analysisResult = res; renderAnalysis(); }, { onProgress: (f) => { $('anStatus').textContent = 'Analysing… ' + Math.round(f * 100) + '%'; } });
}
function renderAnalysis() {
  const a = analysisResult;
  if (!a || !a.pieces.length) { $('anStatus').textContent = 'Nothing to analyse: that game has no pieces placed.'; return; }
  $('anStatus').textContent = '';
  $('anBody').classList.remove('hidden');
  const sum = $('anSummary'); while (sum.firstChild) sum.removeChild(sum.firstChild);
  [['Pieces', a.pieces.length], ['Pieces / sec', a.pps.toFixed(2)], ['Matched the computer', a.accuracy + '%'], ['Perfect finesse', a.finesse.rated ? Math.round((100 * a.finesse.perfect) / a.finesse.rated) + '%' : '–']]
    .forEach(([k, v]) => { const c = el('div', 'stat'); c.appendChild(el('b', '', String(v))); c.appendChild(el('span', '', k)); sum.appendChild(c); });
  const tl = $('anTimeline'); while (tl.firstChild) tl.removeChild(tl.firstChild);
  a.pieces.forEach((p) => {
    const col = el('button', 'tcol' + (p.big ? ' big' : p.loss > 0 ? ' miss' : ''));
    col.title = 'Piece ' + p.n + ' (' + p.kind + ')' + (p.big ? ' · a costly move' : p.good ? ' · matched the computer' : '');
    col.setAttribute('aria-label', col.title);
    const bar = el('i'); bar.style.height = Math.max(4, Math.round((100 * p.height) / ROWS)) + '%'; col.appendChild(bar);
    col.addEventListener('click', () => watchMoment(analysisFor, p));
    tl.appendChild(col);
  });
  const worst = $('anWorst'); while (worst.firstChild) worst.removeChild(worst.firstChild);
  $('anWorstEmpty').classList.toggle('hidden', a.worst.length > 0);
  a.worst.forEach((p) => {
    const row = el('div', 'rrow');
    row.appendChild(el('span', '', 'Piece ' + p.n + ' (' + p.kind + ', at ' + fmtTime(p.step * STEP_MS) + '): ' + (p.why || 'the computer found a flatter spot.')));
    const w = el('button', '', tr('Watch')); w.addEventListener('click', () => watchMoment(analysisFor, p));
    const t = el('button', 'primary', 'Try it'); t.addEventListener('click', () => practiceFrom({ rows: p.rows, kind: p.kind, queue: p.queue }));
    row.appendChild(w); row.appendChild(t); worst.appendChild(row);
  });
  const fin = $('anFinesse'); while (fin.firstChild) fin.removeChild(fin.firstChild);
  if (!a.finesse.rated) fin.appendChild(el('p', 'note', 'No pieces could be rated for finesse.'));
  else {
    fin.appendChild(el('p', 'note', a.finesse.perfect + ' of ' + a.finesse.rated + ' pieces used the fewest possible presses; ' + a.finesse.extra + ' extra press' + (a.finesse.extra === 1 ? '' : 'es') + ' in total.'));
    a.finesse.worst.forEach((p) => fin.appendChild(el('p', 'note', 'Piece ' + p.n + ' (' + p.kind + '): you used ' + p.finesse.actual + ', the shortest way is ' + p.finesse.best + ': ' + p.finesse.plan.join(' ') + '.')));
  }
}
PANEL_HOOKS.analysis = () => {};
function bindAnalysis() {
  $('anClose').addEventListener('click', () => { openPanel('replays'); });
  $('rpTake').addEventListener('click', () => { takeOverNow(); });
}
