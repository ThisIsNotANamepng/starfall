// What the FPS player sees outside: calm ambient traffic and scripted story set-pieces, through windows, open sky and L.out cells (items 18/19).
// skyShow(scene, L, th, {low}) -> { tick(dt, camera), play(k, anchor?, t0?) -> anchor, anchor(x, z) -> {x, z, ox, oz, win?}, pick(x, z, yaw, ax, az, k) -> {a, seen}, active, traffic }
//   Ambient traffic (TRAFFIC[theme]): a handful of Fleet Command hulls (src/fleet-ships.js, 128 px plating) on slow ellipses 150-260 m around the camera
//     (the group follows the camera like the sky sphere, so it never meets the level). Low quality keeps 2.
//   Set-pieces (SCENES[k]): stage field `scene` in story/campaign.js plays one when that stage starts ({k, at:'done'}: when it is completed).
//     Every flight is keyframed in an anchor frame: o = out of the level, s = sideways, u = up (metres). anchor(x, z) = the nearest outer window
//     to that point (window cell centre, o through it) or, under open sky (noCeil theme, L.out cell) / with no window, the level's edge in the direction away from its centre.
//     Follow scenes (the skyhook tether) use the camera group instead. Anchors are plain numbers so the host can send them to co-op joiners.
// Everything is in `scene` (layer 1: the AO pass ignores it, fog off: it is far) and pooled; disposeAll(scene) frees it. No gameplay effect.
import * as THREE from 'three';
import { shipGeometry, makeShipMats, kit, Builder, WHITE, C_AC, C_DK, C_GL, C_WIN } from './fleet-ships.js';
import { CLASSES } from './fleet-data.js';
import { CELL, VOID, WALL, WINDOW } from './fps-levels.js';

// UEN shuttle / lifeboat (+X bow): capsule body, cockpit glass, swept wings, tail, twin drives
function shuttle(b) {
  const g = kit();
  b.add(g.caps, [0, 0, 0], [1.6, 1, 1.15]); b.lit(g.box, [2.6, .5, 0], [1.2, .3, 1.3], C_WIN);
  b.add(g.box, [-.8, -.35, 0], [2.6, .18, 7], C_AC, [0, .25, 0]); b.add(g.box, [-2.4, 1.1, 0], [1.6, 1.6, .2], C_DK, [0, 0, -.4]);
  for (const z of [-.75, .75]) { b.add(g.cylX, [-3.6, 0, z], [1.2, .5, .5], C_DK); b.lit(g.disc, [-4.25, 0, z], [1, .38, .38], C_GL); b.eng.push([-4.6, 0, z, 1.6]); }
}
// skyhook climber car: boxy cargo pod with a gripper collar
function climber(b) {
  const g = kit();
  b.add(g.rbox, [0, 0, 0], [6, 2.6, 2.6]); b.add(g.cylX, [0, 0, 0], [7.4, .5, .5], C_DK);
  for (const x of [-2.2, 2.2]) b.add(g.ringX, [x, 0, 0], [.5, 1.9, 1.9], C_AC);
  b.lit(g.box, [0, 1.32, 0], [4, .1, 1.6], C_WIN); b.lit(g.sph, [3.2, 0, 0], [.35, .35, .35], [3, .3, .2]);
}
const CUSTOM = { shuttle, climber };

// per theme: [model, team, rx, rz, y, speed m/s (sign = direction), phase, length m]; model 'climber' rides the skyhook tether instead (rx = phase offset in m)
const TRAFFIC = {
  concord: [['frigate', 1, 240, 170, 18, 7, .4, 45], ['destroyer', 1, 260, 220, -25, -5, 2.4, 60], ['frigate', 1, 230, 250, 35, 6, 4.2, 45]], // the Iron Tithe raid fleet shadows the Meridian
  dark: [['destroyer', 1, 250, 200, 15, 5, 1.2, 60], ['frigate', 1, 220, 260, -20, -7, 3.6, 45]],
  tessa: [['shuttle', 0, 170, 140, -8, 9, .3, 13], ['frigate', 0, 230, 200, 20, -6, 2, 45], ['shuttle', 0, 200, 160, 12, -8, 4, 13], ['cruiser', 1, 270, 240, 40, 4, 5.2, 85]],
  hull: [['cruiser', 0, 260, 230, 50, 5, .8, 85], ['frigate', 1, 220, 240, 30, -7, 3.3, 45]],
  ringhold: [['shuttle', 1, 170, 150, -10, 7, .6, 13], ['frigate', 1, 240, 200, 25, -5, 2.8, 45], ['shuttle', 1, 190, 220, 8, -9, 4.5, 13]],
  brig: [['cruiser', 1, 260, 220, 20, 4, 1.5, 85], ['frigate', 1, 220, 250, -15, -6, 4, 45]],
  maw: [['frigate', 0, 230, 210, 30, 8, .5, 45], ['destroyer', 1, 260, 240, -20, -5, 3, 60]],
  luna: [['shuttle', 0, 160, 140, 25, 8, .2, 13], ['frigate', 0, 240, 210, 60, -5, 2.5, 45], ['shuttle', 0, 200, 230, 40, -7, 4.4, 13]],
  earth: [['shuttle', 0, 150, 130, 32, 12, .7, 16], ['shuttle', 0, 190, 170, 50, -10, 3.2, 16]], // Geneva: low passes over the lake
  skyhook: [['climber', 0, 0, 0, 0, 14, 0, 9], ['climber', 0, 110, 0, 0, -10, 0, 9], ['shuttle', 0, 230, 200, 60, 12, 2, 13]],
  ice: [['shuttle', 0, 200, 170, 45, 10, 1, 13], ['shuttle', 0, 240, 220, 70, -8, 3.8, 13]],
  kessar: [['frigate', 1, 250, 230, 110, 4, 1.4, 45]],
  ashfall: [['destroyer', 1, 260, 240, 120, 3, 2, 60], ['shuttle', 1, 200, 180, 60, -9, 4, 13]],
  lattice: [['cruiser', 0, 270, 240, 30, 3, .9, 85], ['destroyer', 1, 250, 260, -30, -4, 3.9, 60]],
};
const TETHER = new THREE.Vector3(Math.cos(1.15), 0, Math.sin(1.15)); // where the skyhook sky shader (mode 6) draws the cable

// Set-pieces. A flight: m model, tm team, n length (m), k keyframes [[t s, [o, s, u]], …] (each segment eased in-out; third element 'i' = accelerate,
// 'l' = linear), park = visible at its first key from the scene start, boom = explode at the last key, spin = tumble (rocks). Points beyond ~300 m from
// the camera sink behind the sky sphere, which is how ships arrive and leave. r = seeded random.
const K = (t, p, e) => e ? [t, p, e] : [t, p];
export const SCENES = {
  // M1 hold: the Meridian runs into the Drift; rocks stream past (and one close pass: "Debris impact, port side")
  debris: r => ({ life: 95, f: [...Array(14)].map((_, i) => { const o = 16 + r() * 55, u = -10 + r() * 24, t = i * 5 + r() * 3, d = 14 + r() * 8;
    return { m: 'rock', n: 4 + r() * 9, spin: 1, k: [K(t, [o, -90, u]), K(t + d, [o + (r() - .5) * 20, 90, u + (r() - .5) * 12], 'l')] }; })
    .concat({ m: 'rock', n: 3, spin: 2.5, k: [K(31, [7, -40, 1]), K(34, [5, 40, -1], 'l')] }) }),
  // M3 hold: the evacuation shuttles undock one by one (One to Four, then Five, Six, Eight, Nine)
  shuttles: () => ({ life: 160, f: [6, 18, 30, 42, 72, 84, 96, 108].map((t, i) => { const s = (i % 4 - 1.5) * 5, u = -6 + (i % 2) * 9;
    return { m: 'shuttle', n: 14, park: 1, k: [K(t, [28 + (i % 2) * 8, s, u]), K(t + 5, [44, s, u + 2], 'i'), K(t + 22, [330, s * 3 + (i < 4 ? -90 : 90), 70], 'l')] }; }) }),
  // M3 concourse: Shuttle Seven, the slow ore tender, is shot apart by a Black Helm frigate
  'shuttle-lost': () => ({ life: 30, f: [
    { m: 'shuttle', n: 26, boom: 1, k: [K(0, [95, -60, 8]), K(13, [100, 8, 14], 'l')] },
    { m: 'frigate', tm: 1, n: 45, k: [K(0, [235, 90, 45]), K(30, [225, -50, 30], 'l')] },
    ...[0, 1, 2, 3, 4].map(i => ({ m: 'bolt', tm: 1, n: 1.4, k: [K(8.6 + i * .8, [230, 40, 40]), K(9.6 + i * .8, [100, -5 + i * 4, 13], 'l')] }))] }),
  // M5 Black Helm landing: two dropships come down past the ridge, sit, and climb out
  dropship: () => ({ life: 100, f: [0, 24].map((t, i) => ({ m: 'frigate', tm: 1, n: 40, k: [K(t, [420, -120 + i * 150, 200]), K(t + 16, [70 + i * 25, -20 + i * 50, 62]), K(t + 40, [70 + i * 25, -20 + i * 50, 64]), K(t + 60, [400, 100 - i * 220, 220], 'i')] })) }),
  // M6 shuttle field: the colony lifts go up one after another
  lift: () => ({ life: 95, f: [0, 30, 60].map((t, i) => { const s = (i - 1) * 14;
    return { m: 'shuttle', n: 14, park: 1, k: [K(t, [45, s, 1]), K(t + 6, [45, s, 22]), K(t + 24, [360, s * 2, 210], 'i')] }; }) }),
  // M9 blisters down: Tarran's shuttle crosses from deep space and holds off the hull until the keel fight is over
  'shuttle-approach': () => ({ life: 200, f: [{ m: 'shuttle', n: 14, k: [K(0, [420, -220, 180]), K(34, [50, -6, 32]), K(200, [50, -6, 32])] }] }),
  // M10 lifeboat bay: the Meridian's boats launch while the bay holds
  lifeboats: () => ({ life: 125, f: [4, 22, 40, 58, 76, 94].map((t, i) => { const s = (i % 3 - 1) * 8;
    return { m: 'shuttle', n: 9, k: [K(t, [5, s, -3]), K(t + 3, [26, s, -1], 'i'), K(t + 18, [380, s * 4 + (i % 2 ? 60 : -60), -40], 'l')] }; }) }),
  // M15 emergency rail: the climber car with the Charter Shard rides the tether out of sight, then the detonation high up the cable
  climber: () => ({ follow: 1, life: 30, f: [{ m: 'climber', n: 10, boom: 1, bs: 40, k: [K(0, [200, 0, -12]), K(1.5, [200, 0, -6], 'i'), K(18, [200, 0, 195], 'i')] }] }),
  // M17 drone spire down: Ruske's fleet passes overhead on its way to the Maw
  'fleet-pass': () => ({ life: 95, f: [['cruiser', 85, 120, 90, 0], ['frigate', 45, 70, 60, 6], ['frigate', 45, 170, 120, 10], ['cruiser', 85, 210, 150, 20], ['frigate', 45, 110, 75, 26]]
    .map(([m, n, o, u, t]) => ({ m, n, k: [K(t, [o, -460, u]), K(t + 65, [o + 20, 460, u + 10], 'l')] })) }),
};

const smooth = f => f * f * (3 - 2 * f), EASE = { l: f => f, i: f => f * f, o: f => 1 - (1 - f) * (1 - f) };
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function skyShow(scene, L, th, opt = {}) {
  const near = new THREE.Group(), far = new THREE.Group(); scene.add(near, far);
  const mats = [null, null], spr = [], pool = new Map(), live = [];
  let T = 0, seed = 1;
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const sprite = (col, op = .7) => new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(...col), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op, fog: false });
  const engM = [sprite([1.5, 1.2, .65], .6), sprite([1.7, .55, .2], .6)];
  const teamMats = tm => mats[tm] ||= (() => { const m = makeShipMats(128, 1, [tm]); m.ring.forEach(x => x.dispose()); m.turret.dispose(); const f = m.f[tm]; f.body.fog = f.glow.fog = false; f.body.metalness = tm ? .1 : .5; f.body.envMapIntensity = 2.2; if (tm) f.body.color.setScalar(3.2); return f; })();
  let rockG, rockM, fragM, boltM;
  const layer = o => { o.traverse(n => n.layers.set(1)); return o; };

  function make(m, tm, n) {
    const g = new THREE.Group();
    if (m === 'rock' || m === 'frag') {
      if (!rockG) { rockG = new THREE.IcosahedronGeometry(1, 1); const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453, k = .7 + .5 * (h - Math.floor(h)); p.setXYZ(i, x * k, y * k * .9, z * k); } rockG.computeVertexNormals(); // radial scale by position hash: shared corners move together (no tears)
        rockM = new THREE.MeshStandardMaterial({ color: 0x3c3732, roughness: .95, metalness: 0, fog: false, flatShading: true }); fragM = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: .6, metalness: .6, emissive: 0xff5010, emissiveIntensity: .6, fog: false, flatShading: true }); }
      g.add(new THREE.Mesh(rockG, m === 'rock' ? rockM : fragM)); g.scale.setScalar(n / 2);
    } else if (m === 'bolt' || m === 'boom') {
      const s = new THREE.Sprite(m === 'bolt' ? boltM ||= sprite([3, .6, .2], 1) : sprite([3, 1.2, .4], 1)); s.scale.setScalar(n); g.add(s); // each boom owns its material (opacity fades)
    } else {
      const geo = CUSTOM[m] ? shipGeometry('fps-' + m, tm, { weapons: [] }, CUSTOM[m]) : shipGeometry(m, tm, CLASSES[m]), f = teamMats(tm);
      const bb = geo.body.boundingBox || (geo.body.boundingBox = new THREE.Box3().setFromBufferAttribute(geo.body.attributes.position));
      g.add(new THREE.Mesh(geo.body, f.body), new THREE.Mesh(geo.glow, f.glow));
      for (const e of geo.eng) { const s = new THREE.Sprite(engM[tm]); s.position.set(e[0], e[1], e[2]); s.scale.setScalar(e[3] * 1.6); g.add(s); }
      g.scale.setScalar(n / (bb.max.x - bb.min.x));
    }
    g.rotation.order = 'YZX'; return layer(g);
  }
  const get = (m, tm = 0, n = 10, parent) => { const key = m + tm + n, a = pool.get(key), o = a?.pop() || make(m, tm, n); o.userData.key = key; o.visible = true; parent.add(o); return o; };
  const put = o => { o.visible = false; const a = pool.get(o.userData.key) || []; a.push(o); pool.set(o.userData.key, a); };
  const dir = new THREE.Vector3();
  function face(o, d) { const h = Math.hypot(d.x, d.z); if (h > 1e-4) o.rotation.y = Math.atan2(-d.z, d.x); o.rotation.z = Math.max(-.3, Math.min(.3, Math.atan2(d.y, Math.max(h, 1e-4)))); }

  // ---- ambient traffic
  const traffic = (TRAFFIC[L.theme] || []).slice(0, opt.low ? 2 : 9).map(([m, tm, rx, rz, y, v, p, n]) => ({ m, rx, rz, y, v, p, o: get(m, tm, n, far) }));

  // ---- anchors
  const W = L.w, H = L.h, cx = c => (c + .5) * CELL;
  function ray(x, z, ox, oz) { // from (x, z) along the unit vector (ox, oz) to the level's bounding box
    const t = Math.min(ox ? ((ox > 0 ? W * CELL : 0) - x) / ox : 1e9, oz ? ((oz > 0 ? H * CELL : 0) - z) / oz : 1e9);
    return { x: x + ox * t, z: z + oz * t, ox, oz };
  }
  function edge(x, z) { // outdoors: from the level centre through (x, z) to the bounding box
    let ox = x - W * CELL / 2, oz = z - H * CELL / 2; const d = Math.hypot(ox, oz); if (d < 1) { ox = 0; oz = -1; } else { ox /= d; oz /= d; }
    return ray(x, z, ox, oz);
  }
  let wins = null; // outer windows: [x, y, outward i, j]
  const outer = () => wins ||= (() => { const w = []; for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (L.t[i + y * W] === WINDOW) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.get(i + a, y + b) === VOID && L.get(i - a, y - b) !== VOID) { w.push([i, y, a, b]); break; } return w; })();
  const isOpen = (x, z) => th.noCeil || L.out[Math.floor(x / CELL) + Math.floor(z / CELL) * W]; // open sky overhead
  function anchor(x, z) {
    const wins = outer();
    if (!wins.length || isOpen(x, z)) return edge(x, z); // open sky overhead: use the level edge
    let best = wins[0], bd = 1e18; for (const w of wins) { const d = (cx(w[0]) - x) ** 2 + (cx(w[1]) - z) ** 2; if (d < bd) { bd = d; best = w; } }
    return { x: cx(best[0]), z: cx(best[1]), ox: best[2], oz: best[3], win: 1 };
  }

  // ---- in-view anchoring (host/solo, a few cheap checks per call): pick(x, z, yaw, ax, az, k) -> { a: anchor, seen }. (ax, az) = where the story is (stage area).
  //   Windowed level: the best outer window within 30 m that is in the player's view cone (+-53 deg), looked at from inside (not along the wall) with a clear grid line;
  //     the anchor is that window with `o` = the line of sight through it, so the scene is centred on what the player sees. None -> seen false, a = window nearest (ax, az).
  //   Open sky: the story anchor when it is in the view cone, else the sky straight ahead (level edge along the player's heading). Follow scenes (tether): seen when facing it.
  const clear = (x, z, wx, wz) => { const n = Math.ceil(Math.hypot(wx - x, wz - z) / (CELL / 2)); for (let i = 1; i < n; i++) { const c = L.get(Math.floor((x + (wx - x) * i / n) / CELL), Math.floor((z + (wz - z) * i / n) / CELL)); if (c === WALL || c === VOID) return false; } return true; };
  function pick(x, z, yaw, ax, az, k) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), cone = (dx, dz) => (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1), fol = !!SCENES[k]?.(() => .5).follow;
    const story = () => anchor(ax ?? x, az ?? z);
    if (!outer().length && !isOpen(x, z)) return { a: story(), seen: true }; // nothing to look through
    if (isOpen(x, z)) {
      if (fol) return { seen: cone(TETHER.x, TETHER.z) >= .6 };
      const a = story(); if (cone(a.x + a.ox * 80 - x, a.z + a.oz * 80 - z) >= .6) return { a, seen: true };
      return { a: ray(x, z, fx, fz), seen: true }; // sky ahead
    }
    const c = [];
    for (const w of outer()) {
      const wx = cx(w[0]), wz = cx(w[1]), dx = wx - x, dz = wz - z, d = Math.hypot(dx, dz); if (d > 30 || d < .5) continue;
      const nx = dx / d, nz = dz / d, v = cone(dx, dz); if (v < .6 || nx * w[2] + nz * w[3] < .5 || (fol && nx * TETHER.x + nz * TETHER.z < .95)) continue;
      c.push([d + 20 * (1 - v), wx, wz, nx, nz]);
    }
    c.sort((a, b) => a[0] - b[0]);
    for (const [, wx, wz, nx, nz] of c.slice(0, 6)) if (clear(x, z, wx, wz)) return { a: { x: wx, z: wz, ox: nx, oz: nz, win: 1 }, seen: true };
    return { a: fol ? undefined : story(), seen: false };
  }

  // ---- set-pieces
  function play(k, a, t0 = 0) { // t0: start part-way in (test hook)
    const def = Object.hasOwn(SCENES, k) && SCENES[k]; if (!def) { console.warn('[fps] WARN unknown scene', k); return null; }
    const sc = def(mulberry(seed++ * 977)), fol = !!sc.follow;
    a = fol ? { x: 0, z: 0, ox: TETHER.x, oz: TETHER.z, follow: 1 } : a || anchor(W * CELL / 2, H * CELL / 2);
    const ax = a.x, az = a.z, ox = a.ox, oz = a.oz, pt = p => new THREE.Vector3(ax + ox * p[0] - oz * p[1], (fol ? 0 : 1.6) + p[2], az + oz * p[0] + ox * p[1]);
    const run = { t: t0, life: sc.life, a, fl: sc.f.map(f => ({ ...f, k: f.k.map(([t, p, e]) => [t, pt(p), e]), o: null, spin: f.spin && new THREE.Vector3(.3, .7, .2).multiplyScalar(f.spin) })), parent: fol ? far : near };
    live.push(run); return a;
  }
  function boom(p, size, parent) {
    const s = get('boom', 0, 1, parent); s.position.copy(p);
    const sp = s.children[0]; sp.userData.size = size; sp.scale.setScalar(.1); sp.material.opacity = 1;
    const r = mulberry(p.x * 13 + p.z | 0), frags = [...Array(8)].map(() => { const o = get('frag', 0, size * .08, parent); o.position.copy(p); return { o, v: new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(size * .25 + r() * size * .2) }; });
    return { s, frags, t: 0 };
  }
  const booms = [];

  function tick(dt, cam) {
    if (api.frozen) dt = 0; // test hook: scene time stands still at `st` (fps.html &freeze)
    T += dt; far.position.copy(cam.position);
    for (const s of traffic) {
      if (s.m === 'climber') { const y = ((s.rx + s.v * T) % 230 + 230) % 230 - 30; s.o.position.set(TETHER.x * 200, y, TETHER.z * 200); s.o.rotation.set(0, 0, Math.PI / 2 * Math.sign(s.v)); continue; }
      const r = (s.rx + s.rz) / 2, a = s.p + s.v / r * T; s.o.position.set(Math.cos(a) * s.rx, s.y, Math.sin(a) * s.rz);
      face(s.o, dir.set(-Math.sin(a) * s.rx * s.v, 0, Math.cos(a) * s.rz * s.v));
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const run = live[i]; run.t += dt;
      for (const f of run.fl) {
        const k = f.k, t = run.t, last = k[k.length - 1];
        if (f.done || (t < k[0][0] && !f.park)) continue;
        if (t >= last[0]) { if (f.o) { if (f.boom) booms.push(boom(f.o.position, f.bs || f.n * 2, run.parent)); put(f.o); f.o = null; } f.done = 1; continue; }
        if (!f.o) { f.o = get(f.m, f.tm || 0, f.n, run.parent); f.o.position.copy(k[0][1]); }
        let j = 0; while (j < k.length - 2 && t >= k[j + 1][0]) j++;
        const [t0, p0] = k[j], [t1, p1, e] = k[j + 1], u = Math.max(0, Math.min(1, (t - t0) / Math.max(1e-3, t1 - t0)));
        dir.copy(f.o.position); f.o.position.lerpVectors(p0, p1, (EASE[e] || smooth)(u)); dir.subVectors(f.o.position, dir);
        if (f.spin) { f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt; }
        else if (dir.lengthSq() > 1e-8) face(f.o, dir); else face(f.o, dir.subVectors(p1, p0)); // parked: face the way it will go (holding: level)
      }
      if (run.t > run.life) { for (const f of run.fl) if (f.o) put(f.o); live.splice(i, 1); }
    }
    for (let i = booms.length - 1; i >= 0; i--) {
      const b = booms[i], sp = b.s.children[0], f = (b.t += dt) / 2.2;
      sp.scale.setScalar(sp.userData.size * (.3 + 1.2 * Math.sqrt(Math.min(1, f * 2)))); sp.material.opacity = Math.max(0, 1 - f);
      for (const g of b.frags) { g.o.position.addScaledVector(g.v, dt); g.o.rotation.x += dt * 2; g.o.rotation.y += dt * 3; }
      if (f >= 1.6) { put(b.s); b.frags.forEach(g => put(g.o)); booms.splice(i, 1); }
    }
  }
  const draws = () => { let n = 0; for (const g of [near, far]) g.traverseVisible(o => { if (o.isMesh || o.isSprite) n++; }); return n; }; // draw calls this adds (before frustum culling)
  const api = { tick, play, anchor, pick, draws, frozen: false, get active() { return live.length; }, traffic: traffic.length };
  return api;
}
