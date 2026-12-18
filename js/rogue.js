// rogue.js: Roguelike run. Clear a few lines to finish a round, then pick 1 of 3 boosts (some with a catch).
// The run ends when you top out. Rounds get longer; boosts stack. Replays are off for this mode (your choices happen between steps).
// Needs: state.js, game.js (mods), menu.js (openPanel).
const ROGUE_BOOSTS = [
  { id: 'slow', name: 'Slow motion', desc: 'Pieces fall 20% slower.', apply: (g) => { g.gravity *= 0.8; } },
  { id: 'sticky', name: 'Sticky floor', desc: 'Pieces take 250 ms longer to lock.', apply: (g) => { g.lockMs += 250; } },
  { id: 'tidy', name: 'Tidy up', desc: 'The 3 bottom rows vanish right now.', apply: (g) => { rogueRemoveRows(g, 3); } },
  { id: 'wipe', name: 'Clean slate', desc: 'The whole board is cleared right now.', apply: (g) => { rogueRemoveRows(g, ROWS); }, rare: true },
  { id: 'mult', name: 'Score booster', desc: 'All points ×1.25.', apply: (g) => { g.mods.mult *= 1.25; } },
  { id: 'spin', name: 'T-spin master', desc: 'T-spins score double.', apply: (g) => { g.mods.tspin *= 2; } },
  { id: 'gamble', name: 'High stakes', desc: 'Garbage rises from below, but all points ×2.', apply: (g) => { g.fxMode = 'rise'; g.riseTimer = 0; g.mods.mult *= 2; }, risky: true },
  { id: 'rush', name: 'Rush job', desc: 'Pieces fall 30% faster, but all points ×1.6.', apply: (g) => { g.gravity *= 1.3; g.mods.mult *= 1.6; }, risky: true },
];
const ROGUE_GOAL = (round) => 8 + 2 * (round - 1);       // lines needed to finish a round
let rogueChoices = [];
function rogueRemoveRows(g, n) {                          // the bottom n rows disappear and everything above drops
  for (let i = 0; i < n; i++) { g.grid.pop(); g.grid.unshift(Array(COLS).fill(null)); }
}
function rogueStart(seed) {
  rogue = { round: 1, start: 0, goal: ROGUE_GOAL(1), picked: [], seed: seed >>> 0 };
  rogueChoices = [];
}
// three different boosts for this round, chosen from the run seed (the same seed always offers the same choices)
function rogueOffer(run, taken) {
  const rng = mulberry32((run.seed + run.round * 7919) >>> 0);
  const pool = ROGUE_BOOSTS.filter((b) => !(b.id === 'gamble' && taken.includes('gamble')) && !(b.id === 'wipe' && rng() < 0.6));
  const out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}
function rogueCheck() {   // called after each step: has the round been won?
  if (mode !== 'rogue' || !rogue || ended || g1.over || g1.clearing) return false;
  if (g1.lines - rogue.start < rogue.goal) return false;
  rogue.round++; rogue.start = g1.lines; rogue.goal = ROGUE_GOAL(rogue.round);
  rogueChoices = rogueOffer(rogue, rogue.picked);
  sfx('win');
  openPanel('rogue');
  return true;
}
function roguePick(i) {
  const b = rogueChoices[i];
  if (!b || !rogue) return false;
  b.apply(g1); rogue.picked.push(b.id);
  rogueChoices = [];
  hidePanel(); g1.popup(b.name.toUpperCase() + '!');
  rogueHud();
  return true;
}
const rogueBoost = (id) => ROGUE_BOOSTS.find((b) => b.id === id);
function rogueHud() {
  if (mode === 'rogue' && rogue) g1.tag.textContent = 'RUN · ROUND ' + rogue.round + ' · ' + Math.max(0, rogue.goal - (g1.lines - rogue.start)) + ' LINES TO GO';
}
function renderRogue() {
  const box = $('rogueChoices');
  while (box.firstChild) box.removeChild(box.firstChild);
  $('rogueTitle').textContent = 'Round ' + (rogue ? rogue.round - 1 : 0) + ' cleared!';
  rogueChoices.forEach((b, i) => {
    const btn = el('button', b.risky ? 'risky' : '');
    btn.appendChild(el('b', '', b.name + (b.risky ? ' ⚠' : '')));
    btn.appendChild(el('span', 'note', b.desc));
    btn.addEventListener('click', () => roguePick(i));
    box.appendChild(btn);
  });
  const have = rogue ? rogue.picked.map((id) => rogueBoost(id).name) : [];
  $('rogueHave').textContent = have.length ? 'Your boosts: ' + have.join(', ') : '';
}
PANEL_HOOKS.rogue = renderRogue;
