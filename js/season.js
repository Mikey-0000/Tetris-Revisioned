// season.js: seasonal touches. Snow and a green/red "Festive" theme in winter (1 Dec to 6 Jan), floating bats and a "Spooky" theme around Halloween (20 Oct to 1 Nov).
// It only decorates the page (it never changes the game rules). Turn it off in Settings. Needs: settings.js, util.js.
function seasonOf(d) {
  d = d || new Date();
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 12 || (m === 1 && day <= 6)) return 'winter';
  if ((m === 10 && day >= 20) || (m === 11 && day === 1)) return 'halloween';
  return '';
}
const SEASON_THEME = { winter: 'festive', halloween: 'spooky' };
const SEASON_ICONS = { winter: ['❄', '❅', '❆'], halloween: ['🦇', '🎃', '👻'] };
let seasonNow = '';
function applySeason(d) {
  const s = settings.seasonal ? seasonOf(d) : '';
  seasonNow = s;
  document.body.classList.toggle('season-winter', s === 'winter');
  document.body.classList.toggle('season-halloween', s === 'halloween');
  const box = $('seasonLayer');
  while (box.firstChild) box.removeChild(box.firstChild);
  if (!s) return s;
  const icons = SEASON_ICONS[s];
  for (let i = 0; i < 28; i++) {   // positions and speeds are spread out by simple arithmetic, so there is no randomness to test around
    const f = el('span', 'flake', icons[i % icons.length]);
    f.style.left = ((i * 37) % 100) + '%';
    f.style.animationDuration = (9 + ((i * 7) % 9)) + 's';
    f.style.animationDelay = '-' + ((i * 5) % 13) + 's';
    f.style.fontSize = (12 + ((i * 3) % 14)) + 'px';
    box.appendChild(f);
  }
  return s;
}
function seasonalDefaultTheme(saved, d) {   // the theme to start with: yours if you picked one, otherwise the seasonal one
  if (saved && THEMES.includes(saved)) return saved;
  const s = settings.seasonal ? seasonOf(d) : '';
  return s ? SEASON_THEME[s] : 'neon';
}
function bindSeason() {
  $('setSeason').addEventListener('click', () => { setSetting('seasonal', !settings.seasonal); renderSettings(); applySeason(); });
  applySeason();
}
