# Realism: materials stream

**Status: DONE** (sets, loader, test/materials.html verified for concord, earth, kessar, foundry)

## Done
- 25 ambientCG CC0 1K sets in `assets/materials/<lowercase id>/` (color/normal/rough, ao/disp/metal where present), ~24 MB, all in `assets/LICENSE.md` with sha256.
- `src/fps-materials.js` implements the coordinator CONTRACT unchanged: `MATERIALS` (25), `THEME_MATS` (all 16 themes, all 4 slots filled), `loadThemeMaterials(themeKey,{maxAniso})` (null + one `[fps] WARN materials:` line on failure).
- Textures shared across slots/themes by id; within one load call a set used by two slots is loaded once (same Texture objects), so dispose is idempotent.

## Choices (wall / floor / ceil / crate)
concord, dark: Metal061B (light worn painted steel) / DiamondPlate008C / Metal041A / Metal038 (dark grey steel). tessa: Plaster004 / DiamondPlate008C / Metal041A / Metal038.
kessar: Concrete048 (rammed beige) / Ground080 (sand) / Concrete048 / Wood049. foundry: MetalPlates013 (rusty plate) / Metal063 / Metal063 / MetalPlates011.
derelict: Metal061B / DiamondPlate008C / Metal063 / Metal038. brig: Metal063 / Concrete031 / Concrete031 / MetalPlates011. maw: Rock035 (black granite) / Metal063 / Rock035 / Metal027.
ice: Snow013 / DiamondPlate008C / Plaster004 / Metal038. hull: Metal038 / Metal055A / Metal041A / Metal063. ringhold: Concrete047A / Concrete031 / Metal063 / Wood049.
ashfall: Rock030 / Concrete042A / Concrete042A / MetalPlates011. earth: Plaster003 / Carpet012 (navy carpet) / Plaster001 / Wood051 (walnut). skyhook: Concrete036 / Concrete042A / Metal041A / Metal038.
luna: Metal055A / Concrete031 / Metal041A / Metal063. lattice: Ice001 (crystal) / Rock035 / Rock035 / Metal027.

## Tint guidance for fps-world.js
Scans are not all neutral (Metal027 is dark violet-navy, Carpet012 navy, Concrete048/047A/Ground080 tan, Metalplates rust-brown). Recommended: multiply the map by `th.<slot>` colour divided by the scan's own average (or just by the theme colour lightened) so the theme identity (UEN navy crates, Vharek red-black, Lattice violet) survives; keep stencils/hazard stripes/navy kick panels/gold trim as procedural overlays on top. Crates: Metal038/Metal027 take navy tint well. Lattice: tint Ice001/Rock035 violet (`#655684`-ish). Maps are 1024 px; `tile` metres per repeat (floors 1-2.5, panels 1.5-2).
- `disp.jpg` is provided for every set, `ao.jpg` for 12 sets, `metal.jpg` for the 9 metal sets (metalness=1 only where the scan says so; multiply with a low `metalness` factor if you want).

## For CLAUDE.md
- `src/fps-materials.js` + `assets/materials/` (25 ambientCG CC0 sets, `assets/LICENSE.md`): `loadThemeMaterials(themeKey)`; preview `test/materials.html?t=<theme>`.
- Unit check lines for test/unit.mjs (coordinator): see bottom.

## Proposed test/unit.mjs lines
```js
import fs from 'node:fs';
import { THEME_MATS, MATERIALS } from '../src/fps-materials.js';
for (const [t, s] of Object.entries(THEME_MATS)) for (const k of ['wall', 'floor', 'ceil', 'crate']) assert.ok(MATERIALS[s[k]], `THEME_MATS.${t}.${k} -> unknown material ${s[k]}`);
for (const [id, e] of Object.entries(MATERIALS)) for (const f of Object.values(e.files)) assert.ok(fs.existsSync(new URL(`../assets/materials/${e.dir}/${f}`, import.meta.url)), `missing assets/materials/${e.dir}/${f}`);
```

## Verified
- node: every THEME_MATS id in MATERIALS, every referenced file exists, unknown theme -> null; `npm test` passes.
- `nice -n 10 test/chrome.sh mat_<t> "materials.html?t=<t>"` for concord/earth/kessar/foundry: `MATS ok`, screenshots read (textures tile, normals lit, tint multiply works). Preview needs an environment map: metal sets have metalness=1 and render black without one (engine has makeEnv).
- Not verified: other 12 themes visually, real-GPU memory (25 sets x ~5 maps x 1024^2; load one theme at a time = ~6 sets max ~ 60 MB GPU with mips), in-engine look (world agent).
