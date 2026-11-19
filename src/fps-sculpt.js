// Sculpted organic meshes for the Vharek bodies: signed-distance fields (smooth unions of ellipsoids / tapered capsules, smooth subtractions) polygonised
// ONCE per body shape with naive surface nets, smooth normals from the field gradient, cavity AO baked into vertex colour. No randomness: co-op joiners get identical meshes.
//   sculpt(prims, box, h) -> {pos, nor, ao, idx}  (pure, unit-tested)      toGeo(s, base, rough) -> non-indexed BufferGeometry with the merge() attributes
//   alienParts(k, lod) -> {torso, foreL, foreR, handL, handR, head, thigh, shin}: raw geometry per body part in the same spaces fps-models.js uses
// Prims: E(centre, radii, blend, dir?) ellipsoid (dir = its local -Z axis), C(a, b, ra, rb, blend) tapered capsule; sub(p) turns one into a subtraction.
import * as THREE from 'three';

const basis = (d, roll = 0) => { const z = new THREE.Vector3(...d).normalize(), x0 = new THREE.Vector3().crossVectors(Math.abs(z.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z).normalize(), y0 = new THREE.Vector3().crossVectors(z, x0), c = Math.cos(roll), s = Math.sin(roll), x = x0.clone().multiplyScalar(c).addScaledVector(y0, s), y = y0.clone().multiplyScalar(c).addScaledVector(x0, -s); return [x, y, z].map(v => [v.x, v.y, v.z]); };
export const E = (c, r, k = .02, dir = null, roll = 0) => { const m = Math.max(...r); return { t: 0, c, r, k, ax: dir && basis(dir, roll), lo: c.map(v => v - m), hi: c.map(v => v + m) }; };
export const C = (a, b, ra, rb = ra, k = .02) => { const m = Math.max(ra, rb); return { t: 1, a, b, ra, rb, k, lo: [0, 1, 2].map(i => Math.min(a[i], b[i]) - m), hi: [0, 1, 2].map(i => Math.max(a[i], b[i]) + m) }; };
export const sub = p => (p.s = 1, p);

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function dist(P, x, y, z) {
  if (P.t === 1) { const a = P.a, b = P.b, ax = a[0], ay = a[1], az = a[2], bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, px = x - ax, py = y - ay, pz = z - az, t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))), qx = px - bx * t, qy = py - by * t, qz = pz - bz * t; return Math.sqrt(qx * qx + qy * qy + qz * qz) - (P.ra + (P.rb - P.ra) * t); }
  let px = x - P.c[0], py = y - P.c[1], pz = z - P.c[2]; const r = P.r, rx = r[0], ry = r[1], rz = r[2];
  if (P.ax) { const A = P.ax, u = A[0], v = A[1], w = A[2], a = px, b = py, c = pz; px = a * u[0] + b * u[1] + c * u[2]; py = a * v[0] + b * v[1] + c * v[2]; pz = a * w[0] + b * w[1] + c * w[2]; }
  const qx = px / rx, qy = py / ry, qz = pz / rz, k0 = Math.sqrt(qx * qx + qy * qy + qz * qz), wx = qx / rx, wy = qy / ry, wz = qz / rz, k1 = Math.sqrt(wx * wx + wy * wy + wz * wz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
function field(list, x, y, z) { let d = 1e9; for (const P of list) { const v = dist(P, x, y, z); d = P.s ? -smin(-d, v, P.k) : smin(d, v, P.k); } return d; }

// naive surface nets over box [x0,y0,z0,x1,y1,z1] at cell size h. Blocks far from the surface are skipped (the field is ~1-Lipschitz).
export function sculpt(prims, box, h) {
  const [x0, y0, z0] = box, nx = Math.ceil((box[3] - x0) / h) + 2, ny = Math.ceil((box[4] - y0) / h) + 2, nz = Math.ceil((box[5] - z0) / h) + 2, g = new Float32Array(nx * ny * nz), B = 4, R = h * B * .87, M = R + .13;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const cx = x0 + (bi + B / 2) * h, cy = y0 + (bj + B / 2) * h, cz = z0 + (bk + B / 2) * h, L = prims.filter(P => cx > P.lo[0] - M && cx < P.hi[0] + M && cy > P.lo[1] - M && cy < P.hi[1] + M && cz > P.lo[2] - M && cz < P.hi[2] + M && dist(P, cx, cy, cz) < R * 1.15 + P.k + .01);
    const dc = L.length ? field(L, cx, cy, cz) : 1, far = L.length === 0 || Math.abs(dc) > R * 1.15 + .004;
    for (let k = bk; k < Math.min(nz, bk + B); k++) for (let j = bj; j < Math.min(ny, bj + B); j++) for (let i = bi; i < Math.min(nx, bi + B); i++) g[i + nx * (j + ny * k)] = far ? (dc < 0 ? -1 : 1) : field(L, x0 + i * h, y0 + j * h, z0 + k * h);
  }
  const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), pos = [], CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], cs = new Float32Array(8);
  const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0; for (let c = 0; c < 8; c++) { cs[c] = g[(i + CO[c][0]) + nx * ((j + CO[c][1]) + ny * (k + CO[c][2]))]; if (cs[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of ED) if ((cs[a] < 0) !== (cs[b] < 0)) { const t = cs[a] / (cs[a] - cs[b]); sx += CO[a][0] + (CO[b][0] - CO[a][0]) * t; sy += CO[a][1] + (CO[b][1] - CO[a][1]) * t; sz += CO[a][2] + (CO[b][2] - CO[a][2]) * t; n++; }
    vid[cid(i, j, k)] = pos.length / 3; pos.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
  }
  const idx = [], at = (i, j, k) => g[i + nx * (j + ny * k)];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s0 = at(i, j, k) < 0;
    if (s0 !== (at(i + 1, j, k) < 0)) quad(vid[cid(i, j - 1, k - 1)], vid[cid(i, j, k - 1)], vid[cid(i, j, k)], vid[cid(i, j - 1, k)], s0);
    if (s0 !== (at(i, j + 1, k) < 0)) quad(vid[cid(i - 1, j, k - 1)], vid[cid(i - 1, j, k)], vid[cid(i, j, k)], vid[cid(i, j, k - 1)], s0);
    if (s0 !== (at(i, j, k + 1) < 0)) quad(vid[cid(i - 1, j - 1, k)], vid[cid(i, j - 1, k)], vid[cid(i, j, k)], vid[cid(i - 1, j, k)], s0);
  }
  // project onto the true surface (one Newton step), gradient normals, cavity AO (field a little way off the surface along the normal)
  const nor = new Float32Array(pos.length), ao = new Float32Array(pos.length / 3), e = h * .5, F = (x, y, z) => field(prims, x, y, z);
  for (let v = 0; v < pos.length / 3; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], d = F(x, y, z), gx = F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1;
    gx /= l; gy /= l; gz /= l; x -= gx * d * .9; y -= gy * d * .9; z -= gz * d * .9; pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    nor[v * 3] = gx; nor[v * 3 + 1] = gy; nor[v * 3 + 2] = gz; ao[v] = Math.min(1, Math.max(0, F(x + gx * .035, y + gy * .035, z + gz * .035) / .035));
  }
  return { pos, nor, ao, idx };
}

// non-indexed geometry with the attributes merge() writes; colour = base shaded by the cavity AO and a slightly darker back
function toGeo(s, base, rough = .5, metal = 0, shade = null) {
  const n = s.idx.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), pbr = new Float32Array(n * 2), c = new THREE.Color(base);
  for (let i = 0; i < n; i++) { const v = s.idx[i]; for (let a = 0; a < 3; a++) { pos[i * 3 + a] = s.pos[v * 3 + a]; nor[i * 3 + a] = s.nor[v * 3 + a]; }
    const o = shade ? shade(s.pos[v * 3], s.pos[v * 3 + 1], s.pos[v * 3 + 2], s.nor[v * 3 + 2]) : 1, f = (.5 + .5 * s.ao[v]) * o; col[i * 3] = c.r * f; col[i * 3 + 1] = c.g * f; col[i * 3 + 2] = c.b * f; pbr[i * 2] = rough; pbr[i * 2 + 1] = metal; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 2)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
// concatenate non-indexed geometries that carry the same attributes (merge() output + toGeo() output)
export function cat(list) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'pbr', 'uv']) { const sz = list[0].attributes[name].itemSize, n = list.reduce((a, g) => a + g.attributes[name].count, 0), arr = new Float32Array(n * sz); let o = 0; for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, sz)); }
  return out;
}

// ---------------------------------------------------------------- Vharek anatomy (spaces and landmarks as in the old primitive build in fps-models.js)
const gx = .13, ARM = k => { const sx = .27 * k; return [{ S: [sx, .56, 0], E: [sx, .33, -.06], W: [gx + .02, .3, -.33] }, { S: [-sx, .56, 0], E: [-sx + .02, .34, -.2], W: [gx - .03, .3, -.7] }]; };
const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sub3 = (a, b) => a.map((v, i) => v - b[i]), add3 = (a, b) => a.map((v, i) => v + b[i]), mul3 = (a, s) => a.map(v => v * s), norm3 = a => mul3(a, 1 / (Math.hypot(...a) || 1)), cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function torsoPrims(k) {
  const sx = .27 * k, P = [
    C([0, .18, 0], [0, .34, 0], .118 * k, .14 * k, .05), E([0, .43, 0], [.225 * k, .2, .165], .04), E([0, .52, 0], [.235 * k, .13, .16], .04),
    ...[1, -1].flatMap(x => [E([x * .1 * k, .5, -.1], [.1 * k, .07, .07], .03), E([x * .17 * k, .36, .1], [.065 * k, .15, .07], .03), E([x * .1 * k, .52, .12], [.09 * k, .08, .05], .03),
      C([0, .68, .04], [x * sx * .95, .6, .02], .05, .065, .04), C([x * .03, .64, -.08], [x * sx * .9, .6, -.04], .02, .02, .025),
      C([x * .03, .55, .155], [x * .15 * k, .5, .135], .018, .016, .02), ...[.22, .27, .32].map(y => E([x * .04 * k, y, -.115], [.042, .022, .035], .012)),
      E([x * sx, .555, 0], [.085, .09, .08], .04)]),
    C([0, .6, .03], [0, .74, -.03], .065, .052, .03), C([0, .62, .168], [0, .12, .152], .021, .021, .03), sub(E([0, .27, -.13], [.012, .1, .03], .01))];
  // upper arms: deltoid, biceps / triceps, elbow knob
  for (const { S, E: El } of ARM(k)) { const m = lerp3(S, El, .5); P.push(C(S, El, .064, .05, .05), E(add3(m, [0, 0, -.03]), [.047, .075, .048], .04), E(add3(m, [0, .01, .035]), [.045, .07, .04], .04), E(El, [.053, .056, .052], .03)); }
  return P;
}
// forearm + hand in one field (finer grid): flexor mass, tendons, wrist, knuckles, curled fingers and a thumb around the grip
function armPrims(a) {
  const { E: El, W } = a, d = norm3(sub3(W, El)), side = norm3(cross3(d, [0, 1, 0])), up = cross3(side, d), at = (p, ...o) => o.reduce((q, [v, s]) => add3(q, mul3(v, s)), p);
  const P = [C(at(El, [d, -.04]), at(W, [d, .02]), .056, .034, .045), E(at(El, [d, .06], [up, .006]), [.062, .056, .09], .04, d), E(at(lerp3(El, W, .45), [up, .028]), [.02, .016, .1], .02, d), C(at(W, [d, -.02]), at(W, [d, .045]), .033, .03, .02)];
  for (const s of [-1, 0, 1]) P.push(C(at(lerp3(El, W, .22), [up, .04], [side, s * .016]), at(W, [up, .02], [side, s * .014]), .006, .005, .02));
  const pc = at(W, [d, .055]); P.push(E(pc, [.034, .02, .042], .02, d));
  for (let i = 0; i < 4; i++) { const o = (i - 1.5) * .0185, b = at(pc, [d, .035], [side, o]), p1 = at(b, [d, .034], [up, -.012]), p2 = at(p1, [d, .008], [up, -.034]), p3 = at(p2, [d, -.016], [up, -.024]);
    P.push(E(at(b, [up, .012]), [.0105, .01, .012], .01), C(b, p1, .0112, .0102, .012), C(p1, p2, .0102, .0094, .012), C(p2, p3, .0094, .0078, .01)); }
  const t0 = at(pc, [side, -.026], [up, .008], [d, -.02]), t1 = at(t0, [d, .035], [up, .028], [side, -.004]), t2 = at(t1, [d, .026], [up, .004]); P.push(C(t0, t1, .0135, .0115, .015), C(t1, t2, .0115, .0095, .012));
  return P;
}
function headPrims(a) { // a: {helm}: helmet kinds get a bare skull (the helmet is armour geometry) - others a swept crest and frills
  const P = [
    E([0, .14, .05], [.082, .095, .17], .05), E([0, .125, .165 - (a.helm ? .03 : 0)], [.062, .066, a.helm ? .07 : .095], .04), E([0, .088, -.075], [.042, .056, .068], .04), E([0, .04, -.075], [.033, .038, .062], .03), E([0, .105, -.12], [.013, .04, .03], .02),
    ...[1, -1].flatMap(x => [C([x * .012, .168, -.082], [x * .078, .158, -.04], .022, .018, .02), E([x * .052, .158, -.098], [.042, .017, .034], .014), C([x * .038, .1, -.08], [x * .076, .106, -.02], .016, .02, .03), E([x * .072, .14, .0], [.026, .046, .08], .03),
      C([x * .068, .07, .0], [x * .048, -.03, -.095], .016, .009, .02), C([x * .035, .04, -.04], [x * .028, -.01, -.1], .012, .009, .02), C([x * .03, -.065, .02], [x * .018, -.01, -.03], .013, .016, .02),
      C([x * .024, .066, -.133], [x * .05, .03, -.122], .006, .004, .01), C([x * .074, .098, -.065], [x * .078, .064, -.025], .006, .005, .01), C([x * .045, .17, -.07], [x * .056, .166, .02], .008, .007, .01),
      sub(E([x * .052, .128, -.108], [.034, .02, .03], .012, [0, 0, -1], x * .4)), sub(C([x * .011, .084, -.146], [x * .013, .066, -.139], .0055, .004, .008))]),
    C([0, -.07, .035], [0, .075, .0], .062, .05, .04), E([0, -.012, -.09], [.033, .026, .038], .03), sub(C([-.044, .042, -.12], [.044, .042, -.12], .006, .006, .01))];
  if (!a.helm) P.push(C([0, .2, -.07], [0, .242, .12], .015, .012, .02), C([0, .242, .12], [0, .21, .27], .012, .005, .02), ...[1, -1].map(x => C([x * .058, .175, .03], [x * .1, .2, .22], .012, .005, .015)));
  return P;
}
function legPrims(k) {
  const thigh = [C([0, -.03, .07], [0, -.4, 0], .11 * k, .068 * k, .06), E([0, -.19, -.01], [.092 * k, .17, .062], .05), E([0, -.07, .095], [.1 * k, .1, .085], .05), E([0, -.12, 0], [.105 * k, .14, .09], .05), E([0, -.43, -.005], [.058, .06, .058], .03), E([0, -.43, -.055], [.034, .04, .03], .01)];
  const shin = [C([0, -.02, .02], [0, -.2, .1], .076 * k, .05, .05), E([0, -.1, .07], [.068 * k, .1, .072], .05), C([0, -.2, .1], [0, -.36, .1], .042, .034, .03), C([0, -.36, .1], [0, -.47, -.04], .04, .04, .03), C([0, -.46, .0], [0, -.5, .08], .02, .01, .02),
    C([0, -.47, -.04], [0, -.485, -.17], .036, .026, .03), ...[-1, 0, 1].map(i => C([i * .036, -.486, -.17], [i * .042, -.492, -.235], .015, .011, .012))];
  return { thigh, shin };
}

// ---------------------------------------------------------------- Vharek armour and clothing: SOLID SDF plates hugging the body (the flat cut faces sit inside the flesh, so no inner surface is paid for),
// smooth-subtracted clips give bevelled edges, folds are overlapping capsules. Baked per (scale, lod) like the flesh; fps-models.js tints each group per kind.
// Spaces: upper (chest, belt, cloth), thigh/shin (leg pivots), head. A plate is an ellipsoid; `cut(...)` removes what lies on the wrong side of a plane-ish ellipsoid.
const cutZ = (z, k = .012) => sub(E([0, 0, z + .6], [1, 1.2, .6], k)), cutY = (y, top, k = .02) => sub(E([0, top ? y + .6 : y - .6, 0], [1, .6, 1], k)); // cutZ(z) removes z > z (keeps the front, -Z); cutY(y, true) removes everything above y, cutY(y, false) everything below
function armorGroups(k, helm) {
  const X = [1, -1], mir = f => X.flatMap(f);
  return {
    chest: [E([0, .46, -.03], [.262 * k, .225, .2], .025), cutZ(0), cutY(.575, true), cutY(.33, false), sub(E([0, .585, -.2], [.06, .08, .1], .02)), sub(E([0, .418, -.1], [.4, .017, .4], .006)),
      C([0, .568, -.224], [0, .335, -.205], .02, .016, .02), C([-.2 * k, .5, -.12], [0, .512, -.224], .013, .013, .01), C([0, .512, -.224], [.2 * k, .5, -.12], .013, .013, .01)],
    lames: [...[0, 1, 2].map(i => E([0, .295 - i * .062, -.012], [(.168 - i * .014) * k, .056, .155 - i * .006], .004)), cutZ(.0)],
    tass: [...mir(x => [E([x * .24 * k, -.05, -.03], [.028, .15, .1], .01), E([x * .05 * k, -.05, -.168], [.044 * k, .11, .028], .01)]), E([0, -.06, .158], [.095 * k, .13, .028], .012)],
    cloth: [E([0, .035, .005], [.18 * k, .115, .15], .04), ...[-2, -1, 0, 1, 2].flatMap(i => { const a = Math.abs(i), w = .052 * k; return [E([i * w * .9, -.07 - a * .012, -.168 - a * .004], [w * .62, .15 - a * .02 + (i & 1) * .03, .022], .02), E([i * w, -.1 - a * .015 + (i & 1) * .02, .205 + Math.sin(i * 1.9) * .006], [w * .62, .17 - a * .018 - (i & 1) * .03, .024], .02)]; })],
    strap: [C([-.2 * k, .575, -.115], [-.12 * k, .52, -.215], .017, .017, .01), C([-.12 * k, .52, -.215], [0, .45, -.242], .017, .017, .01), C([0, .45, -.242], [.12 * k, .39, -.222], .017, .017, .01), C([.12 * k, .39, -.222], [.2 * k, .33, -.16], .017, .017, .01)],
    back: [E([0, .46, .035], [.25 * k, .215, .19], .025), sub(E([0, 0, -.6], [1, 1.2, .6], .012)), cutY(.575, true), cutY(.33, false), C([0, .57, .226], [0, .34, .226], .02, .018, .02)],
    cuisse: [E([0, -.19, -.03], [.108 * k, .17, .075], .015), E([0, -.435, -.065], [.078 * k, .06, .05], .015), cutZ(.0, .01)],
    greave: [C([0, -.03, .015], [0, -.2, .095], .1 * k, .068, .02), C([0, -.2, .095], [0, -.37, .095], .068, .056, .02), C([0, -.37, .095], [0, -.46, -.035], .056, .05, .02),
      sub(C([0, -.03, .015 + .14], [0, -.2, .095 + .14], .14, .14, .02)), sub(C([0, -.2, .095 + .14], [0, -.37, .095 + .14], .14, .14, .02)), sub(C([0, -.37, .095 + .14], [0, -.46, -.035 + .14], .14, .14, .02)),
      C([0, -.035, -.087], [0, -.2, .03], .016, .014, .02), C([0, -.2, .03], [0, -.37, .04], .012, .01, .02), C([0, -.37, .04], [0, -.455, -.075], .01, .01, .02), E([0, -.012, -.05], [.07 * k, .06, .06], .015)],
    helm: helm ? [E([0, .152, .06], [.099, .108, .186], .02), cutY(.1, false), sub(E([0, .172 - .4, -.2], [.5, .4, .2], .015)), C([-.07, .176, -.115], [.07, .176, -.115], .013, .013, .01)] : null,
  };
}
const solidBox = P => { const S = P.filter(p => !p.s); return [0, 1, 2].map(i => Math.min(...S.map(p => p.lo[i])) - .02).concat([0, 1, 2].map(i => Math.max(...S.map(p => p.hi[i])) + .02)); };
// -> {chest, lames, tass, cloth, strap, cuisse, greave, helm?}: white geometry (metal .5 plates / rough .95 cloth), tinted per kind by the caller
function armorParts(k, lod, helm) {
  const f = lod ? 2.6 : 1, G = armorGroups(k, helm), hh = { chest: .026, lames: .026, tass: .026, cloth: .034, back: .028, strap: .018, cuisse: .026, greave: .022, helm: .017 }, out = {};
  for (const n in G) { if (!G[n] || (lod && n === 'strap')) continue; out[n] = toGeo(sculpt(G[n], solidBox(G[n]), hh[n] * f), 0xffffff, n === 'cloth' || n === 'strap' ? .95 : .55, n === 'cloth' || n === 'strap' ? 0 : .35, null); } /* plates .35 metal: at .55 they went near-black in dim rooms */
  return out;
}

// bake all parts for body scale k. lod 0 = near (cell sizes below), 1 = about 1/4 of the triangles
function alienParts(k, lod, skin, opts = {}) {
  const f = lod ? 2.6 : 1, back = (x, y, z, nz) => 1 - .14 * Math.max(0, Math.min(1, nz)), Sk = skin, out = {};
  const T = (prims, box, h, sh) => toGeo(sculpt(prims, box, h * f), Sk, .5, 0, sh), arms = ARM(k);
  out.torso = T(torsoPrims(k), [-.44 * k, -.0, -.0 - .28, .44 * k, .8, .3], .032, back);
  out.arms = arms.map(a => { const p = armPrims(a), lo = [0, 1, 2].map(i => Math.min(...p.map(q => q.lo[i])) - .01), hi = [0, 1, 2].map(i => Math.max(...p.map(q => q.hi[i])) + .01); return T(p, [...lo, ...hi], .016, back); });
  out.head = T(headPrims(opts), [-.14, -.1, -.2, .14, .3, .3], .013, back); out.headH = T(headPrims({ helm: 1 }), [-.14, -.1, -.2, .14, .3, .3], .013, back); out.arm = armorParts(k, lod, true); /* armour/cloth groups; helm only used by helmeted kinds */
  const lg = legPrims(k); out.thigh = T(lg.thigh, [-.2 * k, -.52, -.14, .2 * k, .04, .22], .03, back); out.shin = T(lg.shin, [-.16 * k, -.54, -.28, .16 * k, .04, .2], .019, back);
  return out;
}

export const bakeLog = [], baked = {};
// one bake per (body scale, lod), white; kinds tint a copy. Shapes shared by every actor of every kind with that scale.
export function bakeAlien(k, lod) { const key = k + ':' + lod; if (!baked[key]) { const t = performance.now(), o = alienParts(k, lod, 0xffffff); let tris = 0; for (const g of [o.torso, ...o.arms, o.head, o.thigh, o.shin]) tris += g.attributes.position.count / 3; let at = 0; for (const n in o.arm) at += o.arm[n].attributes.position.count / 3; bakeLog.push({ k, lod, ms: Math.round(performance.now() - t), tris, armour: at }); console.log('[fps] sculpt bake', JSON.stringify(bakeLog[bakeLog.length - 1])); baked[key] = o; } return baked[key]; }
export function tint(g, hex) { const c = new THREE.Color(hex), col = g.attributes.color.array.slice(); for (let i = 0; i < col.length; i += 3) { col[i] *= c.r; col[i + 1] *= c.g; col[i + 2] *= c.b; } const o = g.clone(); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); return o; }
