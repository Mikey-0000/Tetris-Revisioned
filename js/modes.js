// modes.js: starting a mode (configuring both boards), puzzle navigation, restart, pack and AI switching.
// Needs: state.js and the feature files.
function startMode(m, opts) {
  opts = opts || {};
  if (typeof flushStats === 'function') flushStats();   // count a zen / trainer session you are leaving
  mode = m;
  if (!opts.keepSeries) series = null;
  stageIdx = opts.stage != null ? opts.stage : -1;
  if (m === 'puzzle') customPuzzle = opts.puzzle || null; else customPuzzle = null;
  ended = false; paused = false; pendingRecord = null;
  const two = isTwoBoards(m);
  ghost = GHOST_MODES.includes(m) && opts.ghost ? opts.ghost : null;
  g2.wrap.classList.toggle('hidden', !two && !ghost);
  document.body.classList.toggle('versus', two || !!ghost);
  g1.opp = two ? g2 : null;
  g2.opp = two ? g1 : null;
  const puzzle = currentPuzzle();
  runRules = m === 'custom' ? cleanRules(opts.rules || customRules) : null;
  runVs = two ? cleanVs(opts.vs || (replaying || m === 'online' ? null : vsOpts)) : null;
  if (m === 'rogue') rogueStart(opts.s1 != null ? opts.s1 : newSeed()); else rogue = null;
  coopShown = 0;
  runWeek = m === 'weekly' ? (opts.s1 != null ? weekFromSeed(opts.s1) : ghost ? weekFromSeed(ghost.s1) : weekKey()) || weekKey() : '';
  runSeeds = { s1: ghost ? ghost.s1 : opts.s1 != null ? opts.s1 : m === 'daily' ? seedFromText(todayKey()) : m === 'weekly' ? seedFromText('week-' + runWeek) : newSeed(), s2: opts.s2 != null ? opts.s2 : newSeed() };
  g1.tag.textContent = m === 'practice' ? 'PRACTICE · FROM A MOMENT' : m === 'coop' ? 'CO-OP' : m === 'rogue' ? 'RUN' : m === 'versus' ? 'PLAYER 1 · WASD' : m === 'cpu' ? 'YOU · WASD or ARROWS' : m === 'online' ? (netIsGuest() ? 'OPPONENT (HOST)' : 'YOU (HOST)') : ghost ? 'YOU'
    : m === 'puzzle' ? (customPuzzle ? 'CUSTOM PUZZLE' : (packId === 'classic' ? 'PUZZLE' : packById(packId).name.toUpperCase()) + ' ' + (puzzleIdx + 1) + ' · ' + puzzle.name.toUpperCase())
    : m === 'daily' ? 'DAILY · ' + todayKey() : m === 'weekly' ? 'WEEKLY · ' + runWeek + ' · ' + weeklyTwist(runWeek).name.toUpperCase() : m === 'trainer' ? 'TRAINER' : '';
  g2.tag.textContent = m === 'versus' ? 'PLAYER 2 · ARROWS' : m === 'cpu' ? 'COMPUTER · ' + aiLevel.toUpperCase() : m === 'online' ? (netIsGuest() ? 'YOU (GUEST)' : 'OPPONENT (GUEST)') : ghost ? 'GHOST · YOUR BEST ' + ghost.text : '';
  // each mode's special rules are handed to the board before it restarts
  const cfg = {
    hard: { startLevel: HARD_START_LEVEL, hideGhost: true, hideNext: true },
    zen: { zen: true },
    trainer: Object.assign({ zen: true, trainer: true }, drillOptions(trainerDrill)),
    survival: { survival: true },
    cheese: { cheese: CHEESE_ROWS },
    invisible: { fxMode: 'invisible' },
    flip: { fxMode: 'flip' },
    blitz: { blitz: true },
    weekly: weeklyTwist(runWeek).cfg,
    custom: { rules: runRules },
    puzzle: { preset: puzzle },
  }[m];
  const cfgFinal = opts.practice ? Object.assign({}, cfg, opts.practice) : cfg;
  const vsCfg = runVs ? { vs: runVs } : null;
  g1.configure(Object.assign({ seed: runSeeds.s1 }, cfgFinal, vsCfg, runVs && runVs.help === 'p1' ? { incoming: 0.5 } : null));
  g2.configure(ghost ? Object.assign({ seed: runSeeds.s1 }, cfgFinal) : Object.assign({ seed: runSeeds.s2 }, vsCfg, runVs && runVs.help === 'p2' ? { incoming: 0.5 } : null));   // a ghost plays the very same pieces
  g1.reset(); g2.reset();
  bot.piece = null;
  releaseAll(); acc = 0; simStep = 0;
  puzzleSolved = false;
  if (typeof netReset === 'function') netReset(m === 'online');
  $('aiRow').classList.toggle('hidden', m !== 'cpu');
  $('puzzleRow').classList.toggle('hidden', m !== 'puzzle');
  refreshDrillUI();
  if (m === 'puzzle') refreshPuzzleNav();
  if (typeof beginRecording === 'function') beginRecording(opts);
  if (typeof refreshReplayUI === 'function') refreshReplayUI();
  aiButtons.forEach((b) => b.classList.toggle('active', b.dataset.ai === aiLevel));
  overEl.classList.remove('show');
  nameForm.classList.add('hidden');
  appEl.classList.toggle('paused', false);
  modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
  renderKeys(m === 'versus' || m === 'coop');
  if (m === 'coop') coopUI(); if (m === 'rogue') rogueHud();
  if (typeof refreshKeypad === 'function') refreshKeypad();
  refreshLB();
  active().forEach((g) => g.render(mode));
}

function refreshPuzzleNav() {
  if (customPuzzle) {
    $('pzTitle').textContent = 'Custom puzzle · clear ' + customPuzzle.goal + ' line' + (customPuzzle.goal > 1 ? 's' : '') + ' with ' + customPuzzle.pieces.length + ' piece' + (customPuzzle.pieces.length > 1 ? 's' : '');
    $('pzPrev').disabled = true; $('pzNext').disabled = true;
    return;
  }
  const best = packProgress[packId].s[puzzleIdx];
  $('pzTitle').textContent = 'Puzzle ' + (puzzleIdx + 1) + ' of ' + packList().length + (best ? ' ' + starText(best) : '') + ' · ' + packList()[puzzleIdx].hint;
  $('pzPrev').disabled = puzzleIdx <= 0;
  $('pzNext').disabled = puzzleIdx >= Math.min(unlockedNow(), packList().length - 1);
  Array.from($('packRow').children).forEach((b) => b.classList.toggle('active', b.dataset.pack === packId));
}
function stepPuzzle(d) {   // move to another puzzle (only ones you have reached)
  const to = puzzleIdx + d;
  if (to < 0 || to > Math.min(unlockedNow(), packList().length - 1)) return;
  puzzleIdx = to;
  startMode('puzzle');
}
function restart() {   // R key, pause menu "Restart", gamepad Back
  if (replaying) { exitReplay(); return; }
  if (series) { if (ended) seriesContinue(); else seriesStart(); return; }
  if (stageIdx >= 0 && stageNext >= 0 && ended) { startStage(stageNext); return; }
  if (stageIdx >= 0) { startStage(stageIdx); return; }
  if (mode === 'online') { netRematch(); return; }
  startMode(mode, customPuzzle ? { puzzle: customPuzzle } : null);
}
function setPack(id) {
  if (!PACKS.some((p) => p.id === id)) return;
  packId = id; puzzleIdx = Math.min(unlockedNow(), packList().length - 1);
  startMode('puzzle');
}
function setAI(level) {
  if (!AI_LEVELS[level]) return;
  aiLevel = level;
  store.set('tetris-ai', level);
  startMode('cpu');
}
