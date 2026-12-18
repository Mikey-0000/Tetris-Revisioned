// backup.js: export everything the game saved in this browser (settings, stats, best runs, campaign...) to one file, and import it
// on another device. The relay (TURN) password is NOT exported.
// Needs: util.js (store), menu.js (PANEL_HOOKS).
const BACKUP_MAX_BYTES = 3 * 1024 * 1024, BACKUP_SKIP = ['tetris-ice'];
function backupKeys() { return store.keys().filter((k) => /^tetris-[a-z0-9-]{1,60}$/.test(k) && !BACKUP_SKIP.includes(k)); }
function makeBackup() {
  const data = {};
  backupKeys().forEach((k) => { const v = store.get(k); if (typeof v === 'string') data[k] = v; });
  return JSON.stringify({ app: 'tetris-by-mikey-0000', v: 1, saved: new Date().toISOString().slice(0, 10), data });
}
// Returns { ok, count } or { ok: false, why }. Only "tetris-..." keys with text values are accepted; nothing is run.
function restoreBackup(text) {
  if (typeof text !== 'string' || text.length > BACKUP_MAX_BYTES) return { ok: false, why: 'That file is too big or empty.' };
  let o;
  try { o = JSON.parse(text); } catch (e) { return { ok: false, why: 'That is not a backup file.' }; }
  if (!o || o.app !== 'tetris-by-mikey-0000' || o.v !== 1 || !o.data || typeof o.data !== 'object' || Array.isArray(o.data)) return { ok: false, why: 'That is not a backup from this game.' };
  const keys = Object.keys(o.data).filter((k) => /^tetris-[a-z0-9-]{1,60}$/.test(k) && !BACKUP_SKIP.includes(k) && typeof o.data[k] === 'string');
  if (!keys.length) return { ok: false, why: 'The backup has nothing in it.' };
  keys.forEach((k) => store.set(k, o.data[k]));
  return { ok: true, count: keys.length };
}
function backupSay(t, good) { const e = $('backupMsg'); e.textContent = t; e.classList.toggle('bad', good === false); e.classList.toggle('good', good === true); }
function bindBackup() {
  $('btnBackup').addEventListener('click', (e) => { openPanel('backup'); e.currentTarget.blur(); });
  $('backupExport').addEventListener('click', () => {
    const text = makeBackup();
    try {   // a download if the browser allows it; the text box is always filled as a fallback
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = 'tetris-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { /* the box below still works */ }
    $('backupBox').value = text;
    backupSay('Backup made (' + backupKeys().length + ' saved items). It is also in the box below.', true);
  });
  $('backupFile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => { $('backupBox').value = String(r.result).slice(0, BACKUP_MAX_BYTES); backupSay('File loaded. Press Import to use it.', true); }; r.readAsText(f);
  });
  $('backupImport').addEventListener('click', () => {
    const res = restoreBackup($('backupBox').value);
    if (!res.ok) { backupSay(res.why, false); return; }
    backupSay('Imported ' + res.count + ' saved items. Reloading…', true);
    setTimeout(() => { try { location.hash = ''; location.reload(); } catch (e) { /* ignore */ } }, 600);
  });
  $('backupClose').addEventListener('click', closePanel);
}
PANEL_HOOKS.backup = () => { backupSay(''); $('backupBox').value = ''; };
