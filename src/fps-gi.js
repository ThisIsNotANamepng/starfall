// Baked indirect light for the FPS levels (MEDIUM/HIGH). The level is a 2D tile grid, so the "light probes" are one RGB value per open cell at two
// heights (floor level, ceiling level), baked once at level build:
//   direct  = ceiling fixtures + windows (inverse-square-ish falloff, soft tile-DDA visibility through walls/doors) + outdoor cells (sky colour)
//   bounce  = 3 diffusion passes through open neighbours, tinted by the theme's wall/floor albedo (corners and closed rooms stay dark, openings spill light)
// The result is normalised to the same average as the old flat per-cell fill (th.amb + th.light * lamp proximity), so a theme keeps its exposure and gains contrast.
// It is uploaded as a half-float DataTexture (W x 2H) and read per fragment by world materials (replacing the per-instance cell colour, which is then flat 1)
// and by actors/pickups/props through ONE shared onBeforeCompile patch (`patch(material, actor)`).
import * as THREE from 'three';
import { CELL, WALL_H, FLOOR, WALL, WINDOW, DOOR, LM, VOID } from './fps-levels.js';

const Y0 = .9, Y1 = 3; // sample heights of the two layers (m)
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// Pure bake (no GL): returns { W, H, g: [layer0, layer1] Float32 RGB per cell, ref, ms }. oldLc = the flat fill from buildWorld (target average).
export function bakeCells(L, th, oldLc) {
  const t0 = performance.now(), W = L.w, H = L.h, N = W * H, out = L.out;
  const cls = new Uint8Array(N); // 0 open, 1 solid for light, 2 door (half transparent)
  for (let i = 0; i < N; i++) { const t = L.t[i]; cls[i] = t === WALL || t === WINDOW || t === LM || t === VOID ? 1 : t === DOOR ? 2 : 0; }
  const recv = i => cls[i] !== 1;
  // visibility of cell b from cell a: three rays (centre, +-.3 cell sideways at the target) stepped every .35 cell; start/end cells are ignored
  const vis = (ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), n = Math.max(2, Math.ceil(len / .35)), nx = -dy / len, ny = dx / len; let tot = 0;
    for (let r = -1; r <= 1; r++) {
      const ex = bx + .5 + nx * .3 * r, ey = by + .5 + ny * .3 * r, sx = ax + .5, sy = ay + .5; let v = 1, last = -1;
      for (let s = 1; s < n && v > 0; s++) { const px = sx + (ex - sx) * s / n, py = sy + (ey - sy) * s / n, cx = Math.floor(px), cy = Math.floor(py);
        if (cx === ax && cy === ay || cx === bx && cy === by) continue; const ci = cx + cy * W; if (ci === last) continue; last = ci;
        const k = cx < 0 || cy < 0 || cx >= W || cy >= H ? 1 : cls[ci]; if (k === 1) v = 0; else if (k === 2) v *= .5; }
      tot += v;
    }
    return tot / 3;
  };
  const D = [new Float32Array(N * 3), new Float32Array(N * 3)], lamps = [];
  const tint = th.light, skyC = rgb(th.hemiSky ?? (th.sky ? 0xbfd4ff : 0x9fb4ff));
  for (const l of L.lights) if (!out[l.x + l.y * W]) lamps.push({ x: l.x, y: l.y, c: [tint[0] * .62, tint[1] * .62, tint[2] * .62], h: WALL_H - (th.fillDrop ?? .55), r0: 20, R: 9 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (L.t[x + y * W] === WINDOW) { const k = th.sky ? .5 : .1; lamps.push({ x, y, c: skyC.map(v => v * k), h: 2.2, r0: 14, R: 7 }); }
  for (const l of lamps) {
    const n0 = 1 + (l.h - Y0) ** 2 / l.r0, n1 = 1 + (l.h - Y1) ** 2 / l.r0;
    for (let j = -l.R; j <= l.R; j++) for (let i = -l.R; i <= l.R; i++) {
      const x = l.x + i, y = l.y + j; if (x < 0 || y < 0 || x >= W || y >= H) continue; const c = x + y * W; if (!recv(c) || out[c]) continue;
      const r2 = i * i + j * j; if (r2 > l.R * l.R) continue; const v = vis(l.x, l.y, x, y); if (v <= 0) continue;
      const win = (1 - r2 / (l.R * l.R)) ** 2 * v, m2 = r2 * CELL * CELL, f0 = win * n0 / (1 + (m2 + (l.h - Y0) ** 2) / l.r0), f1 = win * n1 / (1 + (m2 + (l.h - Y1) ** 2) / l.r0);
      for (let k = 0; k < 3; k++) { D[0][c * 3 + k] += l.c[k] * f0; D[1][c * 3 + k] += l.c[k] * f1; }
    }
  }
  const oc = th.outCol || [.95, .9, .85];
  for (let c = 0; c < N; c++) if (out[c] && recv(c)) for (let k = 0; k < 3; k++) D[0][c * 3 + k] = D[1][c * 3 + k] = oc[k];
  for (let a = 0; a < 2; a++) for (let c = 0; c < N * 3; c++) D[a][c] = 1.1 * (1 - Math.exp(-D[a][c] / 1.1)); // soft knee instead of the old hard cap
  // diffusion: each cell gathers its 8 neighbours (solid ones count as zero, so corners and closed rooms get darker), albedo = mean(wall, floor)
  const rho = rgb(th.wall).map((w, k) => (w + rgb(th.floor)[k]) * .5 * .85), NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, .7], [-1, 1, .7], [1, -1, .7], [-1, -1, .7]];
  const B = D.map(d => d.slice());
  for (let a = 0; a < 2; a++) for (let pass = 0; pass < 3; pass++) {
    const src = B[a].slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = x + y * W; if (!recv(c) || out[c]) continue; let acc0 = 0, acc1 = 0, acc2 = 0, den = 0;
      for (const [i, j, w] of NB) { den += w; const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const n = xx + yy * W; if (cls[n] === 1) continue; const wd = cls[n] === 2 ? w * .6 : w; acc0 += src[n * 3] * wd; acc1 += src[n * 3 + 1] * wd; acc2 += src[n * 3 + 2] * wd; }
      B[a][c * 3] = D[a][c * 3] + rho[0] * acc0 / den; B[a][c * 3 + 1] = D[a][c * 3 + 1] + rho[1] * acc1 / den; B[a][c * 3 + 2] = D[a][c * 3 + 2] + rho[2] * acc2 / den; }
  }
  // normalise to the old fill's average luminance over the same cells; a little white ambient (sky/space fill) keeps nothing pitch black
  const amb = th.amb * .55; let so = 0, sn = 0, cnt = 0; const lum = (a, c) => a[c * 3] * .3 + a[c * 3 + 1] * .59 + a[c * 3 + 2] * .11;
  for (let c = 0; c < N; c++) if (recv(c) && !out[c]) { so += lum(oldLc, c); sn += amb + lum(B[0], c); cnt++; }
  const sc = cnt ? so / sn : 1, g = [new Float32Array(N * 3), new Float32Array(N * 3)];
  for (let a = 0; a < 2; a++) for (let c = 0; c < N; c++) { if (!recv(c)) continue; for (let k = 0; k < 3; k++) g[a][c * 3 + k] = out[c] ? B[a][c * 3 + k] : (amb + B[a][c * 3 + k]) * sc * (a ? .9 : 1); }
  // solid cells (walls, landmarks, void) get the mean of their open neighbours so bilinear sampling next to them doesn't darken
  for (let a = 0; a < 2; a++) for (let pass = 0; pass < 2; pass++) { const f = g[a].slice(), has = new Uint8Array(N); for (let c = 0; c < N; c++) has[c] = recv(c) || (pass && f[c * 3] + f[c * 3 + 1] + f[c * 3 + 2] > 0) ? 1 : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = x + y * W; if (recv(c) || has[c]) continue; let r = 0, gg = 0, b = 0, n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const m = xx + yy * W; if (!has[m]) continue; r += g[a][m * 3]; gg += g[a][m * 3 + 1]; b += g[a][m * 3 + 2]; n++; }
      if (n) { f[c * 3] = r / n; f[c * 3 + 1] = gg / n; f[c * 3 + 2] = b / n; } }
    g[a] = f; }
  let rl = 0; cnt = 0; for (let c = 0; c < N; c++) if (recv(c)) { rl += lum(g[0], c); cnt++; }
  return { W, H, g, ref: cnt ? rl / cnt : 1, lamps: lamps.length, ms: performance.now() - t0 };
}

// GL side: texture + shared uniforms + the material patch
export function bakeGI(L, th, oldLc) {
  const r = bakeCells(L, th, oldLc), { W, H } = r, data = new Uint16Array(W * H * 2 * 4), toH = THREE.DataUtils.toHalfFloat;
  for (let a = 0; a < 2; a++) for (let c = 0; c < W * H; c++) { const o = (c + a * W * H) * 4; data[o] = toH(r.g[a][c * 3]); data[o + 1] = toH(r.g[a][c * 3 + 1]); data[o + 2] = toH(r.g[a][c * 3 + 2]); data[o + 3] = toH(1); }
  const tex = new THREE.DataTexture(data, W, H * 2, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false; tex.needsUpdate = true;
  const uni = { tGi: { value: tex }, uGi: { value: new THREE.Vector4(1 / (W * CELL), 1 / (H * CELL), 1 / W, 1 / H) }, uGiRef: { value: r.ref } };
  const inject = (sh, actor) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'varying vec3 vGiP;varying vec3 vGiN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 gp=vec4(transformed,1.);vec3 gn=objectNormal;
      #ifdef USE_INSTANCING
      gp=instanceMatrix*gp;gn=mat3(instanceMatrix)*gn;
      #endif
      vGiP=(modelMatrix*gp).xyz;vGiN=mat3(modelMatrix)*gn; }`);
    sh.fragmentShader = `uniform sampler2D tGi;uniform vec4 uGi;uniform float uGiRef;varying vec3 vGiP;varying vec3 vGiN;
      vec3 giAt(vec3 p,vec3 n){vec2 uv=clamp((p.xz+n.xz*1.05)*uGi.xy,uGi.zw*.5,1.-uGi.zw*.5);float t=clamp((p.y-${Y0.toFixed(2)})/${(Y1 - Y0).toFixed(2)},0.,1.);
       return mix(texture2D(tGi,vec2(uv.x,uv.y*.5)).rgb,texture2D(tGi,vec2(uv.x,.5+uv.y*.5)).rgb,t);}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 giG=giAt(vGiP,normalize(vGiN));
      ${actor ? 'giG=clamp(giG/uGiRef,vec3(.35),vec3(1.35));' : ''}
      diffuseColor.rgb*=giG;`).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef RE_IndirectSpecular
      radiance*=mix(1.,clamp(dot(giG,vec3(.333))${actor ? '' : '/uGiRef'},.15,1.),.8);
      #endif`);
  };
  return {
    tex, uni, ms: r.ms, lamps: r.lamps, ref: r.ref, cells: r,
    // actor = true: dynamic object, G is taken relative to the level average (dim corner = dim, under a lamp = lit) instead of absolute
    patch(m, actor = false) {
      if (!m || m.userData.giPatched || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial) || m.transparent || m.isShaderMaterial) return m;
      m.userData.giPatched = 1; let user = m.onBeforeCompile; const key = () => 'gi' + (actor ? 'a' : 'w') + String(user);
      Object.defineProperty(m, 'onBeforeCompile', { configurable: true, get: () => (sh, rd) => { user.call(m, sh, rd); inject(sh, actor); }, set: fn => { user = fn; m.needsUpdate = true; } });
      m.customProgramCacheKey = key; m.needsUpdate = true; return m;
    },
    patchTree(o, actor = true) { o.traverse(c => { if (c.material) for (const m of [].concat(c.material)) this.patch(m, actor); }); return o; },
    dispose() { tex.dispose(); },
  };
}
