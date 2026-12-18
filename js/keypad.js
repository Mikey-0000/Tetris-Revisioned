// keypad.js: an on-screen key pad that LIGHTS UP whenever you use a key (keyboard, gamepad, touch or mouse), and can be used as a control.
// It shows your real key bindings (WASD, arrows...). Drag it by its handle, make it bigger or smaller in Settings.
// Needs: input.js (press, release, perform), settings.js (settings, keyMap, keyLabel), main.js state.
const KEYPAD_KEY = 'tetris-keypad';
const KEYPAD_ACTIONS = ['rotate', 'left', 'down', 'right', 'drop', 'hold'];
const KEYPAD_ICON = { rotate: '⟳', left: '◀', down: '▼', right: '▶', drop: '⤓', hold: '⇄' };
const KEYPAD_FLASH_MS = 110;
const kpLit = {};                       // pad id ('1' or '2') -> { action: how many things hold it down }
const kpById = {};                      // key/pad id -> { pad, action }  (so releasing a key unlights the right cap)
const kpBoxes = {};                     // pad id -> the element
const kpCaps = {};                      // pad id -> { action: element }
let kpPos = loadKeypadPos();

function loadKeypadPos() {
  try { const o = JSON.parse(store.get(KEYPAD_KEY) || '{}'); return { x: Number.isFinite(o.x) ? o.x : null, y: Number.isFinite(o.y) ? o.y : null }; } catch (e) { return { x: null, y: null }; }
}
function keypadLabel(action, pad) {   // the key you actually press for this action (a letter first, so WASD shows as W A S D)
  const coop = mode === 'coop' ? (pad === '2' ? COOP_P2 : COOP_P1) : null;
  if (coop) return keyLabel(Object.keys(coop).find((k) => coop[k] === action));
  const list = pad === '2' ? { left: 'ArrowLeft', right: 'ArrowRight', rotate: 'ArrowUp', down: 'ArrowDown', drop: 'Enter', hold: '/' }
    : null;
  if (list) return keyLabel(list[action]);
  const slots = (settings.keys && settings.keys[action]) || [];
  const k = slots.find((s) => s && s.length === 1 && s !== ' ') || slots.find((s) => s) || '';
  return keyLabel(k);
}
function keypadSet(pad, action, on) {   // light or unlight a cap (counts, so two keys for one action don't fight)
  const m = kpLit[pad] || (kpLit[pad] = {});
  m[action] = Math.max(0, (m[action] || 0) + (on ? 1 : -1));
  const cap = kpCaps[pad] && kpCaps[pad][action];
  if (cap) cap.classList.toggle('on', m[action] > 0);
}
function keypadDown(id, pad, action) {   // a key/button went down
  if (!(action in KEYPAD_ICON)) return;
  keypadUp(id);
  kpById[id] = { pad, action };
  keypadSet(pad, action, true);
}
function keypadUp(id) {
  const h = kpById[id]; if (!h) return;
  delete kpById[id];
  keypadSet(h.pad, h.action, false);
}
function keypadFlash(pad, action) {      // a short blink (swipes, or anything with no key held)
  if (!(action in KEYPAD_ICON)) return;
  keypadSet(pad, action, true);
  setTimeout(() => keypadSet(pad, action, false), KEYPAD_FLASH_MS);
}
function keypadClear() { Object.keys(kpById).forEach(keypadUp); }

function buildKeypad(pad) {
  const box = el('div', 'kp'); box.id = 'keypad' + pad;
  const grip = el('div', 'kpgrip', pad === '2' ? '⠿ PLAYER 2' : '⠿ KEYS'); grip.setAttribute('aria-hidden', 'true'); box.appendChild(grip);
  const grid = el('div', 'kpgrid'); box.appendChild(grid);
  kpCaps[pad] = {};
  KEYPAD_ACTIONS.forEach((a) => {
    const b = el('button', 'kpcap kp-' + a); b.type = 'button'; b.dataset.kpAct = a;
    b.appendChild(el('span', 'kpico', KEYPAD_ICON[a])); b.appendChild(el('span', 'kplab'));
    b.setAttribute('aria-label', { rotate: 'Rotate', left: 'Move left', down: 'Soft drop', right: 'Move right', drop: 'Hard drop', hold: 'Hold' }[a]);
    // as a control: press and hold works like the real key (repeat included)
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const id = 'kp' + pad + ':' + a;
      if (typeof haptic === 'function') haptic(8);
      press(id, pad === '2' && mode !== 'coop' ? g2 : g1, a, Number(pad));
      keypadDown(id, pad, a);
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    const up = () => { release('kp' + pad + ':' + a); keypadUp('kp' + pad + ':' + a); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    grid.appendChild(b); kpCaps[pad][a] = b;
  });
  // drag by the handle; the position is remembered
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => { setKeypadPos(ev.clientX - dx, ev.clientY - dy, pad, false); };
    const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); store.set(KEYPAD_KEY, JSON.stringify(kpPos)); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop);
  });
  document.body.appendChild(box); kpBoxes[pad] = box;
  return box;
}
function setKeypadPos(x, y, pad, save) {   // keeps the pad on screen
  const w = typeof window !== 'undefined' ? window.innerWidth : 1000, h = typeof window !== 'undefined' ? window.innerHeight : 800;
  kpPos = { x: Math.max(0, Math.min(w - 60, Math.round(x))), y: Math.max(0, Math.min(h - 40, Math.round(y))) };
  layoutKeypad();
  if (save) store.set(KEYPAD_KEY, JSON.stringify(kpPos));
}
function resetKeypadPos() { kpPos = { x: null, y: null }; store.set(KEYPAD_KEY, '{}'); layoutKeypad(); }
function layoutKeypad() {
  const scale = (settings.keypadSize || 100) / 100;
  ['1', '2'].forEach((pad) => {
    const box = kpBoxes[pad]; if (!box) return;
    const second = pad === '2';
    const show = !!settings.keypad && !viewClassic && (!second || mode === 'versus' || mode === 'coop');
    box.classList.toggle('turn', mode === 'coop' && coopTurn() === (second ? 2 : 1));
    box.classList.toggle('hidden', !show);
    box.style.setProperty('--kp', String(scale));
    const x = kpPos.x, y = kpPos.y;
    if (x == null || y == null) { box.style.left = second ? '' : '12px'; box.style.right = second ? '12px' : ''; box.style.top = ''; box.style.bottom = '12px'; }
    else { box.style.left = (second ? x + 230 * scale : x) + 'px'; box.style.right = ''; box.style.top = y + 'px'; box.style.bottom = ''; }
    KEYPAD_ACTIONS.forEach((a) => { const c = kpCaps[pad][a]; if (c) c.querySelector('.kplab').textContent = keypadLabel(a, pad); });
  });
}
function refreshKeypad() { if (kpBoxes['1']) layoutKeypad(); }

// vibration for touch (phones) and rumble for gamepads
function haptic(ms) { if (settings.haptics && typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } }
function rumble(strong, ms) {
  if (!settings.rumble || typeof navigator === 'undefined' || !navigator.getGamepads) return;
  Array.from(navigator.getGamepads() || []).forEach((p) => {
    const a = p && p.vibrationActuator;
    if (a && a.playEffect) { try { a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong / 2 }); } catch (e) { /* ignore */ } }
  });
}

function bindKeypad() {
  buildKeypad('1'); buildKeypad('2');
  layoutKeypad();
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', layoutKeypad);
  $('setKeypad').addEventListener('click', () => { setSetting('keypad', !settings.keypad); renderSettings(); });
  $('setKpSize').addEventListener('input', (e) => { setSetting('keypadSize', e.target.value); layoutKeypad(); });
  $('setKpReset').addEventListener('click', resetKeypadPos);
  $('setHaptics').addEventListener('click', () => { setSetting('haptics', !settings.haptics); renderSettings(); haptic(30); });
  $('setRumble').addEventListener('click', () => { setSetting('rumble', !settings.rumble); renderSettings(); rumble(0.8, 150); });
}
