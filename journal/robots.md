# Journal: robots stream (src/fps.js, src/fps-arsenal.js, test/unit.mjs, test/fps-feature.html)

**Status: IN PROGRESS (verification running)**

## Done
- `KINDS.frame` (Atlas frame: hp 300, armor 6, no shield, speed 4.4, lmg, machine). Name tag shows the actor name (`HOB` for the campaign ally; skirmish allies are `Frame H<n>-<id>`).
- Robot helpers in `fps-arsenal.js`: `isRobot` (= KINDS.machine, also guard/core/limpet props), `headMult`, `stunFor`, `repairRate`, `ROBOT` table.
- Rules in `fps.js`: no headshot bonus and no head-hit marker on robots; robots ignore smoke in `los()`; `flinch` stays 0; stun on any hit from a chain weapon (arc) or stunSec weapon (arc grenade); reaction time x1.25; no cover-seeking; frame self-repairs 5 hp/s after 6 s without a hit; death splash (30 dmg, r 3.5) for frame/drone/walker via `boom()`, which skips the dead robot's own team (frame splash cannot hurt the player or allies).
- Extra arc damage: arc and arc grenade go through `damage()` -> `damageParts()` with `machineMult` 2 (and arc `ignoresArmor`), including the chain jumps. Unit-asserted.
- Vacuum: only the player has an oxygen meter (stage.air), so robots are trivially unaffected; living bots never use air.
- Player-visible Concord text -> UEN: skirmish score, scoreboard header, victory text. Skirmish allies are `Sgt. Torv`... plus frames; foes use SK_FOES mix.
- Tests: unit asserts; fps-feature robot checks (no flinch, repair, splash spares player).

## Review fixes
- Head-hit marker (hitmarker `hd`) no longer shown on robots.
- Frame speed 3.8 -> 4.4 so a follow ally keeps up with the player.

## Decisions
- Drone/walker death splash is intentional (EARTH.md robot flavour) at modest damage; chains between robots are possible and finite.

## Coordinator requests handled
- Team-0 cyan/teal accents in fps.js (viewmodel glow, projectiles, grenade explosion, fx light) -> UEN gold 0xe0b43a; shield-hit burst colour 0x7fe8ff left alone.
- Death splash: only `frame` and `walker` burst (30 dmg, r 3.5, spares own team). Drones just burn/fall (swarms bursting on the player was too harsh); mites keep their own kamikaze charge.
