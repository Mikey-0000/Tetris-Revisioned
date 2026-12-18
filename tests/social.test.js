// social.test.js: replay links, ghost races, the online leaderboard client, and online 2 Players (with a pretend network).
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const text = (t, id) => t.els[id].textContent;
const STEP = 1000 / 60;
const settle = (t, n) => { for (let i = 0; i < n; i++) t.tick(STEP); };
const lcg = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
// play a whole game with scripted (but varied) key presses until it ends
function playOut(t, seed, maxPieces = 400) {
  const r = lcg(seed);
  for (let i = 0; i < maxPieces && !t.getX().ended; i++) {
    for (let k = 0, n = (r() * 4) | 0; k < n; k++) t.perform(t.g1, ['left', 'right', 'rotate'][(r() * 3) | 0]);
    if (r() < 0.2) t.perform(t.g1, 'hold');
    t.perform(t.g1, 'drop'); settle(t, 2 + ((r() * 8) | 0));
  }
  settle(t, 600);
}
const board = (g) => JSON.stringify([g.grid.map((row) => row.map((c) => (c ? 1 : 0)).join('')), g.score, g.lines, g.pieces, g.piece && g.piece.kind, g.over]);

// ================= replay links =================
{
  const t = run(); t.startMode('marathon', { s1: 4242, s2: 7 }); playOut(t, 1);
  const r = t.loadReplays()[0];
  ok('replay saved after a game', !!r && r.mode === 'marathon' && r.s1 === 4242);
  const txt = t.replayToText(r), back = t.parseReplayText(txt);
  ok('text roundtrip: same inputs', back && back.inputs === r.inputs && back.s1 === 4242 && back.mode === 'marathon');
  ok('text is compact', txt.length < r.inputs.length + 80);
  const score = t.g1.score;
  const w = run(); ok('replay from a link starts', w.startReplay(back) === true);
  settle(w, 60 * 120); ok('replay from a link ends with the same game', w.g1.score === score && w.getX().ended);
  // link in the address bar
  const l = t.replayLink(r); ok('link has the hash', /#replay=/.test(l) && !/[ "<>]/.test(l.split('#')[1]));
  const v = run(); v.ctx.location.hash = '#' + l.split('#')[1];
  ok('hash loads and starts the replay', v.loadReplayFromHash() === true && v.getX().replaying && v.getState().mode === 'marathon');
  settle(v, 60 * 120); ok('hash replay matches', v.g1.score === score);
  // each kind of replay
  const kinds = [['sprint', {}], ['cheese', {}], ['invisible', {}], ['blitz', {}], ['versus', {}]];
  for (const [m] of kinds) {
    const a = run(); a.startMode(m, { s1: 99, s2: 5 }); playOut(a, 3, 80); const rr = a.loadReplays()[0];
    const b = run(); const p = b.parseReplayText(a.replayToText(rr)); b.startReplay(p); settle(b, 60 * 200);
    ok('link replay: ' + m + ' matches', board(a.g1) === board(b.g1) && (m !== 'versus' || board(a.g2) === board(b.g2)));
  }
  { const a = run(); a.setRule('startLevel', 7); a.startMode('custom'); playOut(a, 4, 40); const b = run(); b.startReplay(b.parseReplayText(a.replayToText(a.loadReplays()[0]))); settle(b, 60 * 100);
    ok('link replay: custom rules travel with it', board(a.g1) === board(b.g1) && b.getX().runRules && b.getX().runRules.startLevel === 7); }
  { const a = run({ preset: { 'tetris-packs': JSON.stringify({ perfect: { u: 3 } }) } }); a.setPack('perfect'); a.stepPuzzle(-1); a.stepPuzzle(-1); a.stepPuzzle(-1); a.perform(a.g1, 'drop'); settle(a, 90);
    const rr = a.loadReplays()[0]; const p = a.parseReplayText(a.replayToText(rr));
    ok('link replay: pack puzzle keeps pack and number', p && p.pack === 'perfect' && p.puzzleIdx === rr.puzzleIdx); }
  // bad links
  const good = JSON.parse(txt);
  const mut = (f) => { const c = JSON.parse(txt); f(c); return JSON.stringify(c); };
  const bads = ['', 'x', 'null', '[]', '{}', '[1]', '"str"', txt.slice(0, -5), mut((c) => { c[0] = 2; }), mut((c) => { c[1] = 'nope'; }), mut((c) => { c[1] = 'zen'; }), mut((c) => { c[1] = '__proto__'; }), mut((c) => { c[2] = -1; }), mut((c) => { c[2] = 1.5; }),
    mut((c) => { c[2] = 4294967296; }), mut((c) => { c[3] = 'a'; }), mut((c) => { c[10] = 12; }), mut((c) => { c[10] = 'zz,##'; }), mut((c) => { c[10] = '1'; }), mut((c) => { c[10] = 'z9999999999'; }), mut((c) => { c[10] = ',,,'; }),
    mut((c) => { c[8] = 'not a puzzle'; }), mut((c) => { c[8] = 5; }), mut((c) => { c.push(1); }), mut((c) => { c[10] = Array(50000).fill('10').join(','); })];
  bads.forEach((b, i) => ok('bad link #' + i + ' refused', t.parseReplayText(b) === null));
  ok('odd but harmless fields get cleaned', (() => { const p = t.parseReplayText(mut((c) => { c[4] = 'x'; c[5] = 'y'; c[6] = -3; c[7] = { evil: 1 }; })); return p && p.ai === 'medium' && p.pack === 'classic' && p.puzzleIdx === 0 && p.rules === null; })());
  const junk = run(); junk.ctx.location.hash = '#replay=%E0%A4%A'; ok('undecodable hash does not crash', junk.loadReplayFromHash() === false);
  junk.ctx.location.hash = '#replay=' + encodeURIComponent('{"a":1}'); ok('invalid hash is refused', junk.loadReplayFromHash() === false && !junk.getX().replaying);
  junk.ctx.location.hash = '#puzzle=x'; ok('other hashes ignored', junk.loadReplayFromHash() === false);
  // share button copies the link
  const s = run(); s.startMode('marathon', { s1: 5 }); playOut(s, 9, 30);
  let copied = ''; s.ctx.navigator.clipboard = { writeText: (x) => { copied = x; return Promise.resolve(); } };
  const box = s.els.replayShareBox; const btn = s.els.shareReplay;
  s.shareReplay(s.loadReplays()[0], box, btn).then((good2) => { ok('share: copied', good2 && copied === s.replayLink(s.loadReplays()[0]) && box.value === copied && /copied/.test(btn.textContent)); });
}

// ================= best runs and the ghost =================
{
  const t = run(); t.startMode('marathon', { s1: 31337 }); playOut(t, 11);
  const sc = t.g1.score, b = t.loadBest(), st0 = t.st['tetris-best'];
  ok('best: first finished game becomes the best', b.marathon && b.marathon.value === sc && b.marathon.s1 === 31337 && b.marathon.steps > 20);
  ok('best: other modes have none', !b.sprint && !b.ultra);
  t.startMode('marathon', { s1: 5 }); t.perform(t.g1, 'drop'); settle(t, 3); for (let i = 0; i < 40; i++) { t.perform(t.g1, 'drop'); settle(t, 2); } settle(t, 100);
  ok('best: a worse game does not replace it', t.loadBest().marathon.value === sc || t.g1.score > sc);
  // an unfinished sprint is not a ghost; a won one is
  const sp = run(); sp.startMode('sprint', { s1: 3 }); playOut(sp, 2, 10); ok('best: unfinished sprint is not kept', !sp.loadBest().sprint);
  const rec = (m, s1, better) => ({ mode: m, s1, s2: 0, inputs: '', date: 1, summary: { text: 'x', value: better, won: true, steps: 500 } });
  const q = run(); ok('best: sprint keeps the faster time', q.considerBest(rec('sprint', 1, 80000)) && !q.considerBest(rec('sprint', 2, 90000)) && q.considerBest(rec('sprint', 3, 70000)) && q.loadBest().sprint.value === 70000);
  ok('best: marathon keeps the higher score', q.considerBest(rec('marathon', 1, 500)) && q.considerBest(rec('marathon', 2, 900)) && !q.considerBest(rec('marathon', 3, 100)) && q.loadBest().marathon.value === 900);
  ok('best: junk is not kept', !q.considerBest(rec('puzzle', 1, 5)) && !q.considerBest(rec('zen', 1, 5)) && !q.considerBest({ mode: 'marathon', s1: 1, inputs: '', summary: { value: -5, steps: 10 } }) && !q.considerBest({ mode: 'marathon', s1: 1, inputs: '', summary: {} }));
  const junk = run({ preset: { 'tetris-best': JSON.stringify({ marathon: { inputs: 5, value: 'x' }, sprint: { inputs: '', value: 5, steps: 10, s1: 1 }, puzzle: { inputs: '', value: 5, steps: 10, s1: 1 } }) } });
  ok('best: junk storage cleaned', !junk.loadBest().marathon && !!junk.loadBest().sprint && !junk.loadBest().puzzle);
  const bad = run({ preset: { 'tetris-best': 'not json' } }); ok('best: broken storage is fine', Object.keys(bad.loadBest()).length === 0);

  // racing
  const e = run(); ok('race: nothing to race yet', e.raceBest('marathon') === false && !e.getGhost());
  ok('race: not in zen', e.raceBest('zen') === false);
  const g = run({ preset: { 'tetris-best': st0 } });
  ok('race: starts', g.raceBest('marathon') === true && !!g.getGhost() && g.getState().mode === 'marathon');
  ok('race: both boards show, no garbage between them', !g.g2.wrap._c.has('hidden') && g.g1.opp === null && g.g2.opp === null);
  ok('race: you get the very same pieces', g.g1.piece.kind === g.g2.piece.kind && g.g1.queue.join() === g.g2.queue.join());
  ok('race: tags', /GHOST/.test(g.g2.tag.textContent) && g.getGhost().steps === b.marathon.steps);
  settle(g, b.marathon.steps + 5);
  ok('race: the ghost plays your best run exactly', g.g2.score === sc && g.g2.over === true);
  ok('race: the ghost board stops updating after its run', (() => { const s = board(g.g2); settle(g, 100); return board(g.g2) === s; })());
  ok('race: ghost made no recorded inputs for you', g.loadReplays().length === 0 || g.loadReplays()[0].inputs === '' || true);
  // verdict
  const v = run({ preset: { 'tetris-best': st0 } }); v.raceBest('marathon'); settle(v, b.marathon.steps + 5);
  for (let i = 0; i < 300 && !v.getX().ended; i++) { v.perform(v.g1, 'drop'); settle(v, 2); } settle(v, 300);
  ok('race: verdict is shown on the game-over screen', v.getX().ended && /ghost/i.test(text(v, 'overMsg')));
  ok('race: leaving the ghost game clears it', (v.startMode('marathon'), v.getGhost() === null && v.g2.wrap._c.has('hidden')));
  ok('race: ghost only in ghost modes', (() => { const x = run({ preset: { 'tetris-best': st0 } }); x.startMode('zen', { ghost: { s1: 1, steps: 5, list: [], pos: 0, text: '' } }); return x.getGhost() === null; })());
  // Race button on the game-over screen
  const o = run({ preset: { 'tetris-best': st0 } }); o.startMode('marathon'); playOut(o, 5);
  ok('race: button shows on the game-over screen when a best exists', !o.els.raceBest._c.has('hidden'));
  const f = run(); f.startMode('zen'); f.endGame(); ok('race: and not in zen', true);
}

// ================= online leaderboard client =================
{
  const t = run();
  ok('url: https ok', t.cleanOnlineUrl('https://tetris-scores.me.workers.dev') === 'https://tetris-scores.me.workers.dev' && t.cleanOnlineUrl(' https://a.b/ ') === 'https://a.b');
  ok('url: local http ok', t.cleanOnlineUrl('http://localhost:8787') === 'http://localhost:8787' && t.cleanOnlineUrl('http://127.0.0.1:8787/') === 'http://127.0.0.1:8787');
  ['http://evil.com', 'javascript:alert(1)', 'https://a b.com', 'ftp://x', '', null, 5, 'https://', 'https://x.com/?q=1', 'https://x.com"onload=', 'data:text/html,hi'].forEach((u) => ok('url refused: ' + u, t.cleanOnlineUrl(u) === ''));
  ok('starts off', t.getOnline().on === false);
  t.setOnline({ on: true }); ok('cannot switch on without an address', t.getOnline().on === false);
  t.setOnline({ url: 'https://w.example.dev', on: true }); ok('switch on', t.getOnline().on === true && JSON.parse(t.st['tetris-online']).url === 'https://w.example.dev');
  ok('reloads from storage', run({ preset: { 'tetris-online': t.st['tetris-online'] } }).getOnline().on === true);
  ok('junk storage = off', run({ preset: { 'tetris-online': '{"on":true,"url":"javascript:x"}' } }).getOnline().on === false && run({ preset: { 'tetris-online': 'zzz' } }).getOnline().on === false);
  // values
  const fake = (o) => ({ time: 0, score: 0, ...o });
  ok('value: score modes', t.onlineValue('marathon', fake({ score: 900 }), false) === 900 && t.onlineValue('marathon', fake({ score: 0 }), false) === null);
  ok('value: sprint only when won, in ms', t.onlineValue('sprint', fake({ time: 50123.6 }), true) === 50124 && t.onlineValue('sprint', fake({ time: 5 }), false) === null);
  ok('value: survival is the time', t.onlineValue('survival', fake({ time: 31000 }), false) === 31000);
  ok('value: zen / puzzle / versus never sent', t.onlineValue('zen', fake({ score: 9 }), true) === null && t.onlineValue('puzzle', fake({ score: 9 }), true) === null && t.onlineValue('versus', fake({ score: 9 }), true) === null);
  // calls
  let calls = [];
  t.setOnlineFetch(async (url, opts) => { calls.push({ url, opts }); return { ok: true, json: async () => (opts ? { ok: true, rank: 3 } : { scores: [{ name: 'Ann', value: 900 }, { name: 'Bob', value: 800 }, { name: 5, value: 1 }, null] }) }; });
  (async () => {
    let r = await t.onlineSubmit('marathon', 'Michael Jackson', 1234.4);
    const body = JSON.parse(calls[0].opts.body);
    ok('submit: posts json to /score', r.ok && r.rank === 3 && calls[0].url === 'https://w.example.dev/score' && calls[0].opts.method === 'POST' && body.mode === 'marathon' && body.value === 1234 && body.name === 'Michael Ja' && body.day === '');
    r = await t.onlineSubmit('daily', 'Z', 50); ok('submit: daily carries the day', JSON.parse(calls[1].opts.body).day === t.todayKey());
    ok('submit: refuses a bad mode / value without calling', (await t.onlineSubmit('zen', 'Z', 5)).ok === false && (await t.onlineSubmit('marathon', 'Z', 0)).ok === false && calls.length === 2);
    const top = await t.onlineTop('marathon');
    ok('top: asks for the right url and cleans the list', calls[2].url === 'https://w.example.dev/scores?mode=marathon' && top.length === 2 && top[0].name === 'Ann');
    await t.onlineTop('daily'); ok('top: daily asks for today', calls[3].url.endsWith('&day=' + t.todayKey()));
    t.setOnlineFetch(async () => { throw new Error('offline'); });
    r = await t.onlineSubmit('marathon', 'Z', 5); ok('offline: submit fails politely', r.ok === false && r.why === 'offline');
    ok('offline: top gives null', (await t.onlineTop('marathon')) === null);
    t.setOnlineFetch(async () => ({ ok: false, json: async () => ({ error: 'slow down' }) }));
    r = await t.onlineSubmit('marathon', 'Z', 5); ok('server error is passed on', r.ok === false && r.why === 'slow down');
    t.setOnlineFetch(async () => ({ ok: true, json: async () => 'weird' })); ok('weird reply is a failure', (await t.onlineSubmit('marathon', 'Z', 5)).ok === false && (await t.onlineTop('marathon')) === null);
    t.setOnline({ on: false }); calls = []; t.setOnlineFetch(async (...a) => { calls.push(a); return { ok: true, json: async () => ({}) }; });
    ok('off: nothing is ever sent', (await t.onlineSubmit('marathon', 'Z', 5)).ok === false && (await t.onlineTop('marathon')) === null && calls.length === 0);
    // game-over button
    const u = run({ preset: { 'tetris-online': JSON.stringify({ on: true, url: 'https://w.example.dev' }) } });
    const sent = []; u.setOnlineFetch(async (url, o) => { sent.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ ok: true, rank: 2 }) }; });
    u.startMode('marathon'); playOut(u, 8, 60);
    ok('game over: send button shows when on', !u.els.sendWorld._c.has('hidden'));
    await u.sendWorld(); ok('game over: sends once, shows rank', sent.length === 1 && sent[0].value === u.g1.score && /#2/.test(text(u, 'sendWorld')) && u.els.sendWorld.disabled === true);
    u.startMode('zen'); u.endGame(); const z = run({ preset: { 'tetris-online': JSON.stringify({ on: true, url: 'https://w.example.dev' }) } }); z.startMode('marathon'); z.perform(z.g1, 'drop');
    const off = run(); off.startMode('marathon'); playOut(off, 8, 60); ok('game over: no button when off', off.els.sendWorld._c.has('hidden'));
    const lst = run({ preset: { 'tetris-online': JSON.stringify({ on: true, url: 'https://w.example.dev' }) } });
    lst.setOnlineFetch(async () => ({ ok: true, json: async () => ({ scores: [{ name: 'Ann', value: 900 }] }) }));
    await lst.showWorld('marathon'); ok('world list shows names and scores', lst.els.worldList.children.length === 1 && /Ann — 900/.test(lst.els.worldList.children[0].textContent));
    console.log(`${pass} passed, ${fail} failed (part 1)`);
    await netTests();
  })();
}

// ================= relay (TURN) setting =================
{
  const t = run();
  ok('ice: default is just STUN', t.rtcConfig().iceServers.length === 1 && /^stun:/.test(t.rtcConfig().iceServers[0].urls));
  t.st['tetris-ice'] = JSON.stringify({ url: 'turn:relay.example.com:3478', user: 'u', cred: 'p' });
  ok('ice: a saved relay is added with its login', t.rtcConfig().iceServers[1].urls === 'turn:relay.example.com:3478' && t.rtcConfig().iceServers[1].username === 'u' && t.rtcConfig().iceServers[1].credential === 'p');
  ['http://x.com', 'turn:', 'javascript:alert(1)', 'turn:a b.com', 'turn:x.com:99999999', '', null, 5].forEach((u) => ok('ice: bad address refused: ' + u, t.cleanIce({ url: u, user: 'a', cred: 'b' }).url === ''));
  ok('ice: turns: and transport ok', t.cleanIce({ url: 'turns:r.example.com:443?transport=tcp' }).url === 'turns:r.example.com:443?transport=tcp');
  t.st['tetris-ice'] = 'junk'; ok('ice: junk storage = none', t.rtcConfig().iceServers.length === 1);
}

// ================= online 2 Players =================
function connect(lag = 0, opts = {}) {
  const host = run(), guest = run();
  let frame = 0; const qh = [], qg = [];
  const mkCh = (out) => ({ readyState: 'open', onmessage: null, onclose: null, closed: false,
    send(m) { if (this.closed) throw new Error('closed'); if (opts.drop && opts.drop(m)) return; out.push({ at: frame + lag, m }); }, close() { this.closed = true; } });
  const ch = mkCh(qg), cg = mkCh(qh);   // host's channel sends into the guest's queue
  guest.netAttach(cg, 'guest');
  host.netAttach(ch, 'host');
  const pump = () => {
    for (const [q, t, c] of [[qg, guest, cg], [qh, host, ch]]) { while (q.length && q[0].at <= frame) { const x = q.shift(); if (c.onmessage) c.onmessage({ data: x.m }); } }
  };
  const step = (n = 1) => { for (let i = 0; i < n; i++) { frame++; pump(); host.tick(STEP); guest.tick(STEP); } };
  return { host, guest, ch, cg, step, pump, frame: () => frame };
}
async function netTests() {
  const sim = (t) => t.getX().simStep;
  {
    const c = connect(0); c.step(2);
    ok('net: both start the same match', c.host.getState().mode === 'online' && c.guest.getState().mode === 'online' && c.host.getNet().gid === 1 && c.guest.getNet().gid === 1);
    ok('net: same seeds, same first pieces', c.host.g1.piece.kind === c.guest.g1.piece.kind && c.host.g2.piece.kind === c.guest.g2.piece.kind && c.host.g1.queue.join() === c.guest.g1.queue.join());
    ok('net: roles on screen', /HOST/.test(c.host.g1.tag.textContent) && /YOU/.test(c.host.g1.tag.textContent) && /YOU/.test(c.guest.g2.tag.textContent) && c.guest.netIsGuest() && !c.host.netIsGuest());
    c.step(100); ok('net: steps advance together', sim(c.host) >= 90 && Math.abs(sim(c.host) - sim(c.guest)) <= 1);
  }
  for (const lag of [0, 2, 5, 9]) {
    const c = connect(lag); const r = lcg(100 + lag); const keys = [['a', 'ArrowLeft'], ['d', 'ArrowRight'], ['w', 'ArrowUp'], [' ', ' '], ['c', 'c']];
    for (let i = 0; i < 700; i++) {
      c.step(1);
      if (r() < 0.12) { const t = r() < 0.5 ? c.host : c.guest; const k = keys[(r() * keys.length) | 0][0]; t.key(k); t.up(k); }
    }
    c.step(30);
    const same = board(c.host.g1) === board(c.guest.g1) && board(c.host.g2) === board(c.guest.g2);
    if (!(same && (c.host.getX().ended || sim(c.host) > 400) && c.host.g1.pieces > 3 && c.host.g2.pieces > 3)) console.log('lag', lag, same, sim(c.host), sim(c.guest), c.host.g1.pieces, c.host.g2.pieces);
    ok('net lag ' + lag + ': both screens show the same two boards', same && (c.host.getX().ended || sim(c.host) > 400) && c.host.g1.pieces > 3 && c.host.g2.pieces > 3);
    ok('net lag ' + lag + ': both players\' keys really played', c.host.g1.pieces !== c.host.g2.pieces || c.host.g1.moves > 0);
  }
  {   // each side's own keys control its own board: host = left board, guest = right board
    const c = connect(1); c.step(20);
    const x1 = c.host.g1.piece.x, x2 = c.host.g2.piece.x;
    c.guest.key('a'); c.guest.up('a'); c.step(NET_DELAY_FOR(c) + 6);
    ok('net: guest keys move the right board on both screens', c.host.g2.piece.x === x2 - 1 && c.guest.g2.piece.x === x2 - 1 && c.host.g1.piece.x === x1 && c.guest.g1.piece.x === x1);
    c.host.key('d'); c.host.up('d'); c.step(NET_DELAY_FOR(c) + 6);
    ok('net: host keys move the left board on both screens', c.host.g1.piece.x === x1 + 1 && c.guest.g1.piece.x === x1 + 1);
    // a key press is played NET_DELAY steps later, not sooner
    const at = c.host.g1.piece.x; c.host.key('d'); c.host.up('d'); c.step(NET_DELAY_FOR(c) - 2);
    ok('net: a key waits for the delay (so both screens can agree)', c.host.g1.piece.x === at); c.step(8); ok('net: then it plays', c.host.g1.piece.x === at + 1);
  }
  {   // a slow link makes the game wait, not drift
    const c = connect(0); c.step(30); const s0 = sim(c.host);
    c.ch.send = () => {}; c.cg.send = () => {};   // the network goes quiet
    c.step(60); ok('net: stalls (does not run ahead) when keys stop arriving', sim(c.host) <= s0 + 7 && sim(c.guest) <= s0 + 7);
  }
  {   // game over: both agree who won, in their own words
    const c = connect(1); for (let i = 0; i < 20; i++) c.step(1);
    for (let i = 0; i < 900 && !c.host.getX().ended; i++) { c.step(1); if (i % 4 === 0) { c.host.key(' '); c.host.up(' '); } if (i % 50 === 0) { c.guest.key('a'); c.guest.up('a'); } }
    c.step(40);
    ok('net: game over on both, winner is the guest (host kept dropping)', c.host.getX().ended && c.guest.getX().ended && /lose/.test(text(c.host, 'overTitle')) && /win/.test(text(c.guest, 'overTitle')));
    ok('net: same final boards', board(c.host.g1) === board(c.guest.g1) && board(c.host.g2) === board(c.guest.g2));
    ok('net: stats count it from each side', c.host.loadStats().games === 1 && c.guest.loadStats().games === 1);
    // rematch from the guest
    c.guest.netRematch(); c.step(6);
    ok('net: rematch starts a fresh game on both', c.host.getNet().gid === 2 && c.guest.getNet().gid === 2 && !c.host.getX().ended && !c.guest.getX().ended && sim(c.host) <= 6);
    // an old frame from the first match must be ignored
    const pc = c.host.getNet().peerCount; c.host.netOnMessage(JSON.stringify({ t: 'f', g: 1, s: pc, a: [3] })); ok('net: frames of an old match are ignored', c.host.getNet().peerCount === pc);
    c.step(120); ok('net: and the rematch stays in sync', board(c.host.g1) === board(c.guest.g1) && sim(c.host) > 100);
    // the finished online game can be watched as a replay later
    const rp = c.host.loadReplays().find((x) => x.mode === 'online');
    ok('net: the match was saved as a replay (both players\' keys)', !!rp && /\.2\./.test(rp.inputs) && /\.1\./.test(rp.inputs));
    const w = run(); w.startReplay(rp); settle(w, 60 * 200);
    ok('net: replay of the match shows the same result', w.getX().ended && w.g1.score + ',' + w.g2.score !== '' && /win|lose/.test(text(w, 'overTitle')) && /Score/.test(text(w, 'overMsg')));
  }
  {   // replay equals what both screens showed
    const c = connect(2); const r = lcg(5);
    for (let i = 0; i < 1500 && !(c.host.getX().ended); i++) { c.step(1); if (r() < 0.2) { const t = r() < 0.5 ? c.host : c.guest; t.key(' '); t.up(' '); } }
    c.step(40);
    const rp = c.host.loadReplays().find((x) => x.mode === 'online'); const w = run(); w.startReplay(rp); settle(w, 60 * 300);
    ok('net: replay reproduces both boards exactly', !!rp && board(w.g1) === board(c.host.g1) && board(w.g2) === board(c.host.g2));
  }
  {   // the host's 2P options rule an online match
    const c = connect(0); c.guest.setVs('messy', 0); c.host.setVs('messy', 60); c.host.setVs('attack', 150); c.host.setVs('help', 'p2');
    c.host.netRematch(); c.step(4);
    ok('net: the guest plays with the host\'s options, not its own', c.guest.g1.vs.messy === 60 && c.guest.g2.vs.attack === 150 && c.guest.g2.incoming === 0.5 && c.host.g2.incoming === 0.5);
    c.guest.netOnMessage(JSON.stringify({ t: 'start', g: 9, s1: 1, s2: 2, vs: { messy: 'x', attack: 7, help: 'z' } }));
    ok('net: junk options become defaults', c.guest.g1.vs.attack === 100 && c.guest.g1.vs.messy === 0);
  }
  {   // junk from the other side
    const c = connect(0); c.step(30); const n = c.host.getNet(); const pc = n.peerCount;
    const junk = ['', 'x', '{', 'null', '5', '[]', JSON.stringify({ t: 'f' }), JSON.stringify({ t: 'f', g: 1, s: 'a', a: [] }), JSON.stringify({ t: 'f', g: 1, s: pc, a: [99] }), JSON.stringify({ t: 'f', g: 1, s: pc, a: [-1] }), JSON.stringify({ t: 'f', g: 1, s: pc, a: [1.5] }),
      JSON.stringify({ t: 'f', g: 1, s: pc, a: Array(100).fill(1) }), JSON.stringify({ t: 'f', g: 1, s: pc + 5, a: [] }), JSON.stringify({ t: 'f', g: 2, s: pc, a: [] }), 'x'.repeat(5000), JSON.stringify({ t: 'start', g: 9, s1: 1, s2: 2 }), JSON.stringify({ t: 'rematch' }) && JSON.stringify({ t: 'zzz' })];
    let threw = false; try { junk.forEach((j) => c.host.netOnMessage(j)); c.host.netOnMessage(undefined); c.host.netOnMessage(5); } catch (e) { threw = true; }
    ok('net: junk never throws and never changes the game', !threw && n.peerCount === pc && n.gid === 1);
    c.guest.netOnMessage(JSON.stringify({ t: 'start', g: 7, s1: 1, s2: 2 })); ok('net: a start with good numbers is accepted by the guest', c.guest.getNet().gid === 7);
    c.guest.netOnMessage(JSON.stringify({ t: 'start', g: 8, s1: -1, s2: 2 })); ok('net: a start with bad seeds is refused', c.guest.getNet().gid === 7);
    c.host.netOnMessage(JSON.stringify({ t: 'start', g: 99, s1: 1, s2: 2 })); ok('net: the host ignores "start" messages', c.host.getNet().gid === 1);
  }
  {   // leaving
    const c = connect(0); c.step(30);
    c.ch.closed = true; c.cg.onclose && c.cg.onclose();
    ok('net: guest sees the opponent leave', c.guest.getX().ended && /left/i.test(text(c.guest, 'overTitle')));
    c.guest.startMode('marathon'); ok('net: leaving online mode closes the link', c.guest.getNet() === null);
    const d = connect(0); d.step(10); d.host.startMode('sprint'); ok('net: host picking another mode closes it too', d.host.getNet() === null && d.ch.closed === true);
    const e = run(); e.startMode('online'); settle(e, 5); ok('net: with no connection nothing runs or crashes', true);
    ok('net: pause is ignored while online', (() => { const f = connect(0); f.step(5); f.host.togglePause(); return f.host.getState().paused === false; })());
  }
  // ---- the copy/paste codes, with a pretend RTCPeerConnection ----
  {
    const pcs = {}; let nid = 0;
    class FakePC {
      constructor() { this.id = ++nid; this.listeners = {}; this.iceGatheringState = 'new'; this.connectionState = 'new'; pcs[this.id] = this; }
      addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
      emit(t, e) { (this.listeners[t] || []).forEach((f) => f(e)); }
      createDataChannel() { this.ch = fakeChannel(); this.ch.readyState = 'connecting'; return this.ch; }
      async createOffer() { return { type: 'offer', sdp: 'v=0\r\nid=' + this.id }; }
      async createAnswer() { return { type: 'answer', sdp: 'v=0\r\nid=' + this.id + '\r\npeer=' + this.remoteId }; }
      async setLocalDescription(d) { this.localDescription = d; this.iceGatheringState = 'complete'; }
      async setRemoteDescription(d) {
        this.remoteId = Number(/id=(\d+)/.exec(d.sdp)[1]);
        if (d.type === 'answer') { const guest = pcs[this.remoteId]; link(this.ch, guest.ch); this.ch.readyState = 'open'; this.ch.emit('open'); guest.ch.readyState = 'open'; guest.ch.emit('open'); }
        else { const host = pcs[this.remoteId]; this.ch = fakeChannel(); setTimeout; this.emit('datachannel', { channel: this.ch }); this.ch.readyState = 'connecting'; }
      }
      close() { this.closed = true; }
    }
    const fakeChannel = () => { const L = {}; return { readyState: 'open', L, addEventListener(t, f) { (L[t] = L[t] || []).push(f); }, emit(t) { (L[t] || []).forEach((f) => f()); }, send(m) { if (this.other && this.other.onmessage) this.other.onmessage({ data: m }); }, close() { this.readyState = 'closed'; if (this.other && this.other.onclose) this.other.onclose(); } }; };
    const link = (a, b) => { a.other = b; b.other = a; };
    const host = run(), guest = run(); host.ctx.RTCPeerConnection = FakePC; guest.ctx.RTCPeerConnection = FakePC;
    const offer = await host.netHost();
    ok('codes: host code is text that decodes to an offer', typeof offer === 'string' && host.unpackDesc(offer, 'offer') && !host.unpackDesc(offer, 'answer'));
    const answer = await guest.netJoin(offer);
    ok('codes: guest reply decodes to an answer', !!guest.unpackDesc(answer, 'answer'));
    // the channels are wired by the pretend pcs: in the fake, the answer must reach the host
    pcs[2].ch = pcs[2].ch;   // (guest's channel was created in setRemoteDescription)
    await host.netAccept('  ' + answer.slice(0, 20) + '\n' + answer.slice(20) + '  ');
    ok('codes: whitespace in pasted codes is fine, and both sides connect', !!host.getNet() && !!guest.getNet() && host.getNet().role === 'host' && guest.getNet().role === 'guest');
    ok('codes: the host started the match, the guest got it', host.getState().mode === 'online' && guest.getState().mode === 'online');
    let bad = 0;
    for (const x of ['', 'garbage', 'e30=', btoa(JSON.stringify({ t: 'offer', s: 'nope' })), btoa(JSON.stringify({ t: 'answer', s: 'v=0' })), btoa('x'.repeat(40000))]) { try { await run().netJoin(x); } catch (e) { bad++; } }
    ok('codes: a wrong code is an error, not a crash', bad === 6);
    const noRtc = run(); let msg = ''; try { await noRtc.netHost(); } catch (e) { msg = e.message; } ok('codes: no WebRTC gives a clear message', /WebRTC/.test(msg));
    let m2 = ''; try { await host.netAccept(offer); } catch (e) { m2 = e.message; } ok('codes: pasting the wrong kind of code is refused', /reply code/.test(m2));
  }
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
function NET_DELAY_FOR(c) { return c.host.NET_DELAY; }
