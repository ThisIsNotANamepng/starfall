> **HISTORY (reference only).** Superseded by `AGENTS.md` (current state + todos). Kept for the reasoning behind past decisions.

# Saltline / Starfall Concord — work journal

Read this together with `CLAUDE.md` (the codebase guide). This file is the running "where are we, what's next" log for whoever (human, Claude, Codex) picks the work up. Newest entry first; keep it short.

## 2026-11-17 — text-size controls (Codex)
- Completed in `63f4b81`; no work or browser checks remain running. Loading screens have not been started.
- User feedback: this small fix consumed far too much time/usage. Excessive agent coordination and repeated attempts around a known fleet headless timing issue were the cause. Keep future delegation proportional to independent work; agree a bounded verification pass, stop after relevant checks pass, and document known harness limits instead of repeatedly retrying them. Keep journals and context current throughout.
- Three implementation agents owned `src/main.js`, `src/fps.js`, and `src/fleet.js` separately; a fourth owns browser verification and `test/menu.html`. Coordinator owns shared CSS, documentation, review and commit.
- Settings updates the percentage during dragging and applies/saves on release. FPS and fleet pause menus now offer the same 80–160% control. FPS permits native keyboard navigation while paused; storage access remains guarded.
- Coordinator reviewed implementation and Settings/fleet screenshots at 160%. FPS screenshot exposed clipped heading at 960×540; shared CSS now bounds the card to the viewport and enables scrolling. Top and scrolled-bottom screenshots inspected and accepted. FPS wheel handler now permits native overlay scrolling.
- `npm test` passes. Browser assertions for input/change, saved value and reopening pass for Settings/FPS/fleet. Both pause quit paths clean up to zero game children; FPS campaign index 1 autoplay won with rootChildren 0. Fleet initially hit the known headless timing quirk; the already-running warm-start check subsequently passed (scale-fleet-auto4.log: won=true, RESOLVED, rootChildren=0). Explicit fleet quit cleanup passed. User raised excessive time/usage; no further checks were started. No new dependencies.
- Next priority after this item: loading panels and preloaded mission materials. Real-GPU performance, audio and mouse feel remain human checks.

## 2026-11-17 evening — EARTH REWRITE IN PROGRESS (branch `earth`) — START HERE

The current work is tracked in **`journal/README.md`** (plan, file ownership, interfaces, per-agent logs in `journal/*.md`) and designed in **`story/EARTH.md`**. Read those before touching anything. `main` is the last verified state.

## 2026-11-17 afternoon — coordinator: story delivery (branch `story-delivery`)

- User asked to write the story into the game more (scenes with portraits, real finale choice, readability). Opus writer agent wrote `story/interludes.js` (19-speaker CAST, 23 scenes, CHOICE, two ENDINGS) + `variants.take` for mission 24; Sonnet auditor listed 40 continuity/readability issues; Sonnet fixer applied them to campaign.js/codex.js/STORY.md (mechanics unchanged, verified by diffing stage signatures).
- Coordinator: `src/portraits.js`, menu flow (`launch`/`choose`/`interlude` in main.js), variant merge + comms log + length-scaled radio in fps.js, unit checks.
- Gotcha hit: a static import of a not-yet-written story file blanked the menu for the user → story scenes are now imported lazily.
- Next: user playtest of scene pacing/readability; skipped audit item: Torv/Vrax as M23 arena allies (conflicts with scene 22).

## 2026-11-17 ~11:30 — coordinator (Claude Opus 5.5): expansion landed, merged to main

- Four Sonnet 5.5 agents finished (fleet: already complete in WIP, verified; visuals: 4 themes, 6 enemy models, props, 7 viewmodels, fx, sounds; levels: 24 room-graph layouts + 3 new arenas, selfCheck; engine: full stage vocabulary, stealth, oxygen, defend/limpets, escort VIP, 12 weapons + 3 grenades, damage rules). Each was reviewed (screenshots read, checks re-run) and committed separately.
- Full regression run by the coordinator: 24/24 missions and 6/6 skirmish maps won under autoplay with `god`, clean teardown, no console errors. Menu smoke tests clean. Branch `codex/resume-campaign-fleet` merged into `main`.
- Next: human playtest on the target machine — real-GPU fps per quality tier, mouse feel, audio, difficulty without god (defend/limpet tuning untested without god), mission length (target 12–20 min), fleet Admiral difficulty (1/10 in CPU mirror). Smaller follow-ups listed in CLAUDE.md roadmap item 5.
- Open question for the user: rename the "Reaver" cruiser class?

## 2026-11-17 08:30 — coordinator (Claude Opus 5.5)

**Branch:** `codex/resume-campaign-fleet` (not yet merged to `main`). `main` = last verified state (`c35ed5c`).

**What happened overnight**
- 00:23 the Claude session and its three subagents (FPS engine, levels, fleet) hit the 5-hour usage limit mid-task.
- A Codex agent then reconstructed context (transcript extracts in `/tmp/saltline-handoff/`, may be cleared on reboot) and started three GPT coding agents. They wrote: `src/fps-layouts.js` (room-based layouts for 24 missions), switched `src/lore.js` + `src/fps-levels.js` to the 24-mission `story/campaign.js`, started `src/fps-arsenal.js` (weapon/enemy adapter), extended fleet modules. Nothing was committed and nothing was verified by them.
- 08:25 I committed that tree as WIP snapshot `1dca410`. Checked: all `src/*.js` pass `node --check`; menu lists 24 missions in 5 acts; Fleet launches with `err none`; mission 1 autoplay starts and fights. Known broken: `selfCheck()` still asserts 12 missions; new stage mechanics / enemies / weapons / themes not implemented or only partly.

**Running now (Sonnet 5.5 agents, per user request to use smaller agents where effective) — strict file ownership, agents do not commit:**
| Agent | Owns | Task |
|---|---|---|
| engine | `src/fps.js`, `src/fps-arsenal.js`, `test/fps*` | full stage vocabulary (defend, alarm, air, carry, escort, free, boss kind/phases, spawnAt), 6 new enemy behaviours, 12 weapons + 3 grenades, damage rules, 12-slot HUD |
| visuals | `src/fps-world.js`, `fps-models.js`, `fps-fx.js`, `fps-audio.js`, `fps-post.js`, `test/vis*` | themes ice/hull/ringhold/ashfall, models for sniper/bulwark/saboteur/walker/breacher/mite + props (air, guard, limpet, grenades, smoke), 7 new viewmodels, sounds |
| levels | `src/fps-levels.js`, `src/fps-layouts*.js`, `src/lore.js` (ACTS/MISSIONS), `test/levels*` | finish/validate 24 distinct larger layouts, extend `selfCheck`, 6 skirmish maps, autoplay each mission |
| fleet | `src/fleet*.js`, `test/fleet*`, `test/balance.sh` | finish 4 new classes/side, armor, rail/missile/flak/mine/ew/boarding, abilities, AI, balance, screenshots |

**Interfaces between them:** props `{kind,x,y,tag?,name?}` with kinds `air`, `guard`, named `at` targets; optional `stage.spawnAt`; enemy ids `sniper bulwark saboteur walker breacher mite`; engine falls back to existing models/viewmodels when the visuals agent hasn't delivered one; unknown theme → `concord`.

**Next steps for the coordinator (in order)**
1. As each agent reports: review its diff, re-run its checks myself (syntax, `selfCheck`, menu smoke test, a couple of autoplay runs, read screenshots), commit its files on the branch.
2. After engine + visuals + levels all land: full integration pass — autoplay all 24 missions + 6 skirmish maps with `god`, fix cross-agent mismatches (dispatch small Sonnet fix agents per file owner).
3. Update `CLAUDE.md` (FPS internals: new stage fields, enemy ids, weapons, themes, files; fleet section; roadmap/status), then merge the branch to `main`.
4. Ask the user to playtest: real-GPU fps per quality level, feel, balance, mission length (target 12–20 min).

**Open questions for the user:** rename the "Reaver" cruiser class (shares a name with a *Firefly* faction)?

**Testing notes:** static server on port 8124 (project root) must stay up; snap chromium only writes under `~/snap/chromium/common`; the 24-mission levels are large, so autoplay runs need `ts=40`, small windows, and stderr saved to a log (piping through `tail` lost output when the run was killed by `timeout`). A non-snap chromium also exists at `~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.
