// highlight.test.js: share a part of a replay.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const t = run();
const rep = { mode: 'marathon', s1: 5, s2: 0, inputs: '30.1.0;40.1.1;200.1.4', date: 1, summary: { text: 'x', steps: 600 } };
const plain = JSON.parse(t.replayToText(rep));
ok('no highlight: still 11 fields', plain.length === 11);
const withH = t.replayToText(rep, { from: 100, stop: 300 });
ok('highlight: 12 fields', JSON.parse(withH).length === 12);
const back = t.parseReplayText(withH);
ok('highlight: round trip', back && back.highlight.from === 100 && back.highlight.stop === 300 && back.inputs === rep.inputs);
ok('plain link has no highlight', t.parseReplayText(t.replayToText(rep)).highlight === null);
ok('bad highlights refused when making links', JSON.parse(t.replayToText(rep, { from: 300, stop: 100 })).length === 11 && JSON.parse(t.replayToText(rep, { from: -1, stop: 5 })).length === 11 && JSON.parse(t.replayToText(rep, { from: 1.5, stop: 9 })).length === 11 && JSON.parse(t.replayToText(rep, 'x')).length === 11);
const arr = JSON.parse(withH);
[[300, 100], [-5, 10], ['a', 'b'], null, [0, 1e9], { from: 1 }, { from: 1, stop: 1 }].forEach((h, i) => { const a = arr.slice(0, 11); a.push(h); ok('parse: bad highlight #' + i + ' refused', t.parseReplayText(JSON.stringify(a)) === null); });
ok('parse: 13 fields refused', t.parseReplayText(JSON.stringify(arr.concat([1]))) === null);
// playback: fast-forward to the start, pause at the end
t.startReplay(back);
ok('playback: starts fast', t.getReplayData().fast === true && t.getX().replaySpeed === 16);
let steps = 0;
while (!t.getReplayData().stopped && steps < 400) { t.tick(16.67 * 4); steps++; }
const st = t.getX();
ok('playback: slows down at the start', t.getX().replaySpeed === 1 && t.getReplayData().fast === false);
ok('playback: pauses at the end', t.getReplayData().stopped && t.getState().paused && st.simStep >= 300 && st.simStep < 340);
t.exitReplay();
// the editor
t.openHighlight(Object.assign({}, rep));
ok('editor: range covers the game', Number(t.els.hlStop.max) >= 600 && t.highlightRange().stop >= 600 && t.highlightRange().from === 0);
t.els.hlFrom.value = 700; t.els.hlStop.value = 640; const hr = t.highlightRange();
ok('editor: start never passes end', hr.from < hr.stop && t.cleanHighlight(hr) !== null);
t.els.hlFrom.value = 100; t.els.hlStop.value = 300; t.els.hlShare.L.click();
ok('editor: share button runs', /Link|Copy/.test(t.els.hlShare.textContent));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
