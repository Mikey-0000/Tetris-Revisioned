// modes.test.js: Hard, Zen, Survival, Puzzle and vs Computer.   Run: node tests/modes.test.js
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const emptyGrid = () => Array.from({ length: 20 }, () => Array(10).fill(null));
const text = (t, id) => t.els[id].textContent;
const hidden = (t, id) => t.els[id]._c.has('hidden');

// ======================= HARD =======================
let t = run(); let { g1, g2 } = t;
t.startMode('hard');
ok('hard: starts at level 4', g1.level === 4);
ok('hard: ghost + next hidden flags', g1.hideGhost && g1.hideNext);
g1.render('hard');
ok('hard: no ghost cells drawn', !g1.cells.some((c) => c.className.includes('ghost')));
ok('hard: next preview empty', g1.nextCells.every((c) => c.className === 'cell'));
ok('hard: hold still works', (() => { const k = g1.piece.kind; g1.act('hold'); return g1.held === k; })());
ok('hard: faster than marathon', g1.interval() < 700);
t.startMode('marathon'); g1.render('marathon');
ok('marathon after hard: ghost back', g1.cells.some((c) => c.className.includes('ghost')) && !g1.hideGhost && g1.level === 1);
t.startMode('hard');
g1.score = 4200; g1.over = true; t.endGame();
ok('hard: ends with game over and shows the board', text(t, 'overTitle') === 'Game over' && t.getState().ended && !hidden(t, 'top5'));
t.addScore('hard', 'Ann', 4200);
ok('hard: board saved separately', t.loadLB('hard').length === 1 && t.loadLB('marathon').length === 0);

// ======================= ZEN =======================
t = run(); ({ g1, g2 } = t);
t.startMode('zen');
ok('zen: flags', g1.zen && g1.interval() === 1000);
g1.grid = Array.from({ length: 20 }, () => Array(10).fill('G'));   // a completely full board
g1.spawn();
ok('zen: full board is wiped, not game over', !g1.over && g1.grid.every((r) => r.every((c) => !c)));
for (let i = 0; i < 400; i++) t.tick(50);
ok('zen: never ends', !t.getState().ended);
g1.render('zen');
ok('zen: shows pieces and infinity', g1.labels.score.textContent === 'Pieces' && g1.v.level.textContent === '∞');
ok('zen: level never rises', (() => { g1.lines = 95; g1.clearing = { rows: [], t: 0 }; g1.finishClear(); return g1.level === 1; })());
ok('zen: no leaderboard shown', t.els.top5._c.has('hidden') && t.els.bestRow._c.has('hidden'));

// ======================= SURVIVAL =======================
t = run(); ({ g1, g2 } = t);
t.startMode('survival');
ok('survival: flags', g1.survival && g1.riseEvery === 9000);
g1.update(8999); ok('survival: nothing before the timer', g1.grid[19].every((c) => !c));
g1.update(2);
ok('survival: a row rises with exactly one hole', g1.grid[19].filter((c) => c === 'G').length === 9 && g1.grid[19].filter((c) => !c).length === 1);
ok('survival: rises faster next time', g1.riseEvery === 8700);
g1.render('survival'); ok('survival: meter resets', g1.meter.style.height === '0%');
g1.update(4350); g1.render('survival'); ok('survival: meter fills toward next row', g1.meter.style.height === '50%');
// falling piece overlapping the rising stack is pushed up
g1.reset(); g1.piece = { kind: 'O', cells: [[1, 0], [2, 0], [1, 1], [2, 1]], x: 3, y: 0 }; g1.piece.y += g1.dropDistance();
const yBefore = g1.piece.y; g1.risingRow();
ok('survival: piece resting on floor is lifted with the stack', g1.piece.y === yBefore - 1 && !g1.over);
// stack reaches top -> over
g1.reset(); g1.grid[0][0] = 'G'; g1.risingRow(); ok('survival: top overflow = game over', g1.over);
// rows never faster than the minimum
g1.reset(); for (let i = 0; i < 60; i++) { g1.riseTimer = g1.riseEvery; g1.grid = emptyGrid(); g1.update(1); }
ok('survival: rise interval floors at 2.5s', g1.riseEvery === 2500);
// scoring in time
t.startMode('survival'); g1.time = 83000; g1.over = true; t.endGame();
ok('survival: result is time survived', text(t, 'overTitle') === 'You survived 1:23');
ok('survival: qualifies for board', text(t, 'overMsg').includes('top 5'));
t.addScore('survival', 'Bo', 83000); t.addScore('survival', 'Cy', 120000); t.addScore('survival', 'Di', 40000);
ok('survival: longer is better', t.loadLB('survival').map((e) => e.name).join() === 'Cy,Bo,Di');
ok('survival: time formatted', t.fmtValue('survival', 83000) === '1:23' && t.fmtValue('sprint', 83000) === '1:23.00' && t.fmtValue('marathon', 5) === '5');

// ======================= PUZZLE: every puzzle is solvable =======================
const { PUZZLES, SHAPES, COLS, ROWS } = t;
const turn = (c) => c.map(([x, y]) => [3 - y, x]);
function solve(p) {
  const grid = emptyGrid();
  p.rows.forEach((row, i) => { grid[ROWS - 1 - i] = Array.from(row, (ch) => (ch === 'X' ? 'G' : null)); });
  const fitsAt = (g, cells, x, y) => cells.every(([cx, cy]) => { const gx = x + cx, gy = y + cy; return gx >= 0 && gx < COLS && gy < ROWS && (gy < 0 || !g[gy][gx]); });
  function go(g, idx, lines, plan) {
    if (lines >= p.goal) return plan;
    if (idx >= p.pieces.length) return null;
    let cells = SHAPES[p.pieces[idx]];
    for (let rot = 0; rot < 4; rot++, cells = turn(cells)) {
      for (let x = -3; x < COLS; x++) {
        if (!fitsAt(g, cells, x, 0)) continue;
        let y = 0; while (fitsAt(g, cells, x, y + 1)) y++;
        const h = g.map((r) => r.slice());
        cells.forEach(([cx, cy]) => { h[y + cy][x + cx] = 'P'; });
        const kept = h.filter((r) => !r.every(Boolean));
        const n = ROWS - kept.length;
        const next = [...Array.from({ length: n }, () => Array(COLS).fill(null)), ...kept];
        const r = go(next, idx + 1, lines + n, [...plan, { rot, x }]);
        if (r) return r;
      }
    }
    return null;
  }
  return go(grid, 0, 0, []);
}
const solutions = PUZZLES.map(solve);
PUZZLES.forEach((p, i) => ok('puzzle ' + (i + 1) + ' "' + p.name + '" is solvable', !!solutions[i]));
ok('puzzle list sane', PUZZLES.length >= 6 && PUZZLES.every((p) => p.rows.every((r) => r.length === 10) && p.pieces.length >= 1 && p.goal >= 1));
// ======================= PUZZLE: playing them =======================
t = run(); ({ g1, g2 } = t);
ok('puzzle: starts at 1 and 2 is locked', t.getState().puzzleIdx === 0 && t.getState().puzzleUnlocked === 0);
t.startMode('puzzle');
ok('puzzle: board prepared', g1.grid[19].filter(Boolean).length === 6 && g1.seq.length === 0 && g1.piece.kind === 'I' && g1.upcoming == null);
ok('puzzle: hold disabled', g1.act('hold') === false);
ok('puzzle: nav row shown, ai row hidden', !hidden(t, 'puzzleRow') && hidden(t, 'aiRow'));
ok('puzzle: tag names it', g1.tag.textContent === 'PUZZLE 1 · FIRST LINE');
g1.render('puzzle');
ok('puzzle: labels', g1.labels.score.textContent === 'Pieces left' && g1.v.score.textContent === '1' && g1.v.lines.textContent === '0/1');
ok('puzzle: next locked', (t.stepPuzzle(1), t.getState().puzzleIdx === 0));

function play(game, plan) {   // perform a puzzle solution through the real controls
  plan.forEach((m) => {
    for (let i = 0; i < m.rot; i++) game.act('rotate');
    let guard = 0;
    while (game.piece.x < m.x && guard++ < 20) game.act('right');
    while (game.piece.x > m.x && guard++ < 40) game.act('left');
    game.act('drop');
    for (let i = 0; i < 6; i++) t.tick(60);   // let line-clear flashes finish
  });
}
// wrong play first: out of pieces
t.startMode('puzzle'); g1.act('left'); g1.act('left'); g1.act('left'); g1.act('drop'); for (let i = 0; i < 6; i++) t.tick(60);
ok('puzzle: wasting the piece fails', t.getState().ended && text(t, 'overTitle') === 'Out of pieces');
ok('puzzle: retry label', text(t, 'again') === 'Try again');
t.key('r'); ok('puzzle: R retries, board reset', !t.getState().ended && g1.lines === 0 && g1.grid[19].filter(Boolean).length === 6);
// solve every puzzle in order through the real game
PUZZLES.forEach((p, i) => {
  t.startMode('puzzle');
  ok('puzzle ' + (i + 1) + ': loaded', t.getState().puzzleIdx === i && g1.preset.name === p.name);
  play(g1, solutions[i]);
  ok('puzzle ' + (i + 1) + ': solved in the real game', t.getState().ended && text(t, 'overTitle') === 'Solved!' && g1.lines >= p.goal);
  if (i < PUZZLES.length - 1) {
    ok('puzzle ' + (i + 1) + ': next unlocked + saved', t.getState().puzzleUnlocked === i + 1 && t.st['tetris-puzzle'] === String(i + 1) && text(t, 'again') === 'Next puzzle');
    t.els.again.L.click({ currentTarget: t.els.again });   // the overlay button goes to the next puzzle
  }
});
ok('last puzzle: finishing message', text(t, 'overMsg').includes('last puzzle') && text(t, 'again') === 'Play again');
// navigation + saved progress
t.stepPuzzle(-1); ok('puzzle: previous works', t.getState().puzzleIdx === PUZZLES.length - 2);
t.key('n'); ok('puzzle: N = next', t.getState().puzzleIdx === PUZZLES.length - 1);
t.key('b'); ok('puzzle: B = back', t.getState().puzzleIdx === PUZZLES.length - 2);
const t2 = run({ preset: { 'tetris-puzzle': '3' } });
ok('puzzle: progress remembered across visits', t2.getState().puzzleUnlocked === 3 && t2.getState().puzzleIdx === 3);
const t3 = run({ preset: { 'tetris-puzzle': '999' } }); ok('puzzle: bad saved value is clamped', t3.getState().puzzleUnlocked === PUZZLES.length - 1);
const t4 = run({ preset: { 'tetris-puzzle': 'abc' } }); ok('puzzle: garbage saved value ignored', t4.getState().puzzleUnlocked === 0);

// ======================= VS COMPUTER =======================
t = run(); ({ g1, g2 } = t);
t.startMode('cpu');
ok('cpu: two boards, versus layout', !g2.wrap._c.has('hidden') && t.doc.body._c.has('versus'));
ok('cpu: tags', g1.tag.textContent.startsWith('YOU') && g2.tag.textContent === 'COMPUTER · MEDIUM');
ok('cpu: ai row shown, puzzle row hidden', !hidden(t, 'aiRow') && hidden(t, 'puzzleRow'));
ok('cpu: no leaderboard', t.els.top5._c.has('hidden'));
ok('cpu: boards linked for garbage', g1.opp === g2 && g2.opp === g1);
const x1 = g1.piece.x; t.key('a'); ok('cpu: WASD moves you', g1.piece.x === x1 - 1);
t.key('ArrowRight'); t.key('ArrowRight'); ok('cpu: arrows move you too', g1.piece.x === x1 + 1);
ok('cpu: keys never move the computer', g2.piece.x === 3);

// the planner finds the obvious move: a gap that one I piece fills
t.startMode('cpu');
g2.grid = emptyGrid(); for (let c = 0; c < 10; c++) if (c < 3 || c > 6) g2.grid[19][c] = 'X';
g2.piece = { kind: 'I', cells: SHAPES.I, x: 3, y: 0 };
const plan = t.aiPlan(g2, 0);
ok('ai: fills the 4-wide gap with the flat I piece', plan.rot === 0 && plan.x === 3);
const opts = t.aiOptions(g2); ok('ai: options sorted best first', opts.every((o, i) => i === 0 || opts[i - 1].score >= o.score));
ok('ai: avoids standing the I piece up on a flat floor with a gap', opts[0].score > opts[opts.length - 1].score);
// it actually executes and clears
g2.reset(); g2.grid = emptyGrid(); for (let c = 0; c < 10; c++) if (c < 3 || c > 6) g2.grid[19][c] = 'X';
g2.piece = { kind: 'I', cells: SHAPES.I, x: 3, y: 0 }; t.bot.piece = null;
for (let i = 0; i < 200 && g2.lines === 0; i++) t.tick(60);
ok('ai: clears the line by itself', g2.lines === 1);
// it sends garbage back at you
t.startMode('cpu');
g2.grid = emptyGrid(); for (let r = 16; r < 20; r++) for (let c = 0; c < 9; c++) g2.grid[r][c] = 'X';
g2.piece = { kind: 'I', cells: [[2, 0], [2, 1], [2, 2], [2, 3]], x: 7, y: 16 }; g2.lockPiece();
ok('cpu: its Tetris sends you 4 garbage', g1.pending === 4);

// play a whole minute: Hard bot keeps up, Easy is slower
function minute(level) {
  const r = run(); r.setAI(level); r.g2.opp = null; r.g1.opp = null;
  for (let i = 0; i < 3750; i++) { r.tick(16); r.g1.over = false; r.g1.grid = emptyGrid(); r.g1.piece = r.g1.piece || null; if (r.g2.over) break; }
  return r.g2;
}
const gh = minute('hard'), ge = minute('easy');
ok('ai hard: survives a minute alone', !gh.over);
ok('ai hard: places many pieces and clears lines', gh.pieces > 40 && gh.lines > 10);
ok('ai: easy is slower than hard', ge.pieces < gh.pieces);
// difficulty buttons + persistence
t.setAI('hard'); ok('ai: level switch restarts as cpu and sets tag', t.getState().aiLevel === 'hard' && g2.tag.textContent === 'COMPUTER · HARD' && t.st['tetris-ai'] === 'hard');
ok('ai: saved level restored', run({ preset: { 'tetris-ai': 'easy' } }).getState().aiLevel === 'easy');
ok('ai: bad saved level falls back to medium', run({ preset: { 'tetris-ai': 'nope' } }).getState().aiLevel === 'medium');
// winning / losing
t.startMode('cpu'); g2.over = true; t.endGame(); ok('cpu: you win', text(t, 'overTitle') === 'You win!');
t.startMode('cpu'); g1.over = true; t.endGame(); ok('cpu: computer wins', text(t, 'overTitle') === 'Computer wins');
t.startMode('versus'); g1.over = true; t.endGame(); ok('2 players unchanged', text(t, 'overTitle') === 'Player 2 wins!' && g2.tag.textContent === 'PLAYER 2 · ARROWS');
ok('2 players: ai row hidden, no bot', hidden(t, 'aiRow'));
// the computer never moves while paused
t.startMode('cpu'); t.key('p'); const p0 = g2.piece, px = g2.piece.x; for (let i = 0; i < 200; i++) t.tick(60);
ok('cpu: frozen while paused', g2.piece === p0 && g2.piece.x === px);

// ======================= modes list =======================
ok('all 9 modes named', Object.keys(t.AI_LEVELS).length === 3 && ['marathon', 'sprint', 'ultra', 'hard', 'zen', 'survival', 'puzzle', 'versus', 'cpu'].every((m) => m));
ok('leaderboard modes', ['marathon', 'sprint', 'ultra', 'hard', 'survival'].every((m) => t.HAS_LB.has(m)) && !t.HAS_LB.has('zen') && !t.HAS_LB.has('puzzle') && !t.HAS_LB.has('cpu'));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
