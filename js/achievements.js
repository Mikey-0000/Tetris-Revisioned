// achievements.js: the list of achievements, how each one is earned, and the pop-up when you get one.
// Needs: stats.js (loadStats/saveStats), puzzles.js
// `when` is 'live' (checked while you play) or 'end' (checked when a game ends). `test(c)` gets
// c = { g: your board, mode, info: (end only) what happened, stats: lifetime numbers }.
const ACHIEVEMENTS = [
  { id: 'tspin', name: 'Twist of fate', desc: 'Do your first T-spin.', when: 'live', test: (c) => c.g.tspins >= 1 },
  { id: 'tetris', name: 'Four at once', desc: 'Clear 4 lines with one piece.', when: 'live', test: (c) => c.g.tetrises >= 1 },
  { id: 'b2b', name: 'Back to back', desc: 'Do two hard clears in a row (Tetris or T-spin).', when: 'live', test: (c) => c.g.b2bs >= 1 },
  { id: 'combo3', name: 'Warming up', desc: 'Get a ×3 combo.', when: 'live', test: (c) => c.g.maxCombo >= 3 },
  { id: 'combo6', name: 'On a roll', desc: 'Get a ×6 combo.', when: 'live', test: (c) => c.g.maxCombo >= 6 },
  { id: 'combo10', name: 'Unstoppable', desc: 'Get a ×10 combo.', when: 'live', test: (c) => c.g.maxCombo >= 10 },
  { id: 'perfect', name: 'Spotless', desc: 'Clear the whole board (Perfect Clear).', when: 'live', test: (c) => c.g.perfects >= 1 },
  { id: 'score10k', name: 'Ten thousand', desc: 'Score 10,000 points in one game.', when: 'live', test: (c) => !c.g.zen && c.g.score >= 10000 },
  { id: 'lines100', name: 'Hundred club', desc: 'Clear 100 lines in total.', when: 'end', test: (c) => c.stats.lines >= 100 },
  { id: 'lines1000', name: 'Thousand club', desc: 'Clear 1,000 lines in total.', when: 'end', test: (c) => c.stats.lines >= 1000 },
  { id: 'puzzle1', name: 'Puzzled out', desc: 'Solve a puzzle.', when: 'end', test: (c) => c.info.mode === 'puzzle' && c.info.won && !c.info.custom },
  { id: 'puzzleAll', name: 'Puzzle master', desc: 'Solve every puzzle.', when: 'end', test: (c) => c.stats.solved.filter(Number.isInteger).length >= PUZZLES.length },
  { id: 'tspinSchool', name: 'T-spin graduate', desc: 'Solve every T-spin school puzzle.', when: 'end', test: (c) => TSPIN_PUZZLES.length > 0 && TSPIN_PUZZLES.every((_, i) => c.stats.solved.includes('tspin:' + i)) },
  { id: 'perfectPack', name: 'Perfectionist', desc: 'Solve every Perfect clears puzzle.', when: 'end', test: (c) => PERFECT_PUZZLES.length > 0 && PERFECT_PUZZLES.every((_, i) => c.stats.solved.includes('perfect:' + i)) },
  { id: 'stars20', name: 'Star collector', desc: 'Earn 20 puzzle stars.', when: 'end', test: () => totalStars() >= 20 },
  { id: 'cheese', name: 'Cheese digger', desc: 'Clear a Cheese race.', when: 'end', test: (c) => c.info.mode === 'cheese' && c.info.won },
  { id: 'blitz', name: 'Blitz survivor', desc: 'Last all 3 minutes of Blitz.', when: 'end', test: (c) => c.info.mode === 'blitz' && c.info.won },
  { id: 'sprint2', name: 'Quick fingers', desc: 'Finish Sprint 40 in under 2 minutes.', when: 'end', test: (c) => c.info.mode === 'sprint' && c.info.won && c.info.ms < 120000 },
  { id: 'sprint1', name: 'Lightning', desc: 'Finish Sprint 40 in under 1 minute.', when: 'end', test: (c) => c.info.mode === 'sprint' && c.info.won && c.info.ms < 60000 },
  { id: 'survive2', name: 'Hanging on', desc: 'Last 2 minutes in Survival.', when: 'end', test: (c) => c.info.mode === 'survival' && c.info.ms >= 120000 },
  { id: 'survive5', name: 'Cockroach', desc: 'Last 5 minutes in Survival.', when: 'end', test: (c) => c.info.mode === 'survival' && c.info.ms >= 300000 },
  { id: 'cpuEasy', name: 'Beat the rookie', desc: 'Win against the computer on Easy.', when: 'end', test: (c) => c.info.mode === 'cpu' && c.info.won && c.info.ai === 'easy' },
  { id: 'cpuMedium', name: 'Beat the regular', desc: 'Win against the computer on Medium.', when: 'end', test: (c) => c.info.mode === 'cpu' && c.info.won && c.info.ai === 'medium' },
  { id: 'cpuHard', name: 'Beat the machine', desc: 'Win against the computer on Hard.', when: 'end', test: (c) => c.info.mode === 'cpu' && c.info.won && c.info.ai === 'hard' },
  { id: 'zen5', name: 'Inner peace', desc: 'Spend 5 minutes in Zen.', when: 'end', test: (c) => c.info.mode === 'zen' && c.info.ms >= 300000 },
  { id: 'trainer10', name: 'In sync', desc: 'Match the computer 10 times in a row in Trainer.', when: 'live', test: (c) => !!c.g.trainer && c.g.trainer.best >= 10 },
  { id: 'gauntlet', name: 'Gauntlet champion', desc: 'Win the Gauntlet: beat Easy, Medium and Hard in a row.', when: 'end', test: () => gauntletWon },
  { id: 'campaign', name: 'Campaign complete', desc: 'Clear all 12 campaign stages.', when: 'end', test: () => typeof stagesCleared === 'function' && stagesCleared() >= STAGES.length },
  { id: 'streak3', name: 'Warming up', desc: 'Play three days in a row.', when: 'end', test: (c) => streakInfo(c.stats.days || []).current >= 3 },
  { id: 'streak7', name: 'Week streak', desc: 'Play seven days in a row.', when: 'end', test: (c) => streakInfo(c.stats.days || []).current >= 7 },
  { id: 'streak30', name: 'Monthly habit', desc: 'Play thirty days in a row.', when: 'end', test: (c) => streakInfo(c.stats.days || []).current >= 30 },
  { id: 'daily', name: 'Daily habit', desc: 'Finish a Daily Challenge.', when: 'end', test: (c) => c.info.mode === 'daily' && c.info.won },
];

let gauntletWon = false;
function noteGauntlet() { gauntletWon = true; }
const toastQueue = [];
let toastBusy = false;
function showToast(a) {
  toastQueue.push(a);
  if (toastBusy) return;
  const next = () => {
    const item = toastQueue.shift();
    const t = $('achToast');
    if (!item || !t) { toastBusy = false; return; }
    toastBusy = true;
    $('achToastName').textContent = item.name;
    $('achToastDesc').textContent = item.desc;
    t.classList.add('show');
    if (!item.quiet) sfx('win');
    setTimeout(() => { t.classList.remove('show'); setTimeout(next, 300); }, 3200);
  };
  next();
}
// Look for newly earned achievements. `s` = lifetime stats (loaded if not given).
function checkAchievements(when, info, s) {
  if (replaying) return;
  const stats = s || loadStats();
  const c = { g: g1, mode, info, stats };
  let changed = false;
  ACHIEVEMENTS.forEach((a) => {
    if (a.when !== when || stats.ach[a.id]) return;
    let ok = false;
    try { ok = !!a.test(c); } catch (e) { ok = false; }
    if (ok) { stats.ach[a.id] = Date.now(); changed = true; showToast(a); }
  });
  if (changed) saveStats(stats);
}
let liveCheckCountdown = 0;
function checkLiveAchievements() {   // cheap: only does real work every half second
  if (replaying || ended || paused || mode === 'puzzle' || (liveCheckCountdown = (liveCheckCountdown + 1) % 30) !== 0) return;
  checkAchievements('live', null, null);
}
