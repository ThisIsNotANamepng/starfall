// usage: node test/levels-dump.mjs <mission 1..24 | map id> [more...]   ASCII map with markers
import { CAMPAIGN_DEFS, MAP_DEFS, buildLevel } from '../src/fps-levels.js';
const key = { 'player': 'P', exit: 'X', ent: 'e', air: 'A', guard: 'G', core: 'K', vip: 'V', prisoner: 'T', pad: '$', health: 'h', ammo: 'm', spawn: 's' };
for (const arg of process.argv.slice(2)) {
  const sk = isNaN(+arg), def = sk ? MAP_DEFS.find(m => m.id === arg) : CAMPAIGN_DEFS[+arg - 1];
  const L = buildLevel(def, sk, true), g = [...L.ascii().split('\n')].map(r => r.split(''));
  { const seen = new Uint8Array(L.w * L.h), q = [L.player.x + L.player.y * L.w]; seen[q[0]] = 1;
    for (let n = 0; n < q.length; n++) { const x = q[n] % L.w, y = (q[n] / L.w) | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.walk(x + i, y + j) && !seen[x + i + (y + j) * L.w]) { seen[x + i + (y + j) * L.w] = 1; q.push(x + i + (y + j) * L.w); } }
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (L.walk(x, y) && !seen[x + y * L.w]) g[y][x] = '?'; }
  const put = (o, c) => { g[Math.floor(o.y)][Math.floor(o.x)] = c; };
  (L.spawns[1] || []).forEach(o => put(o, 's')); L.pickups.forEach(o => put(o, o.type === 'health' ? 'h' : 'm')); L.pads.forEach(o => put(o, '$'));
  L.ents.forEach(o => put(o, o.kind === 'core' ? 'K' : 'e'));
  L.props.forEach(o => put(o, key[o.kind] || 'R')); if (L.exit) put(L.exit, 'X'); put(L.player, 'P');
  console.log(`=== ${sk ? arg : '#' + arg} ${def.name} ${L.w}x${L.h} theme=${def.theme} stages=${(def.stages || []).map(s => s.t).join(',')}`);
  console.log('legend: .floor #wall W window % crate + door C console | P start X exit e enemy s spawn A air G guard K core R reach V vip T prisoner $ pad h/m pickup');
  console.log(g.map(r => r.join('').replace(/\s+$/, '')).join('\n'));
}
