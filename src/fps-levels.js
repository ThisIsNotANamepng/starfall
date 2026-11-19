// Level + mission data for the FPS module. Pure data/logic (no three.js) so it can be checked in node:
//   node -e "import('./src/fps-levels.js').then(m=>m.selfCheck())"
import { LAYOUTS, CAMPAIGN_LAYOUT_DEFS, buildCampaignLayout, buildCampaignArena, arenaSym } from './fps-layouts.js';
import { mirrorOf } from './fps-layouts-gen.js';

export const CELL = 2, WALL_H = 4, CRATE_H = 1.3;
export const VOID = 0, FLOOR = 1, WALL = 2, WINDOW = 3, CRATE = 4, DOOR = 5, CONSOLE = 6, LM = 7; // LM = solid floor landmark (blocks like a wall; the world draws floor + ceiling, fps-props draws the piece)

export class Level {
  constructor(w, h, theme) {
    this.w = w; this.h = h; this.theme = theme;
    this.t = new Uint8Array(w * h); this.out = new Uint8Array(w * h);
    this.lights = []; this.doors = []; this.consoles = []; this.pickups = []; this.ents = []; this.pads = []; this.props = [];
    this.spawns = [[], []]; this.player = null; this.exit = null;
    this.labels = []; // map room names {name,x,y,w,h} (cells), drawn on the minimap / T map
  }
  get(x, y) { return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? VOID : this.t[x + y * this.w]; }
  set(x, y, v) { this.t[x + y * this.w] = v; }
  // room: floor rect; indoor rooms get ceiling lights on a ~5 cell grid
  r(x, y, w, h, out) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { this.t[i + j * this.w] = FLOOR; this.out[i + j * this.w] = out ? 1 : 0; }
    if (!out) {
      const nx = Math.max(1, Math.round(w / 5)), ny = Math.max(1, Math.round(h / 5));
      for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) this.lights.push({ x: x + Math.floor((a + .5) * w / nx), y: y + Math.floor((b + .5) * h / ny) });
    }
    return this;
  }
  _p(a, fn) { for (let i = 0; i < a.length; i += 2) fn(a[i], a[i + 1]); return this; }
  d(...a) { return this._p(a, (x, y) => { this.set(x, y, DOOR); this.doors.push({ x, y }); }); }
  walls() {
    const { w, h } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (this.t[x + y * w] !== VOID) continue;
      let n = false;
      for (let j = -1; j <= 1 && !n; j++) for (let i = -1; i <= 1; i++) { const t = this.get(x + i, y + j); if (t === FLOOR || t === DOOR) { n = true; break; } }
      if (n) this.t[x + y * w] = WALL;
    }
    return this;
  }
  open(x, y) { const t = this.get(x, y); return t === FLOOR || t === DOOR || t === CRATE || t === CONSOLE; }
  // turn outer walls in a rect into windows (only where one side is room and the far side is space)
  win(x1, y1, x2, y2) {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) {
      if (this.get(x, y) !== WALL) continue;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.open(x + i, y + j) && this.get(x - i, y - j) === VOID) { this.set(x, y, WINDOW); break; }
    }
    return this;
  }
  blk(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, WALL); return this; }
  cr(...a) { return this._p(a, (x, y) => this.set(x, y, CRATE)); }
  sp(team, ...a) { return this._p(a, (x, y) => this.spawns[team].push({ x, y })); }
  en(kind, ...a) { return this._p(a, (x, y) => this.ents.push({ kind, x, y })); }
  pk(type, ...a) { return this._p(a, (x, y) => this.pickups.push({ type, x, y })); }
  con(x, y, tag, label) { this.set(x, y, CONSOLE); this.consoles.push({ x, y, tag, label }); return this; }
  pad(...a) { return this._p(a, (x, y) => this.pads.push({ x, y })); }
  prop(kind, x, y) { this.props.push({ kind, x, y }); return this; }
  walk(x, y) { const t = this.get(x, y); return t === FLOOR || t === DOOR; }
  // dev-time assert: everything the mission needs is reachable on foot from the player start
  validate(name) {
    const { w, h } = this, seen = new Uint8Array(w * h), q = [];
    const bad = m => { throw new Error(`level ${name}: ${m}`); };
    const p = this.player; if (!p || !this.walk(p.x, p.y)) bad('player start not walkable');
    q.push(p.x + p.y * w); seen[q[0]] = 1;
    while (q.length) { const c = q.pop(), x = c % w, y = (c / w) | 0;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + i, ny = y + j; if (this.walk(nx, ny) && !seen[nx + ny * w]) { seen[nx + ny * w] = 1; q.push(nx + ny * w); } } }
    const ok = (o, what) => { const x = Math.floor(o.x), y = Math.floor(o.y); if (!this.walk(x, y) || !seen[x + y * w]) bad(`${what} at ${o.x},${o.y} unreachable`); };
    this.spawns[0].forEach(o => ok(o, 'spawn0')); this.spawns[1].forEach(o => ok(o, 'spawn1'));
    this.ents.forEach(o => ok(o, 'ent ' + o.kind)); this.pickups.forEach(o => ok(o, 'pickup')); this.pads.forEach(o => ok(o, 'pad')); this.props.forEach(o => ok(o, 'prop'));
    if (this.exit) ok(this.exit, 'exit');
    for (const c of this.consoles) { if (this.get(c.x, c.y) !== CONSOLE) bad('console overwritten ' + c.x + ',' + c.y);
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => this.walk(c.x + i, c.y + j) && seen[c.x + i + (c.y + j) * w])) bad(`console ${c.x},${c.y} unreachable`); }
    for (const d of this.doors) if (this.get(d.x, d.y) !== DOOR || !seen[d.x + d.y * w]) bad(`door ${d.x},${d.y} dead`);
    if (!this.spawns[0].length || !this.spawns[1].length) bad('missing spawns');
    return this;
  }
  ascii() { const ch = ' .#W%+CL'; let s = ''; for (let y = 0; y < this.h; y++) { for (let x = 0; x < this.w; x++) s += ch[this.t[x + y * this.w]]; s += '\n'; } return s; }
}

// ---------------------------------------------------------------- layouts (cells; 1 cell = 2 m)
const G = {
  // Tessa Station docking ring: square ring corridor, reactor hub, four corner lounges (also a skirmish map)
  ring(L, sk) {
    L.labels = [['Reactor Hub', 20, 20, 12, 12], ['North Ring', 20, 7, 28, 3], ['South Ring', 20, 32, 28, 3], ['West Ring', 7, 20, 3, 28], ['East Ring', 33, 20, 3, 28], ['NW Lounge', 3, 4, 4, 7], ['NE Lounge', 37, 4, 4, 7], ['SW Lounge', 3, 35, 4, 7], ['SE Lounge', 37, 35, 4, 7]].map(([name, x, y, w, h]) => ({ name, x, y, w, h }));
    L.r(6, 6, 28, 3).r(6, 31, 28, 3).r(6, 6, 3, 28).r(31, 6, 3, 28).r(14, 14, 12, 12)
      .r(19, 9, 2, 4).r(19, 27, 2, 4).r(9, 19, 4, 2).r(27, 19, 4, 2).r(1, 1, 4, 7).r(35, 1, 4, 7).r(1, 32, 4, 7).r(35, 32, 4, 7)
      .d(19, 13, 20, 13, 19, 26, 20, 26, 13, 19, 13, 20, 26, 19, 26, 20, 5, 6, 5, 7, 34, 6, 34, 7, 5, 32, 5, 33, 34, 32, 34, 33).walls()
      .blk(17, 17, 1, 1).blk(22, 17, 1, 1).blk(17, 22, 1, 1).blk(22, 22, 1, 1).blk(19, 19, 2, 2)
      .win(9, 5, 30, 5).win(9, 34, 30, 34).win(5, 10, 5, 29).win(34, 10, 34, 29)
      .cr(12, 7, 20, 6, 27, 8, 7, 14, 8, 24, 32, 13, 31, 25, 14, 32, 24, 33, 20, 31, 15, 15, 24, 24, 15, 24, 24, 15)
      .sp(0, 2, 34, 3, 36, 2, 37, 3, 33, 7, 30, 10, 32).sp(1, 36, 3, 37, 5, 36, 2, 32, 10, 32, 16, 28, 7)
      .pk('health', 7, 7, 20, 24).pk('ammo', 32, 32, 20, 10);
    if (!sk) L.pad(3, 37, 16, 20);
    L.player = { x: 2, y: 36 };
  },
  // Kessar IV: open dust yard with prefab blocks, Lattice vault dug into the north ridge (also a skirmish map)
  kessar(L, sk) {
    L.labels = [['Dust Yard', 22, 24, 38, 25], ['Vault Mouth', 22, 8, 10, 5], ['Lattice Vault', 22, 3, 8, 4]].map(([name, x, y, w, h]) => ({ name, x, y, w, h }));
    L.r(3, 12, 38, 25, true).r(17, 6, 10, 5).r(18, 1, 8, 4).d(21, 11, 22, 11, 21, 5, 22, 5).walls()
      .blk(9, 17, 5, 4).blk(30, 17, 5, 4).blk(9, 28, 5, 4).blk(30, 28, 5, 4)
      .cr(17, 22, 18, 22, 25, 22, 26, 22, 17, 27, 26, 27, 21, 20, 22, 20, 21, 30, 22, 30, 14, 24, 29, 24, 6, 20, 37, 20, 6, 29, 37, 29, 16, 14, 27, 14, 16, 34, 27, 34, 19, 8, 24, 8)
      .sp(0, 19, 35, 24, 35, 17, 33, 26, 33, 21, 36, 22, 32).sp(1, 8, 13, 35, 13, 14, 14, 28, 13, 4, 18, 39, 18, 21, 14)
      .pk('health', 10, 22, 18, 7, 20, 32).pk('ammo', 33, 22, 25, 9);
    if (!sk) {
      L.con(21, 1, 'a', 'Take the Lattice script')
        .en('trooper', 21, 23, 12, 23, 31, 23, 8, 14, 35, 14, 20, 15, 23, 15, 19, 9, 24, 7, 19, 3, 24, 3).en('brute', 21, 17, 22, 9).en('drone', 15, 20, 28, 20, 21, 26).en('warden', 22, 3)
        .pad(25, 2, 5, 34);
      L.exit = { x: 22, y: 35 };
    }
    L.player = { x: 21, y: 35 };
  },
  // Firing range (main menu TEST mode): one bare hall, player at the south end with an ammo box, the target dummy's spot 20 cells north
  range(L) {
    L.labels = [{ name: 'Firing Range', x: 2, y: 2, w: 16, h: 28 }];
    L.r(2, 2, 16, 28).walls().sp(0, 10, 27).sp(1, 10, 7).pk('ammo', 12, 27);
    L.player = { x: 10, y: 27 };
  },
  // Hangar deck with two ready rooms and flanking service corridors (Maw hangar in campaign, flight deck in skirmish)
  deck(L, sk) {
    L.labels = [['Flight Deck', 21, 15, 22, 16], ['Ready Room W', 5, 15, 7, 12], ['Ready Room E', 36, 15, 7, 12], ['North Service', 21, 3, 34, 2], ['South Service', 21, 27, 34, 2]].map(([name, x, y, w, h]) => ({ name, x, y, w, h }));
    L.r(10, 7, 22, 16).r(2, 9, 7, 12).r(33, 9, 7, 12).r(4, 3, 34, 2).r(4, 5, 2, 3).r(36, 5, 2, 3).r(20, 5, 2, 1)
      .r(4, 26, 34, 2).r(4, 22, 2, 4).r(36, 22, 2, 4).r(20, 24, 2, 2)
      .d(9, 14, 9, 15, 32, 14, 32, 15, 4, 8, 5, 8, 36, 8, 37, 8, 20, 6, 21, 6, 20, 23, 21, 23, 4, 21, 5, 21, 36, 21, 37, 21).walls().blk(20, 14, 2, 2)
      .win(8, 2, 33, 2).win(8, 28, 33, 28).win(1, 11, 1, 18).win(40, 11, 40, 18)
      .cr(14, 10, 27, 10, 14, 19, 27, 19, 20, 12, 21, 12, 20, 17, 21, 17, 17, 14, 17, 15, 24, 14, 24, 15, 20, 9, 21, 20)
      .sp(0, 3, 10, 3, 13, 3, 16, 3, 19, 6, 11, 6, 18, 5, 14).sp(1, 38, 10, 38, 13, 38, 16, 38, 19, 35, 11, 35, 18, 36, 14)
      .pk('health', 21, 4, 12, 8, 29, 21).pk('ammo', 21, 27, 29, 8, 12, 21);
    if (!sk) L.con(39, 14, 'a', 'Open the inner blast doors')
      .en('trooper', 16, 9, 25, 9, 16, 20, 25, 20, 19, 11, 22, 18, 28, 12, 28, 17, 25, 3, 25, 27, 35, 12, 35, 17).en('brute', 29, 14, 26, 16).en('drone', 18, 13, 23, 10, 23, 19, 30, 9).en('warden', 37, 15)
      .pad(3, 11, 30, 21);
    L.player = { x: 4, y: 15 };
  },
};

export const CAMPAIGN_DEFS = CAMPAIGN_LAYOUT_DEFS;
export const RANGE_DEF = { id: 'range', name: 'Firing Range', gen: 'range', size: [20, 32], theme: 'concord' }; // TEST mode only: not in MAP_DEFS (menu list, selfCheck counts)
export const MAP_DEFS = [
  { id: 'deck', name: 'Meridian Flight Deck', gen: 'deck', size: [42, 30], theme: 'concord' },
  { id: 'ring', name: 'Tessa Docking Ring', gen: 'ring', size: [40, 40], theme: 'tessa' },
  { id: 'yard', name: 'Kessar Dust Yard', gen: 'kessar', size: [44, 40], theme: 'kessar' },
  { id: 'forge', name: 'Orrin Assembly Halls', gen: 'arena-forge', size: [54, 54], theme: 'foundry' },
  { id: 'frost', name: 'Harrow Reactor District', gen: 'arena-frost', size: [62, 56], theme: 'ice' },
  { id: 'sanctum', name: 'Crown Galleries', gen: 'arena-sanctum', size: [66, 66], theme: 'lattice' },
  { id: 'crater', name: 'Kethra Crater Rim', gen: 'arena-crater', size: [60, 54], theme: 'ashfall' },
  { id: 'geneva', name: 'Geneva Admiralty Quarter', gen: 'arena-geneva', size: [60, 56], theme: 'earth' },
  { id: 'copernicus', name: 'Copernicus Dry Docks', gen: 'arena-copernicus', size: [62, 50], theme: 'luna' },
  { id: 'anchor', name: 'Quito Anchor Station', gen: 'arena-anchor', size: [60, 56], theme: 'skyhook' },
  { id: 'maw', name: "Varkhul's Maw", gen: 'arena-maw', size: [66, 54], theme: 'maw' },
];

export function buildLevel(def, skirmish, raw) {
  const L = new Level(def.size[0], def.size[1], def.theme);
  if (def.gen.startsWith('campaign-')) buildCampaignLayout(L, def);
  else if (def.gen.startsWith('arena-')) buildCampaignArena(L, def.id);
  else G[def.gen](L, skirmish);
  if (skirmish) { L.player = L.spawns[0][0]; L.exit = null; }
  return raw ? L : L.validate(def.name);
}

// Dev-time audit of every mission and map: node -e "import('./src/fps-levels.js').then(m=>console.log(m.selfCheck()))"
export function selfCheck() {
  const fail = (n, m) => { throw new Error(n + ': ' + m); };
  if (CAMPAIGN_DEFS.length !== 24) fail('campaign', 'need 24 missions, have ' + CAMPAIGN_DEFS.length);
  if (MAP_DEFS.length !== 11) fail('maps', 'need 11 skirmish maps, have ' + MAP_DEFS.length);
  const hashes = new Map(), built = [];
  const hash = L => { let h = 2166136261; for (const v of L.t) h = Math.imul(h ^ v, 16777619); return h + ':' + L.w + 'x' + L.h; };
  for (const d of CAMPAIGN_DEFS) {
    const L = buildLevel(d, false), n = `#${d.index + 1} ${d.name}`;
    if (L.labels.length !== LAYOUTS[d.index].rooms.length || L.labels.some(l => !l.name)) fail(n, 'every room needs a names entry');
    for (const k in LAYOUTS[d.index].names) if (!LAYOUTS[d.index].rooms.some(r => r.name === k)) fail(n, 'names entry for unknown room ' + k);
    if (L.pads.length !== d.pads.length) fail(n, `pad count ${L.pads.length} vs texts ${d.pads.length}`);
    const hs = hash(L); if (hashes.has(hs)) fail(n, 'identical layout to ' + hashes.get(hs)); hashes.set(hs, n);
    if (hash(buildLevel(d, false)) !== hs) fail(n, 'second build differs (co-op host and joiner must build the same grid)');
    const tags = {};
    for (const [j, s] of d.stages.entries()) {
      const at = `${n} stage ${j} (${s.t})`;
      if (s.area && !L.walk(...s.area)) fail(at, 'area not walkable');
      if (!s.spawnAt?.length) fail(at, 'no spawnAt');
      if (s.t === 'use') { tags[s.tag] = (tags[s.tag] || 0) + s.count; if (!L.consoles.some(c => c.tag === s.tag)) fail(at, 'no console for tag ' + s.tag); }
      if (s.t === 'use' && s.free) for (const f of s.free) if (!L.props.some(p => p.kind === 'prisoner' && p.name === f)) fail(at, 'no prisoner prop ' + f);
      if (s.t === 'reach' && !(s.at ? L.props.some(p => p.name === s.at || p.kind === s.at) : L.exit)) fail(at, 'reach target missing');
      if (s.t === 'defend' && L.props.filter(p => p.kind === 'guard' && p.stage === j).length < s.count) fail(at, 'guards missing');
      if (s.t === 'destroy' && L.props.filter(p => p.kind === 'core' && p.stage === j).length < s.count) fail(at, 'cores missing');
      if (s.t === 'boss' && !(s.bossAt && L.walk(...s.bossAt))) fail(at, 'boss spot not walkable');
      if (s.escort && !L.props.some(p => p.kind === 'vip' && p.name === s.escort)) fail(at, 'no VIP start for ' + s.escort);
      if (s.air && !L.props.some(p => p.kind === 'air')) fail(at, 'air stage without air stations');
    }
    for (const [tag, c] of Object.entries(tags)) if (L.consoles.filter(k => k.tag === tag).length < c) fail(n, `tag ${tag}: ${L.consoles.filter(k => k.tag === tag).length} consoles < ${c}`);
    // air: nearest station within 30 cells of every walkable cell (walking distance)
    let airMax = 0, air = L.props.filter(p => p.kind === 'air');
    if (air.length) {
      const dist = new Int16Array(L.w * L.h).fill(-1), q = air.map(p => p.x + p.y * L.w); q.forEach(c => dist[c] = 0);
      for (let k = 0; k < q.length; k++) { const c = q[k], x = c % L.w, y = (c / L.w) | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.walk(x + i, y + j) && dist[x + i + (y + j) * L.w] < 0) { dist[x + i + (y + j) * L.w] = dist[c] + 1; q.push(x + i + (y + j) * L.w); } }
      for (let c = 0; c < dist.length; c++) if (L.walk(c % L.w, (c / L.w) | 0)) { if (dist[c] < 0) fail(n, 'cell cut off from air'); airMax = Math.max(airMax, dist[c]); }
      if (airMax > 30) fail(n, 'air station too far: ' + airMax);
    }
    const lm = L.landmarks.filter(m => m.w); built.push(L); console.log(`ok ${n} (${L.w}x${L.h}) solid landmarks=${lm.length}/${L.landmarks.length} (3x3: ${lm.filter(m => m.w === 3).length}) ents=${L.ents.length} consoles=${L.consoles.length} pickups=${L.pickups.length} air=${air.length}${air.length ? ' maxWalk=' + airMax : ''}`);
  }
  for (const d of MAP_DEFS) {
    const L = buildLevel(d, true), hs = hash(L); if (hashes.has(hs)) fail('map ' + d.id, 'identical layout to ' + hashes.get(hs)); hashes.set(hs, d.id);
    if (!L.labels.length || L.labels.some(l => !l.name)) fail('map ' + d.id, 'no room labels');
    if (L.spawns[0].length < 4 || L.spawns[1].length < 4 || L.pickups.length < 4) fail('map ' + d.id, 'needs >=4 spawns per team and >=4 pickups');
    const L2 = buildLevel(d, true), pcs = o => JSON.stringify([o.t, o.spawns, o.pickups, o.pieces]);
    if (pcs(L2) !== pcs(L)) fail('map ' + d.id, 'second build differs (tiles/spawns/pickups/pieces)');
    const sym = arenaSym(d.id);
    if (sym) { /* both teams must see the same arena: tile classes (floor / wall / crate), pickups and pieces mirror */
      const m = mirrorOf(sym, L.w, L.h), cls = t => [0, 1, 2, 2, 4, 1, 1, 2][t], pk = new Set(L.pickups.map(q => q.type + q.x + ',' + q.y)), pc = L.pieces.map(q => [q.kind, q.x, q.y, q.w, q.h].join());
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const [a, b] = m([x, y]); if (cls(L.get(x, y)) !== cls(L.get(a, b))) fail('map ' + d.id, `tile ${x},${y} is not mirrored`); }
      for (const q of L.pickups) { const [a, b] = m([q.x, q.y]); if (!pk.has(q.type + a + ',' + b)) fail('map ' + d.id, `pickup ${q.x},${q.y} is not mirrored`); }
      if (new Set(pc).size !== pc.length) fail('map ' + d.id, 'duplicate piece');
    }
    console.log('ok map ' + d.id + ` (${L.w}x${L.h}) spawns=${L.spawns[0].length}/${L.spawns[1].length} pickups=${L.pickups.length}`);
  }
  return { missions: CAMPAIGN_DEFS.length, maps: MAP_DEFS.length, distinctLayouts: hashes.size };
}
