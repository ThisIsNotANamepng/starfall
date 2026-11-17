# world stream (src/fps-world.js, test/vis.html)
STATUS: DONE (2026-11-17)

## Done
- UEN navy/gold interiors for concord / dark / tessa / derelict: `navy: 1` now actually used. New navy wall painter (grey upper bulkhead, gold rail, navy kick panels with stencilled "UES D##"/"UES MERIDIAN" and gold chevrons, gold-lit monitor variant), navy baseboard/cornice/pilasters, navy ceiling inlay with gold line, navy doors, crate labels UES/ORD/..., crates recoloured to #2f4678-ish navy, accent = gold `#c9a227`, `glow` scales emissive trim (gold is dimmer than the old cyan).
- Theme `earth` (M11 Geneva annex): plaster wall + walnut wainscot + brass chair rail + stone skirting + navy banner (variant), coffered plaster ceiling with gold leaf line, navy wool carpet floor (no tile seams), walnut doors, bronze window frames, `noTrim` (no LED strips), daylight sky mode 5 (blue sky, broken cumulus, Jura/Alps, Lake Geneva) seen through the windows.
- Theme `skyhook` (M15 Quito): cast concrete wall (shuttering joints, hazard stripe, ANCHOR sign), power-floated slab floor, open-air apron for `L.out` cells (`outFloor`), concrete soffit ceiling, sky mode 6 (thin high-altitude sky, ridged Andes with snow caps, cloud sea, glowing tether line). Indoor rooms toned down (key 2.2, fog .0018) because they were blown out white.
- Theme `luna` (M16 Copernicus): composite panel walls with orange safety band and regolith dust at the base, dust-covered deck plate, orange-striped ceiling, sky mode 7 (black sky, large lit Earth, harsh sun, grey regolith horizon). Uses INDOOR lighting (no `th.sky`), see request below.
- vis.html: `cy=<eye height>` param added for sky views.
- Verified: npm test ok; screenshots read (high): M1 concord, M8 derelict, M11 earth x2, M15 skyhook indoors + sky/tether, M16 luna; vis.html env views for earth/skyhook/luna/concord/kessar; (low): M3 tessa, M11, M15, M16; autoplay `fps.html?levels=10&ts=60&q=low&god` -> `{"won":true}` rootChildren 0, no WARN/ERR.
- Not verified: real-GPU fps (new sky shaders use ~5-octave fbm several times per pixel; only drawn where sky is visible; fine in swiftshader), dark/tessa at q=high not screenshotted individually (same code path as concord).

## Requests to other streams
- coordinator (`src/fps-layouts.js`): layout 15 (M16 luna) is entirely indoor and not in `WINDOWED`, so the black lunar sky / Earth are never seen. Add 15 to `WINDOWED` (or mark the `yard` room `outside`) so the player can see Earth from the dry dock.
- vis.html test room still puts fixtures in the outdoor yard (test artefact only).

## For CLAUDE.md
- THEMES: `earth`, `skyhook`, `luna`; new theme fields `navy` (UEN ship look: navy kick panels, gold rail, navy trim), `glow` (multiplier on emissive trim), `frame` (window-frame colour), `outFloor` (use the open-air apron floor for `L.out` cells like `ice`); `skyMode` 5 Geneva day, 6 Andes/tether, 7 lunar. Ceilings now come from `ceilTex(th)` per style.
- Gotcha: a theme with `sky` set gets outdoor lighting everywhere (ceilings do not cast shadows, so the sun key shines through them): fully indoor themes (luna) must NOT set `sky`; use `skyMode` alone for what is seen through windows.

## Follow-up (coordinator review of b1b84e0): skyhook windows at eye level
- Cause: sky mode 6 near-horizon colour was pale and the glass reflected the (bright) sky env at 2.2x, so every window read as white haze; Andes were hidden by the same haze.
- Fix: deeper horizon blue with a faster gradient, ridged Andes (lower, sharper, snow caps, less haze), darker cloud sea, `glass envMapIntensity` 0.5 when `th.sky` (2.2 otherwise; earth/luna unaffected), skyhook `fogD` .0012. Shots `test/shots/m15w.png` (high) and `m15wl.png` (low) show blue sky, snow-capped peaks, cloud sea through the windows. Earth window view re-shot: unchanged.
