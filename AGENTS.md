# AGENTS.md — start here (any coding agent: Codex/ChatGPT, Claude, …)

STARFALL is a browser game (three.js, no build step): a 24-mission first-person **Campaign** with story scenes, first-person **Skirmish**, and real-time **Fleet Command**. Setting: 2190s CE, the **United Earth Navy (UEN, navy `#14233f` + gold `#c9a227`)** against the invading alien **Vharek Dominion**. Internal ids still say `concord` = UEN (team 0).

## What to read (keep context small)
1. **This file** — current state, todo queue, rules. Enough to start work.
2. **`CLAUDE.md`** — the codebase reference (file map, mode contract, FPS/fleet internals, test commands, gotchas). It is long: read the "Run / test" and "Layout" sections, then only the section for the files you touch. (Claude loads it automatically; it imports this file.)
3. `story/EARTH.md` — names/places/colours for any story or visual work.
4. **`journal/` is history only.** Per-stream logs of past work (who did what, review notes). Don't load it unless you need the reasoning behind a past decision; grep it instead.

## Current state (2026-11-17, end of a Claude Opus session that hit its usage limit)
- `main` = Earth rewrite (fully regression-tested at `98d5674`) **+ the realism pass, merged 2026-11-17** (see next bullet).
- **Realism pass (merged into `main`)** = photo-scanned surfaces: 25 CC0 ambientCG material sets (`assets/materials/`, 24 MB, licences + sha256 in `assets/LICENSE.md`), `src/fps-materials.js` loader, scan layer in `src/fps-world.js` over the procedural textures, contact AO, ceiling ducts, parallax on high quality (`q.pom`, dropped first by the frame-rate watchdog). `npm test` passes; screenshots of 7 themes at q=high reviewed (clear improvement; rooms are still boxy).
- Realism sample regression (q=low unless noted, god, one at a time): M1, M5, M7, M11, M15, M16, M22, M4 at q=high and skirmish `forge` all won with rootChildren 0, no PAGEERR/WARN. The other missions were last fully regressed before the realism pass (all green).
- Known look issues on `realism`: Skyhook (M15) ceiling slightly overexposed; Ashfall walls near-black (as before); medium-quality look not checked; textures pop in a moment after mission start (hidden under the briefing card) — the loading-screen todo fixes this properly.
- Never verified (needs the human on the real laptop: Iris Xe + RTX 3050 Ti, 4K panel): real-GPU fps (especially new sky shaders, scan layer, skinned glTF allies), audio, mouse feel, difficulty/mission length.

## Todo queue (user's priorities, in order)
0. ~~Finish `realism`~~ — merged. Still worth a check by the user on the laptop: look and fps of the photo-scanned surfaces at each quality level.
1. **Text-size slider fix — DONE.** Settings and FPS/fleet pause menus now update the percentage on input, apply + save on change (release). Shared `sfcTextScale` (0.8–1.6) and CSS `--ui`; paused FPS permits native keyboard controls. Unit/menu/quit checks pass; 160% screenshots reviewed; FPS autoplay cleaned up. Fleet warm-start autoplay also won and resolved with rootChildren 0; explicit quit cleanup passed.
2. **Loading screen — DONE (merged `1981a5c`).** Original spec: FPS `start()` awaits `loadHumans()` (1.5 MB glTF parse) and the scans load async (`world.ready`). Show a mission-control styled panel ("LOADING · <mission/map name>", 2px progress bar) in `root` during the awaits; preload `loadThemeMaterials(theme)` in `start()` and pass `{mats}` to `buildWorld` so there is no pop-in. Check skirmish and fleet start too. Follow the UI style rules.
3. **Campaign level select as a map — DONE** (merged `ea8e1e9`): `src/campaign-map.js` star map of the Reach systems; each system opens a 3D planet view (`src/campaign-planet.js`); see CLAUDE.md. Coordinates are in one table at the top of that file.
4. **Multiplayer** for campaign and the other modes. Campaign = drop-in co-op: while the user plays a campaign a friend joins mid-campaign; joiners may play **either team** (UEN or Vharek). **User chose (2026-11-17): room code, peer-to-peer WebRTC** (host shows a short code, friend types it); a joiner lands **in the host's current running mission**, as a UEN squadmate or Vharek enemy. **User chose (2026-11-17): signalling = copy-paste codes, no server** (host shows an offer code, friend pastes it and sends back an answer code via chat; public STUN `stun:stun.l.google.com:19302`), and **hosting = free static host** (e.g. GitHub Pages; both open the same URL). Engine note: player and bots share one actor system in `fps.js` (team 0/1), so remote players can be actors driven by network input; authoritative host + state snapshots.
   Plan, one step at a time (each on its own branch, verified, merged before the next):
   - 4a. **DONE (merged)** Transport + lobby: `src/net.js` (RTCPeerConnection + DataChannels, compressed copy-paste offer/answer codes) and a menu screen (Host / Join, code boxes, connection status). Headless loopback test.
   - 4b. **In progress (branch `coop-fps`, Sonnet agent in a worktree).** FPS co-op in one running mission: host simulates; joiner sends input, renders snapshots; joiner picks UEN squadmate or Vharek enemy.
   - 4c. Drop-in during a campaign (join the host's current mission at any time, follow the host to the next mission/interlude) + skirmish.
   - 4d. Fleet multiplayer (each player commands a side or shares one).
   - 4e. Static hosting: three.js lives in untracked `node_modules`, so vendor the needed three files (or pin a CDN importmap) and add a deploy recipe. **There is no git remote; ask the user before creating a repo or pushing.**
4½. **3D planet view on the campaign map — DONE (merged)** (user request 2026-11-17): clicking a system swoops into a rotating procedural planet with mission markers on the surface or as orbital installations; replaces the 2D Earth/Moon layer.
5. Later: photorealistic people (scanned/sculpted humans, mocap); human playtest fixes; fleet "Admiral" difficulty may be too hard (1/10 player wins in mirrored CPU battles).

## Recent (2026-11-17, planet view)
- Branch `planet-view`: clicking a campaign star-map system swoops into a 3D rotating planet (`src/campaign-planet.js`, planets in new `src/planet-gfx.js` extracted from fleet-gfx) with missions as surface markers or orbiting ships/stations; labels are real buttons + a side list; replaces the old 2D Earth/Moon layer. Verified: `npm test`, screenshots (Sol/Kessar/Ilum/Orrin/Maw/Varkhul/Tessaly at 1920x1080, 960x540, 160% text), `menu.html?path=CAMPAIGN,Kessar,Red Alert` (`gameKids 1 menuCanvases 0 err none`), finale choice, Esc/Back dispose, fleet `SYSTEMS PASS 10` + fleet planet shot. Not verified: real-GPU fps and swoop feel. Harness: headless virtual time starves rAF, so the view also ticks from a 100 ms interval; `test/fleet-systems.js` fixed to wait for the async fleet `start()`.

## Recent (2026-11-17, multiplayer 4a, branch `net`)
- `src/net.js` + CO-OP lobby screen. Verified: `npm test` (codec unit checks), `net.html` `NET PASS 10` (loopback, reliable+fast both ways, rtt, close detection), `net-lobby.html` `LOBBY PASS` (real lobby UI as host), `menu.html?path=CO-OP,HOST|JOIN` `err none` + screenshots. Offer ~500-570 chars, answer ~470-500. NOT verified: a real connection between two machines over the internet (STUN/NAT), copy button in a real browser, strict-NAT failure message. 4b builds on `net.peer`.

## Recent (2026-11-17, campaign map fullscreen)
- Branch `cmap-fullscreen`: campaign screen is now a full-viewport map (fixed panel, slice-fitted star field, stage contained with safe inset, title/Back/legend overlaid; fixes the 960x540/160% scrollbar). Checked at 1920x1080, 2560x1440, 1280x800, 2560x1080, 960x540, 160% text, Sol layer, Ilum list; launch and finale choice unchanged. `test/chrome.sh` accepts `PORT=`.

## Recent (2026-11-17, campaign map)
- Campaign map on branch `campaign-map`: `npm test` ok (unit check that every mission sits on one node); screenshots reviewed at 1600x900 (fresh save, all unlocked, Sol layer, open mission list), 960x540 and text scale 160%; `menu.html?path=CAMPAIGN,Kessar,Red Alert` starts M1 (gameKids 1, briefing card shown, err none); finale choice still appears via `path=CAMPAIGN,Ilum,24. Set`. Not verified: real browser mouse feel, 4K, zoom animation smoothness (headless only).

## Recent (2026-11-17, Claude review)
- Text-size slider fix (`63f4b81`, by another agent) re-checked by Claude: `menu.html?path=SETTINGS&scalecheck=settings`, `path=SKIRMISH,DEPLOY&scalecheck=fps&quit`, `path=FLEET,ENGAGE&scalecheck=fleet&quit` all `SCALE … 160 ui 1.6 stored 1.6`, `err none`. Code correct (label on input, apply+save on change, fleet keys ignored while menu open, FPS overlay click only resumes on the button).
- Text-size code merged into `src/text-scale.js` (was copied in main/fps/fleet); arc-grenade stun keeps the longer stun (`Math.max`); **endless skirmish**: Skirmish setup has an "Infinite" checkbox → `scoreLimit: Infinity` (objective reads "no score limit", quit from the pause menu); `test/fps.html?shot&map=deck&sl=inf`.
- Audit follow-ups done: unused metalness maps removed (10 files, -0.9 MB, LICENSE updated); height maps load only when the mission starts on high quality (`loadThemeMaterials(..., {disp})`); `fps.js` passes `quality: qName`; `fps-world.js` header updated.

- Loading screen (`loading` branch, Claude): `src/loading.js` panel in FPS (humans + scan set preloaded in parallel, `{mats}` passed to `buildWorld`, no pop-in) and Fleet (sync build, panel painted first). Verified: npm test; panel screenshot `test/shots/load.png`; M1 q=low and skirmish deck won rootChildren 0; `shot&level=1&q=high` shows scans at once; `?mats=0` runs; menu SKIRMISH,DEPLOY / FLEET,ENGAGE err none; fleet frigate autoplay RESOLVED rootChildren=0. Not verified: real-GPU timing of the panel, and the user-visible load time on the laptop.

## Rules that matter (single source: `CLAUDE.md` imports this file)
- **Time/usage:** user flagged excessive coordination and repeated browser retries on the slider fix. Delegate only useful independent work; keep verification bounded to relevant checks and document known harness limitations rather than repeatedly retrying them. Keep journals and context current.
- **Test after every change:** `npm test` (seconds). Headless browser checks need `python3 -m http.server 8124 --bind 127.0.0.1` (localhost only) and `test/chrome.sh <name> "<page>?<query>" [budget_ms] [W,H]`; screenshots land in `test/shots/`.
  - Examples: `nice -n 10 test/chrome.sh m5 "fps.html?levels=5&ts=60&q=low" 900000 320,180 1100 | grep RESULT` (autoplay a mission; expect `{"won":true} rootChildren 0`), `fps.html?shot&level=N&q=high` (screenshot), `menu.html?path=CAMPAIGN` (menu path, expect `err none`), `fleet-systems.html` (expect `SYSTEMS PASS 10`), `fleet.html?auto&ts=400&d=0&fleet=frigate` with budget 600000 (fleet end/cleanup). More in `CLAUDE.md` "Run / test".
  - **Run headless browsers ONE at a time with `nice -n 10`.** Three in parallel pinned the user's CPU at 99%. Never kill the user's own browser; only `--headless` processes you started.
- **Definition of done (every change):**
  1. `npm test` passes.
  2. `test/menu.html?path=...` reaches the screen/mode you touched with `err none` and no `PAGEERR`/`REJECT` console lines.
  3. Touched a mode: one autoplay run (`test/fleet.html?auto...` or `test/fps.html?...`) ends with a resolved result and `rootChildren 0` (cleanup worked).
  4. Touched visuals/UI: take a screenshot and look at it.
  5. Update `CLAUDE.md` if a contract, file, recipe or gotcha changed; update this file's state/todos.
  6. Commit with a message saying what changed and what was verified. Work on a branch for anything large.
  Say plainly what you could not verify (real-GPU fps, audio, mouse-look feel always need a human).
- **Git:** commit small steps with `git add <paths>` (never `git add -A`); never push unless asked.
- **Original IP only.** Never use Star Trek (or any existing franchise) names, terms, ship designs, or copy another game's levels. Universe terms come from `story/` (`src/lore.js` assembles them); add new lore there first.
- **Everything procedural**: geometry, canvas/shader textures, WebAudio sound. No new dependencies. The single exception is `assets/` (CC0 only, each file listed in `assets/LICENSE.md`; today one glTF human and 25 ambientCG material sets, ~26 MB); the game must still run if an asset fails to load.
- **UI style ("mission control")**: black / near-black translucent panels `rgba(8,8,8,.6)`, 1px hairline borders `rgba(255,255,255,.16)`, sharp corners, no glows or text-shadows, no blue/teal chrome. Text `#f2f2f2`, secondary `#8a8a8a`; Inter/Helvetica stack; labels uppercase with wide letter-spacing; numbers in `ui-monospace`. One accent `#ff5a1f` (orange); hostile `#ff3b30`; friendly white. 2px bars. The 3D scenes may use their own palettes. Faction colours: UEN deep navy `#14233f` + royal gold `#c9a227` (uniforms, hulls, portraits), team-0 in-game accents gold `#e0b43a` (`TEAM_COL[0]`, tracers, fleet markers); Vharek dark iron + red.
- **Performance target**: laptop with Intel Iris Xe + RTX 3050 Ti on a 4K panel. Renderers use `powerPreference:'high-performance'` and cap internal resolution (~1600×900 worth of pixels, CSS-upscaled). Pool projectiles/particles, instance/merge static geometry, few dynamic lights, avoid shadows and post-processing outside the quality levels: both fleet and FPS keep them behind `sfcQuality` tiers with automatic step-down, and the lowest tier stays forward-only.
- **Delegation:** for substantial, independent coding work use sub-agents on a strong coding model (Claude: Sonnet 5.5 subagents; one per independent file set); do small fixes inline. Keep coordination proportional (see Time/usage).
- **Working style the user expects:** keep this file current as you go so another agent can take over at any moment; if you delegate to sub-agents, verify their work yourself (own screenshots/tests) before accepting.
