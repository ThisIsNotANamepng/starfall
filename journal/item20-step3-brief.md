# Item 20 step 3: make one campaign mission ~3x longer (shared brief)

You are working on STARFALL, a three.js browser FPS (no build step), in a git worktree of /home/jack/code/vibe_gaming/saltline. The user played the three pilot missions made 3x longer (M1 Red Alert, M2 Dark Decks, M5 Dustfall) and said "they look good". M3, M4, M6, M7 were done the same way since (merged; good models too: `git log --oneline --grep 'step 3'`). Do the same for your ONE mission, matching the pilots' quality and approach.

## Read first
- `AGENTS.md` (rules; item 20), `CLAUDE.md` "Run / test" + "FPS internals" (stage vocabulary, held parties, `stay`, `scene` set-pieces, checkpoints, landmarks, selfCheck double build).
- Header of `story/campaign.js` (stage fields), `story/STORY.md` (story bible: arcs, who-is-alive table), `story/EARTH.md` (names/places/colours), `story/interludes.js` (CAST).
- How the pilots were done: `git show --stat 15c36bf 39507fc caa0f4e` and read the diffs of `story/campaign.js` / `src/fps-layouts.js` for M2 (39507fc) or M5 (caa0f4e) as your model; notes in `journal/coop-playtest-2026-11-17.md` lines ~80-110.
- Since then, `stage.stay: ['Name']` exists (rescued people stay behind where the story leaves them; keep <= ~3 followers at the end), floor landmarks are solid automatically (`solidLandmarks`), finished defend props are no longer shot.

## The job
1. Measure the current length first: autoplay your mission (command below) and note the game time (`[fps] t=` lines / RESULT).
2. Write a well-constructed, longer story for the mission: about 3x the stages (6-7 -> ~16-21) and ~3x the autoplay game time, with variety (mix kill/waves/hold/use/destroy/reach/defend/boss/stealth/escort as the place allows), a clear arc (setup -> complications -> climax), new rooms that the story names, 1-2 new named characters where it helps (each new speaker needs a CAST entry in `story/interludes.js` with a portrait `look`), barks <= 140 chars, never splitting a question/answer across `each` entries, `use`/`destroy` `each` barks must not name a place. Stay consistent with the neighbouring missions and the interlude scenes before and after it (who is alive, what is known, what the next mission's brief says); update `story/STORY.md` (act line + who-is-alive rows) for anything you add. Original IP only.
3. Grow the level: add rooms/links/sites/names (+ landmarks where the story mentions big objects) in your mission's `LAYOUTS[i]` entry in `src/fps-layouts.js`. Never let a build write into the shared def (selfCheck builds every mission twice and fails on a difference).
4. Optionally use a sky set-piece (`scene`) from `SCENES` in `src/fps-sky.js` if one fits a window/sky moment (set-pieces now wait until a window/sky is in view). Don't add new SCENES.
5. The autoplay game-time cap is 1800 s (`opts.maxTime`); longer missions now take 600-970 s.
6. Turret shield pickups: `SHIELD_STAGES` in `src/fps-shield.js` maps mission index -> hold/defend stage indices (`npm test` asserts each is hold/defend). If your mission is in it, update its entry to your new hold/defend stages (that one line only); if not, you may add one line for your mission (1-2 hold/defend stages).

## Scope / conflicts
Other agents are lengthening other missions in parallel. Touch ONLY your mission's entries: its object in `story/campaign.js`, its `LAYOUTS[i]` (+ its names) in `src/fps-layouts.js`, its lines in `story/STORY.md`, new CAST entries in `story/interludes.js` (append; don't reorder), and your mission's interlude only if the story change needs it. Do NOT edit `src/fps.js`, `AGENTS.md`, `CLAUDE.md` or `journal/` (report engine needs to the coordinator instead). If an engine change is truly required, stop and report.

## Rules
- **Commit early and often on your branch** (a WIP commit after the story draft, after the layout, after verification): a previous batch lost its session and all uncommitted work had to be recovered.
- `npm test` after every change. If the worktree has no `node_modules`: `ln -s /home/jack/code/vibe_gaming/saltline/node_modules node_modules` (don't commit it).
- Before starting your server, check the port is free (`ss -ltn | grep :$PORT`); if taken, use another in 8170-8199. Never run `pkill -f`; kill your server by its PID.
- Headless checks: your own static server `python3 -m http.server $PORT --bind 127.0.0.1` (kill it by PID when done). ALWAYS run chrome through the shared limiter (max 2 browsers machine-wide; it may wait, that is expected): `/home/jack/code/vibe_gaming/saltline/test/slot.sh env PORT=$PORT test/chrome.sh <name> "<page>?<query>" <budget> <W,H> <timeout>`. One browser at a time from you. Kill only processes you started, by PID. Don't retry a flaky harness endlessly.
- Commit on your branch with `git add <paths>` (never `-A`), message ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.

## Verification before you finish (all required)
- `npm test` passes.
- Autoplay: `fps.html?levels=<i>&ts=60&q=low` budget 900000, 320,180, timeout 1100 → `RESULT campaign <i> {"won":true} rootChildren 0`; report before/after game time.
- Stage audit: `stage-audit.html?levels=<i>&ts=60` (see CLAUDE.md) → no FLAG lines, or explain each.
- Screenshots: run `mkdir -p test/shots` first (gitignored; without it chrome.sh leaves the png in `~/snap/chromium/common/<name>.png`).
- Two screenshots of new rooms (`fps.html?shot&idle&noauto&level=<i>&q=high&pose=x,y,yaw,pitch`, 1280,720; yaw 0 faces north = -y) and one T-map shot (`fps-map.html?level=<i>`, 0-based like everything else) — Read each.
- Co-op: `coop.html?team=0&level=<i>&run=30&draw=20&end=hostleft` budget 90000, 1280,360, timeout 420 → `COOP PASS`.

## Report back
Branch + commit, stage list (one line each), new rooms + characters, before/after autoplay game time, audit result, COOP result, screenshot paths, continuity notes (what neighbouring missions/interludes assume and how you kept it), anything not verified.
