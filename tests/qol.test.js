// qol.test.js: backup, theme maker, accessibility, key layouts.
const fs = require('fs'), path = require('path');
const { run } = require('./harness');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// ---- backup ----
{
  const t = run(); t.setSetting('nextCount', 5); t.st['tetris-best'] = '{"x":1}'; t.st['tetris-ice'] = '{"url":"turn:a:1","cred":"SECRET"}'; t.st['other-app'] = 'nope';
  const b = t.makeBackup(), o = JSON.parse(b);
  ok('backup: has our keys only', o.app === 'tetris-by-mikey-0000' && o.data['tetris-settings'] && o.data['tetris-best'] && !o.data['other-app']);
  ok('backup: the relay password is not in it', !b.includes('SECRET') && !o.data['tetris-ice']);
  const u = run(); const r = u.restoreBackup(b);
  ok('restore: ok', r.ok && r.count >= 2 && u.st['tetris-best'] === '{"x":1}' && JSON.parse(u.st['tetris-settings']).nextCount === 5);
  ok('restore: settings really load afterwards', u.loadSettings().nextCount === 5);
  const bad = ['', 'x', '{}', '[]', 'null', JSON.stringify({ app: 'other', v: 1, data: { 'tetris-a': 'x' } }), JSON.stringify({ app: 'tetris-by-mikey-0000', v: 2, data: {} }), JSON.stringify({ app: 'tetris-by-mikey-0000', v: 1, data: [] }), JSON.stringify({ app: 'tetris-by-mikey-0000', v: 1, data: {} }), 'x'.repeat(4 * 1024 * 1024)];
  bad.forEach((x, i) => ok('restore: bad file #' + i + ' refused', run().restoreBackup(x).ok === false));
  const evil = run(); const res = evil.restoreBackup(JSON.stringify({ app: 'tetris-by-mikey-0000', v: 1, data: { 'tetris-ok': 'fine', 'evil': 'x', '__proto__': 'x', 'tetris-ice': 'turn:evil', 'tetris-num': 5, 'tetris-../x': 'y', ['tetris-' + 'a'.repeat(100)]: 'z' } }));
  ok('restore: only safe keys with text values are written', res.ok && res.count === 1 && evil.st['tetris-ok'] === 'fine' && !evil.st.evil && !evil.st['tetris-ice'] && !evil.st['tetris-num']);
  const p = run(); p.openPanel('backup'); p.els.backupBox.value = b; p.els.backupImport.L.click();
  ok('panel: importing from the box works', /Imported/.test(p.els.backupMsg.textContent) && p.st['tetris-best'] === '{"x":1}');
  p.els.backupBox.value = 'junk'; p.els.backupImport.L.click(); ok('panel: junk shows a clear message', /not a backup/.test(p.els.backupMsg.textContent));
}
// ---- my theme ----
{
  const t = run(); const c = t.cleanTheme;
  ok('theme: defaults', c(null).I === '#22e5ff' && c('x').bg === c(null).bg);
  ok('theme: only #rrggbb accepted', c({ I: 'red' }).I === '#22e5ff' && c({ I: '#fff' }).I === '#22e5ff' && c({ I: 'url(x)' }).I === '#22e5ff' && c({ I: '#ABCDEF' }).I === '#abcdef' && c({ I: '#12345g' }).I === '#22e5ff');
  t.useMyTheme({ bg: '#112233', I: '#ff0000' });
  ok('theme: applied as css variables and selected', t.doc.body.style['--my-bg'] === '#112233' && t.doc.body.style['--my-I'] === '#ff0000' && t.doc.body.dataset.theme === 'mine' && JSON.parse(t.st['tetris-mytheme']).bg === '#112233');
  const link = t.themeLink(); const hash = '#' + link.split('#')[1];
  ok('theme: link has 10 colours', t.parseThemeHash(hash) && Object.keys(t.parseThemeHash(hash)).length === 10 && t.parseThemeHash(hash).bg === '#112233');
  ['', '#theme=', '#theme=zz', '#theme=' + Array(9).fill('aaaaaa').join('-'), '#theme=' + Array(10).fill('gggggg').join('-'), '#theme=' + Array(10).fill('aaaaaa').join('-') + '-aaaaaa', '#other', null].forEach((h, i) => ok('theme: bad link #' + i + ' refused', t.parseThemeHash(h) === null));
  const u = run(); u.ctx.location.hash = hash; ok('theme: a link applies the theme', u.loadThemeFromHash() === true && u.doc.body.dataset.theme === 'mine' && u.doc.body.style['--my-bg'] === '#112233');
  ok('theme: reloaded from storage', run({ preset: { 'tetris-mytheme': t.st['tetris-mytheme'] } }).getMyTheme().bg === '#112233');
  ok('theme: unknown theme names are ignored', (t.setTheme('<script>'), t.doc.body.dataset.theme === 'mine'));
  ok('theme: high contrast and mine are selectable', (t.setTheme('contrast'), t.doc.body.dataset.theme === 'contrast') && (t.setTheme('mine'), t.doc.body.dataset.theme === 'mine') && /data-theme="contrast"/.test(html) && /data-theme="mine"/.test(html));
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'themes.css'), 'utf8');
  ok('theme: css exists for both', /body\[data-theme="contrast"\]/.test(css) && /body\[data-theme="mine"\]/.test(css));
  ok('theme: every piece colour in "mine" comes from a variable', ['I', 'O', 'T', 'S', 'Z', 'J', 'L'].every((k) => new RegExp('--' + k + ': var\\(--my-' + k + '\\)').test(css)));
}
// ---- accessibility ----
{
  const t = run();
  ok('a11y: reduce-motion is a setting that toggles a class', (t.setSetting('reduceMotion', true), t.doc.body._c.has('rm')) && (t.setSetting('reduceMotion', false), !t.doc.body._c.has('rm')));
  ok('a11y: reduce-motion defaults off and survives reset', t.getSettings().reduceMotion === false);
  t.g1.popup('TETRIS!\nBACK-TO-BACK'); ok('a11y: events are announced in a live region', t.els.sr.textContent === 'TETRIS!, BACK-TO-BACK');
  ok('a11y: live region exists', /id="sr"[^>]*aria-live="polite"/.test(html));
  const panels = [...html.matchAll(/<div class="mpanel" id="(panel-[a-z]+)"([^>]*)>/g)];
  ok('a11y: every panel is a labelled modal dialog', panels.length >= 13 && panels.every((m) => /role="dialog"/.test(m[2]) && /aria-modal="true"/.test(m[2]) && /aria-label="[^"]+"/.test(m[2])));
  ok('a11y: game-over is an alert dialog with a title', /id="over" role="alertdialog" aria-labelledby="overTitle"/.test(html));
  const btns = [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)];
  ok('a11y: no button without a name', btns.every((m) => m[2].trim() !== '' || /aria-label=/.test(m[1])));
  ok('a11y: the html says its language', /<html lang="en">/.test(html));
  ok('a11y: inputs have labels', [...html.matchAll(/<input ([^>]*)>/g)].every((m) => /aria-label=|placeholder=|type="range"|type="file"|type="color"/.test(m[1]) || /id="(setDas|setArr)/.test(m[1])));
}
// ---- key layouts ----
{
  const t = run();
  ok('keys: left-hand layout', t.applyKeyPreset('left') && t.getKeyMap().a === 'left' && t.getKeyMap().w === 'rotate' && t.getKeyMap()[' '] === 'drop' && t.getKeyMap().q === 'hold' && !t.getKeyMap().ArrowLeft);
  ok('keys: right-hand layout works in the game', t.applyKeyPreset('right') && t.getKeyMap().j === 'left' && t.getKeyMap().Enter === 'drop' && (t.startMode('marathon'), t.key('i'), t.g1.moves >= 0));
  const x0 = (t.startMode('marathon'), t.g1.piece.x); t.key('j'); t.up('j'); ok('keys: the new keys really move the piece', t.g1.piece.x === x0 - 1);
  ok('keys: default restores', t.applyKeyPreset('default') && t.getKeyMap().ArrowLeft === 'left');
  ok('keys: unknown layout refused', t.applyKeyPreset('nope') === false);
  for (const p of ['default', 'left', 'right']) { const used = new Set(); let dup = false; Object.values(t.KEY_PRESETS[p]).flat().filter(Boolean).forEach((k) => { if (used.has(k)) dup = true; used.add(k); }); ok('keys: ' + p + ' layout has no key twice', !dup); }
  ok('keys: no preset key is reserved', ['left', 'right'].every((p) => Object.values(t.KEY_PRESETS[p]).flat().every((k) => k === '' || !['Escape','p','r','h','m','u','t','g'].includes(k))));
  const keep = run(); keep.applyKeyPreset('right'); ok('keys: saved', run({ preset: { 'tetris-settings': keep.st['tetris-settings'] } }).getKeyMap().j === 'left');
}
// ---- gallery (appended) ----
{
  const t = run();
  const g = t.THEME_GALLERY;
  ok('gallery: 8 themes with 10 valid colours each', g.length === 8 && g.every((x) => x.name && Object.keys(t.cleanTheme(x.c)).every((k) => x.c[k] === t.cleanTheme(x.c)[k])));
  ok('gallery: names are unique', new Set(g.map((x) => x.name)).size === g.length);
  const link = (() => { t.useMyTheme(g[0].c); return t.themeLink(); })();
  const u = run(); ok('import: a whole link works', u.importThemeText('hello ' + link + ' bye') === true && u.getMyTheme().bg === g[0].c.bg && u.doc.body.dataset.theme === 'mine');
  ok('import: junk refused', ['', 'hello', '#theme=zzz', '#theme=' + 'a'.repeat(5000), null, 5].every((x) => run().importThemeText(x) === false));
  const w = run(); w.importThemeText('#theme=' + Array(10).fill('00ff00').join('-')); ok('import: colours are applied exactly', w.getMyTheme().I === '#00ff00');
  const v = run(); v.openPanel('theme'); ok('gallery: panel shows the swatches', v.els.themeGallery.children.length === 8);
  v.els.themeGallery.children[2].L.click(); ok('gallery: clicking one uses it', v.getMyTheme().bg === g[2].c.bg && v.doc.body.dataset.theme === 'mine' && JSON.parse(v.st['tetris-mytheme']).bg === g[2].c.bg);
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
