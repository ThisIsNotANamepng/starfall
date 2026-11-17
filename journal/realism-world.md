# Realism / world stream (fps-world.js, vis.html, fps-post.js)

**Status: IN PROGRESS** (2026-11-17). Owner files: `src/fps-world.js`, `test/vis.html`, `src/fps-post.js`. fps.js is the coordinator's.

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

## Next
- Per-theme tuning pass from in-mission shots (ice wall too dark/blue with snow scan -> lower k, reduce chroma; Geneva walls/ceiling look procedural, crates read as navy wood -> metal038 dark or untinted walnut: request to materials stream / theme override).
- Chroma control for the albedo detail (luminance-weighted, rust themes keep colour).
- Cheap geometry detail (cable trays/ducts) if time; fps-post.js untouched so far.
- Final checks: npm test, autoplay levels 0/12/4, fallback test, perf notes.

## Decisions
- Multiplicative detail rather than replacing the procedural albedo: keeps every theme identity without needing a paint mask.
- Dominant-axis (not blended triplanar): one sample per map, instanced kit has no tangents/UV scale issues.
- No new dynamic lights; contact AO is a texture lookup.

## For fps.js (optional, coordinator)
- Pass quality: `buildWorld(L, { aniso, quality: qName })` and call `world.setQuality(qName)` in `applyQuality()`. Optionally preload: `const mats = await loadThemeMaterials(L.theme, {maxAniso})` and pass `{mats}` so textures are in before the first frame.

## For CLAUDE.md
- fps-world.js: scan layer (above), `world.ready`, `world.setQuality`, `THEMES[x].scan`, `?mats=` test hook.
