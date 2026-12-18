// menu.js: the pop-up panels (pause menu, settings, and later stats / replays / puzzle maker) and the pause logic.
// Needs: settings.js, and main.js state (paused, menuOpen, menuPanel...) when called.
const PANEL_HOOKS = {};   // other files register `PANEL_HOOKS.name = () => redraw that panel`

function hidePanel() {
  $('modal').classList.remove('show');
  document.querySelectorAll('.mpanel').forEach((p) => p.classList.remove('show'));
  menuOpen = false; menuPanel = null; capture = null;
}
function openPanel(name) {
  if (viewClassic) return;
  menuOpen = true; menuPanel = name; capture = null;
  $('modal').classList.add('show');
  document.querySelectorAll('.mpanel').forEach((p) => p.classList.toggle('show', p.id === 'panel-' + name));
  if (PANEL_HOOKS[name]) PANEL_HOOKS[name]();
}
function closePanel() {   // "Back": to the pause menu if the game is paused, otherwise close everything
  if (paused && menuPanel !== 'pause') openPanel('pause'); else hidePanel();
}
function togglePause() {
  if (replaying || mode === 'online') return;   // (online: pausing would freeze the other player too)
  if (ended || helpOpen || (menuOpen && menuPanel !== 'pause')) return;
  if (paused) resume();
  else { paused = true; appEl.classList.add('paused'); openPanel('pause'); }
}
function resume() {
  paused = false;
  appEl.classList.remove('paused');
  hidePanel();
}

// ---------- settings panel ----------
function renderSettings() {
  const list = $('bindList');
  while (list.firstChild) list.removeChild(list.firstChild);
  ACTIONS.forEach(([action, label]) => {
    const row = el('div', 'bindrow');
    row.appendChild(el('span', '', label));
    [0, 1].forEach((slot) => {
      const waiting = capture && capture.action === action && capture.slot === slot;
      const b = el('button', 'slot' + (waiting ? ' waiting' : ''), waiting ? 'press a key…' : keyLabel(settings.keys[action][slot]));
      b.addEventListener('click', () => { capture = { action, slot }; $('bindMsg').textContent = ''; renderSettings(); });
      row.appendChild(b);
    });
    list.appendChild(row);
  });
  [['Das', 'das', ' ms'], ['Arr', 'arr', ' ms'], ['Sds', 'sds', ' ms'], ['Vol', 'volume', '%']].forEach(([id, key, unit]) => {
    $('set' + id).value = settings[key];
    $('set' + id + 'V').textContent = settings[key] + unit;
  });
  $('setMusic').textContent = 'Music: ' + (settings.music ? 'on' : 'off') + ' (U)';
  $('setNext').value = settings.nextCount; $('setNextV').textContent = settings.nextCount;
  $('setBag').textContent = 'Bag viewer: ' + (settings.bagView ? 'on' : 'off');
  $('setCb').textContent = 'Colorblind patterns: ' + (settings.colorblind ? 'on' : 'off');
  $('setKeypad').textContent = 'Key pad: ' + (settings.keypad ? 'on' : 'off');
  $('setKpSize').value = settings.keypadSize;
  $('setHaptics').textContent = 'Vibrate on touch: ' + (settings.haptics ? 'on' : 'off');
  $('setRumble').textContent = 'Gamepad rumble: ' + (settings.rumble ? 'on' : 'off');
  $('setSeason').textContent = 'Seasonal extras: ' + (settings.seasonal ? 'on' : 'off');
  $('setMotion').textContent = 'Reduce motion: ' + (settings.reduceMotion ? 'on' : 'off');
  $('setSwipe').textContent = 'Swipe controls: ' + (settings.swipe ? 'on' : 'off');
  Array.from($('packBtns').children).forEach((b) => b.classList.toggle('primary', b.dataset.pack === settings.soundPack));
}
function finishCapture(k) {
  const c = capture; capture = null;
  if (k !== 'Escape') {
    const res = setBinding(c.action, c.slot, k === 'Backspace' || k === 'Delete' ? '' : k);
    $('bindMsg').textContent = res === 'reserved' ? '“' + keyLabel(k) + '” is used by the game itself (pause, restart, mute, help, theme, music). Pick another key.' : '';
  }
  renderSettings();
}
PANEL_HOOKS.settings = () => { $('bindMsg').textContent = ''; renderSettings(); };

function applyDisplaySettings() {   // settings that change how the page looks
  document.body.classList.toggle('cb', !!settings.colorblind);
  document.body.classList.toggle('rm', !!settings.reduceMotion);
  document.body.classList.toggle('kpon', !!settings.keypad);
  if (typeof refreshKeypad === 'function') refreshKeypad();
}
function bindMenu() {
  $('mResume').addEventListener('click', resume);
  $('mRestart').addEventListener('click', () => { resume(); restart(); });
  $('mSettings').addEventListener('click', () => openPanel('settings'));
  $('mHelp').addEventListener('click', () => { resume(); setHelp(true); });
  $('btnSettings').addEventListener('click', (e) => { openPanel('settings'); e.currentTarget.blur(); });
  $('setClose').addEventListener('click', closePanel);
  $('setReset').addEventListener('click', () => { resetSettings(); renderSettings(); applyMusicSettings(); applyDisplaySettings(); });
  [['Das', 'das'], ['Arr', 'arr'], ['Sds', 'sds'], ['Vol', 'volume']].forEach(([id, key]) => {
    $('set' + id).addEventListener('input', (e) => { setSetting(key, e.target.value); renderSettings(); if (key === 'volume') applyMusicSettings(); });
  });
  $('setMusic').addEventListener('click', toggleMusic);
  $('setNext').addEventListener('input', (e) => { setSetting('nextCount', e.target.value); renderSettings(); });
  $('setBag').addEventListener('click', () => { setSetting('bagView', !settings.bagView); renderSettings(); });
  $('setCb').addEventListener('click', () => { setSetting('colorblind', !settings.colorblind); renderSettings(); });
  $('setMotion').addEventListener('click', () => { setSetting('reduceMotion', !settings.reduceMotion); renderSettings(); });
  [['keyDefault', 'default'], ['keyLeft', 'left'], ['keyRight', 'right']].forEach(([id, p]) => $(id).addEventListener('click', () => { applyKeyPreset(p); renderSettings(); $('bindMsg').textContent = 'Keys set: ' + $(id).textContent; }));
  $('setSwipe').addEventListener('click', () => { setSetting('swipe', !settings.swipe); renderSettings(); });
  SOUND_PACKS.forEach((p) => {
    const b = el('button', '', { synth: 'Synth', chiptune: 'Chiptune', piano: 'Soft piano', arcade: 'Retro arcade', bells: 'Bells', bubble: 'Bubbles', laser: 'Lasers' }[p]);
    b.dataset.pack = p;
    b.addEventListener('click', () => { setSetting('soundPack', p); renderSettings(); sfx('clear2'); });
    $('packBtns').appendChild(b);
  });
}
