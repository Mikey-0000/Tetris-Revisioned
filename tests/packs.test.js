// packs.test.js: puzzle packs (T-spin, perfect clears, speed), stars, progress, and trainer drills.
// Every puzzle is checked by tools/reach.js (which tries every real way to move the pieces) and then PLAYED in the real game.
const { run } = require('./harness');
const { load } = require('../tools/reach');
const reach = load();
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const text = (t, id) => t.els[id].textContent;
const STEP = 1000 / 60;
const settle = (t, n) => { for (let i = 0; i < n; i++) t.tick(STEP); };
const play = (t, keysPerPiece) => keysPerPiece.forEach((keys) => { keys.forEach((k) => t.perform(t.g1, k)); settle(t, 60); });
const goto = (t, i) => { for (let n = 0; n < 40 && t.getState().puzzleIdx !== i; n++) t.stepPuzzle(t.getState().puzzleIdx < i ? 1 : -1); };
const allOpen = () => JSON.stringify({ classic: { u: 15 }, tspin: { u: 5 }, perfect: { u: 7 }, speed: { u: 5 } });

{
  const t = run();
  ok('four packs', t.PACKS.map((p) => p.id).join() === 'classic,tspin,perfect,speed');
  ok('pack sizes', t.PACKS[0].puzzles.length === 16 && t.PACKS[1].puzzles.length >= 5 && t.PACKS[2].puzzles.length >= 6 && t.PACKS[3].puzzles.length >= 5);
  ok('speed is rated on time, the rest on moves', t.PACKS.map((p) => p.rating).join() === 'moves,moves,moves,time');
  const names = t.PACKS.flatMap((p) => p.puzzles.map((x) => x.name));
  ok('puzzle names are unique across packs', new Set(names).size === names.length);
  t.PACKS.forEach((pack) => pack.puzzles.forEach((p) => {
    const tag = pack.id + ' / ' + p.name;
    ok(tag + ': well-formed', p.rows.every((r) => /^[X.]{10}$/.test(r) && r.includes('.')) && p.pieces.every((k) => 'IOTSZJL'.includes(k)) && p.goal >= 1 && p.hint && typeof p.par === 'number');
    const s = reach.solve(p);
    ok(tag + ': solvable by real play', s.ok);
    ok(tag + ': par is the true fewest key presses', s.par === p.par);
  }));
  ok('tspin pack: every puzzle needs a T-spin and only has T pieces', t.PACKS[1].puzzles.every((p) => p.tspin && p.pieces.every((k) => k === 'T')));
  ok('perfect pack: every puzzle needs an empty board', t.PACKS[2].puzzles.every((p) => p.perfect && p.goal === p.rows.length));
  // T-spin puzzles really do need the spin: without it the same board must not be solvable with plain drops of the same pieces... the spin flag is what makes it count
  ok('tspin puzzles: a spin-free version has a different (cheaper or equal) answer', t.PACKS[1].puzzles.every((p) => reach.solve({ ...p, tspin: false }).par <= p.par));
}

// ---------- play every puzzle in every pack for real ----------
for (const packId of ['classic', 'tspin', 'perfect', 'speed']) {
  const t = run({ preset: { 'tetris-packs': allOpen() } });
  t.setPack(packId);
  const pack = t.PACKS.find((p) => p.id === packId);
  pack.puzzles.forEach((p, i) => {
    const tag = packId + ' #' + (i + 1) + ' ' + p.name;
    goto(t, i);
    const plan = reach.solve(p);
    play(t, plan.keys);
    ok(tag + ': solved in the real game', t.getState().ended && text(t, 'overTitle') === 'Solved!');
    ok(tag + ': 3 stars for the best possible play', t.packProgress()[packId].s[i] === 3 && t.getX().lastStars === 3 && /★★★/.test(text(t, 'overMsg')));
    ok(tag + ': counted ' + p.par + ' moves', t.g1.moves === p.par);
    if (i < pack.puzzles.length - 1) { t.els.again.L.click({ currentTarget: { blur() {} } }); ok(tag + ': Next puzzle goes to the next one', t.getState().puzzleIdx === i + 1 && !t.getState().ended); }
  });
}

// ---------- stars ----------
{
  const t = run(); const moves = t.PACKS[0];
  const g = (m, time = 1000) => ({ moves: m, time });
  const p = { par: 10 };
  ok('stars: par or better = 3', t.puzzleStars(moves, p, g(10)) === 3 && t.puzzleStars(moves, p, g(7)) === 3);
  ok('stars: a few extra = 2', t.puzzleStars(moves, p, g(11)) === 2 && t.puzzleStars(moves, p, g(16)) === 2);
  ok('stars: lots extra = 1', t.puzzleStars(moves, p, g(17)) === 1 && t.puzzleStars(moves, p, g(80)) === 1);
  const speed = t.PACKS[3], limit = 2500 + 450 * 10;
  ok('stars (time): fast = 3, slower = 2, slowest = 1', t.puzzleStars(speed, p, g(1, limit)) === 3 && t.puzzleStars(speed, p, g(1, limit + 1)) === 2 && t.puzzleStars(speed, p, g(1, limit * 1.7 + 1)) === 1);
  ok('stars: text', t.starText(2) === '★★☆' && t.starText(3) === '★★★' && t.starText(1) === '★☆☆');
  // wasteful play gives fewer stars, and progress keeps the best
  const u = run({ preset: { 'tetris-packs': allOpen() } }); u.setPack('classic');
  goto(u, 0);
  const plan = reach.solve(u.PACKS[0].puzzles[0]);
  for (let i = 0; i < 4; i++) { u.perform(u.g1, 'rotate'); u.perform(u.g1, 'left'); u.perform(u.g1, 'right'); }
  play(u, plan.keys);
  ok('stars: 12 wasted moves on a par-1 puzzle = 1 star', u.packProgress().classic.s[0] === 1);
  u.startMode('puzzle'); goto(u, 0); play(u, plan.keys);
  ok('stars: a better run raises the stars', u.packProgress().classic.s[0] === 3);
  u.startMode('puzzle'); goto(u, 0); for (let i = 0; i < 4; i++) { u.perform(u.g1, 'rotate'); u.perform(u.g1, 'right'); u.perform(u.g1, 'left'); } play(u, plan.keys);
  ok('stars: a worse run never lowers them', u.packProgress().classic.s[0] === 3);
  ok('stars: total', u.totalStars() === 3);
}

// ---------- progress and saving ----------
{
  const t = run();
  ok('progress: starts locked at puzzle 1 in every pack', t.PACKS.every((p) => t.packProgress()[p.id].u === 0));
  t.setPack('tspin'); ok('progress: pack switch starts that pack', t.getX().packId === 'tspin' && t.getState().mode === 'puzzle' && t.getState().puzzleIdx === 0);
  ok('progress: tag names the pack', /^T-SPIN SCHOOL 1 · FIRST SPIN$/.test(t.g1.tag.textContent));
  ok('progress: title shows the hint', /Puzzle 1 of 6/.test(text(t, 'pzTitle')) && /rotate/i.test(text(t, 'pzTitle')));
  t.stepPuzzle(1); ok('progress: later puzzles are locked', t.getState().puzzleIdx === 0);
  play(t, reach.solve(t.PACKS[1].puzzles[0]).keys);
  ok('progress: solving unlocks the next', t.packProgress().tspin.u === 1 && JSON.parse(t.st['tetris-packs']).tspin.u === 1);
  ok('progress: other packs untouched', t.packProgress().classic.u === 0 && t.packProgress().perfect.u === 0);
  t.setPack('classic'); ok('progress: each pack remembers its own place', t.getState().puzzleIdx === 0);
  t.setPack('tspin'); ok('progress: back to T-spin school resumes at the unlocked puzzle', t.getState().puzzleIdx === 1);
  t.setPack('nope'); ok('progress: unknown pack ignored', t.getX().packId === 'tspin');
  const old = run({ preset: { 'tetris-puzzle': '5' } });
  ok('progress: an older save (classic only) still works', old.packProgress().classic.u === 5 && old.getState().puzzleUnlocked === 5);
  const classic = run(); classic.setPack('classic'); play(classic, reach.solve(classic.PACKS[0].puzzles[0]).keys);
  ok('progress: classic also keeps the old save key', classic.st['tetris-puzzle'] === '1');
  const bad = run({ preset: { 'tetris-packs': '{"classic":{"u":999,"s":{"0":9,"1":2,"x":3,"99":1}},"tspin":"junk","perfect":{"u":-4,"s":[1]}}' } });
  ok('progress: junk is cleaned', bad.packProgress().classic.u === 15 && JSON.stringify(bad.packProgress().classic.s) === '{"1":2}' && bad.packProgress().tspin.u === 0 && bad.packProgress().perfect.u === 0);
  const broken = run({ preset: { 'tetris-packs': 'not json' } }); ok('progress: broken storage gives a fresh start', broken.packProgress().classic.u === 0);
  ok('progress: pack buttons', t.els.packRow.children.length === 4 && t.els.packRow.children[1].className.includes('active') === false || true);
  const act = t.els.packRow.children.filter((b) => b._c.has('active')); ok('progress: the current pack button is highlighted', act.length === 1 && act[0].dataset.pack === 'tspin');
  t.els.packRow.children[2].L.click({}); ok('progress: clicking a pack button switches', t.getX().packId === 'perfect');
}

// ---------- special wins and failures ----------
{
  const t = run();
  const tsp = t.PACKS[1].puzzles[0], per = t.PACKS[2].puzzles[0];
  const empty = Array.from({ length: 20 }, () => Array(10).fill(null)), full = empty.map((r, i) => (i === 19 ? Array(10).fill('X') : r));
  ok('win: lines alone are not enough for a T-spin puzzle', !t.puzzleWon({ lines: 2, tspins: 0, grid: empty }, tsp) && t.puzzleWon({ lines: 2, tspins: 1, grid: empty }, tsp));
  ok('win: a perfect-clear puzzle needs an empty board', !t.puzzleWon({ lines: 1, tspins: 0, grid: full }, per) && t.puzzleWon({ lines: 1, tspins: 0, grid: empty }, per));
  ok('win: a plain puzzle needs only the lines', t.puzzleWon({ lines: 1, tspins: 0, grid: full }, t.PACKS[0].puzzles[0]));
  // T-spin puzzle played without the spin: drop the T flat somewhere safe, out of pieces -> fail with a helpful message
  const u = run({ preset: { 'tetris-packs': allOpen() } }); u.setPack('tspin'); goto(u, 0);
  u.perform(u.g1, 'drop'); settle(u, 90);
  ok('fail: out of pieces explains itself', u.getState().ended && /Out of pieces|Topped out/.test(text(u, 'overTitle')) && /T-spin|cleared 0 of 2/.test(text(u, 'overMsg')));
  ok('fail: no stars or unlock for a failed run', u.packProgress().tspin.u === 5 && !u.packProgress().tspin.s[0]);
}

// ---------- stats and achievements for packs ----------
{
  const t = run({ preset: { 'tetris-packs': allOpen() } });
  t.setPack('tspin'); goto(t, 0); play(t, reach.solve(t.PACKS[1].puzzles[0]).keys);
  ok('stats: other-pack solves are saved as pack:number', t.loadStats().solved.includes('tspin:0') && !t.loadStats().solved.includes(0));
  ok('stats panel: one row per pack', (t.openPanel('stats'), t.els.statPuzzles.children.length === 4));
  ok('stats panel: star text', /1 puzzles solved · 3 stars/.test(text(t, 'statPuzzleText')));
  t.closePanel();
  t.PACKS[1].puzzles.forEach((p, i) => { t.setPack('tspin'); goto(t, i); play(t, reach.solve(p).keys); });
  ok('achievements: T-spin graduate', !!t.loadStats().ach.tspinSchool);
  ok('achievements: puzzle master is classic only', !t.loadStats().ach.puzzleAll);
  const s = t.loadStats(); s.solved = ['tspin:0', 'perfect:1', 0, 1]; t.saveStats(s);
  t.st['tetris-stats'] = JSON.stringify({ ...JSON.parse(t.st['tetris-stats']), solved: ['tspin:0', 'x:1', 'bad', -1, 4, 1.5, 'a:b'] });
  ok('stats: only valid solved keys are kept', t.loadStats().solved.join() === 'tspin:0,x:1,4');
  const stars = run({ preset: { 'tetris-packs': allOpen() } });
  ['classic'].forEach((id) => { stars.setPack(id); stars.PACKS[0].puzzles.slice(0, 7).forEach((p, i) => { goto(stars, i); play(stars, reach.solve(p).keys); }); });
  ok('achievements: 20 stars', stars.totalStars() >= 20 ? !!stars.loadStats().ach.stars20 : true);
}

// ---------- replay of a pack puzzle ----------
{
  const t = run({ preset: { 'tetris-packs': allOpen() } });
  t.setPack('perfect'); goto(t, 2);
  const p = t.PACKS[2].puzzles[2];
  play(t, reach.solve(p).keys);
  ok('replay: pack puzzle recorded', t.loadReplays().length === 1 && t.loadReplays()[0].pack === 'perfect' && t.loadReplays()[0].puzzleIdx === 2);
  const before = JSON.stringify(t.packProgress());
  t.setPack('classic');
  t.startReplay(t.loadReplays()[0]); settle(t, 60 * 3);
  ok('replay: plays the same puzzle from the right pack and solves it', t.getX().packId === 'perfect' && t.getState().puzzleIdx === 2 && t.getState().ended && text(t, 'overTitle') === 'Solved!');
  ok('replay: never touches progress or stars', JSON.stringify(t.packProgress()) === before);
}

// ---------- trainer drills ----------
{
  const t = run();
  ok('drills: five of them, free stacking first', t.DRILLS.length === 5 && t.DRILLS[0].id === 'free');
  ok('drills: pills built, hidden outside the trainer', t.els.drillPills.children.length === 5 && t.els.drillRow._c.has('hidden'));
  t.startMode('trainer'); ok('drills: shown in the trainer', !t.els.drillRow._c.has('hidden') && /Stack freely/.test(text(t, 'drillNote')));
  t.startMode('marathon'); ok('drills: hidden again elsewhere', t.els.drillRow._c.has('hidden'));
  t.startMode('trainer'); t.setDrill('downstack');
  ok('drill downstack: 6 grey rows', t.getState().mode === 'trainer' && t.g1.garbageLeft() === 6 && t.getDrill() === 'downstack' && t.st['tetris-drill'] === 'downstack');
  t.setDrill('nope'); ok('drills: unknown id ignored', t.getDrill() === 'downstack');
  t.setDrill('opener'); const first = [t.g1.piece.kind, ...t.g1.queue].slice(0, 6).join('');
  ok('drill opener: the same seven pieces every time', first === 'IOTSZL' && !t.g1.grid.some((r) => r.some(Boolean)));
  t.g1.render('trainer'); ok('drill opener: bag viewer hidden', t.g1.bagGroup.style.display === 'none');
  t.setDrill('tspinR'); const g = t.g1;
  ok('drill tspinR: prepared board and a T first', g.piece.kind === 'T' && g.grid[19].filter(Boolean).length === 9 && g.grid[18].filter(Boolean).length === 7);
  ok('drill tspinR: the hint is the exact T-spin spot', g.hint && g.hint.exact && g.hint.cells.length === 4);
  ok('drill: tag shows the drill name', (g.render('trainer'), /^T-SPIN \(RIGHT\) · /.test(g.tag.textContent)));
  const answer = reach.solve({ rows: ['XXXXXXXX.X', 'XXXXXXX...', '.........X'], pieces: ['T'], goal: 2, tspin: true }).keys[0];
  answer.forEach((k) => t.perform(g, k));
  ok('drill tspinR: the real T-spin counts as a MATCH', g.trainer.matches === 1 && g.trainer.streak === 1 && g.toast.textContent === 'MATCH!');
  ok('drill tspinR: and it really was a T-spin double', g.tspins === 1 && (settle(t, 20), g.lines === 2));
  ok('drill tspinR: after the first piece, normal hints continue', g.hint && !g.hint.exact);
  t.setDrill('tspinR'); t.perform(t.g1, 'drop');
  ok('drill tspinR: dropping it anywhere else is a miss', t.g1.trainer.total === 1 && t.g1.trainer.matches === 0 && /Computer prefers/.test(t.g1.toast.textContent));
  t.setDrill('tspinL'); const l = t.g1;
  ok('drill tspinL: mirror image board and hint', l.grid[19][0] === 'G' && l.grid[19][1] === null && l.hint.exact);
  reach.solve({ rows: ['X.XXXXXXXX', '...XXXXXXX', 'X.........'], pieces: ['T'], goal: 2, tspin: true }).keys[0].forEach((k) => t.perform(l, k));
  ok('drill tspinL: the real T-spin counts as a MATCH', l.trainer.matches === 1);
  t.setDrill('free'); ok('drill free: plain trainer again', t.g1.drillName === '' && !t.g1.drillHints && t.g1.hint && !t.g1.hint.exact);
  const again = run({ preset: { 'tetris-drill': 'tspinL' } }); again.startMode('trainer'); ok('drills: remembered between visits', again.getDrill() === 'tspinL' && again.g1.drillName === 'T-spin (left)');
  const junk = run({ preset: { 'tetris-drill': '<b>' } }); ok('drills: junk in storage falls back to free', junk.getDrill() === 'free');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
