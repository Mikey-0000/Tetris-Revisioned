// reach.js: checks puzzles by searching every way a player could really move the pieces (slide, tuck, rotate with wall
// kicks, T-spins), and finds the fewest key presses. Used by tests/packs.test.js and when designing new puzzles.
// Usage as a module:  const { load } = require('./reach'); const r = load(); r.solve(puzzle)
const fs = require('fs'), vm = require('vm'), path = require('path');
function load() {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'constants.js'), 'utf8') + '\nthis.C = { SHAPES, COLS, ROWS };', ctx);
  const { SHAPES, COLS, ROWS } = ctx.C;
  const turn = (c) => c.map(([x, y]) => [3 - y, x]);
  const key = (cells) => cells.map((c) => c.join(',')).join(';');
  const grid0 = (p) => { const g = Array.from({ length: ROWS }, () => Array(COLS).fill(0)); p.rows.forEach((row, i) => { g[ROWS - 1 - i] = Array.from(row, (ch) => (ch === 'X' ? 1 : 0)); }); return g; };
  const fits = (g, cells, px, py) => cells.every(([x, y]) => { const gx = px + x, gy = py + y; return gx >= 0 && gx < COLS && gy < ROWS && (gy < 0 || !g[gy][gx]); });
  function corners(g, kind, cells, px, py) {   // same 3-corner rule as the game
    if (kind !== 'T') return 0;
    const c = cells.find(([x, y]) => cells.filter(([a, b]) => Math.abs(a - x) + Math.abs(b - y) === 1).length === 3);
    if (!c) return 0;
    let n = 0;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const gx = px + c[0] + dx, gy = py + c[1] + dy; if (gx < 0 || gx >= COLS || gy >= ROWS || (gy >= 0 && g[gy][gx])) n++; }
    return n;
  }
  // all (grid, tspin?) results of placing one piece, with the fewest key presses for each. cost: left/right/rotate = 1, soft drop = 0, hard drop = 1
  const pmemo = new Map();
  function placements(g, kind) {
    const pk = kind + JSON.stringify(g);
    if (pmemo.has(pk)) return pmemo.get(pk);
    const res = placementsRaw(g, kind);
    if (pmemo.size > 20000) pmemo.clear();
    pmemo.set(pk, res);
    return res;
  }
  function placementsRaw(g, kind) {
    const start = { cells: SHAPES[kind], x: 3, y: 0, lr: false };
    if (!fits(g, start.cells, 3, 0)) return [];
    const best = new Map(), parent = new Map(), front = [[0, start]], back = [];   // 0-1 search: free moves go to the front, 1-press moves to the back
    const k = (s) => key(s.cells) + '|' + s.x + '|' + s.y + '|' + (s.lr ? 1 : 0);
    best.set(k(start), 0);
    const out = new Map();
    while (front.length || back.length) {
      const [cost, s] = front.length ? front.pop() : back.shift();
      if (best.get(k(s)) < cost) continue;
      const push = (n, c, act) => { const kk = k(n); if (!best.has(kk) || best.get(kk) > c) { best.set(kk, c); parent.set(kk, [k(s), act]); (c === cost ? front : back).push([c, n]); } };
      if (fits(g, s.cells, s.x - 1, s.y)) push({ ...s, x: s.x - 1, lr: false }, cost + 1, 'left');
      if (fits(g, s.cells, s.x + 1, s.y)) push({ ...s, x: s.x + 1, lr: false }, cost + 1, 'right');
      if (fits(g, s.cells, s.x, s.y + 1)) push({ ...s, y: s.y + 1, lr: false }, cost, 'down');
      const t = turn(s.cells);
      for (const dx of [0, -1, 1, -2, 2]) if (fits(g, t, s.x + dx, s.y)) { push({ cells: t, x: s.x + dx, y: s.y, lr: true }, cost + 1, 'rotate'); break; }
      // lock by hard drop from here
      let y = s.y; while (fits(g, s.cells, s.x, y + 1)) y++;
      const spin = (y === s.y ? s.lr : false) && corners(g, kind, s.cells, s.x, y) >= 3;
      const h = g.map((r) => r.slice()); s.cells.forEach(([cx, cy]) => { if (y + cy >= 0) h[y + cy][s.x + cx] = 1; });
      const keep = h.filter((r) => !r.every(Boolean)), n = ROWS - keep.length;
      const ng = [...Array.from({ length: n }, () => Array(COLS).fill(0)), ...keep];
      const kk = JSON.stringify(ng) + spin, c = cost + 1;
      if (!out.has(kk) || out.get(kk).cost > c) {
        const keys = []; let cur = k(s);
        while (parent.has(cur)) { const [pk, act] = parent.get(cur); keys.unshift(act); cur = pk; }
        out.set(kk, { grid: ng, lines: n, spin: spin && n > 0, cost: c, keys: [...keys, 'drop'] });
      }
    }
    return [...out.values()];
  }
  // Does the puzzle have a solution? Returns { ok, par } (par = fewest key presses over all solutions)
  function solve(p) {
    const memo = new Map();
    const NONE = { cost: Infinity, keys: [] };
    function go(g, idx, lines, spun) {
      const done = lines >= p.goal && (!p.tspin || spun) && (!p.perfect || g.every((r) => r.every((c) => !c)));
      if (done) return { cost: 0, keys: [] };
      if (idx >= p.pieces.length) return NONE;
      const mk = JSON.stringify(g) + '|' + idx + '|' + lines + '|' + spun;
      if (memo.has(mk)) return memo.get(mk);
      let best = NONE;
      for (const o of placements(g, p.pieces[idx])) {
        const r = go(o.grid, idx + 1, lines + o.lines, spun || o.spin);
        if (o.cost + r.cost < best.cost) best = { cost: o.cost + r.cost, keys: [o.keys, ...r.keys] };   // keys: one list per piece
      }
      memo.set(mk, best);
      return best;
    }
    const res = go(grid0(p), 0, 0, false);
    return { ok: res.cost < Infinity, par: res.cost, keys: res.keys };
  }
  // quick yes/no (stops at the first solution)
  function feasible(p) {
    const bad = new Set();
    function go(g, idx, lines, spun) {
      if (lines >= p.goal && (!p.tspin || spun) && (!p.perfect || g.every((r) => r.every((c) => !c)))) return true;
      if (idx >= p.pieces.length) return false;
      const mk = JSON.stringify(g) + '|' + idx + '|' + lines + '|' + spun;
      if (bad.has(mk)) return false;
      for (const o of placements(g, p.pieces[idx])) if (go(o.grid, idx + 1, lines + o.lines, spun || o.spin)) return true;
      bad.add(mk);
      return false;
    }
    return go(grid0(p), 0, 0, false);
  }
  // cost of the first solution found (an upper bound on par, quick even for many pieces); null if none
  function quick(p) {
    const bad = new Set();
    function go(g, idx, lines, spun) {
      if (lines >= p.goal && (!p.tspin || spun) && (!p.perfect || g.every((r) => r.every((c) => !c)))) return 0;
      if (idx >= p.pieces.length) return null;
      const mk = JSON.stringify(g) + '|' + idx + '|' + lines + '|' + spun;
      if (bad.has(mk)) return null;
      for (const o of placements(g, p.pieces[idx]).slice().sort((a, b) => a.cost - b.cost)) { const c = go(o.grid, idx + 1, lines + o.lines, spun || o.spin); if (c != null) return c + o.cost; }
      bad.add(mk);
      return null;
    }
    return go(grid0(p), 0, 0, false);
  }
  return { solve, feasible, quick, placements, grid0, SHAPES, COLS, ROWS };
}
module.exports = { load };
