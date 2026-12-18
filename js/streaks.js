// streaks.js: which days you played, your streak, and a little calendar in the Stats panel.
// A "day" is your local date as text, like "2026-12-18". Needs: util.js (todayKey), stats.js (loadStats).
const DAYS_MAX = 400;
const dayOf = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parseDay = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function cleanDays(list) {
  return Array.isArray(list) ? Array.from(new Set(list.filter((x) => typeof x === 'string' && parseDay(x) && dayOf(parseDay(x)) === x))).sort().slice(-DAYS_MAX) : [];
}
// current: days in a row ending today (or yesterday: today is not over yet), best: the longest run ever, total: days played
function streakInfo(days, today) {
  const set = new Set(days), t = today || new Date();
  let cur = 0, d = t;
  if (!set.has(dayOf(d))) d = addDays(d, -1);
  while (set.has(dayOf(d))) { cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const x of cleanDays(days)) {
    const dt = parseDay(x);
    run = prev && dayOf(addDays(prev, 1)) === x ? run + 1 : 1;
    prev = dt; if (run > best) best = run;
  }
  return { current: cur, best: Math.max(best, cur), total: set.size, playedToday: set.has(dayOf(t)) };
}
function noteDayPlayed(s) {   // called with the stats object when a game is recorded
  s.days = cleanDays((s.days || []).concat([todayKey()]));
}
// the last `weeks` weeks as columns (Monday first); each cell is { day, played, future }
function calendarGrid(days, weeks, today) {
  const t = today || new Date(), set = new Set(days);
  const monday = addDays(t, -((t.getDay() + 6) % 7));
  const start = addDays(monday, -7 * (weeks - 1));
  const cols = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let i = 0; i < 7; i++) { const d = addDays(start, w * 7 + i); col.push({ day: dayOf(d), played: set.has(dayOf(d)), future: d > t, today: dayOf(d) === dayOf(t) }); }
    cols.push(col);
  }
  return cols;
}
function renderStreaks(s) {
  const info = streakInfo(s.days || []);
  $('streakText').textContent = info.current + ' day' + (info.current === 1 ? '' : 's') + ' in a row' + (info.playedToday ? '' : info.current ? ' (play today to keep it)' : '') + ' · best ' + info.best + ' · ' + info.total + ' days played';
  const box = $('calendar');
  while (box.firstChild) box.removeChild(box.firstChild);
  calendarGrid(s.days || [], 12).forEach((col) => {
    const c = el('div', 'calcol');
    col.forEach((x) => { const d = el('i', 'calday' + (x.played ? ' played' : '') + (x.future ? ' future' : '') + (x.today ? ' today' : '')); d.title = x.day + (x.played ? ' · played' : ''); c.appendChild(d); });
    box.appendChild(c);
  });
}
