// gamepad.js: the gamepad mapping screen: see which buttons you press, and choose a button for each action.
// Saved in the browser. Needs: input.js (PAD_BUTTONS, rebuildPadButtons, PAD_DEFAULT_MAP), menu.js (PANEL_HOOKS).
const PADMAP_KEY = 'tetris-padmap';
const PAD_ACTIONS = [['left', 'Move left'], ['right', 'Move right'], ['rotate', 'Rotate'], ['down', 'Soft drop'], ['drop', 'Hard drop'], ['hold', 'Hold']];
function cleanPadMap(o) {
  const out = {};
  for (const [a] of PAD_ACTIONS) {
    const list = o && Array.isArray(o[a]) ? o[a].filter((n) => Number.isInteger(n) && n >= 0 && n < 32) : null;
    out[a] = list && list.length ? Array.from(new Set(list)).slice(0, 6) : PAD_DEFAULT_MAP[a].slice();
  }
  // a button can do only one thing: keep the first action that claims it
  const used = new Set();
  for (const [a] of PAD_ACTIONS) { out[a] = out[a].filter((b) => !used.has(b)); out[a].forEach((b) => used.add(b)); if (!out[a].length) out[a] = [];}
  return out;
}
let padMap = (() => { try { return cleanPadMap(JSON.parse(store.get(PADMAP_KEY) || '{}')); } catch (e) { return cleanPadMap(null); } })();
rebuildPadButtons(padMap);
let padCapture = null;          // the action waiting for a button, or null
let padLive = new Set();        // buttons down right now (for the live view)
let padSkip = false;            // true for the frame in which a button was just chosen (that press must not also move a piece)
const padCapturing = () => padCapture !== null || padSkip;
function setPadButton(action, button) {   // this button now does only this action
  if (!padMap[action] || !Number.isInteger(button) || button < 0 || button > 31) return false;
  for (const [a] of PAD_ACTIONS) padMap[a] = padMap[a].filter((b) => b !== button);
  padMap[action] = [button];
  store.set(PADMAP_KEY, JSON.stringify(padMap));
  rebuildPadButtons(padMap);
  return true;
}
function resetPadMap() { padMap = cleanPadMap(null); store.set(PADMAP_KEY, JSON.stringify(padMap)); rebuildPadButtons(padMap); renderPad(); }
function padWatch(pads) {   // called every frame with the connected pads
  const down = new Set(); let connected = 0; padSkip = false;
  pads.forEach((p) => { if (!p) return; connected++; p.buttons.forEach((b, i) => { if (b && b.pressed) down.add(i); }); });
  const fresh = [...down].filter((b) => !padLive.has(b));
  padLive = down;
  if (padCapture && fresh.length && fresh[0] !== 8 && fresh[0] !== 9) {   // Back and Start keep their jobs
    const a = padCapture; padCapture = null; padSkip = true;
    setPadButton(a, fresh[0]); if (menuPanel === 'pad') renderPad();
  }
  if (menuPanel === 'pad' && menuOpen) { padStatus(connected); }
}
const padName = (b) => ({ 0: 'A / ✕', 1: 'B / ○', 2: 'X / □', 3: 'Y / △', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Back', 9: 'Start', 12: 'D-pad up', 13: 'D-pad down', 14: 'D-pad left', 15: 'D-pad right' }[b] || 'button ' + b);
function padStatus(connected) {
  $('padStatus').textContent = connected ? connected + ' gamepad' + (connected > 1 ? 's' : '') + ' connected. Pressing now: ' + ([...padLive].map(padName).join(', ') || 'nothing') : 'No gamepad found. Connect one and press any button.';
}
function renderPad() {
  const box = $('padList'); while (box.firstChild) box.removeChild(box.firstChild);
  PAD_ACTIONS.forEach(([a, label]) => {
    const row = el('div', 'rrow');
    row.appendChild(el('span', '', label + ': ' + (padMap[a].map(padName).join(', ') || 'none')));
    const b = el('button', padCapture === a ? 'primary' : '', padCapture === a ? 'Press a button…' : 'Change');
    b.addEventListener('click', () => { padCapture = padCapture === a ? null : a; renderPad(); });
    row.appendChild(b); box.appendChild(row);
  });
}
PANEL_HOOKS.pad = () => { padCapture = null; renderPad(); padStatus(0); };
function bindPad() {
  $('btnPad').addEventListener('click', () => openPanel('pad'));
  $('padReset').addEventListener('click', resetPadMap);
  $('padClose').addEventListener('click', () => { padCapture = null; openPanel('settings'); });
}
