# World leaderboard (optional)

A tiny Cloudflare Worker + D1 database. The game works fine without it. Do this only if you want worldwide boards
(and a worldwide Daily Challenge). The free Cloudflare plan is plenty.

You need a free Cloudflare account and Node.js.

```
cd worker
npm install -g wrangler
wrangler login
wrangler d1 create tetris-scores          # prints a database_id
```

1. Open `wrangler.toml` and paste that `database_id`.
2. Create the table and deploy:

```
wrangler d1 execute tetris-scores --remote --file=schema.sql
wrangler deploy
```

3. Wrangler prints your address, like `https://tetris-scores.YOURNAME.workers.dev`.
4. In the game: **Online scores** → paste the address → **Save address** → switch **Online scores** on.
   After a game, press **Send to world board**.

## What it checks

- Only the known modes, whole numbers in a sensible range (a 40-line sprint under 8 seconds is refused).
- Daily scores must be for today's date (any time zone).
- Names are cut to 10 letters, numbers, spaces and `_ . -`, so nothing can be injected.
- At most 6 scores a minute per player (by a hash of the address, not the address itself).
- One entry per name on the board (the best one).

## Checked scores (optional)

Set `VERIFY = "1"` in `wrangler.toml` (the `[vars]` block) and redeploy. The Worker then **re-plays every submitted score**
with the game's real rules (`worker/sim.js` is the game engine itself; `worker/verify.js` runs it) and refuses a score the
replay doesn't reproduce. In the game, switch on **Send replay for checking**. This works because the game is fully
deterministic: same seed + same key presses = same game. A cheater would have to actually produce key presses that reach
that score (a bot can, so it stops faked numbers, not bots). Re-playing a game takes more CPU time than the free plan
allows (about 30 ms for a 2-minute game), so this needs the Workers Paid plan.
After changing `js/game.js`, `js/constants.js` or `js/util.js` run `python3 tools/mksim.py` (the tests tell you if you forget).

## What it can't do

Scores are reported by the player's browser, so someone determined can send a fake one. This is for fun between
friends, not for prizes. To tidy the board, delete rows in the Cloudflare dashboard or with
`wrangler d1 execute tetris-scores --remote --command "DELETE FROM scores WHERE name = 'cheater'"`.

Run `node tests/worker.test.js` (from the project folder) to test the Worker against a real SQLite database on your computer.
