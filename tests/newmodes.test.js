// newmodes.test.js: Co-op and Roguelike.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
// ---- Co-op ----
{
  const t = run(); t.startMode('coop');
  ok('coop: one board', t.ctx.document.body._c.has('versus') === false);
  ok('coop: player 1 starts', t.coopTurn() === 1 && /PLAYER 1/.test(t.g1.tag.textContent));
  const x0 = t.g1.piece.x;
  t.key('ArrowLeft'); t.up('ArrowLeft'); ok('coop: player 2 cannot move player 1\'s piece', t.g1.piece.x === x0);
  t.key('a'); t.up('a'); ok('coop: player 1 can', t.g1.piece.x === x0 - 1);
  t.key(' '); t.up(' ');
  for (let i = 0; i < 60; i++) t.tick(16.7);
  ok('coop: then it is player 2\'s turn', t.g1.pieces === 1 && t.coopTurn() === 2 && /PLAYER 2/.test(t.g1.tag.textContent));
  const x1 = t.g1.piece.x; t.key('a'); t.up('a'); ok('coop: player 1 is locked out now', t.g1.piece.x === x1);
  t.key('ArrowRight'); t.up('ArrowRight'); ok('coop: player 2 moves', t.g1.piece.x === x1 + 1);
  t.key('Enter'); t.up('Enter'); for (let i = 0; i < 60; i++) t.tick(16.7);
  ok('coop: turns alternate', t.g1.pieces === 2 && t.coopTurn() === 1);
  // a key held through a turn change stops repeating for the wrong player
  t.key('a'); const xa = t.g1.piece.x; for (let i = 0; i < 20; i++) t.tick(16.7); ok('coop: holding repeats for the right player', t.g1.piece.x < xa); t.up('a');
  t.key('ArrowDown'); t.up('ArrowDown');
  ok('coop: keys not in the layout do nothing', t.coopKey('z') === null && t.coopKey('a').who === 1 && t.coopKey('/').who === 2 && t.coopKey('/').action === 'hold');
  ok('coop: the pads show whose turn it is', t.kpCaps['2'].left && t.ctx.document.body.children.filter((c) => c.id === 'keypad2')[0]._c.has('hidden') === false);
  ok('coop: pad labels are the fixed keys', t.kpCaps['1'].left.querySelector('.kplab').textContent === 'A' && t.kpCaps['2'].left.querySelector('.kplab').textContent === '←');
  // pad caps respect turns too
  const turn = t.coopTurn(), other = turn === 1 ? '2' : '1', cap = t.kpCaps[other].right; const xr = t.g1.piece.x;
  cap.L.pointerdown({ preventDefault() {}, pointerId: 1 }); cap.L.pointerup(); ok('coop: the other player\'s pad does nothing', t.g1.piece.x === xr);
  t.kpCaps[String(turn)].right.L.pointerdown({ preventDefault() {}, pointerId: 1 }); t.kpCaps[String(turn)].right.L.pointerup(); ok('coop: your own pad works', t.g1.piece.x === xr + 1);
  // game over is shared, and the score counts
  t.g1.score = 123; t.g1.over = true; t.tick(16.7); ok('coop: ends as a game over with a shared score', t.getState().ended && /Score 123/.test(t.els.overMsg.textContent));
  ok('coop: counted in the lists', t.HAS_LB.has('coop'));
}
// ---- Roguelike ----
{
  const t = run(); t.startMode('rogue', { s1: 42 });
  let r = t.getRogue();
  ok('rogue: starts at round 1', r.round === 1 && r.goal === 8 && /ROUND 1/.test(t.g1.tag.textContent));
  ok('rogue: goals grow', t.ROGUE_GOAL(1) === 8 && t.ROGUE_GOAL(2) === 10 && t.ROGUE_GOAL(5) === 16);
  // same seed, same offer
  const a = t.rogueOffer({ seed: 42, round: 1 }, []).map((b) => b.id), b = t.rogueOffer({ seed: 42, round: 1 }, []).map((b) => b.id), c = t.rogueOffer({ seed: 42, round: 2 }, []).map((b) => b.id);
  ok('rogue: the offer is repeatable and has 3 different boosts', JSON.stringify(a) === JSON.stringify(b) && new Set(a).size === 3 && JSON.stringify(a) !== JSON.stringify(c));
  ok('rogue: High stakes is not offered twice', Array.from({ length: 200 }, (_, i) => t.rogueOffer({ seed: i, round: 3 }, ['gamble'])).every((o) => o.every((x) => x.id !== 'gamble')));
  ok('rogue: every boost is real', t.ROGUE_BOOSTS.every((x) => x.id && x.name && x.desc && typeof x.apply === 'function') && new Set(t.ROGUE_BOOSTS.map((x) => x.id)).size === t.ROGUE_BOOSTS.length);
  // finishing a round opens the choice
  ok('rogue: no choice before the goal', t.rogueCheck() === false);
  t.g1.lines = 8; t.tick(16.7);
  ok('rogue: goal reached opens the boost panel', t.getRogue().round === 2 && t.getMenu().menuOpen && t.getMenu().menuPanel === 'rogue' && t.getRogueChoices().length === 3);
  ok('rogue: the panel lists 3 buttons', t.els.rogueChoices.children.length === 3);
  const tm = t.g1.time; t.tick(16.7); t.tick(16.7); ok('rogue: the game is stopped while choosing', t.g1.time === tm);
  const g0 = t.g1.gravity, first = t.getRogueChoices()[0];
  t.roguePick(0);
  ok('rogue: picking applies it and resumes', t.getRogue().picked[0] === first.id && !t.getMenu().menuOpen && t.getRogueChoices().length === 0);
  ok('rogue: picking twice does nothing', t.roguePick(0) === false);
  ok('rogue: next goal counts from here', t.getRogue().start === 8 && t.getRogue().goal === 10 && t.rogueCheck() === false);
  // boosts really do what they say
  const t2 = run(); t2.startMode('rogue', { s1: 1 });
  const by = (id) => t2.ROGUE_BOOSTS.find((x) => x.id === id);
  const g = t2.g1; const grav = g.gravity, lock = g.lockMs;
  by('slow').apply(g); ok('boost slow', Math.abs(g.gravity - grav * 0.8) < 1e-9);
  by('sticky').apply(g); ok('boost sticky', g.lockMs === lock + 250);
  by('mult').apply(g); by('spin').apply(g); ok('boost mult and spin', g.mods.mult === 1.25 && g.mods.tspin === 2);
  by('rush').apply(g); ok('boost rush (faster, more points)', g.mods.mult > 1.9 && g.gravity > grav * 0.8);
  by('gamble').apply(g); ok('boost gamble (rising rows)', g.fxMode === 'rise' && g.mods.mult > 3.9);
  g.grid[19] = Array(10).fill('I'); g.grid[18] = Array(10).fill('I'); g.grid[17] = Array(10).fill('I'); g.grid[16] = Array(10).fill('T'); g.grid[15][0] = 'O';
  by('tidy').apply(g); ok('boost tidy removes 3 rows and drops the rest', g.grid.length === 20 && g.grid[19].every((x) => x === 'T') && g.grid[18][0] === 'O');
  by('wipe').apply(g); ok('boost wipe empties the board', g.grid.length === 20 && g.grid.every((row) => row.every((x) => !x)));
  // scoring: the multiplier and T-spin boost apply to points
  const s = run(); s.startMode('rogue', { s1: 3 }); const plain = run(); plain.startMode('marathon', { s1: 3 });
  const tetris = (tt) => { const gg = Array.from({ length: 20 }, () => Array(10).fill(null)); for (let r = 16; r < 20; r++) for (let c = 0; c < 9; c++) gg[r][c] = 'X'; tt.g1.grid = gg; tt.g1.piece = { kind: 'I', cells: [[2, 0], [2, 1], [2, 2], [2, 3]], x: 7, y: 16 }; tt.g1.lastRotate = false; tt.g1.level = 1; tt.g1.score = 0; tt.g1.combo = -1; tt.g1.b2b = false; tt.g1.lockPiece(); return tt.g1.score; };
  const base = tetris(plain), boosted = (() => { s.ROGUE_BOOSTS.find((x) => x.id === 'mult').apply(s.g1); return tetris(s); })();
  ok('a boosted score is 25% more for the same clear', base === 800 && boosted === 1000);
  const tt2 = run(); tt2.startMode('rogue', { s1: 5 }); tt2.ROGUE_BOOSTS.find((x) => x.id === 'gamble').apply(tt2.g1); ok('high stakes doubles it again', tetris(tt2) === 1600);
  s.startMode('rogue', { s1: 3 });
  ok('boosts default to no effect', plain.g1.mods.mult === 1 && plain.g1.mods.tspin === 1);
  // run ends
  s.g1.score = 900; s.g1.over = true; s.tick(16.7);
  ok('rogue: run over shows the round', s.getState().ended && /Reached round 1/.test(s.els.overMsg.textContent) && /900/.test(s.els.overMsg.textContent));
  ok('rogue: runs are not recorded as replays', s.loadReplays().length === 0 && s.getX().recording === null);
  ok('rogue: counted in the lists', s.HAS_LB.has('rogue'));
  // a new run forgets the old boosts
  s.startMode('rogue', { s1: 9 }); ok('rogue: new run resets', s.getRogue().picked.length === 0 && s.getRogue().round === 1 && s.g1.mods.mult === 1 && s.g1.gravity === 1);
  s.startMode('marathon'); ok('rogue: leaving the mode clears it', s.getRogue() === null);
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
