// usage: node test/gi.mjs   bakes the GI grid for every campaign mission + skirmish arena: time, NaN check, average vs the old flat fill
import { CAMPAIGN_DEFS, MAP_DEFS, buildLevel } from '../src/fps-levels.js';
import { THEMES } from '../src/fps-world.js';
import { bakeCells } from '../src/fps-gi.js';
let worst = 0, n = 0;
for (const [sk, defs] of [[false, CAMPAIGN_DEFS], [true, MAP_DEFS]]) for (const def of defs) {
  const L = buildLevel(def, sk), th = THEMES[L.theme] || THEMES.concord, old = new Float32Array(L.w * L.h * 3).fill(th.amb + .35);
  const r = bakeCells(L, th, old); let mn = 9, mx = 0, bad = 0;
  for (const g of r.g) for (let i = 0; i < g.length; i++) { if (!Number.isFinite(g[i]) || g[i] < 0) bad++; }
  for (let c = 0; c < L.w * L.h; c++) if (L.open(c % L.w, (c / L.w) | 0) && !L.out[c]) { const v = r.g[0][c * 3 + 1]; mn = Math.min(mn, v); mx = Math.max(mx, v); }
  if (bad) throw new Error('GI NaN/negative in ' + def.name); worst = Math.max(worst, r.ms); n++;
  if (process.argv[2] === '-v') console.log(def.id || def.name, L.theme, `${L.w}x${L.h}`, 'lamps', r.lamps, 'ms', r.ms.toFixed(1), 'g0 min/max', mn.toFixed(2), mx.toFixed(2), 'ref', r.ref.toFixed(2));
}
console.log(`gi ok ${n} levels, slowest bake ${worst.toFixed(1)} ms`);
