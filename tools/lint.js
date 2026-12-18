#!/usr/bin/env node
// lint.js: a small, dependency-free check that the project hangs together.   Run:  node tools/lint.js
//  1. every <script src> in index.html exists, and every js/*.js file is listed (and listed once)
//  2. every js file is valid JavaScript
//  3. no top-level name is declared in two files (scripts share one global scope, so that would be a clash)
//  4. every $('id') in the code is an id that exists in index.html
//  5. no id appears twice in index.html; every <link rel=stylesheet> exists
//  6. no tabs, no trailing spaces in js, no leftover debugging (console.log, debugger)
//  7. the files load (in order) without throwing, using the test harness
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('index.html');
let problems = 0;
const bad = (m) => { problems++; console.log('✗ ' + m); };

const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
const listed = new Set();
scripts.forEach((s) => { if (listed.has(s)) bad('script listed twice: ' + s); listed.add(s); if (!fs.existsSync(path.join(root, s))) bad('missing script: ' + s); });
fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js')).forEach((f) => { if (!listed.has('js/' + f)) bad('js/' + f + ' is not loaded by index.html'); });
[...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].forEach((m) => { if (!fs.existsSync(path.join(root, m[1]))) bad('missing stylesheet: ' + m[1]); });

const ids = {};
[...html.matchAll(/\bid="([^"]+)"/g)].forEach((m) => { ids[m[1]] = (ids[m[1]] || 0) + 1; });
Object.entries(ids).forEach(([id, n]) => { if (n > 1) bad('id used ' + n + ' times in index.html: ' + id); });

const declared = {};
for (const s of scripts.filter((x) => fs.existsSync(path.join(root, x)))) {
  const src = read(s);
  try { new vm.Script(src, { filename: s }); } catch (e) { bad(s + ': ' + e.message); continue; }
  src.split('\n').forEach((line, i) => {
    const where = s + ':' + (i + 1);
    let m = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(line) || /^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/.exec(line) || /^class\s+([A-Za-z_$][\w$]*)/.exec(line);
    if (m) { if (declared[m[1]] && declared[m[1]].file !== s) bad('"' + m[1] + '" is declared in ' + declared[m[1]].where + ' and ' + where); else if (!declared[m[1]]) declared[m[1]] = { file: s, where }; }
    const multi = /^(?:const|let)\s+([A-Za-z_$][\w$]*\s*=[^;]*?,\s*)+([A-Za-z_$][\w$]*)\s*=/.exec(line);   // const a = 1, b = 2;
    if (multi && !declared[multi[2]]) declared[multi[2]] = { file: s, where };
    if (/\t/.test(line)) bad(where + ': tab character');
    if (/\s+$/.test(line)) bad(where + ': trailing space');
    if (/\bconsole\.log\b|\bdebugger\b/.test(line)) bad(where + ': leftover debugging');
    for (const q of line.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) if (!ids[q[1]]) bad(where + ': $(\'' + q[1] + '\') is not an id in index.html');
  });
}
// ids built from a prefix (e.g. 'rpSpeed' + 1) are checked by the tests, since they are not plain strings.

try { require('../tests/harness').run(); } catch (e) { bad('the files do not load: ' + e.message); }

console.log(problems ? '\n' + problems + ' problem' + (problems > 1 ? 's' : '') : '✓ lint: ' + scripts.length + ' scripts, ' + Object.keys(ids).length + ' ids, ' + Object.keys(declared).length + ' top-level names. All fine.');
process.exit(problems ? 1 : 0);
