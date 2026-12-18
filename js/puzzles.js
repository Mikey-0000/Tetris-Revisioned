// puzzles.js: the puzzle levels. Rows are listed bottom-first; X = a filled block, . = empty.
// You get exactly the pieces listed (in order, no hold) and must clear `goal` lines with them.
// tests/engine.test.js solves every puzzle by brute force, so each one is guaranteed to be possible.
const PUZZLES = [
  { name: 'First line', goal: 1, pieces: ['I'],
    hint: 'Drop the long piece flat into the gap.',
    rows: ['XXX....XXX'] },
  { name: 'Square deal', goal: 2, pieces: ['O'],
    hint: 'The square fits a 2-wide gap and clears two rows at once.',
    rows: ['XXXX..XXXX', 'XXXX..XXXX'] },
  { name: 'Tall order', goal: 4, pieces: ['I'],
    hint: 'Stand the long piece up in the well: four rows, one move (a Tetris).',
    rows: ['XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.'] },
  { name: 'Corner', goal: 1, pieces: ['L'],
    hint: 'The L piece has a flat side of three: put it in the gap.',
    rows: ['XXXXXXX...'] },
  { name: 'Staircase', goal: 2, pieces: ['S'],
    hint: 'Stand the S piece up (rotate once): it drops straight into the step.',
    rows: ['XXXX.XXXXX', 'XXX..XXXXX'] },
  { name: 'T-slot', goal: 2, pieces: ['T'],
    hint: 'Turn the T upside down (rotate twice): its point goes in the narrow hole.',
    rows: ['XXXX.XXXXX', 'XXX...XXXX'] },
  { name: 'Two in a row', goal: 2, pieces: ['O', 'I', 'I'],
    hint: 'Square on the right first, then lay each long piece flat.',
    rows: ['XXXX......', 'XXXX......'] },
  { name: 'Zig-zag', goal: 2, pieces: ['Z'],
    hint: 'Mirror of the staircase: stand the Z piece up and drop it in.',
    rows: ['XXXXX.XXXX', 'XXXXX..XXX'] },
  { name: 'Mirror', goal: 1, pieces: ['J'],
    hint: 'The J piece is the mirror of the L. Find where it fits.',
    rows: ['...XXXXXXX'] },
  { name: 'Two gaps', goal: 2, pieces: ['O', 'O'],
    hint: 'Two holes, two squares. Each square clears two rows.',
    rows: ['XX..XXX..X', 'XX..XXX..X'] },
  { name: 'Wide load', goal: 2, pieces: ['O', 'O', 'O'],
    hint: 'Three squares side by side fill a wide gap.',
    rows: ['XX......XX', 'XX......XX'] },
  { name: 'Lift off', goal: 3, pieces: ['L'],
    hint: 'Stand the L up with its foot at the top. The long side goes down the well.',
    rows: ['X.XXXXXXXX', 'X.XXXXXXXX', '..XXXXXXXX'] },
  { name: 'Mirror lift', goal: 3, pieces: ['J'],
    hint: 'Same idea on the other side, with the J.',
    rows: ['XXXXXXXX.X', 'XXXXXXXX.X', 'XXXXXXXX..'] },
  { name: 'Two towers', goal: 4, pieces: ['I', 'I'],
    hint: 'Two narrow wells. One long piece in each.',
    rows: ['XXXX.XXX.X', 'XXXX.XXX.X', 'XXXX.XXX.X', 'XXXX.XXX.X'] },
  { name: 'Zig and zag', goal: 2, pieces: ['S', 'Z'],
    hint: 'Stand both pieces up: the S goes on the left, the Z on the right.',
    rows: ['XXXX.X.XXX', 'XXX..X..XX'] },
  { name: 'Double Tetris', goal: 8, pieces: ['I', 'I'],
    hint: 'Eight rows, one well, two long pieces. Two Tetrises in a row.',
    rows: ['XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXXX.'] },
];

// ---------- custom puzzles (made in the Puzzle maker, shared as a link) ----------
const PUZZLE_MAX_ROWS = 8, PUZZLE_MAX_PIECES = 8;
// "XXX....XXX,XXX....XXX|OI|2"  =  rows (bottom first) | pieces in order | lines to clear
const encodePuzzle = (p) => p.rows.join(',') + '|' + p.pieces.join('') + '|' + p.goal;

// Checks a puzzle (from the maker or a link). Returns an error message, or null if it is fine.
function validatePuzzle(p) {
  if (!p || !Array.isArray(p.rows) || !Array.isArray(p.pieces)) return 'Not a puzzle.';
  if (p.rows.length < 1) return 'Draw at least one row of blocks.';
  if (p.rows.length > PUZZLE_MAX_ROWS) return 'At most ' + PUZZLE_MAX_ROWS + ' rows.';
  if (!p.rows.every((r) => typeof r === 'string' && /^[X.]{10}$/.test(r))) return 'Each row must be 10 squares.';
  if (p.rows.some((r) => !r.includes('.'))) return 'A full row would clear by itself. Leave a gap in every row.';
  if (!p.rows.some((r) => r.includes('X'))) return 'Draw some blocks.';
  if (p.pieces.length < 1) return 'Add at least one piece.';
  if (p.pieces.length > PUZZLE_MAX_PIECES) return 'At most ' + PUZZLE_MAX_PIECES + ' pieces.';
  if (!p.pieces.every((k) => 'IOTSZJL'.includes(k) && k.length === 1)) return 'Unknown piece.';
  if (!Number.isInteger(p.goal) || p.goal < 1 || p.goal > 20) return 'The goal must be 1 to 20 lines.';
  return null;
}
// Text -> puzzle, or null if it is not a valid puzzle. Safe to call with anything (it comes from links).
function parsePuzzle(str) {
  if (typeof str !== 'string' || str.length > 400) return null;
  const parts = str.split('|');
  if (parts.length !== 3 || !/^\d{1,2}$/.test(parts[2])) return null;
  const p = { name: 'Custom puzzle', hint: 'A puzzle someone made.', rows: parts[0].split(','), pieces: parts[1].split(''), goal: parseInt(parts[2], 10) };
  return validatePuzzle(p) ? null : p;
}

// ---------- puzzle packs ----------
// A puzzle can also ask for more than lines:  tspin: true = the last clear must include a T-spin,  perfect: true = the board must end empty.
// `par` = the fewest key presses that solve it (found by tools/reach.js, checked by tests/packs.test.js). It decides the stars.
const TSPIN_PUZZLES = [
  { name: 'First spin', goal: 2, pieces: ['T'], tspin: true, par: 3,
    hint: 'Slide the T under the overhang, then rotate it into the slot.',
    rows: ['XXXXXXXX.X','XXXXXXX...','.........X'] },
  { name: 'Left side', goal: 2, pieces: ['T'], tspin: true, par: 4,
    hint: 'Same trick on the other side.',
    rows: ['X.XXXXXXXX','...XXXXXXX','X.........'] },
  { name: 'Single spin', goal: 1, pieces: ['T'], tspin: true, par: 3,
    hint: 'A smaller slot: one line, but it must be a T-spin.',
    rows: ['XXXXXX.XXX','XXXXX...XX','XXXXXX..XX'] },
  { name: 'Tight fit', goal: 1, pieces: ['T'], tspin: true, par: 4,
    hint: 'The overhang is lower. Find the angle.',
    rows: ['XX.XXXXXXX','X...XXXXXX','XX..XXXXXX'] },
  { name: 'Long way round', goal: 2, pieces: ['T'], tspin: true, par: 6,
    hint: 'Two rows from a deep, narrow slot.',
    rows: ['X.XXXXXXXX','...XXXXXXX','..XXXXXXXX'] },
  { name: 'Twin slots', goal: 2, pieces: ['T','T'], tspin: true, par: 7,
    hint: 'Two slots, two T pieces.',
    rows: ['X.XXXXXX.X','...XXXX...','X........X'] },
];
const PERFECT_PUZZLES = [
  { name: 'Fill it', goal: 1, pieces: ['I'], perfect: true, par: 4,
    hint: 'Fill the whole gap. The board must end empty.',
    rows: ['XXXXXX....'] },
  { name: 'Pair of squares', goal: 2, pieces: ['O','O'], perfect: true, par: 4,
    hint: 'Two squares, side by side.',
    rows: ['XX....XXXX','XX....XXXX'] },
  { name: 'L and O', goal: 2, pieces: ['L','O'], perfect: true, par: 4,
    hint: 'Fit the L first, then the square.',
    rows: ['X.XX..XXXX','X.....XXXX'] },
  { name: 'Two Ls', goal: 2, pieces: ['L','L'], perfect: true, par: 6,
    hint: 'Lay the Ls flat, facing each other.',
    rows: ['XXXX....XX','XXXX....XX'] },
  { name: 'Snake and T', goal: 2, pieces: ['S','T'], perfect: true, par: 6,
    hint: 'Fit the S first and the T on top.',
    rows: ['XX..XX.XXX','XXX.....XX'] },
  { name: 'Square and two Js', goal: 2, pieces: ['O','J','J'], perfect: true, par: 8,
    hint: 'Three pieces to fill an eight-wide gap.',
    rows: ['XX......XX','XX......XX'] },
  { name: 'Zig zag', goal: 2, pieces: ['L','Z','Z'], perfect: true, par: 9,
    hint: 'Two Zs and an L fill a ragged hole.',
    rows: ['XXX.....XX','XX....X...'] },
  { name: 'Long haul', goal: 2, pieces: ['J','O','O'], perfect: true, par: 11,
    hint: 'A wide, shallow gap. Plan from the left.',
    rows: ['XX.....XXX','.......XXX'] },
];
const SPEED_PUZZLES = [
  { name: 'Quick Tetris', goal: 4, pieces: ['I'], par: 4,
    hint: 'Stand the I in the well. Fast!',
    rows: ['XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.'] },
  { name: 'Two squares', goal: 4, pieces: ['O','O'], par: 5,
    hint: 'Two squares, four rows.',
    rows: ['XX..XXXXXX','XX..XXXXXX','XXXXXX..XX','XXXXXX..XX'] },
  { name: 'Three steps', goal: 6, pieces: ['O','O','O'], par: 6,
    hint: 'Three squares on three steps.',
    rows: ['XX..XXXXXX','XX..XXXXXX','XXXX..XXXX','XXXX..XXXX','XXXXXX..XX','XXXXXX..XX'] },
  { name: 'Eight deep', goal: 8, pieces: ['I','I'], par: 8,
    hint: 'Two long pieces down one deep well.',
    rows: ['XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.','XXXXXXXXX.'] },
  { name: 'Three wells', goal: 4, pieces: ['I','I','I'], par: 9,
    hint: 'Three wells, three long pieces.',
    rows: ['X.XXX.XX.X','X.XXX.XX.X','X.XXX.XX.X','X.XXX.XX.X'] },
  { name: 'Spare piece', goal: 4, pieces: ['I','I','I','I'], par: 9,
    hint: 'One piece too many. Don\'t waste time.',
    rows: ['X.XXX.XX.X','X.XXX.XX.X','X.XXX.XX.X','X.XXX.XX.X'] },
];
const PACKS = [
  { id: 'classic', name: 'Classic', rating: 'moves', puzzles: PUZZLES },
  { id: 'tspin', name: 'T-spin school', rating: 'moves', puzzles: TSPIN_PUZZLES },
  { id: 'perfect', name: 'Perfect clears', rating: 'moves', puzzles: PERFECT_PUZZLES },
  { id: 'speed', name: 'Speed', rating: 'time', puzzles: SPEED_PUZZLES },
];
const PARS = {'First line':1,'Square deal':1,'Tall order':4,'Corner':5,'Staircase':2,'T-slot':3,'Two in a row':8,'Zig-zag':2,'Mirror':4,'Two gaps':5,'Wide load':6,'Lift off':5,'Mirror lift':3,'Two towers':5,'Zig and zag':4,'Double Tetris':8};   // classic puzzles: fewest key presses (the other packs carry their own par)
PACKS.forEach((p) => p.puzzles.forEach((pz) => { if (PARS[pz.name] != null) pz.par = PARS[pz.name]; }));

const packById = (id) => PACKS.find((p) => p.id === id) || PACKS[0];
// did this finished game solve the puzzle?
function puzzleWon(game, p) {
  return game.lines >= p.goal && (!p.tspin || game.tspins > 0) && (!p.perfect || game.grid.every((r) => r.every((c) => !c)));
}
// why not (when the pieces ran out)
function puzzleWhyNot(game, p) {
  if (game.lines < p.goal) return 'You cleared ' + game.lines + ' of ' + p.goal + ' lines.';
  if (p.tspin && !game.tspins) return 'It has to be a T-spin: rotate the T into the slot as the last move.';
  if (p.perfect) return 'The board has to end completely empty.';
  return '';
}
// stars (1 to 3). moves-rated packs count key presses against par; time-rated packs count seconds.
function puzzleStars(pack, p, game) {
  const par = typeof p.par === 'number' ? p.par : game.moves;
  if (pack.rating === 'time') {
    const limit = 2500 + 450 * par;
    return game.time <= limit ? 3 : game.time <= limit * 1.7 ? 2 : 1;
  }
  return game.moves <= par ? 3 : game.moves <= par + Math.ceil(par * 0.5) + 1 ? 2 : 1;
}
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

// progress per pack: { id: { u: furthest unlocked index, s: { index: stars } } }. Classic's `u` also lives in 'tetris-puzzle' (older saves).
const PACKS_KEY = 'tetris-packs';
function loadPackProgress() {
  let raw = {};
  try { raw = JSON.parse(store.get(PACKS_KEY) || '{}'); } catch (e) { raw = {}; }
  if (!raw || typeof raw !== 'object') raw = {};
  const out = {};
  PACKS.forEach((pack) => {
    const r = raw[pack.id] && typeof raw[pack.id] === 'object' ? raw[pack.id] : {};
    const last = pack.puzzles.length - 1;
    let u = Number.isInteger(r.u) ? r.u : 0;
    if (pack.id === 'classic') u = Math.max(u, parseInt(store.get('tetris-puzzle') || '0', 10) || 0);
    const s = {};
    if (r.s && typeof r.s === 'object') Object.keys(r.s).forEach((k) => { const i = Number(k); if (Number.isInteger(i) && i >= 0 && i <= last && [1, 2, 3].includes(r.s[k])) s[i] = r.s[k]; });
    out[pack.id] = { u: Math.max(0, Math.min(Math.max(0, last), u)), s };
  });
  return out;
}
let packProgress = loadPackProgress();
function savePackProgress() {
  store.set(PACKS_KEY, JSON.stringify(packProgress));
  store.set('tetris-puzzle', String(packProgress.classic.u));
}
const unlockedIn = (id) => packProgress[id].u;
const totalStars = () => PACKS.reduce((n, p) => n + Object.values(packProgress[p.id].s).reduce((a, b) => a + b, 0), 0);
// record a solve: stars (keeps the best) and unlock the next puzzle
function recordPuzzleSolved(id, idx, stars) {
  const pr = packProgress[id], len = packById(id).puzzles.length;
  pr.s[idx] = Math.max(pr.s[idx] || 0, stars);
  if (idx + 1 > pr.u && idx + 1 < len) pr.u = idx + 1;
  savePackProgress();
}
