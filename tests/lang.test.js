// lang.test.js: the language picker (fixed menu text only).
const { run } = require('./harness');
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL ' + n)); };
const t = run();
const text = (v) => ({ nodeType: 3, nodeValue: v, nodeName: '#text' });
const tree = () => ({ nodeType: 1, nodeName: 'DIV', childNodes: [text('  Settings '), text('Marathon'), { nodeType: 1, nodeName: 'SCRIPT', childNodes: [text('Settings')] }, text('Settings are saved here'), { nodeType: 1, nodeName: 'P', childNodes: [text('constructor'), text('__proto__'), text('Pause')] }] });
let a = tree(); const n = t.translatePage(a, 'es');
ok('es: whole-text matches only', n === 3 && a.childNodes[0].nodeValue === '  Ajustes ' && a.childNodes[1].nodeValue === 'Maratón' && a.childNodes[3].nodeValue === 'Settings are saved here');
ok('scripts are left alone', a.childNodes[2].childNodes[0].nodeValue === 'Settings');
ok('prototype names are not phrases', a.childNodes[4].childNodes[0].nodeValue === 'constructor' && a.childNodes[4].childNodes[1].nodeValue === '__proto__');
ok('en and unknown languages change nothing', t.translatePage(tree(), 'en') === 0 && t.translatePage(tree(), 'xx') === 0 && t.translatePage(tree(), '__proto__') === 0);
ok('cleanLang', t.cleanLang('fr') === 'fr' && t.cleanLang('constructor') === 'en' && t.cleanLang(null) === 'en' && t.cleanLang('es ') === 'en');
// every phrase must exist on the page, or it will never be used (and every language covers the same phrases)
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const keys = (l) => Object.keys(t.LANGS[l].t).sort();
ok('every language covers the same phrases', ['fr', 'de', 'it', 'pt'].every((l) => JSON.stringify(keys('es')) === JSON.stringify(keys(l))));
ok('tr() translates built text and leaves unknown text alone', run({ preset: { 'tetris-lang': 'es' } }).tr('Watch') === 'Ver' && run().tr('Watch') === 'Watch' && run({ preset: { 'tetris-lang': 'es' } }).tr('nothing like this') === 'nothing like this' && run({ preset: { 'tetris-lang': 'es' } }).tr('constructor') === 'constructor');
const js = fs.readdirSync(path.join(__dirname, '..', 'js')).map((f) => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8')).join('\n');
const missing = keys('es').filter((k) => k !== 'Language' && !new RegExp('>\\s*' + k.replace(/[()?.]/g, '\\$&') + '\\s*<').test(html) && !js.includes("tr('" + k + "')"));
ok('every phrase is on the page (missing: ' + missing.join(' | ') + ')', missing.length === 0);
ok('no translation is empty or has markup', ['es', 'fr', 'de', 'it', 'pt'].every((l) => Object.values(t.LANGS[l].t).every((v) => v && !/[<>]/.test(v))));
ok('stored language is read', run({ preset: { 'tetris-lang': 'de' } }).currentLang() === 'de' && run({ preset: { 'tetris-lang': 'zz' } }).currentLang() === 'en');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
