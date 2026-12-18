// music.js: a looping chiptune (made of oscillators, no audio files) that speeds up with the level.
// Zen, Puzzle and Trainer get a slower, softer version. "M" mutes all sound; "U" turns just the music on or off.
// Needs: sound.js (audioCtx, muted), settings.js. Call musicUpdate() every frame.
const NOTE_REST = -99;
// 32 eighth-note steps in A minor. Numbers are semitones above A4 (440 Hz).
const LEAD = [
  7, NOTE_REST, 3, 7, 12, NOTE_REST, 7, 3,
  5, NOTE_REST, 8, 12, 10, NOTE_REST, 8, 5,
  3, NOTE_REST, 7, 12, 15, NOTE_REST, 12, 7,
  10, 8, 7, 5, 3, NOTE_REST, 0, NOTE_REST,
];
const BASS_ROOTS = [-24, -19, -21, -17];   // one root per bar of 8 steps
const music = { next: 0, step: 0, playing: false, gain: null };

const noteHz = (semi) => 440 * Math.pow(2, semi / 12);
const musicBpm = (level, calm) => (calm ? 68 : Math.min(190, 96 + (level - 1) * 7));

function playMusicStep(ctx, step, t, len, calm) {
  const tone = (freq, wave, dur, vol, when) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = wave; osc.frequency.value = freq;
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g); g.connect(music.gain);
    osc.start(when); osc.stop(when + dur + 0.02);
  };
  const n = LEAD[step % 32];
  const lead = { synth: 'square', chiptune: 'square', piano: 'triangle', arcade: 'sawtooth' }[settings.soundPack] || 'square';
  if (n !== NOTE_REST) tone(noteHz(n), calm ? 'sine' : lead, len * (calm ? 1.8 : 0.9), calm ? 0.07 : 0.05, t);
  const root = BASS_ROOTS[Math.floor((step % 32) / 8)];
  if (!calm || step % 2 === 0) tone(noteHz(root + (step % 2 ? 12 : 0)), 'triangle', len * 0.95, calm ? 0.06 : 0.08, t);
}

function applyMusicSettings() {
  if (music.gain) music.gain.gain.value = (settings.volume / 100) * 0.9;
  refreshMusicLabels();
}
function refreshMusicLabels() {
  const on = settings.music && !muted;
  $('musicBtn').textContent = 'Music: ' + (settings.music ? 'on' : 'off') + ' (U)';
  $('musicBtn').classList.toggle('dim', !on);
  if (menuOpen && menuPanel === 'settings') renderSettings();
}
function toggleMusic() {
  setSetting('music', !settings.music);
  if (!settings.music) music.playing = false;
  refreshMusicLabels();
}

// `running` = the game is actually being played right now (not paused, in a menu, or over)
function musicUpdate(running, calm, level) {
  if (!running || !settings.music || muted) { music.playing = false; return; }
  const ctx = audioCtx();
  if (!ctx) return;
  if (!music.gain) {
    music.gain = ctx.createGain();
    music.gain.connect(ctx.destination);
    music.gain.gain.value = (settings.volume / 100) * 0.9;
  }
  const now = ctx.currentTime;
  if (!music.playing || music.next < now) { music.next = now + 0.05; music.playing = true; }   // start, or catch up after a stall
  const len = 60 / musicBpm(level, calm) / 2;   // one eighth note
  while (music.next < now + 0.2) {
    playMusicStep(ctx, music.step++, music.next, len, calm);
    music.next += len;
  }
}
