// panels.js: side-panel extras: keycap legend, "This game" stats, rotating tips, floating background pieces.
// Needs: constants.js, util.js. Uses g1/g2/mode from main.js when called.
// keycap legend: a string is a section heading, [keys, label] is a row
const GAME_KEY_ROWS = ['Game', [['P'], 'Pause menu'], [['R'], 'Restart'], [['M'], 'Mute all'], [['U'], 'Music'], [['H'], 'Help'], [['T'], 'Theme']];
const KEY_ROWS_VERSUS = ['Player 1', [['A', 'D'], 'Move'], [['W'], 'Rotate'], [['S'], 'Soft drop'], [['Space'], 'Hard drop'], [['Q'], 'Hold'],
  'Player 2', [['←', '→'], 'Move'], [['↑'], 'Rotate'], [['↓'], 'Soft drop'], [['Enter'], 'Hard drop'], [['/'], 'Hold'],
  'Game', [['P'], 'Pause menu'], [['R'], 'Restart'], [['M'], 'Mute all'], [['U'], 'Music'], [['H'], 'Help']];
// the one-board legend is built from your key bindings (Settings)
function soloKeyRows() {
  const rows = ['Play'];
  ACTIONS.forEach(([a, label]) => {
    const keys = settings.keys[a].filter(Boolean).map(keyLabel);
    if (keys.length) rows.push([keys, label]);
  });
  return rows.concat(GAME_KEY_ROWS);
}
function renderKeys(versus) {
  const box = $('keys');
  while (box.firstChild) box.removeChild(box.firstChild);
  (versus ? KEY_ROWS_VERSUS : soloKeyRows()).forEach((row) => {
    if (typeof row === 'string') { box.appendChild(el('div', 'sec', row)); return; }
    const caps = el('span', 'caps');
    row[0].forEach((k) => caps.appendChild(el('kbd', /^[←→↑↓]$/.test(k) ? 'arrow' : '', k)));
    box.appendChild(caps);
    box.appendChild(el('span', '', row[1]));
  });
}


// ---------- "This game" card ----------
const STAT_ROWS = [['pieces', 'Pieces'], ['pps', 'Pieces / sec'], ['tspins', 'T-spins'], ['tetrises', 'Tetrises'], ['maxCombo', 'Best combo']];
const statEls = {};
STAT_ROWS.forEach(([key, label]) => {
  const box = $('gstats');
  box.appendChild(el('span', '', label));
  statEls[key] = box.appendChild(el('b', '', '0'));
});
function statValue(g, key) {
  return key === 'pps' ? (g.time > 0 ? (g.pieces / (g.time / 1000)).toFixed(2) : '0.00') : g[key];
}
function renderGameStats() {
  STAT_ROWS.forEach(([key]) => {
    setText(statEls[key], mode === 'versus' ? statValue(g1, key) + ' / ' + statValue(g2, key) : statValue(g1, key));
  });
}

// ---------- rotating tips ----------
const TIPS = [
  'Press C to hold a piece you can\'t place yet. You get one hold per piece.',
  'Keep one column free on the edge and wait for an I piece: that\'s a Tetris (800 points).',
  'A T piece slid into a tight slot and rotated is a T-spin, worth far more than a normal clear.',
  'Two Tetrises or T-spin clears in a row earn back-to-back: x1.5 points.',
  'After a piece lands you have half a second to slide it. Use it to tuck pieces under overhangs.',
  'Clear rows on consecutive pieces to build a combo: +50 per link, times your level.',
  'In 2 Players, your attacks cancel the garbage waiting for you before they reach your opponent.',
  'The dashed outline shows where the piece will land. Check it before you hard drop.',
  'Sprint 40 rewards speed: hold, plan with Next, and don\'t over-think every piece.',
  'Survival: the bar beside the board fills up before the next grey row appears. Clear rows to make room.',
  'Hard mode hides the landing outline. Learn to read the stack by eye.',
  'Puzzle tip: the piece list is fixed, so plan every piece before you place the first one.',
  'Against the computer, clearing 2+ rows at once sends garbage over to its board.',
  'Daily: the pieces are the same for everyone today. Press Share result to compare scores.',
  'Trainer: the green outline is what the computer would do. Ask yourself why before you copy it.',
  'Build your own puzzle in Puzzle maker and send the link to a friend.',
  'Pause (P) opens a menu with Settings, so you can change your keys any time.',
];

// ---------- floating tetrominoes in the background ----------
function buildBackground() {
  const bg = $('bg');
  for (let i = 0; i < 18; i++) {
    const kind = KINDS[i % KINDS.length];
    const size = 14 + Math.floor(Math.random() * 22);
    const fp = el('div', 'fp ' + kind);
    fp.style.left = Math.floor(Math.random() * 96) + '%';
    fp.style.animationDuration = 22 + Math.floor(Math.random() * 30) + 's';
    fp.style.animationDelay = '-' + Math.floor(Math.random() * 50) + 's';
    SHAPES[kind].forEach(([x, y]) => {
      const c = el('div', 'fc');
      c.style.width = c.style.height = size - 2 + 'px';
      c.style.left = x * size + 'px';
      c.style.top = y * size + 'px';
      fp.appendChild(c);
    });
    bg.appendChild(fp);
  }
}
