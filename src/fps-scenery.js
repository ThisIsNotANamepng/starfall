// EXPORTS (fps-scenery.js): buildScenery(L, th, ctx) -> { group, tris }. Called from buildWorld (fps-world.js) only when the level has L.scenery (skirmish arenas, set by the arena spec).
// Visual-only looks for open-air arenas, gated by id so campaign missions and the older maps are untouched (the tile grid is never changed here):
//   'rock'  (crater): WALL cells that touch open air become basalt outcrops (faceted rocks), crates become boulders, WINDOW cells (slag trenches) glow;
//   'city'  (geneva): open-air WALL cells become 6.4 m limestone building facades (windows, shopfronts, cornice), plus street lamps and planters on the building faces;
//   'apron' (anchor): open-air WALL cells become stacked freight containers, WINDOW cells (the apron edge) become railings on a kerb;
//   'dock'  (copernicus, maw): nothing but the pieces below.
// L.pieces = [{kind, x, y, w, h}] (cells, tile LM underneath so what is seen is what collides): wreck, fountain, tree, tether, gantry (pairs with the same y get a crane girder), hull, core.
// Mutates ctx.cells (the walls/crates/windows it draws itself are removed) and ctx.faces (open-air faces lose their baseboard/cornice kit). Everything is hash-seeded, no Math.random in geometry.
import * as THREE from 'three';
import { merge, T, B, Cy, pbrMat, pbrTex } from './fps-world.js';
import { CELL, WALL_H } from './fps-levels.js';

const O = new THREE.Object3D();
const sn = (x, y, z, s) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s * 5.31) * 43758.5453; return v - Math.floor(v); };
const b = (w, h, d, x, y, z, c, ro = .6, me = .2, ry = 0, rz = 0) => [B(w, h, d), T(x, y, z, 0, ry, rz), c, ro, me];
const cy = (r1, r2, h, x, y, z, c, ro = .6, me = .2, seg = 16) => [Cy(r1, r2, h, seg), T(x, y, z), c, ro, me];
const glow = (c, k) => new THREE.Color(c).multiplyScalar(k);

function instances(group, geo, mat, list, cast = true) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true;
  list.forEach((o, i) => { O.position.set(o.x, o.y || 0, o.z); O.rotation.set(0, o.ry || 0, 0); O.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); if (o.c) m.setColorAt(i, o.c); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; group.add(m); return m;
}
const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

// ---- rocks: icosphere with value-noise crags, one colour per facet, darker at the foot
function rockGeo(seed, base) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = sn(Math.round(v.x * 3), Math.round(v.y * 3), Math.round(v.z * 3), seed) * .5 + sn(Math.round(v.x * 7), Math.round(v.y * 7), Math.round(v.z * 7), seed + 3) * .5; v.multiplyScalar(.84 + n * .34); if (v.y < -.55) v.y = -.55; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  const m = merge([[g, null, 0xffffff, .9, .05]]), c = m.attributes.color, q = m.attributes.position, col = new THREE.Color(base);
  for (let i = 0; i < c.count; i += 3) { const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, f = (.5 + .5 * Math.max(0, Math.min(1, (y + .6) / 1.5))) * (.78 + .44 * sn(i, seed, 1, 2)); for (let k = 0; k < 3; k++) c.setXYZ(i + k, col.r * f, col.g * f, col.b * f); }
  return m;
}

// ---- textures
const hex = n => '#' + n.toString(16).padStart(6, '0');
function facadeTex(th, v) { // 2 m x 6.4 m: plinth, ground floor (door / shopfront / rustication), string course, two window floors, cornice
  const stone = ['#d8d0bd', '#cfc7b4', '#d9c9a6'][v];
  return pbrTex(256, 800, stone, .88, 0, P => {
    P.r(0, .93, 1, .07, '#5e5a52', 140, .8, 0); P.r(0, .655, 1, .02, '#b4ab96', 175, .85, 0); P.r(0, .33, 1, .014, '#b4ab96', 175, .85, 0); P.r(0, 0, 1, .075, '#c4bba5', 180, .85, 0); P.r(0, .075, 1, .012, 'rgba(0,0,0,.28)', 60);
    for (let k = 0; k < 7; k++) P.r(0, .1 * k + .93 - .93, 1, .002, 'rgba(0,0,0,.07)', 120);
    const win = (x, y, w, h, shut) => { P.r(x - .035, y - .012, w + .07, h + .028, '#ece6d6', 190, .8, 0); P.r(x, y, w, h, '#16222f', 90, .08, .7); P.r(x + w / 2 - .006, y, .012, h, '#ece6d6', 170, .8, 0); P.r(x, y + h * .4, w, .008, '#ece6d6', 170, .8, 0);
      P.r(x - .05, y + h + .016, w + .1, .018, '#9d9582', 190, .85, 0); if (shut) { P.r(x - .13, y, .11, h, '#6b7a68', 150, .7, 0); P.r(x + w + .02, y, .11, h, '#6b7a68', 150, .7, 0); } };
    win(.3, .39, .4, .2, v === 1); win(.31, .125, .38, .16, v === 1);
    if (v === 0) { P.r(.24, .7, .52, .23, '#c9c0aa', 170, .85, 0); P.r(.29, .74, .42, .19, '#3a2a1f', 130, .5, .1); P.r(.495, .74, .01, .19, '#c9a227', 160, .4, .9); P.r(.34, .83, .05, .02, '#c9a227', 160, .4, .9); P.r(.6, .83, .05, .02, '#c9a227', 160, .4, .9); }
    else if (v === 1) { P.r(.12, .72, .76, .17, '#16222f', 90, .08, .7); P.r(.12, .72, .76, .018, '#7a1f1f', 150, .8, 0); P.r(.12, .886, .76, .012, '#ece6d6', 170); for (let i = 1; i < 4; i++) P.r(.12 + i * .19, .72, .008, .17, '#ece6d6', 170); }
    else { for (let j = 0; j < 4; j++) P.r(0, .7 + j * .06, 1, .004, 'rgba(0,0,0,.18)', 90); P.r(.42, .74, .16, .14, '#8a8372', 150, .8, 0); P.r(.45, .77, .1, .08, '#16222f', 90, .1, .6); }
    for (const x of [0, .94]) P.r(x, .075, .06, .855, 'rgba(255,255,255,.13)', 175, .85, 0);
    P.streaks(14, 'rgba(60,52,40,.3)', 0, .08, 1, .8); P.scuffs(40, 0, .7, 1, .3); P.chips(8, 0, .9, 1, .1);
  }, { grime: .42, rough: .5, bump: 3 });
}
function containerTex(col, v) { // two stacked 2 m containers: corrugation, corner frames, door bars, stencil
  const R = (() => { let s = 11 + v * 53; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  return pbrTex(256, 512, col, .55, .55, P => {
    for (const y0 of [0, .5]) { const c2 = y0 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.08)';
      P.r(0, y0, 1, .5, c2, 150, .5, .6); for (let i = 0; i < 16; i++) { P.r(i / 16, y0 + .04, .03, .42, 'rgba(0,0,0,.3)', 70, .7, .5); P.r(i / 16 + .03, y0 + .04, .032, .42, 'rgba(255,255,255,.1)', 190, .5, .6); }
      P.r(0, y0, 1, .04, '#262a2e', 140, .6, .8); P.r(0, y0 + .46, 1, .04, '#262a2e', 140, .6, .8); P.r(0, y0, .05, .5, '#262a2e', 140, .6, .8); P.r(.95, y0, .05, .5, '#262a2e', 140, .6, .8);
      for (const x of [.3, .42, .54, .66]) P.r(x, y0 + .06, .02, .38, '#8d9399', 170, .3, 1); P.text('QTO' + (1000 + R() * 8999 | 0), .08, y0 + .07, 20, 'rgba(240,240,235,.8)'); P.r(.08, y0 + .14, .18, .012, 'rgba(240,240,235,.6)'); }
    P.r(0, .5, 1, .008, 'rgba(0,0,0,.6)', 30, .9, 0); P.streaks(16, 'rgba(110,60,28,.4)'); P.scuffs(60); P.chips(24);
  }, { grime: .4, rough: .5, bump: 3.5 });
}
const stdT = t => new THREE.MeshStandardMaterial({ ...t, roughness: 1, metalness: 1 });

// ---- pieces (merge parts); `gl` = emissive parts [geo, matrix, Color]
const PIECES = {
  wreck: () => ({ p: [b(10, 2.2, 4, 0, 1.3, 0, 0x4b4045, .6, .5, .25, .1), [new THREE.ConeGeometry(1.9, 4.5, 7), T(6.6, 1.1, .6, 0, .25, -Math.PI / 2 + .1), 0x54484c, .6, .5], b(3.2, 1.5, 3, -5.8, 1.9, -.9, 0x3a3236, .7, .5, .5, -.15),
      ...[-3.5, -1.2, 1.4, 3.8].map((x, i) => b(.3, 2.6 + i % 2, .3, x, 3.0, i % 2 ? 1.5 : -1.5, 0x5a4d50, .6, .6, 0, (i - 1.5) * .12)), b(2.2, .3, 1.4, 2, .2, 3.4, 0x1c1819, .7, .5, .5), b(1.4, .3, 1, -2.4, .2, -3.2, 0x1c1819, .7, .5, 1.2)],
    gl: [[B(8, .14, .12), T(0, 1.6, 2.05, 0, .25), glow(0xff3a14, 2.6)], [B(.14, .8, .14), T(-4.5, 2.5, -2, 0, .5), glow(0xff3a14, 2.4)]] }),
  fountain: () => ({ p: [cy(3.7, 3.7, .7, 0, .35, 0, 0xcfc8b8, .85, 0, 28), cy(3.3, 3.3, .06, 0, .66, 0, 0x4d83a2, .08, .5, 28), cy(1.1, 1.4, 1.5, 0, 1.4, 0, 0xc8c0ad, .85, 0, 18), cy(2, .9, .4, 0, 2.2, 0, 0xcfc8b8, .85, 0, 20), cy(1.8, 1.8, .05, 0, 2.42, 0, 0x4d83a2, .08, .5, 20),
      cy(.22, .34, 1.4, 0, 3.1, 0, 0xc8c0ad, .85, 0, 12), cy(.8, .4, .3, 0, 3.85, 0, 0xcfc8b8, .85, 0, 14), [new THREE.SphereGeometry(.28, 12, 8), T(0, 4.1, 0), 0xd7cfb8, .7, 0]], gl: [] }),
  tree: () => ({ p: [cy(.14, .24, 2.7, 0, 1.35, 0, 0x4a3828, .95, 0, 8), ...[[0, 3.3, 0, 1.15], [.55, 2.9, .3, .85], [-.5, 3.0, -.35, .9], [.1, 3.9, -.2, .75]].map(([x, y, z, r], i) => [new THREE.IcosahedronGeometry(r, 1), T(x, y, z, i, i * 2, 0), [0x44663a, 0x56763f, 0x3a5833, 0x62803f][i], .9, 0]), cy(.55, .65, .2, 0, .1, 0, 0x6e675a, .9, 0, 10)], gl: [] }),
  tether: () => ({ p: [cy(5.7, 5.9, 2.4, 0, 1.2, 0, 0x6c6d6e, .7, .4, 28), cy(5.9, 5.9, .35, 0, 2.55, 0, 0xe8b81a, .6, .2, 28), cy(3.3, 3.5, 140, 0, 72, 0, 0xb4b5b0, .45, .5, 24),
      ...[0, 1, 2, 3].map(i => b(.7, 140, .7, Math.cos(i * Math.PI / 2 + .785) * 3.7, 72, Math.sin(i * Math.PI / 2 + .785) * 3.7, 0x44484d, .4, .8)),
      ...Array.from({ length: 13 }, (_, i) => cy(3.9, 3.9, .5, 0, 5 + i * 10.5, 0, i % 4 ? 0x6c6d6e : 0xe8b81a, .5, .6, 24)), ...[0, 1, 2, 3].map(i => b(1.4, 2.2, 1.4, Math.cos(i * Math.PI / 2) * 4.6, 1.5, Math.sin(i * Math.PI / 2) * 4.6, 0x44484d, .6, .6))],
    gl: [[Cy(5.95, 5.95, .1, 28), T(0, 2.2, 0), glow(0xffc01a, 2.2)], [Cy(3.55, 3.55, .12, 24), T(0, 20, 0), glow(0xff5a1f, 2.4)], [Cy(3.55, 3.55, .12, 24), T(0, 60, 0), glow(0xff5a1f, 2.4)]] }),
  hull: () => { const p = [], R0 = 4.7, S = .78; // a hull under construction: keel, arch ribs, plated aft and bow sections
    p.push(b(31, .8, 2.4, 0, .4, 0, 0x3b4046, .6, .7), b(31, .25, 9.4, 0, .15, 0, 0x2a2e33, .7, .6));
    for (let i = 0; i < 14; i++) { const g = new THREE.TorusGeometry(R0 * (i > 10 ? 1 - (i - 10) * .12 : 1), .13, 6, 18, Math.PI); g.rotateY(Math.PI / 2); g.scale(1, S, 1); p.push([g, T(-14.9 + i * 2.3, .1, 0), 0xa9aeb4, .45, .85]); }
    for (const [x0, x1, r0, r1] of [[-15, -8, R0, R0], [-8, -6, R0, R0 * .98], [8.6, 14.5, R0 * .86, R0 * .3]]) { const g = new THREE.CylinderGeometry(r0 + .08, r1 + .08, x1 - x0, 20, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.scale(1, S, 1); p.push([g, T((x0 + x1) / 2, .1, 0), 0x8c9298, .5, .75]); }
    for (const x of [-12, -4, 4, 12]) for (const z of [-6.2, 6.2]) p.push(b(1.2, 1.3, 1.8, x, .65, z, 0x32363c, .6, .7), b(1.3, .12, 1.9, x, 1.3, z, 0xe8b81a, .6, .3));
    for (const z of [-10.8, 10.8]) p.push(b(34, .3, .5, 0, .15, z, 0x2a2e33, .7, .6));
    return { p, gl: [...[-10.8, 10.8].map(z => [B(33, .06, .12), T(0, .32, z), glow(0xff9a1a, 2.6)]), [B(.3, .2, 2.2), T(15.8, .5, 0), glow(0xff9a1a, 2.2)]] }; },
  core: () => ({ p: [cy(3.6, 3.9, .5, 0, .25, 0, 0x2e2630, .5, .6, 20), cy(2.5, 2.7, .3, 0, .65, 0, 0x413647, .4, .7, 20), ...[0, 1, 2, 3].map(i => b(.5, 3.7, .5, Math.cos(i * Math.PI / 2 + .785) * 3.1, 2.1, Math.sin(i * Math.PI / 2 + .785) * 3.1, 0x2e2630, .5, .7)), cy(3.4, 3.4, .25, 0, 3.7, 0, 0x2e2630, .5, .7, 20)],
    gl: [...[[0, 3.1, 0, .85, 3.2], [.9, 2.3, .5, .5, 2.2], [-.8, 2.4, -.4, .55, 2.3], [.2, 2.2, -.95, .45, 1.9], [-.5, 2.1, .9, .45, 1.8]].map(([x, y, z, r, h], i) => [new THREE.ConeGeometry(r, h, 6), T(x, y, z, (i % 3 - 1) * .08, i, (i % 2 - .5) * .12), glow(0xb030ff, 1.1)]), [Cy(2.6, 2.6, .08, 20), T(0, .85, 0), glow(0xb030ff, 1.0)]] }),
};
const GANTRY_H = 7.4;
const gantryLeg = () => { const p = [], c = 0xe8b81a; for (const [x, z] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) p.push(b(.3, GANTRY_H, .3, x, GANTRY_H / 2, z, c, .5, .4)); for (let k = 0; k < 4; k++) for (const [a, ry] of [[-.7, 0], [.7, 0]]) p.push([B(.1, 1.8, .1), T(a, 1 + k * 1.8, 0, 0, 0, k % 2 ? .7 : -.7), 0x44484d, .5, .6]);
  p.push(b(2.2, .3, 2.2, 0, .15, 0, 0x44484d, .7, .5), b(2.2, .5, 1.2, 0, GANTRY_H - .1, 0, 0x32363c, .5, .7)); return { p, gl: [] }; };

export function buildScenery(L, th, ctx) {
  const { cells, faces, cx, hash, cellLight, wallLight } = ctx, W = L.w, g = new THREE.Group(); let nt = 0;
  const kind = L.scenery, isOut = ([x, y]) => L.out[x + y * W];
  const takeOut = () => { const out = []; for (const v of cells.wall.keys()) { out.push(...cells.wall[v].filter(isOut)); cells.wall[v] = cells.wall[v].filter(c => !isOut(c)); } return out; };
  if (kind === 'rock' || kind === 'city' || kind === 'apron') for (let i = faces.length - 1; i >= 0; i--) if (faces[i].out) { if (kind === 'city' && hash(faces[i].x * 3 + faces[i].i, faces[i].y * 5 + faces[i].j) % 6 === 0 && L.get(faces[i].x, faces[i].y) === 1) (ctx.street ||= []).push(faces[i]); faces.splice(i, 1); }
  if (kind === 'rock') {
    const bases = [0x6e5d52, 0x7d6a5d, 0x65564f], geos = bases.map((c, i) => rockGeo(i * 7 + 1, c)), mat = pbrMat({ flatShading: true, envMapIntensity: .5 }), walls = takeOut(), by = [[], [], []];
    for (const [x, y] of walls) { const h = hash(x, y); by[h % 3].push({ x: cx(x) + ((h >> 4) % 5 - 2) * .06, y: .9, z: cx(y), ry: (h >> 7) % 8 * .79, sx: 1.12 + (h % 7) * .02, sz: 1.12 + ((h >> 3) % 7) * .02, sy: 3.1 + ((h >> 9) % 6) * .26, c: wallLight(x, y).clone() }); }
    by.forEach((l, i) => instances(g, geos[i], mat, l)); nt += walls.length * tris(geos[0]);
    instances(g, merge([[B(CELL, 2.3, CELL), null, 0x5e5048, .95, 0]]), pbrMat({ envMapIntensity: .3 }), walls.map(([x, y]) => ({ x: cx(x), y: 1.15, z: cx(y), c: wallLight(x, y).clone() })));
    const boul = cells.crate.splice(0); instances(g, geos[1], mat, boul.map(([x, y]) => { const h = hash(x, y); return { x: cx(x), y: .22, z: cx(y), ry: h % 8, sx: .96, sz: .96, sy: .95 + (h % 3) * .08, c: cellLight(x, y).clone() }; })); nt += boul.length * tris(geos[1]);
    const slag = cells.win.splice(0); instances(g, B(CELL, .12, CELL), new THREE.MeshBasicMaterial({ color: glow(0xff5a14, 2.6) }), slag.map(([x, y]) => ({ x: cx(x), y: .06, z: cx(y), sx: .98, sz: .98 })), false);
    instances(g, merge([[B(CELL, .4, CELL), null, 0x40322c, .95, 0]]), pbrMat({}), slag.map(([x, y]) => ({ x: cx(x), y: .14, z: cx(y), sx: 1.02, sy: .5, sz: .5 }))); // dark crust ridge across the middle breaks up the glow
  }
  if (kind === 'city') {
    const walls = takeOut(), HH = 6.4, geo = B(CELL, HH, CELL), mats = [0, 1, 2].map(v => stdT({ ...facadeTex(th, v) })), by = [[], [], []];
    for (const [x, y] of walls) { const h = hash(x, y); by[(h >>> 2) % 3].push({ x: cx(x), y: HH / 2, z: cx(y), c: wallLight(x, y).clone() }); }
    by.forEach((l, i) => instances(g, geo, mats[i], l)); nt += walls.length * 12;
    // cornice + roof slab on every building cell
    instances(g, merge([[B(CELL + .3, .35, CELL + .3), null, 0xc4bba5, .85, 0]]), pbrMat({}), walls.map(([x, y]) => ({ x: cx(x), y: HH + .1, z: cx(y), c: wallLight(x, y).clone().multiplyScalar(1.05) })));
    const lamp = merge([cy(.07, .1, 3.8, 0, 1.9, 0, 0x2c3036, .5, .8, 8), b(.5, .06, .06, .22, 3.7, 0, 0x2c3036, .5, .8), [new THREE.SphereGeometry(.16, 8, 6), T(.45, 3.62, 0), 0xfff2c8, .3, 0], cy(.14, .14, .25, 0, .12, 0, 0x2c3036, .5, .8, 8)]),
      plant = merge([b(.8, .55, 1.7, 0, .28, 0, 0xb9b09c, .85, 0), [new THREE.IcosahedronGeometry(.55, 1), T(0, .85, -.4), 0x4f6e3d, .9, 0], [new THREE.IcosahedronGeometry(.5, 1), T(0, .8, .45), 0x5c7a42, .9, 0]]);
    const ls = [], ps = []; for (const f of ctx.street || []) { const h = hash(f.x + 3, f.y + 7); if (L.pickups.some(p => Math.abs(p.x - f.x) < 2 && Math.abs(p.y - f.y) < 2)) continue; (h % 3 ? ls : ps).push({ x: f.px - f.i * .3, y: 0, z: f.pz - f.j * .3, ry: f.ry, c: cellLight(f.x, f.y).clone() }); }
    instances(g, lamp, pbrMat({}), ls); instances(g, plant, pbrMat({}), ps.map(q => ({ ...q, ry: (hash(q.x | 0, q.z | 0) % 2) * Math.PI / 2 })));
    nt += ls.length * tris(lamp) + ps.length * tris(plant);
  }
  if (kind === 'apron') {
    const walls = takeOut(), geo = B(CELL, WALL_H, CELL), cols = ['#b0503c', '#3f7ab0', '#d98a2a', '#4f8a60', '#aab0b6'], mats = cols.map((c, i) => stdT({ ...containerTex(c, i) })), by = cols.map(() => []);
    for (const [x, y] of walls) { const h = hash(x, y); by[(h >>> 3) % cols.length].push({ x: cx(x), y: WALL_H / 2, z: cx(y), c: wallLight(x, y).clone() }); }
    by.forEach((l, i) => instances(g, geo, mats[i], l)); nt += walls.length * 12;
    const rails = cells.win.splice(0), has = (x, y) => L.get(x, y) === 3, rail = len => merge([...[-.5, .5].map(t => b(.08, 1.15, .08, t * len, .62, 0, 0xe8b81a, .5, .5)), b(len + .08, .07, .07, 0, 1.15, 0, 0xe8b81a, .5, .5), b(len + .08, .06, .06, 0, .78, 0, 0xe8b81a, .5, .5), b(len + .08, .16, .04, 0, .12, 0, 0x2c3036, .6, .6)]),
      rx = [], rz = [], kerb = []; for (const [x, y] of rails) { const c = cellLight(x, y).clone(); kerb.push({ x: cx(x), y: -.15, z: cx(y), c }); if (has(x - 1, y) || has(x + 1, y)) rx.push({ x: cx(x), y: 0, z: cx(y), c }); if (has(x, y - 1) || has(x, y + 1)) rz.push({ x: cx(x), y: 0, z: cx(y), ry: Math.PI / 2, c }); if (!rx.length && !rz.length) rx.push({ x: cx(x), y: 0, z: cx(y), c }); }
    const rm = pbrMat({}); instances(g, rail(CELL), rm, rx, false); instances(g, rail(CELL), rm, rz, false); instances(g, merge([[B(CELL, .3, CELL), null, 0x8e8a80, .9, 0]]), pbrMat({}), kerb, false); nt += (rx.length + rz.length) * 100;
  }
  // pieces
  const mats = {}, byY = {}; const put = (id, fn, wx, wz, c, ry = 0) => { const e = (mats[id] ||= fn()), geo = merge(e.p), m = new THREE.Mesh(geo, pbrMat({ envMapIntensity: .6 })); m.position.set(wx, 0, wz); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); nt += tris(geo);
    if (e.gl?.length) { const gg = merge(e.gl.map(([ge, mx, cl]) => [ge, mx, cl, .5, 0])), gm = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })); gm.position.copy(m.position); gm.rotation.y = ry; g.add(gm); } m.userData.c = c; return m; };
  for (const pc of L.pieces || []) {
    const wx = (pc.x + pc.w / 2) * CELL, wz = (pc.y + pc.h / 2) * CELL, c = cellLight(pc.x, pc.y).clone();
    if (pc.kind === 'gantry') { (byY[pc.y] ||= []).push({ wx, wz }); put('gantry', gantryLeg, wx, wz, c); continue; }
    if (!PIECES[pc.kind]) { console.warn('[fps] WARN scenery: unknown piece', pc.kind); continue; }
    put(pc.kind + (pc.kind === 'tree' ? hash(pc.x, pc.y) % 2 : ''), PIECES[pc.kind], wx, wz, c, pc.kind === 'tree' ? hash(pc.x, pc.y) % 4 * 1.57 : pc.kind === 'wreck' && pc.x > L.w / 2 ? Math.PI : 0);
  }
  for (const l of Object.values(byY)) if (l.length > 1) { const x0 = Math.min(...l.map(o => o.wx)), x1 = Math.max(...l.map(o => o.wx)), z = l[0].wz, len = x1 - x0;
    const gm = merge([b(len, 1.1, .9, 0, GANTRY_H + .35, 0, 0xe8b81a, .5, .4), b(len, .12, 1.2, 0, GANTRY_H - .25, 0, 0x32363c, .5, .7), b(2, .9, 1.5, 0, GANTRY_H - .8, 0, 0x32363c, .5, .7), cy(.04, .04, 3.4, 0, GANTRY_H - 2.7, 0, 0x16181c, .5, .8, 6), b(.5, .6, .5, 0, GANTRY_H - 4.5, 0, 0xe8b81a, .5, .4)]), m = new THREE.Mesh(gm, pbrMat({})); m.position.set((x0 + x1) / 2, 0, z); m.castShadow = true; g.add(m); nt += tris(gm); }
  return { group: g, tris: nt };
}
