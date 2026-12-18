// settings.js: saved settings: key bindings, key-repeat speeds, music.
// Needs: util.js (store)
const SETTINGS_KEY = 'tetris-settings';
const ACTIONS = [['left', 'Move left'], ['right', 'Move right'], ['rotate', 'Rotate'], ['down', 'Soft drop'], ['drop', 'Hard drop'], ['hold', 'Hold']];
// two key slots per action ('' = empty). Used in solo, puzzle, vs Computer and the other one-board modes.
const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], rotate: ['ArrowUp', 'w'],
  down: ['ArrowDown', 's'], drop: [' ', ''], hold: ['c', 'q'],
};
// keys the game itself uses (pause, restart, mute, help, theme, music, next/previous puzzle) can't be rebound
const RESERVED_KEYS = new Set(['p', 'r', 'm', 'h', 't', 'u', 'n', 'b', '?', 'Escape', 'Tab', 'Backspace', 'Delete']);
const SETTING_LIMITS = { das: [50, 400], arr: [5, 120], sds: [5, 120], volume: [0, 100], nextCount: [1, 5], keypadSize: [60, 160] };
const SOUND_PACKS = ['synth', 'chiptune', 'piano', 'arcade', 'bells', 'bubble', 'laser'];
const SETTING_BOOLS = ['music', 'bagView', 'colorblind', 'swipe', 'reduceMotion', 'keypad', 'haptics', 'rumble', 'seasonal'];   // on/off settings
const SETTING_DEFAULTS = { das: 170, arr: 40, sds: 40, volume: 60, music: true, nextCount: 3, bagView: false, colorblind: false, swipe: true, reduceMotion: false, keypad: true, seasonal: true, keypadSize: 100, haptics: true, rumble: true, soundPack: 'synth' };

const normKey = (k) => (k.length === 1 ? k.toLowerCase() : k);
const KEY_NAMES = { ' ': 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Enter', Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt' };
const keyLabel = (k) => (k === '' ? '–' : KEY_NAMES[k] || (k.length === 1 ? k.toUpperCase() : k));

function loadSettings() {
  let raw = {};
  try { raw = JSON.parse(store.get(SETTINGS_KEY) || '{}'); } catch (e) { raw = {}; }
  if (!raw || typeof raw !== 'object') raw = {};
  const s = { ...SETTING_DEFAULTS, keys: {} };
  for (const k of Object.keys(SETTING_LIMITS)) {
    const v = Number(raw[k]);
    if (raw[k] != null && Number.isFinite(v)) s[k] = Math.min(SETTING_LIMITS[k][1], Math.max(SETTING_LIMITS[k][0], Math.round(v)));
  }
  SETTING_BOOLS.forEach((b) => { if (typeof raw[b] === 'boolean') s[b] = raw[b]; });
  if (SOUND_PACKS.includes(raw.soundPack)) s.soundPack = raw.soundPack;
  const used = new Set();
  for (const [a] of ACTIONS) {   // take saved keys only if they are valid and not used twice
    const saved = raw.keys && Array.isArray(raw.keys[a]) ? raw.keys[a] : null;
    s.keys[a] = [0, 1].map((i) => {
      const k = saved ? saved[i] : DEFAULT_KEYS[a][i];
      if (typeof k !== 'string' || k.length > 12 || RESERVED_KEYS.has(k) || used.has(k)) return '';
      if (k) used.add(k);
      return k;
    });
  }
  return s;
}

let settings = loadSettings();
let keyMap = {};   // key -> action, rebuilt whenever bindings change
function rebuildKeyMap() {
  keyMap = {};
  for (const [a] of ACTIONS) settings.keys[a].forEach((k) => { if (k) keyMap[k] = a; });
}
rebuildKeyMap();

function saveSettings() {
  store.set(SETTINGS_KEY, JSON.stringify(settings));
  rebuildKeyMap();
  if (typeof renderKeys === 'function' && typeof mode !== 'undefined') renderKeys(mode === 'versus');
}

// Bind `key` to slot (0 or 1) of `action`. Returns 'ok', 'reserved' or 'bad'.
function setBinding(action, slot, key) {
  if (!ACTIONS.some(([a]) => a === action) || (slot !== 0 && slot !== 1)) return 'bad';
  if (key === '') { settings.keys[action][slot] = ''; saveSettings(); return 'ok'; }
  key = normKey(key);
  if (RESERVED_KEYS.has(key) || key.length > 12) return 'reserved';
  for (const [a] of ACTIONS) settings.keys[a] = settings.keys[a].map((k) => (k === key ? '' : k));   // one key, one job
  settings.keys[action][slot] = key;
  saveSettings();
  return 'ok';
}
// key layouts for playing with one hand
const KEY_PRESETS = {
  default: DEFAULT_KEYS,
  left: { left: ['a', ''], right: ['d', ''], rotate: ['w', ''], down: ['s', ''], drop: [' ', ''], hold: ['q', ''] },       // left hand on the left of the keyboard
  right: { left: ['j', ''], right: ['l', ''], rotate: ['i', ''], down: ['k', ''], drop: ['Enter', ''], hold: ['o', ''] },  // right hand on the right
};
function applyKeyPreset(name) {
  const p = KEY_PRESETS[name];
  if (!p) return false;
  for (const [a] of ACTIONS) settings.keys[a] = [...p[a]];
  saveSettings();
  return true;
}
function resetSettings() {
  settings = { ...SETTING_DEFAULTS, keys: {} };
  for (const [a] of ACTIONS) settings.keys[a] = [...DEFAULT_KEYS[a]];
  saveSettings();
}
function setSetting(name, value) {
  if (SETTING_LIMITS[name]) {
    const v = Number(value);
    if (!Number.isFinite(v)) return;
    settings[name] = Math.min(SETTING_LIMITS[name][1], Math.max(SETTING_LIMITS[name][0], Math.round(v)));
  } else if (SETTING_BOOLS.includes(name)) settings[name] = !!value;
  else if (name === 'soundPack' && SOUND_PACKS.includes(value)) settings.soundPack = value;
  else return;
  saveSettings();
  if (typeof applyDisplaySettings === 'function') applyDisplaySettings();
}
