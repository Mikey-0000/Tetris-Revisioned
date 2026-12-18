// util.js: small helpers: DOM creation, text updates, time formatting, safe localStorage.

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const setText = (e, v) => { v = String(v); if (e._t !== v) { e._t = v; e.textContent = v; } };
const restartAnim = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };
function fmtTime(ms, precise) {
  const t = Math.max(0, ms);
  const base = Math.floor(t / 60000) + ':' + String(Math.floor(t / 1000) % 60).padStart(2, '0');
  return precise ? base + '.' + String(Math.floor((t % 1000) / 10)).padStart(2, '0') : base;
}
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage may be blocked */ } },
  keys() { try { const a = []; for (let i = 0; i < localStorage.length; i++) a.push(localStorage.key(i)); return a; } catch (e) { return []; } },
};
const $ = (id) => document.getElementById(id);
// A small seeded random generator: the same seed always gives the same numbers.
// The game uses it for everything random, which is what makes replays and the daily challenge possible.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const newSeed = () => Math.floor(Math.random() * 4294967296) >>> 0;

// Today's date as text, e.g. "2026-12-18" (your local date). The daily challenge uses it.
function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
// The ISO week as text, e.g. "2026-W51" (weeks start on Monday). The weekly challenge uses it. A date is optional (for tests).
function weekKey(d) {
  d = d ? new Date(d.getTime()) : new Date();
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));   // the Thursday of this week decides the year
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return y + '-W' + String(w).padStart(2, '0');
}
// Which week a weekly seed belongs to (a replay stores only the seed). Looks 3 years back and 1 ahead; '' if none matches.
function weekFromSeed(seed, nowDate) {
  const base = nowDate || new Date();
  for (let i = -2; i < 160; i++) { const k = weekKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() - i * 7)); if (seedFromText('week-' + k) === seed) return k; }
  return '';
}
// Turn any text into a number (so "2026-12-18" always gives the same game seed).
function seedFromText(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
