# Co-op 4c/4d + first playtest fixes (2026-11-17, Claude Opus coordinating Sonnet/Opus subagents)

History only. Current state and todos live in `AGENTS.md`.

## Merged into main (each verified by the coordinator on main after the merge)
- **4c-1 session follow** (`coop-follow`, by the coordinator):
  - `main.js` `hookHost`/`hookJoin`: a friend picks a side once; every later `mission` auto-launches for them.
  - The host's interlude sends `scene` {i,v,n} per line, and `lobby` on the way back to the menu. A friend's `hello` re-sends the current scene. Friends never write their own save.
  - Found the `fn?.(++n)` gotcha (`?.` skips the `++`), now in CLAUDE.md.
  - Verified: `coop-menu.html` MENUCOOP PASS for team 0 and 1, codex scene, host lobby.
- **4c-2 friend ammo** (Sonnet):
  - Host-authoritative ammo. The per-friend `am` message is sent on change and once a second. Friends have real grenades and take ammo pickups once.
  - Verified: COOP PASS (campaign, 3 friends, skirmish, level 2 Vharek) with exact ammo match; MENUCOOP PASS; M1 won.
- **4d Fleet multiplayer** (Opus, `src/fleet-net.js`):
  - A UEN friend gets the builder's Allied CPU ships; Vharek friends get the enemy ships, split round-robin. The host validates orders. Only the host pauses, and the pause applies to everyone. Snapshots ~12 Hz, ≤ 6 KB at 45 ships.
  - Verified: FLEETCOOP PASS for both sides on main, SYSTEMS PASS 10, MENUCOOP PASS; the friend-view screenshot was looked at.
  - Untested: more than one friend, real machines.
- **Playtest items 1–7** (Sonnet):
  - Drops are now 25 % (were 40 %), and firing cancels the sprint.
  - Allies keep up with the player.
  - Head multipliers are 1.5–3 on every weapon; robots get an armor marker instead.
  - Dry guns can be held; Vharek drops also refill UEN guns (the cause of "can't pick up ammo"); a pickup toast shows what was taken.
  - Dark Decks glare is down; frags are issued from M1.
  - Verified: M2 won, 2-friend co-op PASS, M2 before/after screenshots.
- **Item 10 stage timing** (Sonnet):
  - Root causes: on a stage change, unfired `each` barks were dumped into the radio queue (about 3 s per line ahead of the new stage's first line), and `hold` stages waited for the player to be within 7 m.
  - New `test/stage-audit.html`: the first bark lag is 0 s on all 148 stages; 5 long walks to a far `reach` were kept.
  - The coordinator fixed a flaky co-op ammo check: the test now requires "changed", not "decreased", because drops can refill past full.
- **Items 0/0b** (coordinator): the skirmish score limit goes up to 1000; the checkboxes are CSS mission-control toggles.

## Decisions (user)
- A friend never advances their own campaign save, and only the host advances interludes.
- 4e (public hosting) is skipped for now.
- Backgrounds: ambient traffic plus scripted story set-pieces. Interiors: procedural room-type prop kits.
- Start the playtest list in parallel with the multiplayer work.

## In flight at time of writing
- Connection fix (Opus): the user reported that copy-paste codes failed over the internet and are too long.
  - Likely causes: several friends reusing one offer code, the 2-minute answer timeout, and NAT with only STUN.
  - Plan: a `tools/serve.mjs` WebSocket relay on the host's own server (no codes needed), compact SF2 codes, and one code per friend.
- HUD/map/stats/room labels (items 8, 9, 11, 12, 13; Sonnet).

## Later the same day
- **Connection fix merged** (Opus):
  - `tools/serve.mjs` serves `site/` plus a WebSocket relay at `/net`. Only a loopback browser can host; up to 7 friends; 64 KB per message.
  - Relay peers use the same Peer API, so the FPS and Fleet co-op code is unchanged. Friends open the host's address → CO-OP → JOIN GAME, with no codes.
  - SF2 codes are ~110–190 characters (SF1 was ~550). One code per friend; the friend waits 10 minutes.
  - Merge conflicts in `main.js`/`CLAUDE.md` were resolved by the coordinator, keeping the Fleet text from 4d.
  - Verified after the merge: npm test (codec + relay server), RELAY PASS 12, RMENU PASS with a co-op skirmish over the relay, MENUCOOP PASS, FLEETCOOP PASS.
  - Not tried: a real port forward, real NATs, Firefox at runtime.
- **Playtest UI merged** (Sonnet): items 8, 9, 11, 12 and 13 (ammo bars, objective markers, end stats, room names, polish).
  - Verified after the merge: M1 won, stages, co-op 2 friends PASS, M2 T-map screenshot.
  - Follow-ups are listed in AGENTS.md.

## Round 3 started (2026-11-17, after compaction)
- Three agents in git worktrees, one branch each, coordinator merges + verifies:
  - `m2-story` (item 16): Dark Decks power-on brightening + a real captain room with breachers cutting in, the captain's party follows as an escort. Sonnet, PORT 8141.
  - `squad` (item 14): squad orders (follow / hold / take cover / go to a point on the map). Sonnet, PORT 8142.
  - `skirmish100` (item 0c): up to 100 allies + 100 enemies in skirmish (AI/path staggering, cheap distant bodies, spawn spread, co-op snapshot interest filtering). Opus, PORT 8143.
- Merged `squad` (item 14): keys Z/X/B/N/M, T-map cursor, ally order letters, map pins. Agent verified M1 + skirmish deck autoplay won, hold (allies stayed ≤ 2.3 m while the player walked 77 m) and go (reached the point), COOP PASS; coordinator re-ran the hold hook after the merge (allies held) and read both screenshots.
- Merged `m2-story` (item 16): `world.setPower` lighting ease, `stage.power`, `held` props + `stage.held`/`spawnIn`. Deviation: the trapped party is Chief Okoye's (the captain is radio-only in M2 per the story). Conflicts only in the `__fps` debug object and the `fps.html` shot hook (kept both). After merge: npm test, M2 autoplay won with the party freed, rootChildren 0. Screenshots dark/lit/room read.
- Merged `skirmish100` (item 0c): conflicts with `squad` in `think` and the fps.html shot hook (kept both). After merge: npm test, 100v100 sanctum won, squad go hook, M1 won, COOP PASS level 0; 100v100 co-op snapshots avg 7.3 KB / max 8.7 KB but the run failed the ammo-pickup check (known flake in crowds, agent's re-run passed).
- User report: Chrome friends got a white screen then "Error creating WebGL context" after the match. Cause: no WebGL on their machines (Firefox failed too, so likely a blocked driver). Fix: `main.js` checks WebGL 2 before `play()` and shows how to enable it. Told the user about driver update, chrome://flags ignore-gpu-blocklist, Firefox webgl.force-enabled, --enable-unsafe-swiftshader.
- Round 4 started: `enemies-organic` (item 15, Sonnet, PORT 8151), `story-audit` (item 17, Opus, PORT 8152); coordinator does the HUD follow-ups (grenade line wrap, joiner objective markers, red empty-ammo screenshot) on main.
- HUD follow-ups on main: snapshot `ot` carries the host's objective targets, joiner minimap shows them (coop.html screenshot); grenade line shortened to `· G / H` + nowrap. Red empty-ammo state still not captured.
- Merged `enemies-organic` (item 15). Coordinator after merge: npm test, M4 autoplay won, skirmish screenshot; read the agent's before/after studio shots (clearly more alien: coloured bare skin, fewer helmets).
- User asked to publish to GitHub (2026-11-17): all finished branches merged; waiting for story-audit and the user's answers (gh not installed; public/private; Pages or code only).
- Merged `story-audit` (item 17); M3 conflict with item 15's pool (kept the audit's barks + the organic pool). After merge: npm test, M1–M3 autoplay won, COOP PASS level 0. Nothing in flight.

## Round 5 (2026-11-17): items 18 + 19
- User will push to GitHub themselves; asked to continue the todo list and keep this journal updated.
- Split by file ownership: `props` (item 19 interiors: room-type prop kits placed by room role + drawing the never-rendered `LAYOUTS[i].landmarks`; new module, Sonnet, PORT 8161) and `skyshow` (item 18 story set-pieces + item 19 ambient traffic outside windows/sky, reusing the Fleet hull models; Opus, PORT 8162). Item 20 (3× longer campaign + checkpoints) waits for both.
- Hand-off note (usage limit about to run out): `props` and `skyshow` agents were launched in git worktrees under `.claude/worktrees/agent-a8c64b…` (props) and `.claude/worktrees/agent-a82473…` (skyshow); their branches are not merged and may be unfinished. To resume: `git -C <worktree> log --oneline -3` and `git status` there; if a branch has a finished commit, review its screenshots, merge with `--no-ff`, re-run `npm test` + M1 autoplay + `coop.html?team=0&level=0&run=10&end=hostleft&draw=20`; if not, restart the task from the brief in AGENTS.md item 18/19 (keep the file split: props = `src/fps-props.js` + one call in `buildWorld`; skyshow = new sky module + a stage `scene` field + small `fps.js` hook). Kill stray `python3 -m http.server 8161/8162` by PID if left running.
- Resumed (new session, same day): both old worktrees (`agent-a8c64b…` props, `agent-a82473…` skyshow) held no commits and no edits, so the agents never got started. Relaunched both in fresh worktrees: `props` (Sonnet, PORT 8161) and `skyshow` (Opus, PORT 8162), same briefs and file split. Old empty worktrees left in place (safe to `git worktree remove`).
- `skyshow` (restarted fresh, worktree `agent-a953156c…`, branch see commit): new `src/fps-sky.js` (ambient traffic per theme + 9 keyframed set-pieces), stage field `scene` (9 placements, header of `story/campaign.js`), 4 small hooks in `fps.js` (create, tick in `render`, `skyPlay` in `nextStage`, `sky` in `nc`/`__fps`), one `sky` event in `fps-net.js`. Verified: `npm test` (scene keys + keyframe sanity), M1 autoplay won rootChildren 0 (`scene debris` fired), COOP PASS (host `sky` event played by the joiner), screenshots `test/shots/sky-m1|m3|m11|m5|m15|m3lost|m3boom.png` (traffic through Meridian/Tessa/Geneva windows, dropship over Kessar, climber on the Quito tether, Shuttle Seven exploding). Not seen: real-GPU cost, `lift`/`lifeboats`/`fleet-pass`/`debris`/`shuttle-approach` on screen (same code path), where a player actually stands when a scene fires (anchor = nearest window to the stage area, may be behind them).
- Coordinator merged `skyshow` into main (journal conflict only); npm test green, read sky-m3lost/sky-m15 shots. M1 + COOP re-run deferred until `props` merges (one combined check).
- `props` (item 19 interiors, branch `props`, Sonnet): new `src/fps-props.js` (called once from `buildWorld`): room-type kits from the room label (armory, bridge, med, galley, quarters, engineering, lab, cargo, office) on wall faces, thin generic dressing in kitless rooms and corridors, one room-name sign per room, and all 38 `L.landmarks` kinds drawn by tile under them (VOID freestanding shuttle, WALL = relief on exposed faces, floor = low plate). Visual only: no grid change, hash-seeded. Debug: `?props=0` / `?props=log`, gallery `test/props.html?set=…`. Verified: `npm test`, screenshots (armory lockers+extinguisher M1, room sign M3, hull facade M1, furnace facade M7, floor marker M1, shuttle behind glass M3, variant galleries), M1 autoplay. Known gaps: floor landmarks are not solid; M2/M8/M10 (dark themes) not judged visually; no real-GPU timing.
- Coordinator merged `props` (journal conflict only). After both merges on main: npm test, M1 autoplay won rootChildren 0 (`scene debris` fired), COOP PASS level 0 (joiner `sky` event 1), M2 dark screenshot read (props/signs dim correctly). Items 18 + 19 done; next item 20.
- Audit (ponytail-audit, coordinator) + fixes: (1) relay dropped a host waiting alone after 30 s (browsers send no pings; reproduced) -> server pings every idle/3; (2) any website could open the relay socket from the host's browser and take the host slot -> same-origin check + loopback Host name to host; (3) joiner end stats / kill-feed team ids went into HTML unchecked -> `cleanStats` in fps-net; (4) fleet friends could queue orders without end -> cap 16. Tests: relay.mjs (keep-alive, foreign origin, rebinding), unit.mjs (cleanStats). Verified: npm test, COOP PASS end=won (friend end screen stats), RELAY PASS 12 (real browser Origin ok), FLEETCOOP PASS.
- Item 20 step 1, checkpoints (coordinator, inline in fps.js): `cp` recorded at every stage start; campaign death and suit-oxygen exhaustion respawn the player there after 3 s with the stage-start ammo/grenades, full hp and air; world unchanged. Verified: npm test, `die` hook (respawn exactly at cp), M8 stage 2 oxygen run (exhausted -> checkpoint respawn, repeatedly), M1 autoplay won rootChildren 0, COOP PASS. Not checked: how it feels (no death screen besides the toast), co-op with the host dying.
- Item 20 step 2 started: one Opus agent, branch `longer-pilot` (worktree under .claude/worktrees/, PORT 8171), pilots M1/M2/M5 made ~3x longer (story + layouts), user plays them before step 3. If resuming: check that worktree's log; if empty, relaunch from AGENTS.md item 20.
- Split per user request: `longer-pilot` now does M1 only (port 8171); new agents `longer-m2` (M2, port 8172) and `longer-m5` (M5, port 8173), all Opus, each touching only its own mission's entries in shared files. Coordinator merges the three and re-runs npm test + each mission + COOP.
- Item 20 step 2, pilot **M2 Dark Decks** (branch `longer-m2`, Opus agent): 6 → 16 stages, autoplay game time 209 s → 654 s (3.1x), won rootChildren 0; stage audit on level 1 has no FLAG (longest walk 40 s, breakers); COOP PASS level 1 (draw=20). Map 82x74 → 104x96, 10 → 18 rooms: new Deck 6 Lift, Galley, Crew Mess, Med Bay, Cable Run, Coolant Pumps, Aft Cargo Hold, Boarding Lock, Science Spur (the old ring/breakers/control/lab moved +18,+22; the lift no longer opens on the ring). New speaker `SURG. QUIST` (CAST + STORY.md row); freed prisoners Crew. Brandt / Crew. Sato.
  - Beats: lift → galley → mess fight; Surgeon Quist's six wounded on battery: defend the life-support rack 75 s while she moves the beds to the emergency bus, then she follows.
  - Ilyan's cable run (from INTERLUDES[0]) as a stealth reach (`alarm`) to the coolant pumps; Okoye on the pump board: prime both pumps before the breakers.
  - Kept: ring, three breakers, cutting crew at Control (held Okoye/Pell/Oduya), relight (`power: 1`). New: hold Control 90 s while the reactor climbs and the shields come up (`scene: 'debris'`, Marrow runs deeper into the Drift).
  - MERIDIAN finds a homing pulse aft: clear the boarding team in the cargo hold, cut two cuffed cargo crew loose, destroy the two homing beacons (the raid fleet loses the ship's heat), throw back the last team at the boarding lock, break the rearguard on the science spur, then the original timed run to the lab and Vrax's broadcast. Interludes unchanged.
- Item 20 step 2, M5 Dustfall pilot (branch `longer-m5`, Opus, PORT 8173): 6 → 17 stages, autoplay game time 235 s → 723 s (3.1x), won rootChildren 0. Map 84x84 → 122x88: east colony added (Dome Row, Colonial Guard Post, Colony Power Plant, Dome Three Bunkhouse, Deep Shaft Lifts, Old Ore Tunnel, East Shaft Head) plus a Dig Command Post west of the camp; a haul road links the lift hall back to the landing zone. Existing beats, the `dropship` stage, Vrax's walk-away line and the storm-timer exit are unchanged; interludes untouched.
  - New beats: shift boss Nadia Saye's distress call diverts Vale east; the Tithe picket on Dome Row is broken and two constables (Teague, Varela, `held`) freed from the guard post; the colony grid the Tithe stole for its drills is switched back and held while the scrubbers restart.
  - Saye (escort) leads the team through the old ore tunnel up under the dig camp; rigs, then the command post (Ilyan finds the Black Helm order Vrax never saw), then the vault mouth and the three walls.
  - After the Black Helm landing, Mor's second element (second `dropship` scene, east of the domes) goes for the colony: hold Dome Row while 4,000 miners walk to the lifts, release the lift brakes, then run the haul road to the shuttle (`shuttle-approach` scene) before the storm.
  - New CAST: `FOREMAN SAYE`, `CONST. TEAGUE` (faction `assembly` = civilian cloth). Note: the brief's "Dome Marshal Ketter" escort belongs to M6 Harrow (index 5), not touched.

## Round 6 (2026-11-17): item 20 step 2, longer pilot missions (M1 on branch `longer-pilot`; M2 and M5 on `longer-m2` / `longer-m5` by other agents)
- **M1 Red Alert: 283 s / 6 stages -> 721 s / 21 stages** (autoplay `ts=60`, god; 2.55x time, 3.5x stages). Deck 4 grew from 7 to 11 rooms (104x80): Med Bay + Crew Galley south of security, Bay Control overlooking the shuttle bay through glass, Life Support Generators east of quarters. `meridian()` is unchanged, so M10's Deck 4 does not have the new rooms.
- Story beats (start/end state unchanged, interlude 0 still fits: "two of ours hurt, none dead" = Rhee's two trauma-pod patients): arm up, then reset the security desk so MERIDIAN can see the deck; corridor waves; new medic PO Sun-Ah Rhee (`MEDIC RHEE`, CAST added) calls for help, clear the night-watch galley (Ilyan's "it's not important" pays off: he was making pancakes), defend her two trauma pods (60 s).
- Cargo act: clear the hold, smash the pod's two drone printers (where the ceiling drones came from), pull the pod's flight recorder, seal breach one. Bay act: scout from Bay Control, assault the bay (a brute is now guaranteed via `reinforce`), seal breach two. Quarters act: clear quarters, seal breach three, the existing hold with the debris set-piece and held crew.
- Coda: the air scrubbers were deliberately stopped -> restart both stacks, hold the generators while they reach pressure, break the squad sitting on the lift. MERIDIAN's last line now comes from reading the pod recorder: a second team is in Engineering, Deck 4 was the distraction.
- Bug found and fixed on the way: `buildCampaignLayout` wrote `stage.area = spot(...)` into the shared def when a room centre was not walkable, so a second build in the same page (co-op test page, or a host replaying a mission) skipped that `spot()` and placed crates/consoles differently -> "levels differ". Fix: reset `stage.area` per build; `selfCheck()` now builds every mission twice and compares.
- Verified: `npm test`; M1 autoplay won rootChildren 0 (721 s); `stage-audit.html?levels=0` no FLAG (every first bark 0.0 s; longest arrival 23 s); `levels-dump 1` sane; screenshots `test/shots/m1-bayctl.png`, `m1-medbay.png`, `m1-lifesup.png` (kits + room labels show); COOP PASS level 0 with `run=30` (`run=10` now fails "remote barely moved": the quiet new opening has no foe for the scripted joiner to walk to); menu CAMPAIGN,Kessar,Red Alert err none. Not checked: real-human pacing (autoplay is god-mode and fast), whether enemies shooting the trauma pods after the defend stage looks odd (they stay as static targets, harmless).
- Coordinator merged longer-m2, longer-m5, longer-pilot (conflicts: journal; M1/M2 room-name lines in fps-layouts.js and STORY.md act lines, each side kept its own mission). On main: npm test (incl. new double-build check), autoplay won rootChildren 0: M1 623 s, M2 624 s, M5 681 s; COOP PASS level 0 run=30 (UEN), level 1 team=1 run=30 (run=10 failed: Vharek joiner spawns far on the bigger map, never reached a fight; test timing, not a bug). Waiting for the user's playtest before step 3.

## 2026-11-18 — follow-ups after the pilot playtest (user: "they look good")
- Four Sonnet agents in worktrees, browsers through a 2-slot limiter (scratchpad `slot.sh`, flock).
- `admiral` merged: the only difficulty cheat was enemy accuracy (.95 vs player .88); set to .88. Admiral keeps lvl-2 AI (focus 220, ability gating, retreat). Mirrored: before 3/10 and 6/30, after 8/30: the old 1/10 was noise; compare with N=30. `balance.sh` takes `WRAP=`.
- `solidmarks` merged: tile `LM`=7 (fps.js treats unknown tiles as walls up to WALL_H). `solidLandmarks()` in `fps-layouts.js` (last step of the campaign build, BFS guard, keeps rings around consoles/doors). The agent stopped before verifying. Coordinator found and fixed two bugs: (1) the light bake skipped non-open cells, so pieces were black; (2) `solidPiece` glow panels sat at half distance, inside the box. Verified with screenshots (M19 crystal, M5 reactor + drill, M14 memorial, M1 breach), M5 won rootChildren 0, COOP PASS level 4.
- `stay` merged: `stage.stay` (hold order + guard role, leaves `squad()`, `npm test` validates the names). Defend props get `done` when their stage ends (not targeted, not damaged). M1 logged 97 guard hits, all before "guard retired". Post-merge M2 won: Pell, Oduya, Brandt and Sato stayed; Ilyan, Okoye and Thessaly followed. Quist's stay has never fired, because she dies in god-less autoplay defend.

## HANDOVER 2026-11-18 (coordinator out of usage; another agent continues)
Six subagents were launched from the Claude session and run in git worktrees under `.claude/worktrees/`. If they are still running, let them finish. If the session died, they died with it: check each worktree's `git status` / `git log main..<branch>` and either finish the work (verify, commit) or relaunch from the brief.

| Branch | Worktree (`.claude/worktrees/…`) | Model | Port | Task | State at handover |
|---|---|---|---|---|---|
| `skyfix` | `agent-ade6438b77114246e` | Sonnet | 8132 | Item 18 follow-up. (1) Screenshot all 9 set-pieces in their missions, fix what looks wrong (`test/shots/sky-<k>.png`). (2) Scenes play where the player can see them: `sky.pick` picks a window/sky in the view cone; if none, poll every .3 s and play after at most `SKY_WAIT`=25 s at the story anchor. The camera is never turned. Co-op joiners get the host's anchor. | Edits in `src/fps-sky.js`, `src/fps.js` (skyPlay/skyGo/skyPoll), `test/fps.html` (`freeze` hook), uncommitted. All 9 shots taken; re-shooting. Still to do: autoplay M1 + M10, COOP level 0. |
| `longer-m3` | `agent-a8fcddee87b4d6a9a` | Opus | 8141 | Item 20 step 3: M3 Tessa Burns (index 2) ~3x longer | Just started |
| `longer-m4` | `agent-ae555ad3c4c781add` | Opus | 8142 | M4 Lifeline (index 3) ~3x longer | Just started |
| `longer-m6` | `agent-a9b9f0d012dd98c51` | Opus | 8143 | M6 Harrow Gate (index 5) ~3x longer | Just started |
| `longer-m7` | `agent-ad3bf98a2d31a17a6` | Opus | 8144 | M7 The Foundry (index 6) ~3x longer | Just started |
| `shield` | `agent-a340baaa2c17a429e` | Sonnet | 8145 | Item 21 deployable turret shield (spec in AGENTS.md item 21 + the prompt summary below) | Just started |

- **Mission brief** (shared by the 4 `longer-*` agents): `journal/item20-step3-brief.md`.
  - Approach of the approved pilots (M1/M2/M5): ~3x stages and game time, new named rooms, 1–2 new characters with CAST entries, STORY.md continuity, `stay` so at most ~3 allies follow at the end.
  - Agents touch only their own mission entries. They must not edit `fps.js`, `AGENTS.md`, `CLAUDE.md` or the journal.
  - Verify: `npm test`, autoplay won + rootChildren 0 with before/after game time, stage audit with no FLAG, 2 room shots + T map, `COOP PASS` with run=30.
- **Shield prompt summary:**
  - Pickup at defend/hold points in a few campaign missions (a small data table, not mission entries) and at seeded random spots in Skirmish.
  - A key places it facing the look direction. Standing right behind it auto-crouches the player.
  - 300–400 HP, no regen, breaks with an effect. A 2px HP bar shows while behind it.
  - Blocks enemy shots and LOS from the front; the owner's shots pass. Bots shoot it or flank it.
  - Procedural model with a layer-1 energy pane.
  - Host-authoritative co-op: snapshot pos/yaw/hp, friends can place one.
  - Tests: unit/combat assertions, front/behind screenshots, skirmish + one campaign autoplay, co-op PASS.
  - Updates CLAUDE.md.
- **Browser limiter:** every agent runs chrome through `slot.sh`. The Claude scratchpad copy is `/tmp/claude-1000/-home-jack-code-vibe-gaming-saltline/2600bd8b-e73a-4c08-be10-e7c39938f058/scratchpad/slot.sh`, kept in the repo as `test/slot.sh`. It allows at most 2 headless browsers machine-wide (flock, nice 10). Usage: `test/slot.sh env PORT=<p> test/chrome.sh …`.
- **Coordinator merge recipe:** (main is 32dacdd + this handover commit)
  1. Merge one branch at a time with `git merge --no-ff <branch>`.
  2. Conflicts in `src/fps-layouts.js` (names), `story/STORY.md` and the `story/interludes.js` CAST are expected: keep both sides.
  3. After each merge run `npm test`. Run an autoplay of that mission from main (server `python3 -m http.server 8124 --bind 127.0.0.1`, `test/slot.sh test/chrome.sh m "fps.html?levels=<i>&ts=60&q=low" 900000 320,180 1100 | grep RESULT`), plus `COOP PASS` for any fps.js change (`coop.html?team=0&level=0&run=30&draw=20&end=hostleft`, budget 90000).
  4. Look at screenshots yourself.
  5. Lessons: subagents sometimes stop before verifying or committing (solidmarks did). Check their claims: the coordinator found two rendering bugs only by reading screenshots.
- **After this batch:** the remaining 17 missions in batches of ~4: act 2 M8–M10 (indices 7–9), act 3 M11–M15 (10–14), act 4 M16–M20 (15–19), act 5 M21–M24 (20–23). The finale's `variants.take` must mirror the base stages (`npm test` checks). Then do a full campaign regression.
- **Waiting on the user:** 4e (GitHub repo + Pages) needs approval. Never push.
- **Status snapshot at session end (2026-11-18):** no in-flight branch has a commit yet; all work is uncommitted in the worktrees.
  - `skyfix`: CLAUDE.md, fps-sky.js, fps.js, test/fps.html.
  - `longer-m3`, `longer-m4`, `longer-m6`, `longer-m7`: fps-layouts.js, STORY.md, campaign.js, interludes.js. M4 and M6 were running their verification autoplays.
  - `shield`: new `src/fps-shield.js`, plus fps.js, fps-models.js, fps-net.js, unit.mjs, fps-feature.html, fps.html, CLAUDE.md.
  - **Next session:**
    1. For each worktree: `cd .claude/worktrees/agent-<id>`, run `git diff --stat` and `npm test`.
    2. Finish that agent's verification list (brief / table above). Read screenshots yourself.
    3. Commit on its branch, then merge into main one at a time.
    4. If a worktree's diff is broken or tiny, relaunch an agent with the same brief on that branch. Tell it to continue from the uncommitted changes.

## Session 2 (2026-11-18): recovery + merges
- All 6 worktrees from the handover were recovered by the coordinator itself (no relaunch). skyfix: fixed `debris` life 85 -> 95 (unit test: key after life). shield: the combat test victim stood upright, so 2 of 12 shots went over the 1.45 m shield; the owner auto-crouches in play, so the test now crouches the victim (all PASS).
- Merged in order skyfix, shield, longer-m3, -m4, -m6, -m7 (conflicts = neighbouring mission entries in fps-layouts.js / STORY.md / CAST: kept both; merged M3/M4/M6/M7 compared equal to their branches as JSON). `SHIELD_STAGES` re-pointed: M3 [6, 11], M6 [8, 17].
- M6 from main hit the 900 s autoplay cap (the bot was still progressing); cap now 1800 s (`opts.maxTime`). M6 then won at 927 s.
- Lengths (autoplay game s): M3 871, M4 760, M6 801-927, M7 760. Audit FLAGs = long walks only (first bark lag 0 everywhere). Known cosmetic: M3 T-map labels "CLAMP WEST"/"WEST CONCOURSE" and "EAST CONCOURSE"/"CLAMP EAST" overlap.
- Batch 2 launched: M8-M11 (indices 7-10), Opus subagents in worktrees, ports 8151-8154, branches `longer-m8`..`longer-m11`. Brief updated (repo `test/slot.sh`, shield table, commit early, `mkdir -p test/shots`).
- Batch 2 merged (M8 630 s / 20 stages, M9 710 / 19, M10 851 / 18, M11 821 / 19; coordinator audit runs, screenshots read, merged JSON == branch). Conflict resolver: keep HEAD's earlier missions + the branch's own entry (`fix.py` in the coordinator scratchpad: picks line ranges per conflict block). SHIELD_STAGES now 0,1,2,4,5,7,8,9,10,11.
- Coordinator fixes on main: T-map label nudge + clamp (an inline `//` comment once blanked the labels: the one-liner gotcha again, caught by the screenshot), HUD gear line wraps.
- Batch 3 launched: M12-M15 (indices 11-14), ports 8181-8184, branches `longer-m12`..`longer-m15`.
- Batch 3: the 5-hour usage limit stopped all 4 agents mid-verification; resumed with SendMessage after the reset (work was committed as WIP). Merged M12 791 s / 19 stages (2.5x, accepted like the M1 pilot; Annock escorts on 11 stages: a human-difficulty risk), M13 781 / 21, M14 941 / 19, M15 740 / 22.
- Escorts: `st.vip` resets every stage, so an escort only fails the mission during its own escort stage (checked in fps.js).
- coop.html false FAILs found on M14 from main (and fixed in the harness, not the game): actor count compared the host *after* the last snapshot (a wave spawned in between), and the friend could die during the ammo-pickup check (respawn resets reserve).
- Batch 4 launched: M16-M19 (indices 15-18), ports 8185-8188.
- Batch 4 merged: M16 861 s / 20 stages, M17 1151 / 19 (3.8x, accepted under the cap), M18 1231 / 21, M19 1011 / 17. M19's agent saw one autoplay stall (bot parked at a door, one foe left) and removed that corridor; cause in the engine not found, my audit run won. HUD weapon slots fixed (12 weapons wrapped). After merge: M19 autoplay won from main, COOP PASS level 17.
- Batch 5 launched: M20-M24 (indices 19-23).

## HANDOVER 2 (2026-11-18, coordinator session 2 near its usage limit)
Main = `7c5b3df` (clean, `npm test` green). Item 20 step 3 is done and merged for **M1-M20** (indices 0-19). Only **M21-M24** (indices 20-23) remain, all on branches in worktrees, run by Opus subagents of this session. If this session is gone, the agents died with it. Everything they did is **committed** on their branches; nothing important is uncommitted.

| Mission | Branch | Worktree (`.claude/worktrees/…`) | State at handover | What is left |
|---|---|---|---|---|
| M21 The Spindle (20) | `longer-m21` | — | **MERGED** (coordinator audit: won 1061 s, 21 stages, no FLAG). The M21 boss was renamed Gun-Master Hesk → **Gun-Master Torrath** (M12 already has Talon-Leader Hesk). | — |
| M22 The Tiers (21) | `longer-m22` @ `1c6bd62` (WIP) | `agent-a7f979c238d3f7d3f` | Agent still iterating: 18 stages; the Lamp Gallery fight was tuned (Brandvold's team freed via `use`/`free`, not a held party). Not reported yet. | Finish the brief's verification (autoplay won, audit, COOP, 2 room shots + T map), commit, then merge. |
| M23 Archon (22) | `longer-m23` @ `9836848` | `agent-a82f800716592a480` | 18-stage draft (processional, reliquary, vigil, field roots, barge lift); last commit fixed an audit FLAG with a direct field roots→barge lift link. Not reported yet. | Same: finish verification and merge. Must not change what the finale `CHOICE` relies on. |
| M24 Set It Down (23, finale) | `longer-m24` @ `b7aec62` (WIP) | `agent-a3ae2208434a6d74c` | 16-stage draft for **both endings** (`variants.take` must mirror the base: same stage count, `each` counts and pads, `npm test` checks it). The opening became waves (allies died in 20 s). Not reported yet. | Finish verification of BOTH endings: `fps.html?levels=23&ts=60&q=low` and `…&variant=take`, both won with rootChildren 0, plus audit/COOP/shots. `INTERLUDES[23]` stays null. |

**How to resume.** If the agents still run, wait for their reports. Otherwise, for each branch:
1. `cd` into its worktree, run `npm test` and `git log main..<branch>`.
2. Either finish the verification yourself, or start one Agent with `journal/item20-step3-brief.md` plus "continue on branch <b> from its commits".
3. Run your own check: start a server in the worktree on a free port, then `test/slot.sh env PORT=<p> /home/jack/code/vibe_gaming/saltline/test/chrome.sh cau<i> "stage-audit.html?levels=<i>&ts=60" 1500000 320,180 1500`. Read the GAP count (it must equal the stage count, which proves the right mission ran), the FLAG lines and RESULT. Long-walk FLAGs were accepted all along.
4. Read 1-2 of the agent's screenshots.
5. Merge into main with `git merge --no-ff <branch>`.

**Merging (every branch conflicts).**
- Conflicts land in `src/fps-layouts.js` (LAYOUTS entries + NAMES rows), `src/fps-shield.js` (the one-line `SHIELD_STAGES`), `story/STORY.md` (act lines + who-is-alive rows) and `story/interludes.js` (CAST tail).
- Rule: keep HEAD's side for the missions already merged and the branch's side for its own mission. Old versions of the other missions appear on both sides; drop them.
- A line-range picker made this quick: `fix.py file 'a-b,c-d;…'`, one group per conflict block (in the session-2 scratchpad, which may be gone; it is 15 lines of Python, easy to rewrite).
- Hand-merge `SHIELD_STAGES` so every entry stays.
- After merging: `npm test`. Then check the merged mission is identical to the branch: a node script that JSON-compares `LAYOUTS[i]` + `CAMPAIGN[i]` from main against the worktree (`cmp.mjs` in the same scratchpad).

**After M21-M24 are merged:**
1. Full campaign regression of all 24 missions from main (`fps.html?levels=<i>&ts=60&q=low`, one or two at a time via `test/slot.sh`, budget 900000; each 3x mission takes 10-20 min of wall time). Also `…levels=23&variant=take`.
2. A few COOP runs.
3. Update AGENTS.md item 20 to DONE.
4. Clean up merged worktrees/branches (ask the user first: they are on disk).

**Known open points for the human:**
- Real-GPU fps and audio are untested.
- Difficulty is unknown: in god-mode autoplay most allies die. The M12 Delegate escort has to survive 11 stages.
- Missions now take 700-1350 s of autoplay game time each.
- M9 and M17 interior rooms on the `hull` theme have no ceiling.
- "gallery" room names get the bridge prop kit.

### Running log (updated after every change)
- `7c5b3df` chrome.sh: one profile per run name. `2b8e11c` M20 merged (audit won 941 s, 18 stages, 0 FLAG). `a10868e` M21 merged (won 1061 s, 21 stages, 0 FLAG); `4bbf404` its boss renamed Torrath.
- Now: M22, M23, M24 agents still running (see the table above); coordinator waits for their reports, audits each and merges.
- M24 agent reported: `longer-m24` @ `fed5d4c`, 16 stages, both endings won (~1120 s base / ~1110 s take), COOP PASS; allies die early in autoplay so its two `stay` stages never fired. Coordinator now running its own base audit + take autoplay (names `cau23`, `cvar23`, port 8179).
- M23 agent reported: `longer-m23` @ `ceca9dd`, 18 stages, ~1140-1190 s, no FLAG on its 2nd audit, COOP PASS. Note for difficulty: 130 ents (kill stages use the act-4 garrison of 16). Coordinator audit queued (`cau22`, port 8180).
- M23 merged (coordinator audit: won 1131 s, 18 stages, 0 FLAG; merged JSON == branch).
- M22 agent reported: `longer-m22` @ `2c29158`, 18 stages, 385 -> 1361 s, won, 3 long-climb FLAGs, COOP PASS; Brandvold's team became `free` prisoners (held parties died before the player arrived). Coordinator audit running (`cau21`, port 8189).

## Session 3 (2026-11-18, coordinator Opus): M22 + M24 merged, full regression
- Found the `longer-m22` merge half-done (conflicts open). Coordinator audit `cau21` had finished: won, 18 stages, first bark lag 0, 5 long-walk FLAGs. Resolved (HEAD for other missions, branch for M22), `npm test` green, merged LAYOUTS/CAMPAIGN[21] == branch, others == pre-merge main. `705b9ed`.
- `longer-m24` merged (`fedcc3b`): coordinator runs on the branch had finished (base audit `cau23` won, 16 stages, 1 long-walk FLAG; `cvar23` take won, rootChildren 0). CAMPAIGN[23] (incl. `variants.take`) == branch. `SHIELD_STAGES` now has 21: [11, 15], 23: [6, 14].
- **Item 20 step 3 is fully merged (M1-M24).** Full campaign regression from main started: two lanes through `test/slot.sh`, `stage-audit.html?levels=<i>&ts=60` per mission + `fps.html?levels=23&variant=take`, server on 8124, run names `rg<i>`/`rgtake` (logs `~/snap/chromium/common/rg*.log`). Script + results file in the session-3 scratchpad (`regress.sh`, `regress.txt`); results get copied here when done.
- **Full regression green (session 3):** all 24 missions (`stage-audit.html`, stage counts as expected) + `variant=take` won, rootChildren 0, 0 page errors. Game time (s) M1..M24: 781 650 901 700 710 901 771 590 720 791 771 801 750 1201 740 1051 1171 1231 1221 951 1021 1261 1161 1141, take 1131. FLAG counts (long walks): M6 2, M8 1, M11 1, M12 1, M15 1, M16 2, M17 2, M19 3, M21 1, M22 3, M23 1, M24 2. Real time 2.5-13 min each, two lanes.
- Bug-fix round launched (Sonnet subagents in worktrees, ports 8201-8203): ceilings on `hull` interiors (M9/M17) + Luna fixture glare; HUD empty-ammo red state + big-crowd name tags; dark Vharek hulls in the FPS sky. Coordinator: branch `gallery-kit` (galleries no longer get the bridge kit), screenshot pending.
- **Bug-fix round merged (session 3):** `gallery-kit` (galleries no longer get the bridge kit), ceilings (`hull` theme lost `noCeil`: L.out rooms stay open, interiors of M9/M17 get ceilings; new theme field `fillDrop` lowers the fill point lights on luna/hull so the ceiling around fixtures no longer blows out; M9 + M17 won), hud-tags (empty/low ammo states were already correct, seen on screen; big battles show only the 6 nearest in-front ally name tags, fading 14-26 m; coordinator fixed a slot-ranking bug where allies behind the camera took the slots; 100v100 skirmish won, COOP PASS), sky-hulls (Vharek sky hull copies metalness .1 + albedo x3.2; M12 won). All screenshots read by the coordinator. Not seen: co-op joiner tags in big battles (joiners keep every tag), real GPU.
- **User requests 2026-11-18 (session 3), all merged on main with tests:** skirmish UEN robots count + Vharek enemy-type toggles (`opts.robots`/`opts.foes`); skirmish orders reach dead allies; split orders (T-map drag line, Shift+click / Shift+N points); Y selection (orders go to the selected; B = cover around the aimed spot); dropped shield on death; shield pick-up/move keeps hp; skirmish respawn refills grenades; arena preview in the Skirmish menu (`assets/previews/`, game renders); T map closes on Esc / end card. M1 won + COOP PASS after the batch. Not seen by a human: all of it (mouse feel of drag/shift-click, Y range 10 m / ~12 deg).
- **Ponytail audit fixes (session 3):** relay PIN (friends need the host's 4-digit PIN, 5 wrong = locked out until hosting restarts), `/net/info` hides LAN addresses from non-hosts and uses the host socket's rule for `host`, blur drops Shift-marked points, `src/fps-squad.js` (`splitAssign`, `grenadeTopUp`) with unit asserts. RELAY PASS 12, RMENU PASS. Cleanup: 41 merged worktrees + 46 merged branches removed (1.3 GB -> 26 MB); kept `longer-m3` worktree (uncommitted scratch `test/fps-mt.html`). Repo now has 2 branches: main, longer-m3.
