// vs.test.js: options for the two-board modes.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const STEP = 1000 / 60;
const settle = (t, n) => { for (let i = 0; i < n; i++) t.tick(STEP); };
ok('clean: defaults', JSON.stringify(run().cleanVs(null)) === '{"messy":0,"combo":true,"attack":100,"help":"none"}');
const c = run().cleanVs;
ok('clean: clamps and snaps', c({ messy: 999 }).messy === 100 && c({ messy: -5 }).messy === 0 && c({ messy: 44 }).messy === 40 && c({ messy: 'x' }).messy === 0);
ok('clean: only allowed values', c({ attack: 120 }).attack === 100 && c({ attack: 150 }).attack === 150 && c({ help: 'p3' }).help === 'none' && c({ help: 'p2' }).help === 'p2' && c({ combo: 'no' }).combo === true && c({ combo: false }).combo === false);
ok('clean: junk', JSON.stringify(c('x')) === JSON.stringify(c(null)) && JSON.stringify(c([1])) === JSON.stringify(c(null)));
{
  const t = run(); t.setVs('messy', 50); t.setVs('attack', 150); t.setVs('help', 'p2');
  ok('saved', JSON.parse(t.st['tetris-vs']).attack === 150 && run({ preset: { 'tetris-vs': t.st['tetris-vs'] } }).getVs().help === 'p2');
  t.startMode('versus', { s1: 1, s2: 2 });
  ok('applied to both boards', t.g1.vs.messy === 50 && t.g2.vs.attack === 150 && t.g1.incoming === 1 && t.g2.incoming === 0.5);
  t.startMode('marathon'); ok('not in solo modes', t.getRunVs() === null && t.g1.incoming === 1);
}
// garbage shape: messy 0 = one shared hole, messy 100 = different holes
const holes = (messy) => { const t = run(); t.setVs('messy', messy); t.startMode('versus', { s1: 5, s2: 6 }); t.g1.addGarbage(8); return new Set(t.g1.grid.slice(-8).map((r) => r.findIndex((x) => x === null))).size; };
ok('garbage: tidy = 1 hole column', holes(0) === 1);
ok('garbage: messy = several hole columns', holes(100) >= 4);
// attacks
{   // use the engine's own lockPiece path through a simple 1-row clear to measure attack: 2 lines = 1 garbage
  const mk = (opts) => { const t = run(); Object.entries(opts).forEach(([k, v]) => t.setVs(k, v)); t.startMode('versus', { s1: 5, s2: 6 }); return t; };
  const clear2 = (t) => { const g = t.g1; g.combo = -1; g.b2b = false; for (let r = 18; r < 20; r++) for (let c = 0; c < 10; c++) g.grid[r][c] = (c === 0 || c === 1) ? null : 'I'; g.piece = null; g.kind = 'O'; g.spawnFrom ? g.spawnFrom('O') : g.spawn(); };
  const send = (t) => { clear2(t); t.perform(t.g1, 'left'); t.perform(t.g1, 'left'); t.perform(t.g1, 'left'); t.perform(t.g1, 'left'); t.perform(t.g1, 'drop'); settle(t, 1); return t.g2.pending; };
  const a = mk({}), b = mk({ attack: 150 }), c2 = mk({ attack: 50 }), d = mk({ help: 'p2' });
  const pa = send(a), pb = send(b), pc = send(c2), pd = send(d);
  ok('attack: a double sends 1 line normally', pa === 1);
  ok('attack: 150% never sends less, 50% never less than 1', pb >= pa && pc >= 1);
  ok('attack: handicap never removes an attack completely', pd >= 1);
}
{   // combos attack on/off
  const mk = (combo) => { const t = run(); t.setVs('combo', combo); t.startMode('versus', { s1: 5, s2: 6 }); const g = t.g1; g.combo = 4; g.b2b = false;
    for (let c = 0; c < 10; c++) g.grid[19][c] = c < 2 ? null : 'I'; g.kind = 'O'; g.piece = null; g.spawnFrom ? g.spawnFrom('O') : g.spawn();
    for (let i = 0; i < 4; i++) t.perform(g, 'left'); t.perform(g, 'drop'); settle(t, 1); return t.g2.pending; };
  ok('combo: on = a single in a combo attacks, off = it does not', mk(true) >= 1 && mk(false) === 0);
}
// replays carry the options
{
  const t = run(); t.setVs('messy', 70); t.setVs('attack', 150); t.startMode('versus', { s1: 11, s2: 12 });
  for (let i = 0; i < 300 && !t.getX().ended; i++) { t.perform(t.g1, ['left', 'rotate', 'right'][i % 3]); t.perform(t.g1, 'drop'); settle(t, 2); if (i % 2) { t.perform(t.g2, 'drop'); } }
  settle(t, 300);
  const rp = t.loadReplays()[0];
  ok('replay stores the options', rp && rp.rules && rp.rules.messy === 70 && rp.rules.attack === 150);
  const w = run(); w.setVs('messy', 0); w.setVs('attack', 100);   // watcher has different own options
  w.startReplay(w.parseReplayText(t.replayToText(rp))); settle(w, 60 * 120);
  ok('replay (and its link) plays with the recorded options, not yours', w.g1.vs.messy === 70 && w.g2.vs.attack === 150);
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
