> **HISTORY (reference only).** Current state and todos: `AGENTS.md`. Read this only for the details of past work.

# Realism pass — photo-scanned surfaces (started 2026-11-17)

**New session taking over? Read:** CLAUDE.md → this file → `journal/realism-materials.md` and `journal/realism-world.md` (each agent's log) → `git log --oneline realism`.

## User request
"The people look great. Is it possible to make the settings, the walls more hyperrealistic?" User chose (AskUserQuestion): **CC0 photo-scanned materials** (ambientCG / Poly Haven), **all themes** (16 in `THEMES`).

## Decisions
- Branch `realism` from `main` at `98d5674`. Merge to `main` only after the coordinator's regression + screenshot review.
- Assets: CC0 only, 1K JPG (colour, normal GL, roughness, AO, displacement where useful), under `assets/materials/<id>/`, each set listed in `assets/LICENSE.md` with source URL + sha256. Budget ~80 MB total; share materials across themes.
- Keep each theme's identity: UEN navy kick panels + gold rail/trim, hazard stripes, stencils (UES/UEC/VHK/QTO/CY), Lattice glow, Vharek iron + red. Photo-scan = base surface; identity comes from procedural overlays / trim geometry / tint.
- Fallback: if materials fail to load, the current procedural look stays (game must run with `assets/materials` deleted).
- Performance (Iris Xe at 4K, capped internal res): one theme's materials loaded per mission; mipmaps + anisotropy; parallax only on `high` quality; no new dynamic lights.
- CPU: headless runs ONE at a time, `nice -n 10` (user's machine hit 99% with parallel runs).

## Interface
`src/fps-materials.js` header (coordinator stub, commit `realism` first commit): `THEME_MATS`, `MATERIALS`, `loadThemeMaterials(themeKey)`.

## Streams
| Stream | Agent | Owns | Status |
|---|---|---|---|
| materials | Sonnet | `assets/materials/**`, `assets/LICENSE.md` (append), `src/fps-materials.js`, `test/materials.html` (new) | **DONE** `d80ba06` `eaf0ce4`, reviewed |
| world-realism | Sonnet | `src/fps-world.js`, `test/vis.html`, `src/fps-post.js` | **DONE** `ce76cee` `d0c8259` `cd7437e`, reviewed |

## Queued for AFTER this pass (user, 2026-11-17 — do not start before realism is merged)
1. Multiplayer for campaign and other modes; campaign = drop-in co-op (a friend joins the user's running campaign); joiners can play either team. Ambiguous wording ("join me on another level") — ask the user about join flow / hosting before designing.
2. Campaign level select as a map of the Solar System and/or Earth: unlocked missions light up, click to play.
3. Text-size slider: rescales the menu live while dragging, so it jumps/flickers and can't be set (fix: apply on release / keep the slider unscaled). Also add text size to the in-game pause menu (FPS and fleet).
4. Loading screen wherever loading now takes a while (glTF humans + photo-scan materials at mission start; check skirmish/fleet too): show a mission-control-style loading panel instead of a blank screen. User asked 2026-11-17.

## Log (coordinator; newest first)
- 17:10 — world-realism DONE (scan layer projected in world space over the procedural painters, contact AO, ceiling ducts, POM on high, `world.ready`/`world.setQuality`, `?mats=`/`?pom=1` hooks). Coordinator applied its fps.js request (`734524e`): `buildWorld(..., {quality})`, `world.setQuality()` in applyQuality, new `q.pom` tier flag that the watchdog drops FIRST. Did NOT preload materials (pop-in happens under the briefing card; loading screen is queued item 4). Coordinator bug caught by own screenshots: an inserted comment swallowed `scene.add(world.group)` → black levels; fixed before commit. Review shots `test/shots/rv_{0,10,14,15,6,21,4}.png` (q=high): clear improvement (Kessar sand, Geneva carpet/walnut, Skyhook concrete, Luna metal, Lattice crystal); still blocky geometry; Skyhook ceiling a bit hot. Sample autoplay regression running (`regress3.sh`: M1,M5,M7,M11,M15,M16,M22, M4 at q=high, skirmish forge).
- 16:25 — world-realism progress check (user asked): ~40 min in, NO commits and NO journal yet; ~110 uncommitted lines in `src/fps-world.js` + `test/vis.html`; it is cycling per-theme shots (`test/shots/t_<theme>.png`). Coordinator read t_earth (navy carpet scan good; walls/ceiling still procedural; crates = navy-tinted wood, odd) and t_brig (scanned floor reads well). Messaged the agent: commit WIP + create journal/realism-world.md now, then small commits. Queued item 4 (loading screen) added at user request.
- 16:05 — materials DONE: 25 ambientCG 1K sets (24 MB, jpg only), all 16 themes mapped. Coordinator review: ambientCG licence page re-checked (CC0 1.0), sha256 of 2 files match LICENSE.md, previews of lattice + maw read (load ok; Metal027 crates render black without env map). Added unit checks (theme→ids→files) to test/unit.mjs. Forwarded tint + black-metal notes to world-realism (still running).
- 2026-11-17 15:45 — 2 Sonnet agents running (materials, world-realism). Shared brief = Earth-rewrite brief with: branch realism, assets CC0 under assets/ only, headless ONE at a time with `nice -n 10`. If this session dies: check each agent journal status line + `git log realism`; relaunch unfinished stream with the task text in this file's Streams table.
- 2026-11-17 15:40 — branch + interface stub (`e609603`) + this journal.
