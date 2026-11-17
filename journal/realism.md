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
| materials | Sonnet | `assets/materials/**`, `assets/LICENSE.md` (append), `src/fps-materials.js`, `test/materials.html` (new) | started |
| world-realism | Sonnet | `src/fps-world.js`, `test/vis.html`, `src/fps-post.js` | started |

## Log (coordinator; newest first)
- 2026-11-17 15:45 — 2 Sonnet agents running (materials, world-realism). Shared brief = Earth-rewrite brief with: branch realism, assets CC0 under assets/ only, headless ONE at a time with `nice -n 10`. If this session dies: check each agent journal status line + `git log realism`; relaunch unfinished stream with the task text in this file's Streams table.
- 2026-11-17 15:40 — branch + interface stub (`e609603`) + this journal.
