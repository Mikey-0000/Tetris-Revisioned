// state.js: the app's shared state (current mode, the two boards, puzzle position, seeds) and the leaderboard display.
// Loaded after all the feature files and before modes.js. Needs: game.js, puzzles.js, settings.js, leaderboard.js, util.js.
let mode = 'marathon';
let paused = false, ended = false, helpOpen = false;
let menuOpen = false, menuPanel = null;   // a pop-up panel (pause menu, settings...) is showing: the game is frozen
let replaying = false;                    // watching a replay: your keys are ignored
let acc = 0, simStep = 0;                 // the game runs in fixed steps; simStep counts how many have run
let pendingRecord = null;
let last = 0, lastTip = -99999, tipIdx = 0;

const appEl = $('app');
const g1 = new Game(1, $('players'));
const g2 = new Game(2, $('players'));
const isTwoBoards = (m) => m === 'versus' || m === 'cpu' || m === 'online';
let ghost = null;   // your best run, racing on the second board (share.js): { inputs, steps, s1, value, text, ... }
const active = () => (isTwoBoards(mode) || (ghost && simStep <= ghost.steps) ? [g1, g2] : [g1]);

// computer opponent
const bot = {};
let aiLevel = store.get('tetris-ai');
if (!AI_LEVELS[aiLevel]) aiLevel = 'medium';

// puzzles: `packId` is the pack on screen, `puzzleIdx` the puzzle in it. The furthest one you may play is saved per pack.
let packId = 'classic';
const packList = () => packById(packId).puzzles;
const unlockedNow = () => unlockedIn(packId);
let puzzleIdx = unlockedNow();
let lastStars = 0;
let puzzleSolved = false;
let customPuzzle = null;   // a puzzle from the maker or a share link (null = use the built-in list)
const currentPuzzle = () => customPuzzle || packList()[puzzleIdx];
let runSeeds = { s1: 0, s2: 0 };
let series = null;       // a tournament in progress (series.js)
let stageIdx = -1;       // the campaign stage on screen, or -1 (campaign.js)
let runVs = null;
let rogue = null;     // the Roguelike run: { round, start, goal, picked, seed }
let runWeek = '';   // the week key of the weekly challenge being played        // the options of a two-board game on screen (versus.js)
let runRules = null;     // the rules of a Custom game on screen   // the seeds of the game on screen (a replay needs them)

const modeButtons = Array.from(document.querySelectorAll('#modes button'));
const themeButtons = Array.from(document.querySelectorAll('#themes button'));
const aiButtons = Array.from(document.querySelectorAll('#aiLevels button'));
const overEl = $('over'), nameForm = $('nameForm'), nameInput = $('nameInput');


// ---------- leaderboard display ----------
function refreshLB() {
  const list = HAS_LB.has(mode) ? loadLB(mode) : [];
  const ol = $('lb');
  while (ol.firstChild) ol.removeChild(ol.firstChild);
  list.forEach((e) => ol.appendChild(el('li', '', e.name + ' — ' + fmtValue(mode, e.value))));
  $('bestLabel').textContent = mode === 'sprint' || mode === 'cheese' ? 'Best time' : mode === 'survival' ? 'Longest' : 'Best score';
  $('best').textContent = list.length ? fmtValue(mode, list[0].value) : '–';
  $('top5').classList.toggle('hidden', !HAS_LB.has(mode));
  $('bestRow').classList.toggle('hidden', !HAS_LB.has(mode));
}
