# Fleet stream — DONE (2026-11-17)

Files: src/fleet.js, src/fleet-gfx.js, src/fleet-ships.js, test/fleet.html.

## Done
- UEN hulls: navy base (#14233f under weathering), gold paint blocks/trim stripes, gold "UES ####" registry stencils (hullTextures, team 0). Vharek unchanged (iron + red).
- Team-0 accents gold #e0b43a: selection rings, player marker on overlay bars, minimap (player gold, allies dim gold), shield bubble, jammer ring, capture flash, tracers/beams/pulses/torps (FACTION), rail bolts, engine glow sprites, fighters, turret tint, nav lights.
- Text: UEN / United Earth Navy in HUD, roster, end screen, ally label, barks ("Vharek", "Earth hull"); ship names `UES <Geneva, Quito Dawn, Copernicus, Charter, Tessaly Light, Pathfinder, ...>`; captures say "UEN marines".
- Backdrop planet variants: `opts.planet` 0 = Earth-like ocean world (default look), 1 = red desert colony, 2 = ice moon; random when omitted. `test/fleet.html?planet=N` forces it. (Luna not added as a separate variant; the ice/grey variant serves.)
- Ship class names still come from story/arsenal-data.js (`concordName`); fleet-data.js menu text is class-neutral, nothing to rename.

## Verified
npm test ok; fleet-systems SYSTEMS PASS 10; fleet.html?auto small fleet RESOLVED won=true rootChildren=0 (full 10-class battle reaches "battle over won=true" but the 400x virtual-time budget ends before the 1.2 s end timer, so RESOLVED line not captured there); menu.html?path=FLEET,ENGAGE err none; screenshots read: cruiser/battleship team 0, cruiser team 1, battle q=high (planet 0) and q=low (planet 1).

## Not verified
Real-GPU look/fps, the ice planet variant (planet=2) visually.

## For CLAUDE.md
Fleet team 0 palette is navy/gold (not teal); `opts.planet` 0|1|2 picks the backdrop planet.
