// weekly.test.js: the weekly challenge (client and Worker).
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
(async () => {
  const t = run(), D = (y, m, d) => new Date(y, m - 1, d);
  // ISO weeks (known values)
  ok('weekKey: 2026-12-18 is W51', t.weekKey(D(2026, 12, 18)) === '2026-W51');
  ok('weekKey: monday and sunday share a week', t.weekKey(D(2026, 12, 14)) === '2026-W51' && t.weekKey(D(2026, 12, 20)) === '2026-W51' && t.weekKey(D(2026, 12, 21)) === '2026-W52');
  ok('weekKey: year boundaries (ISO)', t.weekKey(D(2021, 1, 1)) === '2020-W53' && t.weekKey(D(2024, 12, 30)) === '2025-W01' && t.weekKey(D(2026, 1, 1)) === '2026-W01' && t.weekKey(D(2027, 1, 3)) === '2026-W53');
  ok('weekKey: no argument gives this week', /^\d{4}-W\d{2}$/.test(t.weekKey()));
  // twists
  const names = new Set(); for (let w = 1; w <= 52; w++) names.add(t.weeklyTwist('2026-W' + String(w).padStart(2, '0')).name);
  ok('twist: all four appear over a year', names.size === 4);
  ok('twist: deterministic', t.weeklyTwist('2026-W10').name === t.weeklyTwist('2026-W10').name && t.weeklyTwist('junk').cfg.fxMode);
  // starting
  t.startMode('weekly');
  const wk = t.weekKey();
  ok('start: seed comes from the week', t.getX().runSeeds.s1 === t.seedFromText('week-' + wk) && t.getRunWeek() === wk);
  ok('start: twist applied', t.g1.fxMode === t.weeklyTwist(wk).cfg.fxMode);
  ok('start: has a clock', t.TIME_LIMIT.weekly > 0 && t.HAS_LB.has('weekly'));
  ok('start: tag shows week and twist', t.g1.tag.textContent.includes(wk) && t.g1.tag.textContent.includes(t.weeklyTwist(wk).name.toUpperCase()));
  // an old week's replay keeps its own twist
  const old = '2026-W05', oseed = t.seedFromText('week-' + old);
  ok('weekFromSeed finds a recent week', t.weekFromSeed(oseed, D(2026, 12, 18)) === old);
  ok('weekFromSeed: unknown seed gives empty', t.weekFromSeed(12345, D(2026, 12, 18)) === '');
  t.startMode('weekly', { s1: oseed }); ok('old week replays with its own twist', t.getRunWeek() === old && t.g1.fxMode === t.weeklyTwist(old).cfg.fxMode);
  // leaderboard is per week
  ok('local board is per week', t.lbKey('weekly') === 'tetris-lb-weekly-' + wk && t.lbKey('daily') !== t.lbKey('weekly'));
  // Worker
  const mod = await import('../worker/index.js');
  const now = Date.UTC(2026, 11, 18, 12);
  ok('worker weekOf', mod.weekOf(now) === '2026-W51' && mod.weekOf(Date.UTC(2021, 0, 1)) === '2020-W53');
  ok('worker validWeek: this week and neighbours only', mod.validWeek('2026-W51', now) && mod.validWeek('2026-W50', now) && mod.validWeek('2026-W52', now) && !mod.validWeek('2026-W40', now) && !mod.validWeek('x', now) && !mod.validWeek('2026-W5', now));
  ok('worker checkScore weekly', mod.checkScore({ mode: 'weekly', value: 100, name: 'A', day: '2026-W51' }, now).day === '2026-W51' && mod.checkScore({ mode: 'weekly', value: 100, name: 'A', day: '2026-12-18' }, now).error === 'wrong week' && mod.checkScore({ mode: 'weekly', value: 100, name: 'A' }, now).error);
  // verify: a real weekly game replays to the same score
  const v = await import('../worker/verify.js'), sim = v.makeSim();
  ok('verify knows weekly', v.verifyModes.includes('weekly'));
  const key = '2026-W51', seed = sim.seedFromText('week-' + key);
  const r = { mode: 'weekly', s1: seed, inputs: [] };
  const res = v.runReplay(r, sim, key); ok('verify: idle weekly game ends with a value', !res.error && Number.isInteger(res.value));
  const res2 = v.runReplay(r, sim, key); ok('verify: deterministic', res2.value === res.value && res2.steps === res.steps);
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
