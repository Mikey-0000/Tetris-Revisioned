// net.js: online 2 Players, straight between two browsers (WebRTC data channel, no game server).
//
// How it stays in sync ("delay lockstep"): both computers run BOTH boards with the same seeds. The only thing sent is
// each player's key presses. A key you press at step N is played at step N+NET_DELAY on both screens, which gives the
// message time to arrive. A step only runs once the other player's keys for it have arrived (otherwise it waits).
// Because the game is deterministic (see replay.js), both screens always show the same game. Garbage lines are part
// of the game itself, so nothing else needs sending.
//
// Connecting without a server: one player "hosts" and gets a code; the other pastes it and gets a reply code; the
// host pastes that back. (The codes are WebRTC session descriptions.)
// Needs: replay.js (REPLAY_ACTIONS, recordInput), main.js state.
const NET_DELAY = 6;                   // steps (6 / 60 s = 0.1 s) between pressing a key and the key taking effect
const NET_MAX_ACTIONS = 24;            // most key presses accepted in one step from the other side
let net = null;                        // { role: 'host'|'guest', ch, gid, open, local, ownIn, peerIn, peerCount }
let rtc = null;                        // { pc } while connecting

const netIsGuest = () => !!net && net.role === 'guest';
function netSay(text, bad) { const e = $('netStatus'); if (e) { e.textContent = text; e.classList.toggle('bad', !!bad); } }

// ----- game state per match -----
function netFresh() { net.local = []; net.ownIn = {}; net.peerIn = {}; net.peerCount = 0; }
function netReset(inOnlineMode) {   // startMode calls this every time a game starts
  if (!inOnlineMode) { if (net) netClose(); return; }
  if (net) netFresh();
}
function netCanStep() {   // can the next step run? (the other player's keys for it must have arrived)
  if (!net || !net.open) return false;
  return net.peerCount >= simStep - NET_DELAY + 1;
}
function netLocal(name) {   // a key press of yours: send it, it plays NET_DELAY steps from now
  const a = REPLAY_ACTIONS.indexOf(name);
  if (!net || !net.open || a < 0 || ended) return false;
  net.local.push(a);
  return true;
}
function netPlay(game, a) {
  const name = REPLAY_ACTIONS[a];
  if (typeof recordInput === 'function') recordInput(game, name);
  game.act(name);
}
function netStep() {   // at the start of every step: send this step's keys, then play the keys that are due
  const mine = net.local.splice(0);
  net.ownIn[simStep + NET_DELAY] = mine;
  netSend({ t: 'f', g: net.gid, s: simStep, a: mine });
  const own = net.ownIn[simStep] || [], peer = net.peerIn[simStep] || [];
  delete net.ownIn[simStep]; delete net.peerIn[simStep];
  const host = net.role === 'host';
  (host ? own : peer).forEach((a) => netPlay(g1, a));    // always the host's keys first, so both screens agree
  (host ? peer : own).forEach((a) => netPlay(g2, a));
}

// ----- messages -----
function netSend(o) { try { net.ch.send(JSON.stringify(o)); } catch (e) { netLost(); } }
const isInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
function netOnMessage(text) {   // anything from the other computer is untrusted: check it before use
  if (!net || typeof text !== 'string' || text.length > 2000) return;
  let m;
  try { m = JSON.parse(text); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'f') {
    if (m.g !== net.gid || !isInt(m.s, 0, 1e7) || !Array.isArray(m.a) || m.a.length > NET_MAX_ACTIONS) return;
    if (!m.a.every((a) => isInt(a, 0, REPLAY_ACTIONS.length - 1))) return;
    if (m.s !== net.peerCount) return;   // frames come in order; anything else is ignored
    net.peerIn[m.s + NET_DELAY] = m.a;
    net.peerCount = m.s + 1;
  } else if (m.t === 'start' && net.role === 'guest') {
    if (isInt(m.g, 1, 1e9) && isInt(m.s1, 0, 4294967295) && isInt(m.s2, 0, 4294967295)) netBegin(m.g, m.s1, m.s2, cleanVs(m.vs));
  } else if (m.t === 'rematch' && net.role === 'host') netStartGame();
}
function netBegin(gid, s1, s2, vs) {
  net.gid = gid; net.game = { g: gid, s1, s2, vs };
  hidePanel(); paused = false; appEl.classList.remove('paused');
  startMode('online', { s1, s2, vs });
}
function netStartGame() {   // host: a new match (also a rematch)
  if (!net || net.role !== 'host' || !net.open) return;
  const gid = net.gid + 1, s1 = newSeed(), s2 = newSeed();
  net.gid = gid;
  const vs = cleanVs(vsOpts);   // the host's options rule the match (both screens must play the same game)
  netSend({ t: 'start', g: gid, s1, s2, vs });
  netBegin(gid, s1, s2, vs);
  if (typeof specStartAll === 'function') specStartAll();   // spectators follow the new match
}
function netRematch() {
  if (!net || !net.open) { openPanel('net'); return; }
  if (net.role === 'host') netStartGame(); else netSend({ t: 'rematch' });
}
function netLost() {
  if (!net || !net.open) return;
  net.open = false;
  netSay('The connection was closed.', true);
  if (mode === 'online' && !ended && !replaying) {
    ended = true;
    $('overTitle').textContent = 'Opponent left';
    $('overMsg').textContent = 'The connection was closed. Open "Online 2P" to connect again.';
    $('again').textContent = 'Play solo';
    nameForm.classList.add('hidden');
    ['sendWorld', 'raceBest', 'shareReplay', 'shareDaily', 'saveReplay'].forEach((id) => $(id).classList.add('hidden'));
    overEl.classList.add('show');
  }
}
function netClose() {
  if (typeof specCloseAll === 'function') specCloseAll();
  const n = net; net = null;
  if (n && n.open) { try { n.ch.send(JSON.stringify({ t: 'bye' })); } catch (e) { /* ignore */ } }
  if (n) { try { n.ch.close(); } catch (e) { /* ignore */ } }
  if (rtc) { try { rtc.pc.close(); } catch (e) { /* ignore */ } rtc = null; }
}
// Use a connected channel (anything with send / close / onmessage / onclose). Host: starts the match. Guest: waits for it.
function netAttach(ch, role) {
  net = { role, ch, gid: 0, open: true, local: [], ownIn: {}, peerIn: {}, peerCount: 0 };
  ch.onmessage = (e) => netOnMessage(e && typeof e === 'object' && 'data' in e ? e.data : e);
  ch.onclose = () => { if (net && net.ch === ch) netLost(); };
  netSay(role === 'host' ? 'Connected! Starting…' : 'Connected! Waiting for the host to start…');
  setTimeout(netShowRoute, 1500);
  if (role === 'host') netStartGame();
}

// ----- WebRTC set-up (copy / paste codes) -----
// A free STUN server helps two home networks find each other. If your network blocks direct connections, add a TURN
// server (a relay) under "Advanced" in the Online 2P panel; it is saved in this browser only.
const ICE_KEY = 'tetris-ice';
function cleanIce(o) {
  o = o && typeof o === 'object' ? o : {};
  const url = typeof o.url === 'string' && /^turns?:[A-Za-z0-9.\-]+(:\d{1,5})?(\?transport=(udp|tcp))?$/.test(o.url.trim()) ? o.url.trim() : '';
  const s = (v) => (typeof v === 'string' ? v.slice(0, 200) : '');
  return url ? { url, user: s(o.user), cred: s(o.cred) } : { url: '', user: '', cred: '' };
}
function loadIce() { try { return cleanIce(JSON.parse(store.get(ICE_KEY) || '{}')); } catch (e) { return cleanIce(null); } }
function rtcConfig() {
  const ice = loadIce(), servers = [{ urls: 'stun:stun.l.google.com:19302' }];
  if (ice.url) servers.push({ urls: ice.url, username: ice.user, credential: ice.cred });
  return { iceServers: servers };
}
function packDesc(d) { return btoa(JSON.stringify({ t: d.type, s: d.sdp })); }
function unpackDesc(text, type) {
  try {
    const o = JSON.parse(atob(String(text).replace(/\s+/g, '')));
    if (o && o.t === type && typeof o.s === 'string' && o.s.startsWith('v=0') && o.s.length < 30000) return { type, sdp: o.s };
  } catch (e) { /* not a code */ }
  return null;
}
function waitIce(pc) {   // wait until the connection details (candidates) are in the code
  return new Promise((done) => {
    if (pc.iceGatheringState === 'complete') { done(); return; }
    const t = setTimeout(done, 5000);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
  });
}
function rtcNew(role) {
  if (typeof RTCPeerConnection === 'undefined') throw new Error('This browser has no WebRTC.');
  netClose();
  const pc = new RTCPeerConnection(rtcConfig());
  rtc = { pc, role };
  pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') netSay('Could not connect. Check the codes, or try again (some networks block direct connections).', true); });
  return pc;
}
function rtcWire(ch, role) {
  const open = () => { if (ch.readyState === 'open' && !(net && net.ch === ch)) netAttach(ch, role); };
  ch.addEventListener('open', open); open();
}
async function netHost() {   // returns the code to send to your friend
  const pc = rtcNew('host');
  rtcWire(pc.createDataChannel('tetris'), 'host');
  await pc.setLocalDescription(await pc.createOffer());
  await waitIce(pc);
  return packDesc(pc.localDescription);
}
async function netAccept(answerText) {   // host: the reply code from your friend
  const d = unpackDesc(answerText, 'answer');
  if (!d || !rtc || rtc.role !== 'host') throw new Error('That is not a reply code.');
  await rtc.pc.setRemoteDescription(d);
}
async function netJoin(offerText) {   // returns the reply code to send back
  const d = unpackDesc(offerText, 'offer');
  if (!d) throw new Error('That is not a host code.');
  const pc = rtcNew('guest');
  pc.addEventListener('datachannel', (e) => rtcWire(e.channel, 'guest'));
  await pc.setRemoteDescription(d);
  await pc.setLocalDescription(await pc.createAnswer());
  await waitIce(pc);
  return packDesc(pc.localDescription);
}
// ----- connection checks (to see whether two different networks will work) -----
// What kinds of addresses did the browser find? host = your own network, srflx = your public address (a STUN server answered), relay = a TURN server answered.
function describeProbe(types) {
  const t = types || {}, host = t.host | 0, srflx = t.srflx | 0, relay = t.relay | 0;
  if (!host && !srflx && !relay) return { level: 'bad', text: 'No connection details found at all. WebRTC may be blocked in this browser (or by an extension).' };
  if (relay) return { level: 'good', text: 'Your relay (TURN) server answered. Online 2P should work between different networks, even strict ones.' };
  if (srflx) return { level: 'ok', text: 'Your public address was found, so Online 2P should work between most home networks. If it fails, add a TURN relay under Advanced.' };
  return { level: 'warn', text: 'Only your local address was found. Playing with someone on another network will probably fail; the same Wi-Fi works. Add a TURN relay under Advanced, or try another network.' };
}
async function netProbe(timeoutMs) {   // -> { host, srflx, relay } counts
  const out = { host: 0, srflx: 0, relay: 0 };
  if (typeof RTCPeerConnection === 'undefined') return out;
  const pc = new RTCPeerConnection(rtcConfig());
  pc.createDataChannel('probe');
  pc.addEventListener('icecandidate', (e) => { const c = e.candidate; if (c && c.type && c.type in out) out[c.type]++; });
  try {
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise((done) => {
      const t = setTimeout(done, timeoutMs || 6000);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
      if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); }
    });
  } catch (e) { /* report what we have */ }
  try { pc.close(); } catch (e) { /* ignore */ }
  return out;
}
// After connecting: is it direct, or going through a relay? stats = the RTCStatsReport (a Map)
function routeOf(stats) {
  if (!stats || typeof stats.forEach !== 'function') return 'unknown';
  let pair = null; const cands = {};
  stats.forEach((s) => { if (s.type === 'candidate-pair' && (s.nominated || s.selected) && s.state === 'succeeded') pair = s; if (s.type === 'local-candidate' || s.type === 'remote-candidate') cands[s.id] = s; });
  if (!pair) return 'unknown';
  const a = cands[pair.localCandidateId], b = cands[pair.remoteCandidateId];
  if ((a && a.candidateType === 'relay') || (b && b.candidateType === 'relay')) return 'relay';
  if ((a && a.candidateType === 'host') && (b && b.candidateType === 'host')) return 'same-network';
  return 'direct';
}
async function netShowRoute() {
  if (!rtc || !rtc.pc || !rtc.pc.getStats) return '';
  try {
    const r = routeOf(await rtc.pc.getStats());
    const label = { relay: 'through your relay server', 'same-network': 'on the same network', direct: 'directly between your networks' }[r];
    if (label && $('netRoute')) $('netRoute').textContent = 'Connection: ' + label + '.';
    return r;
  } catch (e) { return 'unknown'; }
}
function bindNet() {
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const fail = (e) => netSay(e && e.message ? e.message : 'Something went wrong.', true);
  $('btnNet').addEventListener('click', (e) => { openPanel('net'); e.currentTarget.blur(); });
  $('netHost').addEventListener('click', async () => {
    show('netHostBox', true); show('netJoinBox', false); netSay('Making your code…');
    try { $('netOffer').value = await netHost(); netSay('Send the code to your friend, then paste their reply below.'); } catch (e) { fail(e); }
  });
  $('netJoin').addEventListener('click', () => { show('netHostBox', false); show('netJoinBox', true); netSay('Paste the code your friend sent you.'); });
  $('netConnect').addEventListener('click', async () => { try { netSay('Connecting…'); await netAccept($('netAnswerIn').value); } catch (e) { fail(e); } });
  $('netMakeAnswer').addEventListener('click', async () => {
    try { netSay('Making your reply…'); $('netAnswer').value = await netJoin($('netOfferIn').value); netSay('Send this reply back to the host. The game starts by itself.'); } catch (e) { fail(e); }
  });
  [['netCopyOffer', 'netOffer'], ['netCopyAnswer', 'netAnswer']].forEach(([b, t]) => $(b).addEventListener('click', () => copyText($(t).value, null).then((ok) => netSay(ok ? 'Copied ✓' : 'Select the code and copy it by hand.'))));
  $('netTest').addEventListener('click', async () => {
    $('netTestMsg').textContent = 'Checking… (a few seconds)'; $('netTestMsg').classList.remove('bad');
    const d = describeProbe(await netProbe());
    $('netTestMsg').textContent = d.text; $('netTestMsg').classList.toggle('bad', d.level === 'bad' || d.level === 'warn');
  });
  $('netClose').addEventListener('click', closePanel);
  $('iceSave').addEventListener('click', () => {
    const ice = cleanIce({ url: $('iceUrl').value, user: $('iceUser').value, cred: $('iceCred').value });
    store.set(ICE_KEY, JSON.stringify(ice));
    netSay(ice.url ? 'Relay server saved. Use it before making a new code.' : 'Not saved: the address should look like turn:relay.example.com:3478', !ice.url);
  });
}
PANEL_HOOKS.net = () => { const ice = loadIce(); $('iceUrl').value = ice.url; $('iceUser').value = ice.user; $('iceCred').value = ice.cred;
   if (!net) netSay(typeof RTCPeerConnection === 'undefined' ? 'This browser has no WebRTC, so online play will not work.' : 'One of you hosts, the other joins.', typeof RTCPeerConnection === 'undefined'); };
