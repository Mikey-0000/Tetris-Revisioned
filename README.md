# Tetris

Made by [Mikey-0000](https://github.com/Mikey-0000)

A browser Tetris with two games in one page: **Modern** and **Classic**. No install, no server needed to play.

![Marathon](docs/screens/marathon.png)

## What is in it

**Modes:** Marathon, Sprint 40, Ultra 2:00, Hard, Zen, Survival, **Cheese race** (dig through garbage), **Invisible** (blocks fade after landing), **Flip** (the board flips every so often), **Blitz** (mixes them), **Custom** (your own start level, gravity, hold, lock delay; save presets), Daily, **Weekly** (same pieces for everyone, plus a twist), Trainer, Puzzle, 2 Players, vs Computer (Easy / Medium / Hard), **Co-op**, **Roguelike run** and **Online 2P** (with up to 6 spectators).

**Puzzles:** four packs (Classic 16, T-spin school, Perfect clears, Speed) with 1 to 3 stars for fewest moves (or fastest time). A puzzle maker checks your puzzle can be solved and gives a share link.

**Trainer drills:** free stacking, downstacking, T-spin setups (left and right, exact hint) and a fixed opener.

**Play your way:** 3 to 5 next pieces or a 7-bag viewer, colourblind patterns, seven sound packs (synth, chiptune, soft piano, retro arcade, bells, bubble, laser), rebindable keys, gamepad, swipe controls and a bigger board on phones in portrait, 15 themes with their own line-clear effects (Notebook scribble, Matrix rain, Chalkboard smudge).

**Play with others:** **Campaign** (12 stages), **Tournaments** (Gauntlet and a 4-player bracket), **2P options** (garbage messiness, combo attacks, attack strength, handicap), and the trainer explains why a placement was worse than the computer's.

**Everyone can play:** High contrast theme, Reduce motion, left-hand and right-hand key layouts, screen-reader announcements, **My theme** (pick ten colours, share as a link), **Backup** (export and import everything), and menus in Español, Français, Deutsch, Italiano and Português (menus and titles only; help text and in-game messages stay English).

**Live key pad:** six on-screen keys that show your real bindings (WASD included) and light up when a key, pad button or swipe is used; they also work by touch and can be dragged and resized.

**Learn:** replay analysis with a finesse check, practise from any moment of a replay, take over a replay, streaks and a calendar, gamepad button mapping with rumble.

**Remember and share:** stats with graphs, 29 achievements, replays (1x/2x/4x) that you can **share as a link** (or just a **highlight** of it), and **Race my best**: a ghost of your best run plays beside you on the very same pieces.

| T-spin pack, Chalkboard | Custom rules, Notebook | Racing your ghost |
|---|---|---|
| ![](docs/screens/tspin-pack-chalkboard.png) | ![](docs/screens/custom-rules.png) | ![](docs/screens/ghost-race.png) |

| Phone, portrait | Invisible, Matrix | Online 2P |
|---|---|---|
| ![](docs/screens/mobile.png) | ![](docs/screens/invisible-matrix.png) | ![](docs/screens/online-2p.png) |

| High contrast | My theme + Weekly |
|---|---|
| ![](docs/screens/high-contrast.png) | ![](docs/screens/my-theme-weekly.png) |

## Run it
Double-click `index.html` (or `dist/tetris.html`, the single-file build). Or serve the folder from any web server.

## Online play (both optional)
- **Online 2P** (WebRTC, no game server): one player hosts and gets a code, the other pastes it and sends a reply code back. Both screens run the same deterministic game and only key presses are sent (see the top of `js/net.js`). Some strict networks block direct connections.
- **World leaderboards**: deploy the tiny Worker in [`worker/`](worker/README.md) (Cloudflare Worker + D1, free plan), then paste its address in **Online scores**. Off until you do. Scores come from the browser, so it is for fun, not prizes.

- **Checked scores** (optional): run the Worker with `VERIFY=1` and it re-plays each submitted game and only accepts the score if the replay gives exactly that number. Needs the Workers Paid plan (see `worker/README.md`). Weekly and Daily boards are named by week or date.
- **Strict networks**: Online 2P has an *Advanced* box in its panel for your own TURN relay.

## Publish
Everything for hosting in the cloud (GitHub Pages, Cloudflare, Netlify, Vercel, Docker) is in `docs/DEPLOY.md`.

Nothing here uploads anything by itself. To publish under your own account:
- **GitHub Pages**: push this folder to a repository, then Settings > Pages > Source = GitHub Actions. `.github/workflows/pages.yml` lints, tests, builds and deploys `site/`. The site is an installable app (PWA) and works offline.
- **itch.io**: `python3 tools/site.py` makes `dist/tetris-itch.zip`. Create an HTML project on itch.io and upload that zip ("This file will be played in the browser").

## Layout
```
index.html          page structure (loads the scripts below, in this order)
css/                base, themes, layout (loaded last)
js/constants util sound leaderboard   basics
js/game.js          class Game: one board and all its rules
js/panels puzzles solver ai settings music input menu   features
js/achievements stats replay share online net backup theme i18n versus series campaign maker rules drills swipe views pwa
js/state.js         shared app state and the leaderboard display
js/modes.js         starting a mode, puzzle navigation
js/endgame.js       game-over screen and when each mode ends
js/main.js          the loop, wiring, startup
classic/            the Classic game (own page)
worker/             optional world-leaderboard Worker (+ README)
tools/build.py      dist/tetris.html (one file)
tools/site.py       site/ (PWA website) + dist/tetris-itch.zip
tools/screens.py    makes docs/screens/*.png (also run by .github/workflows/screenshots.yml)
tools/mksim.py      builds worker/sim.js (the game engine for the Worker) from js/
tools/lint.js       checks scripts, ids, duplicate names, debug leftovers
tools/reach.js      real-movement puzzle solver (used by the tests)
tests/              sh tests/run.sh   (lint + all test suites)
```
Scripts are plain `<script>` tags, not ES modules, so the page works from disk.

## Not done / not tested
- Online 2P was tested with two real WebRTC connections inside one browser, not across two different networks.
- The Worker was tested against a real SQLite database wearing a D1 shape, but never deployed.
- Spectators were tested with a real WebRTC loopback inside one browser (host, player and spectator matched step for step), not across networks. "Test my connection" lets you check your own network.
- The opener library (DT cannon, PCO) and battle royale are not built.
- Translations were not checked by native speakers.
- Wrapping as a desktop/Android app: see `docs/WRAP.md` (untested).
- Languages cover menus and titles only.

Version: see `CHANGELOG.md`.

## Change something
Edit, then `sh tests/run.sh`. Everything random uses a seeded generator and the game runs in fixed 1/60 s steps; that is what makes replays, links, ghosts and online play possible, so keep it that way.
