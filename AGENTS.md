# AGENTS.md — start here (any coding agent: Codex/ChatGPT, Claude, …)

STARFALL is a browser game (three.js, no build step): a 24-mission first-person **Campaign** with story scenes, first-person **Skirmish** (+ a FIRING RANGE test mode), real-time **Fleet Command**, and co-op for up to 8 players. Setting: 2190s CE, the **United Earth Navy (UEN, navy `#14233f` + gold `#c9a227`)** against the invading alien **Vharek Dominion**. Internal ids still say `concord` = UEN (team 0).

## What to read (keep context small)
1. **This file**: state, open work, rules.
2. **`CLAUDE.md`**: codebase reference (run/test, file map, mode contract, FPS/fleet internals, gotchas). Read "Run / test" and "Layout", then only the sections for the files you touch.
3. `story/EARTH.md` (names, places, colours) and `story/STORY.md` (story bible) for any story or visual work.
4. `journal/HISTORY.md`: what was built when, the user's past decisions and why, process lessons. Don't load it by default.

## Current state (2026-11-18)
- **Android app (2026-11-21):** `android/build.sh` builds `android/build/starfall.apk` without Gradle (aapt2/javac/d8/apksigner, debug key): a full-screen landscape WebView serving `site/` from assets at `https://appassets.androidplatform.net/`; back = Esc. Touch controls: FPS `src/fps-touch.js`, Fleet gestures in `fleet.js`; both only on a coarse primary pointer (or `?touch`), quality defaults to low. Verified in the API 37 emulator: menu, firing range deploy, touch HUD, FIRE. Not tried on a real phone (fps, feel, button sizes).
- **Second audit (2026-11-19, after arenas + playtest fixes): 13 findings fixed on `main`.** Co-op: friend speed now a 10 m/s distance budget (rapid-packet bypass gone, unit-tested), dead friends keep their last checkpoint, friends get an O2 HUD + E-refill at air stations (host-sent `am.x`), joiners free removed corpses. Arenas: slag is a visible 1.2 m berm (CRATE tile: shots pass over), `sym` arenas fully mirrored (tiles + pickups), no doubled centre pieces, `selfCheck` double-builds + mirror-checks arenas, wreck inside its footprint, dead scenery code removed, per-id dress seed. Post: one Sanitize pass + TAA input guard (`test/nanprobe.html` reproduces the black frame at 0 % lit without it; 78-80 % with it). Verified on merged `main`: `npm test`, crater autoplay won, coop.html x2 COOP PASS, M1 won rootChildren 0, crater berm screenshot.
- **Skirmish arenas round 2 (2026-11-19, branch worktree-agent-a1b1acc7921e8ed72, not yet merged):** crater/geneva/copernicus/anchor/maw each have their own plan and look (`src/fps-scenery.js`, arena spec options in `fps-layouts-gen.js`); medium tris 129k-465k, calls <= 62; 5 autoplay skirmishes won rootChildren 0; deck/M1 unchanged. Not seen on a real GPU or played by a human.
- **Whole-repo audit (2026-11-19): all 20 findings fixed on `main`** (FPS co-op movement validation, campaign corpse cleanup, friend checkpoint ammo + oxygen, join churn, start() error-path cleanup, temp pickups, think() pooling; fleet ally drift, fighters after carrier death/capture, snapshot trimming, Vharek-friend barks, error-path listeners, ship-stat drift test; IPv6 lock-out key, unlock clamp, ending saved on win, interlude keys, planet-view error cleanup, site build in npm test; util.js esc/mulberry, dead exports, classic/ deleted). `npm test` green (incl. FLEET PASS); agents verified M1, M3, combat/stages, coop x2, fleet + fleet-coop on their branches. Combined browser run on merged `main` (2026-11-19) all pass: M1 + M3 won rootChildren 0 (M3 actors stay ~17 at t=860 s), coop.html x2 COOP PASS, coop-menu MENUCOOP PASS, fleet frigate RESOLVED rootChildren 0, fleet-coop FLEETCOOP PASS, menu planet view + Esc clean.
- **Phase 3 (characters) rounds 1-3 merged on `main` (2026-11-19, user away):** ADS fixes (open reflex sights, arc sight above its drum), no turn sway; UEN humans (`fps-humans.js`: Quaternius CC0 base + anim library, generated loose uniform, boots, carbine with arm IK + finger curl, VIP suit, pore/lip/lash skin shader, 3 LODs); Vharek (`fps-sculpt.js` SDF flesh + baked plate armour/tassets/greaves, predator heads, rivet-driver rifle, dark-iron/red palette, per-actor `alienMat()`, near LOD 12 m, bakes prewarmed behind the loading panel); robots keep the UEN carbine (`uenRifleParts`). Four bug scans done and fixed (realism pass + characters); last checks: `npm test`, combat 0 FAIL, M1 autoplay won, in-page frame probe at medium/high (0 bad programs).
  Limits to tell the user: the humans' base mesh is a stylised CC0 game character, so "photoreal" needs a different (licensed) human asset; near Vharek cost ~40k tris (fine at distance, untested on the real GPU); armour/cloth clipping in motion and the sniper hood close-up unseen.
  Playtest 2026-11-18: medium smooth on the user's laptop, high a little laggy (accepted); audio and looks approved. Don't run full 24-mission regressions or co-op checks unless asked. NEXT: wait for the user's playtest of the characters.
  Test machine: many orphaned `http.server`s from old agents hold ports (see CLAUDE.md "Stale servers"); in-game screenshots often come back black under load (CLAUDE.md "Black 3D view": verify with the in-page readPixels probe).
- **Realism pass phases 1, 2, 4 done (2026-11-18), merged to `main` 2026-11-18** (people = phase 3, later). Merged from four stream branches (worktrees deleted):
  - A lighting/camera: AgX, eye adaptation, TAA, SMAA (medium), aim DoF, baked GI (`src/fps-gi.js`), HDRI reflections (`src/fps-hdri.js`, `assets/hdri/` 5 MB);
  - B surfaces: anti-tiling, bevels/edge wear, world grime layer, decals, overhead structure + floor grates, scanned props (`assets/props/` 11 MB, 1K);
  - C viewmodels/FX: hard-surface guns (`fps-vm.js`, `fps-vmrig.js`), recoil/sway/reload, casings, flipbook smoke/fire, impacts by surface;
  - D audio: room reverb, occlusion, distance layers, CC0 recordings (`assets/audio/`).
  Verified: `npm test`; autoplay M1 (q=high and low), M5, M6 won with rootChildren 0; q=high shots of M1/M5 without errors. Not run: full 24-mission regression, co-op pages, fleet (untouched).
  Open look items: Vharek trooper looks pastel/unlit up close (not compared with `main`); chromatic aberration at edges is strong; scanned props never clearly seen in a shot.
- Before the realism pass everything was merged on `main`. Last full campaign regression (2026-11-18): all 24 missions + the `take` finale won by autoplay, rootChildren 0, no page errors; `npm test` green.
- Branches: `main` only (agent worktrees removed 2026-11-19).
- The user has a GitHub repo and **pushes themselves**; never push.

## Open work
1. **Human playtest fixes**: wait for the user's notes. Nothing below has been played or seen by a human:
   - the 2026-11-19 audio pass (room reverb, occlusion, distance layers, CC0 recordings under `assets/audio/`; contract in CLAUDE.md "Audio"): checked only by OfflineAudioContext renders, never listened to: loudness balance, reverb amount, footstep/gun layer mix;
   - real-GPU fps on the target laptop (sky shaders, scan layer, glTF allies, 200-body skirmish, planet view), audio, mouse feel;
   - difficulty without `god` and the ~3x longer missions (user played only the M1/M2/M5 pilots);
   - co-op between real machines over the internet (relay + PIN); Fleet co-op with more than one friend;
   - the 2026-11-18 skirmish features (Y selection range 10 m / ~12°, T-map drag, Shift+click split orders, shield pick-up/move, arena previews, firing range).
2. **Known gaps** (not scheduled; fix when touched or asked):
   - co-op not run on the longer M22-M24;
   - some sky set-pieces never seen on screen; bots flanking a turret shield, a friend placing one and its break effect unseen;
   - bots never use turret shields; grenades ignore shields;
   - Fleet co-op doesn't mirror turret aim or weapon readiness bars.
3. **Static hosting (4e)**: skipped by the user for now. The build is ready (`npm run site`, Deploy recipe in `CLAUDE.md`); a static host has no relay, so co-op there uses copy-paste codes. Ask before doing any of it.
4. **Later**: photorealistic people (scanned/sculpted humans, mocap).

## Rules that matter
- **Time/usage**: keep delegation and verification proportional; one bounded run per check, no retry loops; document known harness limits instead of retrying them.
- **Test after every change**: `npm test` (seconds). Headless browser checks need a localhost-only static server (`python3 -m http.server 8124 --bind 127.0.0.1`) and `test/chrome.sh <name> "<page>?<query>" [budget_ms] [W,H]`; screenshots land in `test/shots/`. Run them with `nice -n 10`, one or two at a time (`test/slot.sh` limits them); kill only processes you started, by PID, never the user's browser.
- **Definition of done** (every change):
  1. `npm test` passes.
  2. Touched the menu: `test/menu.html?path=...` reaches the screen with `err none` and no `PAGEERR`/`REJECT` lines.
  3. Touched a mode: one autoplay run (`test/fps.html?...` or `test/fleet.html?auto...`) resolves with `rootChildren 0`.
  4. Touched visuals/UI: take a screenshot and look at it.
  5. Update `CLAUDE.md` if a contract, file, recipe or gotcha changed; update this file's state/open work.
  6. Commit with a message saying what changed and what was verified (branch for anything large).
  Say plainly what you could not verify (real-GPU fps, audio, mouse feel always need a human).
- **Git**: commit small steps with `git add <paths>` (never `git add -A`); never push.
- **Original IP only.** No Star Trek (or any franchise) names, terms, ship designs or copied levels. Universe terms come from `story/`; add new lore there first.
- **Everything procedural** (geometry, canvas/shader textures, WebAudio). No new dependencies. Only exception: `assets/` (CC0 files plus the game's own arena preview renders, each listed in `assets/LICENSE.md`); the game must still run if an asset fails to load.
- **UI style ("mission control")**: near-black translucent panels `rgba(8,8,8,.6)`, 1px hairlines `rgba(255,255,255,.16)`, sharp corners, no glows/text-shadows, no blue/teal chrome. Text `#f2f2f2`, secondary `#8a8a8a`; Inter/Helvetica; uppercase labels with wide letter-spacing; numbers in `ui-monospace`. One accent `#ff5a1f`; hostile `#ff3b30`; friendly white; 2px bars. Faction colours: UEN navy + gold, team-0 in-game accents `#e0b43a`; Vharek dark iron + red.
- **Performance target**: Intel Iris Xe + RTX 3050 Ti laptop on a 4K panel. `powerPreference:'high-performance'`, internal resolution capped (~1600x900 worth), pooled projectiles/particles, instanced/merged static geometry, few dynamic lights; shadows/post only behind the `sfcQuality` tiers with automatic step-down; the lowest tier stays forward-only.
- **Delegation**: substantial independent work goes to subagents on a strong coding model (Claude: Sonnet 5.5), one per file set, each in its own git worktree with its own `PORT=`; small fixes inline. Verify their work yourself (own tests/screenshots) before merging.
- **Keep this file current** as you go, so another agent can take over at any moment.
