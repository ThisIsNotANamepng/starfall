# models journal
Status: DONE pending final autoplay results (see bottom). Owner: src/fps-models.js only.
Done: procedural UEN humans (`humanGeo`: face with eyes/nose/lips/ears/brow, 5 skin tones x 5 hair colours chosen by hash of actor name, officer peaked cap + gold buttons/epaulettes/cuffs/ribbons, marine helmet with raised visor + plate carrier + gold chest stripe, Torv bulkier with beard + gold arm band, vip scholar coat/glasses/satchel without rifle); Vharek aliens (`skinGeo`: grey skin, swept crested skull, red slit eyes, tusks/mandibles, clawed hands, bare upper arms; hood scaled for the longer skull); `frame` Atlas robot (`frameGeo`: boxy navy plates, gold chevron, exposed joints, sensor head with scanning lens); viewmodel sleeves navy with gold cuff rings; team-0 muzzle flashes warm instead of cyan; TEAM_COL[0] gold.
actor() mapping: officer, torv, vip, frame, marine (alias for UEN trooper, used by vis.html), trooper -> team 0 `trooper0` / team 1 `vharek`.
Perf: a character is 4-5 meshes (upper, head, thigh x2, shin x2 share geometry); geometry is memoised per kit+skin+hair (<=25 head variants per kit).
Requests for others:
- robots (src/fps.js line ~857): viewmodel glow colour is hard-coded cyan 0x58e0ff; for UEN gold set it to 0xffc040-ish if wanted. animate() needed no change for `frame`.
- world (test/vis.html): `?m=models` passes team 1 for everything but `officer`, so `torv/vip/frame/marine` show correctly (mapped by kind), but `trooper` shows the alien; use `marine` for the UEN trooper.
For CLAUDE.md: fps-models.js now has UEN humans/frame/alien kinds (see header comment); `models.actor('marine'|'trooper',0,...)` = UEN trooper.
