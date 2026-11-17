# Saltline continuation journal

Updated 2026-11-17. Working branch: `codex/resume-campaign-fleet`.

## Recovered stopping point

Claude session `77534afc-df3a-49f6-b520-fb78866041a9` exhausted its limit at 00:23 Chicago time. Its transcripts are in `/home/jack/.claude-work/projects/-home-jack-code-vibe-gaming-saltline/`, not the ordinary `.claude` directory. Readable context and tool-action extracts are in `/tmp/saltline-handoff/{coordinator,engine,levels,fleet}.md` and corresponding `*-actions.md` files.

Already committed: story/arsenal design (`975d1f0`), fleet graphics/orbit camera (`c3d0452`), FPS graphics (`25b9050`), story codex integration (`ab5e596`), guide (`c35ed5c`).

Uncommitted at takeover: four fleet modules, `test/fleet.html`, `test/balance.sh`, and `src/fps-arsenal.js`. Preserve and complete this work. The fleet agent's last six Officer battles returned four wins/two losses. The engine agent had just created the arsenal adapter; the level agent had only read the code. The playable campaign still had 12 missions.

## Active ownership

Three GPT-6.1 Sol coding agents resume the recovered assignments:

- `engine`: FPS engine, arsenal adapter, world/models/effects/audio/post, `test/fps*`, feature checks. Implement the full story stage vocabulary, six new enemy types, twelve player weapons and three grenades, four themes.
- `levels`: `fps-levels.js`, new layout/mission files, `lore.js` campaign exports, `test/levels*`. Implement 24 distinct larger layouts and three additional skirmish maps; preserve story scripts and validate every placement/objective.
- `fleet`: `fleet*.js`, fleet harness and balance scripts. Review existing additions, finish weapon/ability behavior, balance and browser verification.
- Coordinator: menu integration, independent review/checks, `CLAUDE.md`, this journal, final commits. Agents do not commit or edit shared documentation.

## Integration contracts and checks

Stage props are `{kind,x,y,tag?,name?}`: `air` refill stations, `guard` defend objectives, and named reach destinations. Coordinate any stage-local spawn/placement fields between engine and levels. Enemy IDs are `sniper`, `bulwark`, `saboteur`, `walker`, `breacher`, `mite`; themes `ice`, `hull`, `ringhold`, `ashfall`. Preserve CODEX exports while switching campaign exports to story data. No new runtime dependencies or asset files.

Before completion: syntax-check sources; run layout and engine/fleet feature checks; exercise real menu launches and all campaign missions/skirmish maps; verify cleanup; inspect screenshots of additions; update guide and record actual results here. Existing server on 8124 is running; network sandbox prevents reaching it without escalation. Chromium is also installed outside snap at `/home/jack/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`; prefer unique screenshot/log/profile paths for concurrent tests.

## Current verification

- Takeover syntax check: all existing `src/*.js` passed.
- No new campaign or fleet completion claim yet. Live GPU performance, audio, pointer-lock feel and human difficulty balance require a human playthrough.
