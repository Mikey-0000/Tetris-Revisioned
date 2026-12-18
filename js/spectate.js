// spectate.js: friends can WATCH an Online 2P match, live, read-only.
// The host adds a spectator by swapping codes (like a player does). The spectator's browser then plays the match as a live replay:
// it receives the seeds and every key press, runs the same deterministic game, and only runs steps the host has finished.
// The spectator cannot send anything that the host acts on. Needs: net.js (rtcConfig, waitIce, packDesc, unpackDesc), replay.js, main.js state.
const SPEC_MAX = 6;                    // spectators per match
const SPEC_CHUNK = 200;                // key presses per history message
const SPEC_MAX_TEXT = 20000;
let specs = [];                        // host: [{ ch, idx, pc }]  idx = how many recorded key presses it has been sent
let specPending = null;                // host: { pc } while waiting for a spectator's reply code
let specWatch = null;                  // spectator: { ch, pc } while watching

// ---------- host ----------
function specCount() { return specs.filter((s) => s.ch.readyState === 'open').length; }
async function specHostCode() {   // -> the code to send to the person who wants to watch
  if (!net || net.role !== 'host' || !net.open) throw new Error('Connect with your opponent first, then add spectators.');
  if (specCount() >= SPEC_MAX) throw new Error('That is the most spectators (' + SPEC_MAX + ').');
  if (typeof RTCPeerConnection === 'undefined') throw new Error('This browser has no WebRTC.');
  if (specPending) { try { specPending.pc.close(); } catch (e) { /* ignore */ } }
  const pc = new RTCPeerConnection(rtcConfig());
  const ch = pc.createDataChannel('spectate');
  specPending = { pc, ch };
  ch.addEventListener('open', () => specAdd(ch, pc));
  await pc.setLocalDescription(await pc.createOffer());
  await waitIce(pc);
  return packDesc(pc.localDescription);
}
async function specHostAccept(answerText) {
  const d = unpackDesc(answerText, 'answer');
  if (!d || !specPending) throw new Error('That is not a reply code from a spectator.');
  await specPending.pc.setRemoteDescription(d);
}
function specSend(sp, o) { try { sp.ch.send(JSON.stringify(o)); return true; } catch (e) { return false; } }
function specAdd(ch, pc) {
  if (!net || net.role !== 'host' || specCount() >= SPEC_MAX) { try { ch.close(); } catch (e) { /* ignore */ } return null; }
  const sp = { ch, pc, idx: 0 };
  ch.onmessage = (e) => { try { const m = JSON.parse(e.data); if (m && m.t === 'bye') specDrop(sp); } catch (err) { /* the host ignores everything else a spectator sends */ } };
  ch.onclose = () => specDrop(sp);
  specs.push(sp);
  specPending = null;
  specIntro(sp);
  specSay();
  return sp;
}
function specDrop(sp) { specs = specs.filter((s) => s !== sp); try { sp.ch.close(); } catch (e) { /* ignore */ } specSay(); }
function specSay() { const e = $('specCount'); if (e) e.textContent = specCount() ? specCount() + ' watching' : 'Nobody is watching yet.'; }
// tell a new spectator about the current match, send the key presses so far, then keep them up to date
function specIntro(sp) {
  if (!net || !net.game) return;   // no match yet: they get 'sstart' when it begins
  specSend(sp, { t: 'sstart', g: net.game.g, s1: net.game.s1, s2: net.game.s2, vs: net.game.vs });
  sp.idx = 0; specFlush(sp, true);
}
function specStartAll() {   // host: a match (or a rematch) just began
  specs.forEach((sp) => { specSend(sp, { t: 'sstart', g: net.game.g, s1: net.game.s1, s2: net.game.s2, vs: net.game.vs }); sp.idx = 0; });
}
function specFlush(sp, force) {   // send any recorded key presses the spectator does not have yet, and how far the match has got
  const list = recording ? recording.inputs : [];
  while (sp.idx < list.length) {
    const part = list.slice(sp.idx, sp.idx + SPEC_CHUNK);
    if (!specSend(sp, { t: 'sh', l: part })) return;
    sp.idx += part.length;
  }
  if (force || ended || simStep % 6 === 0 || sp.idx !== sp.sentIdx) { specSend(sp, { t: 'sn', s: simStep }); }
  sp.sentIdx = sp.idx;
}
function specBroadcast() {   // host: called after every step
  if (!specs.length || mode !== 'online') return;
  specs.forEach((sp) => { if (sp.ch.readyState === 'open') specFlush(sp, false); });
}
function specCloseAll() { specs.slice().forEach((sp) => { specSend(sp, { t: 'sbye' }); try { sp.ch.close(); } catch (e) { /* ignore */ } }); specs = []; specSay(); }

// ---------- spectator ----------
async function specJoinReply(offerText) {   // -> the reply code to send back to the host
  const d = unpackDesc(offerText, 'offer');
  if (!d) throw new Error('That is not a spectator code from the host.');
  if (typeof RTCPeerConnection === 'undefined') throw new Error('This browser has no WebRTC.');
  specLeave();
  const pc = new RTCPeerConnection(rtcConfig());
  specWatch = { pc, ch: null };
  pc.addEventListener('datachannel', (e) => {
    specWatch.ch = e.channel;
    e.channel.onmessage = (ev) => specOnMessage(ev.data);
    e.channel.onclose = () => specEnded('The match connection closed.');
  });
  await pc.setRemoteDescription(d);
  await pc.setLocalDescription(await pc.createAnswer());
  await waitIce(pc);
  return packDesc(pc.localDescription);
}
function specAttach(ch) {   // (tests) use any channel-like object
  specWatch = { pc: null, ch };
  ch.onmessage = (ev) => specOnMessage(ev && typeof ev === 'object' && 'data' in ev ? ev.data : ev);
  ch.onclose = () => specEnded('The match connection closed.');
}
const specInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const specEntry = (e) => Array.isArray(e) && e.length === 3 && specInt(e[0], 0, 1e7) && specInt(e[1], 1, 2) && specInt(e[2], 0, REPLAY_ACTIONS.length - 1);
function specOnMessage(text) {   // anything from the network is checked before use
  if (!specWatch || typeof text !== 'string' || text.length > SPEC_MAX_TEXT) return;
  let m; try { m = JSON.parse(text); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'sstart') {
    if (!specInt(m.g, 1, 1e9) || !specInt(m.s1, 0, 4294967295) || !specInt(m.s2, 0, 4294967295)) return;
    specBegin(m.s1, m.s2, cleanVs(m.vs));
  } else if (m.t === 'sh') {
    if (!replayData || !replayData.live || !Array.isArray(m.l) || m.l.length > SPEC_CHUNK || !m.l.every(specEntry)) return;
    let last = replayData.inputs.length ? replayData.inputs[replayData.inputs.length - 1][0] : 0;
    for (const e of m.l) { if (e[0] < last) return; last = e[0]; }   // key presses arrive in order
    m.l.forEach((e) => replayData.inputs.push([e[0], e[1], e[2]]));
  } else if (m.t === 'sn') {
    if (!replayData || !replayData.live || !specInt(m.s, 0, 1e7)) return;
    if (m.s > replayData.known) replayData.known = m.s;
  } else if (m.t === 'sbye') specEnded('The host closed the match.');
}
function specBegin(s1, s2, vs) {
  hidePanel(); paused = false; appEl.classList.remove('paused');
  replaying = true;
  replayData = { inputs: [], mode: 'online', from: 0, stop: 0, fast: false, live: true, known: 0 };
  replayPos = 0; replaySpeed = 1;
  startMode('online', { s1, s2, vs });
  g1.tag.textContent = 'PLAYER 1 (HOST) · WATCHING'; g2.tag.textContent = 'PLAYER 2';
  refreshReplayUI();
}
function specEnded(why) {
  if (!specWatch) return;
  const live = replayData && replayData.live;
  if (live && !ended) notice('Spectating', why);
}
function specLeave() {
  const w = specWatch; specWatch = null;
  if (w && w.ch) { try { w.ch.send(JSON.stringify({ t: 'bye' })); } catch (e) { /* ignore */ } try { w.ch.close(); } catch (e) { /* ignore */ } }
  if (w && w.pc) { try { w.pc.close(); } catch (e) { /* ignore */ } }
}
const specLive = () => !!(replaying && replayData && replayData.live);
function specStop() { specLeave(); }

function bindSpectate() {
  const fail = (id, e) => { $(id).textContent = e && e.message ? e.message : 'Something went wrong.'; $(id).classList.add('bad'); };
  const ok = (id, t) => { $(id).textContent = t; $(id).classList.remove('bad'); };
  $('specAdd').addEventListener('click', async () => {
    try { ok('specMsg', 'Making a code…'); $('specOffer').value = await specHostCode(); $('specHostBox').classList.remove('hidden'); ok('specMsg', 'Send this code to your spectator, then paste their reply below.'); } catch (e) { fail('specMsg', e); }
  });
  $('specConnect').addEventListener('click', async () => { try { await specHostAccept($('specAnswerIn').value); ok('specMsg', 'Connecting…'); } catch (e) { fail('specMsg', e); } });
  $('specCopyOffer').addEventListener('click', () => copyText($('specOffer').value, null).then((c) => ok('specMsg', c ? 'Copied ✓' : 'Select the code and copy it by hand.')));
  $('specJoin').addEventListener('click', async () => {
    try { ok('specJoinMsg', 'Making your reply…'); $('specReply').value = await specJoinReply($('specJoinIn').value); ok('specJoinMsg', 'Send this reply back to the host. The match appears by itself.'); } catch (e) { fail('specJoinMsg', e); }
  });
  PANEL_HOOKS.net = ((old) => () => { if (old) old(); specSay(); })(PANEL_HOOKS.net);
}
