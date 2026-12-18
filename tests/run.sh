#!/bin/sh
# Run all tests:  sh tests/run.sh
cd "$(dirname "$0")/.." || exit 1
echo "== sim bundle is current"; cp worker/sim.js /tmp/sim.check.js && python3 tools/mksim.py >/dev/null && cmp worker/sim.js /tmp/sim.check.js && echo ok || { echo "worker/sim.js was stale and has been regenerated"; exit 1; }
echo "== lint";    node tools/lint.js || exit 1
echo "== engine"; node tests/engine.test.js
echo "== modes";  node tests/modes.test.js
echo "== foundation"; node tests/foundation.test.js
echo "== effects";  node tests/effects.test.js
echo "== extras";   node tests/extras.test.js
echo "== polish";   node tests/polish.test.js
echo "== vs";       node tests/vs.test.js
echo "== coach";    node tests/coach.test.js
echo "== qol";      node tests/qol.test.js
echo "== weekly";   node tests/weekly.test.js
echo "== highlight"; node tests/highlight.test.js
echo "== lang";      node tests/lang.test.js
echo "== keypad";    node tests/keypad.test.js
echo "== season";    node tests/season.test.js
echo "== newmodes";  node tests/newmodes.test.js
echo "== analysis";  node tests/analysis.test.js
echo "== pad";       node tests/pad.test.js
echo "== netcheck";  node tests/netcheck.test.js
echo "== spectate";  node tests/spectate.test.js
echo "== packs";    node tests/packs.test.js
echo "== social";   node tests/social.test.js
echo "== worker";   node tests/worker.test.js 2>/dev/null
echo "== browser";  python3 tests/browser.py
