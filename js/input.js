// input.js: keyboard and gamepad controls, with our own key repeat (so the repeat speed is adjustable).
// Needs: settings.js, and main.js state (mode, g1, g2, paused, menuOpen...) when called.
const P1_KEYS = { a: 'left', d: 'right', w: 'rotate', s: 'down', ' ': 'drop', q: 'hold' };   // 2 Players: fixed keys
const P2_KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rotate', ArrowDown: 'down', Enter: 'drop', '/': 'hold' };
const REPEATING = new Set(['left', 'right', 'down']);   // actions that repeat while the key is held

let pressing = false;     // true while press() is calling perform(), so the cap stays lit for as long as the key is held
const held = {};        // key id -> { game, name, t }  (t = ms until the next repeat)
let capture = null;     // while rebinding in Settings: { action, slot }

function perform(game, name) {
  if (typeof keypadFlash === 'function' && !pressing) keypadFlash(game === g2 && mode === 'versus' ? '2' : '1', name);   // swipes, touch and anything else blink the cap
  if (paused || helpOpen || menuOpen || ended || replaying) return false;
  if (mode === 'online') return netLocal(name);   // online: your keys are sent, and played a few steps later on both screens
  if (typeof recordInput === 'function') recordInput(game, name);
  if (name === 'drop' && typeof rumble === 'function') rumble(0.4, 50);
  return game.act(name);
}

function releaseAll() { for (const id of Object.keys(held)) delete held[id]; if (typeof keypadClear === 'function') keypadClear(); }

// start holding: do the action now, and keep repeating it (after the delay) until released
function press(id, game, name, who) {
  if (mode === 'coop' && who && who !== coopTurn()) return;   // Co-op: only the player whose piece it is
  pressing = true; perform(game, name); pressing = false;
  if (typeof keypadDown === 'function' && !id.startsWith('kp')) keypadDown(id, mode === 'coop' ? String(who || 1) : game === g2 && mode === 'versus' ? '2' : '1', name);
  if (!REPEATING.has(name)) return;
  if (name === 'left' || name === 'right') {   // the newest direction wins
    for (const [k, h] of Object.entries(held)) if (h.game === game && (h.name === 'left' || h.name === 'right') && h.name !== name) delete held[k];
  }
  held[id] = { game, name, t: settings.das, who };
}
function release(id) { delete held[id]; if (typeof keypadUp === 'function') keypadUp(id); }

// called once per game step with the step length in ms
function advanceHeld(dt) {
  for (const h of Object.values(held)) {
    if (mode === 'coop' && h.who && h.who !== coopTurn()) continue;   // not your piece now
    h.t -= dt;
    let guard = 0;
    while (h.t <= 0 && guard++ < 60) {
      perform(h.game, h.name);
      h.t += h.name === 'down' ? settings.sds : settings.arr;
    }
  }
}

function resolveKey(k) {   // which board and action does this key control?
  if (mode === 'coop') { const c = coopKey(k); return c ? [g1, c.action, c.who] : null; }
  if (mode === 'versus') {
    if (P1_KEYS[k]) return [g1, P1_KEYS[k]];
    if (P2_KEYS[k]) return [g2, P2_KEYS[k]];
    return null;
  }
  return keyMap[k] ? [g1, keyMap[k]] : null;
}

function keydown(e) {
  if (viewClassic) return;                                  // the classic game handles its own keys
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;   // typing a name (or using a slider)
  const k = normKey(e.key);
  if (capture) { e.preventDefault(); finishCapture(k); return; }
  if (e.repeat) { if (resolveKey(k) || k === ' ' || k.startsWith('Arrow')) e.preventDefault(); return; }   // we do our own repeat
  if (k === 'Escape') { onEscape(); return; }
  if (menuOpen) { if (k === 'p' && menuPanel === 'pause') resume(); return; }
  if (k === 't') { setTheme(THEMES[(THEMES.indexOf(document.body.dataset.theme) + 1) % THEMES.length]); return; }
  if (k === 'm') { setMuted(!muted); return; }
  if (k === 'u') { toggleMusic(); return; }
  if (k === 'h' || k === '?') { setHelp(!helpOpen); return; }
  if (helpOpen) { if (k === 'Enter') setHelp(false); return; }
  if (k === 'r') { restart(); return; }
  if (k === 'p') { togglePause(); return; }
  if (mode === 'puzzle' && (k === 'n' || k === 'b')) { stepPuzzle(k === 'n' ? 1 : -1); return; }
  const r = resolveKey(k);
  if (!r) return;
  if (k.startsWith('Arrow') || k === ' ' || k === '/') e.preventDefault();
  press(k, r[0], r[1], r[2]);
}

function keyup(e) { release(normKey(e.key)); }

function onEscape() {
  if (capture) { capture = null; renderSettings(); return; }
  if (menuOpen) { if (menuPanel === 'pause') resume(); else closePanel(); return; }
  if (helpOpen) { setHelp(false); return; }
  if (!ended && !replaying) togglePause();   // Esc opens the pause menu
}

// ---------- gamepad ----------
// d-pad / left stick move, A or B rotate, X/Y/bumpers hold, up or triggers hard drop, Start pause menu, Back restart.
// Rebindable in Settings > Gamepad (js/gamepad.js): padMap says which buttons do each action.
const PAD_DEFAULT_MAP = { left: [14], right: [15], down: [13], drop: [12, 6, 7], rotate: [0, 1], hold: [2, 3, 4, 5] };
const PAD_BUTTONS = {};   // button index -> action, rebuilt from padMap
function rebuildPadButtons(map) { Object.keys(PAD_BUTTONS).forEach((k) => delete PAD_BUTTONS[k]); for (const a of Object.keys(map)) for (const b of map[a]) PAD_BUTTONS[b] = a; }
rebuildPadButtons(PAD_DEFAULT_MAP);
const padPrev = {};   // pad index -> Set of actions that were down last poll

function padActions(pad) {
  const now = new Set();
  pad.buttons.forEach((b, i) => { if (b && b.pressed && PAD_BUTTONS[i]) now.add(PAD_BUTTONS[i]); });
  const ax = pad.axes || [];
  if (ax[0] < -0.5) now.add('left');
  if (ax[0] > 0.5) now.add('right');
  if (ax[1] > 0.5) now.add('down');
  if (ax[1] < -0.5) now.add('rotate');
  if (pad.buttons[9] && pad.buttons[9].pressed) now.add('menu');
  if (pad.buttons[8] && pad.buttons[8].pressed) now.add('restart');
  return now;
}

function pollGamepads() {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : [];
  if (typeof padWatch === 'function') padWatch(pads);   // the mapping screen listens to every button
  if (typeof padCapturing === 'function' && padCapturing()) return;   // while choosing a button, the game ignores the pad
  pads.forEach((pad, i) => {
    if (!pad) return;
    const game = i === 0 ? g1 : (i === 1 && mode === 'versus' ? g2 : null);
    if (!game) return;
    const now = padActions(pad), before = padPrev[i] || new Set();
    for (const a of now) {
      if (before.has(a)) continue;
      if (a === 'menu') { if (menuOpen && menuPanel === 'pause') resume(); else if (!menuOpen) togglePause(); }
      else if (a === 'restart') { if (!menuOpen) restart(); }
      else press('pad' + i + ':' + a, game, a);
    }
    for (const a of before) if (!now.has(a)) release('pad' + i + ':' + a);
    padPrev[i] = now;
  });
}
