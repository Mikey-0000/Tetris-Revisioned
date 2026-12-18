// coach.test.js: tournaments, campaign and the trainer's explanations.
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const text = (t, id) => t.els[id].textContent;
const STEP = 1000 / 60;
const settle = (t, n) => { for (let i = 0; i < n; i++) t.tick(STEP); };
const win = (t, who) => { const loser = who === 1 ? t.g2 : t.g1; loser.over = true; settle(t, 2); };

// ---- trainer explanations ----
{
  const E = run().aiExplain;
  const empty = () => Array.from({ length: 20 }, () => Array(10).fill(null));
  const put = (g, cells) => { cells.forEach(([x, y]) => { g[y][x] = 'P'; }); return g; };
  const base = () => { const g = empty(); for (let x = 0; x < 9; x++) g[19][x] = 'X'; return g; };   // bottom row full except column 9
  ok('explain: the better spot clears a line', /clears 1 line/.test(E(put(base(), [[0, 18]]), put(base(), [[9, 19]]))));
  const holey = base(); holey[18][3] = 'X'; holey[19][3] = null;
  ok('explain: more holes', /more hole/.test(E(put(holey, [[3, 17]]), put(base(), [[1, 18]]))));
  const a = put(empty(), [[0, 19], [0, 18], [0, 17]]), b = put(empty(), [[0, 19], [1, 19], [2, 19]]);
  ok('explain: higher / bumpier', /bumpier|higher/.test(E(a, b)));
  ok('explain: always says something', typeof E(empty(), empty()) === 'string' && E(empty(), empty()).length > 5);
  const stats = run().aiBoardStats; const s = stats(put(base(), [[9, 19]]));
  ok('stats: a full row counts as a line', s.lines === 1);
  const t = run(); t.startMode('trainer', { s1: 3 }); t.g1.computeHint();
  // place the piece somewhere far from the hint
  const g = t.g1; const hintX = g.hint.cells[0][0]; const far = hintX < 5 ? 8 : 0;
  g.piece.x = far; t.perform(g, 'drop'); settle(t, 2);
  ok('trainer: a miss says why', g.trainer.total === 1 && (g.trainer.matches === 1 || /Computer prefers the green spot\. .+\./.test(g.toast.textContent)));
}

// ---- gauntlet ----
{
  const t = run(); t.startGauntlet();
  ok('gauntlet: starts vs Easy', t.getState().mode === 'cpu' && t.getAi() === 'easy' && /GAUNTLET 1\/3/.test(t.g1.tag.textContent));
  win(t, 1); ok('gauntlet: round 1 won', /Round 1 won/.test(text(t, 'overTitle')) && text(t, 'again') === 'Next round');
  t.key('r'); ok('gauntlet: R goes to the next round (Medium)', t.getAi() === 'medium' && !t.getX().ended && t.getSeries().round === 1);
  win(t, 2); ok('gauntlet: losing', /Knocked out/.test(text(t, 'overTitle')) && text(t, 'again') === 'Retry round');
  t.key('r'); ok('gauntlet: retry stays on the same round', t.getAi() === 'medium' && t.getSeries().round === 1);
  win(t, 1); t.key('r'); ok('gauntlet: Hard is the last round', t.getAi() === 'hard' && t.getSeries().round === 2);
  win(t, 1); ok('gauntlet: champion', /champion/i.test(text(t, 'overTitle')) && t.getSeries().state === 'champion');
  ok('gauntlet: achievement', !!t.loadStats().ach.gauntlet);
  t.key('r'); ok('gauntlet: champion then R = a new gauntlet', t.getSeries().round === 0 && t.getAi() === 'easy');
  t.key('r'); ok('gauntlet: R in the middle of a match restarts that match', t.getSeries().round === 0 && !t.getX().ended);
  t.startMode('marathon'); ok('gauntlet: choosing another mode ends the series', t.getSeries() === null);
  const big = run(); big.startGauntlet(); big.els.again.L.click({ currentTarget: { blur() {} } }); ok('gauntlet: the button restarts without crashing', !big.getX().ended);
}
// ---- bracket ----
{
  const t = run(); t.startBracket(['Ann', 'Bob', 'Cy', 'Di']);
  ok('bracket: semi-final 1 is Ann vs Bob', t.getState().mode === 'versus' && /ANN/.test(t.g1.tag.textContent) && /BOB/.test(t.g2.tag.textContent));
  win(t, 2); ok('bracket: Bob advances', /Bob advances/.test(text(t, 'overTitle')) && /Cy vs Di/.test(text(t, 'overMsg')));
  t.key('r'); ok('bracket: semi-final 2 is Cy vs Di', /CY/.test(t.g1.tag.textContent) && /DI/.test(t.g2.tag.textContent));
  win(t, 1); ok('bracket: Cy advances, the final is Bob vs Cy', /Cy advances/.test(text(t, 'overTitle')) && /Bob vs Cy/.test(text(t, 'overMsg')) && text(t, 'again') === 'Final');
  t.key('r'); ok('bracket: the final', /BOB/.test(t.g1.tag.textContent) && /CY/.test(t.g2.tag.textContent));
  win(t, 2); ok('bracket: champion', /Cy wins the bracket/.test(text(t, 'overTitle')) && t.getSeries().state === 'done');
  t.key('r'); ok('bracket: new bracket, same players', t.getSeries().round === 0 && /ANN/.test(t.g1.tag.textContent));
  const u = run(); u.startBracket(['<b>x</b>', '', 'a'.repeat(30), null]);
  ok('bracket: names are cleaned and filled in', /^bxb\|Player 2\|a{10}\|Player 4$/.test(u.getSeries().names.join('|')));
  const v = run(); v.startBracket('junk'); ok('bracket: junk input still makes 4 names', v.getSeries().names.length === 4);
}
// ---- campaign ----
{
  const t = run(); const S = t.STAGES;
  ok('campaign: 12 stages with unique ids', S.length === 12 && new Set(S.map((s) => s.id)).size === 12);
  ok('campaign: only the first is open', t.stageUnlocked(0) && !t.stageUnlocked(1) && t.startStage(1) === false);
  ok('campaign: starts stage 1', t.startStage(0) === true && t.getState().mode === 'marathon' && t.getStage() === 0 && /STAGE 1/.test(t.g1.tag.textContent));
  const lose = (i) => t.campaignAfter(Object.assign({ mode: S[i].mode || 'puzzle', value: 0, won: false, ai: S[i].ai, stars: 0, idx: 0, pack: S[i].pack }, {}));
  lose(0); ok('campaign: missing the goal clears nothing', !t.getCampaign().done.warmup);
  t.campaignAfter({ mode: 'marathon', value: 2500, won: false });
  ok('campaign: reaching the goal clears the stage and unlocks the next', t.getCampaign().done.warmup === true && t.stageUnlocked(1) && JSON.parse(t.st['tetris-campaign']).done.warmup === true);
  ok('campaign: the wrong mode does not count', (t.campaignAfter({ mode: 'sprint', value: 1, won: true }), !t.getCampaign().done.sprint));
  // each stage test accepts a good result and refuses a bad one
  const good = { warmup: { mode: 'marathon', value: 2000 }, sprint: { mode: 'sprint', won: true, value: 99000 }, cheese: { mode: 'cheese', won: true, value: 140000 }, 'cpu-easy': { mode: 'cpu', ai: 'easy', won: true },
    tspin: { mode: 'puzzle', pack: 'tspin', idx: 0, won: true, stars: 2 }, blitz: { mode: 'blitz', value: 3000 }, invisible: { mode: 'invisible', value: 1500 }, flip: { mode: 'flip', value: 2000 },
    'cpu-medium': { mode: 'cpu', ai: 'medium', won: true }, survival: { mode: 'survival', value: 60000 }, perfect: { mode: 'puzzle', pack: 'perfect', idx: 0, won: true, stars: 2 }, 'cpu-hard': { mode: 'cpu', ai: 'hard', won: true } };
  const bad = { warmup: { mode: 'marathon', value: 1999 }, sprint: { mode: 'sprint', won: true, value: 100001 }, cheese: { mode: 'cheese', won: false, value: 1 }, 'cpu-easy': { mode: 'cpu', ai: 'easy', won: false },
    tspin: { mode: 'puzzle', pack: 'tspin', idx: 0, won: true, stars: 1 }, blitz: { mode: 'blitz', value: 2999 }, invisible: { mode: 'invisible', value: 0 }, flip: { mode: 'flip', value: 1999 },
    'cpu-medium': { mode: 'cpu', ai: 'easy', won: true }, survival: { mode: 'survival', value: 59999 }, perfect: { mode: 'puzzle', pack: 'perfect', idx: 1, won: true, stars: 3 }, 'cpu-hard': { mode: 'cpu', ai: 'hard', won: false } };
  S.forEach((s) => { ok('stage ' + s.id + ': a good result passes', s.test(good[s.id]) === true); ok('stage ' + s.id + ': a bad result fails', s.test(bad[s.id]) === false); });
  // play it through, in order
  const u = run(); S.forEach((s, i) => { ok('campaign: stage ' + (i + 1) + ' can be started once the one before is cleared', u.startStage(i) === true && (s.pack ? u.getState().mode === 'puzzle' : u.getState().mode === s.mode) && (!s.ai || u.getAi() === s.ai)); u.campaignAfter(Object.assign({ mode: 'x' }, good[s.id])); });
  ok('campaign: all cleared', S.every((s) => u.getCampaign().done[s.id]) && !!u.loadStats().ach.campaign);
  // end-of-game screen
  const w = run(); w.startStage(0); w.g1.score = 2500; w.g1.over = true; settle(w, 3);
  ok('campaign: game-over screen says Stage cleared and offers the next', /Stage cleared/.test(text(w, 'overMsg')) && text(w, 'again') === 'Next stage');
  w.key('r'); ok('campaign: R / the button starts the next stage', w.getStage() === 1 && w.getState().mode === 'sprint');
  const x = run(); x.startStage(0); x.g1.score = 10; x.g1.over = true; settle(x, 3);
  ok('campaign: a miss shows the goal and retries the same stage', /Goal not reached/.test(text(x, 'overMsg')) && (x.key('r'), x.getStage() === 0));
  x.startMode('sprint'); ok('campaign: picking another mode leaves the campaign', x.getStage() === -1);
  const j = run({ preset: { 'tetris-campaign': JSON.stringify({ done: { warmup: true, nope: true, sprint: 'yes' } }) } });
  ok('campaign: junk storage cleaned', j.getCampaign().done.warmup === true && !j.getCampaign().done.nope && !j.getCampaign().done.sprint);
  ok('campaign: broken storage ok', Object.keys(run({ preset: { 'tetris-campaign': '{' } }).getCampaign().done).length === 0);
  const rows = run(); rows.openPanel('campaign'); ok('campaign: panel lists 12 stages', rows.els.stageList.children.length === 12 && /0 of 12/.test(text(rows, 'campaignCount')));
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
