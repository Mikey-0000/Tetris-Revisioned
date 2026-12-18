// constants.js: board size, piece shapes, timing, mode names.

const COLS = 10, ROWS = 20;
const SHAPES = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]],
  T: [[1, 0], [0, 1], [1, 1], [2, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]],
};
const KINDS = Object.keys(SHAPES);
const LOCK_MS = 500, MAX_RESETS = 15, CLEAR_MS = 240;
const SPRINT_GOAL = 40, ULTRA_MS = 120000;
const QUEUE_LEN = 5;                                  // pieces drawn ahead (the "Next" setting only decides how many are shown)
const FLIP_MS = 12000, BLITZ_PHASE_MS = 30000, BLITZ_MS = 180000, INVIS_MS = 1600, CHEESE_ROWS = 10;
const TIME_LIMIT = { ultra: ULTRA_MS, daily: ULTRA_MS, weekly: ULTRA_MS, blitz: BLITZ_MS };   // modes that end on a clock
const VERSION = '2.0.0';   // also in CHANGELOG.md
const THEMES = ['neon', 'aero', 'gameboy', 'sunset', 'ocean', 'matrix', 'candy', 'paper', 'blueprint', 'notebook', 'newsprint', 'sticky', 'chalk', 'contrast', 'mine', 'festive', 'spooky'];
const MODE_NAMES = {
  marathon: 'Marathon', sprint: 'Sprint 40', ultra: 'Ultra 2:00', hard: 'Hard', zen: 'Zen',
  survival: 'Survival', puzzle: 'Puzzle', versus: '2 Players', cpu: 'vs Computer', daily: 'Daily', weekly: 'Weekly', trainer: 'Trainer',
  cheese: 'Cheese race', invisible: 'Invisible', flip: 'Flip', blitz: 'Blitz 3:00', custom: 'Custom', online: 'Online 2P', coop: 'Co-op', rogue: 'Roguelike', practice: 'Practice',
};
const HAS_LB = new Set(['marathon', 'sprint', 'ultra', 'hard', 'survival', 'daily', 'weekly', 'cheese', 'invisible', 'flip', 'blitz', 'coop', 'rogue']);
// the weekly challenge: the same pieces for everyone all week, plus one twist chosen by the week
const WEEKLY_TWISTS = [['invisible', 'Invisible stack', { fxMode: 'invisible' }], ['flip', 'Upside-down board', { fxMode: 'flip' }], ['rise', 'Rising rows', { fxMode: 'rise' }], ['fast', 'Fast fall', { fxMode: 'fast' }]];
function weeklyTwist(key) {
  const n = parseInt(String(key).slice(-2), 10) || 0;
  const t = WEEKLY_TWISTS[(n + (parseInt(String(key).slice(0, 4), 10) || 0)) % WEEKLY_TWISTS.length];
  return { name: t[1], cfg: t[2] };
}
const GHOST_MODES = ['marathon', 'sprint', 'ultra', 'hard', 'survival', 'cheese', 'invisible', 'flip', 'blitz'];   // modes you can race your best run in
const STEP_MS = 1000 / 60;   // the game always advances in steps of exactly this size (needed for replays)   // modes with a top-5 board
const HARD_START_LEVEL = 4;                                   // Hard mode: no ghost, no next piece, starts fast
const ZEN_INTERVAL = 1000;                                    // Zen mode: slow, steady gravity
const RISE_START_MS = 9000, RISE_MIN_MS = 2500, RISE_STEP_MS = 300;   // Survival: a new row every N ms, N shrinks
// Computer opponent: ms between its key presses, and the chance it picks a worse move than its best
const AI_LEVELS = { easy: { delay: 520, miss: 0.35 }, medium: { delay: 230, miss: 0.1 }, hard: { delay: 90, miss: 0 } };
