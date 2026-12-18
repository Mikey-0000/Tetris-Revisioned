# Deploying to Cloudflare

The game is a static website. `python3 tools/site.py` builds it into `site/`, and `wrangler.toml` tells Cloudflare to serve that folder.
Nothing is deployed until you do one of the routes below yourself. They are in order of effort.

## Route 1: connect the GitHub repo (easiest, no secrets, redeploys on every push)

1. Cloudflare dashboard > **Workers & Pages** > **Create** > **Import a repository** (Workers Builds), pick `Mikey-0000/Tetris-Revisioned`.
2. Project name: `tetris` (it must match `name` in `wrangler.toml`).
3. **Build command:** `python3 tools/site.py`
4. **Deploy command:** `npx wrangler deploy`
5. Save and deploy. Your game is at `https://tetris.<your-account>.workers.dev`. Add your own domain under the project's Settings > Domains & Routes.

(If you pick the older **Pages** flow instead: build command `python3 tools/site.py`, output directory `site`.)

## Route 2: from your PC (VS Code terminal)

```
python tools/site.py
npx wrangler login        # opens your browser once
npx wrangler deploy
```

## Route 3: from GitHub Actions on demand

Add two repository secrets (Settings > Secrets and variables > Actions): `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers")
and `CLOUDFLARE_ACCOUNT_ID`. Then Actions > **Deploy to Cloudflare** > Run workflow. Never paste these anywhere else.

## The world leaderboard (optional, a separate Worker + D1 database)

Follow `worker/README.md` (`wrangler d1 create`, paste the `database_id` into `worker/wrangler.toml`, `wrangler d1 execute ... schema.sql`, `wrangler deploy`).
Then set `ALLOW_ORIGIN` in `worker/wrangler.toml` to your site's address so only your site can post scores. The verification option needs the Workers Paid plan.
In the game: Online scores > paste the Worker's address.

Online 2P and spectators connect browsers directly (WebRTC); no server is needed. On strict networks add a TURN relay in Settings
(Cloudflare offers a TURN service).

## Other hosts

GitHub Pages (already set up in `pages.yml`), Netlify (`netlify.toml`), Vercel (`vercel.json`), any container host (`docker build -t tetris . && docker run -p 8080:80 tetris`), itch.io (`dist/tetris-itch.zip`).
