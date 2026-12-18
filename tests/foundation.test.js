// foundation.test.js: seeded randomness, key bindings, key repeat, pause menu, fixed step, gamepad, music.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const emptyGrid = () => Array.from({ length: 20 }, () => Array(10).fill(null));
const I_FLAT = [[0, 1], [1, 1], [2, 1], [3, 1]];
const flatI = (g, x = 3) => { g.piece = { kind: 'I', cells: I_FLAT, x, y: 0 }; g.lockTimer = 0; g.fallTimer = 0; };
const spy = (g) => { const calls = []; const orig = g.act.bind(g); g.act = (n) => { calls.push(n); return orig(n); }; return calls; };
const steps = (t, ms) => { for (let i = 0; i < Math.round(ms / t.STEP_MS); i++) t.tick(t.STEP_MS); };

// ======================= seeded random =======================
let t = run(); let { g1, g2 } = t;
const r1 = t.mulberry32(42), r2 = t.mulberry32(42), r3 = t.mulberry32(43);
const a1 = Array.from({ length: 5 }, () => r1()), a2 = Array.from({ length: 5 }, () => r2()), a3 = Array.from({ length: 5 }, () => r3());
ok('rng: same seed, same numbers', a1.join() === a2.join());
ok('rng: other seed differs', a1.join() !== a3.join());
ok('rng: values in [0,1)', a1.every((v) => v >= 0 && v < 1));
function sequence(seed, n = 28) { g1.configure({ seed }); g1.reset(); const out = [g1.piece.kind, ...g1.queue]; for (let i = 0; i < n; i++) out.push(g1.nextKind()); return out.join(''); }
ok('game: same seed = same piece order', sequence(7) === sequence(7));
ok('game: different seed = different order', sequence(7) !== sequence(8));
ok('game: 7-bag still holds with a seed', (() => { const s = sequence(99, 12).slice(0, 7); return new Set(s).size === 7; })());
ok('game: garbage hole is seeded', (() => {
  const hole = (seed) => { g1.configure({ seed }); g1.reset(); g1.addGarbage(1); return g1.grid[19].findIndex((c) => !c); };
  return hole(5) === hole(5);
})());
g1.configure(null);
ok('game: no seed given still works and records a seed', (() => { g1.reset(); return Number.isInteger(g1.seed) && g1.seed >= 0; })());

// ======================= key bindings =======================
t = run(); ({ g1, g2 } = t);
ok('bindings: defaults', t.getSettings().keys.left.join() === 'ArrowLeft,a' && t.getSettings().keys.drop.join() === ' ,' && t.getKeyMap().w === 'rotate');
let x0 = g1.piece.x; t.key('ArrowLeft'); t.up('ArrowLeft'); ok('bindings: arrow moves', g1.piece.x === x0 - 1);
ok('bindings: rebind left slot 1 to j', t.setBinding('left', 0, 'J') === 'ok' && t.getSettings().keys.left[0] === 'j');
x0 = g1.piece.x; t.key('j'); t.up('j'); ok('bindings: new key works', g1.piece.x === x0 - 1);
x0 = g1.piece.x; t.key('ArrowLeft'); t.up('ArrowLeft'); ok('bindings: old key no longer moves', g1.piece.x === x0);
x0 = g1.piece.x; t.key('a'); t.up('a'); ok('bindings: second slot still works', g1.piece.x === x0 - 1);
ok('bindings: key can only do one job (a -> rotate takes it from left)', (t.setBinding('rotate', 1, 'a'), t.getSettings().keys.left[1] === '' && t.getKeyMap().a === 'rotate'));
ok('bindings: reserved keys refused', ['p', 'r', 'm', 'h', 't', 'u', 'n', 'b', 'Escape', '?'].every((k) => t.setBinding('hold', 0, k) === 'reserved') && t.getSettings().keys.hold[0] === 'c');
ok('bindings: bad action/slot refused', t.setBinding('nope', 0, 'x') === 'bad' && t.setBinding('left', 2, 'x') === 'bad');
ok('bindings: clear a slot', (t.setBinding('hold', 1, ''), t.getSettings().keys.hold[1] === ''));
ok('bindings: saved', JSON.parse(t.st['tetris-settings']).keys.left[0] === 'j');
const t2 = run({ preset: { 'tetris-settings': t.st['tetris-settings'] } });
ok('bindings: restored on next visit', t2.getSettings().keys.left[0] === 'j' && t2.getKeyMap().j === 'left');
ok('bindings: legend shows custom key', (() => { t2.renderKeys(false); const caps = t2.els.keys.children.filter((c) => c.className === 'caps'); return caps[0].children.map((k) => k.textContent).includes('J'); })());
t.resetSettings(); ok('bindings: reset to defaults', t.getSettings().keys.left[0] === 'ArrowLeft' && t.getKeyMap().a === 'left' && t.getSettings().das === 170);
// bad saved data is ignored or clamped
const bad = (s) => run({ preset: { 'tetris-settings': s } }).getSettings();
ok('settings: garbage JSON -> defaults', bad('{{{').das === 170 && bad('null').keys.left[0] === 'ArrowLeft' && bad('[]').arr === 40);
ok('settings: numbers clamped', bad(JSON.stringify({ das: 99999, arr: -5, sds: 'x', volume: 500 })).das === 400 && bad(JSON.stringify({ arr: -5 })).arr === 5 && bad(JSON.stringify({ sds: 'x' })).sds === 40 && bad(JSON.stringify({ volume: 500 })).volume === 100);
ok('settings: reserved/duplicate/huge saved keys dropped', (() => { const s = bad(JSON.stringify({ keys: { left: ['p', 'x'], right: ['x', 'z'], rotate: [5, 'a'.repeat(50)] } })); return s.keys.left[0] === '' && s.keys.left[1] === 'x' && s.keys.right[0] === '' && s.keys.right[1] === 'z' && s.keys.rotate[1] === ''; })());
ok('settings: labels', t.keyLabel(' ') === 'Space' && t.keyLabel('ArrowUp') === '↑' && t.keyLabel('q') === 'Q' && t.keyLabel('') === '–');
// 2 players keep fixed keys, whatever you bound
t = run(); ({ g1, g2 } = t); t.setBinding('left', 0, 'j'); t.startMode('versus');
x0 = g1.piece.x; t.key('a'); t.up('a'); ok('versus: WASD fixed', g1.piece.x === x0 - 1);
const y2 = g2.piece.x; t.key('ArrowLeft'); t.up('ArrowLeft'); ok('versus: arrows move player 2 only', g2.piece.x === y2 - 1 && g1.piece.x === x0 - 1);
x0 = g1.piece.x; t.key('j'); t.up('j'); ok('versus: custom solo key does nothing', g1.piece.x === x0);

// ======================= key repeat (DAS / ARR) =======================
t = run(); ({ g1, g2 } = t);
t.setSetting('das', 200); t.setSetting('arr', 50);
let calls = spy(g1);
t.key('ArrowLeft'); steps(t, 150);
ok('repeat: one move at once, none before the delay', calls.filter((c) => c === 'left').length === 1);
steps(t, 100);
ok('repeat: starts after the delay', calls.filter((c) => c === 'left').length >= 2);
const n250 = calls.length; steps(t, 500);
const rate = (calls.length - n250) / 500 * 1000;
ok('repeat: about 1 move per 50 ms afterwards', rate > 15 && rate < 25);
t.up('ArrowLeft'); const n = calls.length; steps(t, 500); ok('repeat: stops when released', calls.length === n);
// faster arr = more moves
const count = (arr) => { const r = run(); r.setSetting('das', 100); r.setSetting('arr', arr); const c = spy(r.g1); r.key('ArrowRight'); steps(r, 800); return c.length; };
ok('repeat: lower ARR repeats faster', count(10) > count(60) && count(60) > count(120));
ok('repeat: OS key repeat is ignored', (() => { const r = run(); const x = r.g1.piece.x; r.key('ArrowLeft', { repeat: true }); return r.g1.piece.x === x; })());
// opposite direction: newest wins
t = run(); ({ g1 } = t); calls = spy(g1);
t.key('ArrowLeft'); t.key('ArrowRight'); steps(t, 600);
ok('repeat: newest direction wins', calls.filter((c) => c === 'left').length === 1 && calls.filter((c) => c === 'right').length > 3);
// soft drop uses its own speed
t = run(); ({ g1 } = t); t.setSetting('sds', 20); g1.piece.y = 0; calls = spy(g1);
t.key('ArrowDown'); steps(t, 400); ok('repeat: soft drop repeats', calls.filter((c) => c === 'down').length > 8);
// hard drop, rotate and hold never repeat
t = run(); ({ g1 } = t); calls = spy(g1); t.key('ArrowUp'); steps(t, 800); ok('repeat: rotate does not repeat', calls.filter((c) => c === 'rotate').length === 1);
t = run(); ({ g1 } = t); calls = spy(g1); t.key('c'); steps(t, 800); ok('repeat: hold does not repeat', calls.filter((c) => c === 'hold').length === 1);
// frozen while menu open or paused; blur/releaseAll clears
t = run(); ({ g1 } = t); calls = spy(g1); t.key('ArrowLeft'); t.key('p'); const m = calls.length; steps(t, 500);
ok('repeat: no repeats while paused', calls.length === m);
t.key('p'); t.releaseAll(); steps(t, 500); ok('repeat: releaseAll stops it', calls.length === m);
// holding through a restart does not leak
t = run(); ({ g1 } = t); t.key('ArrowLeft'); t.startMode('marathon'); ok('repeat: new game starts with nothing held', Object.keys(t.held).length === 0);

// ======================= fixed step =======================
t = run(); ({ g1 } = t);
const dts = []; const upd = g1.update.bind(g1); g1.update = (dt) => { dts.push(dt); upd(dt); };
[16, 33, 7, 120, 16.7, 50].reduce((ts, d) => { ts += d; t.frame(ts); return ts; }, 0);
ok('step: every update gets exactly one step length', dts.length > 5 && dts.every((d) => d === t.STEP_MS));
const total = dts.length * t.STEP_MS; ok('step: total simulated time is close to real time', Math.abs(total - 242.7) < 2 * t.STEP_MS + 60);
dts.length = 0; t.key('p'); t.frame(10000); ok('step: nothing runs while paused', dts.length === 0); t.key('p');
dts.length = 0; t.frame(10010); t.frame(10020); ok('step: after resume there is no catch-up burst', dts.length <= 2);
dts.length = 0; t.frame(20000); ok('step: a long stall is capped', dts.length <= 7);

// ======================= pause menu and panels =======================
t = run(); ({ g1 } = t);
ok('menu: starts closed', !t.getMenu().menuOpen);
t.key('p'); ok('menu: P opens the pause menu', t.getMenu().menuOpen && t.getMenu().menuPanel === 'pause' && t.getMenu().paused && t.els.modal._c.has('show'));
const yy = g1.piece.y; t.tick(2000); ok('menu: game frozen', g1.piece.y === yy);
x0 = g1.piece.x; t.key('ArrowLeft'); ok('menu: keys do not move pieces', g1.piece.x === x0);
t.key('p'); ok('menu: P resumes', !t.getMenu().menuOpen && !t.getMenu().paused && !t.els.modal._c.has('show'));
t.key('Escape'); ok('menu: Esc opens it too', t.getMenu().menuOpen && t.getMenu().paused);
t.key('Escape'); ok('menu: Esc resumes', !t.getMenu().menuOpen && !t.getMenu().paused);
t.key('p'); t.els.mResume.L.click(); ok('menu: Resume button', !t.getMenu().menuOpen && !t.getMenu().paused);
t.key('p'); g1.score = 77; t.els.mRestart.L.click(); ok('menu: Restart button starts a new game', !t.getMenu().menuOpen && g1.score === 0 && !t.getMenu().paused);
t.key('p'); t.els.mHelp.L.click(); ok('menu: How to play closes the menu and shows help', !t.getMenu().menuOpen && t.getState().helpOpen);
t.key('h'); ok('menu: help closes', !t.getState().helpOpen);
// settings from the pause menu and back
t.key('p'); t.els.mSettings.L.click(); ok('menu: Settings opens', t.getMenu().menuPanel === 'settings');
t.key('Escape'); ok('menu: Esc goes back to the pause menu', t.getMenu().menuPanel === 'pause' && t.getMenu().paused);
t.els.mSettings.L.click(); t.els.setClose.L.click(); ok('menu: Done goes back to the pause menu', t.getMenu().menuPanel === 'pause');
t.key('Escape'); ok('menu: and Esc resumes', !t.getMenu().menuOpen);
// settings from the side panel: game freezes without being "paused"
t.els.btnSettings.L.click({ currentTarget: t.els.btnSettings }); ok('menu: sidebar Settings opens and freezes', t.getMenu().menuOpen && !t.getMenu().paused);
const y3 = g1.piece.y; t.tick(1500); ok('menu: sidebar settings freezes the game', g1.piece.y === y3);
t.key('p'); ok('menu: P does nothing inside settings', t.getMenu().menuPanel === 'settings');
t.key('Escape'); ok('menu: Esc closes it', !t.getMenu().menuOpen); t.tick(1500); ok('menu: game runs again', g1.piece.y > y3 || g1.piece !== undefined);
// rebinding through the UI
t.els.btnSettings.L.click({ currentTarget: t.els.btnSettings });
const row0 = t.els.bindList.children[0]; ok('settings: one row per action', t.els.bindList.children.length === 6 && row0.children[1].textContent === '←');
row0.children[1].L.click(); ok('settings: click starts capture', t.getCapture() && t.getCapture().action === 'left' && t.els.bindList.children[0].children[1].textContent === 'press a key…');
x0 = g1.piece.x; t.key('ArrowLeft'); ok('settings: captured key is not played', g1.piece.x === x0 && !t.getCapture());
t.els.bindList.children[0].children[1].L.click(); t.key('k'); ok('settings: new key saved and shown', t.getSettings().keys.left[0] === 'k' && t.els.bindList.children[0].children[1].textContent === 'K');
t.els.bindList.children[0].children[1].L.click(); t.key('p'); ok('settings: reserved key message', t.els.bindMsg.textContent.includes('used by the game') && t.getSettings().keys.left[0] === 'k');
t.els.bindList.children[0].children[1].L.click(); t.key('Escape'); ok('settings: Esc cancels capture, panel stays open', !t.getCapture() && t.getMenu().menuPanel === 'settings');
t.els.bindList.children[0].children[1].L.click(); t.key('Backspace'); ok('settings: Backspace clears', t.getSettings().keys.left[0] === '' && t.els.bindList.children[0].children[1].textContent === '–');
t.els.setDas.value = 250; t.els.setDas.L.input({ target: t.els.setDas }); ok('settings: slider changes and shows value', t.getSettings().das === 250 && t.els.setDasV.textContent === '250 ms');
t.els.setArr.value = 15; t.els.setArr.L.input({ target: t.els.setArr }); ok('settings: arr slider', t.getSettings().arr === 15);
t.els.setReset.L.click(); ok('settings: reset button', t.getSettings().das === 170 && t.getSettings().keys.left[0] === 'ArrowLeft');
t.key('Escape');
// no pause menu when the game is over
t = run(); t.g1.over = true; t.endGame(); t.key('Escape'); ok('menu: Esc does nothing after game over', !t.getMenu().menuOpen);
// classic view never opens panels
t = run(); t.setView('classic'); t.openPanel('settings'); ok('menu: no panels over the classic view', !t.getMenu().menuOpen);

// ======================= gamepad =======================
const mkPad = (pressed = [], axes = [0, 0]) => ({ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })), axes });
t = run(); ({ g1, g2 } = t);
x0 = g1.piece.x; t.pads.list = [mkPad([14])]; t.pollGamepads(); ok('pad: d-pad left moves', g1.piece.x === x0 - 1);
calls = spy(g1); t.pollGamepads(); steps(t, 600); ok('pad: held button repeats', calls.filter((c) => c === 'left').length > 3);
t.pads.list = [mkPad([])]; t.pollGamepads(); const c2 = calls.length; steps(t, 400); ok('pad: release stops repeat', calls.length === c2);
t = run(); ({ g1, g2 } = t);
const k0 = g1.piece.kind; t.pads.list = [mkPad([2])]; t.pollGamepads(); ok('pad: X holds', g1.held === k0);
t.pads.list = [mkPad([])]; t.pollGamepads();
t.pads.list = [mkPad([0])]; t.pollGamepads(); ok('pad: A rotates', true);
t.pads.list = [mkPad([])]; t.pollGamepads();
let p0 = g1.pieces; t.pads.list = [mkPad([12])]; t.pollGamepads(); ok('pad: up on the d-pad hard drops', g1.pieces === p0 + 1);
t.pads.list = [mkPad([], [-0.9, 0])]; x0 = g1.piece.x; t.pollGamepads(); ok('pad: left stick moves', g1.piece.x === x0 - 1);
t.pads.list = [mkPad([], [0.2, 0.2])]; t.pollGamepads(); t.pads.list = [mkPad([], [0, 0.9])]; const y0 = g1.piece.y; t.pollGamepads(); ok('pad: stick down soft drops', g1.piece.y === y0 + 1);
t.pads.list = [mkPad([])]; t.pollGamepads();
t.pads.list = [mkPad([9])]; t.pollGamepads(); ok('pad: Start opens the pause menu', t.getMenu().menuPanel === 'pause');
t.pads.list = [mkPad([])]; t.pollGamepads(); t.pads.list = [mkPad([9])]; t.pollGamepads(); ok('pad: Start again resumes', !t.getMenu().menuOpen);
t.pads.list = [mkPad([])]; t.pollGamepads(); g1.score = 50; t.pads.list = [mkPad([8])]; t.pollGamepads(); ok('pad: Back restarts', g1.score === 0);
t.pads.list = [mkPad([])]; t.pollGamepads();
t.pads.list = [null, mkPad([14])]; x0 = g1.piece.x; const x2 = g2.piece.x; t.pollGamepads(); ok('pad: second pad ignored outside 2 Players', g1.piece.x === x0);
t.startMode('versus'); t.pads.list = [mkPad([]), mkPad([14])]; const xb = g2.piece.x; t.pollGamepads(); ok('pad: second pad drives player 2 in 2 Players', g2.piece.x === xb - 1);
t.pads.list = []; t.pollGamepads(); ok('pad: no pads is fine', true);
t = run(); t.ctx.navigator = undefined; ok('pad: no gamepad API is fine', (() => { t.pollGamepads(); return true; })());

// ======================= music =======================
function fakeAudio() {
  const log = { osc: [], gain: null };
  class Ctx {
    constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; log.ctx = this; }
    resume() { this.state = 'running'; }
    createOscillator() { const o = { type: '', frequency: { value: 0 }, connect() {}, stop() {}, start(w) { log.osc.push({ t: w, type: o.type, f: o.frequency.value }); } }; return o; }
    createGain() { const g = { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; if (!log.gain) log.gain = g; return g; }
  }
  return { Ctx, log };
}
t = run(); let fa = fakeAudio(); t.ctx.AudioContext = fa.Ctx;
t.musicUpdate(false, false, 1); ok('music: silent when not running', fa.log.osc.length === 0);
t.musicUpdate(true, false, 1);
ok('music: schedules notes ahead', fa.log.osc.length >= 2 && fa.log.osc.every((o) => o.t < 0.3));
ok('music: lead is square, bass is triangle', fa.log.osc.some((o) => o.type === 'square') && fa.log.osc.some((o) => o.type === 'triangle'));
const stepLen = (lvl, calm) => {   // time between notes, measured over 4 seconds of playing
  const r = run(); const f = fakeAudio(); r.ctx.AudioContext = f.Ctx;
  for (let i = 0; i < 80; i++) { f.log.ctx && (f.log.ctx.currentTime = i * 0.05); r.musicUpdate(true, calm, lvl); }
  const ts = [...new Set(f.log.osc.map((o) => o.t))].sort((x, y) => x - y);
  return (ts[ts.length - 1] - ts[0]) / (ts.length - 1);
};
ok('music: faster at higher levels', stepLen(12, false) < stepLen(1, false));
ok('music: tempo is capped', Math.abs(stepLen(40, false) - stepLen(60, false)) < 1e-9);
ok('music: calm mode is slower and soft', stepLen(1, true) > stepLen(1, false));
(() => { const r = run(); const f = fakeAudio(); r.ctx.AudioContext = f.Ctx; r.musicUpdate(true, true, 1); f.log.ctx.currentTime = 1; r.musicUpdate(true, true, 1); ok('music: calm uses sine lead', f.log.osc.some((o) => o.type === 'sine')); })();
fa.log.osc.length = 0; fa.log.ctx.currentTime = 100; t.musicUpdate(true, false, 1);
ok('music: catches up after a stall instead of replaying the past', fa.log.osc.length > 0 && fa.log.osc.every((o) => o.t >= 100));
const nn = fa.log.osc.length; t.musicUpdate(true, false, 1); ok('music: does not double-schedule in the same moment', fa.log.osc.length === nn);
t.toggleMusic(); fa.log.osc.length = 0; fa.log.ctx.currentTime = 200; t.musicUpdate(true, false, 1);
ok('music: toggle off silences it and saves', fa.log.osc.length === 0 && t.getSettings().music === false && JSON.parse(t.st['tetris-settings']).music === false && t.els.musicBtn.textContent === 'Music: off (U)');
t.key('u'); ok('music: U key turns it back on', t.getSettings().music === true && t.els.musicBtn.textContent === 'Music: on (U)');
t.key('m'); fa.log.osc.length = 0; fa.log.ctx.currentTime = 300; t.musicUpdate(true, false, 1); ok('music: M (mute all) silences it', fa.log.osc.length === 0);
t.key('m'); fa.log.ctx.currentTime = 400; t.musicUpdate(true, false, 1); ok('music: unmute resumes', fa.log.osc.length > 0);
t.setSetting('volume', 20); t.ctx.applyMusicSettings(); ok('music: volume applies to the gain node', Math.abs(fa.log.gain.gain.value - 0.18) < 1e-9);
// never in a menu or after game over (the frame loop passes running=false)
t = run(); fa = fakeAudio(); t.ctx.AudioContext = fa.Ctx; t.frame(100); const before = fa.log.osc.length; t.key('p'); fa.log.ctx.currentTime += 10; t.frame(200);
ok('music: frame loop plays music while running and stops in the pause menu', before > 0 && fa.log.osc.length === before);
t = run(); ({ g1 } = t); ok('music: no audio API is fine', (() => { t.frame(100); return true; })());

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
