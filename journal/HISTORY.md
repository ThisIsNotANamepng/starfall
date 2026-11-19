# Project history (reference only)

Current state, todos and rules live in `AGENTS.md`; the codebase reference is `CLAUDE.md`. This file keeps only what those don't: what was built when, the user's decisions and why, and process lessons. The detailed per-stream logs (verification runs, handovers, the story audit, agent briefs) were removed on 2026-11-18; read them with `git show 7d08e60:journal/<file>` (files: `README.md`, `WORKLOG-2026-11.md`, `coop-playtest-2026-11-17.md`, `features-2026-11-17.md`, `coop8.md`, `story-audit-2026-11-17.md`, `item20-step3-brief.md`, `realism*.md`, `world.md`, `humans.md`, `models.md`, `robots.md`, `fleet.md`, `story-*.md`).

## Timeline
- **Before 2026-11-17**: "Starfall Concord" (Concord vs Dominion): FPS campaign + skirmish and Fleet Command; `classic/` is an unrelated older 2D raycaster.
- **2026-11-17, Earth rewrite** (8 parallel Sonnet streams): Concord became the United Earth Navy (navy + gold), the Dominion organic aliens (Vharek); Earth places (Geneva `earth`, Quito `skyhook`, Luna `luna`); first asset (Quaternius "SWAT" CC0 glTF human); UEN Atlas `frame` robots with robot damage rules; story, codex and scenes rewritten per `story/EARTH.md`.
- **2026-11-17, realism pass**: 25 ambientCG CC0 photo-scan sets layered over the procedural wall/floor painters (`src/fps-materials.js`).
- **2026-11-17**: UI size setting, loading screen, campaign star map + 3D planet view with Fleet hulls in orbit, static-site build.
- **2026-11-17, multiplayer**: 4a transport/lobby (WebRTC copy-paste codes), 4b FPS co-op, 4b+ up to 8 players, 4c-1 friends follow the host's session, 4c-2 host-authoritative friend ammo, 4d Fleet co-op, then the `npm run serve` relay so friends join without codes.
- **2026-11-17, playtest list** (items 0-19): 100 v 100 skirmish, ammo HUD, objective markers, room names, end stats, drops/sprint/headshot/ammo fixes, squad orders, M2 power-on story, organic enemies, story-vs-level audit (29 fixes), sky set-pieces + ambient traffic, room prop kits, solid landmarks.
- **2026-11-18**: checkpoints; all 24 missions made ~3x longer (pilots M1/M2/M5 approved by the user after playing, then 21 more in batches; full regression green: 590-1261 s autoplay game time per mission); turret shield; Admiral fleet AI accuracy .95 -> .88; skirmish UEN robots/enemy types, Y selection, split orders, shield pick-up/move, arena previews; FIRING RANGE test mode; two ponytail audits (relay PIN, LAN-address leak, shield drop on friend leave, IPv6 lock-out...).

## User decisions (and why)
- **Multiplayer** is opt-in (Settings). First plan: WebRTC peer-to-peer with copy-paste codes, no server, free static host. Codes proved clumsy, so the host's own PC now runs `npm run serve` (relay + PIN). A friend drops into the host's running mission as a UEN squadmate or a Vharek enemy, never advances their own campaign save, and only the host advances story scenes. Public static hosting (4e) is skipped for now; the user pushes to GitHub themselves.
- **Backgrounds**: calm ambient traffic + scripted story set-pieces, not a constant battle. **Interiors**: procedural room-type prop kits, no new prop packs.
- **Realism**: CC0 photo scans only, each theme keeps its procedural identity (navy/gold, stencils, glow); the game must run with `assets/` missing.
- **Look**: the user likes the space backgrounds and wall look; mission-control UI style; Dark Decks (M2) and Ghost Ship (M8) stay dark by design.
- **Difficulty**: Fleet Admiral is fine (user played it 2026-11-18). Human FPS difficulty and mission length are still unplayed by the user beyond M1/M2/M5.
- **Later**: photorealistic people (scanned/sculpted humans, mocap).

## Process lessons
- An early Codex session spent far too much on a small slider fix (4 agents, repeated headless retries around a known harness limit): keep delegation proportional, bound verification, document harness limits instead of retrying.
- Three parallel headless browsers pinned the user's CPU at 99 % and RAM ran low: `nice -n 10`, one or two at a time (`test/slot.sh`), small windows.
- Sessions get cut off by usage limits: keep `AGENTS.md` current, commit early from worktrees, never leave a merge half done.
- Check subagent reports yourself: e.g. the humans agent reported faces that the screenshots didn't show, and a HUD agent's name-tag ranking let allies behind the camera take the slots.
- Dense one-liners: a `//` comment inside one swallows the rest of the line (this blanked the game once); `arr?.[i++]` skips the `++` (this hung the game once).

## 2026-11-18/19: realism pass merged, characters (phase 3), audit
- Resumed a session cut off by the usage limit: the four realism streams (A lighting, B surfaces, C viewmodels/FX, D audio) were finished, verified and merged; user played: medium smooth, high a bit laggy (accepted), audio/looks approved.
- User fixes: no gun sway on turning; rifle/carbine optic was opaque (now an open reflex sight); arc ADS put its drum in the eye (sight raised).
- Phase 3 characters, 3 rounds each: UEN humans (Quaternius CC0 base + anim library, generated loose uniform, boots, carbine with arm IK + finger curl, VIP suit, skin pores); Vharek (SDF-sculpted flesh + baked plate armour, predator heads, rivet driver, dark-iron/red palette). Limit told to the user: CC0 base mesh is stylised, true photoreal needs a licensed human asset.
- Four bug scans (realism + characters) and a whole-repo audit (20 findings); all verified and fixed, e.g. friend movement trusted by the host (walls/speed/height), campaign corpses never removed (hid live foes from co-op friends), IPv6 PIN lock-out keyed per device, corrupt save locked the campaign, per-mesh skin uniforms never uploaded, fleet allies drifting to the map centre. New tests: test/fleet.mjs, co-op `in` validation + safeObj in unit.mjs, lockKey in relay.mjs, site build in npm test; mutation-checked.
- Lessons: orphaned http.servers from old agents hold ports and a new server on a taken port exits silently, so runs tested OLD code (check `kill -0` + `ss`); in-game screenshots go black under load while the game renders fine (prove with in-page readPixels); headless stalls need bigger budgets, not retries.
