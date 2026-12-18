# Putting the game in a desktop or Android app

> **Untested.** These are the usual routes for wrapping a web game. They were written down, not run, so expect to adjust a step or two.

The game is a plain website (the `site/` folder made by `python3 tools/site.py`) and an installable PWA. Often that is enough: in Chrome or Edge use **Install app**; on Android use **Add to Home screen**.

## Android, from the website (Trusted Web Activity)
1. Publish `site/` over HTTPS (GitHub Pages works).
2. Use [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap): `npx @bubblewrap/cli init --manifest https://YOUR-SITE/manifest.webmanifest`, then `npx @bubblewrap/cli build`.
3. Follow its steps for the signing key and the `assetlinks.json` file. Google Play needs a developer account.

## Android or iOS, as an app with the files inside (Capacitor)
1. `npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android`
2. `npx cap init Tetris com.example.tetris --web-dir site`
3. `python3 tools/site.py && npx cap add android && npx cap sync && npx cap open android`

## Windows / Mac / Linux (Tauri)
1. Install Rust and `npm i -D @tauri-apps/cli`.
2. `npx tauri init` and set the frontend folder to `../site` (no dev server needed).
3. `python3 tools/site.py && npx tauri build`

## Notes
- Online 2P uses WebRTC; it works inside these wrappers on desktop, and on Android WebView in current versions.
- Change the app id / name (`com.example.tetris`) to your own, and keep the credit line "Made by Mikey-0000".
