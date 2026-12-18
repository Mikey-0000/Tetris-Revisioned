// maker.js: the puzzle maker (draw a board, pick the pieces, check it can be solved, play it, share a link)
// and the "share" helpers for the daily challenge. Needs: puzzles.js, solver.js, menu.js, main.js state.
const maker = { rows: [], pieces: [], goal: 1, checked: null };   // rows: bottom-first, each an array of 10 booleans
const MAKER_ROWS = PUZZLE_MAX_ROWS;
function makerReset() {
  maker.rows = Array.from({ length: MAKER_ROWS }, () => Array(COLS).fill(false));
  maker.pieces = []; maker.goal = 1; maker.checked = null;
}
makerReset();

// the puzzle in the editor as text, or an error message
function makerPuzzle() {
  const rows = maker.rows.map((r) => r.map((b) => (b ? 'X' : '.')).join(''));
  while (rows.length && !rows[rows.length - 1].includes('X')) rows.pop();   // drop empty rows at the top
  const p = { name: 'Custom puzzle', hint: 'A puzzle someone made.', rows, pieces: maker.pieces.slice(), goal: maker.goal };
  return { p, err: validatePuzzle(p) };
}
function makerSay(text, good) {
  const m = $('mkMsg'); m.textContent = text; m.className = 'note ' + (good === true ? 'ok' : good === false ? 'bad' : '');
}
function renderMaker() {
  const grid = $('mkGrid');
  while (grid.firstChild) grid.removeChild(grid.firstChild);
  for (let r = MAKER_ROWS - 1; r >= 0; r--) {   // top of the screen = last row
    for (let c = 0; c < COLS; c++) {
      const b = el('button', 'mkcell' + (maker.rows[r][c] ? ' on' : ''));
      b.setAttribute('aria-label', 'row ' + (r + 1) + ' column ' + (c + 1));
      b.addEventListener('click', () => { maker.rows[r][c] = !maker.rows[r][c]; maker.checked = null; renderMaker(); });
      grid.appendChild(b);
    }
  }
  const list = $('mkPieces');
  while (list.firstChild) list.removeChild(list.firstChild);
  if (!maker.pieces.length) list.appendChild(el('span', 'note', 'No pieces yet. Add some below, in the order they will fall.'));
  maker.pieces.forEach((k) => list.appendChild(el('span', 'chip k-' + k, k)));
  $('mkGoalV').textContent = maker.goal;
}
function makerCheck() {   // true when the puzzle is valid and the solver found an answer
  const { p, err } = makerPuzzle();
  if (err) { makerSay(err, false); return false; }
  const r = solvePuzzle(p);
  if (r.plan) { maker.checked = encodePuzzle(p); makerSay('Solvable ✓  There is a way to clear ' + p.goal + ' line' + (p.goal > 1 ? 's' : '') + ' with these pieces.', true); return true; }
  maker.checked = null;
  makerSay(r.gaveUp ? 'Could not tell: the puzzle is too open to check. Use fewer pieces.' : 'No solution. Nothing you can do with these pieces clears ' + p.goal + ' line' + (p.goal > 1 ? 's' : '') + '.', false);
  return false;
}
function puzzleLink(p) {
  const base = typeof location !== 'undefined' ? location.href.split('#')[0] : '';
  return base + '#puzzle=' + encodeURIComponent(encodePuzzle(p));
}
function copyText(text, inputEl) {   // copy to the clipboard, and always show the text so it can be copied by hand
  if (inputEl) { inputEl.value = text; inputEl.classList.remove('hidden'); try { inputEl.focus(); inputEl.select(); } catch (e) { /* ignore */ } }
  try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => false); } catch (e) { /* ignore */ }
  return Promise.resolve(false);
}
function makerShare() {
  if (!makerCheck()) return;
  const { p } = makerPuzzle();
  copyText(puzzleLink(p), $('mkLink')).then((ok) => makerSay((ok ? 'Link copied ✓ ' : 'Copy the link below. ') + 'Anyone who opens it plays your puzzle.', true));
}
function makerPlay() {
  const { p, err } = makerPuzzle();
  if (err) { makerSay(err, false); return; }
  hidePanel(); paused = false; appEl.classList.remove('paused');
  startMode('puzzle', { puzzle: p });
}
function loadPuzzleFromHash() {   // a link like  ...tetris.html#puzzle=XXX....|OI|1
  const h = typeof location !== 'undefined' ? location.hash : '';
  if (!h.startsWith('#puzzle=')) return false;
  let text = '';
  try { text = decodeURIComponent(h.slice(8)); } catch (e) { return false; }
  const p = parsePuzzle(text);
  if (!p) return false;
  startMode('puzzle', { puzzle: p });
  return true;
}
PANEL_HOOKS.maker = () => { $('mkLink').classList.add('hidden'); renderMaker(); };

function shareDaily() {
  const text = 'Tetris Daily ' + todayKey() + ': ' + g1.score + ' points, ' + g1.lines + ' lines. Can you beat it?';
  copyText(text, $('dailyShareBox')).then((ok) => { $('shareDaily').textContent = ok ? 'Copied ✓' : 'Copy the text below'; });
}

function bindMaker() {
  KINDS.forEach((k) => {
    const b = el('button', 'chip k-' + k, k);
    b.addEventListener('click', () => { if (maker.pieces.length < PUZZLE_MAX_PIECES) { maker.pieces.push(k); maker.checked = null; renderMaker(); } });
    $('mkAdd').appendChild(b);
  });
  $('mkUndo').addEventListener('click', () => { maker.pieces.pop(); maker.checked = null; renderMaker(); });
  $('mkGoalMinus').addEventListener('click', () => { maker.goal = Math.max(1, maker.goal - 1); maker.checked = null; renderMaker(); });
  $('mkGoalPlus').addEventListener('click', () => { maker.goal = Math.min(8, maker.goal + 1); maker.checked = null; renderMaker(); });
  $('mkClear').addEventListener('click', () => { makerReset(); makerSay(''); $('mkLink').classList.add('hidden'); renderMaker(); });
  $('mkCheck').addEventListener('click', makerCheck);
  $('mkPlay').addEventListener('click', makerPlay);
  $('mkShare').addEventListener('click', makerShare);
  $('mkClose').addEventListener('click', closePanel);
  $('shareDaily').addEventListener('click', shareDaily);
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('hashchange', loadPuzzleFromHash);
}
