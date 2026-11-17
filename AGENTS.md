# AGENTS.md — start here (any coding agent: Codex/ChatGPT, Claude, …)

STARFALL is a browser game (three.js, no build step): a 24-mission first-person **Campaign** with story scenes, first-person **Skirmish**, and real-time **Fleet Command**. Setting: 2190s CE, the **United Earth Navy (UEN, navy `#14233f` + gold `#c9a227`)** against the invading alien **Vharek Dominion**. Internal ids still say `concord` = UEN (team 0).

## What to read (keep context small)
1. **This file** — current state, todo queue, rules. Enough to start work.
2. **`CLAUDE.md`** — the codebase reference (file map, mode contract, FPS/fleet internals, test commands, gotchas). It is long: read the "Run / test" and "Layout" sections, then only the section for the files you touch. (Claude loads it automatically; it imports this file.)
3. `story/EARTH.md` — names/places/colours for any story or visual work.
4. **`journal/` is history only.** Per-stream logs of past work (who did what, review notes). Don't load it unless you need the reasoning behind a past decision; grep it instead.

## Current state (2026-11-17, Claude Opus coordinating Sonnet subagents)
- `main` has: Earth rewrite + realism pass (photo-scanned CC0 surfaces, `assets/materials/`), loading screen, campaign **star map → 3D planet view** (Fleet ship models + procedural stations in orbit), **UI size** setting (75–250 %), **multiplayer** (opt-in via Settings: WebRTC copy-paste codes, CO-OP lobby, FPS co-op for up to 8 players (host + 7) in a running mission, friend picks UEN or Vharek), static-site build (`npm run site`), mission look fixes (Ashfall, Skyhook, Ringhold, Maw). All merged with `npm test` + targeted headless checks; per-branch verification details are in `journal/features-2026-11-17.md`.
- Last full campaign regression was before the realism pass (all green); sample regression after it green; co-op merge re-checked M1 single-player and a co-op skirmish.
- Never verified (needs the human on the real laptop: Iris Xe + RTX 3050 Ti, 4K panel): real-GPU fps (sky shaders, scan layer, glTF allies, planet view), audio, mouse feel, difficulty/mission length, **co-op between two real machines over the internet**.
- Still dark by design: Dark Decks (M2), Ghost Ship (M8). Luna ceiling slightly hot near fixtures.

## Todo queue (user's priorities, in order)
1. **Multiplayer**, one step at a time (each on its own branch, verified, merged before the next). Decisions (user, 2026-11-17): WebRTC peer-to-peer, **copy-paste codes, no server** (public STUN `stun:stun.l.google.com:19302`), friend drops into the host's **current running mission** as **UEN squadmate or Vharek enemy**, game hosted on a **free static host**, multiplayer **off by default** (Settings → Multiplayer, `sfcMultiplayer`).
   - 4a transport + lobby (`src/net.js`) — DONE. 4b 2-player FPS co-op (`src/fps-net.js`) — DONE. **4b+ up to 8 players — DONE** (`net.peers` set, one actor per friend, one shared snapshot, host lobby list + "Invite another friend" cap 7, joiner callsign; campaign foes +15 % damage per extra UEN friend, skirmish friends take CPU slots; branch `coop8`, verification in `journal/features-2026-11-17.md`).
   - **4c-1 DONE** (branch `coop-follow`: friends' menus follow the host's launches and story scenes, side kept, own save untouched; `coop-menu.html` MENUCOOP PASS both sides; host-side scene broadcast not driven end-to-end by a test). **4c-2 NEXT** (below). Original 4c plan: **4c-1** friends connect in the lobby before the host starts, every launch (campaign/skirmish) starts on all friends on their chosen side, after a win friends see the same interlude then the next mission, link survives between missions. **4c-2** real ammo for friends (host-authoritative mag/reserve in snapshots) + ammo pickups, each claimed once. Decisions (user, 2026-11-17): a friend playing the host's campaign does **NOT** unlock missions in their own save; **only the host advances interludes** (friends follow, "waiting for host"). Plan: Opus agent designs the 4c-1 message flow, Sonnet implements, coordinator verifies with `draw=20` co-op tests.
   - 4c (original note): follow the host across missions/interludes (join before the host starts too, and friends connecting while a mission runs); give the friend real ammo (per-client mag/reserve in the snapshot or a client->host ack) and ammo pickups; maybe per-friend interest filtering if 7-friend upload (~120 KB/s for the host) is too much on real links.
   - 4d: Fleet multiplayer (each player commands a side or shares one).
   - 4e: static hosting — build ready (`npm run site` → `site/`, Deploy recipe in CLAUDE.md). **There is no git remote: ask the user before creating a repo or pushing.**
2. Later: photorealistic people (scanned/sculpted humans, mocap); human playtest fixes; fleet "Admiral" difficulty may be too hard (1/10 player wins in mirrored CPU battles); optional: style the native checkboxes (Settings → Multiplayer, Skirmish → Infinite) to the mission-control look.

## Recent
- 2026-11-17 (latest): 4c-1 session follow merged (`coop-follow`). In flight: 4c-2 friend ammo (Sonnet agent, worktree, port 8131) and 4d Fleet multiplayer (Opus agent, worktree, port 8132); 4e skipped by the user for now.
- 2026-11-17 (later): `coop8` merged (8-player co-op, skirmish bot-slot fix, `opts.drawEvery` test render skip: co-op tests with `draw=20` run in ~1 min instead of 15-25). Nothing in flight.
- 2026-11-17: loading screen, campaign star map + 3D planet view + detailed orbiting ships, UI size, multiplayer 4a/4b + opt-in setting, static-site build, look fixes. Details: `journal/features-2026-11-17.md`.

## Rules that matter (single source: `CLAUDE.md` imports this file)
- **Time/usage:** user flagged excessive coordination and repeated browser retries on the slider fix. Delegate only useful independent work; keep verification bounded to relevant checks and document known harness limitations rather than repeatedly retrying them. Keep journals and context current.
- **Test after every change:** `npm test` (seconds). Headless browser checks need `python3 -m http.server 8124 --bind 127.0.0.1` (localhost only) and `test/chrome.sh <name> "<page>?<query>" [budget_ms] [W,H]`; screenshots land in `test/shots/`.
  - Examples: `nice -n 10 test/chrome.sh m5 "fps.html?levels=5&ts=60&q=low" 900000 320,180 1100 | grep RESULT` (autoplay a mission; expect `{"won":true} rootChildren 0`), `fps.html?shot&level=N&q=high` (screenshot), `menu.html?path=CAMPAIGN` (menu path, expect `err none`), `fleet-systems.html` (expect `SYSTEMS PASS 10`), `fleet.html?auto&ts=400&d=0&fleet=frigate` with budget 600000 (fleet end/cleanup). More in `CLAUDE.md` "Run / test".
  - **Run headless browsers with `nice -n 10`, one at a time by default** (three in parallel once pinned the user's CPU at 99%; the user later allowed a few in parallel when there's a reason). Kill only processes you started, by PID; never the user's own browser. Parallel subagents use git worktrees + their own `PORT=` (chrome.sh honours `PORT`/`URL`).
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
