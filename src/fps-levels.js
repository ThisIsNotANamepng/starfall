// Level + mission data for the FPS module. Pure data/logic (no three.js) so it can be checked in node:
//   node -e "import('./src/fps-levels.js').then(m=>m.selfCheck())"
import { MISSIONS } from './lore.js';

export const CELL = 2, WALL_H = 4, CRATE_H = 1.3;
export const VOID = 0, FLOOR = 1, WALL = 2, WINDOW = 3, CRATE = 4, DOOR = 5, CONSOLE = 6;

export class Level {
  constructor(w, h, theme) {
    this.w = w; this.h = h; this.theme = theme;
    this.t = new Uint8Array(w * h); this.out = new Uint8Array(w * h);
    this.lights = []; this.doors = []; this.consoles = []; this.pickups = []; this.ents = []; this.pads = []; this.props = [];
    this.spawns = [[], []]; this.player = null; this.exit = null;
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
  ascii() { const ch = ' .#W%+C'; let s = ''; for (let y = 0; y < this.h; y++) { for (let x = 0; x < this.w; x++) s += ch[this.t[x + y * this.w]]; s += '\n'; } return s; }
}

// ---------------------------------------------------------------- layouts (cells; 1 cell = 2 m)
const G = {
  // CSV Meridian deck 4: security office, spine corridor, mess, cargo, shuttle bay
  meridian(L) {
    L.r(2, 10, 8, 10).r(11, 13, 22, 4).r(34, 5, 10, 20).r(14, 3, 10, 9).r(14, 18, 12, 9).r(25, 6, 8, 2).r(27, 21, 6, 2)
      .d(10, 14, 10, 15, 33, 14, 33, 15, 18, 12, 19, 12, 20, 17, 21, 17, 24, 6, 24, 7, 33, 6, 33, 7, 26, 21, 26, 22, 33, 21, 33, 22).walls()
      .win(14, 2, 23, 2).win(44, 7, 44, 22).win(1, 12, 1, 17).win(16, 27, 23, 27)
      .cr(16, 13, 22, 16, 28, 13, 36, 9, 37, 9, 40, 12, 36, 16, 40, 18, 37, 20, 41, 8, 38, 13, 17, 6, 20, 6, 17, 8, 20, 8, 16, 20, 17, 20, 16, 21, 22, 23, 23, 23, 19, 24, 24, 20)
      .sp(0, 3, 13, 3, 16, 5, 12, 5, 17, 7, 14).sp(1, 42, 9, 42, 14, 42, 20, 40, 6, 40, 23, 38, 11, 15, 25, 24, 25)
      .pk('health', 8, 11, 22, 10).pk('ammo', 8, 18, 15, 4).pad(6, 11, 15, 10);
    L.player = { x: 4, y: 15 };
  },
  // Meridian engineering: gallery looping around the reactor block, four side rooms
  engineering(L) {
    L.r(2, 14, 6, 6).r(9, 12, 22, 10).r(10, 3, 9, 8).r(22, 3, 9, 8).r(20, 6, 1, 2).r(14, 23, 12, 8).r(32, 12, 6, 10)
      .d(8, 16, 8, 17, 13, 11, 14, 11, 25, 11, 26, 11, 19, 6, 19, 7, 21, 6, 21, 7, 19, 22, 20, 22, 31, 16, 31, 17).walls().blk(17, 15, 6, 4)
      .win(16, 31, 23, 31).win(38, 14, 38, 19)
      .cr(11, 13, 28, 13, 11, 20, 28, 20, 15, 17, 24, 16, 20, 13, 19, 20, 12, 7, 16, 8, 24, 7, 28, 8, 16, 26, 23, 26, 34, 17, 35, 17)
      .con(14, 4, 'a', 'Reset coolant breaker').con(26, 4, 'a', 'Reset pump breaker').con(36, 13, 'a', 'Reset pylon breaker').con(19, 29, 'b', 'Relight the reactor')
      .en('trooper', 21, 13, 12, 17, 27, 17, 13, 6, 27, 6, 18, 27, 35, 15, 35, 19).en('drone', 24, 20, 15, 9, 22, 25)
      .sp(0, 3, 15, 3, 18, 5, 16).sp(1, 36, 20, 11, 4, 29, 9, 15, 29, 24, 29)
      .pk('health', 6, 15, 33, 20).pk('ammo', 6, 18, 22, 29).pad(10, 9, 24, 24);
    L.player = { x: 4, y: 16 };
  },
  // Tessa Station docking ring: square ring corridor, reactor hub, four corner lounges (also a skirmish map)
  ring(L, sk) {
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
  // Tessa relay spire: promenade, twin halls, atrium, relay chamber (escort route runs south -> north)
  relay(L) {
    L.r(11, 40, 8, 6).r(6, 28, 18, 11).r(8, 18, 2, 9).r(20, 18, 2, 9).r(11, 19, 8, 7).r(6, 8, 18, 9).r(10, 1, 10, 6)
      .d(14, 39, 15, 39, 8, 27, 9, 27, 20, 27, 21, 27, 8, 17, 9, 17, 20, 17, 21, 17, 10, 22, 19, 22, 14, 7, 15, 7).walls()
      .blk(10, 31, 2, 2).blk(18, 31, 2, 2).blk(10, 35, 2, 2).blk(18, 35, 2, 2)
      .win(5, 30, 5, 36).win(24, 30, 24, 36).win(5, 10, 5, 14).win(24, 10, 24, 14).win(11, 0, 18, 0)
      .cr(13, 30, 14, 36, 8, 33, 21, 33, 15, 33, 9, 12, 20, 12, 14, 10, 15, 14, 12, 13, 13, 21, 16, 23)
      .con(15, 1, 'a', 'Open the relay to the Assembly')
      .en('trooper', 12, 33, 17, 30, 8, 22, 21, 22, 14, 22, 10, 10, 19, 10, 14, 12, 13, 4, 17, 4).en('drone', 14, 29, 15, 9, 9, 20).en('brute', 16, 11)
      .sp(0, 12, 42, 17, 42, 14, 44).sp(1, 7, 9, 22, 9, 15, 3)
      .pk('health', 7, 37, 14, 15).pk('ammo', 22, 37, 11, 5).pad(12, 41, 17, 24).en('vip', 15, 43);
    L.player = { x: 14, y: 43 };
  },
  // Kessar IV: open dust yard with prefab blocks, Lattice vault dug into the north ridge (also a skirmish map)
  kessar(L, sk) {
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
  // Orrin drone foundry: dock, armoury, two forge halls and an engine pit
  foundry(L) {
    L.r(2, 13, 6, 6).r(9, 15, 6, 2).r(16, 10, 9, 12).r(26, 11, 6, 2).r(33, 3, 10, 11).r(26, 19, 6, 2).r(33, 17, 10, 11).r(37, 15, 2, 1).r(15, 23, 11, 7)
      .d(8, 15, 8, 16, 15, 15, 15, 16, 25, 11, 25, 12, 32, 11, 32, 12, 25, 19, 25, 20, 32, 19, 32, 20, 37, 14, 38, 14, 37, 16, 38, 16, 19, 22, 20, 22).walls()
      .win(35, 2, 40, 2).win(35, 28, 40, 28).win(43, 5, 43, 11).win(43, 19, 43, 25).win(17, 30, 23, 30).win(1, 14, 1, 17)
      .cr(18, 13, 22, 13, 18, 18, 22, 18, 20, 15, 35, 10, 41, 10, 36, 5, 40, 5, 35, 20, 41, 20, 36, 25, 40, 25, 17, 25, 23, 25, 20, 24)
      .con(38, 7, 'a', 'Plant charge on forge core').con(38, 23, 'a', 'Plant charge on forge core').con(20, 27, 'a', 'Plant charge on forge core')
      .en('trooper', 20, 12, 23, 20, 17, 20, 29, 11, 29, 20, 36, 8, 40, 8, 36, 22, 40, 22, 17, 27, 24, 27).en('brute', 38, 10, 38, 19).en('drone', 20, 17, 38, 4, 38, 26, 21, 26, 28, 12)
      .sp(0, 3, 14, 3, 17, 5, 15).sp(1, 42, 4, 42, 26, 16, 29, 34, 12)
      .pk('health', 17, 11, 24, 24).pk('ammo', 23, 11, 37, 15).pad(23, 16, 34, 26);
    L.player = { x: 4, y: 15 }; L.exit = { x: 3, y: 16 };
  },
  // CSV Halcyon, derelict: airlock, spine, lab/quarters/medbay/cargo, bridge
  halcyon(L) {
    L.r(2, 12, 5, 4).r(8, 12, 28, 4).r(9, 4, 9, 7).r(19, 4, 8, 7).r(9, 17, 8, 7).r(19, 17, 10, 8).r(37, 8, 5, 12)
      .d(7, 13, 7, 14, 12, 11, 13, 11, 22, 11, 23, 11, 12, 16, 13, 16, 23, 16, 24, 16, 36, 13, 36, 14, 18, 7).walls()
      .win(42, 10, 42, 17).win(11, 3, 15, 3).win(21, 3, 25, 3).win(21, 25, 26, 25)
      .cr(14, 12, 20, 15, 27, 12, 32, 15, 13, 8, 15, 6, 21, 6, 24, 8, 25, 5, 11, 20, 14, 21, 21, 19, 22, 19, 25, 21, 21, 22, 38, 11, 38, 16)
      .con(10, 5, 'a', 'Recover science log').con(27, 23, 'a', 'Recover cargo manifest').con(40, 13, 'a', 'Recover captain\'s log')
      .en('drone', 24, 6, 12, 21, 26, 19, 39, 10)
      .sp(0, 4, 12, 4, 15).sp(1, 34, 13, 10, 22, 20, 23, 25, 9, 40, 18, 16, 9)
      .pk('health', 5, 12, 15, 22).pk('ammo', 20, 9, 39, 18).pad(22, 9, 10, 18, 30, 13);
    L.player = { x: 3, y: 13 }; L.exit = { x: 3, y: 14 };
  },
  // Brig-ship Penance: dock, guard hall, cell block, warden's gallery, pod bay
  brig(L) {
    L.r(2, 12, 6, 6).r(9, 11, 10, 8).r(20, 13, 16, 4).r(10, 20, 8, 6).r(37, 9, 5, 12).r(37, 22, 5, 5);
    for (const x of [21, 26, 31]) L.r(x, 7, 4, 5).r(x, 18, 4, 5).d(x + 1, 12, x + 1, 17);
    L.d(8, 14, 8, 15, 19, 14, 19, 15, 36, 14, 36, 15, 13, 19, 14, 19, 39, 21, 40, 21).walls()
      .win(42, 11, 42, 18).win(12, 26, 15, 26).win(1, 13, 1, 16)
      .cr(12, 13, 15, 16, 11, 16, 16, 12, 25, 13, 30, 16, 34, 13, 38, 12, 38, 17, 12, 22, 15, 23)
      .con(23, 7, 'a', 'Open cell').con(33, 7, 'a', 'Open cell').con(28, 22, 'a', 'Open cell')
      .en('trooper', 13, 12, 16, 15, 10, 17, 23, 15, 28, 14, 33, 15, 22, 20, 32, 9, 13, 23).en('brute', 14, 14, 29, 15).en('drone', 17, 13, 26, 15, 34, 14)
      .sp(0, 3, 13, 3, 16, 5, 14).sp(1, 11, 24, 16, 21, 35, 14, 27, 9)
      .pk('health', 11, 21, 27, 20, 38, 24).pk('ammo', 16, 24, 22, 9).pad(32, 20, 17, 17).prop('vrax', 40, 14);
    L.player = { x: 4, y: 15 }; L.exit = { x: 39, y: 25 };
  },
  // Hangar deck with two ready rooms and flanking service corridors (Maw hangar in campaign, flight deck in skirmish)
  deck(L, sk) {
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
  // Maw shard reactors: hub with four cradle chambers on the compass points
  reactors(L) {
    L.r(15, 15, 12, 12).r(20, 9, 2, 5).r(16, 1, 10, 7).r(20, 28, 2, 5).r(16, 34, 10, 7).r(9, 20, 5, 2).r(1, 16, 7, 10).r(28, 20, 5, 2).r(34, 16, 7, 10).r(9, 23, 5, 4)
      .d(20, 14, 21, 14, 20, 8, 21, 8, 20, 27, 21, 27, 20, 33, 21, 33, 14, 20, 14, 21, 8, 20, 8, 21, 27, 20, 27, 21, 33, 20, 33, 21, 14, 24, 14, 25).walls().blk(20, 20, 2, 2)
      .win(18, 0, 23, 0).win(18, 41, 23, 41).win(0, 18, 0, 23).win(41, 18, 41, 23)
      .cr(17, 17, 24, 17, 17, 24, 24, 24, 20, 18, 21, 23, 18, 5, 23, 5, 18, 36, 23, 36, 5, 18, 5, 23, 36, 18, 36, 23)
      .en('core', 20.5, 3, 20.5, 38, 3, 20.5, 38, 20.5)
      .en('trooper', 18, 19, 23, 19, 23, 22, 19, 16, 22, 25, 17, 3, 24, 3, 17, 38, 24, 38, 3, 17, 3, 24, 38, 17, 38, 24)
      .en('brute', 22, 17, 20, 36, 5, 21).en('drone', 20, 6, 21, 35, 6, 20, 35, 21).en('warden', 21, 5, 36, 20)
      .sp(0, 11, 24, 12, 26, 10, 23).sp(1, 20, 10, 20, 31, 11, 20, 30, 21)
      .pk('health', 16, 16, 25, 16).pk('ammo', 25, 25, 16, 26).pad(12, 23, 24, 2);
    L.player = { x: 10, y: 25 }; L.exit = { x: 10, y: 24 };
  },
  // Lattice spire: three switchback tiers and the gate hall
  spire(L) {
    L.r(10, 43, 10, 6).r(4, 33, 22, 9).r(4, 23, 22, 9).r(4, 13, 22, 9).r(9, 3, 12, 9)
      .d(14, 42, 15, 42, 23, 32, 24, 32, 5, 22, 6, 22, 14, 12, 15, 12).walls()
      .blk(9, 36, 2, 2).blk(19, 36, 2, 2).blk(8, 26, 2, 2).blk(14, 26, 2, 2).blk(20, 26, 2, 2).blk(9, 16, 2, 2).blk(19, 16, 2, 2)
      .win(3, 35, 3, 39).win(26, 35, 26, 39).win(3, 25, 3, 29).win(26, 25, 26, 29).win(3, 15, 3, 19).win(26, 15, 26, 19).win(11, 2, 18, 2)
      .cr(7, 38, 14, 35, 15, 39, 22, 38, 6, 28, 11, 29, 17, 25, 23, 29, 6, 15, 13, 18, 16, 15, 23, 18, 11, 7, 18, 7, 14, 9, 15, 9)
      .en('trooper', 8, 35, 21, 35, 15, 37, 6, 40, 22, 24, 16, 29, 10, 24, 6, 30, 7, 19, 12, 14, 18, 20, 23, 14, 10, 9, 19, 9)
      .en('brute', 22, 34, 14, 17, 21, 19).en('drone', 12, 34, 18, 40, 13, 30, 19, 24, 10, 20, 22, 16, 14, 6, 15, 6).en('warden', 7, 25, 12, 5, 17, 5)
      .sp(0, 12, 46, 17, 46, 14, 47).sp(1, 14, 5, 24, 14, 5, 24)
      .pk('health', 11, 44, 24, 40, 25, 20, 10, 10).pk('ammo', 18, 44, 4, 31, 5, 14, 19, 10).pad(5, 34, 24, 30, 10, 4);
    L.player = { x: 14, y: 45 }; L.exit = { x: 14, y: 4 };
  },
  // Crown chamber: pillared arena with an antechamber
  crown(L) {
    L.r(16, 33, 6, 5).r(5, 6, 28, 26).d(18, 32, 19, 32).walls()
      .blk(11, 11, 2, 2).blk(25, 11, 2, 2).blk(11, 25, 2, 2).blk(25, 25, 2, 2).blk(18, 17, 2, 2)
      .win(8, 5, 29, 5).win(4, 9, 4, 28).win(33, 9, 33, 28)
      .cr(8, 9, 29, 9, 8, 28, 29, 28, 15, 22, 22, 22, 15, 13, 22, 13, 18, 26, 19, 26)
      .en('archon', 18.5, 9).sp(0, 17, 35, 20, 35).sp(1, 6, 7, 31, 7, 6, 30, 31, 30)
      .pk('health', 6, 18, 31, 18, 17, 34).pk('ammo', 16, 30, 21, 30, 20, 34).pad(16, 37, 21, 37);
    L.player = { x: 18, y: 36 };
  },
};

const M = 'CAPT. MARROW', O = 'CHIEF OKOYE', T = 'DR. THESSALY', V = 'SGT. TORV', S = 'MERIDIAN', X = 'WARDEN VRAX', A = 'ARCHON SOOL';
const TORV = ['Sgt. Torv', 'torv'], SEC = n => [n, 'officer'];

// One entry per lore.js mission, same order. stages: kill | waves | hold | use | destroy | reach | boss
const DEFS = [
  { gen: 'meridian', size: [46, 30], theme: 'concord', weapons: 2, allies: [TORV, SEC('Ens. Ilyan')],
    intro: [[S, 'Red alert. Boarding pods have breached the shuttle bay and cargo hold on Deck 4.'], [M, 'Lieutenant Vale, the deck is yours. Clear it.']],
    stages: [{ t: 'waves', text: 'Repel the Vharek boarders', waves: [['trooper', 'trooper', 'trooper'], ['trooper', 'trooper', 'trooper', 'drone', 'drone'], ['trooper', 'trooper', 'trooper', 'trooper', 'brute', 'drone']],
      each: [[V, 'Contacts in the shuttle bay. Weapons free!'], [S, 'Second pod on the hull. They brought drones.'], [V, 'Heavy coming through — put everything on it!']] }],
    pads: [['Duty Roster, Deck 4', 'Lt. Aren Vale — chief of security, eleven days aboard. Note from Sgt. Torv: "The new chief checks every locker twice. I like the new chief."'], ['Survey Log', 'Day 31 in the Kessar Drift. Shard density is triple the charts. Dr. Thessaly says the fragments here are still "singing" to one another. Nobody enjoys hearing that.']],
    debrief: 'Deck 4 is clear — but the raiders were never after the crew. Main power just died, and they are cutting toward the ship\'s shard.' },
  { gen: 'engineering', size: [40, 34], theme: 'dark', weapons: 2, allies: [],
    intro: [[O, 'Vale, it\'s Okoye. They tripped three breakers and my reactor is sulking. Reset them, then I can relight her from Control.'], [S, 'Emergency lighting only. I am sorry — I cannot see for you down there.']],
    stages: [{ t: 'use', tag: 'a', text: 'Reset the breakers', reinforce: ['trooper', 'drone'], each: [[O, 'That\'s one. She\'s listening.'], [O, 'Two. Keep going, Lieutenant.'], [O, 'All three! Get to Control on the south side and hit the master.']] },
      { t: 'use', tag: 'b', text: 'Relight the reactor from Control', done: [[O, 'There she is. Hello, you difficult old thing.']] }],
    pads: [['Okoye\'s Maintenance Note', 'Pylon three drifts out of tune every time we pass a big shard. Torvan tuning or not, the Drift pulls at it. It is like the reactor hears something we don\'t.'], ['Vharek Cutting Order', '"Take the shard whole. Leave the crew their lives if they yield; the Warden does not tithe in blood without need." — stamped with the sigil of the Iron Tithe.']],
    debrief: 'The Meridian limps to Tessa Station with her shard intact. Warden Vrax\'s fleet, the Iron Tithe, is right behind her.' },
  { gen: 'ring', size: [40, 40], theme: 'tessa', weapons: 3, allies: [TORV, SEC('Ens. Ilyan'), SEC('Cpl. Hadd')],
    intro: [[M, 'The Iron Tithe is at the docking ring. Civilian shuttles need two and a half minutes. Buy them.'], [V, 'Scatterguns from the station lockers, Lieutenant. For when they get close. They will get close.']],
    stages: [{ t: 'hold', time: 150, cap: 9, pool: ['trooper', 'trooper', 'trooper', 'drone', 'trooper', 'brute', 'drone'], text: 'Hold the docking ring until the shuttles launch',
      done: [[M, 'Last shuttle is away. Well held, all of you.']] }],
    pads: [['Accord Plaque', '"Here forty-one worlds agreed that what fell on all of us belongs to all of us. First the open hand." — Accord of Tessa, 140 years after the Starfall.'], ['Dockmaster\'s Slate', 'Shuttle manifests: 2,300 souls, nine hulls. If the ring falls before launch they never clear the clamps.']],
    debrief: 'The shuttles are away, but the station\'s relay is dark. Dr. Thessaly must reach the spire to warn the Assembly.' },
  { gen: 'relay', size: [30, 48], theme: 'tessa', weapons: 3, allies: [],
    intro: [[T, 'Lieutenant. I walk slowly, and I remember everything. Please keep the first from ending the second.'], [M, 'Get the Doctor to the relay spire. Whatever the raiders wanted, the Assembly has to hear it.']],
    stages: [{ t: 'use', tag: 'a', vip: true, text: 'Escort Dr. Thessaly to the relay chamber', done: [[T, 'It is sent. They were never raiding for shards alone — they are assembling a set. The script calls it a crown.']] }],
    pads: [['Thessaly\'s Notes', 'The raiders took nothing from the Meridian\'s labs except my rubbings of Lattice script. One does not steal a translation unless one already owns the text.'], ['Station Bulletin', 'Assembly session suspended. All Survey vessels within six days of Tessa are recalled. There are four.']],
    debrief: 'The Assembly is warned. Thessaly\'s translation points to a buried Lattice vault on the dust world Kessar IV.' },
  { gen: 'kessar', size: [44, 40], theme: 'kessar', weapons: 4, allies: [TORV, SEC('Ens. Ilyan')],
    intro: [[M, 'Vrax\'s troopers are already digging. The vault is in the north ridge — get the script before they do.'], [T, 'You are issued a lance, Lieutenant. Shard-light. Hold the trigger and be patient; it rewards patience.']],
    stages: [{ t: 'use', tag: 'a', text: 'Reach the vault and take the Lattice script', reinforce: ['trooper', 'trooper', 'brute', 'drone'], done: [[T, 'You have it? Then run. I can read it aboard.']] },
      { t: 'reach', text: 'Return to the landing zone', done: [[V, 'Shuttle\'s hot. Go, go!']] }],
    pads: [['Lattice Fragment', 'Thessaly\'s gloss: "…the ring that was broken may be worn again. Set the scattered lights about the dead sun and the Lattice will remember itself." She has underlined remember three times.'], ['Dig Foreman\'s Slate', 'Warden Vrax orders the vault opened, not looted. "We are not here for trophies. We are here for what was paid for." The Archon\'s courier arrives tomorrow.']],
    debrief: 'The script names the Crown — a ring of shards that could wake the Lattice. Sool is building it, and his drones come from one place.' },
  { gen: 'foundry', size: [46, 32], theme: 'foundry', weapons: 5, allies: [SEC('Ens. Ilyan')],
    intro: [[M, 'Three forge cores, three charges. Plasma launcher is yours for this one — mind the splash.'], [S, 'I will hold the Meridian in the belt\'s shadow. Do not make me wait long.']],
    stages: [{ t: 'use', tag: 'a', text: 'Plant charges on the forge cores', reinforce: ['trooper', 'drone', 'drone'], each: [[S, 'Charge one armed.'], [S, 'Charge two armed.'], [S, 'All charges armed. Timer is running, Lieutenant.']] },
      { t: 'reach', timer: 80, text: 'Get back to the dock before the foundry blows', done: [[M, 'Detonation confirmed. That is every drone line they had.']] }],
    pads: [['Forge Ledger', 'Output this cycle: 4,100 drones. Shards consumed: none. The machines need no shard — which is why the Archon trusts them more than he trusts us.'], ['Foundry Hand\'s Prayer', '"Iron for the orbit, iron for the grief. We built our sky back by hand. Let no one say it was given."']],
    debrief: 'The Foundry is slag. In its nav logs: a nine-year-old distress beacon from the lost survey ship CSV Halcyon, drifting near Ilum.' },
  { gen: 'halcyon', size: [44, 28], theme: 'derelict', weapons: 5, allies: [],
    intro: [[S, 'I knew the Halcyon\'s shipmind. There is nothing answering now. Suit lamp only, Lieutenant.'], [M, 'Three logs: the lab, the cargo hold, the bridge. Find out what she saw.']],
    stages: [{ t: 'use', tag: 'a', text: 'Recover the Halcyon\'s logs', reinforce: ['drone', 'drone', 'drone'], each: [[T, 'The science log… they found the Crown\'s cradle at Ilum. Nine years ago.'], [S, 'Motion on every deck. The drones were left here to keep her quiet.'], [M, 'That is the captain\'s log. Get out of there, Vale.']] },
      { t: 'reach', text: 'Return to the airlock', done: [[S, 'I have you. Welcome back to the light.']] }],
    pads: [['Halcyon Science Log', 'We have found a ring of empty sockets in orbit of Ilum, each the size of a shard. Something was meant to sit here. Something was meant to be worn.'], ['Halcyon Medbay Note', 'Crew are dreaming the same dream: a sky full of lights going out, one at a time, in order.'], ['Captain\'s Last Entry', 'Dominion drones on the hull. They are not boarding. They are waiting for us to stop talking. To whoever reads this: tell the Concord it is a warning, not a gift.']],
    debrief: 'The Halcyon found the Crown first, and was silenced. While you were aboard, the Iron Tithe struck the Meridian — Captain Marrow has been taken.' },
  { gen: 'brig', size: [44, 30], theme: 'brig', weapons: 5, allies: [TORV],
    intro: [[V, 'Three cells lit on the scan. The Captain is in one of them. We open them all.'], [S, 'Lieutenant — someone aboard the Penance just lowered the outer wards for you. I did not do that.']],
    stages: [{ t: 'use', tag: 'a', free: ['Crew. Oran', 'Crew. Sethe', 'Capt. Marrow'], text: 'Free the Meridian\'s crew', reinforce: ['trooper', 'drone'], each: [[V, 'One out. Grab a rifle, crewman.'], [V, 'Two. Keep moving.'], [M, 'Lieutenant Vale. You took your time. …Thank you.']] },
      { t: 'reach', at: 'vrax', text: 'Cross the Warden\'s gallery', done: [[X, 'Stand down. I am not here to stop you.'], [X, 'I read the script too. The Archon calls it a promise. It is a second Starfall.'], [X, 'Take my codes. The Maw will open for them. Go, before I remember my oaths.']] },
      { t: 'reach', text: 'Reach the escape pods' }],
    pads: [['Prisoner Tally', 'Concord crew held: 31. Orders from the Archon: interrogate for shard-tuning. Orders from the Warden, appended by hand: "They will be fed and they will not be touched."'], ['Vrax\'s Private Slate', 'Varkhul burned because the sky broke. He would break it again and call it justice. I have removed my helm once tonight, alone, to see if I could.']],
    debrief: 'Captain Marrow is free, and Warden Vrax has given you the codes to Sool\'s dreadnought, Varkhul\'s Maw.' },
  { gen: 'deck', size: [42, 30], theme: 'maw', weapons: 5, allies: [TORV, SEC('Ens. Ilyan'), SEC('Cpl. Hadd'), SEC('Crew. Oran')],
    intro: [[M, 'Vrax\'s codes held. Strike team, take the hangar — every gun in it.'], [V, 'Eight kilometres of iron and we get the front door. Stay tight on the Lieutenant.']],
    stages: [{ t: 'kill', text: 'Clear the Maw\'s hangar', done: [[V, 'Hangar\'s ours!']] },
      { t: 'use', tag: 'a', text: 'Open the inner blast doors from the far ready room', done: [[M, 'Doors are cycling. Meridian is sending the second wave through behind you.']] }],
    pads: [['Hangar Standing Order', 'By word of Archon Dravak Sool: the Maw sails for Ilum. Wardens who question the course will give up their helms.'], ['Deckhand\'s Scratchings', 'They say the Warden of the Iron Tithe let prisoners walk. They say it quietly.']],
    debrief: 'The hangar is yours. Deep in the Maw, four reactor cradles hold the Crown\'s shards — and the dreadnought is already under way for Ilum.' },
  { gen: 'reactors', size: [42, 42], theme: 'maw', weapons: 5, allies: [TORV, SEC('Capt. Marrow')],
    intro: [[O, 'Four cradles, four shards. Shoot the cradle housings until they overload — the shards will survive. The ship won\'t.'], [A, 'Concord. You come into my house with your open hand. I see what is in the other one.']],
    stages: [{ t: 'destroy', text: 'Overload the four reactor cradles', each: [[O, 'One cradle gone!'], [O, 'Two. She\'s losing trim.'], [O, 'Three. One more, Vale!'], [S, 'All cradles overloaded. The Maw is breaking up.']] },
      { t: 'reach', timer: 90, text: 'Get back to the breach point', done: [[M, 'We are clear. But Sool launched before the end — he has the last shards.']] }],
    pads: [['Cradle Tuning Log', 'The shards strain toward Ilum like iron to a lodestone. The cradles do not hold them. They only slow them.'], ['Sool\'s Address to the Maw', '"I was a child on the last barge off Varkhul. I watched the sky finish what it started. I have never forgiven it. Tonight I will make it answer."']],
    debrief: 'The Maw is dying, but Archon Sool has fled to the Lattice spire at Ilum with the last shards of the Crown.' },
  { gen: 'spire', size: [30, 50], theme: 'lattice', weapons: 5, allies: [TORV, SEC('Ens. Ilyan')],
    intro: [[T, 'This place was built by the ones who made the Lattice. The script on the walls is counting down.'], [M, 'Everything Sool has left is between you and the control chamber. Go through it.']],
    stages: [{ t: 'reach', text: 'Fight up the spire to the Crown chamber gate', done: [[V, 'Gate\'s open. Lieutenant — this one is yours. We hold the door.']] }],
    pads: [['Wall Script, First Tier', 'Thessaly: "It says: we made a net to hold a star, and the star was patient."'], ['Wall Script, Second Tier', '"…and when the net broke we asked those who came after to leave it broken."'], ['Vharek Field Slate', 'The Archon went up alone with the shards. He told the Wardens to hold the tiers until the sky changes.']],
    debrief: 'The gate is open. Beyond it, Archon Dravak Sool is setting the last shard into the Crown.' },
  { gen: 'crown', size: [38, 40], theme: 'lattice', weapons: 5, allies: [],
    intro: [[M, 'First the open hand, Lieutenant. Offer it. Then do what you must.'], [A, 'Lieutenant Vale. You may kneel, or you may watch. The sky owes my people a night.']],
    stages: [{ t: 'boss', text: 'Stop Archon Dravak Sool',
      phases: [{ at: .66, adds: ['drone', 'drone', 'drone', 'trooper'], say: [[A, 'You think iron is all I brought? The Foundry was not my only forge.']] }, { at: .33, adds: ['warden', 'warden', 'drone', 'drone'], say: [[A, 'Then burn with it! Wardens — to me!'], [T, 'The Crown is waking, Lieutenant. End it now.']] }],
      done: [[A, 'I only wanted… the sky… to answer.'], [M, 'It is over. Bring the shards home, Lieutenant. All of us will hold them.']] }],
    pads: [['Wall Script, Crown Chamber', '"Here is the crown. We set it down. Do not take it up."'], ['Sool\'s Helm-Record', 'If I fail, let it be written that I did not do this for conquest. I did it because no one else would grieve us properly.']],
    debrief: 'The Crown is dark and the shards are in Concord keeping. Warden Vrax has asked the Assembly at Tessa for terms. First the open hand.' },
];

export const CAMPAIGN_DEFS = MISSIONS.map((m, i) => ({ ...m, ...DEFS[i], index: i }));
export const MAP_DEFS = [
  { id: 'deck', name: 'Meridian Flight Deck', gen: 'deck', size: [42, 30], theme: 'concord' },
  { id: 'ring', name: 'Tessa Docking Ring', gen: 'ring', size: [40, 40], theme: 'tessa' },
  { id: 'yard', name: 'Kessar Dust Yard', gen: 'kessar', size: [44, 40], theme: 'kessar' },
];

export function buildLevel(def, skirmish) {
  const L = new Level(def.size[0], def.size[1], def.theme);
  G[def.gen](L, skirmish);
  if (skirmish) { L.player = L.spawns[0][0]; L.exit = null; }
  return L.validate(def.name);
}

export function selfCheck() {
  if (CAMPAIGN_DEFS.length !== 12) throw new Error('need 12 missions');
  for (const d of CAMPAIGN_DEFS) { const L = buildLevel(d, false);
    if (L.pads.length !== d.pads.length) throw new Error(d.name + ': pad count ' + L.pads.length + ' vs texts ' + d.pads.length);
    for (const s of d.stages) { if (s.t === 'use' && !L.consoles.some(c => c.tag === s.tag)) throw new Error(d.name + ': no console for tag ' + s.tag);
      if (s.t === 'reach' && !s.at && !L.exit) throw new Error(d.name + ': reach without exit'); }
    console.log(`ok ${d.index + 1} ${d.name} (${L.w}x${L.h}) ents=${L.ents.length} consoles=${L.consoles.length}`); }
  for (const d of MAP_DEFS) { buildLevel(d, true); console.log('ok map ' + d.id); }
}
