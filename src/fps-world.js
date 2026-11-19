// EXPORTS (fps-world.js): THEMES, buildWorld(L,{aniso, quality, mats}) -> {group, …, ready, setQuality}, makeEnv(renderer,world), disposeAll(...roots), glowTex, merge/pbrMat/T/B/RB/Cy/cv helpers.
// Themes (L.theme ids): concord dark tessa kessar foundry derelict brig maw lattice ice hull ringhold ashfall earth skyhook luna. An unknown id warns and falls back to concord.
// Height maps load only when the mission starts on high quality (parallax); switching to high mid-mission enables parallax from the next mission.
//   ice      Harrow colony: frost-rimed modules, icicles under the cornice, snow-haze sky (th.skyMode 4) seen through windows / L.out cells. Indoor lighting (th.sky is falsy).
//   hull     Ship exterior: th.sky=2 (starfield + big lit planet, hard sun th.key 4.2), open rooms (L.out cells) have no ceiling quads, interior rooms do, hull plating floor; antenna/turret props sit on top of WALL cells.
//   ringhold Vharek civilian ring: patched iron, striped cloth awnings + lanterns over ~1/4 wall faces, hydroponic planter troughs with grow-lamps, warm lamps.
//   ashfall  Vharek homeworld: th.sky=3 (dull red smoky sky, horizon towers), th.noCeil, grey ash floor, ruined iron walls, a ring of distant ruined towers (world.group).
// New optional THEMES fields the engine MAY read: fillDrop (m below the ceiling for the fill point lights, default .55; the intensity is rescaled so the floor stays as lit, only the ceiling hot spot drops), metal (iron wall metalness, default .85), hemiSky / hemiGnd (hemisphere light colours, hex), keyCol (key light colour, hex), outCol (baked rgb for L.out cells), noCeil, noTrim, skyMode.
// Procedural level visuals for the FPS module: PBR texture sets (albedo/normal/roughness-metal/emissive),
// sky + environment map, and the instanced level kit (walls, trim, pipes, fixtures, doors, crates, consoles).
import * as THREE from 'three';
import { disposeTrees } from './dispose.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildProps, buildDecals, buildStructure } from './fps-props.js';
import { bakeGI } from './fps-gi.js';
import { buildScenery } from './fps-scenery.js';
import { CELL, WALL_H, CRATE_H, FLOOR, WALL, WINDOW, CRATE, DOOR, CONSOLE, LM } from './fps-levels.js';

// style: clean | iron | lattice | sand. amb = baked fill, hemi = sky fill, key = shadow-casting key light, env = reflection strength
export const THEMES = {
  concord: { style: 'clean', navy: 1, glow: .3, wall: '#bfc3c8', floor: '#575b62', ceil: '#8e9296', crate: '#2f4678', accent: 0xc9a227, light: [1.08, 1.04, .98], amb: .3, hemi: .5, key: 1.5, env: .75, expo: 1.05, fog: 0x090d16, fogD: .012, neb1: [.1, .25, .6], neb2: [.5, .15, .5], planet: [.25, .5, .8] },
  dark: { style: 'clean', navy: 1, glow: .5, wall: '#a5a9ae', floor: '#47494f', ceil: '#76797e', crate: '#2a406c', accent: 0xc9a227, light: [1.1, .5, .22], amb: .07, hemi: .16, key: .35, env: .22, expo: 1.05, fog: 0x050608, fogD: .03, torch: 1, lit: { k: 3.5, hemi: .5, key: 1.3, env: .7, expo: 1 }, neb1: [.1, .25, .6], neb2: [.5, .15, .5], planet: [.25, .5, .8] },
  tessa: { style: 'clean', navy: 1, glow: .3, wall: '#d2cbbc', floor: '#4f5359', ceil: '#a8aaa4', crate: '#2f4678', accent: 0xc9a227, light: [1.08, 1.02, .88], amb: .3, hemi: .5, key: 1.45, env: .75, expo: 1.05, fog: 0x0e1016, fogD: .012, neb1: [.05, .4, .35], neb2: [.6, .35, .1], planet: [.8, .6, .4] },
  kessar: { style: 'sand', wall: '#a88d6c', floor: '#a47c54', ceil: '#6d5a48', crate: '#6f6248', accent: 0xffb060, light: [1.2, .9, .6], amb: .3, hemi: .4, key: 3.4, env: .6, expo: .9, fog: 0xc79a78, fogD: .0042, sky: 1 },
  foundry: { scan: { all: { chr: 1 } }, style: 'iron', wall: '#5c4c44', floor: '#352b2b', ceil: '#2f2626', crate: '#6a3a22', accent: 0xff7a18, light: [1.3, .62, .28], amb: .22, hemi: .3, key: 1.25, env: .5, expo: 1.15, fog: 0x1a0a04, fogD: .022, neb1: [.6, .2, .05], neb2: [.3, .05, .05], planet: [.6, .3, .2] },
  derelict: { style: 'clean', navy: 1, glow: .5, wall: '#8c9096', floor: '#3c4046', ceil: '#5a5d63', crate: '#263a63', accent: 0xc9a227, light: [.5, .7, 1], amb: .035, hemi: .1, key: .16, env: .14, expo: 1.2, fog: 0x020305, fogD: .042, torch: 1, neb1: [.05, .1, .3], neb2: [.2, .1, .3], planet: [.9, .85, .7] },
  brig: { scan: { all: { chr: 1 } }, style: 'iron', wall: '#514849', floor: '#2d2728', ceil: '#2a2426', crate: '#4a2a2a', accent: 0xff3b20, light: [1.2, .52, .42], amb: .22, hemi: .32, key: 1.25, env: .5, expo: 1.15, fog: 0x140606, fogD: .02, neb1: [.5, .08, .08], neb2: [.2, .1, .4], planet: [.5, .25, .2] },
  maw: { scan: { all: { chr: 1 }, wall: { k: 1.2, nk: .8 }, ceil: { k: 1, nk: .6 }, floor: { k: 1.4 } }, style: 'iron', metal: .45, wall: '#5c525e', floor: '#28232a', ceil: '#231f25', crate: '#3a2a3e', accent: 0xd040ff, light: [1.1, .5, .85], amb: .3, hemi: .45, key: 1.25, env: .5, expo: 1.15, fog: 0x10060f, fogD: .02, trim2: 0xff3b20, neb1: [.5, .08, .08], neb2: [.3, .05, .5], planet: [.95, .9, .75] },
  ice: { scan: { all: { chr: .3 }, wall: { k: .7, nk: .5, con: .4, rm: 0 } }, style: 'ice', wall: '#cbd7e1', floor: '#68747f', ceil: '#a9b6c2', crate: '#4d7d99', accent: 0x7fd8ff, trim2: 0xff9a40, light: [.9, 1, 1.14], amb: .34, hemi: .52, key: 1.25, env: .85, expo: 1.0, fog: 0xa9bccd, fogD: .012, skyMode: 4, outCol: [.78, .88, 1], hemiSky: 0xd6e6ff, hemiGnd: 0x8ea4bc, keyCol: 0xe4f0ff, neb1: [0, 0, 0], neb2: [0, 0, 0], planet: [.8, .85, .95] },
  hull: { fillDrop: 1.2, style: 'hull', wall: '#8b939c', floor: '#a2a9b1', ceil: '#555d66', crate: '#7a6a4a', accent: 0xffb040, trim2: 0xff3b30, light: [1.1, 1.1, 1.2], amb: .18, hemi: .1, key: 4.2, env: .6, expo: .95, fog: 0x000000, fogD: .0004, sky: 2, sunY: .42, outCol: [.62, .62, .68], hemiSky: 0x8fa8ff, hemiGnd: 0x30343c, keyCol: 0xfff1de, neb1: [0, 0, 0], neb2: [0, 0, 0], planet: [.3, .52, .92] },
  ringhold: { scan: { all: { chr: 1 } }, style: 'ring', wall: '#8c7561', floor: '#3d352e', ceil: '#4a3d33', crate: '#6b5a3a', accent: 0xffb347, trim2: 0x74d86a, light: [1.3, 1, .62], amb: .33, hemi: .5, key: 1.2, env: .5, expo: 1.12, fog: 0x1b130b, fogD: .016, neb1: [.45, .22, .08], neb2: [.1, .3, .2], planet: [.55, .65, .45] },
  ashfall: { scan: { all: { chr: 1 } }, style: 'ash', wall: '#a8968a', floor: '#a29d9a', ceil: '#3a3230', crate: '#5a4a3a', accent: 0xff6a2a, light: [1.2, .7, .5], amb: .45, hemi: 1.3, key: 1.9, env: .4, expo: 1.15, fog: 0x7e6058, fogD: .008, sky: 3, sunY: .2, noCeil: 1, noTrim: 1, outCol: [.95, .9, .88], hemiSky: 0xe0b4a4, hemiGnd: 0xb09484, keyCol: 0xffb08a, planet: [.8, .5, .4] },
  earth: { scan: { wall: { k: 3, nk: 2.2 }, ceil: { k: 3 } }, style: 'earth', glow: .3, noTrim: 1, frame: 0x3a2c1e, wall: '#d9d3c5', floor: '#0f1b33', ceil: '#e7e4dc', crate: '#5e3f27', accent: 0xc9a227, light: [1.06, 1.02, .93], amb: .42, hemi: .72, key: 1.25, env: .8, expo: 1.0, fog: 0x9ea6b0, fogD: .007, skyMode: 5, outCol: [.8, .84, .9], hemiSky: 0xe0e6f0, hemiGnd: 0x8c8678, keyCol: 0xf4f0e8, neb1: [0, 0, 0], neb2: [0, 0, 0] },
  skyhook: { scan: { ceil: { k: 1.2 } }, style: 'skyhook', outFloor: 1, noTrim: 1, wall: '#a9a59b', floor: '#74716a', ceil: '#3f3d3a', crate: '#4d6556', accent: 0xffc01a, trim2: 0xff5a1f, light: [1.05, 1.02, .95], amb: .28, hemi: .42, key: 2.2, env: .4, expo: .9, fog: 0xbccadb, fogD: .0012, sky: 1, skyMode: 6, sunY: .55, outCol: [1, .98, .94], hemiSky: 0x9ec4ff, hemiGnd: 0x8a8070, keyCol: 0xfff3e0, planet: [.5, .7, 1] },
  luna: { fillDrop: 1.2, scan: { floor: { k: .9, rk: .8 } }, style: 'luna', glow: .5, wall: '#9b9fa5', floor: '#5c5d60', ceil: '#686c72', crate: '#7c8793', accent: 0xff9a1a, trim2: 0xc9a227, light: [1, 1, 1.04], amb: .3, hemi: .45, key: 1.7, env: .55, expo: 1.0, fog: 0x05060a, fogD: .004, skyMode: 7, sunY: .42, outCol: [.9, .9, .92], keyCol: 0xfff4e6, planet: [.4, .75, 1.4] }, // indoor dry-dock lighting (no th.sky): ceilings do not cast shadows, a sun key would shine through them
  lattice: { scan: { wall: { k: 1.1, nk: .9, chr: .4 }, floor: { k: 1.2, nk: .8 }, ceil: { k: 1.2, nk: .8 } }, style: 'lattice', wall: '#655684', floor: '#3a3050', ceil: '#3c3156', crate: '#8a6a2a', accent: 0xffc840, light: [1.2, .95, .6], amb: .27, hemi: .38, key: 1.1, env: .65, expo: 1.1, fog: 0x150c26, fogD: .014, trim2: 0xa060ff, neb1: [.45, .2, .8], neb2: [.8, .55, .1], planet: [1, .95, .8] },
};

export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const RB = (w, h, d, r = .03, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
export const Cy = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
const hexCss = h => '#' + h.toString(16).padStart(6, '0');
let ANISO = 4;

// matrix helper for merge(): translate, rotate (XYZ euler), scale
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); }
// merge parts [geometry, matrix, colour, roughness, metalness, fixedUv] into one geometry with color + pbr(rough,metal) + uv attributes
export function merge(parts) {
  const pos = [], nor = [], col = [], pbr = [], uv = [], c = new THREE.Color(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [g0, m, color = 0xffffff, ro = .6, me = 0, fuv] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; c.set(color); if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b); pbr.push(ro, me); if (fuv || !u) uv.push(fuv ? fuv[0] : 0, fuv ? fuv[1] : 0); else uv.push(u.getX(i), u.getY(i));
    }
  }
  const out = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
  out.setAttribute('position', new F(pos, 3)); out.setAttribute('normal', new F(nor, 3)); out.setAttribute('color', new F(col, 3)); out.setAttribute('pbr', new F(pbr, 2)); out.setAttribute('uv', new F(uv, 2));
  return out;
}
// standard material whose roughness/metalness come from the merged `pbr` vertex attribute
export function pbrMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...o });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec2 pbr;varying vec2 vPbr;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr=pbr;');
    sh.fragmentShader = 'varying vec2 vPbr;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=vPbr.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=vPbr.y;');
  };
  return m;
}
// extrusions: profile [out, up] swept along the wall (x); profile [along, out] swept up (y)
function prof(pts, len) { const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(-z, y) : s.moveTo(-z, y)); const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); g.rotateY(Math.PI / 2); return g; }
function profV(pts, h) { const s = new THREE.Shape(); pts.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; }

// ---------------------------------------------------------------- textures
function noiseCv(sz = 256) {
  const c = cv(sz, sz), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, sz, sz);
  for (const [n, a] of [[4, .5], [8, .4], [16, .32], [32, .25], [64, .18], [128, .12]]) {
    const t = cv(n, n), tg = t.getContext('2d'), id = tg.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = Math.random() * 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    tg.putImageData(id, 0, 0); g.globalAlpha = a; g.drawImage(t, 0, 0, sz, sz);
  }
  return c;
}
let NOISE = null;
// One PBR texture set. fn(P) paints albedo + height + roughness/metalness (+ emissive) together through the P helpers.
export function pbrTex(w, h, base, ro0, me0, fn, o = {}) {
  NOISE ||= noiseCv();
  const c = cv(w, h), g = c.getContext('2d'), hc = cv(w, h), hg = hc.getContext('2d', { willReadFrequently: true }), rc = cv(w, h), rg = rc.getContext('2d'); let ec = null, eg = null;
  const rm = (r, m) => `rgb(0,${clamp8(r)},${clamp8(m)})`, clamp8 = v => Math.max(0, Math.min(255, v * 255 | 0));
  g.fillStyle = base; g.fillRect(0, 0, w, h); hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h); rg.fillStyle = rm(ro0, me0); rg.fillRect(0, 0, w, h);
  const needE = () => { if (!ec) { ec = cv(w, h); eg = ec.getContext('2d'); eg.fillStyle = '#000'; eg.fillRect(0, 0, w, h); } return eg; };
  const P = {
    g, hg, w, h,
    r(x, y, ww, hh, col, ht, ro, me) { if (col) { g.fillStyle = col; g.fillRect(x * w, y * h, ww * w, hh * h); } if (ht != null) { hg.fillStyle = `rgb(${ht},${ht},${ht})`; hg.fillRect(x * w, y * h, ww * w, hh * h); } if (ro != null) { rg.fillStyle = rm(ro, me ?? me0); rg.fillRect(x * w, y * h, ww * w, hh * h); } },
    em(x, y, ww, hh, col) { needE(); g.fillStyle = col; g.fillRect(x * w, y * h, ww * w, hh * h); eg.fillStyle = col; eg.fillRect(x * w, y * h, ww * w, hh * h); P.r(x, y, ww, hh, null, 110, .25, 0); },
    text(s, x, y, px, col, glow) { for (const q of glow ? [g, needE()] : [g]) { q.font = `600 ${px}px ui-monospace,Menlo,Consolas,monospace`; q.fillStyle = col; q.textBaseline = 'top'; q.fillText(s, x * w, y * h); } },
    // raised plate: seam (3 px, softer than before), bevel highlight, crevice grime inside the seam, bare-metal wear along the edge, grime along the bottom.
    // sides = bitmask of edges that get a seam (1 top, 2 bottom, 4 left, 8 right; default all): floors drop some so plates read as 1-6 m sheets, not one grid
    panel(x, y, ww, hh, shade = 0, ht = 165, ro, me, sides = 15) { const m = 3 / w, n = 3 / h;
      P.r(x, y, ww, hh, shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`, ht, ro, me);
      for (const [a, b, cc, d, bit, gx, gy] of [[x, y, ww, n, 1, 0, 1], [x, y + hh - n, ww, n, 2, 0, -1], [x, y, m, hh, 4, 1, 0], [x + ww - m, y, m, hh, 8, -1, 0]]) if (sides & bit) {
        P.r(a, b, cc, d, 'rgba(0,0,0,.6)', 40, .9, 0);
        for (let k = 1; k <= 3; k++) { g.fillStyle = `rgba(8,6,4,${.16 - k * .04})`; g.fillRect((gx ? (gx > 0 ? x + m * k : x + ww - m * (k + 1)) : a) * w, (gy ? (gy > 0 ? y + n * k : y + hh - n * (k + 1)) : b) * h, gx ? m * w : cc * w, gy ? n * h : d * h); }
        const cnt = Math.min(60, (((gx ? hh * h : ww * w) / 16) | 0) + 1); for (let i = 0; i < cnt; i++) { if (Math.random() > .55) continue; const t = Math.random(), sz = 1 + Math.random() * 2.2, px = (gx ? (gx > 0 ? x + m * 1.2 : x + ww - m * 1.2 - sz / w) : x + ww * t) * w, py = (gy ? (gy > 0 ? y + n * 1.2 : y + hh - n * 1.2 - sz / h) : y + hh * t) * h;
          for (const [q, f] of [[g, 'rgba(168,170,172,.5)'], [rg, rm(.3, 1)], [hg, '#a8a8a8']]) { q.fillStyle = f; q.fillRect(px, py, sz, sz); } } }
      P.r(x + m, y + n, ww - 2 * m, n * .6, 'rgba(255,255,255,.16)');
      const gr = g.createLinearGradient(0, (y + hh * .72) * h, 0, (y + hh) * h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(12,8,4,.38)'); g.fillStyle = gr; g.fillRect((x + m) * w, (y + hh * .72) * h, (ww - 2 * m) * w, hh * .28 * h - 4); },
    bolt(x, y, r = 4) { for (const [q, f] of [[g, 'rgba(20,20,22,.8)'], [hg, '#e8e8e8'], [rg, rm(.3, 1)]]) { q.fillStyle = f; q.beginPath(); q.arc(x * w, y * h, r, 0, 7); q.fill(); } g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x * w - 1, y * h - 1, r * .45, 0, 7); g.fill(); },
    // wear: fine scratches (shinier, lighter), paint chips showing bare metal, rust/dirt streaks
    scuffs(n, x = 0, y = 0, ww = 1, hh = 1) { for (let i = 0; i < n; i++) { const px = (x + Math.random() * ww) * w, py = (y + Math.random() * hh) * h, a = (Math.random() - .5) * .8, l = 6 + Math.random() * 40;
      for (const [q, f] of [[g, `rgba(255,255,255,${.05 + Math.random() * .12})`], [rg, rm(ro0 * .55, Math.min(1, me0 + .5))]]) { q.strokeStyle = f; q.lineWidth = 1; q.beginPath(); q.moveTo(px, py); q.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); q.stroke(); } } },
    chips(n, x = 0, y = 0, ww = 1, hh = 1) { for (let i = 0; i < n; i++) { const px = (x + Math.random() * ww) * w, py = (y + Math.random() * hh) * h, s = 2 + Math.random() * 7;
      for (const [q, f] of [[g, 'rgba(120,124,128,.9)'], [rg, rm(.32, 1)], [hg, '#707070']]) { q.fillStyle = f; q.beginPath(); for (let k = 0; k < 6; k++) q.lineTo(px + Math.cos(k * 1.05) * s * (.5 + Math.random()), py + Math.sin(k * 1.05) * s * (.4 + Math.random() * .6)); q.fill(); } } },
    streaks(n, col, x = 0, y = 0, ww = 1, hh = 1) { for (let i = 0; i < n; i++) { const px = (x + Math.random() * ww) * w, py = (y + Math.random() * hh) * h, l = 30 + Math.random() * 140, sw = 2 + Math.random() * 7;
      const gr = g.createLinearGradient(0, py, 0, py + l); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px, py, sw, l); rg.fillStyle = rm(.95, 0); rg.globalAlpha = .5; rg.fillRect(px, py, sw, l * .6); rg.globalAlpha = 1; } },
  };
  fn(P);
  // large-scale dirt so tiles do not read as flat colour
  const k = o.grime ?? .35; g.globalCompositeOperation = 'multiply'; g.globalAlpha = k; g.drawImage(NOISE, 0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = k * .35; g.drawImage(NOISE, 0, 0, w, h); g.globalAlpha = 1;
  rg.globalCompositeOperation = 'soft-light'; rg.globalAlpha = .8; rg.drawImage(NOISE, 0, 0, w, h); rg.globalCompositeOperation = 'source-over'; rg.globalAlpha = 1;
  if (o.rough) { hg.globalCompositeOperation = 'soft-light'; hg.globalAlpha = o.rough; hg.drawImage(NOISE, 0, 0, w, h); hg.drawImage(NOISE, 0, 0, w * 4, h * 4); hg.globalCompositeOperation = 'source-over'; hg.globalAlpha = 1; }
  // height -> blurred height -> tangent-space normal
  const src = hg.getImageData(0, 0, w, h).data, hf = new Float32Array(w * h), hb = new Float32Array(w * h), st = o.bump ?? 3;
  for (let i = 0; i < w * h; i++) hf[i] = src[i * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const xm = (x + w - 1) % w, xp = (x + 1) % w, ym = ((y + h - 1) % h) * w, yp = ((y + 1) % h) * w, y0 = y * w; hb[x + y0] = (hf[x + y0] * 4 + (hf[xm + y0] + hf[xp + y0] + hf[x + ym] + hf[x + yp]) * 2 + hf[xm + ym] + hf[xp + ym] + hf[xm + yp] + hf[xp + yp]) / 16; }
  const nc = cv(w, h), ng = nc.getContext('2d'), out = ng.createImageData(w, h), od = out.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const y0 = y * w, dx = (hb[(x + 1) % w + y0] - hb[(x + w - 1) % w + y0]) * st, dy = (hb[x + ((y + 1) % h) * w] - hb[x + ((y + h - 1) % h) * w]) * st, l = 1 / Math.hypot(dx, dy, 1), i = (x + y0) * 4;
    od[i] = (-dx * l * .5 + .5) * 255; od[i + 1] = (dy * l * .5 + .5) * 255; od[i + 2] = (l * .5 + .5) * 255; od[i + 3] = 255; }
  ng.putImageData(out, 0, 0);
  const tex = (cnv, srgb) => { const t = new THREE.CanvasTexture(cnv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const set = { map: tex(c, true), normalMap: tex(nc), roughnessMap: tex(rc) }; set.metalnessMap = set.roughnessMap; if (ec) set.emissiveMap = tex(ec, true);
  return set;
}
const stdMat = (t, o = {}) => new THREE.MeshStandardMaterial({ ...t, roughness: 1, metalness: 1, ...(t.emissiveMap ? { emissive: 0xffffff, emissiveIntensity: 2.2 } : {}), ...o });

export function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,.35)') {
  const c = cv(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(.35, mid); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const WORDS = ['SYS OK', 'PWR 98%', 'O2 21.0', 'TEMP 294K', 'LINK ▮▮▮▯', 'DECK 04', 'FLOW 3.2', 'SHARD 0.71', 'SEAL', 'GRID A-7', 'BUS 2 NOM', 'HULL 100', 'VENT AUTO', 'COMMS'];
// monitor contents: header bar, readout lines, bar graph, trace, dial
function screenTex(col) {
  const c = cv(256, 192), g = c.getContext('2d'); g.fillStyle = '#04080b'; g.fillRect(0, 0, 256, 192); g.fillStyle = col; g.strokeStyle = col;
  g.globalAlpha = .9; g.fillRect(8, 8, 240, 14); g.fillStyle = '#04080b'; g.font = '600 11px ui-monospace,Menlo,Consolas,monospace'; g.textBaseline = 'top'; g.fillText(WORDS[Math.random() * WORDS.length | 0] + '  //  ' + (1000 + Math.random() * 9000 | 0), 12, 9);
  g.fillStyle = col; g.font = '10px ui-monospace,Menlo,Consolas,monospace'; for (let i = 0; i < 7; i++) { g.globalAlpha = .55 + Math.random() * .45; g.fillText(WORDS[Math.random() * WORDS.length | 0], 12, 30 + i * 13); }
  g.globalAlpha = .9; for (let i = 0; i < 9; i++) { const hh = 8 + Math.random() * 44; g.fillRect(96 + i * 9, 84 - hh, 6, hh); }
  g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 40; i++) { const y = 150 + Math.sin(i * .5) * 12 * Math.sin(i * .13 + 1) + (Math.random() - .5) * 5; i ? g.lineTo(12 + i * 4, y) : g.moveTo(12, y); } g.stroke();
  g.globalAlpha = .35; for (let i = 0; i < 5; i++) g.fillRect(12, 128 + i * 11, 164, 1);
  g.globalAlpha = .9; g.lineWidth = 5; g.beginPath(); g.arc(214, 62, 24, -1.57, -1.57 + 1.5 + Math.random() * 4); g.stroke(); g.lineWidth = 1; g.globalAlpha = .4; g.beginPath(); g.arc(214, 62, 24, 0, 7); g.stroke();
  g.globalAlpha = .9; g.strokeRect(190, 112, 56, 66); for (let i = 0; i < 4; i++) g.fillRect(196, 120 + i * 14, 20 + Math.random() * 24, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
}
function wallTex(th, variant) {
  const nw = wallTexNew(th, variant); if (nw) return nw;
  const acc = hexCss(th.accent), W2 = 512, H2 = 1024;
  if (th.style === 'sand') return pbrTex(W2, H2, th.wall, .92, 0, P => { // cast prefab slabs
    for (let i = 0; i < 4; i++) P.panel(0, i / 4, 1, 1 / 4, (i % 2) * .05 - .05, 150 + (i % 2) * 14, .92, 0);
    for (let i = 0; i < 4; i++) for (const x of [.08, .92]) P.bolt(x, i / 4 + .04, 5);
    P.r(0, .9, 1, .1, 'rgba(60,40,24,.4)', 120, .97, 0); P.streaks(16, 'rgba(60,36,18,.35)'); P.streaks(8, 'rgba(240,220,190,.2)');
    if (variant) { P.panel(.2, .3, .6, .16, -.25, 120, .5, .9); for (let i = 0; i < 6; i++) P.r(.24, .32 + i * .022, .52, .009, 'rgba(0,0,0,.7)', 40, .9, 0); P.text('K-IV  SURVEY', .22, .5, 26, 'rgba(40,28,18,.7)'); }
  }, { grime: .5, rough: .5, bump: 4 });
  if (th.style === 'iron') return pbrTex(W2, H2, th.wall, .55, th.metal ?? .85, P => { // riveted plate, hazard band, rust
    P.panel(0, 0, 1, .12, -.25, 140, .6, .85); for (let i = 0; i < 9; i++) P.r(.08 + i * .1, .03, .05, .06, 'rgba(0,0,0,.75)', 30, .9, 0);
    for (const [y, hh, sh] of [[.12, .3, .03], [.47, .33, -.04]]) { P.panel(0, y, .5, hh, sh, 170, .5, .85); P.panel(.5, y, .5, hh, -sh, 160, .58, .85); for (const x of [.04, .46, .54, .96]) for (const yy of [y + .025, y + hh / 2, y + hh - .025]) P.bolt(x, yy, 5); }
    P.r(0, .42, 1, .05, '#15100e', 150, .5, .6); const g = P.g; g.save(); g.beginPath(); g.rect(0, .425 * P.h, P.w, .04 * P.h); g.clip(); g.fillStyle = variant ? acc : 'rgba(210,150,40,.9)'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 44, .465 * P.h); g.lineTo(i * 44 + 22, .465 * P.h); g.lineTo(i * 44 + 52, .425 * P.h); g.lineTo(i * 44 + 30, .425 * P.h); g.fill(); } g.restore();
    P.panel(0, .8, 1, .2, -.3, 150, .45, 1); for (let i = 0; i < 8; i++) P.bolt(.07 + i * .123, .83, 5);
    if (variant) { P.panel(.12, .17, .76, .2, -.4, 130, .4, .9); P.em(.16, .19, .68, .012, acc); P.em(.16, .34, .3, .012, acc); P.text('VHK ' + (10 + Math.random() * 89 | 0), .17, .22, 54, 'rgba(200,190,180,.5)'); }
    P.streaks(22, 'rgba(120,56,22,.42)'); P.scuffs(140); P.chips(30, 0, .78, 1, .2);
  }, { grime: .55, rough: .35, bump: 3.5 });
  if (th.style === 'lattice') return pbrTex(W2, H2, th.wall, .38, .55, P => { // seamless alloy with glowing inlaid script
    P.panel(0, 0, 1, .09, -.2, 150, .3, .9); P.panel(0, .09, 1, .7, .03, 168, .36, .55); P.panel(0, .79, 1, .21, -.22, 150, .3, .9);
    const g = P.g; for (let i = 0; i < 26; i++) { const x = Math.random(), y = .12 + Math.random() * .62; P.r(x, y, .002 + Math.random() * .16, .004, 'rgba(255,255,255,.07)', 120); }
    const n = variant ? 9 : 4; for (let i = 0; i < n; i++) { let x = .1 + Math.random() * .8, y = .14 + Math.random() * .56; for (let k = 0; k < 5; k++) { const l = .04 + Math.random() * .12; if (k % 2) { P.em(x, y, .008, l * .5, acc); y = Math.min(.74, y + l * .5); } else { const d = Math.random() < .5 ? -l : l, x2 = Math.max(.05, Math.min(.93, x + d)); P.em(Math.min(x, x2), y, Math.abs(x2 - x) + .008, .004, acc); x = x2; } } g.fillStyle = acc; }
    P.em(0, .095, 1, .006, hexCss(th.trim2 || th.accent)); P.em(0, .785, 1, .006, hexCss(th.trim2 || th.accent)); P.scuffs(40);
  }, { grime: .3, bump: 2.5 });
  return pbrTex(W2, H2, th.wall, .5, .25, P => { // painted composite panels over a bare-metal kick plate
    P.panel(0, 0, 1, .1, -.3, 140, .45, .8); for (let i = 0; i < 14; i++) P.r(.08 + i * .062, .03, .04, .045, 'rgba(0,0,0,.8)', 25, .9, 0);
    P.panel(0, .1, 1, .31, .05, 172, .48, .15); P.panel(.07, .14, .86, .23, -.03, 158, .52, .15);
    for (let i = 0; i < 3; i++) P.r(.1, .17 + i * .07, .8, .004, 'rgba(0,0,0,.35)', 110);
    P.r(0, .41, 1, .05, acc, 150, .4, .1); P.r(0, .41, 1, .05, 'rgba(0,0,0,.25)'); for (let i = 0; i < 5; i++) P.em(.06 + i * .19, .428, .1, .012, acc);
    P.panel(0, .46, .5, .33, .02, 168, .5, .15); P.panel(.5, .46, .5, .33, .02, 168, .5, .15);
    P.text('SEC ' + (variant ? 'B' : 'A') + '-' + (10 + Math.random() * 89 | 0), .07, .49, 30, 'rgba(20,30,40,.5)'); P.r(.07, .535, .14, .006, 'rgba(20,30,40,.5)'); P.r(.57, .49, .05, .05, acc); P.r(.57, .49, .05, .05, 'rgba(0,0,0,.2)');
    P.panel(0, .79, 1, .21, -.42, 150, .38, 1); for (let i = 0; i < 8; i++) P.bolt(.07 + i * .123, .815, 4.5);
    if (variant) { P.panel(.14, .15, .5, .2, -.75, 95, .15, .2); P.em(.165, .17, .45, .008, acc); for (let i = 0; i < 6; i++) P.em(.165 + (i % 2) * .23, .19 + (i >> 1) * .045, .08 + Math.random() * .12, .012, acc); P.em(.52, .2, .08, .1, acc);
      P.panel(.6, .52, .3, .2, -.5, 120, .5, .9); for (let i = 0; i < 9; i++) P.r(.62, .535 + i * .02, .26, .009, 'rgba(0,0,0,.85)', 30, .9, 0); }
    P.scuffs(110, 0, .46, 1, .54); P.chips(36, 0, .78, 1, .22); P.chips(8, 0, .1, 1, .3); P.streaks(8, 'rgba(30,24,18,.25)');
  }, { grime: th.torch ? .6 : .32, bump: 3 });
}
// floor plate joints: each cell variant gets a seam mask (1 top, 2 bottom, 4 left, 8 right); cells are rotated at random, so neighbouring joints sometimes meet and sometimes vanish = plates of 2-6 m
const FMASKS = [5, 13, 6, 9], floorMask = (edge, seed) => edge === 1 ? 7 : FMASKS[seed % 4];
const fSides = (FM, i, j, n) => { let s = 15; if (!j && !(FM & 1)) s &= 14; if (j === n - 1 && !(FM & 2)) s &= 13; if (!i && !(FM & 4)) s &= 11; if (i === n - 1 && !(FM & 8)) s &= 7; return s; };
const fBolts = (P, FM, i, j, n, r, o1, o2) => { const s = fSides(FM, i, j, n); for (const [cx2, cy2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if ((cy2 ? s & 2 : s & 1) && (cx2 ? s & 8 : s & 4)) P.bolt(i / n + (cx2 ? o2 : o1), j / n + (cy2 ? o2 : o1), r); };
function floorTex(th, grate, seed = 0) {
  const nf = floorTexNew(th, grate, seed); if (nf) return nf;
  const acc = hexCss(th.accent), FM = floorMask(grate, seed);
  if (th.style === 'sand') return pbrTex(512, 512, th.floor, .97, 0, P => { for (let i = 0; i < 160; i++) { const s = .004 + Math.random() * .02; P.r(Math.random(), Math.random(), s, s * .7, `rgba(${Math.random() < .5 ? '70,46,24' : '250,220,180'},.22)`, 90 + Math.random() * 120); } for (let i = 0; i < 14; i++) P.r(0, Math.random(), 1, .004 + Math.random() * .01, 'rgba(255,230,190,.06)', 150); }, { grime: .5, rough: 1, bump: 5 });
  if (grate) return pbrTex(512, 512, th.floor, .5, .9, P => { // drain grating in a bolted frame
    P.panel(0, 0, 1, 1, -.25, 150, .5, .9); P.panel(.07, .07, .86, .86, -.45, 120, .55, .9);
    for (let i = 0; i < 14; i++) P.r(.1, .1 + i * .058, .8, .034, 'rgba(0,0,0,.9)', 20, .95, 0); for (let i = 1; i < 4; i++) P.r(.1 + i * .2 - .012, .09, .024, .82, null, 150, .5, .9), P.r(.1 + i * .2 - .012, .09, .024, .82, th.floor);
    for (const x of [.035, .5, .965]) for (const y of [.035, .965]) P.bolt(x, y, 5); P.scuffs(90); P.chips(14);
  }, { grime: .5, bump: 3.5 });
  return pbrTex(512, 512, th.floor, .46, .75, P => { // anti-slip tread plate
    P.panel(0, 0, 1, 1, .03, 150, .46, .75, FM);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const x = .05 + i * .078 + (j % 2) * .039, y = .05 + j * .078; if (x > .93) continue; P.g.save(); P.g.translate(x * 512, y * 512); P.g.rotate((i + j) % 2 ? .785 : -.785); P.g.fillStyle = 'rgba(255,255,255,.09)'; P.g.fillRect(-11, -2.5, 22, 5); P.g.restore();
      const hg = P.hg; hg.save(); hg.translate(x * 512, y * 512); hg.rotate((i + j) % 2 ? .785 : -.785); hg.fillStyle = '#d8d8d8'; hg.fillRect(-11, -2.5, 22, 5); hg.restore(); }
    P.r(.02, .02, .96, .006, acc + '50'); fBolts(P, FM, 0, 0, 1, 4, .03, .97); P.scuffs(160); P.chips(10);
  }, { grime: .45, bump: 3 });
}


// painters for the ice / hull / ring / ash styles (returns null for the older styles)
function wallTexNew(th, variant) {
  const acc = hexCss(th.accent), W2 = 512, H2 = 1024, R = Math.random;
  if (th.style === 'ice') return pbrTex(W2, H2, th.wall, .42, .25, P => { // insulated habitat module panels, frost creeping up from the base
    P.panel(0, 0, 1, .09, -.2, 140, .4, .6); for (let i = 0; i < 12; i++) P.r(.07 + i * .07, .025, .04, .04, 'rgba(0,0,0,.6)', 30, .9, 0);
    for (let i = 0; i < 3; i++) { P.panel(i / 3, .09, 1 / 3, .34, .03 - (i % 2) * .05, 170, .45, .2); P.panel(i / 3 + .03, .13, 1 / 3 - .06, .26, -.03, 158, .5, .2); }
    P.r(0, .43, 1, .04, acc, 150, .4, .1); P.r(0, .43, 1, .04, 'rgba(0,0,0,.25)'); for (let i = 0; i < 4; i++) P.em(.05 + i * .24, .445, .14, .01, acc);
    for (let i = 0; i < 2; i++) P.panel(i / 2, .47, .5, .33, .02, 166, .5, .2);
    P.text('HRW-' + (10 + R() * 89 | 0), .06, .5, 34, 'rgba(30,50,70,.55)'); P.r(.06, .55, .16, .006, 'rgba(30,50,70,.5)');
    if (variant) { P.panel(.55, .52, .34, .22, -.5, 110, .3, .5); P.em(.58, .55, .28, .14, '#8a5224'); for (let i = 0; i < 5; i++) P.r(.58, .55 + i * .03, .28, .006, 'rgba(0,0,0,.65)', 40); }
    P.panel(0, .8, 1, .2, -.3, 150, .4, .8); for (let i = 0; i < 8; i++) P.bolt(.07 + i * .123, .83, 4.5);
    const g = P.g, gr = g.createLinearGradient(0, .45 * P.h, 0, P.h); gr.addColorStop(0, 'rgba(226,240,252,0)'); gr.addColorStop(.7, 'rgba(226,240,252,.55)'); gr.addColorStop(1, 'rgba(236,246,255,.9)'); g.fillStyle = gr; g.fillRect(0, .45 * P.h, P.w, .55 * P.h);
    for (let i = 0; i < 520; i++) { const y = 1 - Math.pow(R(), 2.2); P.r(R(), y, .002 + R() * .014, .002 + R() * .01, `rgba(244,251,255,${.3 + R() * .55})`, 170 + R() * 80, .85, 0); }
    for (let i = 0; i < 5; i++) P.r(i / 3 - .004, .1, .008, .7, 'rgba(232,244,255,.38)', 180, .85, 0);
    P.streaks(10, 'rgba(120,160,190,.3)', 0, 0, 1, .6); P.scuffs(70, 0, .46, 1, .54);
  }, { grime: .2, rough: .45, bump: 3.2 });
  if (th.style === 'hull') return pbrTex(W2, H2, th.wall, .48, .85, P => { // armour plating: bolted plates, stencils, micro-meteor pits
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const sh = ((i + j) % 2) * .07 - .04; P.panel(i / 2, j / 3, .5, 1 / 3, sh, 156 + (i + j) % 2 * 16, .4 + R() * .18, .85); for (const [bx, by] of [[.03, .025], [.47, .025], [.03, .3], [.47, .3]]) P.bolt(i / 2 + bx, j / 3 + by, 4); }
    P.r(0, .46, 1, .05, '#16161a', 140, .6, .5); const g = P.g; g.save(); g.beginPath(); g.rect(0, .465 * P.h, P.w, .04 * P.h); g.clip(); g.fillStyle = variant ? 'rgba(220,60,40,.9)' : acc; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 44, .505 * P.h); g.lineTo(i * 44 + 22, .505 * P.h); g.lineTo(i * 44 + 52, .465 * P.h); g.lineTo(i * 44 + 30, .465 * P.h); g.fill(); } g.restore();
    P.text('VHK-' + (100 + R() * 899 | 0), .08, .12, 52, 'rgba(235,235,235,.7)'); P.text('HULL ' + String.fromCharCode(65 + R() * 6 | 0) + '-' + (10 + R() * 89 | 0), .08, .8, 34, 'rgba(235,235,235,.55)');
    if (variant) { P.panel(.15, .62, .7, .15, -.6, 110, .3, .6); P.em(.19, .65, .62, .008, acc); P.em(.19, .72, .3, .008, acc); }
    for (let i = 0; i < 46; i++) { const x = R() * P.w, y = R() * P.h, r = 1.5 + R() * 4; for (const [q, f] of [[g, 'rgba(10,10,12,.7)'], [P.hg, '#303030']]) { q.fillStyle = f; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); } }
    for (let i = 0; i < 6; i++) { const x = R(), y = R(); const gr = g.createRadialGradient(x * P.w, y * P.h, 2, x * P.w, y * P.h, 50 + R() * 60); gr.addColorStop(0, 'rgba(14,12,12,.55)'); gr.addColorStop(1, 'rgba(14,12,12,0)'); g.fillStyle = gr; g.fillRect(0, 0, P.w, P.h); }
    P.streaks(10, 'rgba(18,18,20,.32)'); P.scuffs(200); P.chips(20);
  }, { grime: .22, rough: .3, bump: 3 });
  if (th.style === 'ring') return pbrTex(W2, H2, th.wall, .72, .7, P => { // patched riveted iron sheets over a corrugated skirt
    for (let i = 0; i < 4; i++) { P.panel(i / 4, 0, .25, .6, (R() - .5) * .16, 155 + R() * 20, .65 + R() * .2, .75); for (const y of [.03, .3, .57]) for (const x of [.02, .23]) P.bolt(i / 4 + x, y, 3.5); }
    for (let i = 0; i < 26; i++) P.r(0, .62 + i * .0145, 1, .008, `rgba(0,0,0,${.18 + (i % 2) * .12})`, i % 2 ? 90 : 190, .75, .7);
    for (const [x, y, w, h, c] of [[.08, .1, .3, .22, 'rgba(70,120,110,.85)'], [.55, .3, .28, .2, 'rgba(180,110,50,.8)'], [.35, .68, .4, .2, 'rgba(90,100,70,.8)']]) { P.panel(x, y, w, h, 0, 180, .75, .5); P.r(x, y, w, h, c); for (const [bx, by] of [[x + .015, y + .02], [x + w - .015, y + .02], [x + .015, y + h - .02], [x + w - .015, y + h - .02]]) P.bolt(bx, by, 3.5); }
    P.text('RING ' + (3 + R() * 6 | 0) + '·' + (10 + R() * 89 | 0), .1, .01, 30, 'rgba(240,220,180,.6)');
    if (variant) { P.panel(.18, .22, .64, .3, -.65, 100, .2, .3); P.em(.22, .25, .56, .24, '#8e5a2a'); for (let i = 0; i < 4; i++) P.r(.22 + i * .14, .25, .01, .24, 'rgba(20,12,6,.9)', 40, .8, 0); P.r(.22, .36, .56, .012, 'rgba(20,12,6,.9)', 40, .8, 0); }
    P.streaks(30, 'rgba(110,50,20,.45)'); P.streaks(10, 'rgba(20,16,12,.4)'); P.scuffs(150); P.chips(30, 0, .6, 1, .4);
  }, { grime: .42, rough: .35, bump: 3.5 });
  if (th.style === 'ash') return pbrTex(W2, H2, th.wall, .85, .15, P => { // ruined iron: torn plates, rust bleed, ash drifted on top
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { P.panel(i / 2, j / 4, .5, 1 / 4, (R() - .5) * .22, 150 + R() * 24, .7 + R() * .25, .5); for (const [bx, by] of [[.03, .03], [.47, .03], [.03, .22], [.47, .22]]) if (R() > .3) P.bolt(i / 2 + bx, j / 4 + by, 4); }
    const g = P.g; for (let n = 0; n < 7; n++) { const x = R() * P.w, y = R() * P.h, r = 20 + R() * 55; g.fillStyle = 'rgba(8,6,5,.88)'; P.hg.fillStyle = '#101010'; for (const q of [g, P.hg]) { q.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, rr = r * (.4 + R() * .7); q.lineTo(x + Math.cos(a) * rr * .8, y + Math.sin(a) * rr * 1.3); } q.fill(); } }
    P.streaks(34, 'rgba(120,52,22,.55)'); P.streaks(10, 'rgba(10,8,8,.5)'); P.scuffs(120); P.chips(40);
    const gr = g.createLinearGradient(0, 0, 0, P.h); gr.addColorStop(0, 'rgba(160,154,148,.55)'); gr.addColorStop(.25, 'rgba(150,144,138,.12)'); gr.addColorStop(1, 'rgba(120,114,108,.28)'); g.fillStyle = gr; g.fillRect(0, 0, P.w, P.h);
    if (variant) { P.text('VHK ' + (10 + R() * 89 | 0), .12, .22, 60, 'rgba(200,170,140,.35)'); P.r(.1, .32, .8, .012, 'rgba(200,170,140,.3)'); }
  }, { grime: .55, rough: .5, bump: 4 });
  const grain = (P, x, y, w, h, n, dark) => { for (let i = 0; i < n; i++) { const a = R(); P.r(x + R() * w, y, .0015 + R() * .004, h, `rgba(${dark ? '30,14,4' : '255,214,160'},${.04 + a * .14})`, 120 + a * 40, .55, 0); } };
  if (th.style === 'earth') return pbrTex(W2, H2, th.wall, .8, 0, P => { // Admiralty annex: plastered upper wall, walnut wainscot, brass rail, stone skirting
    P.r(0, 0, 1, .07, 'rgba(0,0,0,.14)', 120, .85, 0); P.r(0, .07, 1, .004, 'rgba(0,0,0,.35)', 60, .85, 0);
    for (let i = 0; i < 2; i++) { P.panel(i / 2, .08, .5, .46, (i % 2) * .02 - .01, 160, .78, 0); P.panel(i / 2 + .035, .12, .43, .38, -.025, 150, .8, 0); }
    for (let i = 0; i < 9; i++) P.r(.04, .16 + i * .036, .92, .0015, 'rgba(120,110,95,.12)', 140, .9, 0);
    P.r(0, .54, 1, .018, '#c9a227', 170, .32, 1); P.r(0, .54, 1, .018, 'rgba(0,0,0,.18)'); P.r(0, .558, 1, .008, 'rgba(0,0,0,.5)', 60, .8, 0); // brass chair rail
    for (let i = 0; i < 4; i++) { const x = i / 4; P.panel(x, .57, .25, .31, -.1 + (i % 2) * .04, 150, .55, 0); P.r(x + .01, .58, .23, .29, '#5a3a22'); grain(P, x + .01, .58, .23, .29, 34, true); grain(P, x + .01, .58, .23, .29, 22, false); P.panel(x + .04, .61, .17, .23, .03, 160, .45, 0); }
    P.r(0, .88, 1, .12, '#7b756b', 150, .5, 0); P.r(0, .88, 1, .012, 'rgba(0,0,0,.5)', 60, .7, 0); for (let i = 0; i < 4; i++) P.r(i / 4, .88, .003, .12, 'rgba(0,0,0,.45)', 60, .8, 0);
    P.r(0, .87, 1, .014, 'rgba(0,0,0,.4)'); P.streaks(6, 'rgba(70,60,45,.12)', 0, .08, 1, .4);
    if (variant) { P.panel(.3, .17, .4, .27, -.55, 110, .4, .3); P.r(.325, .2, .35, .21, '#14233f'); P.r(.325, .2, .35, .21, 'rgba(255,255,255,.04)', 150, .3, 0); const g = P.g; g.fillStyle = '#c9a227'; g.beginPath(); g.arc(.5 * P.w, .305 * P.h, 38, 0, 7); g.fill(); g.fillStyle = '#14233f'; g.beginPath(); g.arc(.5 * P.w, .305 * P.h, 29, 0, 7); g.fill(); g.fillStyle = '#c9a227'; for (let k = 0; k < 5; k++) { g.beginPath(); const a = k * 1.2566 - 1.5708; g.moveTo(.5 * P.w + Math.cos(a) * 24, .305 * P.h + Math.sin(a) * 24); g.lineTo(.5 * P.w + Math.cos(a + .6) * 9, .305 * P.h + Math.sin(a + .6) * 9); g.lineTo(.5 * P.w + Math.cos(a + 1.2566) * 24, .305 * P.h + Math.sin(a + 1.2566) * 24); g.fill(); }
      P.text('UNITED EARTH NAVY', .35, .385, 16, 'rgba(201,162,39,.9)'); P.panel(.4, .46, .2, .05, -.2, 150, .3, 1); P.r(.405, .47, .19, .03, '#c9a227'); P.text('ADMIRALTY', .43, .474, 13, 'rgba(20,30,50,.8)'); }
    else { P.panel(.62, .17, .28, .13, -.2, 150, .5, 0); P.text('ROOM ' + (100 + R() * 299 | 0), .66, .2, 20, 'rgba(60,55,45,.6)'); }
    P.scuffs(40, 0, .56, 1, .44); P.chips(5, 0, .88, 1, .12);
  }, { grime: .18, rough: .35, bump: 2.5 });
  if (th.style === 'skyhook') return pbrTex(W2, H2, th.wall, .93, .05, P => { // cast concrete: shuttered panel joints, tie-holes, steel base band, hazard stripe, stencils
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { P.panel(i / 2, j * .21, .5, .21, (R() - .5) * .08, 150, .93, .05); for (const [bx, by] of [[.07, .05], [.43, .05], [.07, .16], [.43, .16]]) { P.bolt(i / 2 + bx, j * .21 + by, 4); } }
    for (let i = 0; i < 70; i++) { const x = R(), y = R() * .84; P.r(x, y, .002 + R() * .02, .003, `rgba(${R() < .5 ? '40,38,34' : '230,226,216'},.16)`, 100 + R() * 80, .95, 0); }
    P.r(0, .84, 1, .16, '#40454b', 150, .5, .85); for (let i = 0; i < 6; i++) { P.r(i / 6, .84, .004, .16, 'rgba(0,0,0,.6)', 40, .9, 0); P.bolt(i / 6 + .04, .87, 5); P.bolt(i / 6 + .04, .97, 5); }
    const g = P.g; g.save(); g.beginPath(); g.rect(0, .78 * P.h, P.w, .045 * P.h); g.clip(); g.fillStyle = '#16140f'; g.fillRect(0, .78 * P.h, P.w, .05 * P.h); g.fillStyle = '#e8b81a'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 44, .825 * P.h); g.lineTo(i * 44 + 22, .825 * P.h); g.lineTo(i * 44 + 52, .78 * P.h); g.lineTo(i * 44 + 30, .78 * P.h); g.fill(); } g.restore();
    P.text('QTO-' + String.fromCharCode(65 + R() * 6 | 0) + (10 + R() * 89 | 0), .08, .1, 56, 'rgba(235,232,222,.7)'); P.r(.08, .21, .3, .012, 'rgba(235,232,222,.55)', 140, .8, 0);
    if (variant) { P.panel(.14, .3, .72, .24, -.5, 110, .5, .7); P.r(.17, .33, .66, .18, '#e8b81a'); P.text('ANCHOR', .22, .34, 54, '#16140f'); P.text('HARD HAT AREA', .2, .44, 28, '#16140f'); P.r(.17, .33, .66, .008, '#16140f'); P.r(.17, .502, .66, .008, '#16140f'); }
    else { P.panel(.55, .3, .35, .22, -.4, 110, .5, .6); for (let i = 0; i < 7; i++) P.r(.58, .32 + i * .028, .29, .012, 'rgba(0,0,0,.8)', 30, .9, 0); } // louvre vent
    P.streaks(34, 'rgba(60,54,46,.35)', 0, 0, 1, .8); P.streaks(10, 'rgba(120,70,30,.3)', 0, .1, 1, .7); P.scuffs(90, 0, .6, 1, .4); P.chips(18, 0, .8, 1, .2);
    const gr = g.createLinearGradient(0, .55 * P.h, 0, P.h); gr.addColorStop(0, 'rgba(190,170,140,0)'); gr.addColorStop(1, 'rgba(190,170,140,.28)'); g.fillStyle = gr; g.fillRect(0, .55 * P.h, P.w, .45 * P.h); // wind-blown dust at the base
  }, { grime: .5, rough: .6, bump: 4 });
  if (th.style === 'luna') return pbrTex(W2, H2, th.wall, .5, .3, P => { // pressurised dry-dock: composite panels with orange safety band, regolith dust creeping up from the deck
    P.panel(0, 0, 1, .1, -.3, 140, .4, .8); for (let i = 0; i < 12; i++) P.r(.07 + i * .07, .03, .04, .045, 'rgba(0,0,0,.7)', 30, .9, 0);
    for (let i = 0; i < 3; i++) { P.panel(i / 3, .1, 1 / 3, .36, .03 - (i % 2) * .05, 170, .45, .2); P.panel(i / 3 + .03, .14, 1 / 3 - .06, .28, -.03, 158, .5, .2); for (const [bx, by] of [[.02, .12], [.31, .12], [.02, .44], [.31, .44]]) P.bolt(i / 3 + bx, by, 3.5); }
    P.r(0, .47, 1, .05, th.wall, 150, .4, .3); P.r(0, .47, 1, .05, 'rgba(255,154,26,.9)'); P.r(0, .47, 1, .05, 'rgba(0,0,0,.15)'); P.r(0, .52, 1, .006, 'rgba(0,0,0,.5)', 60, .8, 0);
    for (let i = 0; i < 2; i++) P.panel(i / 2, .53, .5, .3, .02, 166, .5, .25);
    P.text('CY-' + (10 + R() * 89 | 0) + String.fromCharCode(65 + R() * 6 | 0), .06, .13, 44, 'rgba(25,30,40,.6)'); P.r(.06, .21, .22, .008, 'rgba(25,30,40,.5)');
    if (variant) { P.panel(.52, .56, .4, .22, -.5, 110, .3, .5); for (let i = 0; i < 6; i++) P.r(.55, .58 + i * .03, .34, .012, 'rgba(0,0,0,.7)', 40, .9, 0); P.em(.06, .6, .3, .1, 'rgba(255,154,26,.35)'); P.text('LOCK 3', .08, .62, 30, 'rgba(30,18,6,.8)'); }
    P.panel(0, .83, 1, .17, -.35, 150, .45, .9); for (let i = 0; i < 8; i++) P.bolt(.07 + i * .123, .9, 4);
    const g = P.g, gr = g.createLinearGradient(0, .45 * P.h, 0, P.h); gr.addColorStop(0, 'rgba(120,114,106,0)'); gr.addColorStop(.6, 'rgba(120,114,106,.5)'); gr.addColorStop(1, 'rgba(98,94,88,.88)'); g.fillStyle = gr; g.fillRect(0, .45 * P.h, P.w, .55 * P.h);
    for (let i = 0; i < 400; i++) { const y = 1 - Math.pow(R(), 2.4) * .55; P.r(R(), y, .002 + R() * .012, .002 + R() * .008, `rgba(${R() < .5 ? '90,86,82' : '170,164,156'},${.3 + R() * .4})`, 140 + R() * 60, .98, 0); }
    P.streaks(8, 'rgba(30,30,34,.25)', 0, 0, 1, .5); P.scuffs(110, 0, .53, 1, .47);
  }, { grime: .35, rough: .35, bump: 3.2 });
  if (th.navy) return pbrTex(W2, H2, th.wall, .5, .25, P => { // UEN ship interior: grey upper bulkhead, gold band, navy kick panels with stencilled deck marks
    const NV = '#17274a', GD = '#c9a227', g = P.g, deck = 10 + R() * 89 | 0;
    P.panel(0, 0, 1, .1, -.3, 140, .45, .8); for (let i = 0; i < 14; i++) P.r(.08 + i * .062, .03, .04, .045, 'rgba(0,0,0,.8)', 25, .9, 0);
    P.panel(0, .1, 1, .31, .05, 172, .48, .15); P.panel(.07, .14, .86, .23, -.03, 158, .52, .15); for (let i = 0; i < 3; i++) P.r(.1, .17 + i * .07, .8, .004, 'rgba(0,0,0,.35)', 110);
    P.r(0, .41, 1, .032, GD, 150, .32, .8); P.r(0, .41, 1, .032, 'rgba(0,0,0,.16)'); P.r(0, .443, 1, .006, 'rgba(0,0,0,.55)', 60, .8, 0); // gold rail
    P.r(0, .449, 1, .551, NV, 150, .45, .25);
    P.panel(0, .455, .5, .335, .02, 168, .5, .2); P.panel(.5, .455, .5, .335, .02, 168, .5, .2);
    P.text('UES ' + (variant ? 'MERIDIAN' : 'D' + deck), .07, .49, 34, 'rgba(201,162,39,.8)'); P.r(.07, .54, .14, .006, 'rgba(201,162,39,.7)');
    g.fillStyle = 'rgba(201,162,39,.85)'; for (let k = 0; k < 3; k++) { g.beginPath(); const x = (.62 + k * .07) * P.w, y = .5 * P.h; g.moveTo(x, y + 30); g.lineTo(x + 14, y); g.lineTo(x + 28, y + 30); g.lineTo(x + 20, y + 30); g.lineTo(x + 14, y + 14); g.lineTo(x + 8, y + 30); g.fill(); }
    P.panel(0, .79, 1, .21, -.42, 150, .38, 1); for (let i = 0; i < 8; i++) P.bolt(.07 + i * .123, .815, 4.5);
    if (variant) { P.panel(.14, .15, .5, .2, -.75, 95, .15, .2); P.em(.165, .17, .45, .008, GD); for (let i = 0; i < 6; i++) P.em(.165 + (i % 2) * .23, .19 + (i >> 1) * .045, .08 + R() * .12, .012, GD); P.em(.52, .2, .08, .1, GD);
      P.panel(.6, .56, .3, .2, -.5, 120, .5, .9); for (let i = 0; i < 9; i++) P.r(.62, .575 + i * .02, .26, .009, 'rgba(0,0,0,.85)', 30, .9, 0); }
    P.scuffs(110, 0, .46, 1, .54); P.chips(36, 0, .78, 1, .22); P.chips(8, 0, .1, 1, .3); P.streaks(8, 'rgba(30,24,18,.25)');
  }, { grime: th.torch ? .6 : .32, bump: 3 });
  return null;
}
function floorTexNew(th, edge, seed = 0) {
  const acc = hexCss(th.accent), R = Math.random, FM = floorMask(edge, seed);
  if (th.style === 'earth' && edge === 2) return pbrTex(512, 512, '#a79f8c', .92, 0, P => { // open-air city paving (arena scenery 'city'): limestone setts in a running bond, moss in the joints, wear lanes
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const x = ((i + (j % 2) * .5) % 4) / 4; P.panel(x, j / 8, .25, .125, (R() - .5) * .12, 150 + R() * 20, .9, 0); }
    for (let i = 0; i < 20; i++) P.r(R(), R(), .02 + R() * .05, .006, `rgba(74,92,52,${.12 + R() * .12})`, 100, .95, 0);
    P.streaks(5, 'rgba(50,44,36,.22)'); P.scuffs(60); P.chips(6);
  }, { grime: .38, rough: .6, bump: 3 });
  if (th.style === 'earth') return pbrTex(512, 512, th.floor, .96, 0, P => { // navy wool carpet: woven grain, subtle diamond pattern, wear lanes
    const g = P.g; for (let i = 0; i < 2600; i++) { const x = R(), y = R(), l = R() < .5; P.r(x, y, l ? .01 + R() * .02 : .002, l ? .002 : .01 + R() * .02, `rgba(${R() < .5 ? '8,14,30' : '70,88,130'},${.06 + R() * .1})`, 110 + R() * 60, .98, 0); }
    g.strokeStyle = 'rgba(201,162,39,.16)'; g.lineWidth = 2; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = (i + .5) * 128, y = (j + .5) * 128; g.beginPath(); g.moveTo(x, y - 28); g.lineTo(x + 28, y); g.lineTo(x, y + 28); g.lineTo(x - 28, y); g.closePath(); g.stroke(); }
    for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(201,162,39,.1)'; g.lineWidth = 1; g.beginPath(); g.arc(256, 256, 40 + i * 28, 0, 7); g.stroke(); } // faint rosette keeps tiling seams out of sight
    if (edge) P.r(0, 0, 1, 1, 'rgba(0,0,0,.14)'); P.streaks(4, 'rgba(0,0,0,.18)');
  }, { grime: .25, rough: 1, bump: 3 });
  if (th.style === 'skyhook' && edge === 2) return pbrTex(512, 512, '#9d998f', .95, 0, P => { // weathered open-air apron: dust drifts, grit, expansion joint
    for (let i = 0; i < 24; i++) P.r(0, R(), 1, .01 + R() * .03, R() < .5 ? 'rgba(210,190,150,.14)' : 'rgba(40,38,34,.1)', 110 + R() * 70, .96, 0);
    for (let i = 0; i < 500; i++) P.r(R(), R(), .002 + R() * .006, .002 + R() * .005, `rgba(${R() < .5 ? '60,56,50' : '225,215,195'},.4)`, 100 + R() * 100, .95, 0);
    P.r(.495, 0, .01, 1, 'rgba(0,0,0,.6)', 40, .9, 0); P.r(0, .495, 1, .01, 'rgba(0,0,0,.6)', 40, .9, 0); P.streaks(6, 'rgba(30,26,22,.3)'); P.scuffs(60);
  }, { grime: .5, rough: 1, bump: 4 });
  if (th.style === 'skyhook') return pbrTex(512, 512, th.floor, .9, .05, P => { // power-floated slab: joints, tyre marks, oil, painted walkway lines
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) P.panel(i / 2, j / 2, .5, .5, (R() - .5) * .06, 150, .9, .05, fSides(FM, i, j, 2));
    for (let i = 0; i < 6; i++) P.r(0, .1 + R() * .8, 1, .012, 'rgba(10,10,10,.22)', 100, .6, 0);
    for (let i = 0; i < 5; i++) { const x = R(), y = R(), r = 18 + R() * 40, gr = P.g.createRadialGradient(x * 512, y * 512, 2, x * 512, y * 512, r); gr.addColorStop(0, 'rgba(14,12,10,.55)'); gr.addColorStop(1, 'rgba(14,12,10,0)'); P.g.fillStyle = gr; P.g.fillRect(x * 512 - r, y * 512 - r, r * 2, r * 2); }
    if (edge) for (const [x, y, w, h] of [[0, 0, 1, .04], [0, .96, 1, .04], [0, 0, .04, 1], [.96, 0, .04, 1]]) P.r(x, y, w, h, 'rgba(20,18,14,.4)');
    P.scuffs(110); P.chips(8); P.streaks(8, 'rgba(20,16,12,.3)'); for (let i = 0; i < 120; i++) P.r(R(), R(), .003 + R() * .01, .003, 'rgba(220,205,170,.25)', 150, .98, 0);
  }, { grime: .45, rough: .7, bump: 3.5 });
  if (th.style === 'luna') return pbrTex(512, 512, th.floor, .75, .5, P => { // dry-dock deck plate under a skin of regolith: boot tracks, drifts, painted lane
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { P.panel(i / 2, j / 2, .5, .5, (R() - .5) * .08, 150, .55, .8, fSides(FM, i, j, 2)); fBolts(P, FM, i, j, 2, 4.5, .035, .465); }
    P.r(.485, .1, .03, .8, 'rgba(255,154,26,.55)', 150, .7, .2);
    const g = P.g; g.globalAlpha = .6; g.globalCompositeOperation = 'screen'; g.drawImage(NOISE, 0, 0, 512, 512); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 18; i++) { const x = R(), y = R(), r = .04 + R() * .12; g.fillStyle = `rgba(120,116,110,${.18 + R() * .2})`; g.beginPath(); g.ellipse(x * 512, y * 512, r * 512, r * 300, R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 14; i++) { const x = .1 + R() * .8, y = .1 + R() * .8; P.r(x, y, .018, .04, 'rgba(40,38,36,.5)', 90, .95, 0); P.r(x + .03, y + .03, .018, .04, 'rgba(40,38,36,.5)', 90, .95, 0); }
    if (edge) P.r(0, 0, 1, .07, 'rgba(110,106,100,.55)', 170, .95, 0);
    P.scuffs(120); P.chips(12); P.streaks(6, 'rgba(14,14,16,.3)');
  }, { grime: .35, rough: .85, bump: 3.5 });
  if (th.style === 'ice' && edge === 2) return pbrTex(512, 512, '#dbe6f0', .93, 0, P => { // open snow: soft drifts, blue shadows, glints
    for (let i = 0; i < 26; i++) { const y = R(), a = R() < .5; P.r(0, y, 1, .01 + R() * .03, a ? 'rgba(255,255,255,.35)' : 'rgba(120,150,190,.2)', a ? 175 : 100, .95, 0); }
    for (let i = 0; i < 40; i++) { const x = R(), y = R(), w = .03 + R() * .1; P.r(x, y, w, w * .6, 'rgba(130,160,200,.16)', 105, .95, 0); }
    for (let i = 0; i < 300; i++) P.r(R(), R(), .002 + R() * .004, .002 + R() * .004, 'rgba(255,255,255,.8)', 200, .3, 0);
  }, { grime: .1, rough: 1, bump: 5 });
  if (th.style === 'ice') return pbrTex(512, 512, th.floor, .55, .5, P => { // composite deck with rimed seams, snow drift and patches of clear ice
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { P.panel(i / 2, j / 2, .5, .5, (R() - .5) * .08, 150, .5, .5, fSides(FM, i, j, 2)); fBolts(P, FM, i, j, 2, 4, .03, .47); }
    const g = P.g; g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = .3; g.drawImage(NOISE, 0, 0, 512, 512); g.globalAlpha = .18; g.drawImage(NOISE, 0, 0, 256, 256); g.restore();
    for (const x of [0, .5]) { P.r(x - .012, 0, .024, 1, 'rgba(236,246,255,.5)', 175, .8, 0); P.r(0, x - .012, 1, .024, 'rgba(236,246,255,.5)', 175, .8, 0); }
    for (let i = 0; i < 7; i++) { const x = R(), y = R(), w = .04 + R() * .09, h = .03 + R() * .05; P.r(x, y, w, h, 'rgba(160,200,230,.22)', 120, .12, 0); } // thin clear ice
    for (let i = 0; i < 260; i++) P.r(R(), R(), .002 + R() * .01, .002 + R() * .008, `rgba(245,250,255,${.3 + R() * .5})`, 190, .9, 0);
    if (edge) for (const [x, y, w, h] of [[0, 0, 1, .09], [0, .91, 1, .09], [0, 0, .09, 1], [.91, 0, .09, 1]]) P.r(x, y, w, h, 'rgba(238,247,255,.55)', 185, .88, 0);
    P.scuffs(80); P.r(0, .49, 1, .012, 'rgba(0,0,0,.35)', 60, .9, 0); P.r(.49, 0, .012, 1, 'rgba(0,0,0,.35)', 60, .9, 0);
  }, { grime: .3, rough: .7, bump: 4 });
  if (th.style === 'hull') return pbrTex(512, 512, th.floor, .5, .85, P => { // hull plating: big plates, bolts, painted lane lines, hazard edge
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { P.panel(i / 2, j / 2, .5, .5, (R() - .5) * .1, 150 + R() * 14, .42 + R() * .15, .85, fSides(FM, i, j, 2)); fBolts(P, FM, i, j, 2, 4.5, .035, .465); }
    P.r(.495, .1, .01, .8, 'rgba(230,190,40,.55)', 150, .6, .3);
    for (let i = 0; i < 6; i++) P.r(.1 + i * .035, .6, .02, .08, 'rgba(255,255,255,.12)', 190, .5, .8);
    if (edge) { const g = P.g; g.save(); g.beginPath(); g.rect(0, 0, 512, 512); g.rect(.1 * 512, .1 * 512, .8 * 512, .8 * 512); g.clip('evenodd'); g.fillStyle = 'rgba(14,14,16,.95)'; g.fillRect(0, 0, 512, 512); g.fillStyle = acc; for (let i = -2; i < 26; i++) { g.beginPath(); g.moveTo(i * 28, 0); g.lineTo(i * 28 + 14, 0); g.lineTo(i * 28 + 14 + 40, 512); g.lineTo(i * 28 + 40, 512); g.fill(); } g.restore(); }
    P.text('C-' + (10 + R() * 89 | 0), .1, .78, 44, 'rgba(235,235,235,.5)'); P.scuffs(200); P.chips(26); P.streaks(8, 'rgba(14,14,16,.3)');
  }, { grime: .3, rough: .4, bump: 3 });
  if (th.style === 'ring') return pbrTex(512, 512, th.floor, .7, .65, P => { // worn iron deck with scuffed walking line and plank infill
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { P.panel(i / 3, j / 3, 1 / 3, 1 / 3, (R() - .5) * .2, 150 + R() * 20, .6 + R() * .3, .7); for (const [bx, by] of [[.025, .025], [.3, .025], [.025, .3], [.3, .3]]) P.bolt(i / 3 + bx, j / 3 + by, 3.5); }
    for (let i = 0; i < 7; i++) P.panel(.18 + i * .09, .36, .08, .3, i % 2 ? -.1 : .05, 135, .9, 0);
    const g = P.g, gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(.3, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(255,230,190,.14)'); gr.addColorStop(.7, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    if (edge) P.r(0, .9, 1, .1, th.trim2 ? hexCss(th.trim2) + '66' : null, 140, .6, .5);
    P.streaks(12, 'rgba(110,50,20,.35)'); P.scuffs(230); P.chips(20);
  }, { grime: .55, rough: .6, bump: 3.5 });
  if (th.style === 'ash') return pbrTex(512, 512, th.floor, .97, 0, P => { // scoured ash plain: wind ripples, cinders, hairline cracks
    for (let i = 0; i < 14; i++) P.r(0, R(), 1, .004 + R() * .01, `rgba(${R() < .5 ? '40,36,34' : '200,196,190'},.06)`, 100 + R() * 60);
    for (let i = 0; i < 220; i++) { const s = .003 + R() * .016; P.r(R(), R(), s, s * .7, `rgba(${R() < .5 ? '30,26,24' : '190,186,180'},.25)`, 90 + R() * 120); }
    for (let i = 0; i < 12; i++) P.r(R(), R(), .01 + R() * .02, .01, 'rgba(210,90,30,.35)', 150);
    const g = P.g; g.strokeStyle = 'rgba(10,8,8,.45)'; for (let i = 0; i < 9; i++) { let x = R() * 512, y = R() * 512; g.lineWidth = 1 + R() * 1.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (R() - .5) * 50; y += (R() - .5) * 50; g.lineTo(x, y); } g.stroke(); }
  }, { grime: .55, rough: 1, bump: 5 });
  return null;
}

// ceiling per style: coffered plaster (earth), board-marked concrete soffit (skyhook), composite tiles with a safety stripe (luna), metal tiles with a navy inlay (UEN ships)
function ceilTex(th, seed = 0) {
  const R = Math.random;
  if (th.style === 'earth') return pbrTex(512, 512, th.ceil, .92, 0, P => {
    P.panel(0, 0, 1, 1, .02, 150, .9, 0); P.panel(.08, .08, .84, .84, -.14, 100, .9, 0); P.panel(.14, .14, .72, .72, .05, 150, .9, 0); P.panel(.3, .3, .4, .4, -.08, 125, .9, 0);
    P.r(.08, .08, .84, .008, '#c9a227', 150, .35, 1); P.r(.08, .912, .84, .008, '#c9a227', 150, .35, 1); P.r(.08, .08, .008, .84, '#c9a227', 150, .35, 1); P.r(.912, .08, .008, .84, '#c9a227', 150, .35, 1);
    P.streaks(5, 'rgba(90,80,60,.08)'); for (let i = 0; i < 160; i++) P.r(R(), R(), .003 + R() * .01, .003, 'rgba(120,110,90,.12)', 120, .95, 0);
  }, { grime: .12, rough: .3, bump: 2 });
  if (th.style === 'skyhook') return pbrTex(512, 512, th.ceil, .93, .05, P => {
    for (let i = 0; i < 8; i++) { P.r(0, i / 8, 1, 1 / 8, null, 140 + (i % 2) * 18, .93, .05); P.r(0, i / 8, 1, .004, 'rgba(0,0,0,.4)', 60, .9, 0); }
    P.r(.495, 0, .01, 1, 'rgba(0,0,0,.5)', 40, .9, 0); for (const y of [.06, .94]) for (const x of [.1, .5, .9]) P.bolt(x, y, 4);
    P.streaks(14, 'rgba(40,36,30,.35)'); P.streaks(5, 'rgba(120,70,30,.3)'); P.scuffs(40);
  }, { grime: .5, rough: .6, bump: 3.5 });
  const base = P => { P.panel(0, 0, 1, 1, -.12, 150, .7, .3); P.panel(.06, .06, .88, .88, .04, 170, .65, .3);
    if (seed) { P.panel(.06, .3, .88, .4, -.06, 150, .7, .4); for (const y of [.3, .7]) P.r(.06, y, .88, .01, 'rgba(0,0,0,.4)', 80, .9, 0); for (let i = 0; i < 4; i++) P.bolt(.2 + i * .2, .5, 3.5); } /* second ceiling tile: plain access panel, no louvre */
    else { P.panel(.2, .2, .6, .6, -.2, 120, .7, .5); for (let i = 0; i < 7; i++) P.r(.24, .25 + i * .075, .52, .035, 'rgba(0,0,0,.6)', 50, .9, 0); }
    for (const x of [.03, .97]) for (const y of [.03, .97]) P.bolt(x, y, 4); };
  return pbrTex(512, 512, th.ceil, .7, .3, P => { base(P);
    if (th.navy) { P.r(.1, .1, .8, .8, 'rgba(20,38,72,.42)'); P.r(.1, .1, .8, .006, '#c9a227', 150, .4, .9); P.r(.1, .894, .8, .006, '#c9a227', 150, .4, .9); }
    if (th.style === 'luna') P.r(.46, 0, .08, 1, 'rgba(255,154,26,.85)', 150, .5, .2);
  }, { grime: .4 });
}

// ---------------------------------------------------------------- sky
const SKY_FS = `
uniform float uMode; uniform vec3 uN1,uN2,uPD,uPC,uSun; varying vec3 vD;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+1.7;a*=.5;}return s;}
vec3 stars(vec3 d,float k,float th){vec3 p=d*k;vec3 ip=floor(p);vec3 fp=fract(p)-.5;float h=hash(ip);
 vec3 o=(vec3(hash(ip+3.1),hash(ip+7.3),hash(ip+11.7))-.5)*.6;float s=step(th,h)*smoothstep(.16,.0,length(fp-o));
 return vec3(s*s)*(.5+2.5*fract(h*37.))*mix(vec3(.65,.78,1.),vec3(1.,.82,.6),fract(h*91.));}
vec3 body(vec3 d,vec3 pd,float cr,vec3 pc,vec3 base,float ring,float day){
 float c=dot(d,pd);float sr=sqrt(1.-cr*cr);vec3 u=d-pd*c;float l=length(u)/sr;vec3 col=base;
 if(c>0.&&l<1.){vec3 n=normalize(u/sr-pd*sqrt(1.-l*l));float li=smoothstep(-.08,.5,dot(n,uSun));
  float bands=fbm(n*vec3(2.,9.,2.)+3.+fbm(n*4.)*1.2);vec3 surf=mix(pc*.45,pc*1.25,bands);surf=mix(surf,vec3(.9,.92,.95),smoothstep(.62,.8,fbm(n*6.+9.))*.5);
  float fres=pow(l,4.);col=surf*li*1.4+mix(pc,vec3(.5,.7,1.),.6)*fres*li*1.2+pc*.012;if(day>0.)col=mix(base,base*.55+col*.6,li);}
 else if(c>0.){col+=mix(pc,vec3(.5,.7,1.),.5)*smoothstep(1.22,1.,l)*smoothstep(1.,1.02,l)*.5*smoothstep(-.3,.4,dot(normalize(u),uSun));}
 if(ring>0.&&c>0.){vec3 ax=normalize(cross(pd,vec3(.2,1.,.1)));vec3 ay=cross(pd,ax);vec2 q=vec2(dot(u,ax),dot(u,ay)*3.4)/sr;float rr=length(q);
  if(rr>1.35&&rr<2.3&&!(l<1.&&dot(u,ay)>0.))col+=pc*(.25+.35*noise(vec3(rr*38.)))*smoothstep(1.35,1.45,rr)*smoothstep(2.3,2.1,rr)*smoothstep(0.,.3,c)*.55;}
 return col;}
void main(){vec3 d=normalize(vD);vec3 col;
 if(uMode<.5||(uMode>1.5&&uMode<2.5)){col=stars(d,150.,.985)*2.2+stars(d.zxy,80.,.99)*1.6+stars(d.yzx,300.,.975)*.9;
  float band=exp(-pow(dot(d,normalize(vec3(.3,.8,-.4)))*3.2,2.));col+=vec3(.5,.55,.7)*band*fbm(d*9.)*(uMode>1.5?.06:.22)+stars(d,420.,.93)*band*.7;
  vec3 w=d*2.2+vec3(fbm(d*3.+1.),fbm(d*3.+5.),fbm(d*3.+9.))*1.6;float n=fbm(w+3.);float n2=fbm(w*2.1-n*2.);
  float dust=smoothstep(.35,.7,fbm(w*3.5+20.));col+=(uN1*pow(n,3.2)*2.2+uN2*pow(n2,4.)*2.6)*(1.-dust*.75);
  col=body(d,uPD,uMode>1.5?.84:.93,uPC,col,1.,0.);
  float s=max(dot(d,uSun),0.);col+=vec3(1.,.95,.85)*(pow(s,4000.)*60.+pow(s,60.)*.25);}
 else if(uMode>2.5&&uMode<3.5){float h=d.y;float s=max(dot(d,uSun),0.);
  vec3 hor=vec3(.62,.22,.12),zen=vec3(.12,.055,.055);col=mix(hor,zen,pow(smoothstep(-.02,.8,h),.55));
  float cl=fbm(vec3(d.xz/(abs(h)+.25)*1.3,2.)+fbm(d*3.)*.8);col*=.5+.95*cl;col=mix(col,vec3(.5,.2,.12),smoothstep(.4,.9,fbm(d*5.+4.))*.25*smoothstep(0.,.5,h));
  col+=vec3(1.,.35,.16)*(pow(s,10.)*.35+pow(s,60.)*.5+pow(s,1200.)*2.5);
  float az=atan(d.z,d.x);float hh=hash(vec3(floor(az*9.),3.,1.));float fx=abs(fract(az*9.)-.5);
  float top=.012+.03*fbm(vec3(az*3.,1.,7.))+step(.78,hh)*step(fx,.04+.04*hh)*(.04+.17*hh);
  col=mix(col,mix(vec3(.2,.1,.08),hor*.5,smoothstep(.0,.06,h)),smoothstep(top+.003,top-.003,h));}
 else if(uMode>4.5&&uMode<5.5){float h=d.y;float s=max(dot(d,uSun),0.); // Geneva daylight: blue sky with broken cumulus, Jura and Alps (snow caps) beyond Lake Geneva
  vec3 hor=vec3(.72,.84,.98),zen=vec3(.1,.34,.85);col=mix(hor,zen,pow(smoothstep(0.,.8,h),.55));
  col+=vec3(1.,.96,.88)*(pow(s,12.)*.2+pow(s,500.)*1.5);
  float cl=fbm(vec3(d.xz/(abs(h)+.3)*1.3,4.)+fbm(d*2.)*.6);float cm=smoothstep(.54,.76,cl)*smoothstep(-.05,.2,h);col=mix(col,vec3(1.1,1.1,1.12)*(.8+.3*cl),cm*.9);
  float az=atan(d.z,d.x);float m=.03+.14*fbm(vec3(az*2.4,2.,3.))+.05*fbm(vec3(az*11.,5.,1.));
  vec3 rock=mix(vec3(.2,.3,.24),vec3(.42,.44,.4),fbm(vec3(az*30.,h*60.,2.)));rock=mix(rock,vec3(.96,.97,1.),smoothstep(m*.5,m*.85,h)*step(.06,m));rock=mix(rock,hor*.9,.3*(1.-smoothstep(0.,m,h)));
  col=mix(col,rock,smoothstep(m+.005,m-.005,h)*step(0.,h));
  if(h<=0.){float rip=fbm(vec3(az*80.,h*500.,1.));vec3 wat=mix(vec3(.12,.3,.5),vec3(.6,.75,.92),smoothstep(-.35,0.,h))*(.85+.3*rip);
   float shore=smoothstep(-.03,-.006,h);vec3 land=mix(vec3(.28,.38,.22),vec3(.5,.5,.44),fbm(vec3(az*30.,2.,2.)));col=mix(wat,land,shore*smoothstep(.45,.65,fbm(vec3(az*3.,7.,1.))));}}
 else if(uMode>5.5&&uMode<6.5){float h=d.y;float s=max(dot(d,uSun),0.); // thin high-altitude sky, Andes, cloud sea, glowing tether
  vec3 hor=vec3(.42,.6,.92),zen=vec3(.02,.09,.38);col=mix(hor,zen,pow(smoothstep(0.,.4,h),.7));
  col+=vec3(1.,.97,.9)*(pow(s,6.)*.15+pow(s,150.)*.5+pow(s,3000.)*30.);
  float ci=fbm(vec3(d.xz/(abs(h)+.2)*.8,8.));col=mix(col,vec3(.95,.97,1.),smoothstep(.5,.8,ci)*.35*smoothstep(0.,.4,h));
  float az=atan(d.z,d.x);float m=.02+.15*pow(1.-abs(2.*fbm(vec3(az*2.6,4.,2.))-1.),2.5)+.03*fbm(vec3(az*14.,2.,6.));
  vec3 rock=mix(vec3(.2,.15,.13),vec3(.5,.43,.38),fbm(vec3(az*18.,h*40.,3.)));rock=mix(rock,vec3(.97,.98,1.),smoothstep(m*.38,m*.5,h+.01*fbm(vec3(az*70.,h*200.,4.))));rock=mix(rock,hor*.9,.03+.12*(1.-smoothstep(0.,m,h)));
  col=mix(col,rock,smoothstep(m+.0012,m-.0012,h)*step(0.,h));
  if(h<=0.){float cs=fbm(vec3(d.xz/(abs(h)+.08)*.5,5.));col=mix(vec3(.34,.46,.68),vec3(.96,.97,1.),smoothstep(.3,.65,cs));col=mix(col,hor*1.1,smoothstep(-.03,0.,h));}
  float da=abs(az-1.15);da=min(da,6.2832-da);float lat=da*sqrt(max(1.-h*h,0.)),w=.0035*(1.5-h*.8);
  float tl=(smoothstep(w,w*.3,lat)+smoothstep(w*8.,0.,lat)*.12)*smoothstep(-.02,.05,h);col+=vec3(1.4,1.25,.9)*tl*1.1;}
 else if(uMode>6.5){float h=d.y;float s=max(dot(d,uSun),0.); // lunar sky: black, huge lit Earth, harsh sun, grey regolith horizon
  col=stars(d,150.,.985)*2.2+stars(d.zxy,80.,.99)*1.6+stars(d.yzx,300.,.975)*.9;
  col=body(d,uPD,.955,uPC,col,0.,0.);
  col+=vec3(1.,.96,.88)*(pow(s,3500.)*80.+pow(s,50.)*.3);
  float az=atan(d.z,d.x);float m=.01+.03*fbm(vec3(az*5.,1.,9.))+.012*fbm(vec3(az*30.,4.,2.));
  float sl=.55+.45*smoothstep(-.3,.8,dot(vec3(cos(az),0.,sin(az)),uSun));vec3 reg=vec3(.22,.21,.2)*sl*(.7+.5*fbm(vec3(az*60.,h*80.,3.)));
  col=mix(col,reg,smoothstep(m+.003,m-.003,h));}
 else if(uMode>3.5&&uMode<4.5){float h=d.y;float s=max(dot(d,uSun),0.);
  vec3 hor=vec3(.58,.7,.86),zen=vec3(.24,.42,.74);col=mix(hor,zen,pow(smoothstep(0.,.9,h),.5));
  float cl=fbm(vec3(d.xz/(abs(h)+.3)*1.2,5.));col=mix(col,vec3(.92,.95,1.),smoothstep(.35,.8,cl)*.55*smoothstep(-.1,.3,h));
  col+=vec3(1.,.97,.9)*(pow(s,6.)*.2+pow(s,90.)*.3);
  float az=atan(d.z,d.x);float m=.03+.1*fbm(vec3(az*2.2,2.,3.))+.05*fbm(vec3(az*9.,5.,1.));
  vec3 rock=mix(vec3(.46,.56,.7),vec3(.7,.78,.88),smoothstep(m-.08,m,h));col=mix(col,rock,smoothstep(m+.008,m-.008,h)*.85);
  float gr=fbm(vec3(d.x/(abs(h)+.1)*.8,d.z/(abs(h)+.1)*.8,9.));col=mix(col,vec3(.78,.85,.92)*(.85+.3*gr),smoothstep(.0,-.05,h));}
 else{float h=d.y;float s=max(dot(d,uSun),0.);
  vec3 zen=vec3(.07,.16,.38),hor=vec3(.95,.55,.33);col=mix(hor,zen,pow(smoothstep(-.05,.75,h),.6));
  col+=vec3(1.,.55,.25)*pow(s,8.)*.3+vec3(1.,.8,.55)*pow(s,120.)*.8+vec3(1.,.95,.85)*pow(s,3000.)*40.;
  col+=stars(d,150.,.985)*smoothstep(.3,.8,h)*.8;col=body(d,uPD,.985,vec3(.85,.78,.7),col,0.,1.);
  float cl=fbm(vec3(d.xz/(abs(h)+.12)*.9,3.));col=mix(col,mix(vec3(1.25,.7,.45),vec3(.9,.8,.8),h*2.),smoothstep(.5,.8,cl)*.5*smoothstep(.02,.3,h));
  float az=atan(d.z,d.x);float m=.015+.07*fbm(vec3(az*2.5,1.,7.))+.02*fbm(vec3(az*14.,3.,2.));
  vec3 rock=mix(vec3(.5,.31,.2),vec3(.95,.6,.38),smoothstep(m-.06,m,h)*.8);col=mix(col,rock,smoothstep(m+.004,m-.004,h));
  col=mix(col,vec3(.86,.55,.36),smoothstep(.0,-.1,h));}
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function makeSky(th) {
  const sun = new THREE.Vector3(.5, th.sunY ?? (th.sky ? .36 : .3), -.62).normalize();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uMode: { value: th.skyMode ?? th.sky ?? 0 }, uN1: { value: new THREE.Vector3(...(th.neb1 || [0, 0, 0])) }, uN2: { value: new THREE.Vector3(...(th.neb2 || [0, 0, 0])) },
      uPD: { value: new THREE.Vector3(-.75, .32, -.55).normalize() }, uPC: { value: new THREE.Vector3(...(th.planet || [1, 1, 1])) }, uSun: { value: sun } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY_FS,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = 1; // after the opaque level: walls hide most of the expensive sky shader (depth test) mesh.layers.set(1);
  return { mesh, sun };
}
// Image-based lighting: prefilter a tiny stand-in room (or the outdoor sky) lit in the theme's colours.
export function makeEnv(renderer, world, hdri) { // hdri = equirect texture (fps-hdri.js) for the planet themes: real-sky reflections/IBL instead of the procedural probe
  if (hdri) { const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(hdri); pm.dispose(); hdri.dispose(); return rt; }
  const th = world.th, s = new THREE.Scene(), basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  if (th.sky) { const sk = new THREE.Mesh(world.sky.mesh.geometry, world.sky.mesh.material); s.add(sk); const gnd = new THREE.Mesh(new THREE.CircleGeometry(280, 24).rotateX(-Math.PI / 2), basic(th.floor, .55)); gnd.position.y = -1.6; s.add(gnd); }
  else {
    const room = new THREE.Mesh(B(14, 4, 14), [basic(th.wall, .16), basic(th.wall, .16), basic(th.ceil, .1), basic(th.floor, .1), basic(th.wall, .16), basic(th.wall, .16)]); room.position.y = .4; s.add(room);
    const L = new THREE.Color(th.light[0], th.light[1], th.light[2]), pg = new THREE.PlaneGeometry(2.6, 1.3).rotateX(Math.PI / 2);
    for (const [x, z] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5], [0, 0]]) { const p = new THREE.Mesh(pg, basic(L, 7)); p.position.set(x, 2.35, z); s.add(p); }
    const sg = new THREE.CylinderGeometry(6.9, 6.9, .1, 4, 1, true).rotateY(Math.PI / 4); for (const [y, c, k] of [[2.0, th.accent, 2.5], [-1.3, th.trim2 || th.accent, 1.2]]) { const st = new THREE.Mesh(sg, basic(c, k)); st.position.y = y; s.add(st); }
  }
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, th.sky ? 0 : .03, .1, 400); pm.dispose();
  s.traverse(o => { if (o.isMesh && o.geometry !== world.sky.mesh.geometry) { o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose(); } });
  return rt;
}


// ---------------------------------------------------------------- theme decor (instanced, one draw call per kind)
// Local frame of a face instance: x along the wall, +z into the room, y up (same as the wall kit).
function decor(style, g, k) {
  const { L, th, faces, cells, hash, cx, cellLight, put, inst, all, kitM, W, H } = k, open8 = (x, y) => { let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && L.open(x + i, y + j)) n++; return n; };
  const hot = (c, m = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(m) }), cloth = pbrMat({ side: THREE.DoubleSide, envMapIntensity: .6 });
  const pick = (arr, mod, r) => arr.filter(f => hash(f.x * 7 + f.i * 3, f.y * 11 + f.j * 5) % mod === r);
  if (style === 'ice') { // icicles hanging under the cornice
    const ic = [], rnd = (i) => ((i * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 9; i++) { const l = .14 + rnd(i) * .42, r = .02 + rnd(i + 3) * .035; ic.push([new THREE.ConeGeometry(r, l, 6), T(-.9 + i * .225 + (rnd(i + 7) - .5) * .1, WALL_H - .3 - l / 2, .06 + rnd(i + 5) * .08, 0, 0, Math.PI), 0xdff0ff, .12, .1]); }
    const fs = faces.filter(f => !f.win && !f.out && hash(f.x * 5 + f.i, f.y * 3 + f.j) % 3 === 0), m = inst(merge(ic), kitM, fs.length, false); all.push(m);
    for (const f of fs) put(m, f.px, 0, f.pz, cellLight(f.x, f.y).clone().multiplyScalar(1.6), 1, 1, 1, f.ry); return;
  }
  if (style === 'ring') { // cloth awnings with lanterns, hydroponic planter troughs under grow-lamps
    const cols = [[0xc9622e, 0xe8d8b8], [0x2e7a6e, 0xe8d8b8], [0x8a3a30, 0xd8c8a0]], parts = [], N = 8, w = (CELL - .12) / N;
    for (let i = 0; i < N; i++) { const c = i % 2 ? 0xe4d6b4 : 0xb85a2a; parts.push([new THREE.PlaneGeometry(w, 1.1), T(-CELL / 2 + .06 + w * (i + .5), 2.7, .55, -1.2, 0, 0), c, .95, 0]); parts.push([new THREE.PlaneGeometry(w, .22), T(-CELL / 2 + .06 + w * (i + .5), 2.38, 1.02), c, .95, 0]); }
    // plane default faces +z; tilt about x so the far (room-side) edge droops
    const aw = merge(parts.map(([ge, m, c, ro, me]) => [ge, m, c, ro, me])), rods = merge([[Cy(.018, .018, 1.1, 6), T(-.85, 2.6, .5, Math.PI / 2 - .4), 0x2c2a28, .5, .8], [Cy(.018, .018, 1.1, 6), T(.85, 2.6, .5, Math.PI / 2 - .4), 0x2c2a28, .5, .8], [Cy(.012, .012, .35, 5), T(0, 2.12, 1.0), 0x2c2a28, .5, .8]]);
    const fs = faces.filter(f => !f.win && !f.out && hash(f.x * 5 + f.i, f.y * 3 + f.j) % 4 === 0), A = inst(aw, cloth, fs.length, false), Rr = inst(rods, kitM, fs.length, false), lamp = inst(new THREE.SphereGeometry(.09, 8, 6), hot(0xffb060, 3), fs.length, false, false); all.push(A, Rr, lamp);
    for (const f of fs) { const c = cellLight(f.x, f.y).clone().multiplyScalar(1.5); put(A, f.px, 0, f.pz, c, 1, 1, 1, f.ry); put(Rr, f.px, 0, f.pz, c, 1, 1, 1, f.ry); const ca = Math.cos(f.ry), sa = Math.sin(f.ry); put(lamp, f.px + sa * .98, 1.98, f.pz + ca * .98, null); }
    const leaf = (a, b) => new THREE.SphereGeometry(.2, 8, 6), pl = [[RB(1.7, .42, .5, .05), T(0, .21, .3), 0x3a3a3c, .6, .8], [B(1.56, .02, .38), T(0, .42, .3), 0x2a1c12, .95, 0], [B(1.8, .05, .06), T(0, 1.55, .3), 0x2c2e30, .5, .8], [B(1.5, .04, .1), T(0, 1.52, .3), 0xffd0ff, .3, 0]];
    for (let i = 0; i < 9; i++) pl.push([new THREE.SphereGeometry(.17, 8, 6), T(-.7 + i * .175, .56 + (i % 3) * .04, .3, 0, 0, 0, 1, .75 + (i % 2) * .3, 1), i % 3 ? 0x3fa03a : 0x62c04a, .7, 0]);
    pl.push([Cy(.012, .012, 1.1, 5), T(-.85, .98, .3), 0x2c2e30, .5, .8], [Cy(.012, .012, 1.1, 5), T(.85, .98, .3), 0x2c2e30, .5, .8]);
    const pf = faces.filter(f => !f.win && !f.out && hash(f.x * 3 + f.i, f.y * 7 + f.j) % 4 === 1 && open8(f.x, f.y) >= 5 && L.open(f.x - f.i * 2, f.y - f.j * 2) && !L.doors.some(d => Math.abs(d.x - f.x) + Math.abs(d.y - f.y) < 3)), P = inst(merge(pl), kitM, pf.length, true), lamps = inst(B(1.5, .04, .1), hot(0xff9cf0, 1.6), pf.length, false, false); all.push(P, lamps);
    for (const f of pf) { put(P, f.px, 0, f.pz, cellLight(f.x, f.y).clone().multiplyScalar(1.7), 1, 1, 1, f.ry); const ca = Math.cos(f.ry), sa = Math.sin(f.ry); put(lamps, f.px + sa * .3, 1.5, f.pz + ca * .3, null, 1, 1, 1, f.ry); }
    return;
  }
  if (style === 'hull') { // antennas, turrets and radiator boxes standing on the wall tops
    const IR = 0x3b4046, WH = 0xcfd4d8, mast = merge([[Cy(.05, .08, 3.4, 8), T(0, 1.7, 0), IR, .4, .9], [B(1.1, .04, .04), T(0, 2.9, 0), IR, .4, .9], [B(.8, .04, .04), T(0, 2.4, 0, 0, 1.2, 0), IR, .4, .9], [Cy(.4, .02, .12, 14), T(.35, 3.2, 0, 0, 0, 1.0), WH, .4, .6], [Cy(.015, .015, .5, 5), T(.35, 3.2, 0, 0, 0, 1.0), IR, .4, .9], [Cy(.3, .35, .2, 10), T(0, .1, 0), IR, .5, .8]]),
      tur = merge([[Cy(.55, .65, .3, 14), T(0, .15, 0), IR, .45, .85], [new THREE.SphereGeometry(.45, 14, 8, 0, 6.283, 0, 1.4), T(0, .3, 0, 0, 0, 0, 1, .8, 1), 0x7c828a, .35, .8], [Cy(.07, .07, 1.3, 10), T(.17, .55, -.7, Math.PI / 2), 0x23262a, .35, .9], [Cy(.07, .07, 1.3, 10), T(-.17, .55, -.7, Math.PI / 2), 0x23262a, .35, .9], [B(.5, .12, .2), T(0, .62, .05), IR, .5, .8]]),
      rad = merge([[RB(1.3, .45, .8, .05), T(0, .22, 0), 0x6a7078, .5, .8], ...[0, 1, 2, 3, 4, 5].map(i => [B(1.1, .3, .03), T(0, .62, -.3 + i * .12), 0xa0a6ac, .45, .8]), [B(.5, .15, .5), T(.9, .08, 0), th.accent === 0xffb040 ? 0xb88a20 : 0x888, .6, .5]]);
    const tops = cells.wall[0].concat(cells.wall[1]).filter(([x, y]) => hash(x * 3, y * 5) % 5 === 0 && open8(x, y) > 0), kinds = [mast, tur, rad], ms = kinds.map(ge => inst(ge, kitM, tops.length, true)); all.push(...ms);
    const beacon = inst(new THREE.SphereGeometry(.07, 8, 6), hot(0xff3020, 3), tops.length, false, false); all.push(beacon);
    for (const [x, y] of tops) { const h = hash(x, y), kd = h % 3 === 0 ? 0 : h % 3 === 1 ? 1 : 2, c = cellLight(x, y).clone().multiplyScalar(2); put(ms[kd], cx(x) + ((h >> 3) % 5 - 2) * .2, WALL_H, cx(y) + ((h >> 6) % 5 - 2) * .2, c, 1, 1, 1, (h % 8) * .785); if (kd === 0) put(beacon, cx(x), WALL_H + 3.45, cx(y), null); }
    return;
  }
  if (style === 'ash') { // ring of ruined iron towers on the horizon
    const IR = 0x2e2420, tw = [0, 1, 2].map(v => { const parts = [], hgt = 22 + v * 9, w = 3.4 + v * .6, n = 7;
      for (let i = 0; i < n; i++) { const y0 = i * hgt / n, y1 = (i + 1) * hgt / n, wi = w * (1 - i / n * .45); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push([Cy(.14, .18, y1 - y0 + .1, 5), T(sx * wi / 2, (y0 + y1) / 2, sz * wi / 2), IR, .85, .3]); parts.push([B(wi, .1, wi), T(0, y1, 0), IR, .9, .3]); for (const [sx, ry] of [[1, 0], [-1, 0]]) parts.push([B(.1, y1 - y0, wi * 1.28), T(sx * wi / 2, (y0 + y1) / 2, 0, 0, 0, sx * .0), IR, .9, .3]); }
      parts.push([B(w * .9, 1.4, w * .9), T(.3, hgt + .5, 0, 0, .3, .2), IR, .9, .3], [Cy(.1, .14, 7, 5), T(-.8, hgt + 3.4, .4, .15, 0, -.35), IR, .9, .3]); return merge(parts); });
    const cxm = W * CELL / 2, czm = H * CELL / 2, R0 = Math.max(W, H) * CELL * .75 + 25, n = 34, ms = tw.map(ge => inst(ge, kitM, n, false, false)); all.push(...ms); const cnt = [0, 0, 0];
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (hash(i, 1) % 100) * .004, r = R0 + (hash(i, 2) % 100) * .9, v = hash(i, 3) % 3, sc = .8 + (hash(i, 4) % 50) / 100; put(ms[v], cxm + Math.cos(a) * r, -1, czm + Math.sin(a) * r, col3.setRGB(.8, .72, .7), sc, sc, sc, (hash(i, 5) % 10) * .6); }
  }
}
const col3 = new THREE.Color();

// ---------------------------------------------------------------- photo-scan layer
// A scanned material (src/fps-materials.js) is added on top of the procedural texture of the same slot, never instead of it:
// the procedural painter keeps the theme identity (navy kick panels, gold rail, hazard stripes, stencils, emissive strips), the scan adds
// photographic detail. Projection is world-space and axis-aligned (dominant axis of the face normal, `tile` metres per repeat) so walls, floors,
// ceilings and crates never stretch. Per fragment: albedo *= scan/mean (detail around the theme colour), normal += scan normal (UDN), roughness
// varies with the scan, scan AO + baked contact AO darken only the indirect light, optional parallax occlusion (high quality only).
const SCAN_CFG = { k: 1.8, nk: 1.6, rk: 1.2, rm: .35, ao: 1, con: 1, pom: .03, macro: .22, chr: .6, dirt: 1, tint: .14 }; // per-theme overrides in THEMES[x].scan (dirt = world-space grime strength, tint = per-cell brightness jitter)
const SCAN_VS = `varying vec3 vSwp;varying vec3 vSwn;`;
const SCAN_VS_MAIN = `vec4 swp=vec4(transformed,1.);vec3 swn=objectNormal;
#ifdef USE_INSTANCING
swp=instanceMatrix*swp;swn=mat3(instanceMatrix)*swn;
#endif
vSwp=(modelMatrix*swp).xyz;vSwn=normalize(mat3(modelMatrix)*swn);`;
// SCAN_TEX = a scan set is bound; without it the same patch still adds world-space macro tint, per-cell jitter, grime streaks/stains and contact AO to the procedural texture.
// SCAN_LITE (low tier) drops the second, rotated scan layer and the streak noise.
const SCAN_FS_HEAD = `varying vec3 vSwp;varying vec3 vSwn;
uniform sampler2D uOcc;uniform vec3 sMean;uniform vec4 sK,sK2,sD;uniform float sCon,sChr;uniform vec2 uOccXf;uniform float uPOM;
#ifdef SCAN_TEX
uniform sampler2D sMap,sNor,sRgh;
#endif
#ifdef SCAN_AO
uniform sampler2D sAo;
#endif
#ifdef SCAN_DISP
uniform sampler2D sDisp;uniform float sPom;
#endif
float sH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float sN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sH(i),sH(i+vec2(1,0)),f.x),mix(sH(i+vec2(0,1)),sH(i+vec2(1,1)),f.x),f.y);}`;
const SCAN_FS_SETUP = `vec3 sAb=abs(vSwn),sU,sV,sNn;vec2 suv;
if(sAb.y>=sAb.x&&sAb.y>=sAb.z){sU=vec3(1,0,0);sV=vec3(0,0,1);sNn=vec3(0,sign(vSwn.y),0);suv=vSwp.xz;}
else if(sAb.x>=sAb.z){sU=vec3(0,0,1);sV=vec3(0,1,0);sNn=vec3(sign(vSwn.x),0,0);suv=vSwp.zy;}
else{sU=vec3(1,0,0);sV=vec3(0,1,0);sNn=vec3(0,0,sign(vSwn.z));suv=vSwp.xy;}
vec2 sWorld=suv;
#ifdef SCAN_TEX
suv/=sK2.x;vec2 sdx=dFdx(suv),sdy=dFdy(suv);
#endif
#ifdef SCAN_DISP
if(uPOM>.5){vec3 sVv=cameraPosition-vSwp;float sd=length(sVv);if(sd<9.){sVv/=sd;
 vec2 dir=-vec2(dot(sVv,sU),dot(sVv,sV))/max(abs(dot(sVv,sNn)),.2)*sPom/sK2.x*(1.-sd/9.);
 const int N=10;float ly=1./float(N),cd=0.,ph,pd=0.;vec2 uv=suv,st=dir*ly;float h=textureGrad(sDisp,uv,sdx,sdy).r;ph=h;
 for(int i=0;i<N;i++){if(cd>=1.-h)break;pd=cd;ph=h;uv+=st;h=textureGrad(sDisp,uv,sdx,sdy).r;cd+=ly;}
 float a=(1.-h)-cd,b=(1.-ph)-pd;suv=uv-st*clamp(a/(a-b-1e-5),0.,1.);}}
#endif
#if defined(SCAN_TEX) && !defined(SCAN_LITE)
vec2 suv2=mat2(.8,.6,-.6,.8)*suv*1.37+vec2(.31,.73);float sW=smoothstep(.3,.7,sN(sWorld*.31+4.));
#endif
float sMac=sN(sWorld/6.5)*.65+sN(sWorld/2.3+7.)*.35;
vec3 sPc=floor((vSwp-sNn*.01)/vec3(2.,4.,2.));float sCh=sH(sPc.xz+sPc.y*7.31+vec2(3.7,1.3));
float sOc=texture2D(uOcc,(vSwp.xz+sNn.xz*.5)*uOccXf).r;
float sDirt=0.;
#ifndef SCAN_LITE
{float sFl=step(.5,sNn.y),sCe=step(sNn.y,-.5);
 float dW=exp(-vSwp.y*1.25)*(.45+.55*sN(sWorld*vec2(2.3,1.1)+sCh*5.))+smoothstep(.6,.88,sN(vec2(sWorld.x*8.+sCh*9.,sWorld.y*.35)))*(.3+.7*smoothstep(0.,3.4,4.-vSwp.y))*.6;
 float dF=smoothstep(.58,.82,sN(sWorld/1.8+sCh*5.))*.65+sOc*.55+smoothstep(.7,.9,sN(vec2(sWorld.x*.5,sWorld.y*3.)))*.25;
 float dC=smoothstep(.62,.85,sN(sWorld/2.4+3.))*.45+sOc*.3;
 sDirt=clamp(mix(mix(dW,dF,sFl),dC,sCe),0.,1.)*sD.x;}
#endif`;
const SCAN_FS_ALBEDO = `{
#ifdef SCAN_TEX
vec3 sr=texture2D(sMap,suv).rgb/sMean;
#ifndef SCAN_LITE
{vec3 r2=texture2D(sMap,suv2).rgb/sMean;sr=mix(sr,r2,sW);sr=1.+(sr-1.)/sqrt(sW*sW+(1.-sW)*(1.-sW));}
#endif
sr=clamp(sr,.25,2.6);sr=mix(vec3(dot(sr,vec3(.2126,.7152,.0722))),sr,sChr);diffuseColor.rgb*=max(vec3(.2),vec3(1.)+(sr-1.)*sK.x);
#endif
diffuseColor.rgb*=(1.+(sMac-.5)*sK2.w)*(1.+(sCh-.5)*sD.y)*mix(vec3(1.),vec3(.5,.46,.42),sDirt*.85);}`;
const SCAN_FS_ROUGH = `
#ifdef SCAN_TEX
float sRg=texture2D(sRgh,suv).g;roughnessFactor=mix(roughnessFactor,sRg,sK.w)+(sRg-sK2.y)*sK.z;
#endif
roughnessFactor=clamp(roughnessFactor+(sMac-.5)*.12+sDirt*.22,.06,1.);`;
const SCAN_FS_NORMAL = `
#ifdef SCAN_TEX
{vec3 sNm=texture2D(sNor,suv).xyz*2.-1.;
#ifndef SCAN_LITE
vec3 n2=texture2D(sNor,suv2).xyz*2.-1.;n2.xy=mat2(.8,-.6,.6,.8)*n2.xy;sNm.xy=mix(sNm.xy,n2.xy,sW)/sqrt(sW*sW+(1.-sW)*(1.-sW));
#endif
normal=normalize(normal+(viewMatrix*vec4(sU*sNm.x+sV*sNm.y,0.)).xyz*sK.y);}
#endif`;
const SCAN_FS_AO = `{float sAoV=1.;
#ifdef SCAN_AO
sAoV=mix(1.,texture2D(sAo,suv).r,sK2.z);
#endif
float oc=sOc,con=1.;
#if SCAN_KIND==0
con=(1.-.5*oc)*(1.-.5*exp(-vSwp.y*2.4))*(1.-.4*exp(-(4.-vSwp.y)*2.6));
#elif SCAN_KIND==1
con=1.-.6*oc;
#else
con=(1.-.3*oc)*(1.-.4*exp(-vSwp.y*3.));
#endif
con=mix(1.,con,sCon);float ao=sAoV*con;
reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=mix(1.,ao,.8);reflectedLight.directDiffuse*=mix(1.,con,.35);}`;
// average colour (linear) / roughness of a loaded texture, from a 24x24 downscale; falls back to mid grey
function texMean(tex, srgb) {
  try { const c = cv(24, 24), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(tex.image, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data, m = [0, 0, 0], lin = v => srgb ? Math.pow(v / 255, 2.2) : v / 255;
    for (let i = 0; i < 576; i++) for (let k = 0; k < 3; k++) m[k] += lin(d[i * 4 + k]); return m.map(v => Math.max(.02, v / 576)); } catch (e) { return [.5, .5, .5]; }
}
// blurred "how much solid is nearby" map (4 texels per cell, bilinear): contact darkening at wall/floor/ceiling junctions, inside corners and crate bases
function occTexture(L) {
  const S = 4, w = L.w * S, h = L.h * S; let a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const t = L.get(x, y), v = t === WALL ? 1 : t === CRATE || t === LM ? .7 : t === WINDOW ? .35 : 0; if (v) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) a[x * S + i + (y * S + j) * w] = v; }
  const R = 3; for (let pass = 0; pass < 2; pass++) { // two separable box blurs ~ gaussian, radius 3 texels = .75 m
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -R; k <= R; k++) s += a[Math.min(w - 1, Math.max(0, x + k)) + y * w]; b[x + y * w] = s / (2 * R + 1); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -R; k <= R; k++) s += b[x + Math.min(h - 1, Math.max(0, y + k)) * w]; a[x + y * w] = s / (2 * R + 1); } }
  const u8 = new Uint8Array(w * h); for (let i = 0; i < u8.length; i++) u8[i] = Math.min(255, a[i] * 255 * 1.8 | 0);
  const t = new THREE.DataTexture(u8, w, h, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
// patch a standard material with the world-space layer. kind: 0 wall, 1 floor/ceiling, 2 crate. S = loaded scan set or null (procedural texture only). sh = uniforms shared by every material of the level.
function scanify(mat, S, kind, sh, cfg, high, lite) {
  const uni = { sMean: { value: new THREE.Vector3(...(S ? texMean(S.map, true) : [1, 1, 1])) }, sK: { value: new THREE.Vector4(cfg.k, cfg.nk, cfg.rk, cfg.rm) }, sK2: { value: new THREE.Vector4(S?.tile || 2, S ? texMean(S.roughnessMap)[1] : 0, S?.aoMap ? cfg.ao : 0, cfg.macro) }, sD: { value: new THREE.Vector4(cfg.dirt, cfg.tint, 0, 0) },
    sCon: { value: cfg.con }, sChr: { value: cfg.chr }, uOcc: sh.uOcc, uOccXf: sh.uOccXf, uPOM: sh.uPOM };
  if (S) Object.assign(uni, { sMap: { value: S.map }, sNor: { value: S.normalMap }, sRgh: { value: S.roughnessMap }, sAo: { value: S.aoMap }, sDisp: { value: S.displacementMap }, sPom: { value: cfg.pom } });
  const m = mat.userData.scan = { S, hasDisp: !!S?.displacementMap, uni };
  mat.defines = { ...mat.defines, SCAN_KIND: kind }; if (lite) mat.defines.SCAN_LITE = ''; if (S) mat.defines.SCAN_TEX = ''; if (S?.aoMap) mat.defines.SCAN_AO = ''; if (S?.displacementMap && high) mat.defines.SCAN_DISP = '';
  mat.onBeforeCompile = sh2 => {
    Object.assign(sh2.uniforms, m.uni);
    sh2.vertexShader = SCAN_VS + '\n' + sh2.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SCAN_VS_MAIN);
    sh2.fragmentShader = SCAN_FS_HEAD + '\n' + sh2.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + SCAN_FS_SETUP)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + SCAN_FS_ALBEDO).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + SCAN_FS_ROUGH)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SCAN_FS_NORMAL).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + SCAN_FS_AO);
  };
  mat.addEventListener('dispose', () => { sh.uOcc.value && sh.uOcc.value.dispose(); if (S) for (const t of [S.map, S.normalMap, S.roughnessMap, S.aoMap, S.displacementMap, S.metalnessMap]) t && t.dispose(); });
  return mat;
}

// ---------------------------------------------------------------- level
// opt: { aniso, mats, quality }. world.ready resolves (true = scan layer applied) once materials are in; world.setQuality('low'|'medium'|'high') toggles parallax (high only).
export function buildWorld(L, opt = {}) {
  ANISO = opt.aniso || 4;
  const th = THEMES[L.theme] || (console.warn('[fps-world] unknown theme "' + L.theme + '", falling back to concord'), THEMES.concord), g = new THREE.Group(), W = L.w, H = L.h, d = new THREE.Object3D(), col = new THREE.Color();
  const acc = hexCss(th.accent), solidish = (x, y) => { const t = L.get(x, y); return t === WALL || t === WINDOW; }, hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  // baked per-cell fill light (real lights + shadows add on top)
  const lc = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!L.open(x, y) && L.get(x, y) !== LM) continue; const i = (x + y * W) * 3; // LM: solid landmark cells need light for the piece fps-props draws there
    if (L.out[x + y * W]) { const oc = th.outCol || [.95, .9, .85]; lc[i] = oc[0]; lc[i + 1] = oc[1]; lc[i + 2] = oc[2]; continue; }
    let s = 0; for (const l of L.lights) { const dd = (l.x - x) ** 2 + (l.y - y) ** 2; if (dd < 64) s += 1 / (1 + dd / 5); }
    s = Math.min(1.1, s) * .62; let ao = 0; for (const [i2, j2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solidish(x + i2, y + j2)) ao++;
    const k = 1 - ao * .06; lc[i] = (th.amb + th.light[0] * s) * k; lc[i + 1] = (th.amb + th.light[1] * s) * k; lc[i + 2] = (th.amb + th.light[2] * s) * k;
  }
  // opt.gi (medium/high): the baked light-probe grid (fps-gi.js) replaces this flat fill: instance colours go neutral and every material reads the grid per fragment
  let gi = null; if (opt.gi) { try { gi = bakeGI(L, th, lc); lc.fill(1); } catch (e) { console.warn('[fps] WARN gi:', e.message); gi = null; } }
  const wallLight = (x, y) => { let r = 0, gg = 0, b = 0, n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (L.open(x + i, y + j)) { const k = (x + i + (y + j) * W) * 3, wgt = (i && j) ? .5 : 1; r += lc[k] * wgt; gg += lc[k + 1] * wgt; b += lc[k + 2] * wgt; n += wgt; }
    return n ? col.setRGB(r / n, gg / n, b / n) : col.setRGB(.3, .3, .3); };
  const cellLight = (x, y) => { const k = (x + y * W) * 3; return col.setRGB(lc[k], lc[k + 1], lc[k + 2]); };

  const wallM = [0, 1, 0, 0].map(v => stdMat(wallTex(th, v))), sand = th.style === 'sand', flat = sand || th.style === 'ash';
  const outF = th.style === 'ice' || th.outFloor || L.scenery === 'city', floorM = [0, 1, outF ? 2 : null, 0, 0].map((v, i) => v === null ? null : stdMat(floorTex(th, v, i === 3 ? 1 : i === 4 ? 2 : 0))); /* slots 0,3,4 = three differently worn copies of the plain floor, 1 = wall edge, 2 = outdoor */
  const ceilM = [0, 1].map(v => stdMat(ceilTex(th, v)));
  const crateM = stdMat(pbrTex(512, 512, th.crate, .55, .35, P => { P.panel(0, 0, 1, 1, -.3, 150, .5, .8); P.panel(.07, .07, .86, .86, .05, 172, .55, .3); P.panel(.13, .36, .74, .28, -.25, 150, .5, .5);
    P.r(.17, .42, .26, .16, acc, 160, .45, .1); P.r(.17, .42, .26, .16, 'rgba(0,0,0,.2)'); P.text((th.navy ? ['UES', 'ORD', 'MED', 'PWR', 'H2O'] : th.style === 'earth' ? ['UEN', 'ADM', 'REC', 'ARC', 'MED'] : th.style === 'skyhook' ? ['QTO', 'CBL', 'FRT', 'PWR', 'H2O'] : th.style === 'luna' ? ['CYD', 'HE3', 'FRT', 'PWR', 'H2O'] : [['iron', 'hull', 'ash'].includes(th.style) ? 'VHK' : 'UEC', 'ORE', 'MED', 'PWR', 'H2O'])[Math.random() * 5 | 0] + '-' + (100 + Math.random() * 899 | 0), .47, .41, 40, 'rgba(240,240,240,.75)'); P.r(.47, .54, .3, .012, 'rgba(240,240,240,.6)'); P.r(.47, .57, .2, .012, 'rgba(240,240,240,.6)');
    const gg = P.g; gg.save(); gg.beginPath(); gg.rect(.1 * 512, .82 * 512, .8 * 512, .05 * 512); gg.clip(); gg.fillStyle = 'rgba(230,180,40,.85)'; for (let i = 0; i < 16; i++) { gg.beginPath(); gg.moveTo(40 + i * 32, .87 * 512); gg.lineTo(56 + i * 32, .87 * 512); gg.lineTo(76 + i * 32, .82 * 512); gg.lineTo(60 + i * 32, .82 * 512); gg.fill(); } gg.restore();
    for (const x of [.035, .965]) for (const y of [.035, .965]) P.bolt(x, y, 6); P.scuffs(180); P.chips(40); P.streaks(6, 'rgba(20,14,10,.3)'); }, { grime: .45 }), { vertexColors: true });
  const doorM = stdMat(pbrTex(512, 1024, ['iron', 'lattice', 'ring', 'ash'].includes(th.style) ? th.wall : th.navy ? '#2b3d63' : th.style === 'earth' ? '#6b4426' : '#8d949b', .42, .8, P => { P.panel(0, 0, 1, 1, -.35, 150, .42, .85); P.panel(.07, .03, .86, .38, .05, 175, .4, .8); P.panel(.07, .47, .86, .5, .05, 175, .4, .8);
    P.r(0, .415, 1, .05, '#111', 120, .6, .3); P.em(.08, .43, .84, .014, acc); P.panel(.3, .1, .4, .1, -.8, 90, .1, .3); P.em(.33, .115, .34, .07, 'rgba(120,200,255,.25)');
    const gg = P.g; for (let i = 0; i < 5; i++) { gg.fillStyle = 'rgba(0,0,0,.5)'; gg.beginPath(); const y = 600 + i * 66; gg.moveTo(120, y); gg.lineTo(256, y + 50); gg.lineTo(392, y); gg.lineTo(392, y + 24); gg.lineTo(256, y + 74); gg.lineTo(120, y + 24); gg.fill(); }
    for (const x of [.035, .965]) for (let i = 0; i < 9; i++) P.bolt(x, .05 + i * .11, 5); P.scuffs(160); P.chips(30, 0, .8, 1, .2); P.streaks(8, 'rgba(20,14,10,.3)'); }, { grime: .4 }));
  // photo-scan layer: opt.mats = loadThemeMaterials() result (fps.js may preload it); undefined = load it here and apply when it arrives; null = procedural only
  const scanMats = [], hiQ = opt.quality === 'high' || (typeof location !== 'undefined' && /[?&]pom=1/.test(location.search)), shU = { uOcc: { value: null }, uOccXf: { value: new THREE.Vector2(1 / (W * CELL), 1 / (H * CELL)) }, uPOM: { value: hiQ ? 1 : 0 } };
  shU.uOcc.value = occTexture(L); const lite = opt.quality === 'low';
  for (const [ms, slot, kind] of [[wallM, 'wall', 0], [floorM, 'floor', 1], [ceilM, 'ceil', 1], [[crateM], 'crate', 2], [[doorM], 'wall', 0]]) { const cfg = { ...SCAN_CFG, ...th.scan?.all, ...th.scan?.[slot] }; for (const m of ms) if (m) scanify(m, null, kind, shU, cfg, hiQ, lite); } /* every level material gets the world-space layer; the scan set is added on top when it arrives */
  const applyScan = mats => { if (!mats || scanMats.length) return false;
    const go = (ms, slot, kind) => { const S = mats[slot]; if (!S) return; const cfg = { ...SCAN_CFG, ...th.scan?.all, ...th.scan?.[slot] }; for (const m of ms) { scanify(m, S, kind, shU, cfg, hiQ, lite); m.needsUpdate = true; scanMats.push(m); } };
    if (!th.noTrim && !th.noCeil) { // extra relief where scanned walls would otherwise read flat: a ceiling duct with straps on every ~7th exposed face
      const df = faces.filter(f => !f.win && !f.out && !pipeFaces.includes(f) && hash(f.x * 13 + f.i * 3, f.y * 7 + f.j * 5) % 7 === 0), dg = merge([[RB(CELL - .04, .3, .26, .045), T(0, 3.42, .25), 0x6e757d, .4, .85], ...[-.62, .62].map(x => [RB(.07, .36, .32, .02), T(x, 3.42, .25), 0x3a3f46, .5, .8]), [B(CELL - .1, .04, .1), T(0, 3.2, .1), 0x2c3036, .6, .7]]), dm = inst(dg, kitM, df.length, false);
      for (const f of df) put(dm, f.px, 0, f.pz, cellLight(f.x, f.y), 1, 1, 1, f.ry); dm.instanceMatrix.needsUpdate = true; if (dm.instanceColor) dm.instanceColor.needsUpdate = true; }
    go(wallM, 'wall', 0); go(floorM.filter((m, i) => m && i !== 2), 'floor', 1); go(ceilM, 'ceil', 1); go([crateM], 'crate', 2); return scanMats.length > 0; };
  const setQuality = q => { const hi = q === 'high'; shU.uPOM.value = hi ? 1 : 0; for (const m of scanMats) if (hi && m.userData.scan.hasDisp && m.defines.SCAN_DISP === undefined) { m.defines.SCAN_DISP = ''; m.needsUpdate = true; } };
  const kitM = pbrMat({ envMapIntensity: 1 }), metalM = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: .32, metalness: 1 });

  const cells = { wall: [[], [], [], []], win: [], floor: [[], [], [], [], []], ceil: [[], []], crate: [] }, faces = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = L.t[x + y * W];
    if (t === WALL) cells.wall[hash(x, y) % 4 === 0 ? 1 : [0, 2, 3][(hash(x, y) >>> 3) % 3]].push([x, y]); else if (t === WINDOW) cells.win.push([x, y]);
    else if (t) { let edge = false; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solidish(x + i, y + j)) { edge = true; faces.push({ x, y, i, j, px: cx(x) + i * CELL / 2, pz: cx(y) + j * CELL / 2, ry: Math.atan2(-i, -j), out: L.out[x + y * W], win: L.get(x + i, y + j) === WINDOW }); }
      cells.floor[outF && L.out[x + y * W] ? 2 : edge && !flat ? 1 : [0, 3, 4][(hash(x, y) >>> 5) % 3]].push([x, y]); if (!L.out[x + y * W] && !th.noCeil) cells.ceil[hash(y, x) % 3 === 0 ? 1 : 0].push([x, y]); if (t === CRATE) cells.crate.push([x, y]); } }
  function cx(x) { return (x + .5) * CELL; }
  if (L.scenery || L.pieces?.length) { try { const sc = buildScenery(L, th, { cells, faces, cx, hash, cellLight, wallLight }); g.add(sc.group); } catch (e) { console.warn('[fps] WARN scenery:', e.message); } } // arena looks + solid pieces (fps-scenery.js); takes over its own walls/crates/windows
  const inst = (geo, mat, n, cast, recv = true) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.frustumCulled = false; m.castShadow = !!cast; m.receiveShadow = recv; g.add(m); return m; };
  const put = (m, x, y, z, c, sx = 1, sy = 1, sz = 1, ry = 0) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, ry, 0); d.updateMatrix(); m.setMatrixAt(m.count, d.matrix); if (c) m.setColorAt(m.count, c); m.count++; };
  const all = [];
  const wg = B(CELL, WALL_H, CELL);
  for (const v of [0, 1, 2, 3]) { const walls = inst(wg, wallM[v], cells.wall[v].length, true); all.push(walls); for (const [x, y] of cells.wall[v]) put(walls, cx(x), WALL_H / 2, cx(y), wallLight(x, y)); }
  const fg = new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2);
  for (const v of [0, 1, 2, 3, 4]) { if (!floorM[v]) continue; const fl = inst(fg, floorM[v], cells.floor[v].length, false); all.push(fl); for (const [x, y] of cells.floor[v]) put(fl, cx(x), 0, cx(y), cellLight(x, y), 1, 1, 1, (hash(y + 3, x * 7) % 4) * Math.PI / 2); }
  const cg = new THREE.PlaneGeometry(CELL, CELL).rotateX(Math.PI / 2);
  for (const v of [0, 1]) { const ce = inst(cg, ceilM[v], cells.ceil[v].length, false); all.push(ce); for (const [x, y] of cells.ceil[v]) put(ce, cx(x), WALL_H, cx(y), cellLight(x, y).multiplyScalar(1.25), 1, 1, 1, (hash(x + 9, y * 5) % 4) * Math.PI / 2); }
  // crates: bevelled shell, ribbed lid, corner posts, grab handles
  const lidUv = [.5, .2], crG = merge([[RB(1.7, CRATE_H - .12, 1.7, .07), T(0, (CRATE_H - .12) / 2, 0), 0xffffff],
    [RB(1.76, .12, 1.76, .04), T(0, CRATE_H - .07, 0), 0x6a6e74, .5, .8, lidUv], ...[-.6, -.3, 0, .3, .6].map(z => [RB(1.5, .05, .12, .02), T(0, CRATE_H, z), 0x3c4046, .5, .8, lidUv]),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [RB(.14, CRATE_H - .1, .14, .03), T(i * .82, (CRATE_H - .1) / 2, j * .82), 0x3c4046, .5, .8, lidUv]),
    ...[-1, 1].map(i => [new THREE.TorusGeometry(.13, .022, 6, 12, Math.PI), T(i * .87, .75, 0, 0, Math.PI / 2, Math.PI), 0x9aa0a8, .3, 1, lidUv])]);
  const cr = inst(crG, crateM, cells.crate.length, true); all.push(cr);
  for (const [x, y] of cells.crate) { const s = .92 + (hash(x, y) % 9) / 100; put(cr, cx(x), 0, cx(y), cellLight(x, y).multiplyScalar(1.05), 1, s, 1, (hash(y, x) % 4) * Math.PI / 2 + ((hash(x, y) % 7) - 3) * .012); }
  // wall kit per exposed face: baseboard + cornice + pilaster (one merged geometry, one draw call)
  const earth = th.style === 'earth', TR = th.navy ? 0x16233f : earth ? 0x7b756b : 0x2c3036, CR = earth ? 0xd9d3c5 : TR, kitG = merge([[prof([[0, 0], [.075, 0], [.075, .2], [.035, .26], [0, .26]], CELL), null, TR, .42, .9], [prof([[0, WALL_H], [0, WALL_H - .3], [.05, WALL_H - .3], [.15, WALL_H - .1], [.15, WALL_H]], CELL), null, CR, earth ? .85 : .42, earth ? 0 : .9],
    [profV([[-.1, 0], [.1, 0], [.1, .045], [.055, .09], [-.055, .09], [-.1, .045]], WALL_H - .56), T(-CELL / 2, .26, 0), sand ? 0x5a4a3a : th.style === 'ash' ? 0x3a2f2a : th.navy ? 0x1d2f52 : earth ? 0xcfc9bb : 0x3a4048, earth ? .8 : .4, earth ? 0 : .9],
    [B(.24, .1, .12), T(-CELL / 2, 1.3, .05), TR, .4, .9], [B(.24, .1, .12), T(-CELL / 2, 2.7, .05), TR, .4, .9]]);
  const kit = inst(kitG, kitM, faces.length, false); all.push(kit);
  // convex wall corners get a chamfered post with bare-metal edge lines, plinth and cap (a bare 90-degree wall end is a razor edge); skipped beside doors, which have their own posts
  { const free = (x, y) => { const t = L.get(x, y); return t !== 0 && t !== WALL && t !== WINDOW; }, cps = [];
    for (const v of cells.wall) for (const [x, y] of v) for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (free(x + sx, y) && free(x, y + sz) && free(x + sx, y + sz) && L.get(x + sx, y) !== DOOR && L.get(x, y + sz) !== DOOR && L.get(x + sx, y + sz) !== DOOR) cps.push([x, y, sx, sz]);
    const pc = sand ? 0x5a4a3a : th.style === 'ash' ? 0x3a2f2a : th.navy ? 0x1d2f52 : earth ? 0xcfc9bb : 0x3a4048, oct = (r, c) => [[-r, -c], [-c, -r], [c, -r], [r, -c], [r, c], [c, r], [-c, r], [-r, c]],
      postG = merge([[profV(oct(.09, .06), WALL_H - .02), null, pc, .4, .9], [profV(oct(.115, .085), .3), null, TR, .4, .9], [profV(oct(.115, .085), .24), T(0, WALL_H - .26, 0), TR, .4, .9],
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [B(.014, WALL_H - .6, .014), T(i * .078, .3 + (WALL_H - .6) / 2, j * .078), 0x9aa0a8, .3, 1])]), pm = inst(postG, kitM, cps.length, false); all.push(pm);
    for (const [x, y, sx, sz] of cps) put(pm, cx(x) + sx * CELL / 2, 0, cx(y) + sz * CELL / 2, cellLight(x + sx, y + sz)); }
  // conduits on some wall runs: two pipes on brackets, with a junction box
  const pipeG = merge([[Cy(.05, .05, CELL, 10), T(0, 3.12, .13, 0, 0, Math.PI / 2), 0x7d848c, .35, 1], [Cy(.028, .028, CELL, 8), T(0, 2.98, .1, 0, 0, Math.PI / 2), sand ? 0x8a5a30 : 0xb86a30, .4, .9],
    [B(.07, .3, .17), T(.5, 3.05, .085), TR, .5, .9], [B(.07, .3, .17), T(-.5, 3.05, .085), TR, .5, .9], [Cy(.062, .062, .08, 10), T(.0, 3.12, .13, 0, 0, Math.PI / 2), 0x4a5058, .4, 1]]);
  const pipeRun = f => hash(f.i ? 3000 + f.x * 5 + f.i * 3 + (f.y >> 3) * 977 : 6000 + f.y * 5 + f.j * 3 + (f.x >> 3) * 977, 17) % 4 === 0, /* whole 8-cell stretches of wall carry a conduit, so runs read as continuous */
    pipeFaces = faces.filter(f => !f.win && !f.out && (hash(f.i ? f.x + f.i * 7 : 1000 + f.y + f.j * 7, 5) % 3 === 0 || pipeRun(f))), pipes = inst(pipeG, kitM, pipeFaces.length, false); all.push(pipes);
  for (const f of pipeFaces) put(pipes, f.px, 0, f.pz, cellLight(f.x, f.y), 1, 1, 1, f.ry);
  // emissive strips sit in the recess above the baseboard and under the cornice
  const unit = B(1, 1, 1), trims = inst(unit, new THREE.MeshBasicMaterial({ color: 0xffffff }), faces.length * 2, false, false); all.push(trims);
  const tA = new THREE.Color(th.accent).multiplyScalar(2.6 * (th.glow ?? 1)), tB = new THREE.Color(th.trim2 || th.accent).multiplyScalar(1.3 * (th.glow ?? 1)), dim = L.theme === 'derelict' ? .2 : L.theme === 'dark' ? .6 : 1;
  for (const f of faces) { const c = cellLight(f.x, f.y).clone(); put(kit, f.px, 0, f.pz, c, 1, 1, 1, f.ry);
    const ox = -f.i * .045, oz = -f.j * .045, sx = f.i ? .03 : CELL, sz = f.j ? .03 : CELL;
    if (!th.noTrim) { put(trims, f.px + ox, .285, f.pz + oz, col.copy(tB).multiplyScalar(dim), sx, .035, sz); if (!f.out) put(trims, f.px + ox * 1.4, WALL_H - .325, f.pz + oz * 1.4, col.copy(tA).multiplyScalar(dim), sx, .04, sz); } }
  // windows: sill, lintel and reflective glass
  const frames = inst(merge([[RB(CELL, 1, CELL, .05), null, th.frame ?? 0x30343a, .4, th.frame ? .5 : .9]]), kitM, cells.win.length * 2, true); all.push(frames);
  const glass = inst(unit, new THREE.MeshStandardMaterial({ color: 0x6f9fc0, transparent: true, opacity: .16, roughness: .03, metalness: 1, envMapIntensity: th.sky ? .5 : 2.2, depthWrite: false }), cells.win.length, false, false); glass.layers.set(1); all.push(glass);
  for (const [x, y] of cells.win) { const c = wallLight(x, y); put(frames, cx(x), .5, cx(y), c, 1, 1, 1); put(frames, cx(x), WALL_H - .45, cx(y), c, 1, .9, 1);
    const alongX = L.open(x, y - 1) || L.open(x, y + 1); put(glass, cx(x), 2.05, cx(y), null, alongX ? CELL : .06, 2.1, alongX ? .06 : CELL); }
  // ceiling fixtures: recessed housing, rectangular diffuser, faint light cone
  const fixtures = L.lights.map(l => ({ x: cx(l.x), z: cx(l.y) })), hung = th.noCeil ? [] : fixtures.filter((f, i) => !L.out[L.lights[i].x + L.lights[i].y * L.w]), lk = L.theme === 'derelict' ? .35 : L.theme === 'dark' ? .8 : 3;
  const house = inst(merge([[RB(1.6, .14, 1, .04), T(0, 0, 0), 0x23262b, .5, .9], [B(1.7, .03, .06), T(0, -.06, .3), 0x3a3e44, .4, .9], [B(1.7, .03, .06), T(0, -.06, -.3), 0x3a3e44, .4, .9]]), kitM, hung.length, false); all.push(house);
  const lp = inst(B(1.36, .03, .76), new THREE.MeshBasicMaterial({ color: 0xffffff }), hung.length, false, false); all.push(lp);
  const coneT = (() => { const c = cv(4, 64), q = c.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, '#777'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); })();
  const cones = inst(new THREE.CylinderGeometry(.55, 1.9, 3.5, 20, 1, true), new THREE.MeshBasicMaterial({ map: coneT, color: new THREE.Color(th.light[0], th.light[1], th.light[2]).multiplyScalar(L.theme === 'derelict' ? .012 : L.theme === 'dark' ? .01 : .03), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), hung.length, false, false); cones.layers.set(1); all.push(cones);
  for (const f of hung) { const r = (hash(f.x | 0, f.z | 0) % 2) * Math.PI / 2; put(house, f.x, WALL_H - .05, f.z, col.setRGB(1, 1, 1), 1, 1, 1, r); put(lp, f.x, WALL_H - .125, f.z, col.setRGB(th.light[0], th.light[1], th.light[2]).multiplyScalar(lk), 1, 1, 1, r); put(cones, f.x, WALL_H - 1.9, f.z, null); }
  // doors: sliding slab + static frame posts with pistons and a header
  const doorG = RB(CELL - .03, WALL_H, .2, .03), doors = [];
  const postG = merge([[profV([[-.1, -.24], [.1, -.24], [.14, -.16], [.14, .16], [.1, .24], [-.1, .24]], WALL_H), null, 0x2a2e34, .45, .9], [Cy(.04, .04, 2.6, 10), T(.17, 1.5, .3), 0xc8ccd2, .15, 1], [Cy(.04, .04, 2.6, 10), T(.17, 1.5, -.3), 0xc8ccd2, .15, 1],
    [Cy(.06, .06, .5, 10), T(.17, .25, .3), 0x3a3e44, .5, .9], [Cy(.06, .06, .5, 10), T(.17, .25, -.3), 0x3a3e44, .5, .9], [B(.06, .5, .5), T(.12, 2.2, 0), 0xc9a020, .5, .3]]);
  const headG = merge([[RB(CELL, .4, .56, .04), T(0, WALL_H - .2, 0), 0x2a2e34, .45, .9], [B(CELL * .7, .08, .6), T(0, WALL_H - .43, 0), 0x16181c, .5, .9]]);
  const posts = inst(postG, kitM, L.doors.length * 2, true), heads = inst(headG, kitM, L.doors.length, false), dlit = inst(unit, trims.material, L.doors.length * 2, false, false); all.push(posts, heads, dlit);
  for (const o of L.doors) { const spanX = !(L.get(o.x - 1, o.y) === FLOOR && L.get(o.x + 1, o.y) === FLOOR), m = new THREE.Mesh(doorG, doorM), ry = spanX ? 0 : Math.PI / 2, c = cellLight(o.x, o.y).clone();
    m.position.set(cx(o.x), WALL_H / 2, cx(o.y)); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); doors.push({ x: o.x, y: o.y, wx: cx(o.x), wz: cx(o.y), mesh: m, open: 0, near: false });
    put(heads, cx(o.x), 0, cx(o.y), c, 1, 1, 1, ry);
    for (const s of [-1, 1]) { const nx = o.x + (spanX ? s : 0), ny = o.y + (spanX ? 0 : -s); if (L.get(nx, ny) === DOOR) continue; put(posts, cx(o.x) + (spanX ? s * (CELL / 2 - .1) : 0), 0, cx(o.y) + (spanX ? 0 : -s * (CELL / 2 - .1)), c, 1, 1, 1, ry + (s > 0 ? Math.PI : 0)); }
    for (const s of [-1, 1]) put(dlit, cx(o.x) + (spanX ? 0 : s * .29), WALL_H - .43, cx(o.y) + (spanX ? s * .29 : 0), col.copy(tA).multiplyScalar(dim), spanX ? CELL * .66 : .02, .05, spanX ? .02 : CELL * .66); }
  // consoles: plinth, sloped desk, live screen
  const conG = merge([[RB(1.5, .7, 1.2, .06), T(0, .35, .05), 0x2b2f36, .45, .85], [RB(1.6, .1, 1.4, .03), T(0, .04, 0), 0x1a1c20, .5, .9], [RB(1.56, .14, 1.0, .04), T(0, .86, -.02, -.42), 0x363b43, .4, .85],
    [RB(1.56, .5, .12, .03), T(0, 1.02, .5), 0x2b2f36, .45, .85], [B(1.2, .02, .2), T(0, .7, -.52, -.42), 0x101216, .6, .3], [Cy(.03, .03, .5, 8), T(.68, .95, .2), 0x9aa0a8, .25, 1], [Cy(.03, .03, .5, 8), T(-.68, .95, .2), 0x9aa0a8, .25, 1]]);
  const scrG = new THREE.PlaneGeometry(1.3, .78), consoles = [];
  for (const o of L.consoles) { const grp = new THREE.Group(); grp.position.set(cx(o.x), 0, cx(o.y)); let ry = 0, bo = -1; for (const [i, j, r] of [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 1, Math.PI], [-1, 0, Math.PI / 2]]) { let n = 0; while (n < 6 && L.walk(o.x + i * (n + 1), o.y + j * (n + 1))) n++; if (n > bo) { bo = n; ry = r; } } grp.rotation.y = ry; // face the longest open run
    const b = new THREE.Mesh(conG, kitM); b.castShadow = b.receiveShadow = true; const st = screenTex('#ffb060'), sm = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .15, metalness: .2, emissive: 0xff8a30, emissiveMap: st, emissiveIntensity: 2.4 }), s = new THREE.Mesh(scrG, sm); s.position.set(0, .94, -.05); s.rotation.set(-Math.PI / 2 - .42, 0, Math.PI);
    const s2 = new THREE.Mesh(scrG, sm); s2.scale.set(1.1, .5, 1); s2.position.set(0, 1.05, .43); s2.rotation.set(0, Math.PI, 0); grp.add(b, s, s2); g.add(grp); consoles.push({ ...o, wx: cx(o.x), wz: cx(o.y), mat: sm, used: false }); }
  // datapads
  const padG = merge([[RB(.34, .035, .24, .015), null, 0x1a1c20, .4, .6]]), padS = new THREE.PlaneGeometry(.3, .2).rotateX(-Math.PI / 2), padT = screenTex('#bfefff'), pads = [];
  for (const o of L.pads) { const m = new THREE.Mesh(padG, kitM), s = new THREE.Mesh(padS, new THREE.MeshBasicMaterial({ map: padT, color: new THREE.Color(0x9ff0ff).multiplyScalar(1.6) })); s.position.y = .02; m.add(s); m.position.set(cx(o.x), .9, cx(o.y)); m.rotation.x = .5; g.add(m); pads.push({ wx: cx(o.x), wz: cx(o.y), mesh: s, read: false }); }
  for (const m of all) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  decor(th.style, g, { L, th, faces, cells, hash, cx, cellLight, wallLight, put, inst, all, kitM, W, H });
  try { const pr = buildProps(L, th, { faces, cx, cellLight, hash, kitM, glowMat: trims.material, dim, aniso: ANISO }); if (pr) g.add(pr); } catch (e) { console.warn('[fps] WARN props:', e.message); } // item 19: room kits, signs, landmarks (visual only)
  try { const st = buildStructure(L, th, { cx, cellLight, hash, kitM }); if (st) g.add(st); } catch (e) { console.warn('[fps] WARN structure:', e.message); } // overhead beams/ducts/trays in big halls, floor grates and hatches
  try { const dc = buildDecals(L, th, { faces, cx, hash, pipeFaces, aniso: ANISO }); if (dc) g.add(dc); } catch (e) { console.warn('[fps] WARN decals:', e.message); } // grime decals: one mesh, layer 1
  const sky = makeSky(th); g.add(sky.mesh);
  // steam vents: a few floor-level emitters next to walls (fps.js feeds them to the smoke pool)
  const vents = faces.filter(f => !f.out && !f.win && hash(f.x * 3 + f.i, f.y * 5 + f.j) % 23 === 0).slice(0, 40).map(f => ({ x: f.px - f.i * .2, z: f.pz - f.j * .2, nx: -f.i, nz: -f.j }));
  const dbg = typeof location !== 'undefined' ? /[?&]mats=([^&]*)/.exec(location.search) : null; // test hook: ?mats=0 procedural only, ?mats=<themeKey> load that theme's set (e.g. a missing one = fallback test)
  if (dbg) opt = { ...opt, mats: dbg[1] === '0' ? null : undefined, matKey: dbg[1] };
  const ready = opt.mats !== undefined ? Promise.resolve(applyScan(opt.mats)) : import('./fps-materials.js').then(M => M.loadThemeMaterials(opt.matKey && opt.matKey !== '1' ? opt.matKey : L.theme, { maxAniso: ANISO, disp: hiQ })).then(applyScan).catch(e => { console.warn('[fps] WARN materials:', e.message); return false; });
  // power 0..1: scales every baked instance colour (lit = th.lit.k times the dark fill; trim strips only back to full brightness). fps.js lerps hemi/key/exposure itself.
  let powerBase = null;
  const setPower = t => { const k = th.lit?.k ?? 3.5; powerBase ||= (g.traverse(o => { if (o.isInstancedMesh && o.instanceColor && o.material !== cones.material) (powerBase ||= new Map()).set(o, o.instanceColor.array.slice()); }), powerBase || new Map());
    for (const [m, base] of powerBase) { const f = m.material === trims.material ? 1 + (1 / dim - 1) * t : 1 + (k - 1) * t, a = m.instanceColor.array; for (let i = 0; i < a.length; i++) a[i] = base[i] * f; m.instanceColor.needsUpdate = true; } };
  if (gi) gi.patchTree(g, false);
  return { group: g, gi, doors, consoles, pads, sky, th, fixtures, cones, vents, ready, setQuality, setPower, get scanned() { return scanMats.length > 0; } };
}

export const disposeAll = (...roots) => { disposeTrees(roots); };
