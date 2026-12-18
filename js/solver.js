// solver.js: finds out whether a puzzle can be solved, by trying every way to place each piece.
// Used by the Puzzle maker ("Check it") and by the tests (which prove every built-in puzzle is possible).
// Needs: constants.js (SHAPES, COLS, ROWS)

// Puzzle -> starting grid (bottom-first rows of X and .)
function puzzleGrid(p) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  p.rows.forEach((row, i) => { grid[ROWS - 1 - i] = Array.from(row, (ch) => (ch === 'X' ? 'G' : null)); });
  return grid;
}

// Returns { plan: [{ rot, x }, ...] | null, nodes, gaveUp }. Each placement: turn the piece `rot` times, then
// drop it with its left edge at column `x`. `plan` is null if there is no solution (or gaveUp: searched too long).
function solvePuzzle(p, nodeLimit = 300000) {
  const turn = (c) => c.map(([x, y]) => [3 - y, x]);
  const fitsAt = (g, cells, x, y) => cells.every(([cx, cy]) => {
    const gx = x + cx, gy = y + cy;
    return gx >= 0 && gx < COLS && gy < ROWS && (gy < 0 || !g[gy][gx]);
  });
  let nodes = 0, gaveUp = false;
  function go(g, idx, lines, plan) {
    if (lines >= p.goal) return plan;
    if (idx >= p.pieces.length) return null;
    let cells = SHAPES[p.pieces[idx]];
    for (let rot = 0; rot < 4; rot++, cells = turn(cells)) {
      for (let x = -3; x < COLS; x++) {
        if (!fitsAt(g, cells, x, 0)) continue;   // the piece has to be able to start there
        if (++nodes > nodeLimit) { gaveUp = true; return null; }
        let y = 0;
        while (fitsAt(g, cells, x, y + 1)) y++;
        const h = g.map((r) => r.slice());
        cells.forEach(([cx, cy]) => { h[y + cy][x + cx] = 'P'; });
        const kept = h.filter((r) => !r.every(Boolean));
        const n = ROWS - kept.length;
        const next = [...Array.from({ length: n }, () => Array(COLS).fill(null)), ...kept];
        const r = go(next, idx + 1, lines + n, [...plan, { rot, x }]);
        if (r) return r;
        if (gaveUp) return null;
      }
    }
    return null;
  }
  const plan = go(puzzleGrid(p), 0, 0, []);
  return { plan, nodes, gaveUp };
}
