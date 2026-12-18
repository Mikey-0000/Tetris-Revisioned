// campaign.js: a chain of stages (each one a normal mode with a goal). Clear a stage to unlock the next.
// Needs: state.js, modes.js, stats.js (gameInfo is called by afterGame), puzzles.js (setPack), series via startMode.
const CAMPAIGN_KEY = 'tetris-campaign';
const STAGES = [
  { id: 'warmup', name: 'Warm up', mode: 'marathon', goal: 'Score 2,000 in Marathon', test: (i) => i.mode === 'marathon' && i.value >= 2000 },
  { id: 'sprint', name: 'Quick hands', mode: 'sprint', goal: 'Clear 40 lines in under 1:40', test: (i) => i.mode === 'sprint' && i.won && i.value <= 100000 },
  { id: 'cheese', name: 'Dig in', mode: 'cheese', goal: 'Dig out all the garbage in under 2:30', test: (i) => i.mode === 'cheese' && i.won && i.value <= 150000 },
  { id: 'cpu-easy', name: 'First opponent', mode: 'cpu', ai: 'easy', goal: 'Beat the computer on Easy', test: (i) => i.mode === 'cpu' && i.ai === 'easy' && i.won },
  { id: 'tspin', name: 'Spin class', pack: 'tspin', goal: 'Solve "First spin" with 2 or more stars', test: (i) => i.mode === 'puzzle' && i.pack === 'tspin' && i.idx === 0 && i.won && i.stars >= 2 },
  { id: 'blitz', name: 'Blitz', mode: 'blitz', goal: 'Score 3,000 in Blitz', test: (i) => i.mode === 'blitz' && i.value >= 3000 },
  { id: 'invisible', name: 'Lights out', mode: 'invisible', goal: 'Score 1,500 in Invisible', test: (i) => i.mode === 'invisible' && i.value >= 1500 },
  { id: 'flip', name: 'Upside down', mode: 'flip', goal: 'Score 2,000 in Flip', test: (i) => i.mode === 'flip' && i.value >= 2000 },
  { id: 'cpu-medium', name: 'Getting serious', mode: 'cpu', ai: 'medium', goal: 'Beat the computer on Medium', test: (i) => i.mode === 'cpu' && i.ai === 'medium' && i.won },
  { id: 'survival', name: 'Stay alive', mode: 'survival', goal: 'Survive for 1 minute', test: (i) => i.mode === 'survival' && i.value >= 60000 },
  { id: 'perfect', name: 'Clean sweep', pack: 'perfect', goal: 'Solve the first Perfect clear puzzle with 2 or more stars', test: (i) => i.mode === 'puzzle' && i.pack === 'perfect' && i.idx === 0 && i.won && i.stars >= 2 },
  { id: 'cpu-hard', name: 'Final boss', mode: 'cpu', ai: 'hard', goal: 'Beat the computer on Hard', test: (i) => i.mode === 'cpu' && i.ai === 'hard' && i.won },
];
function loadCampaign() {
  try {
    const o = JSON.parse(store.get(CAMPAIGN_KEY) || '{}'), done = {};
    if (o && o.done && typeof o.done === 'object') STAGES.forEach((s) => { if (o.done[s.id] === true) done[s.id] = true; });
    return { done };
  } catch (e) { return { done: {} }; }
}
let campaign = loadCampaign();
const stageUnlocked = (i) => i === 0 || !!campaign.done[STAGES[i - 1].id];
const stagesCleared = () => STAGES.filter((s) => campaign.done[s.id]).length;
let stageNote = '', stageNext = -1;   // text for the game-over screen; the stage to offer next

function startStage(i) {
  if (!(i >= 0 && i < STAGES.length) || !stageUnlocked(i)) return false;
  const s = STAGES[i];
  hidePanel(); paused = false; appEl.classList.remove('paused');
  if (s.pack) { packId = s.pack; puzzleIdx = 0; }
  if (s.ai) aiLevel = s.ai;
  startMode(s.pack ? 'puzzle' : s.mode, { stage: i });
  g1.tag.textContent = 'STAGE ' + (i + 1) + ' · ' + s.name.toUpperCase();
  const t = $('tip'); if (t) t.textContent = 'Goal: ' + s.goal;
  return true;
}
// called when a game ends (from afterGame, with the stats of that game)
function campaignAfter(info) {
  stageNote = ''; stageNext = -1;
  if (stageIdx < 0) return;
  const s = STAGES[stageIdx];
  if (!s.test(info)) { stageNote = ' · Goal not reached: ' + s.goal + '.'; return; }
  const first = !campaign.done[s.id];
  campaign.done[s.id] = true;
  store.set(CAMPAIGN_KEY, JSON.stringify(campaign));
  stageNote = ' · Stage cleared!' + (stageIdx + 1 < STAGES.length ? ' Next: ' + STAGES[stageIdx + 1].name + '.' : ' That was the last stage!');
  if (stageIdx + 1 < STAGES.length) stageNext = stageIdx + 1;
  if (first && typeof checkAchievements === 'function') checkAchievements('end', info, loadStats());
}
const campaignNote = () => stageNote;
function renderCampaign() {
  const box = $('stageList');
  while (box.firstChild) box.removeChild(box.firstChild);
  $('campaignCount').textContent = stagesCleared() + ' of ' + STAGES.length + ' stages cleared';
  STAGES.forEach((s, i) => {
    const row = el('div', 'rrow');
    row.appendChild(el('span', '', (campaign.done[s.id] ? '✓ ' : stageUnlocked(i) ? '' : '🔒 ') + (i + 1) + '. ' + s.name + ' · ' + s.goal));
    const b = el('button', stageUnlocked(i) ? 'primary' : '', campaign.done[s.id] ? 'Again' : 'Play');
    b.disabled = !stageUnlocked(i);
    b.addEventListener('click', () => startStage(i));
    row.appendChild(b); box.appendChild(row);
  });
}
PANEL_HOOKS.campaign = renderCampaign;
function bindCampaign() {
  $('btnCampaign').addEventListener('click', (e) => { openPanel('campaign'); e.currentTarget.blur(); });
  $('campaignClose').addEventListener('click', closePanel);
}
