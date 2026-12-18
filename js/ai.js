// ai.js: the computer opponent. It looks at every way the current piece could land (4 rotations x every column),
// scores each resulting board, picks the best, then "types" the moves one key at a time like a person would.
// Needs: constants.js (COLS, ROWS, AI_LEVELS). Works on a Game (js/game.js) through game.act() only, so it plays by the same rules as you.

const turnCells = (cells) => cells.map(([x, y]) => [3 - y, x]);   // same rotation the Game uses

// Score a finished board: fewer holes, flatter and lower is better, cleared rows are great.
function aiBoardStats(grid) {
  let lines = 0;
  const rows = grid.filter((r) => { const full = r.every(Boolean); if (full) lines++; return !full; });
  const heights = Array(COLS).fill(0);
  let holes = 0;
  for (let c = 0; c < COLS; c++) {
    let seen = false;
    for (let r = 0; r < rows.length; r++) {
      const filled = !!rows[r][c];
      if (filled && !seen) { seen = true; heights[c] = rows.length - r; }
      else if (!filled && seen) holes++;
    }
  }
  const total = heights.reduce((a, b) => a + b, 0);
  let bump = 0;
  for (let c = 0; c < COLS - 1; c++) bump += Math.abs(heights[c] - heights[c + 1]);
  return { lines, holes, total, bump, max: Math.max(...heights) };
}
function aiBoardScore(grid) {
  const s = aiBoardStats(grid);
  return -0.51 * s.total + 0.76 * s.lines - 0.36 * s.holes - 0.18 * s.bump - 0.1 * s.max;
}
// Why is `mine` worse than `best`? (both are boards after placing the piece) -> a short sentence for the trainer
function aiExplain(mine, best) {
  const a = aiBoardStats(mine), b = aiBoardStats(best);
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  if (b.lines > a.lines) return 'The green spot clears ' + plural(b.lines, 'line') + '.';
  if (a.holes > b.holes) return 'Yours leaves ' + plural(a.holes - b.holes, 'more hole') + ' under blocks.';
  if (a.bump - b.bump >= 2) return 'Yours makes the surface bumpier.';
  if (a.max - b.max >= 2) return 'Yours stacks higher than needed.';
  if (a.total > b.total) return 'Yours leaves the stack a bit higher overall.';
  return 'The green spot is slightly flatter.';
}

// Every reachable landing spot for the falling piece, best first: [{ rot, x, score }]
function aiOptions(game) {
  const p = game.piece, out = [];
  let cells = p.cells;
  for (let rot = 0; rot < 4; rot++, cells = turnCells(cells)) {
    for (let x = -3; x < COLS; x++) {
      if (!game.fits(cells, x, p.y)) continue;
      let y = p.y;
      while (game.fits(cells, x, y + 1)) y++;
      const g = game.grid.map((r) => r.slice());
      let ok = true;
      cells.forEach(([cx, cy]) => { if (y + cy >= 0) g[y + cy][x + cx] = 'P'; else ok = false; });
      if (!ok) continue;
      out.push({ rot, x, y, cells, score: aiBoardScore(g) });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

// How good is putting `cells` at (x, y) on this game's board? (Same scoring the computer uses. Higher is better.)
function aiPlacementScore(game, cells, x, y) {
  const g = game.grid.map((r) => r.slice());
  cells.forEach(([cx, cy]) => { if (y + cy >= 0) g[y + cy][x + cx] = 'P'; });
  return aiBoardScore(g);
}

// Choose a move. `miss` is the chance of picking one of the next-best moves instead (makes Easy beatable).
function aiPlan(game, miss, rand = Math.random) {
  const opts = aiOptions(game);
  if (!opts.length) return null;
  if (miss > 0 && rand() < miss) return opts[Math.min(opts.length - 1, 1 + Math.floor(rand() * 3))];
  return opts[0];
}

// Call every frame with the time passed. `bot` is a plain object that remembers the plan between calls.
function aiStep(game, bot, dt, level) {
  if (game.over || game.clearing || !game.piece) { bot.piece = null; return; }
  const cfg = AI_LEVELS[level] || AI_LEVELS.medium;
  if (bot.piece !== game.piece) {   // a new piece: decide where it goes
    bot.piece = game.piece;
    bot.plan = aiPlan(game, cfg.miss, game.rng);   // the game's own seeded random, so replays play out the same
    bot.rotDone = 0; bot.fails = 0; bot.timer = cfg.delay;
  }
  bot.timer -= dt;
  if (bot.timer > 0) return;
  bot.timer = cfg.delay;
  const p = game.piece, plan = bot.plan;
  if (!plan) { game.act('drop'); return; }
  if (bot.rotDone < plan.rot) { bot.rotDone++; game.act('rotate'); return; }
  if (p.x < plan.x) { if (!game.act('right')) bot.fails++; }
  else if (p.x > plan.x) { if (!game.act('left')) bot.fails++; }
  else { game.act('drop'); return; }
  if (bot.fails > 3) game.act('drop');   // stuck: just drop it
}
