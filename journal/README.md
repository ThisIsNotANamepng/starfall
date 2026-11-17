# Journal — "Earth" rewrite (started 2026-11-17)

**If you are a new session picking this up (e.g. after a usage-limit cut-off), read in this order:**
1. `CLAUDE.md` — codebase guide (how to run, test, file layout, rules).
2. `story/EARTH.md` — the design decisions for this rewrite (source of truth: names, settings, colours, robots).
3. This file — who owns what and the status of each workstream.
4. `journal/<workstream>.md` — each agent's own running log: what is done, what is in progress, what is next, decisions made.
5. `git log --oneline earth` — what has actually been committed.

## The user's request (verbatim intent)
- Story stays largely the same **with its twist**, but good guys = **United Earth Navy**, bad guys = **alien invaders**.
- UEN colours: **deep navy blue + royal gold**.
- Human side mostly **humans** (currently all figures look like robots); some characters can be robots; **robots get different stats/abilities** from humans (table in `story/EARTH.md` §5).
- **More detailed, realistic settings**: some in space (ships, stations), some on colonies, some **on Earth**.
- A **free (CC0) 3D human model** is allowed (first asset file in the repo). **Photorealistic people: revisit later** (noted in `story/EARTH.md` §8 and `CLAUDE.md` roadmap).
- Use Sonnet subagents, split the work as much as possible, **commit as you go**, keep this journal current.

## Branch and git rules
- All work on branch **`earth`** (branched from `main` at `39b2f79`). `main` = last verified state before the rewrite. Merge `earth` → `main` only after the integration pass (below).
- Each agent commits **only its own paths** (`git add <paths>`; never `git add -A`, never `checkout/reset/stash/rebase/merge`). If git reports `index.lock`, wait a few seconds and retry. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (coordinator) or `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (Sonnet agents).
- Test server: `python3 -m http.server 8124 --bind 127.0.0.1` from the project root. Reuse it if one is already listening; only kill a server you started, by PID (`ss -ltnp | grep 8124`).

## Workstreams and file ownership (nobody edits another stream's files)
| Stream | Agent | Owns | Task | Status |
|---|---|---|---|---|
| coordinator | Opus (main session) | `src/main.js`, `index.html`, `src/portraits.js`, `src/lore.js`, `src/fps-layouts.js` (ally mapping only), `CLAUDE.md`, `WORKLOG.md`, `journal/README.md`, `story/EARTH.md` | plan, hooks, menu text, review + test each stream, integration | in progress |
| story-campaign | Sonnet | `story/STORY.md`, `story/campaign.js` | rewrite bible + 24 missions per EARTH.md | **DONE** `431f1b7`, reviewed (all 24 places/themes/allies match EARTH.md §4/§5; M3/M11/M15 text read in full vs scene 3) |
| story-scenes | Sonnet | `story/interludes.js` | rewrite CAST roles/factions, 23 scenes, CHOICE, ENDINGS per EARTH.md | **DONE** `8308745`, reviewed by coordinator (tests pass, sample read) |
| story-codex | Sonnet | `story/codex.js`, `story/codex-hardware.js`, `story/arsenal-data.js` (names/descriptions only — no stat changes), `story/arsenal.md` | rename/rewrite codex + hardware + ship/weapon names | **DONE** `43b7c7c`, reviewed (no old terms left; no weapon/ship renames were needed) |
| world | Sonnet | `src/fps-world.js`, `test/vis.html` | new themes `earth`, `skyhook`, `luna`; UEN navy/gold ship interiors; realism/detail pass | see journal/world.md |
| humans | Sonnet | `src/fps-humans.js`, `assets/` (new) | CC0 rigged glTF human, loader, per-faction recolour, animations, fallback | see journal/humans.md |
| models | Sonnet | `src/fps-models.js` | procedural humans with faces (fallback), clearly-alien Vharek, `frame` robot, navy/gold, TEAM_COL gold | `d23787b` humans + frame ACCEPTED; sent back for Vharek (still read as robots) |
| robots | Sonnet | `src/fps.js`, `src/fps-arsenal.js`, `test/unit.mjs`, `test/fps-feature.html` | robot vs human rules, `frame` kind, HUD text Concord→UEN | see journal/robots.md |
| fleet | Sonnet | `src/fleet.js`, `src/fleet-data.js`, `src/fleet-ships.js`, `src/fleet-gfx.js`, `test/fleet*` | navy/gold UEN hulls, UI text, Earth-side flavour | **DONE** `13f74a4`, reviewed (planet=2 screenshot read; SYSTEMS PASS 10 per agent) |

## Interfaces fixed by the coordinator before the agents started
- `src/fps-humans.js` contract (header of that file): `loadHumans()` → `{ actor(kind, team, scale, name) → handle|null }`; handle has `update(dt, state)`; `fps.js start()` awaits it and passes it to `makeModels(humans)`; any failure falls back to procedural figures.
- Engine kind **`frame`** = UEN Atlas robot ally. `src/fps-layouts.js` maps campaign allies whose name contains `HOB` or `Frame` to it. `robots` adds `KINDS.frame`; `models` adds its model; `humans` returns null for it.
- CAST key **`'HOB'`** (faction `ai`) already exists in `story/interludes.js`.
- Portrait uniforms for `concord`/`fleet` are already navy/gold (`src/portraits.js`).

## Integration pass (coordinator, after streams land)
`npm test`; menu paths CAMPAIGN / CODEX / SKIRMISH,DEPLOY / FLEET,ENGAGE; autoplay all 24 missions (+ finale variant) and 6 skirmish maps with `god` (`test/fps.html?levels=…&ts=60&q=low`, ≤4 parallel); fleet `test/fleet.html?auto…` and `fleet-systems.html`; screenshots of each new theme and of humans/aliens/frames; then update `CLAUDE.md`, merge `earth` → `main`.

## Log (coordinator; newest first)
- 11:55 — models `d23787b` (procedural UEN humans with faces, Vharek alien heads, Atlas frame, navy/gold viewmodel sleeves). Coordinator screenshots `test/shots/cm1.png` (humans + frame: good) and `cm2.png` (Vharek: heads alien, but metallic grey skin + cylinder limbs with ball knee joints still read as ROBOTS). Sent back to the models agent: organic matte skin, organic or digitigrade legs, flesh neck. Forwarded its request to robots: fps.js viewmodel glow cyan → gold, plus other team-0 cyan accents; robots asked to say whether drones/walkers burst (codex says drones "just burn").
- 11:40 — Coordinator deep review of story-codex: read the 57-entry list (gating sane) and the UEN / Atlas / Skyhook / Luna entries in full. One mismatch to fix at integration: codex-hardware "Atlas Frames and Fighting Machines" says "drones just burn", but engine `ROBOT.explodes` = frame, drone, walker (all burst). Reconcile after robots stream reports (change text or engine to match).
- 11:35 — story-campaign DONE `431f1b7`. Coordinator review: places/themes per §4 for all 24; HOB in M3,5,9,13,14,16,19,20 (not M8/M23); M18/M21 had 4 allies already on `main` (kept); M3 Ilyan moved from allies to radio-only to fit HOB (scene 3 still has him on the ring — consistent). Read M3, M11, M15 barks/brief/debrief in full: good. Took the agent's optional request: added CAST `'SKYHOOK CONTROL'` (interludes.js) and gave it the M15 anchor-alarm intro line (was Hadd). npm test ok. User asked (11:30) that the coordinator check every agent's work in depth, not just trust reports.
- 11:20 — fleet DONE `13f74a4` (navy/gold hulls + gold team-0 accents, UEN text, `opts.planet` 0 Earth / 1 desert / 2 ice). Coordinator check: ice-planet battle shot looks right. Known harness quirk (NOT a regression, same on `main`): the full 21-ship `test/fleet.html?auto&ts=400&d=1&warm=30` logs `battle over` but never `RESOLVED` under headless virtual time (the 1.2 s end timer never fires); a smaller fleet (`&fleet=frigate,destroyer`) does resolve. Use the small fleet for the integration cleanup check.
- 11:07 — story-codex DONE `43b7c7c` (codex + hardware + arsenal.md for UEN; robot rules text; arsenal-data comments only). Reviewed: grep clean.
- Still running (Sonnet, started 11:05): story-campaign, world, humans, models, robots. Each keeps `journal/<stream>.md`. If this session dies: check `git log`, each stream's journal status line, and `git diff` of its owned files; relaunch unfinished streams with the same brief (rules section above + task row) telling them to finish the uncommitted work.
- 2026-11-17 11:05 — previous coordinator session was cut off (usage limit) with uncommitted partial work in fleet*, fps-world, fps-models (SKINS referenced a missing humanGeo), fps/fps-arsenal/tests (robot rules), codex/codex-hardware; story-campaign and humans had nothing. New coordinator session restarted the 7 unfinished streams as Sonnet 5.5 agents, each told to review and finish the uncommitted work in its own files (shared brief: same rules as above). Sole shared server: 8124.
- story-scenes finished (`8308745`): scenes moved to Geneva/Luna/Tessa; HOB in scenes 2, 16, 20. Reviewed: npm test ok, scene 11 read.
- 2026-11-17 — 8 Sonnet agents started in parallel (story-campaign, story-scenes, story-codex, world, humans, models, robots, fleet), each briefed with this README + EARTH.md and told to keep journal/<stream>.md current and commit its own files. Coordinator committed menu text (UEN titles). Next for coordinator: review each stream as it reports (diff, tests, screenshots), then integration pass.
- 2026-11-17 — branch `earth` created; engine hook for glTF humans (`fps.js` start/animate, `fps-models.js` makeModels(humans)); stub `src/fps-humans.js`; `story/EARTH.md`; HOB cast entry; navy/gold portraits; `frame` ally mapping. Spawning 8 Sonnet agents.
