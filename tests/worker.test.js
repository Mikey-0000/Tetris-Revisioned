// worker.test.js: runs worker/index.js against a REAL SQLite database (node:sqlite) wearing a D1-shaped coat.
const path = require('path');
const { pathToFileURL } = require('url');
process.removeAllListeners('warning');
const { DatabaseSync } = require('node:sqlite');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(require('fs').readFileSync(path.join(__dirname, '..', 'worker', 'schema.sql'), 'utf8'));
  return {
    raw: db,
    prepare(sql) {
      const st = db.prepare(sql);
      return { bind: (...a) => ({ run: async () => { st.run(...a); return {}; }, all: async () => ({ results: st.all(...a) }), first: async () => st.get(...a) || null }) };
    },
  };
}
(async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'index.js')).href);
  const w = mod.default;
  const env = { DB: fakeD1() };
  const ip = { 'cf-connecting-ip': '1.2.3.4' };
  let n = 0;
  const fresh = () => ({ 'cf-connecting-ip': '10.0.' + Math.floor(++n / 200) + '.' + (n % 200) });
  const post = (body, headers = fresh()) => w.fetch(new Request('https://x.test/score', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }), env);
  const get = (q) => w.fetch(new Request('https://x.test/scores' + q), env);
  const today = new Date().toISOString().slice(0, 10);

  ok('cleanName: markup removed', mod.cleanName('<b>Mike</b>') === 'bMikeb' && mod.cleanName('') === 'Player' && mod.cleanName(null) === 'Player' && mod.cleanName('x'.repeat(40)).length === 10 && mod.cleanName('  Zoë 1_-. ') === 'Zoë 1_-.');
  ok('validDay: today, yesterday, tomorrow ok; others no', mod.validDay(today, Date.now()) && !mod.validDay('2020-01-01', Date.now()) && !mod.validDay('nope', Date.now()) && !mod.validDay('2026-13-45', Date.now()));

  let r = await post({ mode: 'marathon', name: 'Ann', value: 5000 }); let j = await r.json();
  ok('post: ok and rank 1', r.status === 200 && j.ok === true && j.rank === 1);
  r = await post({ mode: 'marathon', name: 'Bob', value: 9000 }); j = await r.json();
  ok('post: a better score ranks first', j.rank === 1);
  r = await post({ mode: 'marathon', name: 'Cy', value: 7000 }); j = await r.json();
  ok('post: in the middle ranks 2', j.rank === 2);
  r = await get('?mode=marathon'); j = await r.json();
  ok('get: best first', r.status === 200 && j.scores.map((s) => s.name + s.value).join() === 'Bob9000,Cy7000,Ann5000');
  ok('get: CORS header', r.headers.get('access-control-allow-origin') === '*');
  await post({ mode: 'marathon', name: 'Ann', value: 99 }); await post({ mode: 'marathon', name: 'Ann', value: 8000 });
  j = await (await get('?mode=marathon')).json();
  ok('get: one row per name, with the best score', j.scores.length === 3 && j.scores.find((s) => s.name === 'Ann').value === 8000);

  // low is better
  await post({ mode: 'sprint', name: 'Slow', value: 90000 }); await post({ mode: 'sprint', name: 'Fast', value: 40000 });
  r = await post({ mode: 'sprint', name: 'Mid', value: 60000 }); j = await r.json();
  ok('sprint: lower time ranks higher', j.rank === 2);
  j = await (await get('?mode=sprint')).json();
  ok('sprint: fastest first', j.scores.map((s) => s.name).join() === 'Fast,Mid,Slow');
  ok('sprint: impossible time refused', (await post({ mode: 'sprint', name: 'Hax', value: 1500 })).status === 400);

  // daily
  r = await post({ mode: 'daily', name: 'Dee', value: 12000, day: today }); j = await r.json();
  ok('daily: today accepted', r.status === 200 && j.rank === 1);
  ok('daily: wrong day refused', (await post({ mode: 'daily', name: 'Old', value: 5, day: '2020-01-01' })).status === 400 && (await post({ mode: 'daily', name: 'Old', value: 5 })).status === 400);
  j = await (await get('?mode=daily&day=' + today)).json();
  ok('daily: board by day', j.scores.length === 1 && j.scores[0].name === 'Dee');
  ok('daily: board needs a valid day', (await get('?mode=daily')).status === 400 && (await get('?mode=daily&day=1999-01-01')).status === 400);
  j = await (await get('?mode=marathon')).json();
  ok('daily scores never leak into other boards', !j.scores.some((s) => s.name === 'Dee'));

  // bad requests
  const bad = [['not json', 400], [JSON.stringify({ mode: 'nope', name: 'a', value: 5 }), 400], [JSON.stringify({ mode: '__proto__', name: 'a', value: 5 }), 400], [JSON.stringify({ mode: 'marathon', name: 'a', value: -5 }), 400],
    [JSON.stringify({ mode: 'marathon', name: 'a', value: 1.5 }), 400], [JSON.stringify({ mode: 'marathon', name: 'a', value: '500' }), 400], [JSON.stringify({ mode: 'marathon', name: 'a', value: 1e12 }), 400], ['null', 400], ['[]', 400], ['x'.repeat(2000), 413]];
  for (const [b, code] of bad) { const rr = await post(b, fresh()); ok('rejects: ' + b.slice(0, 40) + ' -> ' + code, rr.status === code); }
  ok('get: unknown mode', (await get('?mode=nope')).status === 400 && (await get('?mode=__proto__')).status === 400 && (await get('')).status === 400);
  ok('unknown path / methods', (await w.fetch(new Request('https://x.test/other'), env)).status === 404 && (await w.fetch(new Request('https://x.test/score', { method: 'GET' }), env)).status === 404);
  ok('OPTIONS answers CORS', (await w.fetch(new Request('https://x.test/score', { method: 'OPTIONS' }), env)).status === 204);

  // names are stored cleaned; SQL injection stays text
  await post({ mode: 'ultra', name: "Rob'); DROP TABLE scores;--", value: 100 }, { 'cf-connecting-ip': '5.5.5.5' });
  j = await (await get('?mode=ultra')).json();
  ok('names are cleaned, tables survive', j.scores.length === 1 && !/[;()']/.test(j.scores[0].name) && env.DB.raw.prepare('SELECT COUNT(*) n FROM scores').get().n > 5);
  // rate limit: 6 per minute per address
  const rl = { 'cf-connecting-ip': '7.7.7.7' }; const codes = [];
  for (let i = 0; i < 8; i++) codes.push((await post({ mode: 'blitz', name: 'Rate' + i, value: 100 + i }, rl)).status);
  ok('rate limit: 6 pass, then 429', codes.slice(0, 6).every((c) => c === 200) && codes.slice(6).every((c) => c === 429));
  ok('rate limit is per address', (await post({ mode: 'blitz', name: 'Other', value: 5 }, { 'cf-connecting-ip': '8.8.8.8' })).status === 200);
  ok('addresses are stored hashed', !env.DB.raw.prepare('SELECT ip FROM scores').all().some((x) => x.ip.includes('.')));
  // broken database -> a clean 500, not a crash
  const broken = await w.fetch(new Request('https://x.test/scores?mode=marathon'), { DB: { prepare() { throw new Error('boom'); } } });
  ok('database failure gives 500 json', broken.status === 500 && (await broken.json()).error === 'server error');


  // ---------- verified mode: replays are re-played by the real engine ----------
  const { run } = require('./harness');
  const STEP = 1000 / 60;
  const settle = (t, n) => { for (let i = 0; i < n; i++) t.tick(STEP); };
  const play = (m, seed, opts = {}) => {
    const t = run(); t.startMode(m, Object.assign({ s1: seed }, opts));
    for (let i = 0; i < 500 && !t.getX().ended; i++) {
      t.perform(t.g1, ['left', 'right', 'rotate', 'drop'][i % 4]); if (i % 7 === 0) t.perform(t.g1, 'hold'); t.perform(t.g1, 'drop'); settle(t, 3);
      if (m === 'ultra' && i === 0) settle(t, 60 * 125);
    }
    settle(t, 200);
    const rp = t.loadReplays()[0];
    return { text: t.replayToText(rp), value: rp.summary.value, mode: m, rp };
  };
  const venv = () => ({ DB: fakeD1(), VERIFY: '1' });
  const vpost = (e, body) => w.fetch(new Request('https://x.test/score', { method: 'POST', body: JSON.stringify(body), headers: fresh() }), e);
  for (const m of ['marathon', 'hard', 'survival', 'invisible', 'flip']) {
    const g = play(m, 777), e = venv();
    let r = await vpost(e, { mode: m, name: 'Ok', value: g.value, replay: g.text });
    ok('verify: real ' + m + ' game is accepted', r.status === 200);
    r = await vpost(e, { mode: m, name: 'Liar', value: g.value + 1, replay: g.text });
    ok('verify: ' + m + ' inflated score is refused', r.status === 400 && (await r.json()).error === 'replay does not match the score');
  }
  {
    const g = play('marathon', 5), e = venv();
    ok('verify: no replay = refused', (await vpost(e, { mode: 'marathon', name: 'N', value: g.value })).status === 400);
    ok('verify: replay of another mode = refused', (await vpost(e, { mode: 'hard', name: 'N', value: g.value, replay: g.text })).status === 400);
    const other = JSON.parse(g.text); other[2] = other[2] + 1;
    ok('verify: same keys on other pieces do not reproduce the score', (await vpost(e, { mode: 'marathon', name: 'N', value: g.value, replay: JSON.stringify(other) })).status === 400);
    ok('verify: junk replays are refused', (await vpost(e, { mode: 'marathon', name: 'N', value: 5, replay: 'x' })).status === 400 && (await vpost(e, { mode: 'marathon', name: 'N', value: 5, replay: 7 })).status === 400);
    ok('verify: a replay is never needed in unverified mode', (await post({ mode: 'marathon', name: 'Plain', value: 5 })).status === 200);
    ok('verify: puzzle / unknown modes are not accepted either way', (await vpost(e, { mode: 'puzzle', name: 'N', value: 5, replay: g.text })).status === 400);
  }
  for (const m of ['sprint', 'cheese']) {   // won games: the computer player plays (its key presses are recorded like yours)
    let t, rp;
    for (let seed = 9; seed < 40; seed++) {   // (the computer sometimes gets buried: take a seed where it wins)
      t = run(); t.startMode(m, { s1: seed }); const g1 = t.g1, orig = g1.act.bind(g1);
      g1.act = (n) => { t.recordInput(g1, n); return orig(n); };
      for (let n = 0; !t.getX().ended && n < 60 * 60 * 6; n++) { t.aiStep(g1, t.bot, STEP, 'hard'); t.tick(STEP); }
      rp = t.loadReplays()[0]; if (rp.summary.won) break;
    }
    const text = t.replayToText(rp), e = venv();
    ok('verify: a won ' + m + ' is accepted', t.getX().ended && rp.summary.won && (await vpost(e, { mode: m, name: 'Ok', value: rp.summary.value, replay: text })).status === 200);
    ok('verify: a faster claimed ' + m + ' time is refused', (await vpost(e, { mode: m, name: 'Fast', value: rp.summary.value - 1000, replay: text })).status === 400);
  }
  // the daily seed is enforced
  {
    const g = play('daily', 123), e = venv(); const day = new Date().toISOString().slice(0, 10);
    ok('verify: daily with a made-up seed is refused', (await vpost(e, { mode: 'daily', name: 'D', value: g.value, day, replay: g.text })).status === 400);
  }
  // parseReplay agrees with the client's own parser on what a valid replay is
  const sim = await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'verify.js')).href);
  { const g = play('marathon', 31), pr = sim.parseReplay(g.text); ok('sim: parses the client replay format', pr && pr.mode === 'marathon' && pr.s1 === 31 && pr.inputs.length > 3);
    ok('sim: and the engine reproduces the score', sim.runReplay(pr, sim.makeSim()).value === g.value); }
  ok('sim: parseReplay refuses junk', ['', 'null', '[]', '[1,"zen",1,1,"","",0,null,null,"","1a"]', '[1,"marathon",1,1,"","",0,null,null,"","zz"]'].every((x) => sim.parseReplay(x) === null));
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
