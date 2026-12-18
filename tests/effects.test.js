// effects.test.js: sparks, banner, flash, combo counter, perfect clear. They must never change how a game plays out.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const emptyGrid = () => Array.from({ length: 20 }, () => Array(10).fill(null));
const I_VERT = [[2, 0], [2, 1], [2, 2], [2, 3]];
const T_UP = [[1, 0], [0, 1], [1, 1], [2, 1]];

function tetrisSetup(g, kind = 'Z') {   // 4 rows full except column 9, then an upright I piece above it
  g.reset(); const gr = emptyGrid();
  for (let r = 16; r < 20; r++) for (let c = 0; c < 9; c++) gr[r][c] = kind;
  g.grid = gr; g.piece = { kind: 'I', cells: I_VERT, x: 7, y: 16 };
}
let t = run(); let { g1 } = t;

tetrisSetup(g1); g1.lockPiece();
ok('tetris: banner says TETRIS!', g1.big.textContent === 'TETRIS!' && g1.big._c.has('show'));
ok('tetris: white flash', g1.flash._c.has('go'));
ok('tetris: one spark per block in the 4 rows', g1.fx.children.length === 40);
ok('tetris: sparks use the piece colours', g1.fx.children.every((s) => s.style.background === 'var(--Z)' || s.style.background === 'var(--I)'));
ok('tetris: sparks fly in random directions', new Set(g1.fx.children.map((s) => s.style['--dx'])).size > 10);
t.timers.forEach((f) => f()); ok('tetris: sparks clean themselves up', g1.fx.children.length === 0);
g1.big.textContent = ''; g1.big._c.delete('show');

// single line: no banner, still sparks
g1.reset(); let gr = emptyGrid(); for (let c = 0; c < 9; c++) gr[19][c] = 'S'; g1.grid = gr; g1.piece = { kind: 'I', cells: I_VERT, x: 7, y: 16 }; g1.lockPiece();
ok('single: no banner', g1.big.textContent === '' && !g1.big._c.has('show'));
ok('single: 10 sparks', g1.fx.children.length === 10);
// no lines: nothing
g1.reset(); g1.piece = { kind: 'I', cells: I_VERT, x: 0, y: 16 }; g1.lockPiece(); ok('no clear: no sparks, no banner', g1.fx.children.length === 0 && g1.big.textContent === '');

// t-spin banner
g1.reset(); gr = emptyGrid(); for (let c = 0; c < 10; c++) { if (c !== 3 && c !== 4 && c !== 5) gr[18][c] = 'X'; if (c !== 4) gr[19][c] = 'X'; } gr[17][3] = 'X';
g1.grid = gr; g1.piece = { kind: 'T', cells: T_UP, x: 3, y: 17 }; g1.lastRotate = true; g1.lockPiece();
ok('t-spin: banner', g1.big.textContent === 'T-SPIN!' && g1.flash._c.has('go'));

// combo counter grows and resets
g1.reset(); ok('combo: hidden at the start', !g1.comboEl._c.has('on'));
function oneLine(g) { const gr = emptyGrid(); for (let c = 0; c < 9; c++) gr[19][c] = 'L'; g.grid = gr; g.piece = { kind: 'I', cells: I_VERT, x: 7, y: 16 }; g.lockPiece(); g.finishClear(); }
oneLine(g1); ok('combo: first clear shows no counter', !g1.comboEl._c.has('on'));
oneLine(g1); ok('combo: second clear shows x1', g1.comboEl._c.has('on') && g1.comboEl.textContent === '×1 COMBO');
const small = parseFloat(g1.comboEl.style.fontSize);
for (let i = 0; i < 4; i++) oneLine(g1);
ok('combo: counter text and size grow', g1.comboEl.textContent === '×5 COMBO' && parseFloat(g1.comboEl.style.fontSize) > small && g1.comboEl._c.has('pop'));
for (let i = 0; i < 30; i++) oneLine(g1); ok('combo: size is capped', parseFloat(g1.comboEl.style.fontSize) <= 13 + 12 * 2.5);
g1.piece = { kind: 'I', cells: I_VERT, x: 0, y: 10 }; g1.lockPiece(); ok('combo: disappears when the chain breaks', !g1.comboEl._c.has('on'));

// perfect clear
tetrisSetup(g1); g1.lockPiece(); g1.finishClear();
ok('perfect clear: counted and announced', g1.perfects === 1 && g1.big.textContent === 'PERFECT CLEAR!');
tetrisSetup(g1); g1.grid[15][0] = 'Z'; g1.lockPiece(); g1.finishClear(); ok('perfect clear: not when blocks remain', g1.perfects === 0);
t.startMode('puzzle'); ok('perfect clear: not announced in puzzles', (() => { t.g1.big.textContent = ''; t.g1.grid = emptyGrid(); for (let c = 0; c < 10; c++) t.g1.grid[19][c] = 'G'; t.g1.clearing = { rows: [19], t: 0 }; t.g1.finishClear(); return t.g1.perfects === 0 && t.g1.big.textContent === ''; })());

// back-to-back counter
t = run(); g1 = t.g1; tetrisSetup(g1); g1.lockPiece(); g1.finishClear(); tetrisSetup(g1); g1.b2b = true; g1.combo = -1; g1.lockPiece();
ok('b2b: counted', g1.b2bs >= 1);

// sparks cap
t = run(); g1 = t.g1; tetrisSetup(g1); for (let i = 0; i < 6; i++) g1.burst([16, 17, 18, 19]); ok('sparks: capped', g1.fx.children.length <= 100 + 40);
g1.reset(); ok('reset: clears effects', g1.fx.children.length === 0 && !g1.comboEl._c.has('on'));

// effects must not touch the game's random numbers (replays depend on this)
(() => {
  const a = run(), b = run();
  a.g1.configure({ seed: 5 }); a.g1.reset(); b.g1.configure({ seed: 5 }); b.g1.reset();
  tetrisSetup(a.g1); a.g1.configure({ seed: 5 }); a.g1.rng = t.mulberry32(5);
  const g = b.g1; g.rng = t.mulberry32(5); tetrisSetup(g); g.rng = t.mulberry32(5);
  for (let i = 0; i < 3; i++) { g.burst([16, 17]); g.bigText('X'); g.showCombo(); }
  const seqA = [a.g1.rng(), a.g1.rng()], seqB = [g.rng(), g.rng()];
  ok('effects: never consume the seeded random', seqA.join() === seqB.join());
})();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
