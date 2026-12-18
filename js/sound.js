// sound.js: tiny Web Audio synth (no sound files) and the mute switch.
// Needs: util.js
let ac = null;   // the audio context
let muted = store.get('tetris-muted') === '1';
let sfxQuiet = false;   // true while a ghost board plays (it should be silent)
// each tone: [frequency Hz, seconds, wave, start delay, volume]
const SOUNDS = {
  move: [[200, 0.03, 'square', 0, 0.04]],
  rotate: [[380, 0.05, 'square', 0, 0.05]],
  hold: [[300, 0.05, 'triangle', 0, 0.08], [450, 0.07, 'triangle', 0.05, 0.08]],
  drop: [[90, 0.12, 'sawtooth', 0, 0.12]],
  lock: [[140, 0.06, 'triangle', 0, 0.08]],
  garbage: [[70, 0.18, 'sawtooth', 0, 0.12], [55, 0.2, 'square', 0.05, 0.08]],
  clear1: [[520, 0.09, 'square', 0, 0.07], [660, 0.12, 'square', 0.08, 0.07]],
  clear2: [[520, 0.08, 'square', 0, 0.07], [660, 0.08, 'square', 0.07, 0.07], [780, 0.12, 'square', 0.14, 0.07]],
  clear3: [[520, 0.07, 'square', 0, 0.07], [660, 0.07, 'square', 0.06, 0.07], [780, 0.07, 'square', 0.12, 0.07], [990, 0.14, 'square', 0.18, 0.07]],
  clear4: [[523, 0.08, 'square', 0, 0.09], [659, 0.08, 'square', 0.07, 0.09], [784, 0.08, 'square', 0.14, 0.09], [1047, 0.08, 'square', 0.21, 0.09], [1319, 0.25, 'square', 0.28, 0.09]],
  tspin: [[440, 0.07, 'sawtooth', 0, 0.08], [660, 0.07, 'sawtooth', 0.07, 0.08], [880, 0.07, 'sawtooth', 0.14, 0.08], [1320, 0.2, 'sawtooth', 0.21, 0.08]],
  levelup: [[600, 0.1, 'triangle', 0, 0.09], [800, 0.1, 'triangle', 0.1, 0.09], [1000, 0.2, 'triangle', 0.2, 0.09]],
  gameover: [[400, 0.2, 'sawtooth', 0, 0.09], [300, 0.2, 'sawtooth', 0.2, 0.09], [200, 0.2, 'sawtooth', 0.4, 0.09], [110, 0.5, 'sawtooth', 0.6, 0.09]],
  win: [[523, 0.12, 'square', 0, 0.08], [659, 0.12, 'square', 0.12, 0.08], [784, 0.12, 'square', 0.24, 0.08], [1047, 0.35, 'square', 0.36, 0.08]],
};
// the one shared audio context (browsers only let it start after a key press or click)
function audioCtx() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    if (!ac) ac = new AC();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  } catch (e) { return null; }
}
// Sound packs: each one rewrites the base tones. A tone is [freq, seconds, wave, delay, volume, optional end frequency].
const RISING = new Set(['rotate', 'hold', 'clear1', 'clear2', 'clear3', 'clear4', 'tspin', 'levelup', 'win']);
const PACK_FNS = {
  synth: (t) => [t],
  chiptune: ([f, d, w, dl, v]) => [[f, d * 0.85, 'square', dl, v * 0.9], [f * 2, d * 0.45, 'square', dl + 0.035, v * 0.35]],   // square wave + a quick octave echo
  piano: ([f, d, w, dl, v]) => [[f, d * 2.4, 'triangle', dl, v * 1.15], [f * 2, d * 1.3, 'sine', dl, v * 0.35], [f * 3, d * 0.7, 'sine', dl, v * 0.15]],   // soft, ringing, with overtones
  arcade: ([f, d, w, dl, v], name) => [[f, d * 1.1, 'sawtooth', dl, v * 0.75, RISING.has(name) ? f * 1.45 : f * 0.45]],   // gritty, with a pitch slide
  bells: ([f, d, w, dl, v]) => [[f * 1.5, d * 3, 'sine', dl, v * 0.9], [f * 1.5 * 2.76, d * 1.6, 'sine', dl, v * 0.3], [f * 1.5 * 5.4, d * 0.8, 'sine', dl, v * 0.12]],   // a struck bell: odd overtones that ring out
  bubble: ([f, d, w, dl, v], name) => [[f * 0.8, d * 1.3, 'sine', dl, v * 1.1, f * (RISING.has(name) ? 1.6 : 0.5)]],   // round blips that glide up or down
  laser: ([f, d, w, dl, v], name) => [[f * 1.4, d * 0.9, 'sawtooth', dl, v * 0.55, f * (RISING.has(name) ? 3 : 0.3)], [f * 0.7, d * 0.5, 'square', dl, v * 0.25]],   // zaps
};
function packTones(name) {
  const fn = PACK_FNS[typeof settings !== 'undefined' ? settings.soundPack : 'synth'] || PACK_FNS.synth;
  return [].concat(...SOUNDS[name].map((t) => fn(t, name)));
}
function sfx(name) {
  if (muted || sfxQuiet || !SOUNDS[name]) return;
  try {
    if (!audioCtx()) return;
    const now = ac.currentTime;
    packTones(name).forEach(([freq, dur, wave, delay, vol, endFreq]) => {
      const osc = ac.createOscillator(), gain = ac.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      if (endFreq) { osc.frequency.setValueAtTime(freq, now + delay); osc.frequency.exponentialRampToValueAtTime(endFreq, now + delay + dur); }
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    });
  } catch (e) { /* audio is optional */ }
}


function setMuted(m) {
  muted = m;
  $('soundBtn').textContent = 'Sound: ' + (m ? 'off' : 'on') + ' (M)';
  store.set('tetris-muted', m ? '1' : '0');
  if (typeof refreshMusicLabels === 'function') refreshMusicLabels();
}
