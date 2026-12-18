// rules.js: Custom mode: your own start level, gravity, hold on/off and lock delay, saved as presets.
// Needs: util.js, menu.js (PANEL_HOOKS). Uses startMode / mode from main.js when called.
const RULES_KEY = 'tetris-rules', PRESETS_KEY = 'tetris-presets';
const RULE_DEFAULTS = { startLevel: 1, gravity: 1, hold: true, lockMs: 500 };
const RULE_LIMITS = { startLevel: [1, 15, 1], gravity: [0.25, 4, 0.25], lockMs: [100, 2000, 50] };   // [min, max, step]
const MAX_PRESETS = 8;

// Anything in (saved data, a replay, a link) -> a safe rules object
function cleanRules(r) {
  const out = { ...RULE_DEFAULTS };
  if (!r || typeof r !== 'object') return out;
  for (const k of Object.keys(RULE_LIMITS)) {
    const [lo, hi, step] = RULE_LIMITS[k];
    const v = Number(r[k]);
    if (r[k] != null && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, Math.round(v / step) * step));
  }
  if (typeof r.hold === 'boolean') out.hold = r.hold;
  return out;
}
function loadPresets() {
  try {
    const a = JSON.parse(store.get(PRESETS_KEY) || '[]');
    return Array.isArray(a) ? a.filter((p) => p && typeof p.name === 'string' && p.name).slice(0, MAX_PRESETS).map((p) => ({ name: p.name.slice(0, 16), rules: cleanRules(p.rules) })) : [];
  } catch (e) { return []; }
}
function savePresets(list) { store.set(PRESETS_KEY, JSON.stringify(list.slice(0, MAX_PRESETS))); }
let customRules = (() => { try { return cleanRules(JSON.parse(store.get(RULES_KEY) || '{}')); } catch (e) { return cleanRules(null); } })();
function setRule(name, value) {
  if (name === 'hold') customRules.hold = !!value;
  else if (RULE_LIMITS[name]) customRules = cleanRules({ ...customRules, [name]: value });
  else return;
  store.set(RULES_KEY, JSON.stringify(customRules));
}
function savePreset(name) {
  name = String(name || '').trim().slice(0, 16);
  if (!name) return false;
  const list = loadPresets().filter((p) => p.name !== name);
  list.unshift({ name, rules: { ...customRules } });
  savePresets(list);
  return true;
}
function describeRules(r) {
  return 'Level ' + r.startLevel + ' · gravity ×' + r.gravity + ' · hold ' + (r.hold ? 'on' : 'off') + ' · lock ' + r.lockMs + ' ms';
}

function renderRules() {
  const r = customRules;
  $('ruleLevel').value = r.startLevel; $('ruleLevelV').textContent = r.startLevel;
  $('ruleGravity').value = r.gravity; $('ruleGravityV').textContent = '×' + r.gravity;
  $('ruleLock').value = r.lockMs; $('ruleLockV').textContent = r.lockMs + ' ms';
  $('ruleHold').textContent = 'Hold: ' + (r.hold ? 'on' : 'off');
  const box = $('presetList');
  while (box.firstChild) box.removeChild(box.firstChild);
  const list = loadPresets();
  $('presetEmpty').classList.toggle('hidden', list.length > 0);
  list.forEach((p, i) => {
    const row = el('div', 'rrow');
    row.appendChild(el('span', '', p.name + ' — ' + describeRules(p.rules)));
    const l = el('button', '', 'Load'); l.addEventListener('click', () => { customRules = { ...p.rules }; store.set(RULES_KEY, JSON.stringify(customRules)); renderRules(); });
    const d = el('button', '', 'Delete'); d.addEventListener('click', () => { const a = loadPresets(); a.splice(i, 1); savePresets(a); renderRules(); });
    row.appendChild(l); row.appendChild(d);
    box.appendChild(row);
  });
}
PANEL_HOOKS.rules = renderRules;
function bindRules() {
  [['Level', 'startLevel'], ['Gravity', 'gravity'], ['Lock', 'lockMs']].forEach(([id, key]) => {
    $('rule' + id).addEventListener('input', (e) => { setRule(key, e.target.value); renderRules(); });
  });
  $('ruleHold').addEventListener('click', () => { setRule('hold', !customRules.hold); renderRules(); });
  $('ruleReset').addEventListener('click', () => { customRules = cleanRules(null); store.set(RULES_KEY, JSON.stringify(customRules)); renderRules(); });
  $('presetSave').addEventListener('click', () => { if (savePreset($('presetName').value)) { $('presetName').value = ''; renderRules(); } });
  $('rulePlay').addEventListener('click', () => { hidePanel(); paused = false; appEl.classList.remove('paused'); startMode('custom'); });
  $('ruleClose').addEventListener('click', closePanel);
}
