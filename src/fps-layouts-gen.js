// Geometry helpers for room-graph campaign layouts: corridors, doors, windows, cover dressing. Pure data, no three.js.
// Tile ids mirror fps-levels.js (not imported: that module imports the layouts).
const FLOOR = 1, WALL = 2, WINDOW = 3, CRATE = 4, DOOR = 5;
import { mulberry } from './util.js'; export { mulberry };
export const mirrorOf = (sym, W, H) => ([x, y]) => sym === 'x' ? [W - 1 - x, y] : [W - 1 - x, H - 1 - y]; // cell mirror of a `sym` arena
export const area = (spec, name) => { const r = spec.rooms.find(r => r.name === name); if (!r) throw new Error('Unknown campaign area ' + name); return r; };
export const centre = r => [r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2)];
export const corners = r => [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]];

function styleOf(spec, r) {
  if (spec.styles?.[r.name]) return spec.styles[r.name];
  const m = Math.min(r.w, r.h), a = r.w * r.h;
  if (r.outside) return a > 150 ? 'scatter' : 'sparse';
  if (m <= 4) return 'none';
  if (m <= 8) return 'hall';
  if (/cargo|stacks|hold|records|market|farm|barracks|office|ready/.test(r.name)) return 'maze';
  if (/bay|hangar|hall|floor|chamber|assembly|reactor|atrium|gate|tier|forge|bridge|camp|works|control|quarters|lab|gallery|spine/.test(r.name)) return a >= 380 ? 'pillars' : 'crates';
  return a >= 180 ? 'crates' : 'sparse';
}

// Cover inside one room. The centre cross (where corridors arrive) and a 2-cell margin (spawn corners) stay clear.
function dress(L, r, style, rng) {
  const [mx, my] = centre(r), band = (x, y, w = 1, h = 1) => x + w > mx - 1 && x < mx + 2 && y + h > my - 1 && y < my + 2;
  const ok = (x, y, w = 1, h = 1, gap = 1) => {
    if (x < r.x + 2 || y < r.y + 2 || x + w > r.x + r.w - 2 || y + h > r.y + r.h - 2) return false;
    for (let j = y - gap; j < y + h + gap; j++) for (let i = x - gap; i < x + w + gap; i++) if (L.get(i, j) !== FLOOR) return false;
    return true;
  };
  const crate = (x, y) => { if (ok(x, y, 1, 1, 0) && !band(x, y)) L.set(x, y, CRATE); };
  const rock = (x, y, w, h) => { if (ok(x, y, w, h) && !band(x, y, w, h)) L.blk(x, y, w, h); };
  const wide = r.w >= r.h, a = r.w * r.h;
  if (style === 'pillars') for (let y = r.y + 4; y < r.y + r.h - 5; y += 8) for (let x = r.x + 4; x < r.x + r.w - 5; x += 9) { rock(x, y, 2, 2); if (rng() < .5) crate(x + 4 + Math.floor(rng() * 2), y + 1); }
  else if (style === 'maze') {
    for (let k = 4; k < (wide ? r.h : r.w) - 4; k += 4) for (let t = 3; t < (wide ? r.w : r.h) - 3; t++) { if ((t + k * 3) % 11 < 3) continue; wide ? crate(r.x + t, r.y + k) : crate(r.x + k, r.y + t); }
  } else if (style === 'lanes') {
    for (let k = 5; k < (wide ? r.h : r.w) - 4; k += 6) for (let t = 3; t < (wide ? r.w : r.h) - 3; t++) { if ((t + k) % 10 < 3) continue; wide ? crate(r.x + t, r.y + k) : crate(r.x + k, r.y + t); }
  } else if (style === 'crates') {
    for (let n = 0; n < a / 20; n++) { const x = r.x + 3 + Math.floor(rng() * (r.w - 6)), y = r.y + 3 + Math.floor(rng() * (r.h - 6)), w = 1 + Math.floor(rng() * 3), h = 1 + (rng() < .4 ? 1 : 0);
      if (ok(x, y, w, h) && !band(x, y, w, h)) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) L.set(x + i, y + j, CRATE); }
  } else if (style === 'scatter') {
    for (let n = 0; n < a / 130; n++) rock(r.x + 3 + Math.floor(rng() * (r.w - 7)), r.y + 3 + Math.floor(rng() * (r.h - 7)), 2 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 2));
    for (let n = 0; n < a / 50; n++) { const x = r.x + 3 + Math.floor(rng() * (r.w - 6)), y = r.y + 3 + Math.floor(rng() * (r.h - 6)); if (ok(x, y, 2, 1)) { crate(x, y); crate(x + 1, y); } }
  } else if (style === 'hall') {
    // staggered cover along both walls, plus a free-standing pillar in the middle of wider halls
    for (let t = 4, s = 0; t < (wide ? r.w : r.h) - 4; t += 5, s ^= 1) {
      const lo = 2, hi = (wide ? r.h : r.w) - 3, side = s ? lo : hi;
      for (const d of [0, 1]) wide ? crate(r.x + t + d, r.y + side) : crate(r.x + side, r.y + t + d);
      if ((wide ? r.h : r.w) >= 7 && t % 15 === 4) wide ? rock(r.x + t + 2, r.y + Math.floor(r.h / 2) + (s ? 1 : -2), 1, 2) : rock(r.x + Math.floor(r.w / 2) + (s ? 1 : -2), r.y + t + 2, 2, 1);
    }
  } else if (style === 'sparse') for (const [x, y] of [[r.x + 3, r.y + 3], [r.x + r.w - 4, r.y + r.h - 4]]) crate(x, y);
}

// Carve a room graph: corridors first (so room flags win), rooms, cover, doors on indoor links, walls, windows, glass.
// Arena-only extras (all optional): `sym` 'x'|'p' adds a mirrored copy of floors/blocks/paths/pieces/slag/doors (mirror in x, or point reflection) so both teams are fair;
// `floors` unlabelled floor rects [x,y,w,h,out]; `paths` winding corridors [width, out, x0,y0, x1,y1, ...] (diagonals step); `doors` [[x,y]]; `pieces` [[kind,x,y,w,h]] solid scenery (tile LM);
// `slag` [[x,y,w,h]] impassable low strips (tile CRATE, shots pass over: slag trench); `thinLights` [room] halves that room's ceiling fixtures; `rail` turns the map's outer wall ring into WINDOW; `scenery` = look id for fps-scenery.js.
export function geometry(L, spec, index = 0, windows = false) {
  const rng = mulberry(index * 7919 + 13), sym = spec.sym, W = L.w, H = L.h;
  const mr = ([x, y, w, h, ...e]) => sym === 'x' ? [W - x - w, y, w, h, ...e] : [W - x - w, H - y - h, w, h, ...e], both = a => (a || []).flatMap(r => sym ? [r, mr(r)] : [r]);
  const mp = mirrorOf(sym, W, H);
  L.areas = spec.rooms;
  const links = [];
  for (const key of spec.links) {
    const [an, bn] = key.split('-'), A = area(spec, an), B = area(spec, bn), a = centre(A), b = centre(B), bend = spec.bends?.[key];
    const pts = bend !== undefined ? [a, [bend, a[1]], [bend, b[1]], b] : [a, [b[0], a[1]], b], out = A.outside && B.outside, cl = [];
    for (let k = 0; k + 1 < pts.length; k++) {
      const [x, y] = pts[k], [xx, yy] = pts[k + 1], dx = Math.sign(xx - x), dy = Math.sign(yy - y);
      L.r(Math.min(x, xx) - 1, Math.min(y, yy) - 1, Math.abs(xx - x) + 3, Math.abs(yy - y) + 3, out);
      for (let cx = x, cy = y; ; cx += dx, cy += dy) { const l = cl[cl.length - 1]; if (!l || l[0] !== cx || l[1] !== cy) cl.push([cx, cy]); if (cx === xx && cy === yy) break; }
    }
    links.push({ A, B, cl, key, out });
  }
  for (const [x, y, w, h, o] of both(spec.floors)) L.r(x, y, w, h, o);
  for (const [w, o, ...pt] of spec.paths || []) for (let k = 0; k + 3 < pt.length; k += 2) { const [x, y, xx, yy] = pt.slice(k, k + 4), n = Math.max(Math.abs(xx - x), Math.abs(yy - y)) || 1;
    for (let t = 0; t <= n; t++) for (const r of both([[Math.round(x + (xx - x) * t / n) - (w >> 1), Math.round(y + (yy - y) * t / n) - (w >> 1), w, w, o]])) L.r(...r); } /* mirrored per rect (not per centre line): even widths stay exact */
  for (const r of spec.rooms) L.r(r.x, r.y, r.w, r.h, r.outside);
  for (const n of spec.thinLights || []) { /* big indoor halls: keep every other ceiling fixture (checkerboard) to hold the triangle budget */
    const r = area(spec, n), ny = Math.max(1, Math.round(r.h / 5)); let k = 0;
    L.lights = L.lights.filter(l => !(l.x >= r.x && l.x < r.x + r.w && l.y >= r.y && l.y < r.y + r.h) || ((Math.floor(k / ny) + k++ % ny) % 2 === 0)); }
  for (const r of spec.rooms) dress(L, r, styleOf(spec, r), rng);
  if (sym) for (let i = 0; i < W * H; i++) { /* cover is random per room: the first half (raster order) wins and is copied onto the other */
    const [a, b] = mp([i % W, (i / W) | 0]), j = a + b * W, o = L.t[i], q = L.t[j];
    if (j > i && (o === FLOOR || o === CRATE || o === WALL) && (q === FLOOR || q === CRATE || q === WALL)) L.t[j] = o; }
  for (const b of both(spec.blocks)) L.blk(...b);
  L.pieces = [];
  for (const [kind, ...r] of (spec.pieces || []).map(p => [p[0], p.slice(1)]).flatMap(([k, r]) => (sym && mr(r).join() !== r.join() ? [r, mr(r)] : [r]).map(q => [k, ...q]))) { const [x, y, w, h] = r;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (L.get(i, j) === FLOOR) L.set(i, j, 7); /* LM: solid scenery tile (fps-levels.js) */
    L.pieces.push({ kind, x, y, w, h }); }
  for (const [x, y] of (spec.doors || []).flatMap(p => sym ? [p, mp(p)] : [p])) L.d(x, y);
  // doors across indoor corridors where they leave a room: sight-blocking chokepoints
  const inRoom = ([x, y]) => spec.rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  if (!spec.noDoors) for (const lk of links) {
    if (lk.A.outside || lk.B.outside) continue;
    const idx = lk.cl.map((c, k) => inRoom(c) ? -1 : k).filter(k => k >= 0);
    if (idx.length < 6) continue;
    for (const k of [idx[0] + 1, idx[idx.length - 1] - 1]) {
      const p = lk.cl[k - 1], c = lk.cl[k], n = lk.cl[k + 1]; if (!p || !n || p[0] - c[0] !== c[0] - n[0] || p[1] - c[1] !== c[1] - n[1]) continue;
      const horiz = p[1] === c[1]; for (const o of [-1, 0, 1]) { const x = c[0] + (horiz ? 0 : o), y = c[1] + (horiz ? o : 0); if (L.get(x, y) === FLOOR) L.d(x, y); }
    }
  }
  L.walls();
  // wall cells beside open-air floor are open-air too (cliffs, not bulkheads)
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (L.t[x + y * L.w] === WALL) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.get(x + i, y + j) === FLOOR && L.out[x + i + (y + j) * L.w]) { L.out[x + y * L.w] = 1; break; }
  if (spec.rail) for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (L.get(x, y) === WALL && L.out[x + y * L.w] && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([i, j]) => L.get(x + i, y + j) === 0)) L.set(x, y, WINDOW);
  L.slag = []; /* CRATE tiles: block walking, shots pass over the 1.3 m lip (fps-scenery.js draws a lip + glow) */
  for (const [x, y, w, h] of both(spec.slag)) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (L.get(i, j) === FLOOR) { L.set(i, j, CRATE); L.slag.push([i, j]); }
  L.scenery = spec.scenery || null;
  if (windows) for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
    if (L.get(x, y) !== WALL || (x + y) % 8 >= 4) continue;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.open(x + i, y + j) && !L.out[x + i + (y + j) * L.w] && L.get(x - i, y - j) === 0) { L.set(x, y, WINDOW); break; }
  }
  for (const [x, y, xx, yy] of spec.glass || []) for (let j = y; j <= yy; j++) for (let k = x; k <= xx; k++) if (L.get(k, j) === WALL) L.set(k, j, WINDOW);
  L.landmarks = (spec.landmarks || []).map(([kind, x, y]) => ({ kind, x, y }));
  L.links = links;
  return links;
}
