// leaderboard.js: top-5 scores per mode, saved in the browser.
// Needs: util.js
const lbKey = (m) => 'tetris-lb-' + m + (m === 'daily' ? '-' + todayKey() : m === 'weekly' ? '-' + weekKey() : '');   // the daily board starts fresh each day
const better = (m, a, b) => (m === 'sprint' || m === 'cheese' ? a < b : a > b);   // sprint: lower time wins
function loadLB(m) {
  try {
    const a = JSON.parse(store.get(lbKey(m)) || '[]');
    return Array.isArray(a) ? a.filter((x) => x && typeof x.value === 'number') : [];
  } catch (e) { return []; }
}
function qualifies(m, v) {
  if (!(v > 0)) return false;
  const l = loadLB(m);
  return l.length < 5 || better(m, v, l[l.length - 1].value);
}
function addScore(m, name, v) {
  const l = loadLB(m);
  l.push({ name: String(name || 'Player').slice(0, 10), value: v });
  l.sort((a, b) => (better(m, a.value, b.value) ? -1 : better(m, b.value, a.value) ? 1 : 0));
  store.set(lbKey(m), JSON.stringify(l.slice(0, 5)));
}
const fmtValue = (m, v) => (m === 'sprint' || m === 'cheese' ? fmtTime(v, true) : m === 'survival' ? fmtTime(v) : String(v));
