// First-person weapons: hard-surface geometry, a painted-wear material, gloved hands, reload/recoil rig.
// EXPORTS: makeViewmodels({ grenade(kind), live(obj, fn), now() }) -> { viewmodel(key), flashFrame(vm) }, makeVmRig() (spring pose, see bottom), VM_FAMILY.
// viewmodel(key) -> { group, flash, mz, glowMat, inner, swing(p), parts, mag, slide, lhand, rl, fam, ads:[y,z,dist]|null, eject:[x,y,z]|null,
//   reload(p 0..1), kick(), slideLock(bool) }. Gun space: origin at the pistol grip, barrel along -Z, +Y up, +X right; group scale .85.
// Material: one shared MeshStandardMaterial (gunMat). Per-vertex colour + rough/metal (merge()), `uv.x` = surface kind (0 plain, 1 stippled grip, 2 glove cloth,
//   3 sleeve cloth): triplanar painted grain / scratches / stipple, edge wear from fwidth(normal) (bare steel on worn edges), micro-bump from the same maps.
import * as THREE from 'three';
import { cv, B, RB, Cy, T, merge, pbrMat } from './fps-world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1), Z = Math.PI / 2;
// ---- materials ([colour, roughness, metalness, [surface kind, 0]]); UEN navy + gunmetal, gold only as small accents
const POLY = [0x24272d, .72, .04], NAVY = [0x243c68, .66, .08], CER = [0x3b4149, .5, .55], CER2 = [0x4b5159, .48, .55], STL = [0x8d9298, .36, 1], BLK = [0x0a0b0d, .6, .3],
  GLD = [0xb08e2e, .36, .9], RUB = [0x121315, .95, 0, [1, 0]], LENS = [0x0b141b, .05, .5], CER_W = [0xb9bfc4, .45, .25], COP = [0xa8683a, .34, .95],
  GLV = [0x17181c, .9, 0, [2, 0]], PAD = [0x1d3157, .55, .15], SLV = [0x14233f, .95, 0, [3, 0]], SLV2 = [0x0f1a30, .95, 0, [3, 0]], WEB = [0x2a2c30, .9, 0, [2, 0]],
  IRN = [0x4a3d37, .62, .8], RST = [0x68392d, .66, .7], RAG = [0x6b5a44, .95, 0, [2, 0]];
// ---- part builders -> [geo, matrix, colour, rough, metal, fixedUv]
const bx = (w, h, d, x, y, z, m, r = .004, rx = 0, ry = 0, rz = 0) => [RB(w, h, d, r, 2), T(x, y, z, rx, ry, rz), ...m];
const cz = (r1, r2, len, x, y, z, m, seg = 14) => [Cy(r1, r2, len, seg), T(x, y, z, Z), ...m]; // axis along Z (r1 at the rear, r2 at the front)
const cx = (r, len, x, y, z, m, seg = 10) => [Cy(r, r, len, seg), T(x, y, z, 0, 0, Z), ...m]; // axis along X
const cyy = (r1, r2, len, x, y, z, m, seg = 12) => [Cy(r1, r2, len, seg), T(x, y, z), ...m]; // axis along Y
const tube = (a, b, ra, rb, m, seg = 12) => { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
  return [Cy(rb, ra, l, seg), new THREE.Matrix4().compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE), ...m]; };
const cap = (a, b, r, m) => { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
  return [new THREE.CapsuleGeometry(r, Math.max(.001, l - r * 2), 3, 7), new THREE.Matrix4().compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE), ...m]; };
const chain = (pts, r, m) => pts.slice(1).map((p, i) => cap(pts[i], p, r, m));
const ribs = (x, y, z0, z1, n, w, h, d, m) => Array.from({ length: n }, (_, i) => bx(w, h, d, x, y, z0 + (z1 - z0) * (n === 1 ? .5 : i / (n - 1)), m, .0015));
const rail = (x, y, z0, z1, m = CER) => [bx(.024, .008, Math.abs(z1 - z0), x, y, (z0 + z1) / 2, m, .002), ...ribs(x, y + .006, Math.min(z0, z1) + .006, Math.max(z0, z1) - .006, Math.max(2, Math.round(Math.abs(z1 - z0) / .017)), .026, .006, .007, m)];
const scr = (x, y, z, ax = 'x') => ax === 'x' ? cx(.0045, .0035, x, y, z, STL, 6) : cyy(.0045, .0045, .0035, x, y, z, STL, 6);
const vents = (x, y, z0, n, dz, w, h, d = .004) => Array.from({ length: n }, (_, i) => bx(d, h, w, x, y, z0 - i * dz, BLK, .0012)); // slots on a side face (x = side plane)
const stencil = (x, y, z, w, d) => bx(.0014, w, d, x, y, z, GLD, .0006); // small gold unit mark on a side
// pistol grip + trigger group shared by most guns
const gripP = (z = .012, ang = -.3) => [bx(.036, .105, .052, 0, -.08, z, RUB, .012, ang), bx(.04, .02, .056, 0, -.133, z - .02 + ang * -.05 + .0, POLY, .006, ang)];
const trig = (z = -.05, y = -.028) => [bx(.012, .007, .075, 0, y - .014, z - .015, POLY, .003), bx(.012, .026, .008, 0, y - .002, z + .022, POLY, .003), bx(.006, .026, .009, 0, y + .002, z + .0, STL, .002, .25)];

// ---- hands and sleeves ----
// right hand holding a grip at (gx,gy,gz) leaning back by `ang`; fingers wrap the front of the grip, thumb along the left of the receiver
function rightHand(gx = 0, gy = -.075, gz = .012, o = {}) {
  const A = [], sh = y => (gy - y) * .3, r = o.r || .0098;
  A.push(bx(.052, .08, .06, gx + .027, gy + .004, gz + .03, GLV, .016, -.3), bx(.058, .026, .085, gx + .028, gy + .05, gz + .01, GLV, .01, -.1), bx(.052, .012, .05, gx + .028, gy + .066, gz + .002, PAD, .004, -.1)); // palm, back of hand, knuckle plate
  [-.048, -.03, -.012, .006].forEach((dy, i) => { const y = gy + dy, s = sh(y), f = i === 0; // index finger lies along the receiver; the rest wrap the front
    A.push(...(f ? chain([[gx + .033, y, gz + .03 + s], [gx + .037, y + .002, gz - .012 + s], [gx + .034, y + .004, gz - .05 + s]], r, GLV) : chain([[gx + .03, y, gz + .032 + s], [gx + .033, y, gz - .004 + s], [gx + .012, y, gz - .03 + s], [gx - .022, y, gz - .018 + s]], r, GLV))); });
  A.push(...chain([[gx + .01, gy + .042, gz + .032], [gx - .034, gy + .052, gz + .0], [gx - .038, gy + .055, gz - .045]], .0105, GLV)); // thumb
  // forearm + cuff + wrist device
  const w0 = [gx + .045, gy + .035, gz + .09], e = [gx + .17, gy - .17, gz + .63];
  A.push(tube(w0, e, .038, .06, SLV, 12), tube([w0[0] + .008, w0[1] - .008, w0[2] + .028], [w0[0] + .035, w0[1] - .04, w0[2] + .12], .042, .045, SLV2, 12), tube([w0[0] + .033, w0[1] - .037, w0[2] + .112], [w0[0] + .04, w0[1] - .048, w0[2] + .135], .047, .047, GLD, 12),
    bx(.06, .014, .055, w0[0] + .055, w0[1] + .038, w0[2] + .1, CER, .004, -.35, -.2, .12));
  return A;
}
// left hand cupping a handguard from below (palm centre at the origin), fingers up the far side, thumb along the near side; forearm runs back to the camera
function leftHand(o = {}) {
  const A = [], r = o.r || .0098;
  A.push(bx(.078, .03, .088, 0, 0, .012, GLV, .012), bx(.07, .03, .075, -.01, .02, .014, GLV, .01, 0, 0, .12), bx(.05, .01, .05, -.02, .036, .012, PAD, .004));
  [-.034, -.012, .01, .03].forEach((dz, i) => A.push(...chain([[.03, .004, dz], [.05, .014, dz], [.054, .042, dz], [.034, .062, dz - .004]], r - i * .0005, GLV)));
  A.push(...chain([[-.032, .01, -.03], [-.042, .03, -.054], [-.034, .054, -.07]], .0108, GLV));
  const w0 = [-.038, .0, .05], e = [-.37, -.25, .62];
  A.push(tube(w0, e, .039, .06, SLV, 12), tube([w0[0] - .005, w0[1] - .004, w0[2] + .02], [w0[0] - .035, w0[1] - .03, w0[2] + .1], .043, .046, SLV2, 12), tube([w0[0] - .033, w0[1] - .028, w0[2] + .094], [w0[0] - .042, w0[1] - .036, w0[2] + .118], .048, .048, GLD, 12));
  return A;
}

// ---- weapon specs. Each returns { body, mag?, slide?, g (glow parts, static), mg (glow parts inside the mag), x?, mz, lh, ads, eject, fam, rl }
// shared receiver of the assault-pattern guns (rifle, carbine, lmg, marksman): body from the stock to the handguard root
function recv(A, o = {}) {
  const L = o.len || .38, zc = -.14 - (L - .38) / 2;
  A.push(bx(.066, .052, L, 0, .036, zc, CER, .008), bx(.062, .056, L * .56, 0, -.012, zc + L * .22, o.low || POLY, .008), bx(.068, .004, L * .9, 0, .01, zc, BLK, .0012), // upper, lower, split line
    bx(.05, .06, .08, 0, -.042, -.145, o.low || POLY, .006), gripP(), trig(-.048), ...scr(.0335, .045, -.04), ...scr(.0335, .045, -.26), ...scr(.0335, .018, -.16),
    bx(.07, .02, .06, 0, .066, -.185, CER2, .004), bx(.026, .014, .04, .0, .074, -.028, CER2, .004), // dust cover hump, charging-handle base
    bx(.02, .012, .03, .0, .066, .005, STL, .003), bx(.003, .03, .04, .0334, .05, -.19, BLK, .001), bx(.0036, .016, .05, .0338, .042, -.15, BLK, .001), // charging handle, port recess, mag release
    bx(.018, .008, .026, -.0335, .026, -.05, CER2, .002), cx(.006, .014, -.0345, .02, -.03, STL, 8), // selector + lever
    stencil(-.0334, .045, -.2, .012, .03));
}
function stock(A, z0 = .04, drop = 0) {
  A.push(cz(.019, .019, .17, 0, .03, z0 + .085, CER, 10), bx(.05, .1, .16, 0, .012 - drop * .3, z0 + .16, POLY, .016), bx(.044, .02, .13, 0, .068 - drop * .3, z0 + .15, POLY, .006), bx(.058, .12, .02, 0, .006 - drop * .3, z0 + .252, RUB, .006),
    bx(.052, .012, .1, 0, -.045 - drop * .3, z0 + .15, CER, .003), ...scr(.0255, .02, z0 + .12), bx(.004, .02, .08, .0252, .01, z0 + .17, BLK, .001));
}
function handguard(A, z0, z1, o = {}) { // octagonal shroud with side vents, rails, optional gold stripe
  const l = z0 - z1, zc = (z0 + z1) / 2, m = o.m || NAVY;
  A.push(cz(.04, .04, l, 0, .03, zc, m, 8), cz(.043, .043, .03, 0, .03, z0 + .012, CER, 8), cz(.043, .043, .026, 0, .03, z1 - .008, CER, 8), ...vents(.0375, .032, z0 - .045, Math.max(3, l / .04 | 0), .033, .02, .014), ...vents(-.0375, .032, z0 - .045, Math.max(3, l / .04 | 0), .033, .02, .014),
    rail(0, .074, z0 + .02, z1 + .03), rail(0, -.012, z0 - .03, z1 + .03, CER), bx(.0014, .012, l * .7, .0402, .03, zc, GLD, .0006), ...scr(.0405, .02, z0 - .02), ...scr(.0405, .02, z1 + .02));
}
function muzzleDev(A, z, kind = 'brake') {
  if (kind === 'brake') A.push(cz(.02, .022, .075, 0, .03, z - .03, CER, 12), ...[0, 1, 2].map(i => cz(.0235, .0235, .008, 0, .03, z - .012 - i * .02, STL, 12)), bx(.044, .012, .03, 0, .03, z - .04, BLK, .002), cz(.014, .014, .006, 0, .03, z - .07, BLK, 10));
  else if (kind === 'sup') A.push(cz(.026, .026, .16, 0, .03, z - .08, CER, 14), ...[0, 1, 2, 3].map(i => cz(.0275, .0275, .01, 0, .03, z - .03 - i * .036, STL, 14)), cz(.017, .017, .005, 0, .03, z - .162, BLK, 10));
  else A.push(cz(.018, .02, .06, 0, .03, z - .03, CER, 12), cz(.025, .025, .012, 0, .03, z - .01, STL, 12), cz(.012, .012, .006, 0, .03, z - .062, BLK, 10));
}
function holo(A, G, z, y = .078, dot = 1) { // reflex/holo sight: base, hood, glass, emissive reticle
  A.push(bx(.05, .008, .09, 0, y + .004, z, CER, .003), bx(.006, .05, .06, .026, y + .033, z, CER, .003), bx(.006, .05, .06, -.026, y + .033, z, CER, .003), bx(.058, .012, .07, 0, y + .062, z - .005, CER, .004), bx(.058, .007, .01, 0, y + .008, z + .04, CER, .002), ...scr(.0295, y + .033, z + .02), bx(.012, .018, .02, 0, y + .0, z + .0, STL, .002));
  if (dot) G.push([new THREE.TorusGeometry(.0085, .0009, 4, 14), T(0, y + .035, z - .0285, 0, 0, 0), 0xffffff, .5, 0], [Sp(.0018), T(0, y + .035, z - .0285), 0xffffff, .5, 0]);
}
const Sp = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
function ironSights(A, rz, fz, y) { // rear peep + front post with ears
  A.push(bx(.034, .02, .012, 0, y - .01, rz, CER2, .002), bx(.01, .018, .012, .015, y + .004, rz, CER2, .002), bx(.01, .018, .012, -.015, y + .004, rz, CER2, .002), bx(.036, .007, .014, 0, y - .0, rz, CER2, .002),
    bx(.012, .024, .02, 0, y - .014, fz, CER2, .002), bx(.003, .03, .004, 0, y + .006, fz, STL, .001), bx(.022, .004, .02, 0, y + .022, fz, CER2, .002), bx(.003, .016, .004, .01, y + .016, fz, CER2, .001), bx(.003, .016, .004, -.01, y + .016, fz, CER2, .001));
}
// magazine factories: parts + glow parts, both in mag-space (centred at the well); `y0` = top of the mag
function powerMag(h = .17, w = .044, d = .062, z = -.145, curve = .1, glowCol = 1) {
  const P = [], Gl = [];
  P.push(bx(w, h, d, 0, -.04 - h / 2, z, POLY, .007, curve), bx(w + .004, .012, d + .006, 0, -.04 - h - .004, z - h * curve * .4, CER, .004, curve), bx(w + .002, .02, d + .003, 0, -.04 - .012, z, CER, .004), ...[0, 1, 2].map(i => bx(w + .0016, .004, d - .008, 0, -.05 - h * .22 - i * .02, z - h * curve * .1, BLK, .0015, curve)));
  Gl.push(bx(.0012, h * .2, .007, w / 2 + .0008, -.04 - h * .5, z - h * curve * .2, [0xffffff, .5, 0], .0006, curve), bx(.0012, h * .2, .007, -w / 2 - .0008, -.04 - h * .5, z - h * curve * .2, [0xffffff, .5, 0], .0006, curve));
  return { P, Gl };
}

// parts may be nested arrays (builders return lists): flatten to [geo, matrix, ...] entries and merge
const flat = a => a.flatMap(p => !p || !p.length ? [] : p[0] && p[0].isBufferGeometry ? [p.length < 6 ? [p[0], p[1] || null, p[2], p[3], p[4], [0, 0]] : p] : flat(p)), mg = a => merge(flat(a)); // uv.x = surface kind: plain parts must say 0
const SPEC = {};
SPEC.sidearm = () => { const A = [], S = [], M = [], MG = [], G = [];
  // slide (separate part), frame with dust cover rail, mag, sights; compact UEN pulse pistol
  S.push(bx(.034, .042, .185, 0, .06, -.095, CER, .006), bx(.037, .008, .17, 0, .082, -.095, CER2, .004), ...Array.from({ length: 6 }, (_, i) => bx(.0364, .03, .0034, 0, .062, .006 - i * .008, BLK, .0012)), ...Array.from({ length: 4 }, (_, i) => bx(.0364, .03, .0034, 0, .062, -.16 - i * .008, BLK, .0012)), bx(.003, .016, .05, .0176, .066, -.075, BLK, .001),
    bx(.008, .014, .012, 0, .088, -.003, CER2, .002), bx(.004, .02, .008, 0, .096, -.003, STL, .0015), bx(.006, .014, .01, 0, .094, -.17, CER2, .002), bx(.003, .01, .003, 0, .102, -.17, STL, .001), cz(.009, .009, .02, 0, .07, -.196, STL, 8), stencil(-.0176, .062, -.09, .01, .03));
  A.push(bx(.034, .035, .15, 0, .026, -.082, POLY, .008), bx(.026, .02, .09, 0, .03, -.15, POLY, .004), bx(.028, .008, .06, 0, .006, -.13, CER, .003), ...vents(.018, .028, -.1, 3, .018, .008, .005), bx(.034, .1, .05, 0, -.04, .024, RUB, .012, -.22), bx(.038, .014, .056, 0, -.092, .034, POLY, .006, -.22), ...trig(-.036, -.0), bx(.036, .03, .026, 0, .016, .006, POLY, .006), ...scr(.0175, .035, -.03), cz(.006, .006, .12, 0, .05, -.125, STL, 6),
    bx(.0036, .004, .006, .0, .0, -.04, CER2, .001));
  const m = powerMag(.1, .028, .042, .0, .0); M.push(...m.P.map(p => p), bx(.034, .008, .048, 0, -.158, 0, GLD, .003, 0));
  return { body: A, slide: S, mag: M.map(p => p), magSpace: [0, -.0, .0], mg: [], g: [bx(.0014, .026, .006, .0178, .028, -.036, [0xffffff, .5, 0], .0006)], mz: -.2, lh: [-.035, -.12, .03], ads: [.095, .003, .34], eject: [.02, .075, -.07], fam: 'pistol', rh: [0, -.04, .024],
    rl: { dir: [0, -1, 0], len: .12, away: [-.03, -.36, .12], n: 1, mid: [0, -.12, .02] }, fixMag: -.0 }; };
SPEC.rifle = () => { const A = [], S = [], G = [];
  recv(A); stock(A); handguard(A, -.28, -.6); muzzleDev(A, -.6 - .22 + .0, 'brake'); A.push(cz(.012, .012, .24, 0, .03, -.72, CER, 10), cz(.019, .019, .05, 0, .03, -.6, CER, 10));
  holo(A, G, -.1, .078); ironSights(A, .035, -.52, .088);
  A.push(cz(.016, .016, .24, 0, .066, -.35, STL, 8), bx(.03, .008, .03, 0, .09, -.52, CER, .002)); // gas tube above
  A.push(bx(.0014, .028, .006, .0338, .012, -.06, [0xffffff, .5, 0], .0006)); // status LED strip on the side... (glow below)
  const m = powerMag(.18, .046, .062, -.145, .12);
  return { body: A.slice(0, -1), mag: m.P, mg: m.Gl, g: [...G, A[A.length - 1], cz(.009, .009, .004, 0, .03, -.924, [0xffffff, .5, 0], 10)], mz: -.93, lh: [0, -.05, -.45], ads: [.121, -.1, .42], eject: [.03, .055, -.15], fam: 'rifle', rl: { dir: [0, -1, .15], len: .16, away: [-.06, -.4, .18], n: 1, mid: [0, -.15, -.1] } }; };
SPEC.carbine = () => { const A = [], G = [];
  recv(A, { len: .3 }); A.push(cz(.019, .019, .11, 0, .03, .1, CER, 10), bx(.05, .095, .13, 0, .015, .17, POLY, .016), bx(.058, .11, .02, 0, .01, .235, RUB, .006), bx(.044, .02, .1, 0, .066, .15, POLY, .006), ...scr(.0255, .02, .14));
  handguard(A, -.24, -.44, { m: POLY }); muzzleDev(A, -.44, 'sup'); A.push(cz(.011, .011, .06, 0, .03, -.44, CER, 8));
  holo(A, G, -.08, .076); A.push(bx(.014, .03, .02, 0, .15, -.1, CER2, .002));
  A.pop(); const m = powerMag(.16, .04, .056, -.12, .08);
  return { body: A, mag: m.P, mg: m.Gl, g: [...G, bx(.0014, .026, .006, .0338, .012, -.06, [0xffffff, .5, 0], .0006)], mz: -.74, lh: [0, -.05, -.34], ads: [.1135, -.08, .42], eject: [.03, .055, -.12], fam: 'rifle', rl: { dir: [0, -1, .1], len: .15, away: [-.05, -.38, .15], n: 1, mid: [0, -.14, -.08] } }; };
SPEC.lmg = () => { const A = [], G = [];
  recv(A, { len: .42 }); stock(A, .06); handguard(A, -.3, -.68, { m: CER }); A.push(cz(.012, .012, .3, 0, .03, -.82, CER, 10), cz(.03, .026, .09, 0, .03, -1.0, CER, 14), ...[0, 1, 2].map(i => cz(.033, .033, .008, 0, .03, -.96 - i * .02, STL, 14)), cz(.016, .016, .006, 0, .03, -1.05, BLK, 10),
    bx(.07, .03, .26, 0, .086, -.34, CER2, .006), rail(0, .102, -.2, -.5), ...ironSights(A, .0, 0, 0) || [], ...[1, -1].map(x => tube([x * .03, -.04, -.62], [x * .08, -.14, -.86], .006, .006, STL, 6)), bx(.024, .02, .03, 0, -.045, -.6, CER, .004)); // carry handle, bipod legs folded
  A.push(bx(.046, .006, .12, 0, .1, -.3, CER, .003), tube([.02, .105, -.2], [.02, .15, -.2], .007, .007, CER, 6), tube([-.02, .105, -.2], [-.02, .15, -.2], .007, .007, CER, 6), bx(.05, .012, .1, 0, .152, -.2, CER, .004), bx(.012, .012, .1, 0, .158, -.3, CER2, .004));
  // iron sights on the carry handle line: aperture rear, hooded post front
  A.push(bx(.034, .02, .012, 0, .112, -.06, CER2, .002), bx(.01, .018, .012, .015, .125, -.06, CER2, .002), bx(.01, .018, .012, -.015, .125, -.06, CER2, .002), bx(.003, .03, .004, 0, .12, -.7, STL, .001), bx(.012, .022, .02, 0, .104, -.7, CER2, .002));
  // belt drum (mag): cylinder with a feed tray, copper-toned belt visible
  const M = [cz(.1, .1, .15, 0, -.1, -.2, POLY, 20), cz(.105, .105, .018, 0, -.1, -.134, CER, 20), cz(.105, .105, .018, 0, -.1, -.266, CER, 20), ...Array.from({ length: 6 }, (_, i) => bx(.016, .012, .15, Math.cos(i * 1.05) * .102, -.1 + Math.sin(i * 1.05) * .102, -.2, BLK, .002, 0, 0, i * 1.05)), bx(.07, .05, .1, 0, -.045, -.2, CER, .006),
    ...Array.from({ length: 5 }, (_, i) => bx(.02, .018, .012, .0, -.01 + i * .0, -.15 - i * .01, GLD, .002))], MG = [cz(.09, .09, .004, 0, -.1, -.126, [0xffffff, .5, 0], 18)];
  return { body: A, mag: M, mg: MG, g: [...G, bx(.0014, .028, .006, .0338, .012, -.06, [0xffffff, .5, 0], .0006)], mz: -1.07, lh: [0, -.055, -.5], ads: [.127, -.06, .36], eject: [.03, .055, -.15], fam: 'lmg', rl: { dir: [0, -.5, -.15], len: .11, away: [-.07, -.4, .1], n: 1, mid: [0, -.12, -.1] } }; };
SPEC.marksman = () => { const A = [], G = [];
  recv(A, { len: .44 }); stock(A, .06, .01); A.push(bx(.046, .036, .17, 0, .068, .17, CER2, .01), bx(.048, .014, .12, 0, .088, .17, RUB, .004)); // cheek riser
  handguard(A, -.34, -.68, { m: CER }); A.push(cz(.016, .016, .46, 0, .03, -.9, CER, 12), ...Array.from({ length: 5 }, (_, i) => cz(.0235, .0235, .008, 0, .03, -.74 - i * .066, STL, 12)), cz(.03, .026, .12, 0, .03, -1.18, CER, 14), ...[0, 1, 2, 3].map(i => cz(.0325, .0325, .006, 0, .03, -1.14 - i * .02, STL, 14)), cz(.012, .012, .006, 0, .03, -1.245, BLK, 10),
    ...[1, -1].map(x => [cap([x * .035, -.015, -.62], [x * .08, -.09, -.8], .006, STL), cap([x * .08, -.09, -.8], [x * .09, -.1, -.95], .006, STL)]).flat());
  // scope: tube, bell, bell, turrets, mounts
  A.push(cz(.022, .022, .26, 0, .125, -.2, CER, 18), cz(.033, .026, .06, 0, .125, -.37, CER, 18), cz(.034, .034, .014, 0, .125, -.405, STL, 18), cz(.03, .022, .05, 0, .125, -.04, CER, 18), cz(.027, .027, .01, 0, .125, -.065, STL, 18), cyy(.01, .01, .02, 0, .155, -.2, STL, 10), cx(.01, .02, .03, .125, -.2, STL, 10), cx(.008, .016, -.026, .125, -.2, STL, 10),
    bx(.02, .04, .04, 0, .094, -.12, CER, .003), bx(.02, .04, .04, 0, .094, -.28, CER, .003), rail(0, .074, .02, -.34));
  A.push(cz(.0315, .0315, .003, 0, .125, -.4125, LENS, 18)); const m = powerMag(.14, .044, .06, -.19, .06);
  return { body: A, mag: m.P, mg: m.Gl, g: [bx(.0014, .028, .006, .0338, .012, -.08, [0xffffff, .5, 0], .0006)], mz: -1.27, lh: [0, -.05, -.55], ads: [.125, .0, .3], eject: [.03, .055, -.2], fam: 'rifle', heavy: 1, rl: { dir: [0, -1, .05], len: .15, away: [-.06, -.4, .18], n: 1, mid: [0, -.14, -.1] }, noAds: 1 }; };
SPEC.scatter = () => { const A = [], S = [], G = [];
  // pump shotgun: twin barrel-less tube mag + one barrel, pump forend (slide), stock, loading port; Breaker M3
  A.push(bx(.07, .08, .32, 0, .02, -.1, CER, .012), bx(.068, .018, .28, 0, .066, -.1, CER2, .004), bx(.03, .03, .1, .0, -.03, -.01, POLY, .006), ...gripP(.026), ...trig(-.03), bx(.054, .055, .04, 0, -.04, -.12, CER, .004),
    cz(.018, .018, .5, 0, .042, -.55, CER, 12), cz(.024, .024, .46, 0, -.006, -.54, CER, 12), cz(.027, .027, .02, 0, -.006, -.78, STL, 12), cz(.0145, .0145, .022, 0, .042, -.82, BLK, 10), cz(.023, .023, .02, 0, .042, -.806, STL, 12), bx(.03, .008, .46, 0, .062, -.54, CER2, .002), // rib
    bx(.01, .014, .012, 0, .074, -.8, STL, .002), bx(.004, .01, .004, 0, .084, -.8, GLD, .001), stock0(A), ...vents(.036, .03, -.05, 3, .02, .01, .004), ...Array.from({ length: 4 }, (_, i) => cz(.008, .008, .036, .042, .01 + (i % 2) * .0, -.04 - i * 0, RST, 8)).slice(0, 0));
  // side saddle of shells
  [0, 1, 2, 3].forEach(i => A.push(cx(.0095, .028, .0425, .0 + i * .016 - .006, -.05 - i * .0, POLY, 8), cx(.0098, .008, .0585, .0 + i * .016 - .006, -.05, GLD, 8)));
  S.push(cz(.032, .032, .2, 0, -.006, -.36, POLY, 14), ...Array.from({ length: 5 }, (_, i) => cz(.0335, .0335, .006, 0, -.006, -.28 - i * .03, BLK, 14)), bx(.03, .026, .1, 0, -.04, -.36, POLY, .006), bx(.01, .03, .14, .0, .0, -.2, CER, .003), cz(.034, .034, .008, 0, -.006, -.46, CER, 14), cz(.034, .034, .008, 0, -.006, -.26, CER, 14));
  return { body: A, slide: S, slideAxis: 'z', slideTravel: .09, mag: [cz(.0095, .0095, .07, 0, 0, 0, RST, 10), cz(.01, .01, .014, 0, 0, .029, GLD, 10), cz(.0098, .0098, .008, 0, 0, -.02, POLY, 10)], mg: [], g: [bx(.0014, .03, .006, .0356, .02, -.06, [0xffffff, .5, 0], .0006)], mz: -.84, lh: [0, -.06, -.36], ads: [.1, -.8, .55], eject: [.034, .04, -.12], fam: 'shotgun',
    rl: { dir: [0, .6, -1], len: .0, away: [-.04, -.3, -.1], n: 3, mid: [0, -.07, -.1], port: [0, -.04, -.12], shell: 1 }, adsIron: [.086, -.8] }; };
function stock0(A) { return [bx(.052, .098, .17, 0, .0, .2, POLY, .016), bx(.044, .024, .14, 0, .06, .18, POLY, .006), bx(.056, .108, .022, 0, -.004, .292, RUB, .006), cz(.02, .02, .14, 0, .026, .09, CER, 10), ...scr(.0265, .02, .15)]; }
SPEC.lance = () => { const A = [], G = [], X = [];
  // charged shard lance: long receiver, twin prism emitters with a lens stack, capacitor drum, side coolant canister (blue band)
  A.push(bx(.06, .09, .6, 0, .02, -.18, CER, .01), bx(.056, .018, .5, 0, .07, -.2, NAVY, .004), bx(.056, .06, .22, 0, -.025, .1, POLY, .01), ...gripP(.0), ...trig(-.05), bx(.052, .1, .26, 0, .008, .2, POLY, .016), bx(.058, .112, .024, 0, .0, .335, RUB, .006), bx(.046, .02, .14, 0, .066, .17, POLY, .006), stencil(-.0302, .03, -.2, .014, .04), ...scr(.0305, .03, -.02), ...scr(.0305, .03, -.42));
  A.push(...[1, -1].map(x => bx(.016, .06, .78, x * .034, .03, -.8, CER2, .004)), ...[0, 1, 2, 3, 4].map(i => [cz(.044, .044, .012, 0, .03, -.5 - i * .14, STL, 16), bx(.1, .008, .016, 0, .03, -.5 - i * .14, CER, .002)]).flat(), cz(.018, .018, .04, 0, .03, -1.2, BLK, 10));
  A.push(cz(.03, .03, .26, 0, .125, -.15, CER, 16), cz(.036, .036, .03, 0, .125, -.3, STL, 16), cz(.036, .036, .03, 0, .125, -.02, STL, 16), bx(.02, .026, .05, 0, .094, -.1, CER, .003), bx(.02, .026, .05, 0, .094, -.2, CER, .003),
    cz(.032, .032, .13, 0, -.05, -.34, CER, 14), cz(.0335, .0335, .03, 0, -.05, -.34, [0x2f6fa8, .4, .4], 14), bx(.036, .08, .05, 0, -.045, -.46, CER, .004), bx(.07, .014, .05, 0, .0, -.34, CER, .004));
  G.push(cz(.011, .011, .78, 0, .03, -.8, [0xffffff, .5, 0], 8), bx(.062, .012, .3, 0, .052, -.2, [0xffffff, .5, 0], .004).slice(0, 0));
  const m = { P: [bx(.04, .1, .09, 0, -.09, -.25, CER, .006), bx(.044, .012, .1, 0, -.145, -.25, STL, .003)], Gl: [bx(.0012, .07, .03, .0208, -.092, -.25, [0xffffff, .5, 0], .0006)] };
  return { body: A, mag: m.P, mg: m.Gl, g: G.filter(Boolean), mz: -1.22, lh: [0, -.045, -.5], ads: [.125, -.1, .3], eject: null, fam: 'energy', heavy: 1, rl: { dir: [0, -1, 0], len: .12, away: [-.07, -.4, .1], n: 1, mid: [0, -.12, -.1] }, noAds: 1 }; };
SPEC.launcher = () => { const A = [], G = [];
  // PL-6 plasma launcher: fat composite tube with flared muzzle and rear venturi, ring clamps, folding sight, offset foregrip, glowing coil section
  A.push(cz(.072, .072, .66, 0, .05, -.33, CER, 24), cz(.084, .084, .03, 0, .05, -.1, CER2, 24), cz(.084, .084, .03, 0, .05, -.5, CER2, 24), cz(.078, .09, .12, 0, .05, -.75, CER, 24), cz(.095, .095, .02, 0, .05, -.81, STL, 24), cz(.09, .075, .16, 0, .05, .06, CER, 24), cz(.075, .06, .04, 0, .05, .16, BLK, 20),
    bx(.07, .042, .24, 0, -.028, -.16, POLY, .01), ...gripP(.0), ...trig(-.05), bx(.04, .1, .045, 0, -.08, -.42, POLY, .01, .0), cz(.018, .018, .04, 0, -.14, -.42, RUB, 10), bx(.06, .06, .2, 0, .02, .1, POLY, .01),
    cz(.082, .082, .006, 0, .05, -.64, GLD, 24), bx(.03, .05, .1, 0, .125, -.22, CER, .004), bx(.024, .06, .02, 0, .165, -.18, CER2, .003), bx(.03, .01, .036, 0, .195, -.18, CER2, .003), bx(.004, .04, .004, 0, .17, -.5, STL, .001), bx(.012, .018, .03, 0, .14, -.5, CER2, .003), rail(0, .128, -.12, -.32),
    ...scr(.0, .095, -.23, 'y'), cz(.074, .074, .004, 0, .05, -.69, BLK, 24), stencil(-.0721, .05, -.4, .02, .1));
  A.push(...[1, -1].map(x => tube([x * .06, .105, -.3], [x * .06, .105, -.55], .007, .007, STL, 6)));
  G.push(...[0, 1, 2, 3].map(i => cz(.0735, .0735, .006, 0, .05, -.56 - i * .02, [0xffffff, .5, 0], 24)), cz(.07, .07, .003, 0, .05, -.884, [0xffffff, .5, 0], 22), bx(.0014, .028, .1, -.0725, .08, -.3, [0xffffff, .5, 0], .0006).slice(0, 0));
  const m = { P: [cz(.036, .036, .14, 0, .05, .0, POLY, 14), cz(.04, .04, .02, 0, .05, .06, CER, 14), cz(.01, .03, .05, 0, .05, -.09, CER, 14)], Gl: [cz(.038, .038, .006, 0, .05, .074, [0xffffff, .5, 0], 14)] };
  return { body: A, mag: m.P, mg: m.Gl, g: G, mz: -.88, lh: [0, -.1, -.42], ads: [.2, -.18, .4], eject: null, fam: 'launcher', heavy: 1, rl: { dir: [0, 0, 1], len: .22, away: [-.05, -.2, .5], n: 1, mid: [0, -.0, .3], rear: 1 }, adsIron: [.204, -.18] }; };
SPEC.coil = () => { const A = [], G = [], X = [];
  // KR-3 coil rifle: boxy accelerator body, twin rails with ring stack, side capacitor cylinders (pulsing), heat-sink fins
  A.push(bx(.088, .11, .4, 0, .01, -.1, CER, .012), bx(.098, .05, .24, 0, .076, -.12, NAVY, .006), bx(.06, .05, .22, 0, .01, .17, POLY, .012), ...gripP(.0), ...trig(-.05), bx(.07, .036, .26, 0, .098, .1, RUB, .008), bx(.062, .13, .02, 0, .01, .295, RUB, .006), bx(.05, .1, .2, 0, .01, .2, POLY, .014),
    ...[1, -1].map(x => bx(.022, .048, 1.0, x * .036, .05, -.8, CER2, .006)), ...Array.from({ length: 8 }, (_, i) => cz(.062, .062, .014, 0, .05, -.38 - i * .105, STL, 18)), ...Array.from({ length: 8 }, (_, i) => bx(.05, .026, .03, 0, -.02, -.38 - i * .105, CER, .004)),
    bx(.14, .018, .16, 0, .052, -.3, CER, .004), bx(.07, .12, .07, 0, .03, -1.33, CER, .008), bx(.062, .1, .08, 0, .0, -.46, CER2, .004), ...[1, -1].map(x => cx(.036, .26, x * .106, .035, -.14, CER, 14)), ...[1, -1].map(x => cx(.04, .02, x * .122, .035, -.27, STL, 14)),
    ...Array.from({ length: 6 }, (_, i) => bx(.1, .004, .05, 0, .108, -.04 - i * .03, CER2, .001)), rail(0, .104, .02, -.2), ...vents(.0445, .02, -.2, 4, .04, .02, .02), bx(.016, .03, .04, 0, .13, -.08, CER2, .003), cz(.02, .02, .04, 0, .13, -.14, [0x203240, .1, .6], 12));
  G.push(cz(.01, .01, .96, 0, .05, -.78, [0xffffff, .5, 0], 8), ...[0, 1, 2, 3].map(i => cz(.047, .047, .005, 0, .05, -.4 - i * .21, [0xffffff, .5, 0], 18)));
  X.push(...[1, -1].map(x => cx(.028, .22, x * .106, .035, -.14, [0xffffff, .5, 0], 14)), ...[1, -1].map(x => cx(.03, .008, x * .1245, .035, -.27, [0xffffff, .5, 0], 14)));
  const m = { P: [bx(.05, .1, .1, 0, -.085, -.3, POLY, .006), bx(.054, .012, .11, 0, -.14, -.3, STL, .003)], Gl: [bx(.0012, .07, .04, .0258, -.086, -.3, [0xffffff, .5, 0], .0006)] };
  return { body: A, mag: m.P, mg: m.Gl, g: G, x: X, mz: -1.43, lh: [0, -.055, -.66], ads: [.13, -.1, .3], eject: null, fam: 'energy', heavy: 1, rl: { dir: [0, -1, 0], len: .12, away: [-.07, -.4, .1], n: 1, mid: [0, -.12, -.1] }, noAds: 1 }; };
SPEC.arc = () => { const A = [], G = [], X = [];
  // AP-2 arc projector: ceramic-white shell, copper-wound drum, forked emitter prongs with a live arc between the tips
  const zz = []; { let p0 = [-.07, .03, -.88]; const N = 7; for (let i = 1; i <= N; i++) { const t = i / N, n = [-.07 + .14 * t, .03 + (i % 2 ? .028 : -.028) * (i < N), -.88 - (i % 2 ? .014 : -.014)]; zz.push(tube(p0, n, .005, .005, [0xffffff, .5, 0], 5)); p0 = n; } }
  A.push(bx(.108, .12, .36, 0, .02, -.17, CER_W, .03), bx(.1, .016, .3, 0, .088, -.17, CER, .004), ...gripP(.0), ...trig(-.05), bx(.07, .09, .14, 0, .01, .11, POLY, .014), bx(.06, .12, .022, 0, .004, .2, RUB, .006), cz(.075, .075, .22, 0, -.065, -.2, CER, 18), ...Array.from({ length: 6 }, (_, i) => cz(.081, .081, .012, 0, -.065, -.12 - i * .033, COP, 18)),
    ...[1, -1].map(x => tube([x * .05, .03, -.34], [x * .09, .03, -.8], .034, .018, CER_W, 14)), ...[1, -1].flatMap(x => [cz(.02, .026, .1, x * .085, .03, -.84, CER, 12), ...Array.from({ length: 3 }, (_, i) => tube([x * (.06 + i * .006), .03, -.5 - i * .08], [x * (.06 + i * .006), .03, -.5 - i * .08 - .014], .042 - i * .004, .042 - i * .004, COP, 14))]),
    cz(.05, .05, .22, 0, .13, -.2, CER, 14), cz(.056, .056, .02, 0, .13, -.31, STL, 14), bx(.03, .03, .1, 0, .09, -.2, CER, .004), bx(.03, .022, .26, 0, .09, -.55, CER, .003), ...scr(.0545, .06, -.1), stencil(-.0541, .03, -.2, .014, .04));
  holo(A, G, -.18, .178); // the capacitor drum tops out at y .18, so the eye rides above it on a reflex sight (reticle y .213)
  G.push(...[1, -1].map(x => Sp(.022, 8, 6)).map((g, i) => [g, T((i ? -.08 : .08), .03, -.9), 0xffffff, .5, 0]), cz(.012, .012, .01, 0, -.065, -.12, [0xffffff, .5, 0], 8));
  X.push(...zz, cz(.036, .036, .2, 0, .13, -.2, [0xffffff, .5, 0], 12));
  const m = { P: [bx(.05, .1, .08, 0, -.12, -.12, POLY, .006), bx(.052, .012, .09, 0, -.178, -.12, STL, .003)], Gl: [bx(.0012, .06, .03, .0258, -.12, -.12, [0xffffff, .5, 0], .0006)] };
  return { body: A, mag: m.P, mg: m.Gl, g: G, x: X, mz: -.92, lh: [0, -.1, -.44], ads: [.213, -.2, .4], eject: null, fam: 'energy', rl: { dir: [0, -1, 0], len: .12, away: [-.07, -.4, .1], n: 1, mid: [0, -.14, -.12] }, adsIron: [.17, -.2] }; };
SPEC.rivet = () => { const A = [], G = [];
  // captured Vharek rivet driver: welded iron, riveted patches, pressure tank, hot barrel, rag-wrapped grip
  A.push(bx(.125, .14, .3, 0, .02, -.12, RST, .02), bx(.13, .05, .24, 0, .1, -.12, [0x4a2a22, .7, .6], .006), cz(.062, .045, .42, 0, .05, -.46, IRN, 12), cz(.068, .068, .06, 0, .05, -.7, [0x2a2e35, .5, .85], 12), cz(.052, .052, .04, 0, .05, -.28, STL, 12),
    cz(.082, .082, .28, 0, -.095, -.2, [0x5a4a3a, .75, .6], 14), cz(.084, .084, .02, 0, -.095, -.07, STL, 14), cz(.084, .084, .02, 0, -.095, -.33, STL, 14), cx(.012, .35, .08, .1, -.4, STL, 6).slice(0, 0), tube([.08, .1, -.22], [.08, .1, -.58], .012, .012, STL, 6), tube([-.08, .1, -.22], [-.08, .1, -.58], .012, .012, STL, 6),
    bx(.1, .02, .13, .065, .06, -.06, [0x6b7a6a, .6, .5], .006, 0, 0, .2), bx(.03, .12, .09, -.063, .03, -.2, [0x6b5a30, .6, .5], .006), ...[0, 1, 2, 3, 4].map(i => cx(.01, .014, -.066, (i % 2) * .04, -.1 - i * .035, STL, 6)),
    bx(.036, .105, .052, 0, -.08, .02, RAG, .012, -.3), ...[0, 1, 2].map(i => bx(.042, .012, .06, 0, -.055 - i * .022, .014 - i * .006, RAG, .004, -.3)), bx(.07, .09, .17, 0, .02, .1, IRN, .02), bx(.05, .04, .06, 0, .1, -.1, [0x2a2e35, .5, .85], .004), ...trig(-.05).map(p => p),
    ...[0, 1, 2, 3].map(i => cx(.008, .01, .0, .12 - i * .0, -.3 + i * .0, STL, 6)).slice(0, 0), bx(.03, .02, .1, 0, .135, -.1, IRN, .004), cz(.012, .012, .4, 0, .135, -.34, STL, 6), bx(.004, .03, .004, 0, .15, -.52, STL, .001), bx(.01, .016, .012, 0, .15, -.1, IRN, .002));
  G.push(cz(.046, .046, .006, 0, .05, -.73, [0xffffff, .5, 0], 10), ...[0, 1, 2].map(i => bx(.12, .012, .012, 0, .05, -.55 - i * .07, [0xffffff, .5, 0], .002)));
  const m = { P: [cz(.03, .03, .12, 0, .0, 0, IRN, 10), cz(.035, .035, .014, 0, 0, .06, STL, 10)], Gl: [cz(.02, .02, .005, 0, 0, -.063, [0xffffff, .5, 0], 8)] };
  return { body: A, mag: m.P, mg: m.Gl, g: G, mz: -.78, lh: [0, -.12, -.42], ads: [.158, -.1, .3], eject: [.06, .06, -.1], fam: 'rivet', rl: { dir: [0, -1, 0], len: .1, away: [-.07, -.4, .1], n: 1, mid: [0, -.1, -.12] }, magSpace: [0, -.1, -.2], adsIron: [.158, -.1], vharek: 1 }; };
SPEC.hookaxe = () => {
  const axeSh = new THREE.Shape(); [[-.04, -.11], [.18, -.15], [.31, .0], [.29, .17], [.14, .27], [.0, .3], [-.1, .22], [-.27, .12], [-.34, -.04], [-.31, -.17], [-.22, -.07], [-.1, .02]].forEach(([u, v], i) => i ? axeSh.lineTo(u, v) : axeSh.moveTo(u, v));
  const axeG = new THREE.ExtrudeGeometry(axeSh, { depth: .03, bevelEnabled: true, bevelSize: .008, bevelThickness: .009, bevelSegments: 2 }); axeG.translate(0, 0, -.015); axeG.rotateY(Math.PI / 2); axeG.scale(1, .72, .72);
  const hd = V(.1, .62, -.78).normalize(), hq = new THREE.Quaternion().setFromUnitVectors(UP, hd), base = V(0, -.18, .16), tip = base.clone().addScaledVector(hd, .72), at = d => new THREE.Matrix4().compose(base.clone().addScaledVector(hd, d), hq, ONE);
  const A = [[Cy(.022, .027, .78, 10), at(.36), ...CER], ...[0, 1, 2, 3, 4].map(i => [Cy(.03, .03, .03, 10), at(.12 + i * .045), ...RAG]), [Cy(.034, .034, .16, 10), at(.05), ...GLV],
    [axeG, new THREE.Matrix4().compose(tip.clone().addScaledVector(hd, -.02), hq, ONE), 0xaab2ba, .32, 1], [Cy(.035, .03, .14, 8), new THREE.Matrix4().compose(tip.clone().addScaledVector(hd, -.12), hq, ONE), ...CER], [Cy(.028, .028, .014, 8), at(.62), ...STL], [Cy(.028, .028, .014, 8), at(.7), ...STL], [new THREE.ConeGeometry(.018, .16, 6), new THREE.Matrix4().compose(tip.clone().addScaledVector(hd, .3), hq, ONE), ...STL]];
  return { body: A, mag: null, mg: [], g: [bx(.012, .02, .02, 0, 0, 0, [0xffffff, .5, 0], .002).slice(0, 0)].filter(p => p.length), mz: -.3, lh: [-.01, -.0, -.2], ads: null, eject: null, fam: 'melee', melee: 1, noHand: 'left', rhand: [0, -.075, .012] }; };
for (const k of ['frag', 'arcgren', 'smoke']) SPEC[k] = () => ({ body: [], mag: null, mg: [], g: [], mz: -.2, lh: [-.02, -.06, -.04], ads: null, eject: null, fam: 'gren', gren: k, noHand: 'left' });
SPEC.axe = SPEC.hookaxe;

export const VM_FAMILY = {
  // recoil impulse per class (scaled by 18 x shot strength in the rig): z (back, m), up (muzzle climb, rad), side (random yaw), roll, drop (py), k stiffness, zeta damping ratio
  pistol: { z: .026, up: .06, side: .02, roll: .03, drop: .004, k: 180, zeta: .55 }, rifle: { z: .018, up: .04, side: .016, roll: .02, drop: .002, k: 150, zeta: .5 }, lmg: { z: .02, up: .03, side: .016, roll: .03, drop: .003, k: 110, zeta: .45 },
  shotgun: { z: .04, up: .09, side: .02, roll: .05, drop: .008, k: 110, zeta: .5 }, energy: { z: .035, up: .06, side: .014, roll: .04, drop: .005, k: 100, zeta: .5 }, launcher: { z: .06, up: .1, side: .02, roll: .05, drop: .01, k: 80, zeta: .48 },
  rivet: { z: .026, up: .06, side: .03, roll: .05, drop: .005, k: 130, zeta: .5 }, melee: { z: 0, up: 0, side: 0, roll: 0, drop: 0, k: 100, zeta: .7 }, gren: { z: 0, up: 0, side: 0, roll: 0, drop: 0, k: 100, zeta: .7 },
};

// ---- the painted-wear gun material ----
function gunTex() {
  const N = 512, c = cv(N, N), g = c.getContext('2d'), sc = cv(N, N), sg = sc.getContext('2d'), rnd = Math.random;
  sg.fillStyle = '#000'; sg.fillRect(0, 0, N, N); sg.lineCap = 'round';
  for (let i = 0; i < 170; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() < .6 ? rnd() * .6 - .3 + (rnd() < .5 ? 0 : Math.PI / 2) : rnd() * 6.28, l = 8 + rnd() * 70, w = .6 + rnd() * 1.2; sg.strokeStyle = `rgba(255,255,255,${.25 + rnd() * .75})`; sg.lineWidth = w;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { sg.beginPath(); sg.moveTo(x + ox, y + oy); sg.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); sg.stroke(); } }
  const scr = sg.getImageData(0, 0, N, N).data, out = g.createImageData(N, N), d = out.data, ph = Array.from({ length: 6 }, () => [rnd() * 6.28, rnd() * 6.28, 1 + (rnd() * 3 | 0), 1 + (rnd() * 3 | 0)]);
  const cell = 16, dots = []; for (let j = 0; j < N / cell; j++) for (let i = 0; i < N / cell; i++) dots.push([(i + .5 + (j & 1) * .5 + (rnd() - .5) * .3) * cell % N, (j + .5 + (rnd() - .5) * .3) * cell]);
  const stip = new Float32Array(N * N); for (const [dx, dy] of dots) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const r = Math.hypot(x, y); if (r < 3.6) stip[((Math.floor(dy) + y + N) % N) * N + (Math.floor(dx) + x + N) % N] = Math.max(0, 1 - r / 3.6); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; let b = 0; for (const [p0, p1, fx, fy] of ph) b += Math.cos(x / N * 6.283 * fx + p0) * Math.cos(y / N * 6.283 * fy + p1);
    d[i] = (rnd() * .5 + rnd() * .5) * 255; d[i + 1] = scr[i]; d[i + 2] = stip[y * N + x] * 255; d[i + 3] = Math.max(0, Math.min(255, (.5 + b / 12) * 255)); }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.premultiplyAlpha = false; return t;
}
function gunMat() {
  const m = pbrMat({ envMapIntensity: 1.15 }), base = m.onBeforeCompile, tex = gunTex();
  m.onBeforeCompile = sh => { base(sh); sh.uniforms.uGun = { value: tex };
    sh.vertexShader = 'varying vec3 vOP;varying vec3 vON;varying float vKd;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=transformed;vON=objectNormal;vKd=uv.x;');
    sh.fragmentShader = `varying vec3 vOP;varying vec3 vON;varying float vKd;uniform sampler2D uGun;float vmWear;float vmH;
vec4 tri(vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(uGun,p.yz*s)*w.x+texture2D(uGun,p.xz*s)*w.y+texture2D(uGun,p.xy*s)*w.z;}
vec3 vmBump(vec3 sp,vec3 sn,vec2 dH,float fd){vec3 sx=normalize(dFdx(sp)),sy=normalize(dFdy(sp));vec3 r1=cross(sy,sn),r2=cross(sn,sx);float det=dot(sx,r1)*fd;vec3 gr=sign(det)*(dH.x*r1+dH.y*r2);return normalize(abs(det)*sn-gr);}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 on=normalize(vON);vec4 tA=tri(vOP,on,3.4),tB=tri(vOP,on,11.);float kd=vKd,cloth=step(1.5,kd),grip=step(.5,kd)*(1.-cloth);
      float edge=smoothstep(.015,.11,length(fwidth(on)))*(1.-cloth)*(1.-grip*.6),scratch=tA.g*tB.g*1.2+tA.g*.35,blot=tA.a;
      vmWear=clamp(edge*(.55+.9*blot)+scratch*(.5+.5*blot)*(1.-cloth),0.,1.)*(1.-cloth);
      vec3 bare=vec3(.5,.51,.53);float lum=dot(diffuseColor.rgb,vec3(.33));
      diffuseColor.rgb*=(.84+.3*tA.r)*(.8+.32*blot);
      diffuseColor.rgb=mix(diffuseColor.rgb,bare*(.8+.4*tB.r),vmWear*.8);
      float stp=tB.b*grip;diffuseColor.rgb*=1.-.3*stp;
      float weave=.5+.5*sin(vOP.x*900.)*sin(vOP.y*900.+vOP.z*900.);diffuseColor.rgb*=1.-cloth*.28*(kd>2.5?.5+.5*sin((vOP.x+vOP.y*.5)*420.+vOP.z*300.):weave)*.7;
      vmH=(tA.r*.25+tB.r*.2-tA.g*.6-scratch*.4+stp*.9)*(1.-cloth)+cloth*(.5*weave+tB.r*.3);`)
      .replace('roughnessFactor*=vPbr.x;', 'roughnessFactor=mix(roughnessFactor*vPbr.x*(.9+.25*tA.r),.3,vmWear*.8);roughnessFactor=mix(roughnessFactor,.95,stp*.6);')
      .replace('metalnessFactor*=vPbr.y;', 'metalnessFactor=mix(metalnessFactor*vPbr.y,1.,vmWear);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=vmBump(-vViewPosition,normal,vec2(dFdx(vmH),dFdy(vmH))*(.0045+.004*grip*8.+cloth*.003)*60.,faceDirection);'); };
  m.customProgramCacheKey = () => 'gunMat1'; return m;
}

export function makeViewmodels({ grenade, live, mats }) {
  const mat = gunMat();
  const glowMat0 = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58e0ff).multiplyScalar(2) });
  const mesh = (parts, m = mat) => new THREE.Mesh(mg(parts), m);
  function build(key) {
    const s = SPEC[key](), g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
    const hands = s.noHand === 'left' ? [] : leftHand(), rh = rightHand(...(s.rh || [0, -.075, .012]));
    // melee: right hand grips the haft near the pommel; grenade: the right hand cups the grenade
    inner.add(mesh([...s.body, ...(s.fam === 'gren' ? [] : rh)]));
    const glowMat = glowMat0(); const gl = s.g && s.g.length ? new THREE.Mesh(mg(s.g), glowMat) : null; if (gl) inner.add(gl); else inner.add(new THREE.Mesh(mg([[Sp(.001, 3, 2), T(0, 0, 0)]]), glowMat));
    const parts = {};
    if (s.x) { const xm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58e0ff).multiplyScalar(2.4) }), xo = new THREE.Mesh(mg(s.x), xm); inner.add(xo); parts.cap = parts.prongs = xm; parts.xMesh = xo;
      const c0 = new THREE.Color(key === 'arc' ? 0xb580ff : 0x58e0ff).multiplyScalar(2.6), c1 = new THREE.Color(key === 'arc' ? 0x40307a : 0x1a5a70);
      live(xo, t => { const f = .5 + .5 * Math.sin(t * (key === 'arc' ? 23 : 3)); xm.color.copy(c1).lerp(c0, f); }); }
    // movable pieces: slide/pump forend, magazine (with its own glow strip), left hand
    let slide = null, magG = null, lhand = null;
    if (s.slide) { slide = new THREE.Group(); slide.add(mesh(s.slide)); inner.add(slide); }
    if (s.mag) { magG = new THREE.Group(); magG.add(mesh(s.mag)); if (s.mg && s.mg.length) magG.add(new THREE.Mesh(mg(s.mg), glowMat)); if (s.magSpace) magG.position.set(...s.magSpace); inner.add(magG); }
    if (s.rl && s.rl.shell && magG) magG.visible = false;
    if (hands.length) { lhand = new THREE.Group(); lhand.add(mesh(hands)); lhand.position.set(...s.lh); inner.add(lhand); }
    if (s.gren) { const gr = grenade(s.gren); gr.scale.setScalar(1.7); gr.position.set(.0, -.02, -.12); gr.rotation.set(.3, .4, .2); inner.add(gr);
      const hand = mesh([...rightHand(.0, -.08, -.0).filter(Boolean)]); hand.position.set(0, -.03, -.1); inner.add(hand); inner.add((() => { const h = mesh(leftHand()); h.position.set(...s.lh); return h; })()); }
    const home = magG ? magG.position.clone() : null, lh0 = V(...s.lh), rl = s.rl;
    // reload timeline p 0..1: left hand to the mag, mag out, hand away, fresh mag in, slap, hand back
    const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, tmp = V(0, 0, 0), dirv = rl ? V(...rl.dir).normalize() : null;
    function reload(p) {
      if (!rl || !lhand) return;
      if (p <= 0 || p >= 1) { lhand.position.copy(lh0); if (magG) { magG.position.copy(home); magG.rotation.set(0, 0, 0); magG.visible = !rl.shell; } return; }
      const n = rl.n, mid = V(...rl.mid), away = V(...rl.away), port = rl.port ? V(...rl.port) : mid;
      if (n > 1) { // shell by shell: hand dips to the loading port n times
        const a = sm(p / .12), z = sm((p - .88) / .12), q = Math.min(.999, Math.max(0, (p - .12) / .76) * n), ph = q % 1;
        const out = p < .12 ? a : p > .88 ? 1 - z : Math.sin(ph * Math.PI) * 1; tmp.copy(away).lerp(port, out); lhand.position.copy(tmp);
        if (p < .12) lhand.position.copy(lh0).lerp(away, a); else if (p > .88) lhand.position.copy(away).lerp(lh0, z);
        if (magG) { magG.visible = p > .12 && p < .88 && ph > .25 && ph < .62; magG.position.copy(home).lerp(port, 0).add(tmp).add(V(0, .02, -.03)); magG.rotation.set(0, 0, 0); } return; }
      const t = [.18, .32, .5, .66, .82, .9];
      let h = lh0.clone(), mp = null, vis = true;
      if (p < t[0]) { h.copy(lh0).lerp(mid, sm(p / t[0])); }
      else if (p < t[1]) { const u = sm((p - t[0]) / (t[1] - t[0])); h.copy(mid).addScaledVector(dirv, rl.len * u); mp = home.clone().addScaledVector(dirv, rl.len * u); }
      else if (p < t[2]) { const u = sm((p - t[1]) / (t[2] - t[1])); h.copy(mid).addScaledVector(dirv, rl.len).lerp(away, u); mp = home.clone().addScaledVector(dirv, rl.len).lerp(away.clone().sub(mid).add(home), u); vis = u < .7; }
      else if (p < t[3]) { const u = sm((p - t[2]) / (t[3] - t[2])); h.copy(away).lerp(mid.clone().addScaledVector(dirv, rl.len * 1.0), u); mp = h.clone().sub(mid).add(home); }
      else if (p < t[4]) { const u = sm((p - t[3]) / (t[4] - t[3])); h.copy(mid).addScaledVector(dirv, rl.len * (1 - u)); mp = home.clone().addScaledVector(dirv, rl.len * (1 - u)); }
      else if (p < t[5]) { const u = (p - t[4]) / (t[5] - t[4]); h.copy(mid).add(V(0, .015 * Math.sin(u * Math.PI), 0)); mp = home.clone(); }
      else { h.copy(mid).lerp(lh0, sm((p - t[5]) / (1 - t[5]))); mp = home.clone(); }
      lhand.position.copy(h); if (magG) { magG.visible = vis && !!mp; if (mp) { magG.position.copy(mp); magG.rotation.set(0, 0, 0); } }
      if (slide && p > .84 && p < .93) slide.position.z = -.0; }
    // slide/pump kick (spring owned by the rig: it sets slide.position along its axis)
    const flash = new THREE.Mesh(flashGeo(), flashMats(key)); flash.position.set(0, .04, s.mz - .02); flash.visible = false; g.add(flash); flash.layers.set(0);
    const ease = x => x * x * (3 - 2 * x), swing = p => { if (!s.melee) return; p = Math.max(0, Math.min(1, p)); let a;
      if (p < .3) a = ease(p / .3) * -1; else if (p < .55) a = -1 + ease((p - .3) / .25) * 2.7; else a = 1.7 * (1 - ease((p - .55) / .45));
      inner.rotation.set(a * .5, a * -.14, a * .22); inner.position.set(a * .02, -Math.abs(a) * .03 + (a < 0 ? .04 : 0), a * -.07); };
    const ads = s.ads ? { y: s.ads[0], z: s.ads[1], d: s.ads[2] } : null;
    return { group: g, flash, mz: s.mz, glowMat, inner, swing, parts, mag: magG, slide, slideAxis: s.slideAxis || 'z', slideTravel: s.slideTravel || .028, lhand, rl, reload, fam: s.fam, lh0z: s.lh[2], heavy: !!s.heavy, ads, noAds: !!s.noAds, eject: s.eject, melee: !!s.melee };
  }
  return { build };
}
let _flashGeo = null, _flashMats = {};
function flashGeo() { return _flashGeo ||= merge([[new THREE.PlaneGeometry(.55, .55), null], [new THREE.PlaneGeometry(.3, .8), T(0, 0, -.3, Z, 0, 0)], [new THREE.PlaneGeometry(.3, .8), T(0, 0, -.3, Z, 0, Z)]]); }
function flashMats(key) { return _flashMats[key] ||= new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); }
