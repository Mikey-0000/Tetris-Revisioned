# Deploying to the cloud

The game is a static website. `python3 tools/site.py` builds it into `site/`; every host below just serves that folder.
Nothing is deployed until you do one of these yourself.

| Where | How |
|---|---|
| **GitHub Pages** (already set up) | Settings > Pages > Source = GitHub Actions. Every push to `main` redeploys (`pages.yml`). |
| **Cloudflare** | Run `npx wrangler login` once, then `python3 tools/site.py && npx wrangler deploy` (uses `wrangler.toml`). Or add the two secrets named in `.github/workflows/deploy-cloud.yml` and run that workflow from the Actions tab. |
| **Netlify** | Import the repo; `netlify.toml` has the settings. |
| **Vercel** | Import the repo; `vercel.json` has the settings. |
| **Any container host** (Cloud Run, Fly.io, Azure, a VPS) | `docker build -t tetris . && docker run -p 8080:80 tetris` |
| **itch.io** | Upload `dist/tetris-itch.zip` as an HTML5 game. |

The optional world leaderboard is a separate Cloudflare Worker: see `worker/README.md`. Put your site's address in
`ALLOW_ORIGIN` in `worker/wrangler.toml` so only your site can post scores.

Online 2P and spectators connect browsers directly (WebRTC); no server is needed. On strict networks add a TURN relay in Settings.
