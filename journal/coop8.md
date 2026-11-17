# Stream: coop8 — multiplayer step 4b+ (up to 8 players)

Status: **MERGED into main 2026-11-17** (coordinator verified; review found + fixed a skirmish bot-slot leak; coop.html joiners fixed to path around walls; `draw=N` test render skip added). Older status kept below for history: `coop8` has `fa598ac` (peer set + callsigns, one actor per friend with one shared snapshot, host lobby friend list + invite capped at 7 friends, skirmish friends take CPU slots, campaign foe damage ×(1+0.15 per extra UEN friend), friends take health pickups; agent-reported: npm test, coop.html friends=3 campaign + skirmish COOP PASS, 2-player skirmish PASS, net-lobby/net-lobby8 PASS). After that: 3 files with small uncommitted edits and headless runs still active (likely the 7-friend size measurement / single-player regression). **Not yet verified or merged by the coordinator** — do the checks below, then merge.
- Branch `coop8`, cut from `main` at `507c699`. Worktree: `.claude/worktrees/agent-a23226a3d2b46c196` (git worktree, locked while the agent runs; `node_modules` there is an untracked symlink to the main checkout's).
- Ports it uses: http.server 8138, `test/slow.py` 8139.

## How to resume (new session)
1. `git worktree list` and `git log --oneline main..coop8` — what got committed. `git -C .claude/worktrees/agent-a23226a3d2b46c196 status --short` — uncommitted work (anything besides `node_modules` is the agent's unfinished edits).
2. Leftover processes: `ss -ltnp | grep -E ':813[89]'` and `pgrep -af -- --headless`; kill only those PIDs (they have timeouts anyway).
3. If the branch has the work and the agent's checks: verify yourself (below), merge into `main` with `--no-ff`, resolve doc conflicts by keeping both sides, then `git worktree remove -f -f <path>` and delete the branch.
4. If unfinished: relaunch a Sonnet subagent in that worktree (or a fresh one from `coop8`) with the brief below plus "continue from the existing commits / uncommitted edits".

## Coordinator verification before merging
- `npm test`.
- Read its N=3 co-op screenshot; re-run one `test/coop.html` (friends=3 mixed teams) and the 2-player `coop.html?team=1&sk=1&map=deck&run=10&end=won` (expect `COOP PASS`), plus `fps.html?levels=0&ts=60&q=low` (`{"won":true} rootChildren 0`). Co-op runs take 3–5 real minutes each under swiftshader; run them one at a time, `nice -n 10`.
- Lobby: `menu.html?ls=sfcMultiplayer:1&path=CO-OP,HOST` `err none`; check the host friend-list screenshot.
- Review the diff of `src/net.js`, `src/fps-net.js`, `src/fps.js`, `src/main.js` (peer set, per-peer remote actors, one snapshot built once and sent to each, balance scaling).

## The brief given to the agent (summary)
Up to 8 players (host + 7) in FPS co-op (campaign mission or skirmish), still copy-paste WebRTC codes, no server:
- `net.js`: peer set (`net.peers`, `net.peer` kept working as first/only peer), one offer per friend, closing one peer removes only that one, short id/name per peer.
- Lobby (`coop()` in main.js): host lists friends (callsign, side, ping), "Invite another friend" makes the next code pair, capped at 8 players; joiner types a callsign (default "Friend N") used as the name tag.
- `fps-net.js`/`fps.js`: N remote actors (each picks UEN or Vharek), same snapshot broadcast to all, each client renders the other friends; one friend leaving doesn't affect others; HUD "CO-OP · N PLAYERS · PING a–b MS"; keep snapshots compact and measure bytes for 1/3/7 friends.
- Balance: scale foes modestly by extra UEN players (e.g. +25 % spawns or ×(1+0.15·extra) damage), documented.
- Skirmish: friends take bot slots.
- If cheap: friends get normal ammo rules + ammo/health pickups (else leave for 4c).
- Tests: `coop.html?friends=N` (N joiners via `net.pair()`), N=3 mixed teams campaign L0 + skirmish deck → `COOP PASS`; N=7 measurement run; regressions above; update CLAUDE.md rows + AGENTS.md (keep it compact; details go to `journal/features-2026-11-17.md`).
- Players: any number from 2 to 8 (host + 1–7 friends), invited one at a time; 8 is only the cap (user confirmed this is the intent).
