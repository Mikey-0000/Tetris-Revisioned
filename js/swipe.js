// swipe.js: touch controls on the board itself.
//   drag sideways = move, drag down = soft drop, tap = rotate, quick flick down = hard drop, quick flick up = hold.
// Only touch / pen input counts (a mouse does nothing here). Needs: input.js (perform), main.js (g1), settings.js.
const swipe = { on: false, x0: 0, y0: 0, t0: 0, mx: 0, my: 0, dragged: false };

function swipeCell() { return (g1.boardEl.offsetWidth || 240) / COLS; }

function swipeDown(e) {
  if (!settings.swipe || e.pointerType === 'mouse') return;
  swipe.on = true; swipe.x0 = e.clientX; swipe.y0 = e.clientY; swipe.t0 = e.timeStamp;
  swipe.mx = 0; swipe.my = 0; swipe.dragged = false;
  if (e.preventDefault) e.preventDefault();
}
function swipeMove(e) {
  if (!swipe.on) return;
  const c = swipeCell(), dx = e.clientX - swipe.x0, dy = e.clientY - swipe.y0;
  if (Math.abs(dx) > c * 0.6 || Math.abs(dy) > c * 0.6) swipe.dragged = true;
  const sx = Math.trunc(dx / c), sy = Math.trunc(dy / c);
  while (swipe.mx < sx) { perform(g1, 'right'); swipe.mx++; }
  while (swipe.mx > sx) { perform(g1, 'left'); swipe.mx--; }
  while (swipe.my < sy) { perform(g1, 'down'); swipe.my++; }
}
function swipeUp(e) {
  if (!swipe.on) return;
  swipe.on = false;
  const c = swipeCell(), dx = e.clientX - swipe.x0, dy = e.clientY - swipe.y0, dt = e.timeStamp - swipe.t0;
  if (!swipe.dragged && dt < 300) perform(g1, 'rotate');
  else if (dt < 350 && Math.abs(dx) < c * 2.5 && dy > c * 3) perform(g1, 'drop');
  else if (dt < 350 && Math.abs(dx) < c * 2.5 && dy < -c * 2.5) perform(g1, 'hold');
}
function bindSwipe() {
  const b = g1.boardEl;
  b.addEventListener('pointerdown', swipeDown);
  b.addEventListener('pointermove', swipeMove);
  b.addEventListener('pointerup', swipeUp);
  b.addEventListener('pointercancel', () => { swipe.on = false; });
}
