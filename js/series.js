// series.js: tournaments. Gauntlet = beat the computer on Easy, then Medium, then Hard. Bracket = four local players,
// two semi-finals and a final on one keyboard (2 Players mode, names on the boards).
// Needs: state.js (series, aiLevel), modes.js (startMode), endgame.js calls seriesResult(winner) when a match ends.
const GAUNTLET = ['easy', 'medium', 'hard'];
const seriesNames = () => (series && series.kind === 'bracket' ? series.names : null);

function bracketPair() {
  const s = series;
  return s.round === 0 ? [0, 1] : s.round === 1 ? [2, 3] : [s.winners[0], s.winners[1]];
}
function seriesStart() {   // (re)start the match the series is on
  const s = series;
  s.state = 'playing';
  if (s.kind === 'gauntlet') {
    aiLevel = GAUNTLET[s.round];
    startMode('cpu', { keepSeries: true });
    g1.tag.textContent = 'GAUNTLET ' + (s.round + 1) + '/' + GAUNTLET.length + ' · YOU';
  } else {
    const [a, b] = bracketPair();
    startMode('versus', { keepSeries: true });
    g1.tag.textContent = s.names[a].toUpperCase() + ' · WASD';
    g2.tag.textContent = s.names[b].toUpperCase() + ' · ARROWS';
  }
  hidePanel(); paused = false; appEl.classList.remove('paused');
}
function startGauntlet() { series = { kind: 'gauntlet', round: 0, state: 'playing', again: '' }; seriesStart(); }
const cleanNames = (list) => list.map((n, i) => (String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 10) || 'Player ' + (i + 1)));
function startBracket(names) {
  const list = Array.isArray(names) ? names : [];
  names = cleanNames([0, 1, 2, 3].map((i) => list[i]));
  series = { kind: 'bracket', names, round: 0, winners: [], state: 'playing', again: '' };
  seriesStart();
}
// a match ended: who won (1 = left board). Returns the text for the game-over screen.
function seriesResult(winner) {
  const s = series;
  if (s.kind === 'gauntlet') {
    if (winner === 1 && s.round < GAUNTLET.length - 1) { s.state = 'advance'; s.again = 'Next round'; return { title: 'Round ' + (s.round + 1) + ' won!', msg: 'Next: the computer on ' + GAUNTLET[s.round + 1] + '. Press R for the next round.' }; }
    if (winner === 1) { s.state = 'champion'; s.again = 'New gauntlet'; if (typeof noteGauntlet === 'function') noteGauntlet(); return { title: 'Gauntlet champion!', msg: 'You beat Easy, Medium and Hard. Press R to go again.' }; }
    s.state = 'lost'; s.again = 'Retry round'; return { title: 'Knocked out', msg: 'The computer on ' + GAUNTLET[s.round] + ' won round ' + (s.round + 1) + '. Press R to retry it.' };
  }
  const [a, b] = bracketPair(), w = winner === 1 ? a : b;
  if (s.round < 2) {
    s.winners.push(w); s.round++; s.state = 'advance'; s.again = s.round === 2 ? 'Final' : 'Next match';
    const [na, nb] = bracketPair().length && s.round === 2 ? [s.winners[0], s.winners[1]] : [2, 3];
    return { title: s.names[w] + ' advances!', msg: 'Next: ' + s.names[na] + ' vs ' + s.names[nb] + '. Press R to start.' };
  }
  s.state = 'done'; s.again = 'New bracket';
  return { title: s.names[w] + ' wins the bracket!', msg: 'Press R for a new bracket with the same players.' };
}
function seriesContinue() {   // R / the big button on the game-over screen
  const s = series;
  if (s.kind === 'gauntlet') { if (s.state === 'champion') s.round = 0; else if (s.state === 'advance') s.round++; }
  else if (s.state === 'done') { s.round = 0; s.winners = []; }
  seriesStart();
}
function renderSeries() { /* the panel has fixed text; nothing to redraw */ }
PANEL_HOOKS.series = renderSeries;
function bindSeries() {
  $('btnSeries').addEventListener('click', (e) => { openPanel('series'); e.currentTarget.blur(); });
  $('serGauntlet').addEventListener('click', startGauntlet);
  $('serBracket').addEventListener('click', () => startBracket([$('serN1').value, $('serN2').value, $('serN3').value, $('serN4').value]));
  $('serClose').addEventListener('click', closePanel);
}
