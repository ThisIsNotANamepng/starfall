# Realism / world stream (fps-world.js, vis.html, fps-post.js)

**Status: DONE** (2026-11-17). Owner files: `src/fps-world.js`, `test/vis.html`, `src/fps-post.js`. fps.js is the coordinator's.

## Done
- **Photo-scan layer** in `fps-world.js` (section "photo-scan layer", before `buildWorld`). `buildWorld(L, {aniso, mats, quality})`:
  `mats` = result of `loadThemeMaterials()`; `undefined` = buildWorld loads it itself (dynamic import) and applies it when it arrives (`world.ready` promise) so **fps.js needs no change**; `null` = procedural only.
  `world.setQuality('low'|'medium'|'high')` toggles parallax (only compiled/enabled when quality is high; fps.js does not pass quality yet -> see "For fps.js").
- The scan is added ON TOP of the procedural texture (identity stays procedural: navy kick panels, gold rail, stripes, stencils, emissive). World-space axis-aligned projection (dominant axis of the face normal, `tile` m per repeat), injected with `onBeforeCompile`:
  albedo *= scan/mean (mean-preserving detail around the theme colour), scan normal added to the view normal (UDN), roughness varies with the scan, scan AO + baked contact AO darken only indirect light (a bit of direct), macro value-noise breaks tiling, optional POM (10 steps, <9 m, high only).
  Scan metalness is deliberately ignored (procedural metalness stays), so scanned metals never go black.
- **Baked contact AO**: `occTexture(L)` = blurred solid-occupancy map (4 texels/cell, R8); walls darken toward floor/ceiling/inside corners, floors/ceilings near walls, crates at the base. Only applied together with scans (no scans = exactly the old look).
- Per-theme tuning hook: `THEMES[x].scan = { all:{...}, wall:{...}, floor:{...}, ceil:{...}, crate:{...} }` overriding `SCAN_CFG` (k albedo detail, nk normal, rk rough variation, rm rough mix, ao, con contact AO, pom metres, macro).
- vis.html: `?mats=0` procedural | `?mats=fake` canvas-noise stand-in | `?mats=<themeKey>` real loader (e.g. `nosuchtheme` = fallback). Also fps.html honours `?mats=0` / `?mats=<key>` (read from location.search inside buildWorld, test hook only).

## Per-theme notes (tuning via THEMES[x].scan)
- Defaults: k 1.8 (albedo detail), nk 1.6, rk 1.2, rm .35, chr .6 (colour part of the detail; 1 = full scan hue), con 1 (contact AO), pom .03 m.
- ice: wall k .7 nk .5 con .4 rm 0, chr .3 (snow scan on habitat panels got dark/blue). earth: wall/ceil k 3 nk 2.2 (plaster is very low contrast), crate colour changed to walnut `#5e3f27` (was navy -> navy wood). maw: wall k1.2 nk.8, ceil k1 nk.6 (rock scan was shredding), floor k1.4. luna floor k.9 (speckle). lattice: wall k1.1 nk.9 chr.4, floor/ceil k1.2 nk.8. foundry/brig/ashfall/ringhold/maw chr 1 (rust hue kept).
- Seen and fine as is: concord, dark, tessa, kessar (sand floor is excellent), derelict, hull, ringhold, brig, ashfall (walls were already near black, backlit: unchanged), skyhook (concrete + panels read very well).
- Ceiling duct (straps) on every ~7th exposed face, only when scans arrive and theme has trim + ceiling.

## Perf notes
- Shader: scan layer = 3 texture taps (albedo, normal, rough) + AO tap (if set) + 1 occupancy tap + 2 value-noise evaluations per fragment; POM adds up to 11 disp taps within 9 m, high only. Not measured on real GPU (headless swiftshader only).
- GPU texture memory per mission: 1K maps with mips ~5.6 MB each; only map/normal/rough/ao are bound (+disp on high) -> ~17-22 MB per distinct material set, 3-4 sets per theme = about 60-90 MB. metalness maps are loaded by the loader but never bound (decoded on CPU only; materials stream could skip loading metal.jpg).
- Occupancy map: (4W x 4H) R8, < 0.3 MB.

## Verified
- npm test; in-mission shots of all 16 themes (`fps.html?shot&level=N&q=high`), mats=0 comparisons for concord/ice/ashfall, POM shot (`&pom=1`), `autoplay levels 0, 12, 4` (q=low, ts=60) all `won:true rootChildren 0`, no WARN/PAGEERR. Fallback `?mats=nosuchtheme` shows the unchanged procedural look.
- NOT verified: real-GPU fps, memory on the Iris Xe, medium-quality look (only low/high shot).

## Decisions
- Multiplicative detail rather than replacing the procedural albedo: keeps every theme identity without needing a paint mask.
- Dominant-axis (not blended triplanar): one sample per map, instanced kit has no tangents/UV scale issues.
- No new dynamic lights; contact AO is a texture lookup.

## For fps.js (optional, coordinator)
- Pass quality: `buildWorld(L, { aniso, quality: qName })` and call `world.setQuality(qName)` in `applyQuality()`. Optionally preload: `const mats = await loadThemeMaterials(L.theme, {maxAniso})` and pass `{mats}` so textures are in before the first frame.

## For CLAUDE.md
- fps-world.js: scan layer (above), `world.ready`, `world.setQuality`, `THEMES[x].scan`, `?mats=` test hook.
