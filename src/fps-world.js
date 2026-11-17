// Procedural level visuals for the FPS module: PBR texture sets (albedo/normal/roughness-metal/emissive),
// sky + environment map, and the instanced level kit (walls, trim, pipes, fixtures, doors, crates, consoles).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CELL, WALL_H, CRATE_H, FLOOR, WALL, WINDOW, CRATE, DOOR, CONSOLE } from './fps-levels.js';

// style: clean | iron | lattice | sand. amb = baked fill, hemi = sky fill, key = shadow-casting key light, env = reflection strength
export const THEMES = {
  concord: { style: 'clean', wall: '#b9c3cc', floor: '#59646e', ceil: '#8d98a2', crate: '#56758c', accent: 0x39d0ff, light: [1, 1.04, 1.12], amb: .3, hemi: .5, key: 1.5, env: .75, expo: 1.05, fog: 0x0a1622, fogD: .012, neb1: [.1, .25, .6], neb2: [.5, .15, .5], planet: [.25, .5, .8] },
  dark: { style: 'clean', wall: '#a3adb7', floor: '#4a545e', ceil: '#757f89', crate: '#56758c', accent: 0xffa030, light: [1.1, .5, .22], amb: .07, hemi: .16, key: .35, env: .22, expo: 1.15, fog: 0x050608, fogD: .03, torch: 1, neb1: [.1, .25, .6], neb2: [.5, .15, .5], planet: [.25, .5, .8] },
  tessa: { style: 'clean', wall: '#cfc7b6', floor: '#515d5e', ceil: '#a4a89c', crate: '#3d8a81', accent: 0x35ffc0, light: [1.08, 1.02, .88], amb: .3, hemi: .5, key: 1.45, env: .75, expo: 1.05, fog: 0x0b1614, fogD: .012, neb1: [.05, .4, .35], neb2: [.6, .35, .1], planet: [.8, .6, .4] },
  kessar: { style: 'sand', wall: '#a88d6c', floor: '#a47c54', ceil: '#6d5a48', crate: '#6f6248', accent: 0xffb060, light: [1.2, .9, .6], amb: .3, hemi: .4, key: 3.4, env: .6, expo: .9, fog: 0xc79a78, fogD: .0042, sky: 1 },
  foundry: { style: 'iron', wall: '#5c4c44', floor: '#352b2b', ceil: '#2f2626', crate: '#6a3a22', accent: 0xff7a18, light: [1.3, .62, .28], amb: .22, hemi: .3, key: 1.25, env: .5, expo: 1.15, fog: 0x1a0a04, fogD: .022, neb1: [.6, .2, .05], neb2: [.3, .05, .05], planet: [.6, .3, .2] },
  derelict: { style: 'clean', wall: '#8a96a2', floor: '#3d4650', ceil: '#59626c', crate: '#4a5a66', accent: 0x4a7fa8, light: [.5, .7, 1], amb: .035, hemi: .1, key: .16, env: .14, expo: 1.2, fog: 0x020305, fogD: .042, torch: 1, neb1: [.05, .1, .3], neb2: [.2, .1, .3], planet: [.9, .85, .7] },
  brig: { style: 'iron', wall: '#514849', floor: '#2d2728', ceil: '#2a2426', crate: '#4a2a2a', accent: 0xff3b20, light: [1.2, .52, .42], amb: .22, hemi: .32, key: 1.25, env: .5, expo: 1.15, fog: 0x140606, fogD: .02, neb1: [.5, .08, .08], neb2: [.2, .1, .4], planet: [.5, .25, .2] },
  maw: { style: 'iron', wall: '#463e46', floor: '#28232a', ceil: '#231f25', crate: '#3a2a3e', accent: 0xd040ff, light: [1.1, .5, .85], amb: .22, hemi: .3, key: 1.25, env: .5, expo: 1.15, fog: 0x10060f, fogD: .02, trim2: 0xff3b20, neb1: [.5, .08, .08], neb2: [.3, .05, .5], planet: [.95, .9, .75] },
  lattice: { style: 'lattice', wall: '#655684', floor: '#3a3050', ceil: '#3c3156', crate: '#8a6a2a', accent: 0xffc840, light: [1.2, .95, .6], amb: .27, hemi: .38, key: 1.1, env: .65, expo: 1.1, fog: 0x150c26, fogD: .014, trim2: 0xa060ff, neb1: [.45, .2, .8], neb2: [.8, .55, .1], planet: [1, .95, .8] },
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
function pbrTex(w, h, base, ro0, me0, fn, o = {}) {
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
    // raised plate with dark seam, top highlight and grime gathering along the bottom edge
    panel(x, y, ww, hh, shade = 0, ht = 165, ro, me) { const m = 4 / w, n = 4 / h;
      P.r(x, y, ww, hh, shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`, ht, ro, me);
      for (const [a, b, cc, d] of [[x, y, ww, n], [x, y + hh - n, ww, n], [x, y, m, hh], [x + ww - m, y, m, hh]]) P.r(a, b, cc, d, 'rgba(0,0,0,.72)', 30, .9, 0);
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
  const acc = hexCss(th.accent), W2 = 512, H2 = 1024;
  if (th.style === 'sand') return pbrTex(W2, H2, th.wall, .92, 0, P => { // cast prefab slabs
    for (let i = 0; i < 4; i++) P.panel(0, i / 4, 1, 1 / 4, (i % 2) * .05 - .05, 150 + (i % 2) * 14, .92, 0);
    for (let i = 0; i < 4; i++) for (const x of [.08, .92]) P.bolt(x, i / 4 + .04, 5);
    P.r(0, .9, 1, .1, 'rgba(60,40,24,.4)', 120, .97, 0); P.streaks(16, 'rgba(60,36,18,.35)'); P.streaks(8, 'rgba(240,220,190,.2)');
    if (variant) { P.panel(.2, .3, .6, .16, -.25, 120, .5, .9); for (let i = 0; i < 6; i++) P.r(.24, .32 + i * .022, .52, .009, 'rgba(0,0,0,.7)', 40, .9, 0); P.text('K-IV  SURVEY', .22, .5, 26, 'rgba(40,28,18,.7)'); }
  }, { grime: .5, rough: .5, bump: 4 });
  if (th.style === 'iron') return pbrTex(W2, H2, th.wall, .55, .85, P => { // riveted plate, hazard band, rust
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
function floorTex(th, grate) {
  const acc = hexCss(th.accent);
  if (th.style === 'sand') return pbrTex(512, 512, th.floor, .97, 0, P => { for (let i = 0; i < 160; i++) { const s = .004 + Math.random() * .02; P.r(Math.random(), Math.random(), s, s * .7, `rgba(${Math.random() < .5 ? '70,46,24' : '250,220,180'},.22)`, 90 + Math.random() * 120); } for (let i = 0; i < 14; i++) P.r(0, Math.random(), 1, .004 + Math.random() * .01, 'rgba(255,230,190,.06)', 150); }, { grime: .5, rough: 1, bump: 5 });
  if (grate) return pbrTex(512, 512, th.floor, .5, .9, P => { // drain grating in a bolted frame
    P.panel(0, 0, 1, 1, -.25, 150, .5, .9); P.panel(.07, .07, .86, .86, -.45, 120, .55, .9);
    for (let i = 0; i < 14; i++) P.r(.1, .1 + i * .058, .8, .034, 'rgba(0,0,0,.9)', 20, .95, 0); for (let i = 1; i < 4; i++) P.r(.1 + i * .2 - .012, .09, .024, .82, null, 150, .5, .9), P.r(.1 + i * .2 - .012, .09, .024, .82, th.floor);
    for (const x of [.035, .5, .965]) for (const y of [.035, .965]) P.bolt(x, y, 5); P.scuffs(90); P.chips(14);
  }, { grime: .5, bump: 3.5 });
  return pbrTex(512, 512, th.floor, .46, .75, P => { // anti-slip tread plate
    P.panel(0, 0, 1, 1, .03, 150, .46, .75);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const x = .05 + i * .078 + (j % 2) * .039, y = .05 + j * .078; if (x > .93) continue; P.g.save(); P.g.translate(x * 512, y * 512); P.g.rotate((i + j) % 2 ? .785 : -.785); P.g.fillStyle = 'rgba(255,255,255,.09)'; P.g.fillRect(-11, -2.5, 22, 5); P.g.restore();
      const hg = P.hg; hg.save(); hg.translate(x * 512, y * 512); hg.rotate((i + j) % 2 ? .785 : -.785); hg.fillStyle = '#d8d8d8'; hg.fillRect(-11, -2.5, 22, 5); hg.restore(); }
    P.r(.02, .02, .96, .006, acc + '50'); for (const x of [.03, .97]) for (const y of [.03, .97]) P.bolt(x, y, 4); P.scuffs(160); P.chips(10);
  }, { grime: .45, bump: 3 });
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
  if(rr>1.35&&rr<2.3&&!(l<1.&&dot(u,ay)>0.))col+=pc*(.25+.35*noise(vec3(rr*38.)))*smoothstep(1.35,1.45,rr)*smoothstep(2.3,2.1,rr)*.55;}
 return col;}
void main(){vec3 d=normalize(vD);vec3 col;
 if(uMode<.5){col=stars(d,150.,.985)*2.2+stars(d.zxy,80.,.99)*1.6+stars(d.yzx,300.,.975)*.9;
  float band=exp(-pow(dot(d,normalize(vec3(.3,.8,-.4)))*3.2,2.));col+=vec3(.5,.55,.7)*band*fbm(d*9.)*.22+stars(d,420.,.93)*band*.7;
  vec3 w=d*2.2+vec3(fbm(d*3.+1.),fbm(d*3.+5.),fbm(d*3.+9.))*1.6;float n=fbm(w+3.);float n2=fbm(w*2.1-n*2.);
  float dust=smoothstep(.35,.7,fbm(w*3.5+20.));col+=(uN1*pow(n,3.2)*2.2+uN2*pow(n2,4.)*2.6)*(1.-dust*.75);
  col=body(d,uPD,.93,uPC,col,1.,0.);
  float s=max(dot(d,uSun),0.);col+=vec3(1.,.95,.85)*(pow(s,4000.)*60.+pow(s,60.)*.25);}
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
  const sun = new THREE.Vector3(.5, th.sky ? .36 : .3, -.62).normalize();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uMode: { value: th.sky || 0 }, uN1: { value: new THREE.Vector3(...(th.neb1 || [0, 0, 0])) }, uN2: { value: new THREE.Vector3(...(th.neb2 || [0, 0, 0])) },
      uPD: { value: new THREE.Vector3(-.75, .32, -.55).normalize() }, uPC: { value: new THREE.Vector3(...(th.planet || [1, 1, 1])) }, uSun: { value: sun } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY_FS,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.layers.set(1);
  return { mesh, sun };
}
// Image-based lighting: prefilter a tiny stand-in room (or the outdoor sky) lit in the theme's colours.
export function makeEnv(renderer, world) {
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

// ---------------------------------------------------------------- level
export function buildWorld(L, opt = {}) {
  ANISO = opt.aniso || 4;
  const th = THEMES[L.theme], g = new THREE.Group(), W = L.w, H = L.h, d = new THREE.Object3D(), col = new THREE.Color();
  const acc = hexCss(th.accent), solidish = (x, y) => { const t = L.get(x, y); return t === WALL || t === WINDOW; }, hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  // baked per-cell fill light (real lights + shadows add on top)
  const lc = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!L.open(x, y)) continue; const i = (x + y * W) * 3;
    if (L.out[x + y * W]) { lc[i] = .95; lc[i + 1] = .9; lc[i + 2] = .85; continue; }
    let s = 0; for (const l of L.lights) { const dd = (l.x - x) ** 2 + (l.y - y) ** 2; if (dd < 64) s += 1 / (1 + dd / 5); }
    s = Math.min(1.1, s) * .62; let ao = 0; for (const [i2, j2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solidish(x + i2, y + j2)) ao++;
    const k = 1 - ao * .06; lc[i] = (th.amb + th.light[0] * s) * k; lc[i + 1] = (th.amb + th.light[1] * s) * k; lc[i + 2] = (th.amb + th.light[2] * s) * k;
  }
  const wallLight = (x, y) => { let r = 0, gg = 0, b = 0, n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (L.open(x + i, y + j)) { const k = (x + i + (y + j) * W) * 3, wgt = (i && j) ? .5 : 1; r += lc[k] * wgt; gg += lc[k + 1] * wgt; b += lc[k + 2] * wgt; n += wgt; }
    return n ? col.setRGB(r / n, gg / n, b / n) : col.setRGB(.3, .3, .3); };
  const cellLight = (x, y) => { const k = (x + y * W) * 3; return col.setRGB(lc[k], lc[k + 1], lc[k + 2]); };

  const wallM = [0, 1].map(v => stdMat(wallTex(th, v))), sand = th.style === 'sand';
  const floorM = [0, 1].map(v => stdMat(floorTex(th, v)));
  const ceilM = stdMat(pbrTex(512, 512, th.ceil, .7, .3, P => { P.panel(0, 0, 1, 1, -.12, 150, .7, .3); P.panel(.06, .06, .88, .88, .04, 170, .65, .3); P.panel(.2, .2, .6, .6, -.2, 120, .7, .5); for (let i = 0; i < 7; i++) P.r(.24, .25 + i * .075, .52, .035, 'rgba(0,0,0,.6)', 50, .9, 0); for (const x of [.03, .97]) for (const y of [.03, .97]) P.bolt(x, y, 4); }, { grime: .4 }));
  const crateM = stdMat(pbrTex(512, 512, th.crate, .55, .35, P => { P.panel(0, 0, 1, 1, -.3, 150, .5, .8); P.panel(.07, .07, .86, .86, .05, 172, .55, .3); P.panel(.13, .36, .74, .28, -.25, 150, .5, .5);
    P.r(.17, .42, .26, .16, acc, 160, .45, .1); P.r(.17, .42, .26, .16, 'rgba(0,0,0,.2)'); P.text(['CSV', 'ORE', 'MED', 'PWR', 'H2O'][Math.random() * 5 | 0] + '-' + (100 + Math.random() * 899 | 0), .47, .41, 40, 'rgba(240,240,240,.75)'); P.r(.47, .54, .3, .012, 'rgba(240,240,240,.6)'); P.r(.47, .57, .2, .012, 'rgba(240,240,240,.6)');
    const gg = P.g; gg.save(); gg.beginPath(); gg.rect(.1 * 512, .82 * 512, .8 * 512, .05 * 512); gg.clip(); gg.fillStyle = 'rgba(230,180,40,.85)'; for (let i = 0; i < 16; i++) { gg.beginPath(); gg.moveTo(40 + i * 32, .87 * 512); gg.lineTo(56 + i * 32, .87 * 512); gg.lineTo(76 + i * 32, .82 * 512); gg.lineTo(60 + i * 32, .82 * 512); gg.fill(); } gg.restore();
    for (const x of [.035, .965]) for (const y of [.035, .965]) P.bolt(x, y, 6); P.scuffs(180); P.chips(40); P.streaks(6, 'rgba(20,14,10,.3)'); }, { grime: .45 }), { vertexColors: true });
  const doorM = stdMat(pbrTex(512, 1024, th.style === 'iron' || th.style === 'lattice' ? th.wall : '#8d949b', .42, .8, P => { P.panel(0, 0, 1, 1, -.35, 150, .42, .85); P.panel(.07, .03, .86, .38, .05, 175, .4, .8); P.panel(.07, .47, .86, .5, .05, 175, .4, .8);
    P.r(0, .415, 1, .05, '#111', 120, .6, .3); P.em(.08, .43, .84, .014, acc); P.panel(.3, .1, .4, .1, -.8, 90, .1, .3); P.em(.33, .115, .34, .07, 'rgba(120,200,255,.25)');
    const gg = P.g; for (let i = 0; i < 5; i++) { gg.fillStyle = 'rgba(0,0,0,.5)'; gg.beginPath(); const y = 600 + i * 66; gg.moveTo(120, y); gg.lineTo(256, y + 50); gg.lineTo(392, y); gg.lineTo(392, y + 24); gg.lineTo(256, y + 74); gg.lineTo(120, y + 24); gg.fill(); }
    for (const x of [.035, .965]) for (let i = 0; i < 9; i++) P.bolt(x, .05 + i * .11, 5); P.scuffs(160); P.chips(30, 0, .8, 1, .2); P.streaks(8, 'rgba(20,14,10,.3)'); }, { grime: .4 }));
  const kitM = pbrMat({ envMapIntensity: 1 }), metalM = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: .32, metalness: 1 });

  const cells = { wall: [[], []], win: [], floor: [[], []], ceil: [], crate: [] }, faces = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = L.t[x + y * W];
    if (t === WALL) cells.wall[hash(x, y) % 4 === 0 ? 1 : 0].push([x, y]); else if (t === WINDOW) cells.win.push([x, y]);
    else if (t) { let edge = false; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solidish(x + i, y + j)) { edge = true; faces.push({ x, y, i, j, px: cx(x) + i * CELL / 2, pz: cx(y) + j * CELL / 2, ry: Math.atan2(-i, -j), out: L.out[x + y * W], win: L.get(x + i, y + j) === WINDOW }); }
      cells.floor[edge && !sand ? 1 : 0].push([x, y]); if (!L.out[x + y * W]) cells.ceil.push([x, y]); if (t === CRATE) cells.crate.push([x, y]); } }
  function cx(x) { return (x + .5) * CELL; }
  const inst = (geo, mat, n, cast, recv = true) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.frustumCulled = false; m.castShadow = !!cast; m.receiveShadow = recv; g.add(m); return m; };
  const put = (m, x, y, z, c, sx = 1, sy = 1, sz = 1, ry = 0) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, ry, 0); d.updateMatrix(); m.setMatrixAt(m.count, d.matrix); if (c) m.setColorAt(m.count, c); m.count++; };
  const all = [];
  const wg = B(CELL, WALL_H, CELL);
  for (const v of [0, 1]) { const walls = inst(wg, wallM[v], cells.wall[v].length, true); all.push(walls); for (const [x, y] of cells.wall[v]) put(walls, cx(x), WALL_H / 2, cx(y), wallLight(x, y)); }
  const fg = new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2);
  for (const v of [0, 1]) { const fl = inst(fg, floorM[v], cells.floor[v].length, false); all.push(fl); for (const [x, y] of cells.floor[v]) put(fl, cx(x), 0, cx(y), cellLight(x, y), 1, 1, 1, sand ? (hash(x, y) % 4) * Math.PI / 2 : 0); }
  const ce = inst(new THREE.PlaneGeometry(CELL, CELL).rotateX(Math.PI / 2), ceilM, cells.ceil.length, false); all.push(ce);
  for (const [x, y] of cells.ceil) put(ce, cx(x), WALL_H, cx(y), cellLight(x, y).multiplyScalar(1.25));
  // crates: bevelled shell, ribbed lid, corner posts, grab handles
  const lidUv = [.5, .2], crG = merge([[RB(1.7, CRATE_H - .12, 1.7, .07), T(0, (CRATE_H - .12) / 2, 0), 0xffffff],
    [RB(1.76, .12, 1.76, .04), T(0, CRATE_H - .07, 0), 0x6a6e74, .5, .8, lidUv], ...[-.6, -.3, 0, .3, .6].map(z => [RB(1.5, .05, .12, .02), T(0, CRATE_H, z), 0x3c4046, .5, .8, lidUv]),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [RB(.14, CRATE_H - .1, .14, .03), T(i * .82, (CRATE_H - .1) / 2, j * .82), 0x3c4046, .5, .8, lidUv]),
    ...[-1, 1].map(i => [new THREE.TorusGeometry(.13, .022, 6, 12, Math.PI), T(i * .87, .75, 0, 0, Math.PI / 2, Math.PI), 0x9aa0a8, .3, 1, lidUv])]);
  const cr = inst(crG, crateM, cells.crate.length, true); all.push(cr);
  for (const [x, y] of cells.crate) { const s = .92 + (hash(x, y) % 9) / 100; put(cr, cx(x), 0, cx(y), cellLight(x, y).multiplyScalar(1.05), 1, s, 1, (hash(y, x) % 4) * Math.PI / 2 + ((hash(x, y) % 7) - 3) * .012); }
  // wall kit per exposed face: baseboard + cornice + pilaster (one merged geometry, one draw call)
  const TR = 0x2c3036, kitG = merge([[prof([[0, 0], [.075, 0], [.075, .2], [.035, .26], [0, .26]], CELL), null, TR, .42, .9], [prof([[0, WALL_H], [0, WALL_H - .3], [.05, WALL_H - .3], [.15, WALL_H - .1], [.15, WALL_H]], CELL), null, TR, .42, .9],
    [profV([[-.1, 0], [.1, 0], [.1, .045], [.055, .09], [-.055, .09], [-.1, .045]], WALL_H - .56), T(-CELL / 2, .26, 0), sand ? 0x5a4a3a : 0x3a4048, .4, .9],
    [B(.24, .1, .12), T(-CELL / 2, 1.3, .05), TR, .4, .9], [B(.24, .1, .12), T(-CELL / 2, 2.7, .05), TR, .4, .9]]);
  const kit = inst(kitG, kitM, faces.length, false); all.push(kit);
  // conduits on some wall runs: two pipes on brackets, with a junction box
  const pipeG = merge([[Cy(.05, .05, CELL, 10), T(0, 3.12, .13, 0, 0, Math.PI / 2), 0x7d848c, .35, 1], [Cy(.028, .028, CELL, 8), T(0, 2.98, .1, 0, 0, Math.PI / 2), sand ? 0x8a5a30 : 0xb86a30, .4, .9],
    [B(.07, .3, .17), T(.5, 3.05, .085), TR, .5, .9], [B(.07, .3, .17), T(-.5, 3.05, .085), TR, .5, .9], [Cy(.062, .062, .08, 10), T(.0, 3.12, .13, 0, 0, Math.PI / 2), 0x4a5058, .4, 1]]);
  const pipeFaces = faces.filter(f => !f.win && !f.out && hash(f.i ? f.x + f.i * 7 : 1000 + f.y + f.j * 7, 5) % 3 === 0), pipes = inst(pipeG, kitM, pipeFaces.length, false); all.push(pipes);
  for (const f of pipeFaces) put(pipes, f.px, 0, f.pz, cellLight(f.x, f.y), 1, 1, 1, f.ry);
  // emissive strips sit in the recess above the baseboard and under the cornice
  const unit = B(1, 1, 1), trims = inst(unit, new THREE.MeshBasicMaterial({ color: 0xffffff }), faces.length * 2, false, false); all.push(trims);
  const tA = new THREE.Color(th.accent).multiplyScalar(2.6), tB = new THREE.Color(th.trim2 || th.accent).multiplyScalar(1.3), dim = L.theme === 'derelict' ? .2 : L.theme === 'dark' ? .6 : 1;
  for (const f of faces) { const c = cellLight(f.x, f.y).clone(); put(kit, f.px, 0, f.pz, c, 1, 1, 1, f.ry);
    const ox = -f.i * .045, oz = -f.j * .045, sx = f.i ? .03 : CELL, sz = f.j ? .03 : CELL;
    put(trims, f.px + ox, .285, f.pz + oz, col.copy(tB).multiplyScalar(dim), sx, .035, sz); if (!f.out) put(trims, f.px + ox * 1.4, WALL_H - .325, f.pz + oz * 1.4, col.copy(tA).multiplyScalar(dim), sx, .04, sz); }
  // windows: sill, lintel and reflective glass
  const frames = inst(merge([[RB(CELL, 1, CELL, .05), null, 0x30343a, .4, .9]]), kitM, cells.win.length * 2, true); all.push(frames);
  const glass = inst(unit, new THREE.MeshStandardMaterial({ color: 0x6f9fc0, transparent: true, opacity: .16, roughness: .03, metalness: 1, envMapIntensity: 2.2, depthWrite: false }), cells.win.length, false, false); glass.layers.set(1); all.push(glass);
  for (const [x, y] of cells.win) { const c = wallLight(x, y); put(frames, cx(x), .5, cx(y), c, 1, 1, 1); put(frames, cx(x), WALL_H - .45, cx(y), c, 1, .9, 1);
    const alongX = L.open(x, y - 1) || L.open(x, y + 1); put(glass, cx(x), 2.05, cx(y), null, alongX ? CELL : .06, 2.1, alongX ? .06 : CELL); }
  // ceiling fixtures: recessed housing, rectangular diffuser, faint light cone
  const fixtures = L.lights.map(l => ({ x: cx(l.x), z: cx(l.y) })), lk = L.theme === 'derelict' ? .35 : L.theme === 'dark' ? 1.2 : 3;
  const house = inst(merge([[RB(1.6, .14, 1, .04), T(0, 0, 0), 0x23262b, .5, .9], [B(1.7, .03, .06), T(0, -.06, .3), 0x3a3e44, .4, .9], [B(1.7, .03, .06), T(0, -.06, -.3), 0x3a3e44, .4, .9]]), kitM, fixtures.length, false); all.push(house);
  const lp = inst(B(1.36, .03, .76), new THREE.MeshBasicMaterial({ color: 0xffffff }), fixtures.length, false, false); all.push(lp);
  const coneT = (() => { const c = cv(4, 64), q = c.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, '#777'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); })();
  const cones = inst(new THREE.CylinderGeometry(.55, 1.9, 3.5, 20, 1, true), new THREE.MeshBasicMaterial({ map: coneT, color: new THREE.Color(th.light[0], th.light[1], th.light[2]).multiplyScalar(L.theme === 'derelict' ? .012 : .03), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), fixtures.length, false, false); cones.layers.set(1); all.push(cones);
  for (const f of fixtures) { const r = (hash(f.x | 0, f.z | 0) % 2) * Math.PI / 2; put(house, f.x, WALL_H - .05, f.z, col.setRGB(1, 1, 1), 1, 1, 1, r); put(lp, f.x, WALL_H - .125, f.z, col.setRGB(th.light[0], th.light[1], th.light[2]).multiplyScalar(lk), 1, 1, 1, r); put(cones, f.x, WALL_H - 1.9, f.z, null); }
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
  const sky = makeSky(th); g.add(sky.mesh);
  // steam vents: a few floor-level emitters next to walls (fps.js feeds them to the smoke pool)
  const vents = faces.filter(f => !f.out && !f.win && hash(f.x * 3 + f.i, f.y * 5 + f.j) % 23 === 0).slice(0, 40).map(f => ({ x: f.px - f.i * .2, z: f.pz - f.j * .2, nx: -f.i, nz: -f.j }));
  return { group: g, doors, consoles, pads, sky, th, fixtures, cones, vents };
}

export function disposeAll(...roots) {
  const seen = new Set();
  for (const r of roots) r.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : [];
    for (const m of ms) { if (seen.has(m)) continue; seen.add(m); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) if (m[k]) m[k].dispose(); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture) u.value.dispose(); m.dispose(); } });
}
