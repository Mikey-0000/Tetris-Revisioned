// main.js: the main loop (fixed steps), help / theme, the button wiring and startup. Loaded last.
function tick(dt) {
  if (paused || helpOpen || menuOpen || ended || viewClassic) return;
  if (replaying && replayData && replayData.live && simStep >= replayData.known) return;   // spectating: wait for the host to get further
  if (replaying) feedReplay();   // (a replay supplies the key presses itself)
  else if (mode === 'online') { if (!netCanStep()) return; advanceHeld(dt); netStep(); }   // wait for the other player's keys, then run the step
  else advanceHeld(dt);
  if (ghost) feedGhost();
  if (mode === 'cpu') aiStep(g2, bot, dt, aiLevel);
  active().forEach((g) => { sfxQuiet = !!ghost && g === g2; g.update(dt); sfxQuiet = false; });
  simStep++;
  endGame();
  if (mode === 'coop') coopUI();
  if (typeof specBroadcast === 'function') specBroadcast();
  if (mode === 'rogue') { if (!rogueCheck()) rogueHud(); }
}


function frame(ts) {
  const dt = Math.min(100, ts - last || 0);
  last = ts;
  pollGamepads();
  if (paused || helpOpen || menuOpen || ended || viewClassic) acc = 0;
  else {   // always advance in exact STEP_MS steps, however fast or slow the screen refreshes
    acc += dt * (typeof replaySpeed === 'number' ? replaySpeed : 1);
    for (let n = 0; acc >= STEP_MS && n < 16; n++) { tick(STEP_MS); acc -= STEP_MS; }
  }
  active().forEach((g) => g.render(mode));
  musicUpdate(!(paused || helpOpen || menuOpen || ended || viewClassic), mode === 'zen' || mode === 'puzzle' || mode === 'trainer', g1.level);
  renderGameStats();
  checkLiveAchievements();
  if (ts - lastTip > 9000) { lastTip = ts; $('tip').textContent = TIPS[tipIdx++ % TIPS.length]; }
  registerPwa();
requestAnimationFrame(frame);
}

// ---------- help, sound, theme ----------
function setHelp(open) {
  helpOpen = open;
  $('help').classList.toggle('show', open);
  if (!open) store.set('tetris-seen-help', '1');
}
function setTheme(name) {
  if (!THEMES.includes(name)) return;
  document.body.dataset.theme = name;
  themeButtons.forEach((b) => b.classList.toggle('active', b.dataset.theme === name));
  store.set('tetris-theme', name);
}


// ---------- wiring ----------
document.addEventListener('keydown', keydown);
document.addEventListener('keyup', keyup);
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('blur', releaseAll);
$('verNote').textContent = 'Version ' + VERSION + ' · made by Mikey-0000'; bindSeason(); bindSpectate(); bindPad(); bindAnalysis(); bindKeypad(); bindBackup(); bindLang(); bindTheme(); bindVs(); bindSeries(); bindCampaign(); bindSwipe(); bindDrills(); bindShare(); bindOnline(); bindNet();
bindMenu(); bindStats(); bindReplay(); bindMaker(); bindRules();
$('btnRules').addEventListener('click', (e) => { openPanel('rules'); e.currentTarget.blur(); });
$('btnStats').addEventListener('click', (e) => { openPanel('stats'); e.currentTarget.blur(); });
$('btnReplays').addEventListener('click', (e) => { openPanel('replays'); e.currentTarget.blur(); });
$('btnMaker').addEventListener('click', (e) => { openPanel('maker'); e.currentTarget.blur(); });
$('mStats').addEventListener('click', () => openPanel('stats'));
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('beforeunload', flushStats);
modeButtons.forEach((b) => b.addEventListener('click', () => { startMode(b.dataset.mode); b.blur(); }));
themeButtons.forEach((b) => b.addEventListener('click', () => { setTheme(b.dataset.theme); b.blur(); }));
$('soundBtn').addEventListener('click', (e) => { setMuted(!muted); e.currentTarget.blur(); });
$('helpBtn').addEventListener('click', (e) => { setHelp(!helpOpen); e.currentTarget.blur(); });
$('helpClose').addEventListener('click', () => setHelp(false));
$('again').addEventListener('click', (e) => {
  if (!replaying && (series || stageIdx >= 0)) { restart(); e.currentTarget.blur(); return; }
  if (mode === 'puzzle' && puzzleSolved && !customPuzzle && puzzleIdx < packList().length - 1) puzzleIdx++;
  if (replaying) exitReplay(); else startMode(mode, customPuzzle ? { puzzle: customPuzzle } : null);
  e.currentTarget.blur();
});
aiButtons.forEach((b) => b.addEventListener('click', () => { setAI(b.dataset.ai); b.blur(); }));
PACKS.forEach((p) => {   // one button per pack
  const b = el('button', '', p.name); b.dataset.pack = p.id;
  b.addEventListener('click', () => { setPack(p.id); b.blur(); });
  $('packRow').appendChild(b);
});
$('pzPrev').addEventListener('click', (e) => { stepPuzzle(-1); e.currentTarget.blur(); });
$('pzNext').addEventListener('click', (e) => { stepPuzzle(1); e.currentTarget.blur(); });
$('saveScore').addEventListener('click', saveRecord);
nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveRecord(); });
document.querySelectorAll('#touch button').forEach((b) => {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (b.dataset.act === 'pause') togglePause();
    else perform(g1, b.dataset.act);
  });
});

// ---------- start ----------
buildBackground();
$('tip').textContent = TIPS[0];
tipIdx = 1;
const savedTheme = store.get('tetris-theme');
setTheme(seasonalDefaultTheme(savedTheme));
setMuted(muted);
applyMusicSettings();
applyDisplaySettings();
setHelp(!store.get('tetris-seen-help'));
if (!loadPuzzleFromHash() && !loadReplayFromHash()) startMode('marathon');
loadThemeFromHash();
registerPwa();
requestAnimationFrame(frame);
