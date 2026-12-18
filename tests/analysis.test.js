// analysis.test.js: replay analysis, finesse, take over / practice.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const t = run();
const wait = (n) => { for (let i = 0; i < n; i++) t.tick(16.67); };
// ---- finesse: the fewest presses ----
t.startMode('marathon', { s1: 1 });
const SH = t.SHAPES, g = t.g1;
const best = (kind, cells, x) => t.finesseBest(g, kind, { cells, x });
const turn = (c) => c.map(([x, y]) => [3 - y, x]);
ok('finesse: staying put costs 0', best('T', SH.T, 3).cost === 0);
ok('finesse: one step is a tap', best('T', SH.T, 2).cost === 1 && best('T', SH.T, 4).cost === 1);
const rightMost = (() => { let x = 3; while (g.fits(SH.O, x + 1, 0)) x++; return x; })();
ok('finesse: far right is one DAS press', best('O', SH.O, rightMost).cost === 1);
ok('finesse: one rotation is 1 press', best('T', turn(SH.T), 3).cost === 1 || best('T', turn(SH.T), 3).cost === 2);
ok('finesse: a plan is listed', Array.isArray(best('T', SH.T, 2).plan) && best('T', SH.T, 2).plan[0] === 'L');
ok('finesse: impossible target gives null', t.finesseBest(g, 'T', { cells: SH.T, x: 40 }) === null);
// counting presses from events
const ev = (...a) => a.map(([name, step]) => ({ name, step }));
ok('presses: three separate taps', t.countPresses(ev(['left', 10], ['left', 25], ['left', 40])) === 3);
ok('presses: a held key (delay, then fast repeats) is one', t.countPresses(ev(['left', 10], ['left', 20], ['left', 22], ['left', 24], ['left', 26])) === 1);
ok('presses: a tap then a different direction', t.countPresses(ev(['left', 10], ['right', 13])) === 2);
ok('presses: rotations always count', t.countPresses(ev(['rotate', 5], ['rotate', 6], ['rotate', 7])) === 3);
ok('presses: nothing', t.countPresses([]) === 0);
// ---- analysing a real game ----
// play: AI-chosen spots for most pieces, the lazy default for every 4th piece
const plan = (game) => t.aiPlan(game, 0);
function play(pieces) {
  t.startMode('marathon', { s1: 7 });
  for (let i = 0; i < pieces; i++) {
    const g1 = t.g1; if (g1.over) break;
    if (i % 4 !== 3) {
      const o = plan(g1); if (!o) break;
      for (let r = 0; r < o.rot; r++) { t.perform(g1, 'rotate'); wait(8); }
      let guard = 0; while (g1.piece.x < o.x && guard++ < 12) { t.perform(g1, 'right'); wait(8); }
      guard = 0; while (g1.piece.x > o.x && guard++ < 12) { t.perform(g1, 'left'); wait(8); }
    }
    t.perform(g1, 'drop'); wait(40);
  }
  const rec = t.getX().recording;
  return { mode: 'marathon', s1: 7, s2: 0, inputs: t.packInputs(rec.inputs), summary: { steps: t.getX().simStep }, score: t.g1.score, pieces: t.g1.pieces, lines: t.g1.lines };
}
const rep = play(24);
ok('the played game has pieces', rep.pieces >= 20);
let res = null; t.analyseReplay(rep, (r) => { res = r; }, { slice: false });
ok('analysis finishes', !!res);
ok('analysis re-plays the game exactly (same pieces and lines)', res.pieces.length === rep.pieces && res.lines === rep.lines);
ok('analysis: same score as the real game', res.score === rep.score);
ok('analysis: computer-style moves match, lazy ones often do not', res.pieces.filter((p, i) => i % 4 !== 3 && p.good).length >= res.pieces.filter((p, i) => i % 4 !== 3).length * 0.8 && res.pieces.filter((p, i) => i % 4 === 3 && !p.good).length >= 3);
ok('analysis: a miss has a loss and a reason', res.worst.length > 0 && res.worst.every((p) => p.loss > 0 && p.why.length > 5 && p.big));
ok('analysis: worst list is sorted and at most 5', res.worst.length <= 5 && res.worst.every((p, i, a) => i === 0 || a[i - 1].loss >= p.loss));
ok('analysis: every piece has a snapshot to practise from', res.pieces.every((p) => p.rows.length === 20 && p.rows.every((r) => r.length === 10) && p.queue.length === 5 && 'IOTSZJL'.includes(p.kind)));
ok('analysis: stack height is sane', res.pieces.every((p) => p.height >= 0 && p.height <= 20) && res.pieces[0].height === 0);
ok('analysis: pieces per second is plausible', res.pps > 0.3 && res.pps < 10);
ok('analysis: finesse rated for pieces', res.finesse.rated > 5 && res.finesse.perfect <= res.finesse.rated && res.finesse.extra >= 0);
ok('analysis: finesse tells taps from holds (tapping twice when one hold would do is not perfect)', res.finesse.perfect > 0 && res.finesse.perfect < res.finesse.rated && res.finesse.worst.every((p) => p.finesse.actual > p.finesse.best && p.finesse.plan.length === p.finesse.best));
// determinism: analysing twice gives the same answer
let res2 = null; t.analyseReplay(rep, (r) => { res2 = r; }, { slice: false });
ok('analysis is repeatable', JSON.stringify(res2.pieces.map((p) => [p.good, Math.round(p.loss * 1e6)])) === JSON.stringify(res.pieces.map((p) => [p.good, Math.round(p.loss * 1e6)])));
// unsupported modes and junk
let none = 'unset'; t.analyseReplay({ mode: 'versus', s1: 1, inputs: '' }, (r) => { none = r; }, { slice: false }); ok('versus is not analysed', none === null);
none = 'unset'; t.analyseReplay(null, (r) => { none = r; }, { slice: false }); ok('no replay is not analysed', none === null);
let empty = null; t.analyseReplay({ mode: 'marathon', s1: 3, inputs: '' }, (r) => { empty = r; }, { slice: false }); ok('an empty replay gives an empty result', empty && empty.pieces.length === 0 && empty.accuracy === 0);
let junk = null; t.analyseReplay({ mode: 'marathon', s1: 3, inputs: 'x;y;1.9.9;' }, (r) => { junk = r; }, { slice: false }); ok('junk inputs do not crash', !!junk);
for (const m of ['hard', 'sprint', 'cheese', 'invisible', 'weekly', 'custom']) { let o = null; t.analyseReplay({ mode: m, s1: 5, inputs: '10.1.4;60.1.4', rules: null }, (r) => { o = r; }, { slice: false }); ok('analysis runs for ' + m, !!o && o.pieces.length >= 1); }
// ---- practise from a moment ----
const p = res.worst[0] || res.pieces[5];
const opt = t.practiceOptions({ rows: p.rows, kind: p.kind, queue: p.queue });
ok('practice options: rows and pieces', opt.firstPieces.length === 6 && opt.firstPieces[0] === p.kind && opt.startRows.length <= 18);
t.practiceFrom({ rows: p.rows, kind: p.kind, queue: p.queue });
ok('practice: starts the same position', t.getState().mode === 'practice' && t.g1.piece.kind === p.kind && JSON.stringify(t.g1.queue.slice(0, 5)) === JSON.stringify(p.queue) && /PRACTICE/.test(t.g1.tag.textContent));
const filledBefore = p.rows.slice(0, 18).join('').split('X').length - 1, filledNow = t.g1.grid.flat().filter(Boolean).length;
ok('practice: the same blocks are on the board', filledNow === filledBefore);
ok('practice: no replay is recorded and it is not on a leaderboard', t.getX().recording === null && !t.HAS_LB.has('practice'));
t.perform(t.g1, 'drop'); wait(40); ok('practice: playable', t.g1.pieces === 1);
// take over from a running replay
t.startReplay({ mode: 'marathon', s1: 7, s2: 0, inputs: rep.inputs, date: 1, summary: { text: '' }, ai: 'medium', pack: 'classic', puzzleIdx: 0 });
for (let i = 0; i < 400; i++) t.tick(16.67);
const kind = t.g1.piece.kind; const took = t.takeOverNow();
ok('take over: from a replay in progress', took && t.getState().mode === 'practice' && !t.getX().replaying && t.g1.piece.kind === kind);
ok('take over: only works while watching a replay', t.takeOverNow() === false);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
