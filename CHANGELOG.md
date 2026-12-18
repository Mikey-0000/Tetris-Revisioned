# Changelog

## 2.1.0
**Added**
- Live key pad: six on-screen keys show your real bindings (WASD labels too) and light up as you press keys, hold a pad button or swipe. The caps also work as touch controls. Drag to move, slider to resize, a second pad in 2-player and Co-op.
- Spectators for Online 2P: up to 6 watchers join with a copy/paste code and see the match live (and can catch up from the start).
- Co-op mode (one board, pieces alternate between two players) and Roguelike run (pick a boost between rounds).
- Streaks and a play calendar in Stats, streak achievements.
- Seasonal extras (falling snow / bats) and Festive and Spooky themes; turn off with the Seasonal setting.
- Replay analysis: per-piece placement quality and a finesse check; practise from any moment; take over a replay.
- Gamepad button mapping screen, rumble and phone vibration settings.
- Theme gallery (8 presets, import from a share link); 3 more sound packs (bells, bubble, laser).
- Languages: Italiano and Português added; dynamic button text is translated too.
- "Test my connection" and a route display (direct / relay) for Online 2P.

**Not built**: opener library (DT cannon, PCO), battle royale.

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
