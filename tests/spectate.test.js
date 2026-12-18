// spectate.test.js: watching an Online 2P match (with pretend channels).
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const STEP = 1000 / 60;
// two players connected, plus helpers to add spectators
function match(lag = 0) {
  const host = run(), guest = run(); let frame = 0; const qh = [], qg = [], watchers = [];
  const mkCh = (out) => ({ readyState: 'open', onmessage: null, onclose: null, closed: false, send(m) { if (this.closed) throw new Error('closed'); out.push({ at: frame + lag, m }); }, close() { this.closed = true; } });
  const ch = mkCh(qg), cg = mkCh(qh);
  guest.netAttach(cg, 'guest'); host.netAttach(ch, 'host');
  const pump = () => { for (const [q, c] of [[qg, cg], [qh, ch]]) { while (q.length && q[0].at <= frame) { const x = q.shift(); if (c.onmessage) c.onmessage({ data: x.m }); } } watchers.forEach((w) => { while (w.q.length && w.q[0].at <= frame) { const x = w.q.shift(); if (w.spec.getSpecWatch() && w.end.onmessage) w.end.onmessage({ data: x.m }); } }); };
  const addSpectator = () => {
    const spec = run(); const w = { spec, q: [], toHost: [], sent: [] };
    const hostEnd = { readyState: 'open', onmessage: null, onclose: null, closed: false, send(m) { if (this.closed) throw new Error('closed'); w.sent.push(m); w.q.push({ at: frame + lag, m }); }, close() { this.closed = true; } };
    const specEnd = { readyState: 'open', onmessage: null, onclose: null, closed: false, send(m) { w.toHost.push(m); if (hostEnd.onmessage) hostEnd.onmessage({ data: m }); }, close() { this.closed = true; } };
    w.end = specEnd; w.hostEnd = hostEnd; spec.specAttach(specEnd); const sp = host.specAdd(hostEnd, null); w.sp = sp; watchers.push(w); return w;
  };
  const step = (n = 1) => { for (let i = 0; i < n; i++) { frame++; pump(); host.tick(STEP); guest.tick(STEP); watchers.forEach((w) => { w.spec.tick(STEP); }); } };
  return { host, guest, step, addSpectator, watchers, pump, frame: () => frame };
}
const keys = (m, n) => { // both players press keys now and then
  const hk = ['a', 'd', 'w', ' ', 'q'], gk = ['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'c'];
  for (let i = 0; i < n; i++) { m.step(1); if (i % 7 === 0) { const k = hk[(i / 7) % 5 | 0]; m.host.key(k); m.host.up(k); } if (i % 11 === 0) { const k = gk[(i / 11) % 5 | 0]; m.guest.key(k); m.guest.up(k); } }
};
const board = (t) => JSON.stringify([t.g1.grid.map((r) => r.map((c) => c || '.').join('')), t.g2.grid.map((r) => r.map((c) => c || '.').join('')), t.g1.score, t.g2.score]);
const sameAs = (a, b) => board(a) === board(b) && a.getX().simStep === b.getX().simStep;

// ---- a spectator who joins before anything happens ----
{
  const m = match(0); m.step(2);
  const w = m.addSpectator();
  ok('host counts the spectator', m.host.specCount() === 1);
  m.step(3);
  ok('spectator is in a live replay of the same match', m.watchers[0].spec.getState().mode === 'online' && m.watchers[0].spec.getX().replaying && m.watchers[0].spec.getReplayLive().live === true);
  ok('spectator sees the same pieces', w.spec.g1.piece.kind === m.host.g1.piece.kind && w.spec.g2.piece.kind === m.host.g2.piece.kind && w.spec.g1.queue.join() === m.host.g1.queue.join());
  keys(m, 600); m.step(30);
  // tell the spectator exactly how far the host got, let it catch up, and compare the two games step for step
  m.host.getSpecs().forEach((sp) => m.host.specFlush(sp, true)); m.pump();
  const target = m.host.getX().simStep;
  for (let i = 0; i < 40 && w.spec.getX().simStep < target; i++) w.spec.tick(STEP);
  ok('the spectator reached the host\'s step', w.spec.getX().simStep === target);
  ok('same step, identical boards and scores', board(w.spec) === board(m.host) && m.host.g1.pieces + m.host.g2.pieces > 5);
  ok('spectator never ran ahead of the host', w.spec.getX().simStep <= m.host.getX().simStep);
  ok('spectator keys do nothing', (() => { const x0 = w.spec.g1.piece.x; w.spec.key('a'); w.spec.up('a'); return w.spec.g1.piece.x === x0; })());
  ok('the host only sends spectators s* messages', w.sent.every((x) => /^s[a-z]+$/.test(JSON.parse(x).t)));
}
// ---- a late joiner gets the history ----
{
  const m = match(0); keys(m, 500);
  const w = m.addSpectator();
  const before = m.host.getX().simStep;
  m.step(5); for (let i = 0; i < 700; i++) m.watchers.forEach((x) => x.spec.tick(STEP));
  const hs = m.host.getX().simStep;
  ok('late joiner catches up to the live match', w.spec.getX().simStep >= before && w.spec.getX().simStep <= hs);
  while (w.spec.getX().simStep < hs) w.spec.tick(STEP);
  ok('late joiner shows the identical position', w.spec.getX().simStep === hs && board(w.spec) === board(m.host));
}
// chunking: a long history is split
{
  const m = match(0); keys(m, 3000);
  const n = m.host.getX().recording.inputs.length; const w = m.addSpectator();
  const chunks = w.sent.map((x) => JSON.parse(x)).filter((x) => x.t === 'sh');
  ok('there is a real history to send', n > 20);
  ok('it is split into chunks of at most ' + m.host.SPEC_CHUNK, chunks.length === Math.ceil(n / m.host.SPEC_CHUNK) && chunks.every((c) => c.l.length <= m.host.SPEC_CHUNK) && chunks.reduce((a, c) => a + c.l.length, 0) === n);
  ok('the first message starts the match, history follows', JSON.parse(w.sent[0]).t === 'sstart' && JSON.parse(w.sent[1]).t === 'sh');
}
// ---- two spectators, lag ----
{
  const m = match(3); const a = m.addSpectator(), b = m.addSpectator(); m.step(5); keys(m, 400); m.step(40);
  ok('two spectators at once', m.host.specCount() === 2);
  for (let i = 0; i < 300; i++) m.watchers.forEach((x) => x.spec.tick(STEP));
  const hs = m.host.getX().simStep;
  ok('both stay behind or level with the host', a.spec.getX().simStep <= hs && b.spec.getX().simStep <= hs);
  ok('both are close to it', hs - a.spec.getX().simStep < 20 && hs - b.spec.getX().simStep < 20);
}
// ---- rematch ----
{
  const m = match(0); const w = m.addSpectator(); keys(m, 200);
  m.host.netRematch(); m.step(3); keys(m, 100); m.step(10);
  ok('after a rematch the spectator follows the new game', w.spec.getX().runSeeds.s1 === m.host.getX().runSeeds.s1 && w.spec.getX().runSeeds.s2 === m.host.getX().runSeeds.s2);
  for (let i = 0; i < 40; i++) w.spec.tick(STEP);
  ok('and plays it from the start', w.spec.getX().simStep > 0 && w.spec.getX().simStep <= m.host.getX().simStep);
}
// ---- host closing ----
{
  const m = match(0); const w = m.addSpectator(); m.step(5);
  m.host.specCloseAll(); ok('closing ends the host side', m.host.specCount() === 0 && m.host.getSpecs().length === 0);
}
// ---- limits and safety ----
{
  const m = match(0); const ws = []; for (let i = 0; i < 6; i++) ws.push(m.addSpectator());
  ok('six is allowed', m.host.specCount() === 6);
  const extra = (() => { const hostEnd = { readyState: 'open', send() {}, close() { this.closed = true; } }; return { r: m.host.specAdd(hostEnd, null), hostEnd }; })();
  ok('a seventh is refused and closed', extra.r === null && extra.hostEnd.closed === true && m.host.specCount() === 6);
}
{
  // a spectator cannot make the host do anything
  const m = match(0); const w = m.addSpectator(); m.step(3); const s0 = m.host.getX().simStep, sc = board(m.host);
  ['{"t":"f","g":1,"s":0,"a":[1]}', '{"t":"start","g":9,"s1":1,"s2":2}', '{"t":"rematch"}', 'junk', '{"t":"bye"}'].forEach((x) => w.hostEnd.onmessage({ data: x }));
  m.step(3);
  ok('spectator messages are ignored (except leaving)', m.host.getX().simStep === s0 + 3 && m.host.getNet().gid === 1 && m.host.specCount() === 0);
}
// ---- the spectator rejects bad messages ----
{
  const s = run(); const ch = { readyState: 'open', send() {}, close() {} }; s.specAttach(ch);
  const send = (o) => ch.onmessage({ data: typeof o === 'string' ? o : JSON.stringify(o) });
  send({ t: 'sstart', g: 1, s1: 5, s2: 6, vs: { messy: 99, combo: 'x', attack: -5, help: '<b>' } });
  ok('start with strange options is cleaned', s.getX().replaying && s.getReplayLive().live && s.getX().runSeeds.s1 === 5);
  const inputs = () => s.getReplayLive().inputs.length;
  send({ t: 'sh', l: [[1, 1, 0], [2, 2, 3]] }); ok('good history accepted', inputs() === 2);
  const before = inputs();
  [{ t: 'sh', l: [[5, 3, 0]] }, { t: 'sh', l: [[5, 1, 9]] }, { t: 'sh', l: [[-1, 1, 0]] }, { t: 'sh', l: [[1.5, 1, 0]] }, { t: 'sh', l: 'x' }, { t: 'sh', l: Array(300).fill([9, 1, 0]) }, { t: 'sh', l: [[3, 1, 0], [2, 1, 0]] }, { t: 'sh', l: [[1, 1]] }, { t: 'sh', l: [['1', 1, 0]] }, { t: 'sh' }, 'x'.repeat(30000), '{', 'null', '[]'].forEach((x) => send(x));
  ok('bad history is ignored', inputs() === before);
  send({ t: 'sn', s: 50 }); ok('progress accepted', s.getReplayLive().known === 50);
  send({ t: 'sn', s: -3 }); send({ t: 'sn', s: 'a' }); send({ t: 'sn', s: 1e12 }); ok('bad progress ignored', s.getReplayLive().known === 50);
  send({ t: 'sn', s: 40 }); ok('progress never goes backwards', s.getReplayLive().known === 50);
  send({ t: 'sstart', g: 1, s1: -1, s2: 6 }); send({ t: 'sstart', g: 0, s1: 1, s2: 6 }); send({ t: 'sstart', g: 1, s1: 1.5, s2: 6 }); ok('bad start ignored', s.getX().runSeeds.s1 === 5);
  // the spectator waits when it has no more steps
  for (let i = 0; i < 200; i++) s.tick(STEP); ok('it waits at the edge of what the host has finished', s.getX().simStep === 50);
  send({ t: 'sn', s: 60 }); for (let i = 0; i < 200; i++) s.tick(STEP); ok('then continues when told', s.getX().simStep === 60);
  // leaving
  s.exitReplay(); ok('leaving the match returns to a normal game', !s.getX().replaying && s.getState().mode === 'marathon' && s.getSpecWatch() === null);
  // nothing happens without watching
  const idle = run(); const c2 = { readyState: 'open', send() {}, close() {} }; idle.specOnMessage('{"t":"sstart","g":1,"s1":1,"s2":2}'); ok('messages are ignored when not watching', idle.getX().replaying === false);
}
// ---- codes ----
(async () => {
  const x = run(); let err = ''; try { await x.specHostCode(); } catch (e) { err = e.message; } ok('host must be connected first', /Connect with your opponent/.test(err));
  const y = run(); err = ''; try { await y.specHostAccept('junk'); } catch (e) { err = e.message; } ok('a bad reply code is refused', /not a reply code/.test(err));
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
