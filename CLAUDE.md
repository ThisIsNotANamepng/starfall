# Starfall Concord — codebase guide

Browser game, original sci-fi universe (Concord of Free Worlds vs. Vharek Dominion). Three modes behind one menu:
FPS **Campaign** (12 story missions), FPS **Skirmish** (team deathmatch with CPU allies/enemies), and **Fleet Command** (real-time-with-pause starship tactics).

**Keep this file updated whenever you add a module, change a contract below, or learn a gotcha.**

## Run / test
- Play: `./run.sh` (serves the folder on http://127.0.0.1:8137 and opens the browser). ES modules do **not** load from `file://`; index.html shows a notice if opened directly.
- No build step, no bundler. `three` (0.187) comes from `node_modules` via the importmap in `index.html` (and every `test/*.html`), which also maps `three/addons/` → `node_modules/three/examples/jsm/` (EffectComposer, passes, RoundedBoxGeometry, BufferGeometryUtils…). No other runtime deps. `package.json` has `"type":"module"` only so `node --check src/*.js` works.
- Syntax check: `for f in src/*.js; do node --check $f; done`
- Headless smoke tests (need a static server on the project root, e.g. `python3 -m http.server 8124`):
  - Chromium is a **snap**: it cannot open `file://` or write screenshots outside `~/snap/chromium/common`. Recipe is in `test/run.sh` (writes there, copies into `test/shots/`). Flags that work: `--headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --virtual-time-budget=<ms> --enable-logging=stderr --v=0 --screenshot=...`; console output shows up as `CONSOLE` lines on stderr.
  - `test/menu.html?path=FLEET,ENGAGE` loads the real `index.html` in an iframe and clicks menu buttons whose text contains each comma-separated label; logs `MENU ... err ...`.
  - `test/fleet.html?auto&ts=400&d=1&warm=30` runs a whole CPU-vs-CPU fleet battle; `?input=quit` runs a synthetic input test.
  - `test/fps.html?levels=0,1&ts=4` autoplays campaign levels; `?sk=<mapId>` a skirmish; `?shot&level=N` / `?shot&map=<id>` just runs for a screenshot.
  - Always Read a screenshot after visual changes. Headless = software rendering: real-GPU fps and audio can't be verified there.

## Layout
| File | What |
|---|---|
| `index.html` | Importmap, all menu CSS, `#menu` + `#game` roots, file:// notice. |
| `src/main.js` | Menu shell. Screens: home, campaign (act headings, unlock via `localStorage.sfcUnlocked`), skirmish setup, fleet builder, codex. `play(file, opts, after)` dynamically imports a mode, awaits `start(game, opts)`, restores the menu. Errors surface in `#err`. |
| `src/lore.js` | **World bible exports, assembled from `story/`.** `CODEX` (story + hardware entries), `ACTS`, `MISSIONS` (12 entries: act, name, place, kind, brief). Campaign order and names come from here. |
| `src/fps.js` | FPS engine + game loop, weapons, AI, HUD. Exports `CAMPAIGN`, `MAPS`, `start`. |
| `src/fps-levels.js` | Data-driven levels: tile grid (`VOID/FLOOR/WALL/WINDOW/CRATE/DOOR/CONSOLE`, `CELL`=2m), `Level` class, per-mission `DEFS` merged with lore `MISSIONS` into `CAMPAIGN_DEFS`, skirmish `MAP_DEFS`, `buildLevel`, `selfCheck`. |
| `src/fps-world.js` | Level rendering: `THEMES` (per-location palette + light levels), procedural PBR texture sets (`pbrTex`: albedo/normal/roughness-metal/emissive from one painter), sky shader, `makeEnv` (PMREM environment), `buildWorld(level)` (instanced level kit), shared geometry helpers (`merge`, `T`, `RB`, `pbrMat`), `disposeAll`. |
| `src/fps-models.js` | `makeModels()`: humanoids, drones, reactor cradles, first-person weapons with arms, pickups — all merged smooth primitives. |
| `src/fps-fx.js` | `makeFx(scene)`: pooled spark + smoke point systems, soft beams, scorch decals, explosions. |
| `src/fps-post.js` | `makePost(...)`: EffectComposer chain (scene → GTAO → viewmodel → bloom → OutputPass → FXAA/vignette/grain/CA). |
| `src/fps-audio.js` | WebAudio synth SFX for the FPS (`createAudio`). |
| `src/fleet.js` | Fleet mode: sim, AI, input, DOM HUD, loop. Exports `SHIP_TYPES`, `start`. |
| `src/fleet-data.js` | Ship class stats (`CLASSES`: frigate, destroyer, cruiser, battleship, carrier, support) and `SHIP_TYPES` for the menu. |
| `src/fleet-gfx.js` | Fleet rendering: `buildWorld` (HDR sky cube + PMREM env map, point stars, planet with baked surface/cloud/city maps, PBR asteroids, sun light with one camera-following shadow map), shield shader, pooled `FX` (textured particles, beams, explosions, instanced bolts/fighters/turrets), `Post` (bloom → OutputPass ACES → FXAA → vignette/grain), `Sfx` synth, `disposeAll`. |
| `src/fleet-ships.js` | Ship models: generated hull PBR texture sets per faction (`hullTextures`: albedo/normal/roughness-metal/emissive windows), per-class geometry (`concord`, `vharek` + greebles) merged into one body mesh + one glow mesh and cached per class+faction, box-projected UVs (`triplanar`, 1 tile = 32 units), turret hardpoints, `buildShip`, `buildArcs`. |
| `story/` | **Design source, not loaded by the game yet.** `STORY.md` (story bible: synopsis, character arcs, factions, who-is-alive table), `campaign.js` (`ACTS` + 24-mission `CAMPAIGN` script: brief, layout description, allies, intro, stages, pads, debrief, `note:'NEW: …'` flags; field docs in its header), `codex.js` (30 entries, optional `after` = mission index that unlocks it), `arsenal.md` (weapons/units/ships design + programmer notes), `arsenal-data.js` (`INFANTRY_WEAPONS`, `ENEMY_KINDS`, `SHIP_WEAPONS`, `SHIP_CLASSES`, `STRIKE_CRAFT`, `selfCheck()`), `codex-hardware.js` (20 entries). |
| `test/` | Scratch harness pages, `run.sh`, screenshots. Not shipped. |
| `classic/index.html` | Unrelated earlier standalone 2D raycaster ("Cinder Vault"). Opens directly from disk. |

## Mode contract (main.js ↔ modes)
```js
export async function start(root, opts) -> Promise<{won:boolean, quit?:boolean}>
```
`root` is the empty full-screen `#game` div. A mode builds its own canvas + DOM HUD inside it, and before resolving must stop its RAF loop, remove every window/document listener, exit pointer lock, dispose the renderer, close its AudioContext and empty `root`.

- FPS opts: `{mode:'campaign', level:0..11}` or `{mode:'skirmish', map:<MAPS id>, allies:0..8, enemies:1..12, difficulty:0|1|2, scoreLimit}`. Debug: `autoplay`, `god`, `timeScale`.
- Fleet opts: `{player:[classId…], allies:[…], enemy:[…], difficulty:0|1|2}`. Same role ids on all sides; the enemy side is mapped to Dominion hulls/names with a stat tilt (`fleet.js`, ship spawn: hull ×1.05, shield ×0.85, torpedo ×1.08; global pacing ×1.7 HP). Debug: `autoplay`, `timeScale`, `warmup`, `zoom`, `yaw`, `pitch`, `camTeam`, `quality`, `noAutoQuality`, `debug` (exposes `window.__sfcFleet = {cam, ships, sel, gq, quality}`).
- Menu also needs `CAMPAIGN[i] = {name, brief, act, place}`, `MAPS[i] = {id, name}`, `SHIP_TYPES[i] = {id, name, role, cost, desc}`.

## FPS internals (`src/fps*.js`)
- `fps.js`: `WEAPONS` table (line ~15: Vesper Pulse Sidearm, Tessa-9 Pulse Rifle, Breaker Scattergun, Shardlight Lance, Maelstrom Plasma Launcher — damage, rate, mag, reload, spread, hitscan vs projectile) and `KINDS` table (line ~25: trooper, brute/heavy, warden, drone, archon, plus `core` destructibles and `vip` escort). Everything else is inside `start()`: actors (player and bots share one actor/weapon system; team 0 = Concord, 1 = Dominion), grid BFS pathfinding, bot AI, the mission **stage machine** (switch on `stage.t`), HUD, input, loop, cleanup.
- `fps-levels.js`: layout generators keyed by `gen` name build a tile grid with a small fluent API (`.en(kind,x,y)` enemies, `.sp(team, x,y,…)` spawns, `.pk('health'|'ammo', x,y,…)` pickups, `.pad(x,y,…)` datapads; `L.player` start). `DEFS[i]` pairs with `lore.js` `MISSIONS[i]`: `{gen, size, theme, weapons (how many unlocked), allies, intro: [[speaker,line]…], stages, pads: [[title,text]…], debrief}`.
- Stage types: `kill`, `waves` (`waves: [[kind…]…]`, `each` barks), `hold` (timer), `use` (consoles with matching `tag`; `reinforce`), `destroy` (cores), `reach` (exit or prop; optional `timer`), `boss`. Optional `vip` escort flag; `done`/`each` are radio barks.
- `selfCheck()` in `fps-levels.js` verifies every spawn/enemy/console/pad/exit is reachable in all levels and maps — run it after editing layouts.
- `fps-world.js` `THEMES` holds per-location palettes (concord, dark, tessa, kessar, foundry, derelict, brig, maw, lattice) plus light levels: `amb` (baked per-cell fill written into instance colours), `hemi`, `key` (the one shadow-casting directional light: sun on Kessar, steep overhead indoors; its shadow box follows the player), `env` (reflection strength), `expo`, and `style` (clean | iron | lattice | sand) which picks the wall/floor painters.
- **FPS graphics pipeline**: every surface is `MeshStandardMaterial` with generated maps; merged props/characters use `pbrMat()`, which reads roughness/metalness from a per-vertex `pbr` attribute written by `merge([[geometry, matrix, colour, rough, metal], …])`. Emissive strips/panels are HDR (>1) unlit colours so bloom picks them up. A pool of 3 point lights hops between the ceiling fixtures nearest the player (`updateLights` in `fps.js`).
- **FPS quality** (`QUAL` in `fps.js`, same `localStorage.sfcQuality` key as fleet, default high, buttons in the pause menu): `low` = forward render, no shadows/post/fill lights; `medium` = shadows 1024 + bloom + finish pass at ~1600×900; `high` = + GTAO (half res), shadows 2048, up to ~1440p. The frame-time watchdog (`stepDown`) lowers a live copy only — resolution, then AO, shadows, bloom, post — when under ~50 fps; it never writes storage.
- **Layer 1** = things the FPS AO pass must ignore (sky, glass, sprites/name tags, beams, particles, decals, light cones, blob shadows). The main camera enables layers 0+1; `fps-post.js` masks layer 1 while GTAO renders. Put new transparent/additive objects on layer 1.
- Gotchas: three r187 removed `PCFSoftShadowMap` (use `PCFShadowMap` + `shadow.radius`); shaders that draw straight to the canvas need `#include <tonemapping_fragment>` + `<colorspace_fragment>` (LOW path) and are tone-mapped by `OutputPass` otherwise; headless virtual time starves `requestAnimationFrame`, so `timeScale > 1` ticks the sim on a timer.
- Debug: `opts.autoplay` (AI drives the player, `[fps]` console logs), `opts.god`, `opts.timeScale`, `opts.maxTime`, `opts.quality` (`low|medium|high`, overrides storage), `opts.idle` (autoplay but the player stands still), `opts.pose` (`[cellX, cellY, yaw, pitch]` camera placement), `opts.noAuto` (disable the quality watchdog); `window.__fps` exposes live state and `finish()`. Scripts: `test/fps-lv.sh "levels=0,4&ts=40&q=high" <budget>` (console log), `test/fps-shot.sh <name> "level=3&idle&q=high&pose=14,37,0"` (screenshot into `test/shots/`). `test/fps.html?manual&level=N` exercises briefing, input, pause menu, quality buttons and quit.
- Known: missions 3/5/9 share layouts with skirmish maps ring/yard/deck; sidearm has infinite reserve (prevents softlocks); no climbing onto crates.

## Fleet internals (`src/fleet.js`)
Everything lives in the closure `runBattle(root, opts, done)`, in commented sections in this order: DOM → renderer/scene → battlefield → state → helpers → combat (`damage`, `kill`, `fire`, `firePD`, `fireRepair`, `launchFighter`, `useAbility`) → AI (`think` picks targets/abilities, `attackBehave` per-class style, `drive` steering with momentum) → sim (`step`, `stepFighters`, `stepProjs`, `updateVisibility`) → visuals (`syncVisuals`, `drawOverlay`, `drawMinimap`) → HUD (`buildRoster`, `updateHud`) → orders/input → `finish`/`cleanup` → `frame` loop. Ships are plain objects created by `addShip(typeId, team, owner, x, z, a)`; team 0 = Concord, 1 = Dominion; local ship frame is +x bow, +z starboard.

- **Camera**: `cam = {x,z,d,yaw,pitch}` orbits a focus point on the battle plane. Right-drag orbits (yaw 360°, pitch 12–88°; `pitch:null` = automatic tilt from zoom until the user orbits); a right-click that moves < 5px issues the move/attack order on release. Wheel zooms toward the cursor, middle-drag / W D arrows / screen edge pan relative to the camera heading (edge-pan is off while orbiting).
- **Graphics quality**: `localStorage.sfcQuality` = `low|medium|high` (default high; also the "Graphics" button in the Esc menu). high = 2048 shadow map + bloom + FXAA + grain; medium = 1024 shadows, bloom, FXAA, 0.85 resolution; low = direct render, no shadows/post. Texture resolutions are chosen at battle start (low = half-size). If fps stays under 50 for ~3s the mode steps down by itself (`stepDown`: resolution ×0.8 twice → shadows off → post off); this is disabled in autoplay.
- **Fleet gfx gotchas**: emissive/additive colours above 1.0 are what bloom picks up (threshold 1.0) — keep lit surfaces and the planet below that. Hull texel density comes from `triplanar()`, not from primitive UVs. Ship geometry is shared between ships of a class, so never mutate it per ship. Headless screenshots: `test/run.sh name budget "auto&warm=36&zoom=300&team=1&q=low"` (`warm` pre-simulates, `team` picks which side the autoplay camera follows).

## Recipes
- **Add a codex entry**: append `{title, text, after?}` to `story/codex.js` (world/story) or `story/codex-hardware.js` (weapons/ships). `after` = 0-based mission index that must be won first.
- **Add a ship class**: (1) add an entry to `CLASSES` in `src/fleet-data.js` (copy a neighbour: `name`, Dominion `vname`, 2-letter `code`, stats, `style` = orbit|face|broadside|standoff, `weapons` built with the `pulse/lance/torp/pd` helpers, `ability`); (2) add its hull model for both factions in `src/fleet-ships.js` (a branch in `concord()` and an outline entry in `VH` for `vharek()`); (3) if the ability id is new, handle it in `useAbility` and the AI heuristics in `think` in `src/fleet.js`. The menu picks it up automatically via `SHIP_TYPES`.
- **Add a menu screen**: write a function in `src/main.js` using `screen(title, build)` + `btn(...)`, and add a `btn` for it in `home()`. Styling is in `index.html`.
- **Add a campaign mission**: add the story entry to `MISSIONS` in `src/lore.js` and the matching layout/objective entry at the same index in `DEFS` in `src/fps-levels.js` (see FPS section once written). Unlocking is automatic.
- **Add a skirmish arena**: add `{id, name, gen, size, theme}` to `MAP_DEFS` in `src/fps-levels.js`.

## Definition of done (every change)
1. `node --check` passes on every file in `src/`.
2. `test/menu.html?path=...` reaches the screen/mode you touched with `err none` and no `PAGEERR`/`REJECT` console lines.
3. Touched a mode: one autoplay run (`test/fleet.html?auto...` or `test/fps.html?...`) ends with a resolved result and `rootChildren 0` (cleanup worked).
4. Touched visuals/UI: take a screenshot and Read it.
5. Update this guide if a contract, file, recipe or gotcha changed.
6. Commit with a message saying what changed and what was verified. Work on a branch for anything large.
Say plainly in your report what you could not verify (real-GPU fps, audio, mouse-look feel always need a human).

## Rules of the house
- **Original IP only.** Never use Star Trek (or any existing franchise) names, terms, ship designs, or copy another game's levels. Universe terms come from `src/lore.js`; add new lore there first.
- **Everything procedural**: geometry, canvas/shader textures, WebAudio sound. No asset files, no new dependencies.
- **UI style ("mission control")**: black / near-black translucent panels `rgba(8,8,8,.6)`, 1px hairline borders `rgba(255,255,255,.16)`, sharp corners, no glows or text-shadows, no blue/teal chrome. Text `#f2f2f2`, secondary `#8a8a8a`; Inter/Helvetica stack; labels uppercase with wide letter-spacing; numbers in `ui-monospace`. One accent `#ff5a1f` (orange); hostile `#ff3b30`; friendly white. 2px bars. The 3D scenes may use their own palettes.
- **Performance target**: laptop with Intel Iris Xe + RTX 3050 Ti on a 4K panel. Renderers use `powerPreference:'high-performance'` and cap internal resolution (~1600×900 worth of pixels, CSS-upscaled). Pool projectiles/particles, instance/merge static geometry, few dynamic lights, avoid shadows and post-processing outside the quality levels: both fleet and FPS keep them behind `sfcQuality` tiers with automatic step-down, and the lowest tier stays forward-only.
- Fleet key quirks: A/S are attack-move/stop when ships are selected and pan only with nothing selected; Shift+N assigns control groups too (browsers eat Ctrl+1–8).

## Roadmap / work in flight (update or delete entries as they land)
1. ~~FPS graphics realism pass~~ — landed (`25b9050`).
2. ~~Fleet hardware expansion~~ — landed (10 classes/side, armor, rail/missile/flak/mine/ew/boarding, abilities mines/blackout/driver/board). Tests: `test/fleet-systems.html` (10 integration checks, prints `SYSTEMS PASS 10`), `test/fleet-shot.html?id=<class>&team=0|1&d=<zoom>&yaw=&pitch=&q=` (hull close-ups; set `cam.gx/gz/gd` — `cam.x/z/d` are smoothed), `test/balance.sh "0 1 2" N` (mirrored CPU battles, ~7 s each — run in background). Balance 2026-11-17 (10 runs each, 10-class mirror): Cadet 9/10, Officer 5/10, Admiral 1/10 player wins.
3. **Campaign integration (in progress, two agents: engine agent on `src/fps.js`/`fps-world.js`/`fps-models.js`/`fps-fx.js`/`fps-audio.js`/`fps-post.js`; level agent on `src/fps-levels.js`, `src/fps-layouts*.js`, `lore.js` ACTS/MISSIONS)** — replace the 12-mission campaign with `story/campaign.js` (24 missions, 5 acts): `src/lore.js` `CODEX` is already assembled from `story/codex.js` + `story/codex-hardware.js` (menu hides entries with `after` until `sfcUnlocked > after`); `ACTS`/`MISSIONS` still to be derived from `story/campaign.js`; `src/fps-levels.js` needs a layout + `DEFS` entry per mission (currently assumes exactly 12, including `selfCheck`); new stage mechanics `alarm` (stealth, never fails), `air` (oxygen bar + refill stations), `t:'defend'`, `carry`; boss stage `kind` field, stage-level `allies`, `escort` on any stage; new themes `ice`, `hull`, `ringhold`, `ashfall`.
4. **New infantry weapons and enemies (with 3)** — from `story/arsenal-data.js`: carbine, marksman rifle, squad gun, coil rifle, arc projector, captured rivet driver, hook-axe, 3 grenades; damage multipliers/armor/pierce/chain; smoke. **Name reconciliation between the two writers:** campaign `sniper` = arsenal Spotter, `saboteur` = Sapper, `walker` = Siege Strider, `bulwark` = Bulwark; arsenal-only extras: Breacher, Mite.
- Naming note: the cruiser class "Reaver" was flagged by both writers as also a faction name in *Firefly*; kept as an ordinary English word unless the user asks to rename.

## Working with several agents at once
- File ownership so far: one agent on `src/fps*.js`, one on `src/fleet*.js`; the menu (`index.html`, `src/main.js`), `src/lore.js`, `story/` and this guide belong to the coordinating session. Edit this guide with small targeted changes to your own section — others edit it concurrently.
- Commit with `git add <specific paths>`, never `git add -A`: other agents usually have uncommitted work in the tree.
- A static server may already be running on port 8124 (project root). Reuse it; don't kill servers you didn't start.

## Status / known gaps
- Last committed state (see `git log`): all modes launch through the real menu headless with no errors; all 12 current missions winnable under autoplay with `god`; 3 skirmish maps run to score limit; fleet battles run to victory/defeat on high and low quality; every mode cleans up. Fleet has the realism graphics pass and orbit camera.
- The user has played the game on the target machine and called it "pretty good"; no specific bugs reported from that session.
- Never verified (needs a human): real pointer-lock mouse feel, real-GPU frame rate at each quality level, audio, difficulty balance (FPS balance is a guess — the autoplay bot dies on mission 8 without god mode; fleet mirrored battles should be re-checked after the hardware expansion), fleet "medium" quality visuals.
- FPS before/after screenshots: `test/shots/before_m*.png` vs `test/shots/hi_*.png` (HIGH), `lo_m1.png` (LOW), `med_m4.png` (MEDIUM).
- Story, arsenal and codex in `story/` are written but not wired into the game (roadmap 3–4).
