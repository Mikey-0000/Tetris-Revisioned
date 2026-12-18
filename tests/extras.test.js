// extras.test.js: daily challenge, ghost trainer, puzzle maker + solver, stats, achievements, replays.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const text = (t, id) => t.els[id].textContent;
const gridStr = (g) => JSON.stringify(g.grid);

// ---------- solver and custom puzzles ----------
{
  const t = run();
  PUZZLES_OK: {
    t.PUZZLES.forEach((p, i) => ok('puzzle ' + (i + 1) + ' (' + p.name + ') is solvable', !!t.solvePuzzle(p).plan));
    ok('there are at least 16 puzzles', t.PUZZLES.length >= 16);
    ok('every puzzle has a unique name', new Set(t.PUZZLES.map((p) => p.name)).size === t.PUZZLES.length);
    ok('every puzzle row has a gap and 10 squares', t.PUZZLES.every((p) => p.rows.every((r) => r.length === 10 && r.includes('.'))));
  }
  const impossible = { rows: ['XXXXXXXXX.'], pieces: ['O'], goal: 1 };
  ok('solver: says no when there is no solution', t.solvePuzzle(impossible).plan === null);
  ok('solver: finds a solution when there is one', !!t.solvePuzzle({ rows: ['XXXXXXXXX.'], pieces: ['I'], goal: 1 }).plan);
  ok('solver: stops searching on huge puzzles', t.solvePuzzle({ rows: ['X.........'], pieces: ['I','I','I','I','I','I','I','I'], goal: 20 }, 2000).gaveUp === true);
  const good = { rows: ['XXX..XXXXX', 'XXX..XXXXX'], pieces: ['O', 'T'], goal: 2 };
  const enc = t.encodePuzzle(good);
  ok('encode: readable text', enc === 'XXX..XXXXX,XXX..XXXXX|OT|2');
  const back = t.parsePuzzle(enc);
  ok('parse: round trip', back && back.rows.join() === good.rows.join() && back.pieces.join('') === 'OT' && back.goal === 2);
  [['', 'empty'], ['hello', 'no bars'], ['XXXXXXXXXX|I|1', 'full row'], ['XXX.......|Q|1', 'unknown piece'], ['XXX.......|I|0', 'goal 0'],
   ['XXX.......|I|99', 'goal 99'], ['XXX.......||1', 'no pieces'], ['XXX......|I|1', 'short row'], ['XXX.......|IIIIIIIII|1', 'too many pieces'],
   ['XXX.......,'.repeat(9) + 'XXX.......|I|1', 'too many rows'], ['<script>|I|1', 'html'], ['..........|I|1', 'no blocks'], ['XXX.......|I|1|x', 'extra part'],
   ['__proto__|I|1', 'proto'], ['A'.repeat(500), 'huge']].forEach(([s, n]) => ok('parse rejects: ' + n, t.parsePuzzle(s) === null));
  ok('parse rejects non-text', t.parsePuzzle(null) === null && t.parsePuzzle({}) === null && t.parsePuzzle(5) === null);
  ok('validate: friendly messages', /full row/i.test(t.validatePuzzle({ rows: ['XXXXXXXXXX'], pieces: ['I'], goal: 1 })) && t.validatePuzzle(good) === null);
}

// ---------- puzzle maker ----------
{
  const t = run();
  t.makerReset();
  ok('maker: empty board is not valid', t.makerPuzzle().err !== null);
  t.maker.rows[0] = Array.from({ length: 10 }, (_, c) => c !== 9);   // XXXXXXXXX.
  t.maker.pieces = ['O'];
  ok('maker: puzzle text built bottom-first, empty top rows trimmed', t.makerPuzzle().p.rows.join() === 'XXXXXXXXX.');
  ok('maker: check says impossible for O in a 1-wide hole', t.makerCheck() === false && /No solution/.test(text(t, 'mkMsg')));
  t.maker.pieces = ['I'];
  ok('maker: check says solvable', t.makerCheck() === true && /Solvable/.test(text(t, 'mkMsg')));
  t.makerShare();
  ok('maker: share fills the link box with a link carrying the puzzle', /#puzzle=/.test(t.els.mkLink.value) && !t.els.mkLink._c.has('hidden'));
  const link = t.els.mkLink.value;
  t.ctx.location.hash = link.slice(link.indexOf('#'));
  const unlockedBefore = t.getState().puzzleUnlocked;
  ok('hash: link loads the puzzle', t.loadPuzzleFromHash() === true && t.getState().mode === 'puzzle' && !!t.getX().customPuzzle);
  ok('hash: tag says custom puzzle', t.g1.tag.textContent === 'CUSTOM PUZZLE');
  ok('hash: next/previous disabled', t.els.pzPrev.disabled && t.els.pzNext.disabled);
  // solve it: stand the I up in column 9
  const gp = t.g1.piece; ok('hash: first piece is the I', gp.kind === 'I');
  t.g1.piece = { kind: 'I', cells: [[2, 0], [2, 1], [2, 2], [2, 3]], x: 7, y: 0 };
  t.perform(t.g1, 'drop'); for (let i = 0; i < 40; i++) t.tick(1000 / 60);
  ok('custom puzzle: solved', t.getState().ended && text(t, 'overTitle') === 'Solved!' && /custom/i.test(text(t, 'overMsg')));
  ok('custom puzzle: does not unlock built-in puzzles', t.getState().puzzleUnlocked === unlockedBefore);
  t.restart();
  ok('custom puzzle: restart keeps the same puzzle', t.getX().customPuzzle && t.g1.tag.textContent === 'CUSTOM PUZZLE' && !t.getState().ended);
  t.startMode('puzzle');
  ok('puzzle button: back to the built-in puzzles', !t.getX().customPuzzle && /^PUZZLE 1/.test(t.g1.tag.textContent));
  t.ctx.location.hash = '#puzzle=garbage'; ok('hash: garbage is ignored', t.loadPuzzleFromHash() === false);
  t.ctx.location.hash = '#puzzle=%E0%A4%A'; ok('hash: bad escape is ignored', t.loadPuzzleFromHash() === false);
  t.ctx.location.hash = ''; ok('hash: none is fine', t.loadPuzzleFromHash() === false);
}

// ---------- daily challenge ----------
{
  const t = run();
  const day = t.todayKey();
  ok('daily: date looks like YYYY-MM-DD', /^\d{4}-\d{2}-\d{2}$/.test(day));
  ok('daily: seed is stable and differs per day', t.seedFromText('2026-01-01') === t.seedFromText('2026-01-01') && t.seedFromText('2026-01-01') !== t.seedFromText('2026-01-02'));
  t.startMode('daily');
  const seq = []; for (let i = 0; i < 14; i++) { seq.push(t.g1.piece.kind); t.perform(t.g1, 'drop'); for (let k = 0; k < 30; k++) t.tick(1000 / 60); if (t.g1.over) break; }
  t.startMode('daily');
  const seq2 = []; for (let i = 0; i < seq.length; i++) { seq2.push(t.g1.piece.kind); t.perform(t.g1, 'drop'); for (let k = 0; k < 30; k++) t.tick(1000 / 60); }
  ok('daily: same pieces every attempt today', seq.join('') === seq2.join('') && seq.length >= 8);
  ok('daily: tag shows the date', t.g1.tag.textContent === 'DAILY · ' + day);
  ok('daily: has its own leaderboard', t.HAS_LB.has('daily'));
  t.startMode('daily'); t.g1.score = 1234; t.g1.time = 120000; t.tick(1000 / 60);
  ok('daily: ends after 2:00 with a name form', t.getState().ended && text(t, 'overTitle') === "Time's up!" && !t.els.nameForm._c.has('hidden'));
  ok('daily: share button shown', !t.els.shareDaily._c.has('hidden'));
  t.nameInput.value = 'Mike'; t.saveRecord();
  ok('daily: score saved under today\'s key', JSON.parse(t.st['tetris-lb-daily-' + day])[0].value === 1234);
  t.shareDaily();
  ok('daily: share text mentions the date and score', t.els.dailyShareBox.value.includes(day) && t.els.dailyShareBox.value.includes('1234'));
}

// ---------- ghost trainer ----------
{
  const t = run();
  t.startMode('trainer'); const g = t.g1;
  ok('trainer: has a trainer score card', !!g.trainer && g.zen);
  ok('trainer: a hint (4 cells) is shown for the first piece', g.hint && g.hint.cells.length === 4);
  const opts = t.aiOptions(g);
  const best = opts[0], worst = opts[opts.length - 1];
  ok('trainer: hint is the computer\'s best placement', g.hint.cells.every(([x, y], i) => { const c = best.cells[i]; return x === best.x + c[0] && y === best.y + c[1]; }));
  const kind = g.piece.kind;
  g.piece = { kind, cells: best.cells, x: best.x, y: best.y }; g.lockPiece();
  ok('trainer: matching the computer counts', g.trainer.matches === 1 && g.trainer.total === 1 && g.trainer.streak === 1);
  ok('trainer: says MATCH', g.toast.textContent === 'MATCH!');
  const o2 = t.aiOptions(g), w2 = o2[o2.length - 1];
  ok('trainer: new piece, new hint', g.hint && g.hint.cells.length === 4);
  const k2 = g.piece.kind;
  g.piece = { kind: k2, cells: w2.cells, x: w2.x, y: w2.y }; g.lockPiece();
  ok('trainer: a bad placement breaks the streak', g.trainer.total === 2 && g.trainer.matches === 1 && g.trainer.streak === 0 && g.trainer.best === 1);
  ok('trainer: toast points at the computer\'s choice', /Computer prefers/.test(g.toast.textContent));
  t.frame(1000); g.render('trainer');
  ok('trainer: tag shows accuracy', /TRAINER · 50% · best 1/.test(g.tag.textContent));
  ok('trainer: any equal-scoring spot also counts', (() => { const o = t.aiOptions(g), b = o[0]; const same = o.find((x) => x !== b && Math.abs(x.score - b.score) < 1e-9); if (!same) return true; const before = g.trainer.matches; const kk = g.piece.kind; g.piece = { kind: kk, cells: same.cells, x: same.x, y: same.y }; g.lockPiece(); return g.trainer.matches === before + 1; })());
  // trainer never ends and never touches the seeded random differently from zen
  for (let i = 0; i < 60; i++) { t.perform(g, 'drop'); for (let k = 0; k < 20; k++) t.tick(1000 / 60); }
  ok('trainer: never ends (board is wiped instead)', !t.getState().ended);
  t.startMode('marathon'); ok('trainer: no hint in other modes', t.g1.hint === null && t.g1.trainer === null);
}

// ---------- stats ----------
{
  const t = run();
  ok('stats: starts empty', t.loadStats().games === 0 && t.loadStats().history.length === 0);
  const base = { mode: 'marathon', won: false, ms: 60000, lines: 10, pieces: 40, tspins: 1, tetrises: 1, maxCombo: 3, value: 5000, custom: false, ai: null };
  t.recordGame(base, true); t.recordGame({ ...base, value: 7000, maxCombo: 5 }, true);
  const s = t.loadStats();
  ok('stats: totals add up', s.games === 2 && s.lines === 20 && s.pieces === 80 && s.tspins === 2 && s.tetrises === 2 && s.playMs === 120000);
  ok('stats: best combo is the max', s.maxCombo === 5);
  ok('stats: history keeps scores in order', s.history.map((h) => h.score).join() === '5000,7000');
  for (let i = 0; i < 80; i++) t.recordGame({ ...base, value: i + 1 }, true);
  ok('stats: history is capped', t.loadStats().history.length === 60);
  t.recordGame({ ...base, mode: 'sprint', won: false, value: 90000 }, true);
  ok('stats: a failed sprint is not graphed', !t.loadStats().history.some((h) => h.mode === 'sprint'));
  t.recordGame({ ...base, mode: 'zen', value: 0 }, false);
  ok('stats: zen counts toward totals but not the graph', !t.loadStats().history.some((h) => h.mode === 'zen'));
  t.st['tetris-stats'] = '{"games":"x","lines":-5,"history":[{"mode":"evil","score":1},{"mode":"marathon","score":"a"},{"mode":"ultra","score":3}],"solved":[1,"a",-2],"ach":{"x":1,"y":"z"},"daily":[1,"2026-01-01"]}';
  const bad = t.loadStats();
  ok('stats: junk in storage is cleaned', bad.games === 0 && bad.lines === 0 && bad.history.length === 1 && bad.solved.join() === '1' && Object.keys(bad.ach).join() === 'x' && bad.daily.join() === '2026-01-01');
  t.st['tetris-stats'] = 'not json'; ok('stats: broken storage gives fresh stats', t.loadStats().games === 0);
  t.st['tetris-stats'] = '';
  // through the real game
  t.startMode('marathon'); t.g1.over = true; t.g1.score = 4321; t.g1.lines = 7; t.g1.pieces = 30; t.tick(1000 / 60);
  ok('stats: a finished game is recorded once', t.loadStats().games === 1 && t.loadStats().history[0].score === 4321);
  t.startMode('zen'); const g = t.g1; g.pieces = 12; g.lines = 3; g.time = 5000;
  t.startMode('marathon');
  ok('stats: leaving zen counts the session', t.loadStats().games === 2 && t.loadStats().pieces === 42);
  t.startMode('zen'); t.g1.pieces = 5; t.flushStats(); t.flushStats();
  ok('stats: a session is never counted twice', t.loadStats().games === 3);
  // panel
  t.openPanel('stats');
  ok('stats panel: draws totals and graph', t.els.statTotals.children.length === 8 && t.els.statGraph.children.length === 1);
  ok('stats panel: lists every achievement', t.els.achList.children.length === t.ACHIEVEMENTS.length && t.els.statPuzzles.children.length === t.PACKS.length);
}

// ---------- achievements ----------
{
  const t = run();
  ok('achievements: unique ids and text', new Set(t.ACHIEVEMENTS.map((a) => a.id)).size === t.ACHIEVEMENTS.length && t.ACHIEVEMENTS.every((a) => a.name && a.desc));
  t.startMode('marathon');
  t.checkAchievements('live', null, null);
  ok('achievements: nothing at the start', Object.keys(t.loadStats().ach).length === 0);
  t.g1.tspins = 1; t.checkAchievements('live', null, null);
  ok('achievements: first T-spin unlocks', !!t.loadStats().ach.tspin);
  ok('achievements: pop-up shown with its name', t.els.achToast._c.has('show') && text(t, 'achToastName') === 'Twist of fate');
  const stamp = t.loadStats().ach.tspin; t.checkAchievements('live', null, null);
  ok('achievements: unlock time is not overwritten', t.loadStats().ach.tspin === stamp);
  t.g1.maxCombo = 10; t.checkAchievements('live', null, null);
  ok('achievements: combo 3, 6 and 10 together', ['combo3', 'combo6', 'combo10'].every((id) => t.loadStats().ach[id]));
  t.g1.score = 10000; t.checkAchievements('live', null, null); ok('achievements: 10k points', !!t.loadStats().ach.score10k);
  t.g1.perfects = 1; t.g1.b2bs = 1; t.g1.tetrises = 1; t.checkAchievements('live', null, null);
  ok('achievements: perfect clear, back-to-back, tetris', ['perfect', 'b2b', 'tetris'].every((id) => t.loadStats().ach[id]));
  // end-of-game ones
  const info = (o) => ({ mode: 'marathon', won: false, ms: 1000, lines: 0, pieces: 0, tspins: 0, tetrises: 0, maxCombo: 0, value: 0, custom: false, ai: null, ...o });
  t.recordGame(info({ mode: 'sprint', won: true, ms: 55000, lines: 40 }), true);
  ok('achievements: sprint under 2 min and under 1 min', t.loadStats().ach.sprint2 && t.loadStats().ach.sprint1);
  t.recordGame(info({ mode: 'sprint', won: false, ms: 10000, lines: 12 }), true);
  t.recordGame(info({ mode: 'survival', ms: 130000 }), true);
  ok('achievements: survival 2 min but not 5', t.loadStats().ach.survive2 && !t.loadStats().ach.survive5);
  t.recordGame(info({ mode: 'cpu', won: true, ai: 'hard' }), true);
  ok('achievements: beat the hard computer only', t.loadStats().ach.cpuHard && !t.loadStats().ach.cpuEasy);
  t.recordGame(info({ mode: 'cpu', won: false, ai: 'easy' }), true);
  ok('achievements: losing does not count', !t.loadStats().ach.cpuEasy);
  t.recordGame(info({ mode: 'daily', won: true, value: 100 }), true);
  ok('achievements: daily', !!t.loadStats().ach.daily);
  t.recordGame(info({ mode: 'zen', ms: 301000 }), false); ok('achievements: zen 5 min', !!t.loadStats().ach.zen5);
  t.recordGame(info({ lines: 120 }), true); ok('achievements: 100 lines in total', !!t.loadStats().ach.lines100 && !t.loadStats().ach.lines1000);
  // puzzles
  t.startMode('puzzle');
  t.recordGame(info({ mode: 'puzzle', won: true }), true);
  ok('achievements: first puzzle', !!t.loadStats().ach.puzzle1 && !t.loadStats().ach.puzzleAll);
  const s = t.loadStats(); s.solved = t.PUZZLES.map((_, i) => i); t.saveStats(s);
  t.recordGame(info({ mode: 'puzzle', won: true }), true);
  ok('achievements: every puzzle', !!t.loadStats().ach.puzzleAll);
  const before = Object.keys(t.loadStats().ach).length;
  t.recordGame(info({ mode: 'puzzle', won: true, custom: true }), true);
  ok('achievements: a custom puzzle never counts as a built-in', Object.keys(t.loadStats().ach).length === before);
  // trainer streak
  t.startMode('trainer'); t.g1.trainer.best = 10; t.checkAchievements('live', null, null); ok('achievements: trainer streak', !!t.loadStats().ach.trainer10);
}

// ---------- replays ----------
function scripted(t, mode, steps, seed) {   // play `steps` game steps with a fixed pile of "random" key presses
  const r = t.mulberry32(seed), names = ['left', 'right', 'rotate', 'rotate', 'down', 'drop', 'hold', 'left', 'right'];
  const g1 = t.g1;
  for (let i = 0; i < steps && !t.getState().ended; i++) {
    if (r() < 0.25) t.perform(g1, names[Math.floor(r() * names.length)]);
    if (mode === 'versus' && r() < 0.2) t.perform(t.g2, names[Math.floor(r() * names.length)]);
    t.tick(1000 / 60);
  }
}
const fingerprint = (t) => [gridStr(t.g1), t.g1.score, t.g1.lines, t.g1.pieces, Math.round(t.g1.time), t.g1.level, gridStr(t.g2), t.g2.score, t.g2.over].join('|');
function replayMatches(label, mode, steps, seed, prep) {
  const t = run();
  if (prep) prep(t);
  t.startMode(mode);
  scripted(t, mode, steps, seed);
  const ended = t.getState().ended;
  if (!ended) { t.g1.over = true; t.tick(1000 / 60); }   // force an ending so the replay is saved
  const live = fingerprint(t);
  const saved = t.loadReplays();
  ok(label + ': recorded and saved when the game ended', saved.length === 1 && saved[0].mode === mode && saved[0].auto === true);
  const gamesBefore = t.loadStats().games;
  ok(label + ': replay starts', t.startReplay(saved[0]) === true && t.getX().replaying === true);
  ok(label + ': replay bar shown', t.els.replayBar._c.has('show'));
  ok(label + ': tag says REPLAY', /^REPLAY/.test(t.g1.tag.textContent));
  const rep = saved[0];
  const lastStep = Math.max(...rep.inputs.split(';').map((s) => +s.split('.')[0]), 0);
  for (let i = 0; i < lastStep + 5; i++) t.tick(1000 / 60);
  if (ended) for (let i = 0; i < 60 * 600 && !t.getState().ended; i++) t.tick(1000 / 60);   // a game that really ended keeps falling until it does
  const g = t.g1;
  if (!ended) { g.over = true; }
  t.tick(1000 / 60);
  ok(label + ': replay ends the same way', fingerprint(t) === live || (!ended && [gridStr(g), g.score, g.lines, g.pieces].join() === live.split('|').slice(0, 4).join()));
  ok(label + ': replay does not add stats, scores or another replay', t.loadStats().games === gamesBefore && t.loadReplays().length === 1);
  ok(label + ': replay never asks for a name', t.els.nameForm._c.has('hidden'));
  t.exitReplay();
  ok(label + ': exit goes back to a fresh game', !t.getX().replaying && !t.getState().ended && t.g1.score === 0);
  return t;
}
replayMatches('replay marathon', 'marathon', 4000, 11);
replayMatches('replay marathon (another game)', 'marathon', 6000, 12);
replayMatches('replay sprint', 'sprint', 3000, 13);
replayMatches('replay hard', 'hard', 3000, 14);
replayMatches('replay survival (rising rows)', 'survival', 5000, 15);
replayMatches('replay vs computer', 'cpu', 5000, 16);
replayMatches('replay 2 players', 'versus', 4000, 17);
{ const t = run(); t.startMode('trainer'); scripted(t, 'trainer', 1500, 18); t.startMode('zen'); ok('replay: zen and trainer never end, so they are not recorded', t.loadReplays().length === 0); }
replayMatches('replay daily', 'daily', 3000, 19);
replayMatches('replay cheese', 'cheese', 3000, 21);
replayMatches('replay invisible', 'invisible', 3000, 22);
replayMatches('replay flip', 'flip', 3000, 23);
replayMatches('replay blitz', 'blitz', 4000, 24);
replayMatches('replay custom rules', 'custom', 3000, 25, (t) => { t.setRule('gravity', 3); t.setRule('hold', false); t.setRule('lockMs', 200); t.setRule('startLevel', 4); });
replayMatches('replay puzzle', 'puzzle', 600, 20, (t) => { t.stepPuzzle(0); });

{
  const t = run();
  // exact end state through real endings, not forced
  t.startMode('marathon'); for (let i = 0; i < 60 && !t.getState().ended; i++) { t.perform(t.g1, 'drop'); for (let k = 0; k < 40; k++) t.tick(1000 / 60); }
  ok('replay: a real top-out ends the game', t.getState().ended);
  const live = fingerprint(t), r = t.loadReplays()[0];
  t.startReplay(r); for (let i = 0; i < 60 * 60 && !t.getState().ended; i++) t.tick(1000 / 60);
  ok('replay: real game ends at the same moment with the same board', t.getState().ended && fingerprint(t) === live);
  ok('replay: game over screen is shown without a name form or Save replay button', t.els.over._c.has('show') && t.els.saveReplay._c.has('hidden'));
  // keys are ignored while watching
  t.exitReplay(); t.startReplay(r);
  t.key('ArrowLeft'); t.up('ArrowLeft'); t.tick(1000 / 60);
  ok('replay: your keys do nothing', t.getX().replaying && t.perform(t.g1, 'left') === false);
  // speed
  const s0 = t.getX().simStep; t.setReplaySpeed(4); t.frame(0); t.frame(1000 / 60 * 8);
  ok('replay: 4× speed runs four steps per tick', t.getX().replaySpeed === 4 && t.getX().simStep - s0 >= 12);
  t.key('r'); ok('replay: R exits the replay', !t.getX().replaying);
  // saving
  ok('replay: save keeps it as a saved replay', t.saveLastReplay() === true && t.loadReplays()[0].auto === false);
  // finish a new game: last game is auto again, saved one remains
  t.startMode('marathon'); for (let i = 0; i < 60 && !t.getState().ended; i++) { t.perform(t.g1, 'drop'); for (let k = 0; k < 40; k++) t.tick(1000 / 60); }
  const list = t.loadReplays();
  ok('replay: new last game plus the saved one', list.length === 2 && list[0].auto === true && list[1].auto === false);
  for (let n = 0; n < 8; n++) { t.saveLastReplay(); t.startMode('marathon'); for (let i = 0; i < 60 && !t.getState().ended; i++) { t.perform(t.g1, 'drop'); for (let k = 0; k < 40; k++) t.tick(1000 / 60); } }
  ok('replay: at most 5 saved plus the last game', t.loadReplays().length <= 6 && t.loadReplays().filter((x) => !x.auto).length <= 5);
  t.openPanel('replays'); ok('replay panel: one row per replay', t.els.replayList.children.length === t.loadReplays().length);
  t.st['tetris-replays'] = '[{"mode":"nope","inputs":"1.1.1","s1":1},{"mode":"marathon","inputs":5,"s1":1},"x",null]';
  ok('replay: junk in storage is dropped', t.loadReplays().length === 0);
  t.st['tetris-replays'] = JSON.stringify([{ mode: 'marathon', s1: 5, s2: 6, inputs: '3.1.1;x.y.z;4.9.0;5.1.99;6.1.2', date: 1, auto: true }]);
  ok('replay: bad input entries are skipped, good ones kept', t.startReplay(t.loadReplays()[0]) && t.getX().replaying);
  t.st['tetris-replays'] = JSON.stringify([{ mode: 'puzzle', s1: 5, s2: 6, inputs: '', puzzle: 'garbage', date: 2 }]);
  ok('replay: a replay with a bad puzzle is refused', t.startReplay(t.loadReplays()[0]) === false);
}
{
  // held keys: the repeats are recorded and replayed
  const t = run(); t.startMode('marathon');
  t.key('ArrowLeft'); for (let i = 0; i < 30; i++) t.tick(1000 / 60); t.up('ArrowLeft');
  const x = t.g1.piece.x; t.key('ArrowRight'); for (let i = 0; i < 12; i++) t.tick(1000 / 60); t.up('ArrowRight');
  const live = [t.g1.piece.x, t.g1.piece.kind].join();
  t.g1.over = true; t.tick(1000 / 60);
  const r = t.loadReplays()[0];
  ok('replay: held-key repeats were recorded', r.inputs.split(';').length > 4);
  t.startReplay(r); for (let i = 0; i < 43; i++) t.tick(1000 / 60);
  ok('replay: held keys play back to the same place', [t.g1.piece.x, t.g1.piece.kind].join() === live);
}
{
  // the replay never changes the seeded random: playing a replay twice gives the same result
  const t = run(); t.startMode('cpu'); scripted(t, 'cpu', 3000, 31); if (!t.getState().ended) { t.g1.over = true; t.tick(1000 / 60); }
  const r = t.loadReplays()[0], runIt = () => { t.startReplay(r); for (let i = 0; i < 3500; i++) t.tick(1000 / 60); const f = fingerprint(t); t.exitReplay(); return f; };
  ok('replay: watching twice gives the same game', runIt() === runIt());
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
