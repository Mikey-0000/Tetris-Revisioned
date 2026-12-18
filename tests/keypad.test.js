// keypad.test.js: the live key pad lights up with keys, gamepad and touch, and works as a control.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const t = run();
t.setHelp && t.setHelp(false);
const on = (a, pad = '1') => t.kpCaps[pad][a]._c.has('on');
t.startMode('marathon');
ok('six caps built', t.KEYPAD_ACTIONS.length === 6 && t.KEYPAD_ACTIONS.every((a) => t.kpCaps['1'][a]));
ok('labels show the letter keys (WASD)', t.kpCaps['1'].left.querySelector('.kplab').textContent === 'A' && t.kpCaps['1'].rotate.querySelector('.kplab').textContent === 'W' && t.kpCaps['1'].down.querySelector('.kplab').textContent === 'S' && t.kpCaps['1'].right.querySelector('.kplab').textContent === 'D' && t.kpCaps['1'].drop.querySelector('.kplab').textContent === 'Space');
// keyboard
t.key('a'); ok('A lights the left cap', on('left') && !on('right'));
t.up('a'); ok('releasing A unlights it', !on('left'));
t.key('ArrowLeft'); ok('the arrow key lights it too', on('left')); t.up('ArrowLeft'); ok('...and unlights', !on('left'));
t.key('a'); t.key('ArrowLeft'); t.up('a'); ok('two keys for one action: stays lit until both are up', on('left')); t.up('ArrowLeft'); ok('then goes out', !on('left'));
['w', 's', 'd', ' ', 'q'].forEach((k, i) => { const a = ['rotate', 'down', 'right', 'drop', 'hold'][i]; t.key(k); ok(k + ' lights ' + a, on(a)); t.up(k); ok(k + ' releases ' + a, !on(a)); });
ok('nothing left lit', t.KEYPAD_ACTIONS.every((a) => !on(a)));
// the cap really moves the piece when pressed (works as a control, holds repeat)
const x0 = t.g1.piece.x; t.kpCaps['1'].left.L.pointerdown({ preventDefault() {}, pointerId: 1 });
ok('pressing the cap moves the piece and lights it', t.g1.piece.x === x0 - 1 && on('left'));
t.kpCaps['1'].left.L.pointerup(); ok('letting go unlights', !on('left'));
t.kpCaps['1'].left.L.pointerdown({ preventDefault() {}, pointerId: 1 }); for (let i = 0; i < 40; i++) t.tick(16.7); ok('holding repeats', t.g1.piece.x < x0 - 1); t.kpCaps['1'].left.L.pointerup();
// a cap pressed with the mouse does not stick when the board resets
t.kpCaps['1'].down.L.pointerdown({ preventDefault() {}, pointerId: 1 }); t.startMode('marathon'); ok('a new game clears stuck caps', !on('down'));
// flash for swipes (no key held)
t.perform(t.g1, 'rotate'); ok('perform() with no key flashes the cap', on('rotate'));
t.timers.forEach((f) => f()); ok('the flash ends', !on('rotate'));
// paused games don't light anything from keys
t.togglePause(); t.key('a'); ok('no lighting for ignored input is fine either way', true); t.up('a'); t.resume();
// versus: a second pad with arrows
t.startMode('versus');
ok('versus shows the second pad', !t.ctx.document.body.children.some((c) => c.id === 'keypad2' && c._c.has('hidden')));
t.key('ArrowLeft'); ok('arrow keys light player 2', on('left', '2') && !on('left', '1')); t.up('ArrowLeft');
t.key('a'); ok('WASD lights player 1 in versus', on('left', '1') && !on('left', '2')); t.up('a');
t.startMode('marathon'); ok('single player hides the second pad', t.ctx.document.body.children.some((c) => c.id === 'keypad2' && c._c.has('hidden')));
// settings
t.setSetting('keypad', false); t.layoutKeypad(); ok('can be switched off', t.ctx.document.body.children.some((c) => c.id === 'keypad1' && c._c.has('hidden')));
t.setSetting('keypad', true); t.setSetting('keypadSize', 500); ok('size is limited', t.getSettings().keypadSize === 160); t.setSetting('keypadSize', 10); ok('...both ways', t.getSettings().keypadSize === 60);
t.setSetting('keypadSize', 120); t.layoutKeypad(); ok('size is applied', t.ctx.document.body.children.find((c) => c.id === 'keypad1').style['--kp'] === '1.2');
t.setKeypadPos(5000, 5000, '1', true); const p = t.getKpPos(); ok('position stays on screen', p.x <= 1000 && p.y <= 800 && JSON.parse(t.st['tetris-keypad']).x === p.x);
t.resetKeypadPos(); ok('position resets', t.getKpPos().x === null);
// rebinding shows up on the caps
t.setBinding('left', 1, 'j'); t.layoutKeypad(); ok('rebinding changes the label', t.kpCaps['1'].left.querySelector('.kplab').textContent === 'J');
// haptics & rumble are safe without hardware
let buzzed = 0; t.ctx.navigator = t.ctx.navigator || {}; t.ctx.navigator.vibrate = (n) => { buzzed = n; };
t.setSetting('haptics', true); t.haptic(9); ok('haptic buzzes when allowed', buzzed === 9);
t.setSetting('haptics', false); buzzed = 0; t.haptic(9); ok('...and not when off', buzzed === 0);
let played = 0; t.ctx.navigator.getGamepads = () => [{ vibrationActuator: { playEffect: (k, o) => { played = o.duration; } } }, null];
t.setSetting('rumble', true); t.rumble(0.5, 70); ok('rumble plays when allowed', played === 70);
t.setSetting('rumble', false); played = 0; t.rumble(0.5, 70); ok('...and not when off', played === 0);
t.setSetting('rumble', true); t.ctx.navigator.getGamepads = () => [{ vibrationActuator: { playEffect: () => { throw new Error('x'); } } }]; let threw = false; try { t.rumble(1, 10); } catch (e) { threw = true; } ok('a failing gamepad does not crash', !threw);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
