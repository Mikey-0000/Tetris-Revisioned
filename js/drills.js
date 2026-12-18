// drills.js: Trainer drills. Same trainer (a green outline shows the best move, you score a MATCH), but from a prepared start.
// `rows` are bottom-first like puzzles. `hints` give the one right answer for the first pieces (cells are [column, row], row 19 = bottom).
// Needs: constants.js, util.js. Uses startMode / mode from main.js when called.
const DRILLS = [
  { id: 'free', name: 'Free stacking', note: 'Stack freely. The green outline is the computer’s choice for every piece.' },
  { id: 'downstack', name: 'Downstack', cheese: 6, note: 'Dig out the grey rows. Follow the green outline to see the computer’s route.' },
  { id: 'tspinR', name: 'T-spin (right)', rows: ['XXXXXXXX.X', 'XXXXXXX...', '.........X'], first: ['T'],
    hints: [{ kind: 'T', cells: [[7, 18], [8, 18], [9, 18], [8, 19]] }],
    note: 'T-spin double. Slide the T under the overhang on the right, then rotate it into the slot.' },
  { id: 'tspinL', name: 'T-spin (left)', rows: ['X.XXXXXXXX', '...XXXXXXX', 'X.........'], first: ['T'],
    hints: [{ kind: 'T', cells: [[0, 18], [1, 18], [2, 18], [1, 19]] }],
    note: 'The same trick on the left side. Tuck the T under the overhang, then rotate it in.' },
  { id: 'opener', name: 'Opener', first: ['I', 'O', 'T', 'S', 'Z', 'L', 'J'],
    note: 'The same seven pieces every time (I O T S Z L J). See where the computer puts each, and try for a flat, clean stack.' },
];
const drillById = (id) => DRILLS.find((d) => d.id === id) || DRILLS[0];
let trainerDrill = (() => { const d = store.get('tetris-drill'); return DRILLS.some((x) => x.id === d) ? d : 'free'; })();

// the options the board needs for this drill
function drillOptions(id) {
  const d = drillById(id);
  return { drillName: d.id === 'free' ? '' : d.name, cheese: d.cheese || 0, startRows: d.rows || null, firstPieces: d.first || null, drillHints: d.hints || null };
}
function setDrill(id) {
  if (!DRILLS.some((d) => d.id === id)) return;
  trainerDrill = id; store.set('tetris-drill', id);
  startMode('trainer');
}
function refreshDrillUI() {
  const on = mode === 'trainer';
  $('drillRow').classList.toggle('hidden', !on);
  if (!on) return;
  Array.from($('drillPills').children).forEach((b) => b.classList.toggle('active', b.dataset.drill === trainerDrill));
  $('drillNote').textContent = drillById(trainerDrill).note;
}
function bindDrills() {
  DRILLS.forEach((d) => {
    const b = el('button', '', d.name); b.dataset.drill = d.id;
    b.addEventListener('click', () => { setDrill(d.id); b.blur(); });
    $('drillPills').appendChild(b);
  });
}
