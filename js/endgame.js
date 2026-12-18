// endgame.js: the game-over screen, saving a score, and the rule that decides when each mode has ended.
// Needs: state.js, modes.js and the feature files.
function showOver(title, msg, record) {
  if (replaying) { record = null; msg = msg.replace(/ — top 5!.*$/, '') + ' (replay)'; }   // watching a replay: nothing is saved
  else afterGame();
  if (ghost && !replaying && typeof ghostVerdict === 'function') msg += ghostVerdict();
  if (stageIdx >= 0 && !replaying) msg += campaignNote();
  $('overTitle').textContent = title;
  $('overMsg').textContent = msg;
  $('again').textContent = puzzleSolved && !customPuzzle && puzzleIdx < packList().length - 1 ? 'Next puzzle' : mode === 'puzzle' && !puzzleSolved ? 'Try again' : 'Play again';
  if (replaying) $('again').textContent = 'Back to my game';
  else if (stageIdx >= 0 && stageNext >= 0) $('again').textContent = 'Next stage';
  pendingRecord = record;
  if (typeof offerOnline === 'function') offerOnline();
  $('raceBest').classList.toggle('hidden', replaying || !GHOST_MODES.includes(mode) || !loadBest()[mode]);
  $('shareReplay').classList.toggle('hidden', replaying); $('shareReplay').textContent = 'Share replay link';
  nameForm.classList.toggle('hidden', !record);
  $('saveReplay').classList.toggle('hidden', replaying);
  $('shareDaily').classList.toggle('hidden', mode !== 'daily' || replaying);
  overEl.classList.add('show');
  if (record) {
    nameInput.value = store.get('tetris-name') || '';
    try { nameInput.focus(); } catch (e) { /* ignore */ }
  }
}

function saveRecord() {
  if (!pendingRecord) return;
  const name = (nameInput.value || 'Player').trim() || 'Player';
  store.set('tetris-name', name);
  addScore(pendingRecord.mode, name, pendingRecord.value);
  pendingRecord = null;
  nameForm.classList.add('hidden');
  $('overMsg').textContent = 'Saved! Press R to play again.';
  refreshLB();
}

function endGame() {
  if (ended) return;
  const solo = g1;
  if (isTwoBoards(mode)) {
    if (!g1.over && !g2.over) return;
    ended = true;
    const winner = g1.over ? 2 : 1;
    sfx(mode === 'cpu' && winner === 2 ? 'gameover' : 'win');
    const me = mode === 'online' && netIsGuest() ? 2 : 1;
    const title = mode === 'cpu' ? (winner === 1 ? 'You win!' : 'Computer wins') : mode === 'online' ? (winner === me ? 'You win!' : 'You lose') : 'Player ' + winner + ' wins!';
    const sr = series ? seriesResult(winner) : null;
    showOver(sr ? sr.title : title, sr ? sr.msg : 'Score ' + g1.score + ' – ' + g2.score + '. Press R for a rematch.', null);
    if (series) $('again').textContent = series.again;
    return;
  }
  if (mode === 'zen' || mode === 'trainer') return;   // these never end
  if (mode === 'puzzle') {
    const pz = currentPuzzle();
    if (puzzleWon(solo, pz) && !solo.clearing) {
      ended = true; puzzleSolved = true; sfx('win');
      lastStars = 0;
      let msg = 'You solved the custom puzzle.';
      if (!customPuzzle) {
        const pack = packById(packId);
        lastStars = puzzleStars(pack, pz, solo);
        if (!replaying) recordPuzzleSolved(packId, puzzleIdx, lastStars);
        const par = typeof pz.par === 'number' ? pz.par : null;
        msg = starText(lastStars) + (pack.rating === 'time' ? '  ' + fmtTime(solo.time, true) : '  ' + solo.moves + ' moves' + (par ? ' (par ' + par + ')' : ''))
          + (puzzleIdx + 1 < packList().length ? '. On to the next one.' : '. That was the last puzzle in this pack!');
      }
      refreshPuzzleNav();
      showOver('Solved!', msg, null);
    } else if (solo.over || (!solo.piece && !solo.clearing)) {
      ended = true; sfx('gameover');
      showOver(solo.over ? 'Topped out' : 'Out of pieces', (puzzleWhyNot(solo, pz) || 'The pieces ran out.') + ' Press R to try again.', null);
    }
    return;
  }
  if (mode === 'survival') {
    if (solo.over) {
      ended = true; sfx('gameover');
      const ms = Math.round(solo.time);
      const rec = qualifies('survival', ms) ? { mode: 'survival', value: ms } : null;
      showOver('You survived ' + fmtTime(ms), solo.lines + ' lines cleared' + (rec ? ' — top 5! Enter your name:' : ''), rec);
    }
    return;
  }
  if (mode === 'cheese') {
    if (solo.garbageLeft() === 0 && !solo.clearing && !solo.over) {
      ended = true; sfx('win');
      const ms = Math.round(solo.time);
      const rec = qualifies('cheese', ms) ? { mode: 'cheese', value: ms } : null;
      showOver('All dug out!', 'Time ' + fmtTime(ms, true) + (rec ? ' — top 5! Enter your name:' : ''), rec);
    } else if (solo.over) {
      ended = true; sfx('gameover');
      showOver('Buried', solo.garbageLeft() + ' garbage rows left.', null);
    }
    return;
  }
  if (mode === 'sprint') {
    if (solo.lines >= SPRINT_GOAL) {
      ended = true; sfx('win');
      const ms = Math.round(solo.time);
      const rec = qualifies('sprint', ms) ? { mode: 'sprint', value: ms } : null;
      showOver('40 lines!', 'Time ' + fmtTime(ms, true) + (rec ? ' — top 5! Enter your name:' : ''), rec);
    } else if (solo.over) {
      ended = true; sfx('gameover');
      showOver('Topped out', 'You cleared ' + solo.lines + ' of ' + SPRINT_GOAL + ' lines.', null);
    }
    return;
  }
  if (TIME_LIMIT[mode] && solo.time >= TIME_LIMIT[mode] && !solo.over) {
    ended = true; sfx('win');
    const rec = qualifies(mode, solo.score) ? { mode, value: solo.score } : null;
    showOver("Time's up!", 'Score ' + solo.score + (rec ? ' — top 5! Enter your name:' : ''), rec);
    return;
  }
  if (mode === 'rogue' && solo.over) {
    ended = true; sfx('gameover');
    const rec = qualifies('rogue', solo.score) ? { mode: 'rogue', value: solo.score } : null;
    showOver('Run over', 'Reached round ' + rogue.round + ' · ' + solo.lines + ' lines · score ' + solo.score + (rec ? ' — top 5! Enter your name:' : ''), rec);
    return;
  }
  if (solo.over) {
    ended = true; sfx('gameover');
    const rec = HAS_LB.has(mode) && qualifies(mode, solo.score) ? { mode, value: solo.score } : null;
    showOver('Game over', 'Score ' + solo.score + (rec ? ' — top 5! Enter your name:' : ''), rec);
  }
}
