// stats.js: lifetime numbers saved in the browser, and the Stats panel (totals, score graph, puzzle progress, achievements).
// Needs: util.js, constants.js, puzzles.js, achievements.js, menu.js (PANEL_HOOKS)
const STATS_KEY = 'tetris-stats';
const HISTORY_MAX = 60;
const EMPTY_STATS = () => ({ games: 0, lines: 0, pieces: 0, tspins: 0, tetrises: 0, maxCombo: 0, playMs: 0, history: [], solved: [], ach: {}, daily: [], days: [] });

function loadStats() {
  const s = EMPTY_STATS();
  try {
    const raw = JSON.parse(store.get(STATS_KEY) || '{}');
    if (raw && typeof raw === 'object') {
      ['games', 'lines', 'pieces', 'tspins', 'tetrises', 'maxCombo', 'playMs'].forEach((k) => { if (Number.isFinite(raw[k]) && raw[k] >= 0) s[k] = raw[k]; });
      if (Array.isArray(raw.history)) s.history = raw.history.filter((h) => h && MODE_NAMES[h.mode] && Number.isFinite(h.score)).slice(-HISTORY_MAX);
      if (Array.isArray(raw.solved)) s.solved = raw.solved.filter((n) => (Number.isInteger(n) && n >= 0) || (typeof n === 'string' && /^[a-z]+:\d+$/.test(n)));   // classic puzzles are plain numbers, other packs 'pack:number'
      if (raw.ach && typeof raw.ach === 'object') Object.keys(raw.ach).forEach((k) => { if (Number.isFinite(raw.ach[k])) s.ach[k] = raw.ach[k]; });
      if (Array.isArray(raw.days)) s.days = cleanDays(raw.days);
      if (Array.isArray(raw.daily)) s.daily = raw.daily.filter((d) => typeof d === 'string').slice(-400);
    }
  } catch (e) { /* start fresh */ }
  return s;
}
function saveStats(s) { store.set(STATS_KEY, JSON.stringify(s)); }

// What happened in the game on screen. `value` is what goes in the graph (score, or time for sprint / survival).
function gameInfo() {
  const g = g1;
  const two = isTwoBoards(mode);
  let won = false;
  if (mode === 'sprint') won = g.lines >= SPRINT_GOAL;
  else if (mode === 'puzzle') won = puzzleSolved;
  else if (two) won = mode === 'online' && netIsGuest() ? g1.over && !g2.over : g2.over && !g1.over;
  else if (TIME_LIMIT[mode]) won = !g.over;
  else if (mode === 'cheese') won = g.garbageLeft() === 0 && !g.over;
  const ms = Math.round(g.time);
  return {
    mode, won, ms, ai: mode === 'cpu' ? aiLevel : null, custom: !!customPuzzle,
    lines: g.lines, pieces: g.pieces, tspins: g.tspins, tetrises: g.tetrises, maxCombo: g.maxCombo,
    value: mode === 'sprint' || mode === 'survival' || mode === 'cheese' ? ms : g.score,
    streak: g.trainer ? g.trainer.best : 0,
    pack: packId, idx: puzzleIdx, stars: lastStars,
  };
}

// Add one finished game to the lifetime numbers. `history` = false for sessions that have no score (zen, trainer).
function recordGame(info, history) {
  const s = loadStats();
  s.games++; s.lines += info.lines; s.pieces += info.pieces; s.tspins += info.tspins; s.tetrises += info.tetrises;
  s.maxCombo = Math.max(s.maxCombo, info.maxCombo); s.playMs += info.ms;
  if (info.ms >= 5000 || info.lines > 0) noteDayPlayed(s);   // a real game counts as a day played
  if (history && info.value > 0 && !((info.mode === 'sprint' || info.mode === 'cheese') && !info.won)) {
    s.history.push({ t: Date.now(), mode: info.mode, score: info.value });
    s.history = s.history.slice(-HISTORY_MAX);
  }
  if (info.mode === 'puzzle' && info.won && !info.custom) {
    const pk = info.pack || 'classic', ix = info.idx != null ? info.idx : puzzleIdx;
    const sk = pk === 'classic' ? ix : pk + ':' + ix;
    if (!s.solved.includes(sk)) s.solved.push(sk);
  }
  if (info.mode === 'daily' && info.won && !s.daily.includes(todayKey())) s.daily.push(todayKey());
  saveStats(s);
  checkAchievements('end', info, s);
}
function afterGame() {   // called when a game ends (from showOver)
  if (replaying) return;
  const info = gameInfo();
  recordGame(info, true);
  if (typeof campaignAfter === 'function') campaignAfter(info);
  if (typeof finishRecording === 'function') {
    const text = info.mode === 'cheese' ? (info.won ? fmtTime(info.ms, true) : 'buried')
      : info.mode === 'sprint' ? (info.won ? fmtTime(info.ms, true) : info.lines + ' lines')
      : info.mode === 'survival' ? fmtTime(info.ms) : info.mode === 'puzzle' ? (info.won ? 'solved' : 'failed') : isTwoBoards(info.mode) ? (info.won ? 'win' : 'loss') : String(info.value);
    finishRecording({ text, value: info.value, won: info.won, steps: simStep });
  }
  const b = $('saveReplay'); if (b) { b.textContent = 'Save replay'; b.classList.remove('hidden'); }
}
function flushStats() {   // zen and trainer never end: count the session when you leave it
  if (ended || replaying || !(mode === 'zen' || mode === 'trainer') || g1.pieces < 1) return;
  recordGame(gameInfo(), false);
  g1.pieces = 0;   // never count the same session twice
}

// ---------- the panel ----------
let statsMode = 'marathon';
const GRAPH_MODES = ['marathon', 'ultra', 'hard', 'daily', 'weekly', 'blitz', 'invisible', 'flip', 'sprint', 'cheese', 'survival', 'coop', 'rogue'];

function renderStats() {
  const s = loadStats();
  const box = $('statTotals');
  while (box.firstChild) box.removeChild(box.firstChild);
  const hrs = s.playMs / 3600000;
  [['Games played', s.games], ['Lines cleared', s.lines], ['Pieces placed', s.pieces], ['T-spins', s.tspins], ['Tetrises', s.tetrises],
   ['Best combo', s.maxCombo], ['Time played', hrs >= 1 ? hrs.toFixed(1) + ' h' : Math.round(s.playMs / 60000) + ' min'], ['Daily challenges', s.daily.length]]
    .forEach(([k, v]) => { const c = el('div', 'stat'); c.appendChild(el('b', '', String(v))); c.appendChild(el('span', '', k)); box.appendChild(c); });

  renderStreaks(s);
  const pills = $('statPills');
  while (pills.firstChild) pills.removeChild(pills.firstChild);
  GRAPH_MODES.forEach((m) => {
    const b = el('button', statsMode === m ? 'active' : '', MODE_NAMES[m]);
    b.addEventListener('click', () => { statsMode = m; renderStats(); });
    pills.appendChild(b);
  });
  const graph = $('statGraph');
  while (graph.firstChild) graph.removeChild(graph.firstChild);
  const data = s.history.filter((h) => h.mode === statsMode).slice(-20);
  $('statGraphEmpty').classList.toggle('hidden', data.length > 0);
  const max = Math.max(1, ...data.map((d) => d.score));
  data.forEach((d, i) => {
    const bar = el('div', 'bar');
    const fill = el('i');
    fill.style.height = Math.max(4, Math.round((100 * d.score) / max)) + '%';
    fill.title = fmtValue(statsMode, d.score);
    if (i === data.length - 1) fill.classList.add('latest');
    bar.appendChild(fill);
    bar.appendChild(el('span', '', fmtValue(statsMode, d.score)));
    graph.appendChild(bar);
  });

  const dots = $('statPuzzles');
  while (dots.firstChild) dots.removeChild(dots.firstChild);
  PACKS.forEach((pack) => {
    const pr = packProgress[pack.id];
    const row = el('div', 'packrow');
    row.appendChild(el('span', 'packname', pack.name));
    pack.puzzles.forEach((p, i) => {
      const st = pr.s[i] || 0;
      row.appendChild(el('span', 'dot' + (st ? ' done' : i <= pr.u ? ' open' : ''), st ? '★'.repeat(st) : String(i + 1)));
    });
    dots.appendChild(row);
  });
  $('statPuzzleText').textContent = Object.keys(packProgress).reduce((n, id) => n + Object.keys(packProgress[id].s).length, 0) + ' puzzles solved · ' + totalStars() + ' stars';

  const list = $('achList');
  while (list.firstChild) list.removeChild(list.firstChild);
  const got = ACHIEVEMENTS.filter((a) => s.ach[a.id]).length;
  $('achCount').textContent = got + ' of ' + ACHIEVEMENTS.length;
  ACHIEVEMENTS.forEach((a) => {
    const on = !!s.ach[a.id];
    const row = el('div', 'ach' + (on ? ' got' : ''));
    row.appendChild(el('b', '', (on ? '★ ' : '☆ ') + a.name));
    row.appendChild(el('span', '', a.desc));
    list.appendChild(row);
  });
}
PANEL_HOOKS.stats = renderStats;
function bindStats() {
  $('statsClose').addEventListener('click', closePanel);
  $('statsReset').addEventListener('click', () => { if (confirm('Erase all your stats and achievements?')) { saveStats(EMPTY_STATS()); renderStats(); } });
}
