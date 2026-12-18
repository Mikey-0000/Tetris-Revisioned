// season.test.js: streaks, calendar and seasonal extras.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const t = run(), D = (y, m, d) => new Date(y, m - 1, d);
// ---- streaks ----
const k = (y, m, d) => t.dayOf(D(y, m, d));
ok('dayOf pads', k(2026, 1, 5) === '2026-01-05');
const s1 = t.streakInfo(['2026-12-16', '2026-12-17', '2026-12-18'], D(2026, 12, 18));
ok('streak: 3 days ending today', s1.current === 3 && s1.best === 3 && s1.total === 3 && s1.playedToday);
const s2 = t.streakInfo(['2026-12-16', '2026-12-17'], D(2026, 12, 18));
ok('streak: not over until today ends', s2.current === 2 && !s2.playedToday);
ok('streak: broken by a gap', t.streakInfo(['2026-12-10', '2026-12-11'], D(2026, 12, 18)).current === 0);
ok('streak: best is remembered', t.streakInfo(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-12-17'], D(2026, 12, 18)).best === 4);
ok('streak: across month and year ends', t.streakInfo(['2026-12-31', '2027-01-01', '2027-01-02'], D(2027, 1, 2)).current === 3);
ok('streak: empty', t.streakInfo([], D(2026, 12, 18)).current === 0 && t.streakInfo([], D(2026, 12, 18)).best === 0);
ok('streak: across the clocks changing', t.streakInfo(['2026-03-28', '2026-03-29', '2026-03-30'], D(2026, 3, 30)).current === 3 && t.streakInfo(['2026-10-24', '2026-10-25', '2026-10-26'], D(2026, 10, 26)).current === 3);
ok('cleanDays: junk, duplicates, bad dates removed and sorted', JSON.stringify(t.cleanDays(['2026-02-30', 'x', 5, null, '2026-12-02', '2026-12-01', '2026-12-02', '2026-1-1'])) === '["2026-12-01","2026-12-02"]');
ok('cleanDays: caps at 400', t.cleanDays(Array.from({ length: 600 }, (_, i) => t.dayOf(D(2025, 1, 1 + i)))).length === 400);
ok('cleanDays: not an array', t.cleanDays('x').length === 0 && t.cleanDays(null).length === 0);
// calendar
const g = t.calendarGrid(['2026-12-18', '2026-12-14'], 12, D(2026, 12, 18));
ok('calendar: 12 columns of 7', g.length === 12 && g.every((c) => c.length === 7));
ok('calendar: rows start on Monday, last column is this week', g[11][0].day === '2026-12-14' && g[11][4].day === '2026-12-18' && g[11][4].today);
ok('calendar: played and future marked', g[11][0].played && g[11][4].played && !g[11][1].played && g[11][5].future && !g[11][4].future);
// recording a game counts the day; a quick nothing does not
t.startMode('marathon'); t.g1.pieces = 5; t.g1.lines = 2; t.g1.time = 20000; t.recordGame({ mode: 'marathon', lines: 2, pieces: 5, tspins: 0, tetrises: 0, maxCombo: 0, ms: 20000, value: 100 }, true);
ok('a real game counts as a day played', JSON.parse(t.st['tetris-stats']).days.includes(t.todayKey()));
const u = require('./harness').run(); u.recordGame({ mode: 'marathon', lines: 0, pieces: 1, tspins: 0, tetrises: 0, maxCombo: 0, ms: 800, value: 0 }, true);
ok('an instant restart does not', !(JSON.parse(u.st['tetris-stats']).days || []).includes(u.todayKey()));
const w = require('./harness').run({ preset: { 'tetris-stats': JSON.stringify({ days: ['junk', '2026-12-18'] }) } }); ok('saved junk in days is cleaned', JSON.stringify(w.loadStats().days) === '["2026-12-18"]');
const days7 = Array.from({ length: 7 }, (_, i) => t.dayOf(new Date(Date.now() - i * 86400000)));
const ach = require('./harness').run({ preset: { 'tetris-stats': JSON.stringify({ days: days7 }) } });
ach.startMode('marathon'); ach.recordGame({ mode: 'marathon', lines: 2, pieces: 5, tspins: 0, tetrises: 0, maxCombo: 0, ms: 20000, value: 100 }, true);
ach.checkAchievements('end', { mode: 'marathon', lines: 2, ms: 20000 }); ok('streak achievements unlock', ach.loadStats().ach.streak3 && ach.loadStats().ach.streak7 && !ach.loadStats().ach.streak30);
// ---- seasons ----
ok('winter: 1 Dec to 6 Jan', t.seasonOf(D(2026, 12, 1)) === 'winter' && t.seasonOf(D(2027, 1, 6)) === 'winter' && t.seasonOf(D(2027, 1, 7)) === '' && t.seasonOf(D(2026, 11, 30)) === '');
ok('halloween: 20 Oct to 1 Nov', t.seasonOf(D(2026, 10, 20)) === 'halloween' && t.seasonOf(D(2026, 11, 1)) === 'halloween' && t.seasonOf(D(2026, 10, 19)) === '' && t.seasonOf(D(2026, 11, 2)) === '');
ok('summer is plain', t.seasonOf(D(2026, 7, 4)) === '');
t.applySeason(D(2026, 12, 20)); const layer = t.els.seasonLayer;
ok('winter: snow added and class set', layer.children.length === 28 && t.doc.body._c.has('season-winter') && !t.doc.body._c.has('season-halloween'));
t.applySeason(D(2026, 10, 31)); ok('halloween: bats and class', layer.children.length === 28 && t.doc.body._c.has('season-halloween') && !t.doc.body._c.has('season-winter') && layer.children[0].textContent.length > 0);
t.applySeason(D(2026, 6, 1)); ok('summer: layer emptied, classes removed', layer.children.length === 0 && !t.doc.body._c.has('season-winter') && !t.doc.body._c.has('season-halloween'));
t.setSetting('seasonal', false); t.applySeason(D(2026, 12, 20)); ok('switched off: nothing even in winter', layer.children.length === 0 && t.seasonalDefaultTheme(null, D(2026, 12, 20)) === 'neon');
t.setSetting('seasonal', true);
ok('theme: seasonal default only if you never chose one', t.seasonalDefaultTheme(null, D(2026, 12, 20)) === 'festive' && t.seasonalDefaultTheme('ocean', D(2026, 12, 20)) === 'ocean' && t.seasonalDefaultTheme(null, D(2026, 10, 25)) === 'spooky' && t.seasonalDefaultTheme(null, D(2026, 6, 1)) === 'neon' && t.seasonalDefaultTheme('nonsense', D(2026, 6, 1)) === 'neon');
t.setTheme('festive'); ok('festive theme can be selected', t.doc.body.dataset.theme === 'festive'); t.setTheme('spooky'); ok('spooky theme can be selected', t.doc.body.dataset.theme === 'spooky');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
