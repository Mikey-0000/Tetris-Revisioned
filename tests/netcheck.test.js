// netcheck.test.js: the connection checks in the Online 2P panel (with a pretend RTCPeerConnection).
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
(async () => {
  const t = run();
  const d = (x) => t.describeProbe(x);
  ok('probe: nothing found = blocked', d({}).level === 'bad' && d(null).level === 'bad' && d({ host: 0, srflx: 0, relay: 0 }).level === 'bad');
  ok('probe: only local = warning about other networks', d({ host: 2 }).level === 'warn' && /another network/.test(d({ host: 2 }).text));
  ok('probe: public address = ok', d({ host: 1, srflx: 1 }).level === 'ok');
  ok('probe: relay = good', d({ host: 1, srflx: 1, relay: 1 }).level === 'good' && d({ relay: 1 }).level === 'good');
  // routeOf with a fake stats report
  const rep = (a, b, extra) => { const m = new Map(); m.set('p', Object.assign({ type: 'candidate-pair', nominated: true, state: 'succeeded', localCandidateId: 'l', remoteCandidateId: 'r' }, extra)); m.set('l', { id: 'l', type: 'local-candidate', candidateType: a }); m.set('r', { id: 'r', type: 'remote-candidate', candidateType: b }); return m; };
  ok('route: relay on either side', t.routeOf(rep('relay', 'srflx')) === 'relay' && t.routeOf(rep('host', 'relay')) === 'relay');
  ok('route: both local = same network', t.routeOf(rep('host', 'host')) === 'same-network');
  ok('route: otherwise direct', t.routeOf(rep('srflx', 'host')) === 'direct' && t.routeOf(rep('srflx', 'srflx')) === 'direct' && t.routeOf(rep('prflx', 'srflx')) === 'direct');
  ok('route: unnominated or failed pair = unknown', t.routeOf(rep('host', 'host', { nominated: false })) === 'unknown' && t.routeOf(rep('host', 'host', { state: 'failed' })) === 'unknown');
  ok('route: junk = unknown', t.routeOf(null) === 'unknown' && t.routeOf({}) === 'unknown' && t.routeOf(new Map()) === 'unknown' && t.routeOf('x') === 'unknown');
  // the probe counts candidate types
  const mk = (cands, hang) => class FakePC {
    constructor(cfg) { FakePC.cfg = cfg; this.L = {}; this.iceGatheringState = 'new'; }
    createDataChannel() {} addEventListener(n, f) { this.L[n] = f; }
    async createOffer() { return { type: 'offer', sdp: 'v=0' }; }
    async setLocalDescription() { if (hang) return; setTimeout(() => { cands.forEach((c) => this.L.icecandidate && this.L.icecandidate({ candidate: { type: c } })); this.L.icecandidate && this.L.icecandidate({ candidate: null }); this.iceGatheringState = 'complete'; this.L.icegatheringstatechange && this.L.icegatheringstatechange(); }, 1); }
    close() { FakePC.closed = true; }
  };
  const run2 = (cands, hang) => { const x = run(); const PC = mk(cands, hang); x.ctx.RTCPeerConnection = PC; x.ctx.setTimeout = setTimeout; x.ctx.clearTimeout = clearTimeout; return { x, PC }; };
  let r = run2(['host', 'srflx', 'srflx', 'relay']); let out = await r.x.netProbe(500);
  ok('probe counts types', out.host === 1 && out.srflx === 2 && out.relay === 1 && r.PC.closed === true);
  r = run2(['host']); out = await r.x.netProbe(500); ok('probe: only host', out.host === 1 && out.srflx === 0 && d(out).level === 'warn');
  r = run2([], true); const t0 = Date.now(); out = await r.x.netProbe(80); ok('probe: gives up after the timeout', Date.now() - t0 < 1500 && out.host === 0);
  r = run2(['weird', 'host']); out = await r.x.netProbe(500); ok('probe: ignores unknown types', out.host === 1 && Object.keys(out).length === 3);
  const none = run(); delete none.ctx.RTCPeerConnection; out = await none.netProbe(50); ok('probe: no WebRTC at all', out.host === 0 && d(out).level === 'bad');
  // the probe uses your relay setting
  r = run2(['host']); r.x.st['tetris-ice'] = JSON.stringify({ url: 'turn:relay.example.com:3478', user: 'u', cred: 'c' }); await r.x.netProbe(300);
  ok('probe uses the saved relay', r.PC.cfg.iceServers.some((s) => s.urls === 'turn:relay.example.com:3478'));
  // the button
  const b = run2(['host', 'srflx']); b.x.openPanel('net'); b.x.els.netTest.L.click(); await new Promise((res) => setTimeout(res, 100));
  ok('the button shows a verdict', /public address/.test(b.x.els.netTestMsg.textContent));
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
