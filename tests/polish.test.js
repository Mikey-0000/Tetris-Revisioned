// polish.test.js: next queue + bag viewer, new modes (Cheese, Invisible, Flip, Blitz, Custom), custom rules, sound packs, swipe, colorblind.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const text = (t, id) => t.els[id].textContent;
const STEP = 1000 / 60;
const settle = (t, n) => { for (let i = 0; i < n; i++) t.tick(STEP); };

// ---------- next queue and bag viewer ----------
{
  const t = run(); const g = t.g1;
  ok('queue: 5 pieces drawn ahead', g.queue.length === 5 && t.QUEUE_LEN === 5);
  const seqFor = (count) => { const u = run(); u.setSetting('nextCount', count); u.g1.configure({ seed: 77 }); u.g1.reset(); const o = [u.g1.piece.kind, ...u.g1.queue]; for (let i = 0; i < 10; i++) { u.perform(u.g1, 'drop'); settle(u, 3); o.push(u.g1.piece && u.g1.piece.kind); } return o.join(''); };
  ok('next setting never changes the pieces you get', seqFor(1) === seqFor(5));
  t.setSetting('nextCount', 5); g.render('marathon'); ok('next: 5 boxes shown', g.nextMinis.every((m) => m.style.display === ''));
  t.setSetting('nextCount', 2); g.render('marathon'); ok('next: only 2 boxes shown', g.nextMinis.filter((m) => m.style.display === '').length === 2);
  ok('next: each box shows its piece', g.nextMiniCells[0].filter((c) => c.className !== 'cell').length === 4);
  t.setSetting('nextCount', 99); ok('next: setting is clamped', t.getSettings().nextCount === 5);
  t.setSetting('nextCount', 'x'); ok('next: junk is ignored', t.getSettings().nextCount === 5);
  // bag viewer
  t.setSetting('bagView', true); t.startMode('marathon'); const g1 = t.g1;
  ok('bag: 6 pieces left after the first spawn', g1.bagLeft().length === 6 && !g1.bagLeft().includes(g1.piece.kind));
  g1.render('marathon'); ok('bag: viewer shown, spent piece dimmed', g1.bagGroup.style.display === '' && g1.bagChips.filter((c) => /gone/.test(c.className)).length === 1);
  for (let i = 0; i < 6; i++) { t.perform(g1, 'drop'); settle(t, 3); }
  ok('bag: full again after 7 pieces', g1.spawned === 7 && g1.bagLeft().length === 7);
  t.setSetting('bagView', false); g1.render('marathon'); ok('bag: viewer hidden when off', g1.bagGroup.style.display === 'none');
  t.startMode('puzzle'); t.g1.render('puzzle'); ok('bag: not in puzzles', t.g1.bagGroup.style.display === 'none');
}

// ---------- custom rules in the engine ----------
{
  const t = run(); const g = t.g1;
  g.configure({ seed: 5, rules: { hold: false } }); g.reset();
  ok('rules: hold off', g.act('hold') === false);
  g.configure({ seed: 5, rules: { gravity: 2 } }); g.reset(); const iv2 = g.interval();
  g.configure({ seed: 5 }); g.reset(); const iv1 = g.interval();
  ok('rules: gravity 2x halves the fall interval', Math.abs(iv1 / 2 - iv2) < 1e-9);
  g.configure({ seed: 5, rules: { gravity: 0.25 } }); g.reset(); ok('rules: gravity 0.25x is 4x slower', g.interval() > iv1 * 3.9);
  g.configure({ seed: 5, rules: { startLevel: 9 } }); g.reset(); ok('rules: start level', g.level === 9 && g.startLevel === 9);
  g.configure({ seed: 5, rules: { lockMs: 100 } }); g.reset(); g.piece.y = 18; g.lockTimer = 0;
  g.grid[19] = Array(10).fill('X'); g.grid[19][0] = null; g.piece = { kind: 'O', cells: [[1, 0], [2, 0], [1, 1], [2, 1]], x: 3, y: 18 };   // resting on the floor
  const pieces = g.pieces; g.update(STEP * 7);   // 117 ms > 100 ms
  ok('rules: short lock delay locks quickly', g.pieces === pieces + 1);
  g.configure({ seed: 5 }); g.reset(); g.piece = { kind: 'O', cells: [[1, 0], [2, 0], [1, 1], [2, 1]], x: 3, y: 18 }; const p2 = g.pieces; g.update(STEP * 7);
  ok('rules: default lock delay waits longer', g.pieces === p2);
}
{
  const t = run();
  ok('cleanRules: defaults', JSON.stringify(t.cleanRules(null)) === JSON.stringify({ startLevel: 1, gravity: 1, hold: true, lockMs: 500 }));
  const c = t.cleanRules({ startLevel: 99, gravity: -4, hold: 'yes', lockMs: 'abc', evil: 1 });
  ok('cleanRules: clamps and ignores junk', c.startLevel === 15 && c.gravity === 0.25 && c.hold === true && c.lockMs === 500 && !('evil' in c));
  ok('cleanRules: rounds to steps', t.cleanRules({ gravity: 1.3, lockMs: 333 }).gravity === 1.25 && t.cleanRules({ lockMs: 333 }).lockMs === 350);
  t.setRule('gravity', 2); t.setRule('hold', false); t.setRule('bogus', 5);
  ok('rules: saved', JSON.parse(t.st['tetris-rules']).gravity === 2 && JSON.parse(t.st['tetris-rules']).hold === false && !('bogus' in JSON.parse(t.st['tetris-rules'])));
  ok('presets: starts empty', t.loadPresets().length === 0);
  ok('presets: save', t.savePreset('Fast') && t.loadPresets()[0].name === 'Fast' && t.loadPresets()[0].rules.gravity === 2);
  ok('presets: empty name refused', t.savePreset('   ') === false);
  t.setRule('gravity', 1); t.savePreset('Fast'); ok('presets: same name replaces', t.loadPresets().length === 1 && t.loadPresets()[0].rules.gravity === 1);
  for (let i = 0; i < 12; i++) t.savePreset('p' + i); ok('presets: at most 8', t.loadPresets().length === 8);
  t.st['tetris-presets'] = '[{"name":"x","rules":{"gravity":999,"lockMs":1}},"junk",null,{"name":5}]';
  ok('presets: junk cleaned', t.loadPresets().length === 1 && t.loadPresets()[0].rules.gravity === 4 && t.loadPresets()[0].rules.lockMs === 100);
  t.openPanel('rules'); ok('rules panel: draws values and presets', text(t, 'ruleGravityV') === '×1' && t.els.presetList.children.length === 1);
  t.closePanel(); t.setRule('startLevel', 6); t.startMode('custom');
  ok('custom mode: uses the saved rules', t.g1.level === 6 && t.getX().runRules.startLevel === 6 && !t.HAS_LB.has('custom'));
  t.g1.over = true; settle(t, 2);
  ok('custom mode: ends without a leaderboard entry', t.getState().ended && t.els.nameForm._c.has('hidden'));
}

// ---------- cheese race ----------
{
  const t = run(); t.startMode('cheese'); const g = t.g1;
  ok('cheese: 10 garbage rows with one hole each', g.garbageLeft() === 10 && g.grid.slice(10).every((r) => r.filter((c) => c === 'G').length === 9));
  g.render('cheese'); ok('cheese: shows rows left', g.labels.level.textContent === 'Garbage' && g.v.level.textContent === '10');
  const holes = g.grid.slice(10).map((r) => r.indexOf(null)); ok('cheese: holes vary', new Set(holes).size > 2);
  const again = run(); again.g1.configure({ seed: g.seed, cheese: 10 }); again.g1.reset();
  ok('cheese: same seed gives the same garbage', JSON.stringify(again.g1.grid.slice(10).map((r) => r.indexOf(null))) === JSON.stringify(holes));
  g.grid = g.grid.map((r) => r.map((c) => (c === 'G' ? null : c))); settle(t, 2);
  ok('cheese: win when no garbage is left', t.getState().ended && text(t, 'overTitle') === 'All dug out!');
  ok('cheese: time score offered', !t.els.nameForm._c.has('hidden'));
  t.nameInput.value = 'Mo'; t.saveRecord(); ok('cheese: saved as a time', t.loadLB('cheese').length === 1);
  t.addScore('cheese', 'Fast', 1); ok('cheese: lower time is better', t.loadLB('cheese')[0].name === 'Fast' && t.fmtValue('cheese', 65000) === '1:05.00');
  t.startMode('cheese'); t.g1.over = true; settle(t, 2); ok('cheese: topping out loses', text(t, 'overTitle') === 'Buried');
}

// ---------- invisible and flip ----------
{
  const t = run(); t.startMode('invisible'); const g = t.g1;
  g.piece = { kind: 'O', cells: [[1, 0], [2, 0], [1, 1], [2, 1]], x: 3, y: 18 }; g.lockPiece(); g.piece = null;
  g.render('invisible'); const idx = 19 * 10 + 4;
  ok('invisible: a just-landed block is visible', g.cells[idx].className === 'cell O');
  g.time += t.INVIS_MS + 10; g.render('invisible');
  ok('invisible: it fades out later', g.cells[idx].className === 'cell');
  ok('invisible: the board still remembers it', g.grid[19][4] === 'O');
  t.startMode('marathon'); const m = t.g1; m.piece = { kind: 'O', cells: [[1, 0], [2, 0], [1, 1], [2, 1]], x: 3, y: 18 }; m.lockPiece(); m.piece = null; m.time += 99999; m.render('marathon');
  ok('invisible: normal modes never fade', m.cells[idx].className === 'cell O');
  t.startMode('flip'); const f = t.g1;
  f.update(STEP); f.render('flip'); ok('flip: starts the right way up', !f.boardEl._c.has('flipped'));
  f.time = t.FLIP_MS + 10; f.update(STEP); f.render('flip');
  ok('flip: turns upside down after a while', f.boardEl._c.has('flipped') && f.toast.textContent === 'UPSIDE DOWN!');
  f.time = 2 * t.FLIP_MS + 10; f.update(STEP); f.render('flip'); ok('flip: and back again', !f.boardEl._c.has('flipped'));
  ok('flip and invisible have leaderboards', t.HAS_LB.has('flip') && t.HAS_LB.has('invisible'));
}

// ---------- blitz ----------
{
  const t = run(); t.startMode('blitz'); const g = t.g1;
  ok('blitz: starts calm', g.blitz && g.fxMode === 'none');
  const seen = new Set();
  for (let i = 1; i <= 8; i++) { g.time = i * t.BLITZ_PHASE_MS; g.update(t.BLITZ_PHASE_MS); seen.add(g.fxMode); }
  ok('blitz: the twist changes every 30 s', seen.size >= 3 && [...seen].every((m) => ['invisible', 'flip', 'rise', 'fast', 'none'].includes(m)));
  const a = run(), b = run(); [a, b].forEach((x) => { x.g1.configure({ seed: 9, blitz: true }); x.g1.reset(); });
  const run3 = (x) => { const o = []; for (let i = 0; i < 6; i++) { x.g1.update(t.BLITZ_PHASE_MS); o.push(x.g1.fxMode); } return o.join(); };
  ok('blitz: same seed, same twists', run3(a) === run3(b));
  t.startMode('blitz'); const r = t.g1; r.fxMode = 'rise'; r.riseT2 = 0; const before = r.grid.flat().filter(Boolean).length; r.blitzTick(4600);
  ok('blitz: rising phase pushes grey rows up', r.grid.flat().filter(Boolean).length === before + 9);
  t.startMode('blitz'); t.g1.score = 4000; t.g1.time = t.BLITZ_MS; settle(t, 2);
  ok('blitz: ends after 3:00', t.getState().ended && text(t, 'overTitle') === "Time's up!" && !t.els.nameForm._c.has('hidden'));
  t.startMode('blitz'); t.g1.render('blitz'); ok('blitz: shows time left', t.g1.labels.time.textContent === 'Time left' && t.g1.v.time.textContent === '3:00');
  ok('blitz: has a leaderboard', t.HAS_LB.has('blitz') && t.TIME_LIMIT.blitz === 180000);
}

// ---------- sound packs ----------
{
  const t = run();
  ok('packs: seven of them', t.SOUND_PACKS.join() === 'synth,chiptune,piano,arcade,bells,bubble,laser');
  const tones = (pack, name) => { t.setSetting('soundPack', pack); return t.packTones(name); };
  ok('synth pack is the original sound', JSON.stringify(tones('synth', 'drop')) === JSON.stringify(t.SOUNDS.drop));
  ok('chiptune: square waves only', tones('chiptune', 'clear4').every((x) => x[2] === 'square'));
  ok('piano: soft waves with overtones', tones('piano', 'clear1').every((x) => x[2] === 'triangle' || x[2] === 'sine') && tones('piano', 'clear1').length === 6);
  ok('arcade: pitch slides, up for clears and down for drops', tones('arcade', 'clear1')[0][5] > tones('arcade', 'clear1')[0][0] && tones('arcade', 'drop')[0][5] < tones('arcade', 'drop')[0][0]);
  ok('bells: sine partials that ring longer than the base tone', tones('bells', 'clear2').every((x) => x[2] === 'sine') && tones('bells', 'drop')[0][1] > t.SOUNDS.drop[0][1]);
  ok('bubble: glides up for clears, down for drops', tones('bubble', 'clear1')[0][5] > tones('bubble', 'clear1')[0][0] && tones('bubble', 'drop')[0][5] < tones('bubble', 'drop')[0][0]);
  ok('laser: zaps with a slide', tones('laser', 'drop')[0][2] === 'sawtooth' && tones('laser', 'drop')[0][5] < tones('laser', 'drop')[0][0] && tones('laser', 'clear1')[0][5] > tones('laser', 'clear1')[0][0]);
  ok('packs: every pack can play every sound', t.SOUND_PACKS.every((p) => Object.keys(t.SOUNDS).every((n) => { t.setSetting('soundPack', p); try { t.sfx(n); return t.packTones(n).every((x) => x[0] > 0 && x[1] > 0 && x[4] > 0); } catch (e) { return false; } })));
  t.setSetting('soundPack', 'arcade'); t.setSetting('soundPack', 'nope'); ok('packs: unknown pack ignored', t.getSettings().soundPack === 'arcade');
  t.setSetting('soundPack', 'piano'); ok('packs: saved', JSON.parse(t.st['tetris-settings']).soundPack === 'piano');
  const u = run({ preset: { 'tetris-settings': '{"soundPack":"evil","colorblind":"yes","swipe":false,"bagView":true,"nextCount":4}' } }).getSettings();
  ok('packs: bad saved values fall back, good ones load', u.soundPack === 'synth' && u.colorblind === false && u.swipe === false && u.bagView === true && u.nextCount === 4);
  t.openPanel('settings'); ok('settings panel: one button per pack', t.els.packBtns.children.length === 7);
}

// ---------- colorblind ----------
{
  const t = run();
  t.setSetting('colorblind', true); ok('colorblind: body class on', t.doc.body._c.has('cb'));
  t.setSetting('colorblind', false); ok('colorblind: and off', !t.doc.body._c.has('cb'));
  t.setSetting('colorblind', true); t.resetSettings(); t.applyDisplaySettings(); ok('colorblind: reset turns it off', !t.doc.body._c.has('cb'));
}

// ---------- swipe ----------
{
  const t = run(); const g = t.g1; g.boardEl.offsetWidth = 240;   // 24 px per cell
  t.bindSwipe && null;
  const ev = (x, y, time, type = 'touch') => ({ pointerType: type, clientX: x, clientY: y, timeStamp: time, preventDefault() {} });
  t.startMode('marathon'); g.piece = { kind: 'O', cells: [[1, 0], [2, 0], [1, 1], [2, 1]], x: 3, y: 5 };
  t.swipeDown(ev(100, 100, 0)); t.swipeMove(ev(100 + 24 * 2 + 2, 100, 50)); t.swipeUp(ev(100 + 50, 100, 60));
  ok('swipe: drag right moves 2 cells', g.piece.x === 5);
  t.swipeDown(ev(100, 100, 1000)); t.swipeMove(ev(100 - 24, 100, 1050)); t.swipeUp(ev(76, 100, 1500));
  ok('swipe: drag left moves 1 cell', g.piece.x === 4);
  const y0 = g.piece.y; t.swipeDown(ev(100, 100, 2000)); t.swipeMove(ev(100, 100 + 24 * 3, 2500)); t.swipeUp(ev(100, 172, 3000));
  ok('swipe: slow drag down soft-drops', g.piece.y === y0 + 3 && g.pieces === 0);
  const before = JSON.stringify(g.piece.cells); t.swipeDown(ev(100, 100, 4000)); t.swipeUp(ev(101, 101, 4100));
  ok('swipe: a tap rotates', JSON.stringify(g.piece.cells) !== before);
  const p = g.pieces; t.swipeDown(ev(100, 100, 5000)); t.swipeMove(ev(100, 190, 5100)); t.swipeUp(ev(100, 190, 5150));
  ok('swipe: a quick flick down hard-drops', g.pieces === p + 1);
  const kind = g.piece.kind; t.swipeDown(ev(100, 200, 6000)); t.swipeMove(ev(100, 120, 6100)); t.swipeUp(ev(100, 120, 6150));
  ok('swipe: a quick flick up holds', g.held === kind);
  const x = g.piece.x; t.swipeDown(ev(100, 100, 7000, 'mouse')); t.swipeMove(ev(300, 100, 7050, 'mouse')); t.swipeUp(ev(300, 100, 7100, 'mouse'));
  ok('swipe: a mouse does nothing', g.piece.x === x);
  t.setSetting('swipe', false); t.swipeDown(ev(100, 100, 8000)); t.swipeMove(ev(300, 100, 8050)); t.swipeUp(ev(300, 100, 8100));
  ok('swipe: can be turned off', g.piece.x === x);
  t.setSetting('swipe', true); t.togglePause(); t.swipeDown(ev(100, 100, 9000)); t.swipeMove(ev(300, 100, 9050)); t.swipeUp(ev(300, 100, 9100));
  ok('swipe: nothing while paused', g.piece.x === x);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
