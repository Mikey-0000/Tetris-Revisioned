// coop.js: Co-op. Two players, ONE board, one score. You take turns: player 1 (WASD, Space, Q) plays the 1st piece, player 2
// (arrows, Enter, /) the 2nd, and so on. Needs: input.js, state.js (g1, mode).
const COOP_P1 = { a: 'left', d: 'right', w: 'rotate', s: 'down', ' ': 'drop', q: 'hold' };
const COOP_P2 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rotate', ArrowDown: 'down', Enter: 'drop', '/': 'hold' };
const coopTurn = () => (g1.pieces % 2) + 1;           // whose piece is falling: 1 or 2
function coopKey(k) {                                  // key -> { who, action } or null
  if (COOP_P1[k]) return { who: 1, action: COOP_P1[k] };
  if (COOP_P2[k]) return { who: 2, action: COOP_P2[k] };
  return null;
}
let coopShown = 0;
function coopUI() {   // shows whose turn it is (the label over the board and the glow on that player's key pad)
  const t = coopTurn();
  if (t === coopShown) return;
  coopShown = t;
  g1.tag.textContent = 'CO-OP · PLAYER ' + t + (t === 1 ? ' · WASD' : ' · ARROWS');
  if (typeof refreshKeypad === 'function') refreshKeypad();
  if (typeof sfx === 'function' && g1.pieces > 0) sfx('rotate');
}
