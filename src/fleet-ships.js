// Procedural PBR ship models for the fleet mode: generated hull texture sets (albedo / normal / roughness-metal /
// emissive windows), merged per-class geometry with greebles, turret hardpoints. Model frame: +X bow, +Y up, +Z starboard.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------- seeded value noise (shared with fleet-gfx for rocks) ----------
export function mkNoise(seed = 1) {
  let s = seed >>> 0;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const P = new Float32Array(4096); for (let i = 0; i < 4096; i++) P[i] = r();
  const h = (x, y, z) => P[((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095];
  const n3 = (x, y, z, per = 0) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let fx = x - xi, fy = y - yi, fz = z - zi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const w = per ? v => ((v % per) + per) % per : v => v;
    const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1), z0 = w(zi), z1 = w(zi + 1);
    const a = h(x0, y0, z0) + (h(x1, y0, z0) - h(x0, y0, z0)) * fx, b = h(x0, y1, z0) + (h(x1, y1, z0) - h(x0, y1, z0)) * fx;
    const c = h(x0, y0, z1) + (h(x1, y0, z1) - h(x0, y0, z1)) * fx, d = h(x0, y1, z1) + (h(x1, y1, z1) - h(x0, y1, z1)) * fx;
    const e = a + (b - a) * fy, f = c + (d - c) * fy; return e + (f - e) * fz;
  };
  const fbm = (x, y, z, oct = 4, per = 0) => { let a = 0.5, t = 0, f = 1; for (let o = 0; o < oct; o++) { t += a * n3(x * f, y * f, z * f, per ? per * f : 0); f *= 2; a *= 0.5; } return t; };
  return { r, n3, fbm };
}

const mkCanvas = S => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
function tex(canvas, srgb, aniso) {
  const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Tangent-space normal map from a height canvas (red channel), tiling. */
export function normalFromHeight(hc, k, aniso) {
  const S = hc.width, src = hc.getContext('2d').getImageData(0, 0, S, S).data, out = mkCanvas(S), g = out.getContext('2d'), id = g.createImageData(S, S), d = id.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = src[(y * S + ((x + S - 1) % S)) * 4], r = src[(y * S + ((x + 1) % S)) * 4], u = src[(((y + S - 1) % S) * S + x) * 4], b = src[(((y + 1) % S) * S + x) * 4];
    const nx = -(r - l) / 255 * k, ny = (b - u) / 255 * k, il = 1 / Math.hypot(nx, ny, 1), i = (y * S + x) * 4;
    d[i] = (nx * il * 0.5 + 0.5) * 255; d[i + 1] = (ny * il * 0.5 + 0.5) * 255; d[i + 2] = (il * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0); return tex(out, false, aniso);
}

/** Hull plating texture set for a faction. One tile = 32 world units (see triplanar()). */
function hullTextures(team, S, aniso) {
  const N = mkNoise(team ? 77 : 33), R = N.r, u = S / 512;
  const cA = mkCanvas(S), cH = mkCanvas(S), cR = mkCanvas(S), cE = mkCanvas(S);
  const a = cA.getContext('2d'), h = cH.getContext('2d'), r = cR.getContext('2d'), e = cE.getContext('2d');
  const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`, gray = v => rgb([v, v, v]);
  const base = team ? [104, 96, 96] : [34, 56, 100]; // UEN: matte deep navy (#14233f under the weathering lift)
  a.fillStyle = rgb(base.map(v => v * 0.45)); a.fillRect(0, 0, S, S); // seams
  h.fillStyle = gray(70); h.fillRect(0, 0, S, S);
  r.fillStyle = rgb([0, 190, team ? 150 : 90]); r.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  const panels = [];
  (function split(x, y, w, hh, d) {
    if (d > 7 || Math.max(w, hh) < 26 * u || (d > 3 && R() < 0.2)) { panels.push([x, y, w, hh]); return; }
    if (w > hh) { const k = Math.round(w * (0.3 + R() * 0.4)); split(x, y, k, hh, d + 1); split(x + k, y, w - k, hh, d + 1); }
    else { const k = Math.round(hh * (0.3 + R() * 0.4)); split(x, y, w, k, d + 1); split(x, y + k, w, hh - k, d + 1); }
  })(0, 0, S, S, 0);
  const g = Math.max(1, u * 0.9);
  for (const [x, y, w, hh] of panels) {
    const t = R(), lev = 128 + ((R() * 40 - 20) | 0), tint = 0.88 + R() * 0.2;
    let col = base.map(v => v * tint), rough = team ? 0.42 + R() * 0.25 : 0.5 + R() * 0.2, metal = team ? 0.5 + R() * 0.25 : 0.12 + R() * 0.15;
    if (t < 0.06) { col = team ? [128, 36, 24] : [150, 120, 36]; metal = 0.1; rough = 0.5; } // paint block
    else if (t < 0.11) { col = team ? [30, 28, 29] : [18, 28, 50]; rough = 0.7; }          // service panel
    const X = x + g, Y = y + g, Wd = w - 2 * g, Hd = hh - 2 * g;
    a.fillStyle = rgb(col); a.fillRect(X, Y, Wd, Hd);
    h.fillStyle = gray(lev); h.fillRect(X, Y, Wd, Hd);
    r.fillStyle = rgb([0, rough * 255, metal * 255]); r.fillRect(X, Y, Wd, Hd);
    if (t > 0.84 && w > 44 * u && hh > 14 * u) { // window row in a recessed dark band
      const wy = Math.round(y + hh / 2 - 2 * u);
      a.fillStyle = rgb(base.map(v => v * 0.3)); a.fillRect(x + 4 * u, wy - 2 * u, w - 8 * u, 7 * u);
      h.fillStyle = gray(lev - 34); h.fillRect(x + 4 * u, wy - 2 * u, w - 8 * u, 7 * u);
      for (let wx = x + 7 * u; wx < x + w - 10 * u; wx += 6 * u) if (R() < 0.62) { e.fillStyle = R() < 0.8 ? '#fff' : '#777'; e.fillRect(wx, wy, 3 * u, 2.2 * u); }
    } else if (t > 0.76 && w > 24 * u) { // vent grille
      a.fillStyle = rgb(base.map(v => v * 0.38));
      for (let vy = y + 4 * u; vy < y + hh - 4 * u; vy += 4 * u) { a.fillRect(x + 4 * u, vy, w - 8 * u, 1.6 * u); h.fillStyle = gray(lev - 50); h.fillRect(x + 4 * u, vy, w - 8 * u, 1.6 * u); }
    } else if (t > 0.66) { // raised access hatch
      const ix = x + w * 0.2, iy = y + hh * 0.2, iw = w * 0.6, ih = hh * 0.6;
      h.fillStyle = gray(lev + 46); h.fillRect(ix, iy, iw, ih); h.fillStyle = gray(lev + 20); h.fillRect(ix + 2 * u, iy + 2 * u, iw - 4 * u, ih - 4 * u);
      a.fillStyle = rgb(col.map(v => v * 1.06)); a.fillRect(ix, iy, iw, ih);
    }
    h.fillStyle = gray(lev + 50); // rivets
    for (const [rx, ry] of [[X + 2 * u, Y + 2 * u], [X + Wd - 4 * u, Y + 2 * u], [X + 2 * u, Y + Hd - 4 * u], [X + Wd - 4 * u, Y + Hd - 4 * u]]) h.fillRect(rx, ry, 1.6 * u, 1.6 * u);
  }
  // faction paint markings (tile-wide)
  if (team) {
    a.fillStyle = 'rgb(120,30,20)'; a.fillRect(0, S * 0.31, S, 5 * u); a.fillRect(0, S * 0.83, S, 3 * u);
    a.fillStyle = 'rgb(150,120,40)'; for (let i = 0; i < 9; i++) { a.save(); a.translate(S * 0.55 + i * 9 * u, S * 0.6); a.transform(1, 0, -0.8, 1, 0, 0); a.fillRect(0, 0, 4 * u, 12 * u); a.restore(); }
  } else {
    a.fillStyle = 'rgb(201,162,39)'; a.fillRect(0, S * 0.22, S, 7 * u); a.fillRect(0, S * 0.72, S, 3 * u); // royal gold trim stripes
    a.fillStyle = 'rgb(214,214,206)'; a.fillRect(0, S * 0.22 + 9 * u, S, 1.5 * u);
    a.fillStyle = 'rgb(201,162,39)'; a.font = `bold ${Math.round(15 * u)}px monospace`; a.textBaseline = 'top'; // registry stencils
    a.fillText('UES 4107', S * 0.08, S * 0.48); a.fillText('UES 2216', S * 0.55, S * 0.93);
    h.fillStyle = gray(150); h.fillRect(S * 0.08, S * 0.48, 80 * u, 2 * u);
  }
  // weathering: grime, streaks, roughness breakup
  const ia = a.getImageData(0, 0, S, S), da = ia.data, ir = r.getImageData(0, 0, S, S), dr = ir.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const U = x / S, V = y / S, n = N.fbm(U * 8, V * 8, 0.5, 4, 8), st = N.n3(U * 64, V * 4, 7.3, 64);
    const m = (team ? 0.7 : 0.85) + n * (team ? 0.55 : 0.4) - st * st * 0.14, i = (y * S + x) * 4;
    da[i] *= m; da[i + 1] *= m; da[i + 2] *= m * (team ? 0.97 : 1);
    dr[i + 1] = Math.min(255, dr[i + 1] + (n - 0.45) * 90); dr[i + 2] = Math.max(0, dr[i + 2] - Math.max(0, n - 0.55) * 160);
  }
  a.putImageData(ia, 0, 0); r.putImageData(ir, 0, 0);
  const rm = tex(cR, false, aniso);
  return { map: tex(cA, true, aniso), normalMap: normalFromHeight(cH, 3.2, aniso), rm, emissiveMap: tex(cE, true, aniso) };
}

// ---------- geometry kit ----------
let G = null;
export function kit() {
  if (G) return G;
  const hullPts = [[-1, 0], [-0.985, 0.16], [-0.93, 0.28], [-0.7, 0.42], [-0.3, 0.49], [0.05, 0.5], [0.4, 0.44], [0.7, 0.3], [0.9, 0.14], [0.98, 0.05], [1, 0]].map(([x, r]) => new THREE.Vector2(r, x));
  G = {
    hull: new THREE.LatheGeometry(hullPts, 36).rotateZ(-Math.PI / 2),
    sph: new THREE.SphereGeometry(1, 20, 12),
    box: new THREE.BoxGeometry(1, 1, 1),
    rbox: new RoundedBoxGeometry(1, 1, 1, 2, 0.14),
    cone: new THREE.ConeGeometry(1, 1, 10).rotateZ(-Math.PI / 2),
    caps: new THREE.CapsuleGeometry(1, 2, 6, 20).rotateZ(Math.PI / 2),
    cylX: new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(Math.PI / 2),
    cylY: new THREE.CylinderGeometry(1, 1, 1, 8),
    bell: new THREE.CylinderGeometry(0.6, 1, 1, 20).rotateZ(-Math.PI / 2),
    disc: new THREE.CircleGeometry(1, 20).rotateY(-Math.PI / 2),
    ringX: new THREE.TorusGeometry(1, 0.07, 8, 36).rotateY(Math.PI / 2),
    arc: new THREE.TorusGeometry(1, 0.13, 10, 32, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2),
    selRing: new THREE.RingGeometry(0.975, 1, 64).rotateX(-Math.PI / 2),
  };
  // turret: base drum + housing + twin barrels (unit ~1, +X forward)
  const tb = new Builder();
  tb.add(G.cylY, [0, 0.15, 0], [0.55, 0.3, 0.55]); tb.add(G.rbox, [0.05, 0.42, 0], [0.9, 0.4, 0.7]);
  tb.add(G.cylX, [0.9, 0.45, -0.17], [1.3, 0.07, 0.07]); tb.add(G.cylX, [0.9, 0.45, 0.17], [1.3, 0.07, 0.07]);
  G.turret = mergeGeometries(tb.body); tb.body.forEach(x => x.dispose());
  return G;
}

const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export const WHITE = [1, 1, 1];
export class Builder {
  constructor() { this.body = []; this.glow = []; this.eng = []; }
  put(list, geo, p, s, c, r) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    M4.compose(V.set(p[0], p[1], p[2]), Q.setFromEuler(r ? E.set(r[0], r[1], r[2]) : E.set(0, 0, 0)), Sc.set(s[0], s[1], s[2]));
    g.applyMatrix4(M4);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); list.push(g);
  }
  add(geo, p, s, c = WHITE, r) { this.put(this.body, geo, p, s, c, r); }
  lit(geo, p, s, c, r) { this.put(this.glow, geo, p, s, c, r); }
}

/** Box-projected UVs so plating/window texel density is uniform over every part (1 tile = 32 units). */
export function triplanar(g) {
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), k = 1 / 32;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    b.sub(a); c.sub(a); b.cross(c);
    const ax = Math.abs(b.x), ay = Math.abs(b.y), az = Math.abs(b.z);
    for (let j = 0; j < 3; j++) {
      const x = p.getX(i + j), y = p.getY(i + j), z = p.getZ(i + j), o = (i + j) * 2;
      if (ay >= ax && ay >= az) { uv[o] = x * k; uv[o + 1] = z * k; } else if (az >= ax) { uv[o] = x * k; uv[o + 1] = y * k + 0.37; } else { uv[o] = z * k + 0.61; uv[o + 1] = y * k + 0.37; }
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// ---------- UEN (team 0): navy hulls with gold trim, gold-white drive pods ----------
export const C_AC = [1.5, 1.45, 1.3], C_DK = [0.3, 0.31, 0.34], C_GL = [1.7, 1.4, 0.7], C_WIN = [2.2, 2.0, 1.5];
function concord(id, b) {
  const g = kit();
  const H = (p, s, c) => b.add(g.hull, p, s, c);
  const pod = (x, y, z, len, r) => {
    b.add(g.caps, [x, y, z], [len / 4, r, r]);
    for (const k of [-0.22, 0.2]) b.add(g.cylX, [x + len * k, y, z], [len * 0.035, r * 1.09, r * 1.09], C_DK);
    b.add(g.sph, [x + len * 0.47, y, z], [r * 0.55, r * 0.55, r * 0.55], C_DK);
    const bl = r * 1.5, ax = x - len / 2 + r * 0.25;
    b.add(g.bell, [ax - bl / 2, y, z], [bl, r * 0.95, r * 0.95], C_DK);
    b.lit(g.disc, [ax - bl - 0.03, y, z], [1, r * 0.8, r * 0.8], C_GL);
    b.lit(g.box, [x, y + r * 0.96, z], [len * 0.5, r * 0.16, r * 0.34], C_GL);
    b.lit(g.box, [x, y, z + Math.sign(z || 1) * r * 0.97], [len * 0.36, r * 0.3, r * 0.14], C_GL);
    b.eng.push([ax - bl - 0.4, y, z, r * 4.2]);
  };
  const pods = (x, y, z, len, r) => { pod(x, y, -z, len, r); pod(x, y, z, len, r); };
  const bridge = (x, y, len, w, hh) => { // tiered superstructure with a lit bridge strip
    b.add(g.rbox, [x, y, 0], [len, hh, w]); b.add(g.rbox, [x - len * 0.1, y + hh * 0.75, 0], [len * 0.6, hh * 0.7, w * 0.7], C_AC);
    b.lit(g.box, [x + len * 0.2, y + hh * 0.85, 0], [len * 0.05, hh * 0.16, w * 0.6], C_WIN);
    b.add(g.cylY, [x - len * 0.3, y + hh * 1.6, 0], [0.09, hh * 1.4, 0.09], C_DK);
  };
  const nav = (x, y, z) => { b.lit(g.sph, [x, y, -z], [0.22, 0.22, 0.22], [3, 0.3, 0.2]); b.lit(g.sph, [x, y, z], [0.22, 0.22, 0.22], [0.3, 3, 0.5]); b.lit(g.sph, [x - 0.8, y, 0], [0.18, 0.18, 0.18], [2.6, 2.2, 1.2]); };
  const collar = (x, hh, w) => { b.add(g.ringX, [x, 0, 0], [5, hh, w], C_DK); };
  if (id === 'frigate') {
    H([0, 0, 0], [10, 3.4, 5.4]); H([-3, -0.1, 0], [5, 0.8, 16]); H([-3.5, 0.5, 0], [4, 0.9, 9], C_AC);
    pods(-5, 0.4, 7.7, 9, 1.1); bridge(1.5, 1.5, 3.6, 1.8, 0.7); collar(4.5, 1.45, 2.3);
    b.add(g.cone, [10.6, 0, 0], [2.4, 0.12, 0.12], C_DK); nav(-3, 0.5, 8.9);
  } else if (id === 'destroyer') {
    H([0, 0, 0], [14, 4.2, 6.4]); H([3, -0.7, 0], [8.5, 1.2, 10.5], C_AC); H([-6, -2.6, 0], [5, 5, 0.7]);
    b.add(g.rbox, [-7, 2, -5.4], [2.6, 0.6, 7.2], WHITE, [0.5, 0, 0]); b.add(g.rbox, [-7, 2, 5.4], [2.6, 0.6, 7.2], WHITE, [-0.5, 0, 0]);
    pods(-8, 3.7, 8.3, 12, 1.4); bridge(2.5, 1.9, 5, 2.4, 0.9); collar(7, 1.7, 2.7); collar(-9.5, 1.5, 2.3);
    b.add(g.cone, [14.8, 0, 0], [3, 0.14, 0.14], C_DK); nav(3, -0.5, 5.2);
  } else if (id === 'cruiser') {
    H([0, 0, 0], [20, 5.2, 7.2]); H([4, -1.2, 0], [12, 1.6, 10.5], C_AC);
    b.add(g.arc, [-4, 0.6, 0], [12, 4, 14]); pods(-6, 0.8, 14, 20, 1.7);
    b.lit(g.ringX, [8, 0, 0], [1, 3.9, 5.3], C_GL); collar(8.8, 3.6, 5); collar(-13, 2.4, 3.4);
    bridge(1, 2.4, 9, 3.4, 1.2); H([-9, 2.6, 0], [6, 3.2, 1.4], C_AC);
    b.add(g.cone, [21, 0, 0], [3.4, 0.16, 0.16], C_DK); b.add(g.sph, [15, 1.2, 0], [1.4, 0.5, 1.4], C_DK); nav(-4, 1, 15.9);
  } else if (id === 'battleship') {
    H([0, 0, -8.5], [30, 5.6, 6.2]); H([0, 0, 8.5], [30, 5.6, 6.2]); H([-2, 0.5, 0], [22, 7.5, 13]); H([-2, -2.4, 0], [16, 2, 17], C_AC);
    b.add(g.arc, [-10, 3.6, 0], [14, 4.5, 16.5]);
    pods(-18, 4.6, 16.5, 22, 2.2); pods(-20, -3, 11.5, 16, 1.8);
    for (const z of [-8.5, 8.5]) { b.lit(g.ringX, [15, 0, z], [1, 3.9, 4.3], C_GL); b.add(g.ringX, [16, 0, z], [6, 3.6, 4], C_DK); b.add(g.ringX, [-18, 0, z], [6, 3.2, 3.6], C_DK); b.add(g.cone, [31, 0, z], [3.6, 0.16, 0.16], C_DK); }
    bridge(-3, 4.4, 14, 5.4, 1.7); b.add(g.rbox, [-12, 4.6, 0], [6, 1.6, 7]); b.add(g.rbox, [7, 4.1, 0], [8, 1, 4.2], C_AC);
    b.lit(g.box, [-2, 3.2, -6.6], [18, 0.22, 0.3], C_GL); b.lit(g.box, [-2, 3.2, 6.6], [18, 0.22, 0.3], C_GL);
    b.add(g.cylY, [-10, 9, 0], [0.12, 5, 0.12], C_DK); nav(8, 1.5, 11.6);
  } else if (id === 'carrier') {
    H([0, 0, 0], [26, 4.6, 15]); H([0, -1.4, 0], [22, 2, 19], C_AC);
    b.add(g.rbox, [2, 2.3, 0], [33, 0.8, 9.4], C_DK);
    for (const z of [-3.6, 3.6]) b.lit(g.box, [2, 2.74, z], [31, 0.12, 0.3], C_GL);
    for (let i = 0; i < 9; i++) b.lit(g.box, [-12 + i * 3.5, 2.74, 0], [1.2, 0.1, 0.22], C_WIN);
    b.lit(g.box, [18.6, 1.2, 0], [0.3, 1.2, 6.8], C_WIN); b.add(g.rbox, [18.3, 1.2, 0], [1, 2.2, 8.4], C_DK);
    b.add(g.rbox, [-12, -0.5, -12], [6, 0.9, 8]); b.add(g.rbox, [-12, -0.5, 12], [6, 0.9, 8]);
    pods(-14, -0.8, 16.2, 24, 2.4);
    b.add(g.rbox, [-6, 4.4, 7.4], [7, 3.6, 2.6]); b.add(g.rbox, [-7, 6.6, 7.4], [3.6, 1.2, 2]); b.lit(g.box, [-4.7, 6.7, 7.4], [0.1, 0.4, 1.7], C_WIN);
    b.add(g.cylY, [-8, 9, 7.4], [0.1, 4, 0.1], C_DK); b.add(g.sph, [-5, 7.6, 7.4], [0.7, 0.3, 0.7], C_DK); nav(10, 2.8, 4.6);
  } else if (id === 'missile') { // Quiver: boxy hull, two flat-topped launcher blocks with hatch grids
    b.add(g.rbox, [-1, 0, 0], [19, 4, 7.4]); H([2, 0, 0], [12.5, 3.8, 6.6]); H([0, -1.5, 0], [10, 1.2, 9], C_AC);
    for (const x of [4, -4.5]) {
      b.add(g.rbox, [x, 2.5, 0], [6.6, 2.2, 7]);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { b.add(g.box, [x - 2 + i * 2, 3.64, -2.4 + j * 1.6], [1.5, 0.1, 1.2], [0.16, 0.16, 0.18]); }
      b.add(g.box, [x, 3.6, 0], [6.9, 0.06, 7.3], [0.5, 0.5, 0.52]); // blast scorching under the hatches
      for (const z of [-3.56, 3.56]) b.lit(g.box, [x, 3.5, z], [6.2, 0.14, 0.12], C_GL);
    }
    b.add(g.rbox, [-6, 0.4, -4.6], [3, 0.7, 3]); b.add(g.rbox, [-6, 0.4, 4.6], [3, 0.7, 3]);
    pods(-7, 0.4, 6.3, 7, 1); b.add(g.sph, [10.5, -1.3, 0], [1.3, 0.9, 1.1], C_DK);
    bridge(9.5, 1.5, 3.4, 2.2, 0.7); nav(0, 0, 3.9);
  } else if (id === 'command') { // Chorus: long spine, three dish arrays, crown of emitter fins, lit gallery band
    H([0, 0, 0], [16, 3.6, 3.8]); H([-2, -0.9, 0], [9, 1.1, 7], C_AC);
    for (const [x, y, z, tilt] of [[7, 3.4, 0, 0.3], [0, 3.8, 0, -0.2], [-6.5, 3.2, 0, 0.5]]) {
      b.add(g.cylY, [x, y - 1, z], [0.16, 2.2, 0.16], C_DK);
      b.add(g.sph, [x, y, z], [2.7, 0.5, 2.7], WHITE, [tilt, 0, tilt * 0.6]); b.lit(g.sph, [x, y + 0.42, z], [0.6, 0.25, 0.6], C_GL, [tilt, 0, tilt * 0.6]);
      b.add(g.cylY, [x, y + 0.9, z], [0.05, 1.2, 0.05], C_DK, [tilt, 0, tilt * 0.6]);
    }
    for (let i = 0; i < 9; i++) { const x = -12 + i * 2.9; b.add(g.cylY, [x, (i % 3) * 0.5 + 2.6, (i % 2 ? 1 : -1) * 1.1], [0.045, 2.2 + (i % 3), 0.045], C_DK); b.add(g.box, [x, 2.4 + (i % 3) * 0.6, (i % 2 ? 1 : -1) * 1.1], [0.06, 0.06, 1.4], C_DK); }
    for (let i = -2; i <= 2; i++) { b.add(g.rbox, [-11, 2.6, i * 1.3], [3.2, 3.4, 0.16], WHITE, [i * 0.28, 0, 0]); b.lit(g.box, [-11, 4.3 - Math.abs(i) * 0.2, i * 1.75], [2.6, 0.12, 0.12], C_GL); }
    b.lit(g.ringX, [11, 0, 0], [1, 1.75, 1.9], C_WIN); collar(12, 1.5, 1.6); collar(-13, 1.4, 1.5);
    b.add(g.rbox, [-7, 0, -3.6], [2.4, 0.5, 4.5]); b.add(g.rbox, [-7, 0, 3.6], [2.4, 0.5, 4.5]);
    pods(-9, 0, 5.8, 9, 1.1); b.add(g.cone, [17.4, 0, 0], [4, 0.1, 0.1], C_DK); nav(3, 0, 1.9);
  } else if (id === 'assault') { // Threshold: squat grey ablative brick, cutter bays behind hazard doors, grapple boom
    const GR = [0.74, 0.76, 0.8];
    b.add(g.rbox, [-2, 0, 0], [22, 6.4, 15], GR); H([5, 0, 0], [13, 6, 13.6], GR); b.add(g.rbox, [-2, 3, 0], [18, 1.2, 11], WHITE);
    for (let i = 0; i < 5; i++) b.add(g.rbox, [-10 + i * 4.2, 3.7, 0], [3.4, 0.5, 9.6], GR); // ablative tiles
    for (const z of [-7.55, 7.55]) for (let i = 0; i < 3; i++) { b.add(g.rbox, [-8 + i * 6, -0.6, z], [4.6, 3.4, 0.5], [1.5, 0.52, 0.12]); b.add(g.box, [-8 + i * 6, -0.6, z * 1.004], [4.7, 0.4, 0.5], [0.12, 0.12, 0.13]); }
    b.add(g.cylX, [19, 0.4, 0], [14, 0.9, 0.9], C_DK); b.add(g.rbox, [13.5, 0.4, 0], [4, 2.6, 4.4], GR);
    for (const sg of [-1, 1]) { b.add(g.rbox, [26, 0.4, sg * 1.5], [5, 0.7, 0.7], C_DK, [0, -sg * 0.45, 0]); b.add(g.cone, [28.6, 0.4, sg * 2.6], [2.4, 0.4, 0.4], C_DK, [0, sg * 0.6, 0]); }
    b.add(g.rbox, [-11, 0, -8.6], [4, 0.9, 3.4], GR); b.add(g.rbox, [-11, 0, 8.6], [4, 0.9, 3.4], GR);
    pods(-12, 0, 10.6, 11, 1.5); bridge(-5, 4.2, 6, 3.4, 1); nav(4, 3.3, 5.6);
  } else if (id === 'battlecruiser') { // Vigil: long fluted lance-head built around the keel driver
    H([0, 0, 0], [25, 5.2, 6.4]);
    for (const [y, z, sy, sz] of [[2.2, 0, 1.6, 1.3], [-2, 0, 1.6, 1.6], [0.3, 2.9, 1.2, 1.5], [0.3, -2.9, 1.2, 1.5], [1.5, 1.9, 1.1, 1.1], [1.5, -1.9, 1.1, 1.1]]) H([2, y, z], [21, sy, sz], y > 2 ? C_AC : WHITE); // fluting
    b.add(g.cylX, [24.4, 0, 0], [3.4, 1.25, 1.25], C_DK); b.add(g.cylX, [26.14, 0, 0], [0.1, 0.8, 0.8], [0.03, 0.03, 0.04]); b.add(g.ringX, [26.1, 0, 0], [6, 1.35, 1.35], C_DK);
    for (let i = 0; i < 8; i++) { const x = 20 - i * 3.6, k = 1 - Math.pow(Math.abs(x) / 26, 2.2); b.lit(g.ringX, [x, 0, 0], [1.4, 2.65 * k + 0.3, 3.25 * k + 0.3], C_GL); b.add(g.ringX, [x - 0.7, 0, 0], [5, 2.7 * k + 0.3, 3.3 * k + 0.3], C_DK); }
    b.add(g.arc, [-13, 0.6, 0], [10, 4, 11.5]); pods(-17, 0.8, 11.5, 18, 2.1);
    bridge(-9, 2.9, 9, 3.6, 1.3); b.add(g.rbox, [-16, 2.6, 0], [5, 1.4, 4.4]); H([-12, -2.4, 0], [9, 4, 0.8]);
    nav(-13, 1, 13.7);
  } else { // support: ring ship
    H([0, 0, 0], [15, 4.2, 4.6]);
    b.add(g.ringX, [-1, 0, 0], [16, 10, 10]); b.lit(g.ringX, [-1, 0, 0], [3, 9.15, 9.15], C_GL);
    b.add(g.ringX, [-1, 0, 0], [22, 10.5, 10.5], C_AC);
    b.add(g.rbox, [-1, 0, 0], [1.6, 0.8, 19.5]); b.add(g.rbox, [-1, 0, 0], [1.6, 19.5, 0.8]);
    pods(-8, 0, 10, 9, 1.2); bridge(4.5, 1.7, 4.4, 2, 0.8); collar(8, 1.7, 1.9);
    b.add(g.cone, [16, 0, 0], [3, 0.14, 0.14], C_DK); b.add(g.sph, [11, 1, 0], [1.6, 0.5, 1.6], C_DK); nav(-1, 0, 10.9);
  }
}

// ---------- Vharek: layered bevelled iron plates, ribs, spires, furnace vents ----------
const VH = {
  frigate: { p: [[11, 0], [2, 2.5], [-4, 7.5], [-8, 7], [-5, 2.5], [-9, 1.5]], t: 1.8, sp: [[3, 3.2, 7]], en: [[-9, 0, 1.6]] },
  destroyer: { p: [[15, 0], [5, 3], [1, 6], [9, 9.5], [10.5, 11], [-6, 9.5], [-11, 4.5], [-9, 1.5]], t: 2.4, sp: [[6, 0, 6]], en: [[-10, 2.6, 1.8]] },
  cruiser: { p: [[7, 0], [9, 3.2], [21, 5], [22, 6.8], [4, 9.5], [-10, 12.5], [-17, 8.5], [-14, 3], [-18, 1.6]], t: 3.2, sp: [[-2, 11, 8]], en: [[-17, 0, 2.2], [-16, 5.5, 2]] },
  battleship: { p: [[31, 0], [14, 5], [10, 12], [17, 15.5], [4, 18], [-16, 21], [-27, 12], [-23, 5], [-29, 3]], t: 6, sp: [[12, 8.5, 12], [-6, 20, 12], [20, 0, 10]], en: [[-28, 0, 3.4], [-25, 8.5, 3], [-20, 16, 2.4]] },
  carrier: { p: [[10, 0], [12, 8], [25, 16], [27, 20.5], [6, 22.5], [-14, 18.5], [-21, 8], [-17, 0]], t: 5, sp: [[14, 21, 9]], en: [[-19, 4, 3], [-16, 13, 2.6]] },
  support: { p: [[12, 0], [9, 5], [0, 9.5], [-9, 7.5], [-13, 3], [-11, 0]], t: 3.4, sp: [[6, 6, 7], [10, 0, 6]], en: [[-12, 1.8, 2]] },
  missile: { p: [[10, 0], [9, 3.4], [-8, 4], [-11, 2.6], [-10, 0]], t: 3.6, sp: [], en: [[-10.5, 1.6, 1.6]] },
  command: { p: [[13, 0], [10, 5.5], [1, 8.5], [-9, 7], [-14, 3], [-13, 0]], t: 4.6, sp: [], en: [[-13, 2.2, 1.8]] },
  assault: { p: [[14, 0], [11, 7], [-5, 11.5], [-14, 9.5], [-15, 4], [-14, 0]], t: 6, sp: [], en: [[-14.5, 0, 2.6], [-14, 6, 2.2]] },
  battlecruiser: { p: [[31, 0], [28, 6.5], [15, 9.5], [10, 5], [-17, 7.5], [-26, 5.5], [-28, 2.4], [-27, 0]], t: 4.6, sp: [[16, 8.6, 9]], en: [[-27.5, 0, 2.8], [-26, 4.6, 2.2]] },
};
// class-specific Vharek hardware on top of the generic plate stack
const VX = {
  missile(b, g, T) { // Sleet: barrel hull ringed with open rocket tubes, exposed ammunition hoist
    b.add(g.cylX, [0, 0.6, 0], [17, 3.6, 3.6]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, y = 0.6 + Math.cos(a) * 4.3, z = Math.sin(a) * 4.3; b.add(g.cylX, [3.5, y, z], [9, 0.72, 0.72], [0.28, 0.26, 0.27]); b.lit(g.disc, [8.02, y, z], [1, 0.5, 0.5], [1.6, 0.5, 0.15], [0, Math.PI, 0]); b.add(g.cylX, [8.2, y, z], [0.5, 0.82, 0.82], [0.08, 0.07, 0.07]); }
    for (const z of [-1.2, 1.2]) b.add(g.box, [-5, 5.6, z], [0.4, 5, 0.4], V_DK); b.add(g.box, [-5, 8, 0], [0.5, 0.5, 3], V_DK); b.add(g.rbox, [-5, 6, 0], [1.6, 1.4, 1.6], V_AC);
  },
  command(b, g, T) { // Shroud: bulbous hull, crude dish clusters, trailing antenna cables, orange emitter cage
    b.add(g.sph, [1, 1.2, 0], [10.5, 5.6, 7.4]);
    for (const [x, y, z, r, tx, tz] of [[6, 5.6, 2, 2.2, 0.4, 0.3], [1, 6.6, -2.4, 2.8, -0.3, -0.4], [-4, 6, 2.6, 1.8, 0.5, -0.2], [7, 4.2, -4, 1.5, -0.6, 0.5], [-2, 5, 5, 1.4, 0.2, 0.7]]) {
      b.add(g.sph, [x, y, z], [r, r * 0.22, r], V_DK, [tx, 0, tz]); b.add(g.cylY, [x, y - 1, z], [0.14, 2, 0.14], V_DK); b.lit(g.sph, [x, y + 0.3, z], [0.3, 0.3, 0.3], V_WIN);
    }
    for (let i = 0; i < 7; i++) { const z = (i - 3) * 1.9, len = 9 + (i * 5 % 7) * 1.6; b.add(g.cone, [-13 - len / 2, 1 + (i % 3) * 0.8, z], [len, 0.1, 0.1], V_DK, [0, Math.PI, (i % 3 - 1) * 0.07]); }
    b.lit(g.sph, [-13.5, 2.6, 0], [1.5, 1.5, 1.5], V_GL);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(g.box, [-13.5, 2.6 + Math.cos(a) * 2, Math.sin(a) * 2], [3.4, 0.22, 0.22], V_DK); }
    b.add(g.ringX, [-12, 2.6, 0], [4, 2.1, 2.1], V_DK); b.add(g.ringX, [-15, 2.6, 0], [4, 2.1, 2.1], V_DK);
  },
  assault(b, g, T) { // Grapple: four clamp-arms folded forward like mandibles, rust-red pod racks on the flanks, dented ram bow
    for (const sg of [-1, 1]) for (const [z, y, len] of [[4.2, 1.8, 13], [8.2, -0.6, 11]]) {
      b.add(g.rbox, [13 + len * 0.42, y, sg * (z - 1.2)], [len, 1.5, 1.7], V_DK, [0, sg * 0.24, 0]);
      b.add(g.rbox, [14 + len * 0.9, y, sg * (z - 3.4)], [4.4, 1.2, 1.3], WHITE, [0, sg * 0.95, 0]);
      b.add(g.cone, [15.4 + len * 0.98, y, sg * (z - 5.2)], [2.6, 0.5, 0.5], V_DK, [0, sg * 1.3, 0]);
      b.add(g.sph, [12.5, y, sg * z], [1.5, 1.5, 1.5], V_DK);
    }
    for (const sg of [-1, 1]) for (let i = 0; i < 5; i++) b.add(g.cone, [-9 + i * 3.6, 1.2, sg * (10.6 - i * 0.5)], [3, 0.9, 0.9], V_AC, [0, -sg * 0.5, 0]);
    b.add(g.rbox, [11, 0, 0], [7, T * 1.3, 9], WHITE); b.add(g.rbox, [14.6, 0, 0], [1.4, T * 0.9, 6.5], V_DK);
  },
  battlecruiser(b, g, T) { // Cleaver: axe-head ram bow, dark slug-port, red-hot driver rings along the spine
    b.add(g.cylX, [2, T * 1.25, 0], [48, 1.7, 1.7], V_DK);
    for (let i = 0; i < 9; i++) { const x = 22 - i * 5; b.lit(g.ringX, [x, T * 1.25, 0], [1.6, 2.25, 2.25], V_GL); b.add(g.ringX, [x - 0.8, T * 1.25, 0], [6, 2.3, 2.3], V_DK); }
    b.add(g.cylX, [27, T * 1.25, 0], [4.5, 2.5, 2.5], V_DK); b.add(g.cylX, [29.3, T * 1.25, 0], [0.1, 1.5, 1.5], [0.03, 0.02, 0.02]); b.lit(g.ringX, [29.2, T * 1.25, 0], [1, 1.75, 1.75], [1.6, 0.4, 0.12]);
    for (let i = 0; i < 4; i++) b.add(g.rbox, [24 - i * 4.5, 0, 0], [3.4, T * (1.5 + i * 0.25), 13 + i * 1.6], i % 2 ? V_DK : WHITE); // plates stacked toward the bow
    b.add(g.rbox, [30.5, 0, 0], [2.4, T * 1.2, 8], V_DK);
  },
};
export const V_AC = [1.7, 0.5, 0.4], V_DK = [0.55, 0.52, 0.54], V_GL = [3.2, 0.7, 0.18], V_WIN = [3, 1.1, 0.3];
function plateGeo(pts, t, k) {
  const full = pts.concat(pts.slice().reverse().filter(q => q[1] !== 0).map(q => [q[0], -q[1]]));
  const sh = new THREE.Shape(full.map(q => new THREE.Vector2(q[0] * k, q[1] * k)));
  return new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: t * 0.32, bevelSize: 0.55 * k + 0.25, bevelSegments: 2 })
    .rotateX(Math.PI / 2).translate(0, t / 2, 0);
}
function vharek(id, b) {
  const g = kit(), d = VH[id], T = d.t;
  const L = d.p[0][0] - d.p[d.p.length - 1][0], Wd = Math.max(...d.p.map(q => q[1])), x0 = d.p[d.p.length - 1][0];
  const one = [1, 1, 1], zero = [0, 0, 0];
  const layers = [[1, 1, WHITE, 0], [0.62, 1.7, V_AC, -0.08], [0.34, 2.5, WHITE, -0.14], [0.16, 3.3, V_DK, -0.2]];
  for (const [k, tk, c, sh] of layers) { const pg = plateGeo(d.p, T * tk, k); b.add(pg, [L * sh, 0, 0], one, c); pg.dispose(); }
  // transverse ribs + spine
  for (let i = 0; i < 5; i++) b.add(g.rbox, [x0 + L * (0.22 + i * 0.11), T * 0.1, 0], [L * 0.022, T * 1.95, Wd * (0.95 - i * 0.12)], V_DK);
  b.add(g.rbox, [x0 + L * 0.42, T * 1.5, 0], [L * 0.3, T * 0.7, Wd * 0.12], V_DK);
  b.add(g.rbox, [x0 + L * 0.34, T * 1.95, 0], [L * 0.12, T * 0.6, Wd * 0.09]);
  b.lit(g.box, [x0 + L * 0.4, T * 2.0, 0], [L * 0.012, T * 0.16, Wd * 0.075], V_WIN);
  b.add(g.cylY, [x0 + L * 0.3, T * 2.9, 0], [0.1, T * 1.6, 0.1], V_DK);
  for (const sg of [-1, 1]) {
    b.lit(g.box, [-L * 0.1, 0, sg * Wd * 0.24], [L * 0.34, T * 1.84, 0.4], V_GL);
    b.lit(g.box, [x0 + L * 0.55, T * 0.52, sg * Wd * 0.45], [L * 0.14, 0.14, 0.3], V_GL);
    b.lit(g.sph, [x0 + L * 0.3, T * 0.6, sg * Wd * 0.8], [0.22, 0.22, 0.22], sg < 0 ? [3, 0.3, 0.2] : [3, 2.2, 0.3]);
    for (const [x, z, len] of d.sp) if (z || sg > 0) {
      b.add(g.cone, [x + len / 2, T * 0.2, sg * z], [len, len * 0.085, len * 0.11]);
      b.add(g.rbox, [x - len * 0.05, T * 0.2, sg * z], [len * 0.3, len * 0.2, len * 0.24], V_DK);
    }
    for (const [x, z, s] of d.en) if (z || sg > 0) {
      b.add(g.rbox, [x + s * 0.5, 0, sg * z], [s * 2.2, T * 0.9, s * 1.9], V_DK);
      b.add(g.bell, [x - s * 0.55, 0, sg * z], [s * 1.3, T * 0.42, s * 0.8], V_DK);
      b.lit(g.disc, [x - s * 1.22, 0, sg * z], [1, T * 0.34, s * 0.66], V_GL);
      b.eng.push([x - s * 1.6, 0, sg * z, s * 3.6]);
    }
  }
  if (VX[id]) VX[id](b, g, T);
}

// ---------- assembly ----------
const cache = new Map();
const DOWN = new THREE.Vector3(0, -1, 0);
/** custom = (builder) => void replaces the class model (stations etc.); c only needs .weapons then. */
export function shipGeometry(id, team, c, custom) {
  const key = id + team; if (cache.has(key)) return cache.get(key);
  const g = kit(), b = new Builder(), N = mkNoise(id.length * 31 + team * 7 + 5), R = N.r;
  if (custom) custom(b); else (team ? vharek : concord)(id, b);
  const base = mergeGeometries(b.body); b.body.forEach(x => x.dispose());
  base.computeBoundingBox(); base.computeBoundingSphere();
  const probe = new THREE.Mesh(base, new THREE.MeshBasicMaterial()), rc = new THREE.Raycaster(), bb = base.boundingBox, o = new THREE.Vector3();
  const top = (x, z) => { rc.set(o.set(x, 300, z), DOWN); const h = rc.intersectObject(probe, false)[0]; return h && h.face.normal.y > 0.5 ? h.point.y : null; };
  // greebles: small fixed-size machinery so bigger hulls read as bigger
  const gb = new Builder(), dk = team ? V_DK : C_DK, count = Math.round((bb.max.x - bb.min.x) * (team ? 2.4 : 1.1) * (c.greebles ?? 1));
  for (let i = 0; i < count; i++) {
    const x = bb.min.x * 0.82 + R() * (bb.max.x * 0.78 - bb.min.x * 0.82), z = R() * bb.max.z * 0.88, y = top(x, z), t = R();
    if (y === null) continue;
    for (const sg of z > 0.6 ? [-1, 1] : [1]) {
      const zz = z * sg, col = R() < 0.6 ? dk : WHITE;
      if (t < 0.6) { const hh = 0.2 + R() * 0.5; gb.add(g.box, [x, y + hh / 2 - 0.05, zz], [0.5 + R() * 1.8, hh, 0.4 + R() * 1.2], col); }
      else if (t < 0.8) gb.add(g.cylX, [x, y + 0.18, zz], [0.8 + R() * 1.4, 0.26, 0.26], col);
      else if (t < 0.92) gb.add(g.cylY, [x, y + 0.2, zz], [0.35, 0.4, 0.35], col);
      else if (t < 0.97) gb.add(g.cylY, [x, y + 1, zz], [0.05, 2 + R() * 1.5, 0.05], dk);
      else gb.lit(g.sph, [x, y + 0.1, zz], [0.16, 0.16, 0.16], team ? V_WIN : C_WIN);
    }
  }
  const hard = c.weapons.map(w => { const y = top(w.off[0], w.off[1]); return [w.off[0], y === null ? 0 : y - 0.05, w.off[1]]; });
  probe.material.dispose();
  const body = gb.body.length ? mergeGeometries([base, ...gb.body]) : base;
  if (body !== base) base.dispose();
  gb.body.forEach(x => x.dispose());
  triplanar(body); body.computeBoundingSphere();
  const glowParts = b.glow.concat(gb.glow), glow = mergeGeometries(glowParts); glowParts.forEach(x => x.dispose());
  const out = { body, glow, eng: b.eng, hard };
  cache.set(key, out); return out;
}

/** hi: true = 1024 px hull tiles, false = 512, or an exact size; teams = which factions to generate (the other slot stays null). */
export function makeShipMats(hi, aniso, teams = [0, 1]) {
  const S = typeof hi === 'number' ? hi : hi ? 1024 : 512;
  const f = [0, 1].map(team => {
    if (!teams.includes(team)) return null;
    const t = hullTextures(team, S, aniso);
    return {
      body: new THREE.MeshStandardMaterial({
        map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1, 1), roughnessMap: t.rm, metalnessMap: t.rm, roughness: 1, metalness: 1,
        emissiveMap: t.emissiveMap, emissive: team ? new THREE.Color(1, 0.38, 0.12) : new THREE.Color(1, 0.86, 0.6), emissiveIntensity: 2.6,
        vertexColors: true, envMapIntensity: team ? 1.6 : 1,
      }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    };
  });
  return {
    f,
    ring: [0xe0b43a, 0xff3b30].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })),
    line: { beam: 0xffffff, pulse: 0x9a9a9a, torp: 0xff5a1f, repair: 0x9a9a9a, rail: 0xffffff, missile: 0xff5a1f, boarding: 0xff5a1f, ew: 0x9a9a9a },
    turret: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.75, roughness: 0.42 }),
  };
}

/** Build one ship's scene graph (geometry shared per class+faction). Returns handles the sim animates. */
export function buildShip(id, team, c, mats, shieldMat, spriteMats) {
  const g = kit(), geo = shipGeometry(id, team, c), m = mats.f[team];
  const group = new THREE.Group(), model = new THREE.Group(); group.add(model);
  const body = new THREE.Mesh(geo.body, m.body); body.castShadow = body.receiveShadow = true; model.add(body);
  model.add(new THREE.Mesh(geo.glow, m.glow));
  const sprites = geo.eng.map(e => { const s = new THREE.Sprite(spriteMats.engine[team]); s.position.set(e[0], e[1], e[2]); s.scale.setScalar(e[3]); model.add(s); return s; });
  const blink = new THREE.Sprite(spriteMats.blink); blink.position.set(c.radius * 0.5, c.radius * 0.35 + 2.5, 0); model.add(blink);
  const shield = new THREE.Mesh(g.sph, shieldMat(team));
  shield.scale.set(c.radius * 1.45, c.radius * 0.7, c.radius * 1.15); shield.visible = false; group.add(shield);
  const ring = new THREE.Mesh(g.selRing, mats.ring[team]); ring.scale.setScalar(c.radius * 1.5); ring.position.y = -1; ring.visible = false; group.add(ring);
  return { group, model, eng: geo.eng, hard: geo.hard, sprites, blink, shield, ring, arcs: null };
}

/** Range + weapon arc wedges for the primary selected ship (built lazily, child of ship group). */
export function buildArcs(c, mats) {
  const g = new THREE.Group(), seen = new Set();
  for (const w of c.weapons) {
    if (w.type === 'pd' || w.type === 'flak') continue;
    const key = w.type + w.dir.toFixed(2) + w.range; if (seen.has(key)) continue; seen.add(key);
    const pts = [];
    if (w.arc < Math.PI) pts.push(new THREE.Vector3(Math.cos(w.dir - w.arc) * c.radius, 0, Math.sin(w.dir - w.arc) * c.radius));
    for (let i = 0; i <= 32; i++) { const a = w.dir - w.arc + (2 * w.arc * i) / 32; pts.push(new THREE.Vector3(Math.cos(a) * w.range, 0, Math.sin(a) * w.range)); }
    if (w.arc < Math.PI) pts.push(new THREE.Vector3(Math.cos(w.dir + w.arc) * c.radius, 0, Math.sin(w.dir + w.arc) * c.radius));
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: mats.line[w.type], transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false })));
  }
  g.position.y = -0.5;
  return g;
}

export const turretGeometry = () => kit().turret;

export function disposeShips() {
  for (const v of cache.values()) { v.body.dispose(); v.glow.dispose(); }
  cache.clear();
  if (G) { Object.values(G).forEach(x => x.dispose()); G = null; }
}
