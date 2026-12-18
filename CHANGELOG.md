# Changelog

## 2.0.0
**Added**
- Campaign: 12 stages with goals, saved progress.
- Tournaments: Gauntlet (Easy → Medium → Hard) and a 4-player bracket.
- 2-player options: garbage messiness, combo attacks on or off, attack strength, handicap. Also used by Online 2P.
- Trainer now explains *why* your placement was worse than the computer's.
- Weekly challenge: same pieces for everyone all week, plus a rotating twist; its own local and world board.
- Replay highlights: pick a start and end, share it as a link.
- Online 2P: optional TURN relay setting for strict networks.
- World boards: optional replay-checked scores (the Worker re-plays the game and compares the score).
- Backup: export / import all saved data (the relay password is never included).
- Accessibility: High contrast theme, Reduce motion, one-handed key layouts, screen-reader announcements, labelled dialogs.
- My theme: ten colours, saved, shareable as a link.
- Languages: Español, Français, Deutsch for menus and titles (partial).
- Browser tests (Playwright) and README screenshots made by `tools/screens.py`.

**Changed**
- `main.js` split into `state`, `modes`, `endgame`, `main`.

## 1.x
Earlier versions: modes, themes, music, stats, achievements, replays, puzzles, drills, PWA, ghost racing, Online 2P, world leaderboard client.
