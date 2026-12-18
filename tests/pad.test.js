// pad.test.js: gamepad button mapping.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const t = run();
const same = (a, b) => ['left', 'right', 'rotate', 'down', 'drop', 'hold'].every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
const pad = (...pressed) => ({ buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })), axes: [0, 0] });
ok('defaults match the old layout', t.PAD_BUTTONS[14] === 'left' && t.PAD_BUTTONS[15] === 'right' && t.PAD_BUTTONS[0] === 'rotate' && t.PAD_BUTTONS[12] === 'drop' && t.PAD_BUTTONS[13] === 'down' && t.PAD_BUTTONS[4] === 'hold');
// playing with a pad still works
t.startMode('marathon', { s1: 3 }); const x0 = t.g1.piece.x;
t.pads.list = [pad(14)]; t.ctx.navigator.getGamepads = () => t.pads.list; t.pollGamepads(); ok('D-pad left moves the piece', t.g1.piece.x === x0 - 1);
t.pads.list = [pad()]; t.pollGamepads();
// remap: button 5 becomes Rotate
t.openPanel('pad');
t.setPadCapture('rotate'); t.pads.list = [pad()]; t.pollGamepads(); ok('waiting for a button changes nothing yet', t.getPadCapture() === 'rotate');
t.pads.list = [pad(5)]; t.pollGamepads();
ok('the next button pressed is assigned', t.getPadCapture() === null && t.getPadMap().rotate.length === 1 && t.getPadMap().rotate[0] === 5 && t.PAD_BUTTONS[5] === 'rotate');
ok('a button does one thing only (5 used to be Hold)', !t.getPadMap().hold.includes(5));
ok('the old rotate buttons are free', t.PAD_BUTTONS[0] === undefined && t.PAD_BUTTONS[1] === undefined);
ok('the mapping is saved', JSON.parse(t.st['tetris-padmap']).rotate[0] === 5);
ok('the screen shows it', t.els.padList.children.length === 6 && /RB|button 5/.test(t.els.padList.children[2].children[0].textContent));
// Start and Back cannot be taken
t.setPadCapture('hold'); t.pads.list = [pad(9)]; t.pollGamepads(); ok('Start is not assignable', t.getPadCapture() === 'hold' && t.PAD_BUTTONS[9] === undefined);
t.pads.list = [pad()]; t.pollGamepads(); t.setPadCapture(null);
// while capturing, the game ignores the pad
t.closePanel(); t.startMode('marathon', { s1: 3 }); t.openPanel('pad'); t.closePanel();
t.pads.list = [pad(14)]; t.setPadCapture('left'); const xx = t.g1.piece.x; t.pollGamepads(); ok('while choosing, a press does not move the piece', t.g1.piece.x === xx); t.setPadCapture(null);
// status line
t.openPanel('pad'); t.pads.list = [pad(0, 3)]; t.pollGamepads(); ok('status lists pressed buttons', /1 gamepad connected/.test(t.els.padStatus.textContent) && /A/.test(t.els.padStatus.textContent) && /Y/.test(t.els.padStatus.textContent));
t.pads.list = []; t.pollGamepads(); ok('status without a pad', /No gamepad/.test(t.els.padStatus.textContent));
// clean-up of saved junk
const c = t.cleanPadMap({ left: [1, 1, 99, -1, 'x', 2], right: 'no', rotate: [2], drop: [], hold: null });
ok('junk is cleaned: only real buttons, no duplicates, defaults for bad entries', JSON.stringify(c.left) === '[1,2]' && JSON.stringify(c.right) === '[15]' && !c.rotate.includes(1) && !c.rotate.includes(2));
ok('two actions never share a button', (() => { const seen = new Set(); return Object.values(c).flat().every((b) => !seen.has(b) && seen.add(b)); })());
ok('null gives the defaults', same(t.cleanPadMap(null), t.PAD_DEFAULT_MAP));
ok('bad calls are refused', t.setPadButton('nope', 3) === false && t.setPadButton('left', 99) === false && t.setPadButton('left', 1.5) === false && t.setPadButton('left', -1) === false);
t.resetPadMap(); ok('reset restores everything', t.PAD_BUTTONS[0] === 'rotate' && t.PAD_BUTTONS[5] === 'hold' && same(t.getPadMap(), t.PAD_DEFAULT_MAP));
const u = run({ preset: { 'tetris-padmap': JSON.stringify({ left: [7] }) } }); ok('saved mapping loads at start', u.PAD_BUTTONS[7] === 'left');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
