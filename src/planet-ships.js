// Detailed ships and stations for the campaign planet view (src/campaign-planet.js). Ships are the Fleet Command hulls
// (src/fleet-ships.js: generated PBR plating, greebles, windows, engines); stations/dry dock are built from the same kit and textures.
// orbitals() -> { make(kind) -> THREE.Group }; everything made is freed by the caller's disposeTrees(scene). Kind = 'uen:<class>' | 'wreck:<class>' | 'dom:<class>' | 'station' | 'ring' | 'hook' | 'dock'.
// Model frame everywhere: +X bow (ships) / spin axis (stations, the hook's up), +Y up. Each make() is one or two meshes per model (body + glow) plus engine sprites.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeShipMats, shipGeometry, kit, triplanar, Builder, WHITE, C_AC, C_DK, C_GL, C_WIN, V_AC, V_DK, V_GL, V_WIN } from './fleet-ships.js';
import { CLASSES } from './fleet-data.js';

const TAU = Math.PI * 2;
const VIOLET = [.9, .3, 1.5], NAV_R = [3, .3, .2], NAV_G = [.3, 3, .5];

// segmented ring around the X axis: n boxes of axial width w, radial thickness th, at radius R (x offset x)
function ring(b, g, x, R, n, w, th, col, add = 'add') {
  for (let i = 0; i < n; i++) { const a = i / n * TAU; b[add](g.box, [x, R * Math.cos(a), R * Math.sin(a)], [w, th, TAU * R / n * 1.04], col, [a, 0, 0]); }
}
// radial strut from radius r0 to r1 at angle a
function spoke(b, g, x, a, r0, r1, t, col = C_DK) { b.add(g.rbox, [x, (r0 + r1) / 2 * Math.cos(a), (r0 + r1) / 2 * Math.sin(a)], [t, r1 - r0, t], col, [a, 0, 0]); }

// ---- UEN frontier capital: spinning habitat ring, docking ring with berthed shuttles, hub, solar wings, Archive relay spire ----
function tessa(b) {
  const g = kit(), R = 26;
  b.add(g.caps, [0, 0, 0], [12, 3.4, 3.4]);
  for (const x of [-9, -3, 4, 10]) b.add(g.cylX, [x, 0, 0], [.7, 3.75, 3.75], C_DK);
  b.add(g.bell, [-13, 0, 0], [3.4, 2.8, 2.8], C_DK); b.lit(g.disc, [-14.8, 0, 0], [1, 2.2, 2.2], C_GL);
  ring(b, g, 0, R, 36, 7, 3.4, WHITE);                              // habitat ring
  ring(b, g, 0, R + 1.85, 36, 7.4, .5, C_DK); ring(b, g, 3.1, R + .9, 36, .7, 3.7, C_AC); ring(b, g, -3.1, R + .9, 36, .7, 3.7, C_AC); // trim bands + gold flanges
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, r = R + 1.72; if (i % 3 !== 2) b.lit(g.box, [0, r * Math.cos(a), r * Math.sin(a)], [4.4, .22, TAU * R / 36 * .62], C_WIN, [a, 0, 0]); } // window galleries
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .4; spoke(b, g, 0, a, 3.4, R - 1.6, 1.7); spoke(b, g, 2.2, a, 6, R - 1.6, .5, C_AC); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + .13; b.add(g.rbox, [0, (R + 3.4) * Math.cos(a), (R + 3.4) * Math.sin(a)], [3, 2.4, 3.8], k % 2 ? WHITE : C_AC, [a, 0, 0]); } // external service modules
  // docking ring + berthed shuttles at the forward end of the hub
  ring(b, g, 15, 9, 16, 2.4, 1.6, WHITE);
  for (let k = 0; k < 4; k++) spoke(b, g, 15, k * TAU / 4, 3.4, 8.6, .8);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .5, r = 12.2; b.add(g.caps, [15, r * Math.cos(a), r * Math.sin(a)], [.9, .55, .55], C_AC, [0, 0, 0]); b.add(g.rbox, [15, (r - 1.3) * Math.cos(a), (r - 1.3) * Math.sin(a)], [1, 1.4, .5], C_DK, [a, 0, 0]); b.lit(g.sph, [15.7, r * Math.cos(a), r * Math.sin(a)], [.22, .22, .22], k % 2 ? NAV_R : NAV_G); }
  // relay spire (the Charter Archive) with dish crown
  b.add(g.cylX, [28, 0, 0], [13, .8, .8], C_DK);
  for (let i = 0; i < 4; i++) b.add(g.ringX, [20 + i * 4, 0, 0], [1.2, 1.5, 1.5], C_DK);
  b.add(g.cone, [37, 0, 0], [9, .8, .8], C_AC); b.lit(g.sph, [42, 0, 0], [.55, .55, .55], C_WIN);
  for (const sg of [-1, 1]) { b.add(g.sph, [30, sg * 3.2, 0], [.5, 3, 3], C_AC, [0, 0, sg * .5]); b.add(g.cylY, [30, sg * 1.6, 0], [.1, 3.2, .1], C_DK); }
  // solar wings aft
  for (const sg of [-1, 1]) { b.add(g.box, [-6, sg * 11.5, 0], [8, 15, .25], [.34, .4, .62]); b.add(g.box, [-6, sg * 11.5, 0], [8.4, .6, .5], C_DK); b.add(g.cylY, [-6, sg * 3.6, 0], [.35, 6, .35], C_DK); b.lit(g.sph, [-6, sg * 19.2, 0], [.25, .25, .25], sg < 0 ? NAV_R : NAV_G); }
}

// ---- Vharek habitat ring: riveted iron plates, red slit windows, violet grow-lamp bands, crude trusses, smelter hub with spikes ----
function ringhold(b) {
  const g = kit(), R = 30;
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; b.add(g.rbox, [0, R * Math.cos(a), R * Math.sin(a)], [11, 5.2, TAU * R / 28 * 1.05], i % 3 ? WHITE : V_DK, [a, 0, 0]); }
  ring(b, g, 5.2, R + .6, 28, 1.6, 5.6, V_DK); ring(b, g, -5.2, R + .6, 28, 1.6, 5.6, V_DK); ring(b, g, 0, R + 2.7, 28, 9, 1, V_AC);
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; if (i % 2) b.lit(g.box, [0, (R + 3.25) * Math.cos(a), (R + 3.25) * Math.sin(a)], [2.4, .3, TAU * R / 28 * .3], V_GL, [a, 0, 0]); b.lit(g.box, [0, (R - 2.65) * Math.cos(a), (R - 2.65) * Math.sin(a)], [3, .25, TAU * R / 28 * .8], VIOLET, [a, 0, 0]); } // slits outside, grow-lamps inside
  for (let k = 0; k < 14; k++) { const a = k * 2.399, x = ((k * 7) % 5 - 2) * 2.4, r = R + 4.4; b.add(g.rbox, [x, r * Math.cos(a), r * Math.sin(a)], [2.6 + k % 3, 1.8, 2.6], k % 2 ? V_DK : WHITE, [a, 0, 0]); } // barnacle modules
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + .3; spoke(b, g, 0, a, 6, R - 2.6, 2.4, V_DK); for (let j = 1; j < 4; j++) spoke(b, g, 1.6 * (j % 2 ? 1 : -1), a, 6 + j * 6, 10 + j * 6, .9, V_AC); }
  b.add(g.sph, [0, 0, 0], [8, 6.6, 6.6]); b.add(g.cylX, [0, 0, 0], [22, 4, 4], V_DK);
  for (const sg of [-1, 1]) { b.add(g.cone, [sg * 17.5, 0, 0], [sg * 13, 1.5, 1.5], V_AC); b.lit(g.disc, [sg * 11.2, 0, 0], [sg, 3.1, 3.1], V_GL); }
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6; b.add(g.cone, [0, 6.6 * Math.cos(a), 6.6 * Math.sin(a)], [7, .7, .7], V_DK, [0, 0, 0]); }
  for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + .6; b.add(g.caps, [((k * 3) % 4 - 1.5) * 5, (R + 7) * Math.cos(a), (R + 7) * Math.sin(a)], [1.6, .9, .9], V_DK); b.lit(g.sph, [((k * 3) % 4 - 1.5) * 5 + 1.8, (R + 7) * Math.cos(a), (R + 7) * Math.sin(a)], [.22, .22, .22], V_WIN); } // salvage tugs on the rim
}

// ---- Quito Skyhook anchor-station head: terminal with cargo ports, hab ring, truss, counterweight; x = up the tether, origin = where the cable joins ----
function skyhook(b) {
  const g = kit();
  b.add(g.cone, [-4, 0, 0], [-8, 1.2, 1.2], C_DK); // cable collar tapering to the tether
  b.add(g.caps, [8, 0, 0], [6, 4.2, 4.2]);
  for (const x of [3, 8, 13]) b.add(g.cylX, [x, 0, 0], [.8, 4.6, 4.6], C_DK);
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6; b.add(g.rbox, [4, 5.2 * Math.cos(a), 5.2 * Math.sin(a)], [4, 1.8, 2.6], C_AC, [a, 0, 0]); b.lit(g.box, [2, 6.2 * Math.cos(a), 6.2 * Math.sin(a)], [.2, .3, 1.6], C_GL, [a, 0, 0]); } // cargo-port collar
  ring(b, g, 14, 11, 20, 3, 2.2, WHITE); ring(b, g, 14, 12.2, 20, 3.1, .3, C_AC);
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; if (i % 3 < 2) b.lit(g.box, [14, 12.3 * Math.cos(a), 12.3 * Math.sin(a)], [1.8, .15, 2], C_WIN, [a, 0, 0]); }
  for (let k = 0; k < 3; k++) spoke(b, g, 14, k * TAU / 3 + .2, 3.2, 10, 1);
  b.add(g.cylX, [30, 0, 0], [20, .9, .9], C_DK); for (let i = 0; i < 7; i++) b.add(g.ringX, [21 + i * 3, 0, 0], [.6, 1.4, 1.4], C_AC);
  b.add(g.sph, [43, 0, 0], [8, 6.6, 6.4], C_DK); b.add(g.rbox, [43, 0, 0], [5, 7.6, 3.6]); b.lit(g.cylX, [49.4, 0, 0], [.4, 2.8, 2.8], C_GL); // counterweight + tug
  for (const sg of [-1, 1]) { b.add(g.box, [26, sg * 10, 0], [14, 15, .25], [.34, .4, .62]); b.add(g.cylY, [26, sg * 2.4, 0], [.3, 5, .3], C_DK); b.lit(g.sph, [26, sg * 17.8, 0], [.3, .3, .3], sg < 0 ? NAV_R : NAV_G); }
  b.lit(g.sph, [51, 0, 0], [.5, .5, .5], C_WIN);
}

// ---- Copernicus Yards: open gantry dry dock (Y = up from the lunar surface); the Ashen Vow is a separate mesh seated inside ----
function dock(b) {
  const g = kit(), X = 31, Z = 21;
  b.add(g.rbox, [0, -11.5, 0], [2 * X + 8, 2.2, 2 * Z + 8], C_DK);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.add(g.rbox, [sx * X, 3, sz * Z], [3.4, 30, 3.4]); b.add(g.rbox, [sx * X, 3, sz * Z], [3.9, 1, 3.9], C_AC);
    for (let k = 0; k < 4; k++) b.lit(g.box, [sx * X - sx * 1.75, -4 + k * 7, sz * Z], [.1, .5, 1.6], C_WIN);
  }
  for (const sz of [-1, 1]) { b.add(g.rbox, [0, 18.5, sz * Z], [2 * X + 3, 2.2, 2.2], WHITE); b.add(g.rbox, [0, -9, sz * Z], [2 * X, 1.6, 2], C_AC); b.lit(g.box, [0, 17.3, sz * Z], [2 * X - 2, .15, .5], C_GL); }
  for (const sx of [-1, 1]) b.add(g.rbox, [sx * X, 18.5, 0], [2.2, 2.2, 2 * Z + 3], WHITE);
  for (let i = -2; i <= 2; i++) { b.add(g.rbox, [i * 12.5, 19.4, 0], [1.4, 1.4, 2 * Z], C_DK); b.lit(g.box, [i * 12.5, 18.6, 0], [.5, .2, 12], C_WIN); }
  for (const sz of [-1, 1]) for (const k of [-1, 1]) b.add(g.box, [0, 4.75, sz * Z], [67.8, .5, .5], C_DK, [0, 0, k * .417]); // X-bracing between the towers
  for (const sx of [-1, 1]) { b.add(g.rbox, [sx * 20, 22.2, 0], [5, 2.2, 5], C_AC); b.add(g.cylY, [sx * 20, 26, 0], [.25, 7, .25], C_DK); b.add(g.box, [sx * 20 + sx * 4, 28.5, 0], [9, .35, .35], C_DK); b.lit(g.sph, [sx * 20 + sx * 8.5, 28.5, 0], [.4, .4, .4], NAV_R); } // gantry cranes
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.lit(g.sph, [sx * (X + 2.4), 19.5, sz * (Z + 2.4)], [.5, .5, .5], C_WIN);
  for (let i = 0; i < 6; i++) b.add(g.rbox, [-X - 4.5 - (i % 2) * 2, -9.5, -Z + i * 8], [3, 1.6, 3], i % 2 ? C_AC : WHITE); // yard stores
}

const KINDS = { station: { build: tessa, team: 0, size: .52, spin: .12 }, ring: { build: ringhold, team: 1, size: .62, spin: .08 }, hook: { build: skyhook, team: 0, size: .42 }, dock: { build: dock, team: 0, size: .21 } };
const SHIP_LEN = { frigate: .32, destroyer: .42, cruiser: .52, battleship: .68, carrier: .7, support: .44 };

function engineTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Hull materials are built once per page (generating the plating textures costs ~0.2 s per faction) and shared by every open of the view;
// the view's disposeTrees() frees their GPU copies on close, the canvases stay so the next open only re-uploads.
const TEAM_MATS = [null, null];
function teamMats(team) {
  return TEAM_MATS[team] ||= (() => {
    const f = makeShipMats(256, 4, [team]).f[team];
    f.glow.color.setScalar(.5); f.body.metalness = .25; f.body.color.setScalar(team ? .8 : 4); // no bloom/tone mapping/env map here: tame HDR glow colours, the pale Vharek plating and the metal map
    return f;
  })();
}

export function orbitals() {
  const gt = engineTex(), spr = [new THREE.Color(1.6, 1.25, .6), new THREE.Color(1.8, .5, .15)].map(color => new THREE.SpriteMaterial({ map: gt, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 }));
  let dead = null; // the derelict's unlit hull

  function mesh(geo, team, lit = true, tint) { // body + glow + normalised size; returns {g, bb}
    const g = new THREE.Group(), body = new THREE.Mesh(geo.body, tint || teamMats(team).body), bb = (geo.body.boundingBox ||= new THREE.Box3().setFromBufferAttribute(geo.body.attributes.position));
    g.add(body); if (lit) g.add(new THREE.Mesh(geo.glow, teamMats(team).glow));
    return { g, bb };
  }
  function make(kind) {
    const [type, cls] = kind.split(':'), root = new THREE.Group();
    if (KINDS[kind]) {
      const K = KINDS[kind], geo = shipGeometry(kind, K.team, { weapons: [], greebles: .4 }, K.build), { g, bb } = mesh(geo, K.team), sz = bb.getSize(new THREE.Vector3());
      root.add(g); root.userData.k = K.size / Math.max(sz.x, sz.y, sz.z); root.userData.len = K.size; root.userData.spin = K.spin;
      if (kind === 'dock') { // the Ashen Vow, seated in the cradle
        const vg = shipGeometry('cruiser', 1, CLASSES.cruiser), vm = mesh(vg, 1), vs = vm.bb.getSize(new THREE.Vector3());
        vm.g.scale.setScalar(40 / vs.x); vm.g.position.set(1, 1.5, 0); g.add(vm.g);
      }
    } else {
      const team = type === 'dom' ? 1 : 0, geo = shipGeometry(cls, team, CLASSES[cls]), { g, bb } = mesh(geo, team, type !== 'wreck', type === 'wreck' ? (dead ||= Object.assign(teamMats(0).body.clone(), { emissiveIntensity: .12 }, { color: new THREE.Color(0x55565c) })) : null);
      root.add(g); root.userData.k = SHIP_LEN[cls] / (bb.max.x - bb.min.x); root.userData.len = SHIP_LEN[cls];
      if (type !== 'wreck') geo.eng.forEach(e => { const s = new THREE.Sprite(spr[team]); s.position.set(e[0], e[1], e[2]); s.scale.setScalar(e[3] * .8); g.add(s); });
      else { // hull torn open: a drift of fragments behind the stern
        const f = new Builder(), k = kit(); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 3 + (i % 5) * 2.2; f.add(i % 3 ? k.rbox : k.cone, [bb.min.x + 4 - i * 1.4, Math.cos(a) * r, Math.sin(a) * r], [.8 + (i % 4) * .9, .6 + (i % 3) * .5, .8 + (i % 2)], C_DK, [a, a * 1.7, 0]); }
        const dg = mergeGeometries(f.body); f.body.forEach(x => x.dispose()); triplanar(dg); g.add(new THREE.Mesh(dg, dead));
      }
    }
    const u = root.userData; root.scale.setScalar(u.k); u.lift = u.len * .5 + .04; return root;
  }
  return { make };
}
