// EXPORTS: makeModels() -> { actor, viewmodel, pickup (type health|ammo|vharek|shield), shield(team) -> {group, pane}, station, grenade, flashT, flashFrame, setClock, mat }, TEAM_COL.
//
// actor(kind, team, scale, name) -> handle { group, upper, head?, legL/legR/shinL/shinR?, flash, blob?, tag?, ...kind extras }. Models face -Z. Humanoid
//   kinds (officer torv vip frame trooper brute warden archon sniper saboteur bulwark breacher) all share the biped interface fps.js animate() drives
//   (legL/legR/shinL/shinR/upper/head rotation.x, flash.visible). Per-kind extras:
//   sniper    m.laser (red emitter Mesh, blinks by itself), m.scope; flash sits at the long muzzle. Aim line itself: fx.aimLine().
//   bulwark   m.slab (Group holding frame + field), m.shield (Mesh: the energy field, layer 1), m.shieldMat. m.setShield(frac 0..1): 0 plays the break flash and
//             hides the field, >0 shows it (fades with frac); m.shieldHit(): white-orange flash on the field. Front = -Z.
//   saboteur  translucent shimmering body (shared material, self-animating via onBeforeRender), m.satchel (charge bag, solid), m.led blinks green.
//   breacher  m.ram (Group: ram shield plate on the forward arm), m.pack (back tanks, glow strips).
//   walker    four-legged; exposes the biped fields too (legL/legR drive diagonal leg pairs through an internal sync, shinL/shinR knee lift, head = sensor/cannon
//             turret, upper = hull gimbal) so animate() works unchanged and no crash on death. m.legs = [{hip,knee}x4], m.vent = glowing REAR vent Mesh
//             (own material m.ventMat, pulses itself; centre ~ (0,.55+.12,+.98) in upper space; use m.vent.getWorldPosition for a hit sphere, radius ~.32 model units).
//             It deliberately has no `glowMat` (animate() would recolour that one purple).
//   mite      m.lamp (blinking Mesh, own material m.lampMat); m.upper, m.blob like drone. Flies: designed .8 wide, engine scale .6.
//   guard     defend target (pump/generator). m.setDamage(f 0..1 damage fraction): scorch overlay + hanging plate at >.3, flicker/sparks at >.6, core dims red.
//             m.coreMat (the cyan core). No glowMat (see walker note). kind 'core' (reactor cradle) unchanged and keeps glowMat.
//   limpet    m.glowMat (engine blinks it). air station: models.station('air') -> Group (userData.ring pulses itself).
// grenade(kind 'frag'|'arcgren'|'smoke') -> Group (~.1 m, origin = centre) for thrown projectile meshes. viewmodel() also accepts those three ids (hand holding it).
// viewmodel(key) -> { group, flash, mz, glowMat, inner, swing(p), parts }  keys: sidearm rifle scatter lance launcher carbine marksman lmg coil arc rivet hookaxe (alias 'axe'),
//   frag arcgren smoke. `inner` = pivot Group wrapping the mesh (engine moves `group`; effects rotate `inner`). swing(p 0..1) animates the melee swing on `inner`
//   (windup 0-.3, strike .3-.55, recover); it is a no-op for guns. parts.cap (coil capacitor glow mat), parts.prongs (arc emitter glow mat) are extra emissive handles.
// setClock(fn): override the time source (seconds) used by self-animating materials/blinkers (tests).
// UEN kinds (officer, torv, vip, `trooper`/`marine` on team 0) are procedural humans (humanGeo): face, hair, skin tone and hair colour picked from a hash of
//   `name` (random per actor when null), navy #14233f cloth/armour with gold #c9a227 trim; the humans.actor() glTF takes precedence when it returns a handle.
//   `frame` = Atlas combat frame robot (frameGeo, no face, scanning amber lens; deliberately no glowMat). Vharek (`trooper` on team 1, brute, warden, archon,
//   sniper, saboteur, bulwark, breacher) = grey-skinned aliens with a crested skull, red slit eyes and tusks (skinGeo); head groups are scaled 1.1 (human) / 1.22 (alien).
// Procedural characters, drones, first-person weapons and pickups for the FPS module.
// Everything is merged smooth primitives (capsules, lathes, rounded boxes) with per-vertex colour + roughness/metalness.
import * as THREE from 'three';
import { cv, B, RB, Cy, T, merge, pbrMat, glowTex } from './fps-world.js';
import { makeViewmodels } from './fps-vm.js';
import { muzzleSheet } from './fps-fx.js';
import { alienMat, machineMat, skinSeed } from './fps-skin.js';
import { bakeAlien, bakeLog, tint, cat } from './fps-sculpt.js';

export const TEAM_COL = [0xe0b43a, 0xff5030]; // UEN gold, Vharek red
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1);
const SCULPT = !/[?&]sculpt=0/.test(typeof location === 'undefined' ? '' : location.search), LOD_D = 12; /* m: sculpted bodies (flesh + baked armour, ~30k tris near) drop to the coarse bake beyond this */
let DET = 1; /* primitive detail (1 near, .45 for the far LOD build) */
const Sp = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, Math.max(5, w * DET | 0), Math.max(4, h * DET | 0)), Cap = (r, l, rs = 10) => new THREE.CapsuleGeometry(r, l, Math.max(2, 4 * DET | 0), Math.max(5, rs * DET | 0));
const RB1 = (w, h, d, r) => RB(w, h, d, r, 1); /* single-segment rounded box: 108 instead of 300 triangles */
const Z = Math.PI / 2; // rotate a Y-axis primitive to lie along Z
// capsule limb between two points -> [geometry, matrix]
function seg(ax, ay, az, bx, by, bz, r) {
  const d = V(bx - ax, by - ay, bz - az), len = d.length();
  return [Cap(r, Math.max(.01, len - r * .5)), new THREE.Matrix4().compose(V((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE)];
}
// draped cloth: surface from y0 down to y1 around the back (+Z) between angles -span..span, flared and folded
function cloakGeo(y0, y1, r0, r1, span = 2, folds = 5, amp = .07) {
  const n = 18, m = 8, pos = [], idx = [];
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const v = i / m, a = (j / n * 2 - 1) * span, r = (r0 + (r1 - r0) * v * v) * (1 + amp * Math.sin(a * folds + v * 2) * v), y = y0 + (y1 - y0) * v - .05 * Math.abs(Math.sin(a * 3.3)) * v; pos.push(Math.sin(a) * r * 1.08, y, Math.cos(a) * r * .86 + .02); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
}
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
// torus ring around the limb segment a->b at fraction t
const ringAt = (ax, ay, az, bx, by, bz, t, r, tube, col) => [new THREE.TorusGeometry(r, tube, 6, 14), new THREE.Matrix4().compose(V(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(bx - ax, by - ay, bz - az).normalize()), ONE), ...col];
const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);

// A armour, D undersuit, T team paint, am = armour metalness
const SKINS = {
  // UEN humans: N navy cloth, N2 lighter navy kit, G gold trim, glove colour; `human` routes to humanGeo()
  officer: { human: 1, kit: 'officer', N: 0x14233f, N2: 0x1c3258, G: 0xc9a227, glove: 0xe6e2d6 },
  trooper0: { human: 1, kit: 'trooper', N: 0x14233f, N2: 0x1d3156, G: 0xc9a227, glove: 0x1b1d22 },
  torv: { human: 1, kit: 'torv', N: 0x14233f, N2: 0x22375e, G: 0xc9a227, glove: 0x1b1d22, bulk: 1, sk: 3, hr: 0 },
  vip: { human: 1, kit: 'vip', N: 0x6e82a6, N2: 0x8497b8, G: 0xd8b840, glove: 0xf0eee8, sk: 1, hr: 4 },
  frame: { frame: 1, N: 0x14233f, N2: 0x1f3558, G: 0xc9a227 }, // Atlas combat frame (robot)
  vharek: { skin: 0x434b40, A: 0x2b2629, D: 0x0f0c0e, T: 0x7a1c14, glow: 0xff2a1a, am: .85, crest: 1 },
  brute: { skin: 0x41372f, A: 0x2f2724, D: 0x110d0d, T: 0x6a1610, glow: 0xff3418, am: .85, crest: 1, bulk: 1, helm: 1 },
  warden: { skin: 0x3d4339, A: 0x25201f, D: 0x0d0b0f, T: 0x8a1a12, glow: 0xff3a22, am: .9, crest: 1, helm: 1 },
  archon: { skin: 0x383029, A: 0x1e1819, D: 0x0a080a, T: 0x96190f, glow: 0xff4a28, am: .95, crest: 1, bulk: 1, horns: 1, helm: 1 },
};
SKINS.sniper={...SKINS.vharek,skin:0x3f453f,A:0x2a2a2d,T:0x5a1b16,glow:0xff1818,cloak:0x2b2a2e,hood:1,lean:1};
SKINS.saboteur={...SKINS.vharek,skin:0x3b4a40,A:0x1d2526,T:0x5a1b16,glow:0xb5ff7d,cloak:0x1d2a28,hood:1,lean:1};
SKINS.bulwark={...SKINS.brute,skin:0x433a30,T:0x7a1c14,plates:1};
SKINS.breacher={...SKINS.brute,skin:0x4d3b32,T:0x8a2512,plates:1};
const GUN = [0x1c1e23, .36, .9], GLV = [0x15171b, .72, .1];
// rifle carried at the shoulder (right grip at gx, left hand on the foregrip); acc = accent colour of the top rail
// Vharek rivet driver ("hull-mender", arsenal.md 1.3): industrial iron receiver, rivet-drum hopper, ribbed heat shroud, pneumatic tank, sinew cables, clamp-and-spike muzzle.
// Right grip at gx, left hand on the shroud; muzzle ~z -1.1 (flash sits at -1.14). acc = accent colour (red).
// UEN carbine for frames + the procedural-human fallback (rifleParts below is the Vharek rivet driver)
const uenRifleParts = (gx, acc) => [[RB(.065, .12, .44, .016), T(gx, .37, -.5), ...GUN], [B(.03, .025, .3), T(gx, .44, -.5), ...GLV], [Cy(.022, .022, .34, 10), T(gx, .385, -.88, Z), ...GUN], [Cy(.032, .032, .08, 10), T(gx, .385, -1.05, Z), 0x2c2f35, .3, 1],
  [RB(.05, .1, .22, .02), T(gx, .37, -.17), ...GLV], [RB(.045, .14, .07, .012), T(gx, .26, -.45, .15), ...GUN], [RB(.04, .1, .05, .012), T(gx, .28, -.33, .3), ...GLV], [RB(.05, .05, .2, .015), T(gx, .325, -.72), ...GLV], [B(.07, .016, .2), T(gx, .39, -.52), ...acc]];
const rifleParts = (gx, acc, lo = 0) => {
  const I = [0x24262b, .45, .85], RUST = [0x3a2a25, .6, .6], tor = (r, t, z) => [new THREE.TorusGeometry(r, t, 5, 12), T(gx, .38, z), ...GUN];
  return [[RB1(.078, .115, .36, .02), T(gx, .375, -.5), ...I], [RB1(.058, .07, .3, .02), T(gx, .325, -.5), ...RUST], [Cy(.06, .06, .14, 14), T(gx, .465, -.5, 0, 0, Z), ...I], ...(lo ? [] : [[new THREE.TorusGeometry(.058, .007, 5, 12), T(gx + .05, .465, -.5, 0, Z, 0), ...acc], [new THREE.TorusGeometry(.058, .007, 5, 12), T(gx - .05, .465, -.5, 0, Z, 0), ...acc]]),
    [Cy(.042, .028, .36, 10), T(gx, .38, -.85, Z), ...GUN], ...(lo ? [] : [tor(.045, .008, -.74), tor(.04, .008, -.88), tor(.036, .008, -1.0)]), [Cy(.036, .036, .07, 10), T(gx, .38, -1.06, Z), 0x2c2f35, .3, 1],
    ...(lo ? [] : [[.03, 0], [-.03, 0], [0, .028]]).map(([x, y]) => [new THREE.ConeGeometry(.0085, .12, 5), T(gx + x, .38 + y, -1.14, -Z), 0x2c2f35, .3, 1]), [new THREE.ConeGeometry(.012, .2, 5), T(gx, .33, -1.0, -Z), 0x2c2f35, .3, 1],
    [Cy(.03, .03, .3, 10), T(gx + .082, .36, -.54, Z), ...RUST], [Sp(.03, 8, 6), T(gx + .082, .36, -.69), ...RUST], ...(lo ? [] : [[Cy(.033, .033, .03, 10), T(gx + .082, .36, -.58, Z), ...acc]]),
    ...(lo ? [] : [[...seg(gx + .06, .45, -.46, gx + .09, .38, -.4, .008), 0x15171b, .7, .1], [...seg(gx - .04, .44, -.58, gx, .33, -.68, .007), 0x15171b, .7, .1]]), [RB1(.05, .1, .22, .02), T(gx, .37, -.17), ...GLV], [RB1(.045, .14, .07, .012), T(gx, .26, -.45, .15), ...GLV],
    [RB1(.04, .1, .05, .012), T(gx, .28, -.33, .3), ...GLV], [RB1(.05, .05, .2, .015), T(gx, .325, -.72), ...GLV], ...(lo ? [] : [[B(.02, .012, .3), T(gx, .44, -.62), ...acc]])];
};

function botSheet() { // 2x2 sheet of star-shaped flashes
  const c = cv(256, 256), g = c.getContext('2d');
  for (let f = 0; f < 4; f++) { const ox = (f % 2) * 128 + 64, oy = (f >> 1) * 128 + 64; g.save(); g.beginPath(); g.rect(ox - 64, oy - 64, 128, 128); g.clip();
    const gr = g.createRadialGradient(ox, oy, 0, ox, oy, 60); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,240,200,.55)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(ox - 64, oy - 64, 128, 128);
    const n = 5 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .6, l = 30 + Math.random() * 32, w = .1 + Math.random() * .14;
      const sg = g.createLinearGradient(ox, oy, ox + Math.cos(a) * l, oy + Math.sin(a) * l); sg.addColorStop(0, 'rgba(255,255,255,.95)'); sg.addColorStop(.5, 'rgba(255,225,170,.5)'); sg.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = sg;
      g.beginPath(); g.moveTo(ox + Math.cos(a - w) * 7, oy + Math.sin(a - w) * 7); g.lineTo(ox + Math.cos(a) * l, oy + Math.sin(a) * l); g.lineTo(ox + Math.cos(a + w) * 7, oy + Math.sin(a + w) * 7); g.fill(); }
    g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(.5, .5); return t;
}

export function makeModels(humans = null) { // humans: optional { actor(kind, team, scale, name) -> handle|null } from fps-humans.js
  const mat = pbrMat({ envMapIntensity: 1.1 }), alienM = alienMat(), machM = machineMat(); // alienM: Vharek bodies, machM: robots/drones/walkers/props (fps-skin.js, seeded per mesh)
  const flashT = glowTex('rgba(255,255,255,1)', 'rgba(255,220,150,.5)'), sheet = botSheet();
  const fm = (c, k = 2.2) => new THREE.MeshBasicMaterial({ map: sheet, color: new THREE.Color(c).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flashM = [fm(0xffd890), fm(0xff8a50)];
  // muzzle flash: a face-on star plus two long planes so it reads from the side
  const flashG = merge([[new THREE.PlaneGeometry(.55, .55), null], [new THREE.PlaneGeometry(.3, .8), T(0, 0, -.3, Z, 0, 0)], [new THREE.PlaneGeometry(.3, .8), T(0, 0, -.3, Z, 0, Z)]]);
  const blobM = new THREE.MeshBasicMaterial({ map: (() => { const c = cv(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.6, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, fog: false });
  const blobG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cache = {};
  // time source for self-animating bits (shimmer, blinkers, pulses): they run from onBeforeRender so the engine needs no hooks
  const clk = { f: () => performance.now() / 1000 }, now = () => clk.f(), live = (o, fn) => { o.onBeforeRender = () => fn(now()); return o; };
  const clothM = pbrMat({ side: THREE.DoubleSide, envMapIntensity: .5 }), tU = { value: 0 };
  // saboteur body: translucent, sheared by travelling bands, bright fresnel rim, occasional glitch
  const ghostM = pbrMat({ transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: .8 }), ghostBase = ghostM.onBeforeCompile;
  ghostM.onBeforeCompile = sh => { ghostBase(sh); sh.uniforms.uT = tU;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'uniform float uT;varying vec3 vWP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float bnd=.5+.5*sin(vWP.y*16.+uT*2.4+sin(vWP.x*7.+vWP.z*5.+uT*1.3)*2.2); float gl=step(.965,fract(sin(floor(uT*9.)*91.7)*43758.5));
      float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7); diffuseColor.a=clamp(diffuseColor.a*(.16+.5*bnd)+rim*.4+gl*.35,0.,1.);`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.2,1.,.55)*rim*(.5+.6*bnd)*1.1;'); };
  const ghostTick = o => live(o, t => { tU.value = t; });
  const hexT = (() => { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = '#241408'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffd9a8'; g.lineWidth = 2; const r = 21, dx = r * 1.732;
    for (let j = -1; j < 8; j++) for (let i = -1; i < 5; i++) { const x = i * dx + (j & 1) * dx / 2, y = j * r * 1.5; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g.lineTo(x + Math.cos(a) * r * .94, y + Math.sin(a) * r * .94); } g.closePath(); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const mk = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); if (m === mat || m.userData.sk) o.castShadow = o.receiveShadow = true; if (m.userData.sk) skinSeed(o, m, m.userData.seed ??= (seedV = (seedV * 16807 + 11) % 2147483647) / 2147483647); return o; }; /* one seed per material = per actor: per-mesh uniform changes don't reach the GPU for non-Shader materials */
  let seedV = 12345, seedN2 = 0; /* per-mesh pattern seed chain, restarted from the actor name in actor() (visual only) */
  const mkM = g => mk(g, machM);
  const fx1 = o => { o.layers.set(1); return o; }; // layer 1 = skipped by the AO pass
  const blob = (s) => { const b = fx1(new THREE.Mesh(blobG, blobM)); b.scale.setScalar(s); b.position.y = .025; b.renderOrder = 1; return b; };

  const SKIN_TONES = [0xf1c9a5, 0xd9a47a, 0xb67f56, 0x8c5b3b, 0x5d3a26], HAIR = [0x1a1512, 0x3b2716, 0x6e4c2b, 0xb9923f, 0x8d8d8a], hashS = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  let seedN = 0;
  function memo(key, f) { return cache[key] ||= f(); }
  // ---- UEN humans (procedural fallback). Upper-body space: origin at the hip, shoulders y .58, head pivot +.7. Face looks down -Z.
  function humanGeo(name, s, sk, hr) {
    const k = s.bulk ? 1.2 : 1, off = s.kit === 'officer', vip = s.kit === 'vip', tor = s.kit === 'torv', gear = !off && !vip, sx = .225 * k, gx = .13, kb = name + sk;
    const Nv = [s.N, .88, 0], P = [s.N2, .5, .25], Gd = [s.G, .3, .85], Sk = [SKIN_TONES[sk], .55, 0], Hr = [HAIR[hr], .8, 0], Gl = [s.glove, .7, .05], Hd = gear ? Gl : Sk;
    const Tr = vip ? [mix(s.N, 0, .5), .88, 0] : Nv, Bt = [0x14151a, off ? .3 : .6, .15], eyeC = [[0x4a3322, 0x3b6a8a, 0x3a2a1c, 0x58704a, 0x2a1c14][(sk + hr) % 5], .2, 0];
    const upper = memo(kb + 'u', () => {
      const U = [[Sp(.15, 16, 10), T(0, .02, 0, 0, 0, 0, 1.15 * k, .7, .85), ...Nv], [Cy(.15, .15, .05, 18), T(0, .1, 0, 0, 0, 0, 1.12 * k, 1, .8), 0x1b1d22, .5, .3], [B(.045, .035, .012), T(0, .1, -.125), ...Gd],
        [lathe([[.1, .1], [.15, .14], [.17, .3], [.19, .44], [.19, .54], [.14, .61], [.06, .645]]), T(0, 0, 0, 0, 0, 0, 1.18 * k, 1, .82), ...Nv],
        [Sp(.08, 12, 8), T(sx, .58, 0, 0, 0, 0, 1, .9, 1), ...Nv], [Sp(.08, 12, 8), T(-sx, .58, 0, 0, 0, 0, 1, .9, 1), ...Nv], [new THREE.TorusGeometry(.072, .016, 6, 16), T(0, .64, 0, Z, 0, 0, 1, 1, .8), ...(off ? [0xe8e8e2, .7, 0] : P)]];
      // arms: rifle carry (right hand on the grip at the shoulder, left reaching to the foregrip) or hanging for the civilian
      if (vip) for (const x of [1, -1]) U.push([...seg(x * sx, .56, 0, x * (sx + .02), .3, .02, .06), ...Nv], [...seg(x * (sx + .02), .3, .02, x * (sx + .03), .07, -.03, .052), ...Nv], [Sp(.05, 10, 8), T(x * (sx + .03), .045, -.04), ...Hd]);
      else U.push([...seg(sx, .56, 0, sx, .33, -.06, .062), ...Nv], [...seg(sx, .33, -.06, gx + .02, .3, -.33, .056), ...Nv], [Sp(.05, 10, 8), T(gx + .02, .3, -.34), ...Hd], [Sp(.062, 10, 8), T(sx, .33, -.06), ...Nv],
        [...seg(-sx, .56, 0, -sx + .02, .34, -.2, .062), ...Nv], [...seg(-sx + .02, .34, -.2, gx - .03, .3, -.7, .056), ...Nv], [Sp(.05, 10, 8), T(gx - .03, .31, -.71), ...Hd], [Sp(.062, 10, 8), T(-sx + .02, .34, -.2), ...Nv],
        ringAt(sx, .33, -.06, gx + .02, .3, -.33, .75, .06, .009, Gd), ringAt(-sx + .02, .34, -.2, gx - .03, .3, -.7, .78, .06, .009, Gd), ...uenRifleParts(gx, Gd));
      if (off) { // dress jacket: gold buttons, epaulettes, cuff stripes, ribbons
        for (const [y, z] of [[.18, -.132], [.28, -.14], [.38, -.15], [.48, -.158]]) for (const x of [-.035, .035]) U.push([Sp(.0125, 6, 5), T(x, y, z), ...Gd]);
        for (const x of [1, -1]) U.push([RB(.1, .02, .075, .008), T(x * (sx + .01), .645, 0, 0, 0, -x * .2), ...Gd], [RB(.09, .012, .06, .004), T(x * (sx + .01), .66, 0, 0, 0, -x * .2), ...Nv], ringAt(x * sx, .56, 0, x * sx, .33, -.06, .6, .064, .008, Gd), ringAt(x * sx, .56, 0, x * sx, .33, -.06, .72, .064, .008, Gd));
        U.push([Cy(.007, .007, .16, 5), T(sx - .06, .52, -.12, 0, 0, .0), ...Gd], [new THREE.TorusGeometry(.04, .005, 5, 12), T(sx - .06, .52, -.1, 0, 0, 0), ...Gd]);
        [0xb03030, 0x2f6fc8, 0xc9a227, 0x2f6fc8, 0xc9a227, 0xb03030].forEach((c, i) => U.push([B(.028, .014, .008), T(-.14 + (i % 3) * .03, .44 - (i / 3 | 0) * .016, -.158), c, .6, .1]));
      } else if (gear) { // plate carrier, pouches, gold chest stripe + insignia, shoulder pads, radio pack
        U.push([RB(.3 * k, .28, .07, .03), T(0, .42, -.17), ...P], [RB(.28 * k, .3, .06, .03), T(0, .42, .17), ...P], [B(.26 * k, .022, .01), T(0, .555, -.162), ...Gd], [Cy(.028, .028, .008, 14), T(-.1 * k, .45, -.208, Z), ...Gd],
          ...[-1, 0, 1].map(i => [RB(.065, .09, .05, .015), T(i * .085 * k, .26, -.175), 0x0e1a2e, .7, .1]), [RB(.26 * k, .34, .12, .03), T(0, .42, .25), ...P], [B(.2 * k, .02, .01), T(0, .56, .313), ...Gd], [Cy(.004, .004, .35, 5), T(.1, .72, .26), 0x1b1d22, .5, .3],
          [RB(.2, .1, .08, .02), T(0, .08, .15), ...Nv]);
        for (const x of [1, -1]) U.push([RB(.13 * k, .07, .17, .03), T(x * (sx + .02), .63, 0, 0, 0, -x * .3), ...P], [B(.02, .012, .15), T(x * (sx + .03), .668, 0, 0, 0, -x * .3), ...Gd]);
        if (tor) for (const x of [1, -1]) U.push([RB(.15, .1, .2, .03), T(x * (sx + .02), .6, 0, 0, 0, -x * .3), ...P], ringAt(x * sx, .56, 0, x * sx, .33, -.06, .3, .068, .012, Gd), [RB(.12, .2, .1, .03), T(x * .16 * k, .08, -.04), ...P]);
      } else { // civilian scholar: long coat, collar, satchel on a diagonal strap
        U.push([lathe([[.2, .1], [.22, -.05], [.25, -.22]]), T(0, 0, 0, 0, 0, 0, 1.1, 1, .88), ...Nv], [B(.03, .62, .012), T(0, .34, -.162, 0, 0, .55), 0x6b4a2a, .7, 0], [RB(.2, .16, .07, .02), T(-.25, .06, .02), 0x6b4a2a, .7, 0], [RB(.19, .05, .075, .02), T(-.25, .12, .02), 0x57391f, .7, 0], [B(.06, .16, .01), T(0, .5, -.158), 0xe8e8e2, .7, 0]);
      }
      return merge(U);
    });
    const head = memo(kb + hr + s.kit + 'h', () => {
      const lip = [mix(SKIN_TONES[sk], 0x7a2f2f, .45), .5, 0], bw = [mix(SKIN_TONES[sk], 0, .15), .6, 0], beard = tor, lz = beard ? -.124 : -.118, SK = T(0, .125, .012, 0, 0, 0, .93, 1.12, 1.1);
      const H = [[Cy(.05, .056, .12, 12), T(0, -.01, .01), ...Sk], [Sp(.1, 20, 16), T(0, .125, .01, 0, 0, 0, .93, 1.12, 1.1), ...Sk], [Sp(.07, 14, 10), T(0, .055, -.045, 0, 0, 0, .95, .92, 1), ...Sk], [Sp(.03, 10, 8), T(0, .03, -.085, 0, 0, 0, 1.3, .8, 1), ...Sk],
        [RB(.1, .016, .034, .008), T(0, .16, -.09), ...bw], [Sp(.02, 8, 6), T(0, .11, -.1, 0, 0, 0, .7, 1.4, 1), ...Sk], [Sp(.016, 8, 6), T(0, .087, -.113), ...Sk], [Sp(.011, 6, 5), T(.014, .085, -.105), ...Sk], [Sp(.011, 6, 5), T(-.014, .085, -.105), ...Sk],
        [RB(.044, .008, .012, .004), T(0, .058, lz), ...lip], [RB(.036, .008, .012, .004), T(0, .046, lz + .003), ...lip]];
      for (const x of [1, -1]) H.push([Sp(.0165, 10, 8), T(x * .036, .132, -.093), 0xf2f0ea, .3, 0], [Sp(.0098, 8, 6), T(x * .036, .132, -.106), ...eyeC], [B(.036, .007, .008), T(x * .037, .152, -.1, 0, 0, -x * .12), ...Hr], [Sp(.022, 8, 6), T(x * .093, .118, .012, 0, 0, 0, .45, 1, .75), ...Sk]);
      const hairTop = [new THREE.SphereGeometry(.104, 18, 12, 0, Math.PI * 2, 0, 1.05), SK, ...Hr], hairBack = [new THREE.SphereGeometry(.106, 18, 12, Math.PI / 2 - 1.45, 2.9, 0, 2.15), SK, ...Hr];
      if (vip) { H.push(hairTop, hairBack); for (const x of [1, -1]) H.push([new THREE.TorusGeometry(.026, .003, 6, 14), T(x * .036, .132, -.112), 0x222428, .4, .6], [Cy(.0025, .0025, .07, 4), T(x * .094, .132, -.07, Z), 0x222428, .4, .6]); H.push([B(.02, .004, .004), T(0, .138, -.112), 0x222428, .4, .6]); }
      else if (off) { H.push(hairBack, // peaked cap: band, flat crown, gold braid, peak, badge
        [Cy(.113, .115, .06, 20), T(0, .243, .012, 0, 0, 0, 1, 1, 1.08), ...Nv], [Cy(.12, .113, .035, 20), T(0, .285, .012, 0, 0, 0, 1, 1, 1.08), ...Nv], [Cy(.1155, .1155, .012, 20), T(0, .228, .012, 0, 0, 0, 1, 1, 1.08), ...Gd], [RB(.2, .01, .09, .008), T(0, .218, -.13, -.15), 0x0c0d10, .3, .3], [Cy(.014, .014, .01, 10), T(0, .262, -.127, Z), ...Gd], [B(.14, .006, .008), T(0, .222, -.125, -.15), ...Gd]); }
      else { H.push([new THREE.SphereGeometry(.108, 18, 12, 0, Math.PI * 2, 0, 1.2), SK, ...P], [new THREE.SphereGeometry(.11, 18, 12, Math.PI / 2 - 1.55, 3.1, 0, 2.0), SK, ...P], // helmet shell, visor flipped up, strap, ear pads, boom mic, badge
        [new THREE.SphereGeometry(.118, 14, 6, Math.PI * 1.5 - .85, 1.7, .25, .75), T(0, .15, .03, .3, 0, 0, .93, 1.12, 1.1), 0x0a0c11, .1, .6], [B(.014, .012, .23), T(0, .253, .012), ...Gd],
        ...[1, -1].flatMap(x => [[Cy(.035, .035, .02, 10), T(x * .1, .12, .02, 0, 0, Z), ...P], [B(.008, .1, .008), T(x * .08, .07, -.03, 0, 0, x * .1), 0x0e1a2e, .7, 0]]), [...seg(.095, .1, -.01, .045, .06, -.095, .004), 0x1b1d22, .5, .3], [Sp(.008, 6, 5), T(.045, .06, -.097), 0x1b1d22, .5, .3], [Cy(.02, .02, .008, 12), T(0, .218, -.116, 1.35), ...Gd]);
        if (tor) H.push([Sp(.072, 14, 10), T(0, .03, -.04, 0, 0, 0, 1.12, .95, 1), ...Hr], [B(.055, .012, .014), T(0, .074, -.112), ...Hr], [Sp(.03, 8, 6), T(.075, .075, -.05, 0, 0, 0, .8, 1.5, 1.2), ...Hr], [Sp(.03, 8, 6), T(-.075, .075, -.05, 0, 0, 0, .8, 1.5, 1.2), ...Hr]); }
      return merge(H);
    });
    const thigh = memo(name + 't', () => merge([[Cap(.097 * k, .24, 12), T(0, -.21, 0), ...Tr], ...(gear ? [[RB(.13 * k, .2, .05, .02), T(0, -.2, -.1 * k), ...P], [RB(.06, .14, .1, .02), T(.09 * k, -.15, 0), ...Nv]] : []), ...(off ? [1, -1].map(x => [B(.01, .36, .03), T(x * .097 * k, -.21, 0), ...Gd]) : [])]));
    const shin = memo(name + 's', () => merge([[Sp(.072, 12, 8), T(0, 0, -.02), ...Tr], [Cap(.075 * k, .2, 12), T(0, -.2, 0), ...Tr], [Cy(.082 * k, .09 * k, .17, 12), T(0, -.35, 0), ...Bt], [RB(.12 * k, .09, .3, .04), T(0, -.455, -.06), ...Bt], [RB(.125 * k, .03, .31, .01), T(0, -.5, -.06), 0x0a0a0c, .9, 0],
      ...(gear ? [[RB(.12 * k, .24, .05, .02), T(0, -.2, -.085), ...P], [RB(.13 * k, .1, .07, .03), T(0, -.01, -.07), ...P]] : [])]));
    return { upper, head, visor: null, thigh, shin, glow: null, k };
  }
  // ---- Atlas combat frame: boxy navy plates, gold chevrons, exposed joints, a sensor head with a scanning lens (no face)
  function frameGeo(s) {
    const k = 1.22, gx = .13, sx = .3, Nv = [s.N, .45, .55], P = [s.N2, .4, .6], Gd = [s.G, .3, .85], Dm = [0x23262c, .4, .9], St = [0x8a9098, .3, 1], Ds = [0x07090c, .1, .6];
    const upper = memo('frame-u', () => {
      const U = [[RB(.34, .16, .22, .04), T(0, .02, 0), ...Dm], [RB(.32, .22, .22, .05), T(0, .22, 0), ...Dm], [RB(.54, .32, .32, .07), T(0, .47, 0), ...Nv], [RB(.5, .06, .3, .02), T(0, .3, 0), ...P],
        [B(.2, .03, .01), T(.09, .5, -.166, 0, 0, .5), ...Gd], [B(.2, .03, .01), T(-.09, .5, -.166, 0, 0, -.5), ...Gd], [B(.12, .07, .01), T(-.16, .34, -.166), ...Gd], [B(.08, .03, .01), T(.15, .36, -.166), 0x07090c, .5, .3],
        ...[1, -1].flatMap(x => [[Sp(.1, 12, 8), T(x * sx, .57, 0), ...Dm], [RB(.17, .1, .21, .04), T(x * (sx + .03), .65, 0, 0, 0, -x * .25), ...Nv], [B(.1, .014, .02), T(x * (sx + .03), .705, 0, 0, 0, -x * .25), ...Gd], [Cy(.014, .014, .22, 6), T(x * .1, .2, -.12), ...St]]),
        [RB(.36, .42, .16, .04), T(0, .44, .24), ...P], [B(.3, .03, .01), T(0, .58, .32), ...Gd], ...[-1, 1].map(x => [Cy(.04, .05, .14, 10), T(x * .1, .66, .26), ...Dm]), [Cy(.004, .004, .4, 5), T(.14, .8, .26), ...Dm],
        [...seg(sx, .56, 0, sx, .33, -.06, .055), ...St], [Sp(.065, 10, 8), T(sx, .33, -.06), ...Dm], [...seg(sx, .33, -.06, gx + .02, .3, -.33, .068), ...Nv], [RB(.1, .1, .13, .03), T(gx + .02, .3, -.35), ...Dm],
        [...seg(-sx, .56, 0, -sx + .02, .34, -.2, .055), ...St], [Sp(.065, 10, 8), T(-sx + .02, .34, -.2), ...Dm], [...seg(-sx + .02, .34, -.2, gx - .03, .3, -.7, .068), ...Nv], [RB(.1, .1, .13, .03), T(gx - .03, .31, -.72), ...Dm],
        ringAt(sx, .33, -.06, gx + .02, .3, -.33, .7, .07, .01, Gd), ringAt(-sx + .02, .34, -.2, gx - .03, .3, -.7, .72, .07, .01, Gd), ...uenRifleParts(gx, Gd)];
      return merge(U);
    });
    const head = memo('frame-h', () => merge([[Cy(.055, .065, .14, 10), T(0, -.01, .0), ...Dm], [RB(.2, .18, .22, .05), T(0, .13, .01), ...P], [RB(.19, .075, .03, .01), T(0, .135, -.108), ...Ds], [RB(.12, .05, .08, .02), T(0, .04, -.085), ...Dm], [B(.02, .012, .2), T(0, .224, .01), ...Gd],
      ...[1, -1].flatMap(x => [[Cy(.04, .04, .05, 10), T(x * .11, .13, .01, 0, 0, Z), ...Dm], [RB(.03, .12, .16, .02), T(x * .102, .12, .02), ...Nv]]), [Sp(.045, 10, 8), T(0, .235, -.04, 0, 0, 0, 1, .55, 1), ...Dm], [Cy(.004, .004, .18, 5), T(.08, .31, .07), ...Dm]]));
    const thigh = memo('frame-t', () => merge([[Sp(.09, 10, 8), T(0, -.01, 0), ...Dm], [Cap(.075, .24, 10), T(0, -.21, 0), ...Dm], [RB(.17, .28, .16, .05), T(0, -.2, -.03), ...Nv], [B(.02, .2, .01), T(0, -.2, -.112), ...Gd], [Cy(.015, .015, .3, 6), T(0, -.2, .1), ...St]]));
    const shin = memo('frame-s', () => merge([[Sp(.085, 10, 8), T(0, 0, -.02), ...Dm], [Cap(.07, .22, 10), T(0, -.2, 0), ...Dm], [RB(.15, .3, .14, .05), T(0, -.2, -.03), ...Nv], [Cy(.02, .02, .3, 6), T(0, -.2, .09), ...St], [RB(.17, .1, .34, .04), T(0, -.455, -.07), ...Dm], [RB(.175, .03, .35, .01), T(0, -.5, -.07), 0x0a0a0c, .9, 0], [B(.1, .02, .05), T(0, -.43, -.24), ...Gd]]));
    const visor = merge([[B(.15, .018, .01), T(0, .135, -.126)]]);
    return { upper, head, visor, thigh, shin, glow: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .1, metalness: .6, emissive: 0xffa830, emissiveIntensity: 2.4 }), k };
  }
  // ---- Vharek (living aliens): grey skin, elongated crested skull, slanted red eyes, tusked mandibles; dark iron armour over the body
  function skinGeo0(name) { /* round-1 primitive build, kept as the fallback (?sculpt=0 / bake failure) */
    if (cache[name]) return cache[name];
    const s = SKINS[name], k = s.bulk ? 1.2 : s.lean ? .88 : 1, A = [s.A, .6, s.am * .55], D = [s.D, .86, 0], Tm = [s.T, .55, .3], Sk = [mix(s.skin, 0x0c0808, .08), .5, 0], Sd = [mix(s.skin, 0x1a0f12, .4), .6, 0], Sm = [mix(s.skin, 0x2a1418, .22), .55, 0], Cl = [mix(s.A, s.T, .08), .95, 0];
    const sx = .27 * k, gx = .13;
    const upper = merge([
      [Sp(.15), T(0, .02, 0, 0, 0, 0, 1.15 * k, .75, .9), ...D], [Cy(.15, .15, .07, 16), T(0, .1, 0, 0, 0, 0, 1.1 * k, 1, .85), ...GUN], [Cap(.125, .1, 12), T(0, .2, 0, 0, 0, 0, 1.1 * k, 1, .85), ...D],
      [lathe([[.1, .26], [.17, .3], [.2, .42], [.2, .52], [.15, .6], [.07, .645]]), T(0, 0, 0, 0, 0, 0, 1.33 * k, 1, .95), ...Sm], [RB(.3 * k, .24, .06, .03), T(0, .5, -.2), ...A], [RB(.2 * k, .05, .05, .02), T(0, .38, -.22), ...A],
      ...[1, -1].flatMap(x => [[B(.2 * k, .012, .01), T(x * .1 * k, .44 + .04, -.172, 0, 0, x * .1), 0x20100f, .8, 0], [B(.2 * k, .012, .01), T(x * .1 * k, .39, -.176, 0, 0, x * .1), 0x20100f, .8, 0]]),
      [RB(.27 * k, .17, .07, .03), T(0, .47, -.165), ...Tm], [RB(.09, .04, .02, .008), T(-.06 * k, .5, -.203), ...Tm], [new THREE.TorusGeometry(.085, .03, 8, 14), T(0, .64, 0, Z), ...Sd],
      [RB(.28, .36, .13, .045), T(0, .44, .2), ...GUN], [Cap(.045, .2), T(.08, .46, .275), ...A], [Cap(.045, .2), T(-.08, .46, .275), ...A],
      [Sp(.1), T(sx + .01, .6, 0, 0, 0, -.4, 1.3 * k, .62, 1.3), ...Tm], [Sp(.1), T(-sx - .01, .6, 0, 0, 0, .4, 1.3 * k, .62, 1.3), ...Tm], [RB(.1, .17, .13, .03), T(.17 * k, .0, 0), ...A], [RB(.1, .17, .13, .03), T(-.17 * k, .0, 0), ...A],
      [...seg(sx, .56, 0, sx, .33, -.06, .066), ...Sd], [...seg(sx, .33, -.06, gx + .02, .3, -.33, .052), ...Sk], [...seg(sx, .33, -.06, sx - .05, .31, -.2, .066), ...A], [Sp(.056), T(gx + .02, .3, -.34), ...Sk], ...[-1, 0, 1].map(i => [new THREE.ConeGeometry(.009, .05, 5), T(gx + .02 + i * .025, .3, -.4, -Z), 0x1a1214, .4, .3]),
      [...seg(-sx, .56, 0, -sx + .02, .34, -.2, .066), ...Sd], [...seg(-sx + .02, .34, -.2, gx - .03, .3, -.7, .052), ...Sk], [...seg(-sx + .02, .34, -.2, -sx - .02, .32, -.42, .066), ...A], [Sp(.056), T(gx - .03, .31, -.71), ...Sk], ...[-1, 0, 1].map(i => [new THREE.ConeGeometry(.009, .05, 5), T(gx - .03 + i * .025, .31, -.77, -Z), 0x1a1214, .4, .3]),
      [...seg(0, .6, .03, 0, .73, -.06, .062), ...Sk], [Sp(.1, 12, 8), T(0, .64, .05, 0, 0, 0, 1.5, .75, 1), ...Sd], ...[.64, .68, .72].map(y => [new THREE.TorusGeometry(.06, .01, 5, 12), T(0, y, y * .0 - (y - .6) * .6 + .03, Z + .5, 0, 0), ...Sd]),
      /* sculpting: elbow spurs, forearm and shoulder muscle bulges, dorsal spines, thick neck tendons */
      ...[1, -1].flatMap(x => [[new THREE.ConeGeometry(.022, .12, 6), T(x * (sx + .04), .335, -.02 - (x < 0) * .18, 0, 0, -x * 1.9), ...Sd], [Sp(.062), T(x > 0 ? sx : -sx + .02, x > 0 ? .33 : .34, x > 0 ? -.06 : -.2, 0, 0, 0, 1.25, 1, 1.25), ...Sk], [Sp(.07), T(x * (sx - .01), .52, 0, 0, 0, 0, .95, 1.5, 1), ...Sm],
        [...seg(x * .045, .66, .07, x * .1, .55, -.02, .016), ...Sd]]),
      ...[0, 1, 2].map(i => [new THREE.ConeGeometry(.018 - i * .003, .12 - i * .02, 6), T(0, .56 - i * .13, .28 + i * .01, -.9, 0, 0), ...Sd]),
      ...rifleParts(gx, Tm)]);
    // head, local to the neck pivot: skull sweeps back, face is narrow and noseless, mandible tusks flank a wide dark mouth
    const eyeP = [1, -1].map(x => [Sp(.02, 8, 6), T(x * .052, .128, -.112, 0, 0, x * .4, 2.1, .75, .9)]);
    const head = merge([[Cy(.052, .068, .14, 10), T(0, -.02, .02, .2), ...Sk], [Sp(.1, 20, 14), T(0, .14, .05, 0, 0, 0, .92, 1.08, 1.7), ...Sk], [Sp(.07, 14, 10), T(0, .085, -.07, 0, 0, 0, .88, 1.05, 1.05), ...Sk], [Sp(.045, 12, 8), T(0, .03, -.07, 0, 0, 0, .9, .9, 1.15), ...Sk],
      [RB(.17, .03, .07, .012), T(0, .158, -.1, .15), ...Sd], ...[1, -1].map(x => [Sp(.03, 8, 6), T(x * .05, .128, -.1, 0, 0, x * .4, 1.5, .7, .8), ...Sd]),
      ...[1, -1].map(x => [B(.006, .016, .01), T(x * .011, .078, -.138), 0x1a1214, .5, 0]), [B(.075, .009, .02), T(0, .04, -.112), 0x1a0e10, .5, 0],
      ...[1, -1].flatMap(x => [[new THREE.ConeGeometry(.007, .045, 5), T(x * .036, .052, -.122), 0xcfc8b0, .4, 0], [...seg(x * .055, .06, -.085, x * .07, -.005, -.115, .011), ...Sd], [new THREE.ConeGeometry(.016, .075, 5), T(x * .105, .15, .07, 0, 0, -x * (Z - .35)), ...Sd]]),
      ...[1, -1].flatMap(x => [[Sp(.026, 8, 6), T(x * .062, .1, -.098, 0, 0, 0, 1, .8, 1.2), ...Sm], [...seg(x * .03, .0, -.02, x * .045, -.075, -.1, .014), ...Sd]]), [Sp(.04, 10, 8), T(0, -.012, -.09, 0, 0, 0, 1, .8, 1.1), ...Sm],
      ...(s.helm ? [[new THREE.SphereGeometry(.105, 16, 10, Math.PI / 2 - 1.3, 2.6, .3, 1.7), T(0, .14, .05, 0, 0, 0, .92 * 1.06, 1.08 * 1.06, 1.7 * 1.04), ...A]] : [[Sp(.045, 8, 6), T(0, .2, -.02, 0, 0, 0, 1.6, .5, 2.6), ...Sd], [RB(.15, .012, .05, .006), T(0, .19, -.115, .1), ...Sd]]),
      ...(s.crest ? [[RB(.022, .05, .34, .01), T(0, .252, .09, .3), ...Sd], [B(.01, .008, .26), T(0, .283, .09, .3), ...Tm], ...[0, 1, 2, 3].map(i => [new THREE.ConeGeometry(.012, .05, 5), T(0, .27 - i * .012, .0 + i * .085, -.3 + i * .15), ...Sd])] : []),
      ...(s.horns ? [[new THREE.ConeGeometry(.04, .3, 8), T(.13, .3, 0, 0, 0, -.5), ...Tm], [new THREE.ConeGeometry(.04, .3, 8), T(-.13, .3, 0, 0, 0, .5), ...Tm]] : [])]);
    const visor = merge(eyeP);
    // digitigrade legs: thigh slopes forward to the knee, calf swings back to a thin ankle, a toed foot points forward. Cloth thigh wraps, skin lower leg, flat armour plates (no ball joints)
    const thigh = merge([[...seg(0, -.02, .09, 0, -.43, 0, .105 * k), ...Cl], [...seg(0, -.02, .09, 0, -.2, .05, .115 * k), ...Cl], [RB(.15 * k, .22, .05, .02), T(0, -.2, -.075 * k, .3), ...A], [RB(.17 * k, .05, .13, .02), T(0, -.43, -.03), ...A], [Cy(.113 * k, .113 * k, .035, 10), T(0, -.12, .06, .5), ...Tm], [new THREE.ConeGeometry(.026, .1, 6), T(0, -.43, -.1, -Z * .8), ...Sd]]);
    const shin = merge([[...seg(0, -.02, .02, 0, -.2, .1, .078 * k), ...Cl], [...seg(0, -.2, .1, 0, -.36, .1, .042), ...Sd], [...seg(0, -.36, .1, 0, -.47, -.04, .045), ...Sd], [RB(.14 * k, .03, .2, .02), T(0, -.49, -.1), 0x1a1214, .8, 0], [RB(.09 * k, .2, .045, .015), T(0, -.2, -.065, -.15), ...A],
      ...[-1, 0, 1].map(i => [new THREE.ConeGeometry(.012, .06, 5), T(i * .04, -.49, -.2, -Z), 0x1a1214, .4, .3])]);
    const glow = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .08, metalness: .6, emissive: s.glow, emissiveIntensity: 2.6 });
    const cloak = s.cloak ? merge([[cloakGeo(.66, -.62, .2 * k, .43 * k, 2.1, 5, .08), null, s.cloak, .95, 0]]) : null;
    const hood = s.hood ? merge([[new THREE.SphereGeometry(.152, 14, 10, -.55, Math.PI + 1.1, 0, 1.95), T(0, .135, .045, 0, 0, 0, 1.02, 1.16, 1.66), s.cloak, .95, 0], [new THREE.ConeGeometry(.1, .24, 8), T(0, .2, .27, 1.1), s.cloak, .95, 0]]) : null;
    const plates = s.plates ? merge([[RB(.34 * k, .14, .26, .04), T(0, .66, .0), ...A], [RB(.12, .28, .22, .04), T(sx + .12, .52, 0, 0, 0, -.3), ...A], [RB(.12, .28, .22, .04), T(-sx - .12, .52, 0, 0, 0, .3), ...A], [RB(.3 * k, .2, .05, .03), T(0, .3, -.17), ...A]]) : null;
    return cache[name] = { upper, head, visor, thigh, shin, glow, k, cloak, hood, plates };
  }
  // ---- Vharek, sculpted (fps-sculpt.js): flesh, plate armour, cloth and straps are baked SDF meshes (shared per body scale, tinted per kind); lathe pauldrons/belt/collar, rifle, spines and claws stay bevelled primitives.
  function skinGeo(name, lo = 0) {
    const ck = name + ':L' + lo; if (cache[ck]) return cache[ck];
    let bk; try { bk = bakeAlien(SKINS[name].bulk ? 1.2 : SKINS[name].lean ? .88 : 1, lo); } catch (e) { console.warn('[fps] WARN sculpt:', e.message); return null; }
    const s = SKINS[name], k = s.bulk ? 1.2 : s.lean ? .88 : 1, A = [s.A, .6, s.am * .55], Tm = [s.T, .55, .3], Sd = [mix(s.skin, 0x1a0f12, .4), .6, 0], skin = mix(s.skin, 0x0c0808, .08);
    const sx = .27 * k, gx = .13, tn = (g, f = 0) => tint(g, f ? mix(skin, 0x2a1418, f) : skin), Ap = mix(s.A, 0x6a6460, .24), ar = bk.arm, cloth = mix(0x14100d, s.skin, .1), RV = [0x6a645e, .4, .8]; DET = lo ? .45 : 1;
    const N = lo ? 8 : 18, lat = (pts, sc) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0] * sc, p[1])), N); // ascending y = outward normals
    const PAULD = [[.086, -.1], [.1, -.088], [.113, -.082], [.117, -.07], [.108, -.062], [.108, -.05], [.12, -.043], [.127, -.03], [.123, -.018], [.112, -.012], [.115, 0], [.122, .014], [.12, .03], [.105, .058], [.075, .09], [.04, .108], [0, .113]];
    const GORG = [[.09, 0], [.108, .008], [.118, .028], [.114, .04], [.1, .044], [.103, .06], [.095, .075]], BELT = [[.15, 0], [.158, .008], [.161, .04], [.158, .085], [.15, .092]];
    try {
      const upper = cat([merge([
        [lat(BELT, 1), T(0, .025, 0, 0, 0, 0, 1.18 * k, 1, .98), ...A], [RB1(.09, .085, .035, .012), T(0, .07, -.158 * k - .005), ...Tm], [RB1(.07, .08, .06, .015), T(.2 * k, .065, -.04), ...GLV], [RB1(.07, .08, .06, .015), T(-.2 * k, .065, -.04), ...GLV], [RB1(.12, .07, .05, .015), T(0, .06, .16), ...GLV],
        [lat(GORG, 1), T(0, .572, .02, 0, 0, 0, 1.2 * k, 1, .9), ...A],
        ...[1, -1].flatMap(x => [[lat(PAULD, 1), T(x * (sx + .02), .58, 0, 0, 0, -x * .28, 1, 1, .95), ...A], [new THREE.TorusGeometry(.128, .005, 5, N).rotateX(Z).translate(0, -.03, 0), T(x * (sx + .02), .58, 0, 0, 0, -x * .28, 1, 1, .95), ...Tm]]),
        ...(lo ? [] : [[.09, .545], [-.09, .545], [.14, .43], [-.14, .43], [.1, .35], [-.1, .35]].map(([x, y]) => [Sp(.009, 6, 4), T(x * k, y, -.205 + Math.abs(x) * .05), ...RV])),
        [RB1(.28, .36, .13, .045), T(0, .44, .2), ...GUN], [Cap(.045, .2), T(.08, .46, .275), ...A], [Cap(.045, .2), T(-.08, .46, .275), ...A],
        [...seg(sx, .33, -.06, sx - .05, .31, -.2, .066), ...A], ...[-1, 0, 1].map(i => [new THREE.ConeGeometry(.009, .05, 5), T(gx + .02 + i * .025, .3, -.4, -Z), 0x1a1214, .4, .3]),
        [...seg(-sx + .02, .34, -.2, -sx - .02, .32, -.42, .066), ...A], ...[-1, 0, 1].map(i => [new THREE.ConeGeometry(.009, .05, 5), T(gx - .03 + i * .025, .31, -.77, -Z), 0x1a1214, .4, .3]),
        ...[1, -1].map(x => [new THREE.ConeGeometry(.022, .12, 6), T(x * (sx + .04), .335, -.02 - (x < 0) * .18, 0, 0, -x * 1.9), ...Sd]),
        ...[0, 1, 2].map(i => [new THREE.ConeGeometry(.018 - i * .003, .12 - i * .02, 6), T(0, .56 - i * .13, .28 + i * .01, -.9, 0, 0), ...Sd]),
        ...rifleParts(gx, Tm, lo)]), tn(bk.torso, .22), ...bk.arms.map(g => tn(g, .3)), tint(ar.chest, Ap), tint(ar.lames, Ap), tint(ar.tass, Ap), tint(ar.back, Ap), tint(ar.cloth, cloth), ...(ar.strap ? [tint(ar.strap, 0x3a2a1c)] : [])]);
      const head = cat([merge([
        ...[1, -1].map(x => [new THREE.ConeGeometry(.005, .026, 5), T(x * .034, .05, -.118, 0, 0, x * .12), 0x4f493c, .6, 0]),
        ...(s.helm && s.crest ? [[RB1(.016, .045, .3, .008), T(0, .252, .07, -.12), ...A], [B(.008, .006, .24), T(0, .278, .07, -.12), ...Tm]] : []),
        ...(s.horns ? [[new THREE.ConeGeometry(.03, .26, 8), T(.115, .3, .02, 0, 0, -.55), 0x4a4038, .45, .2], [new THREE.ConeGeometry(.03, .26, 8), T(-.115, .3, .02, 0, 0, .55), 0x4a4038, .45, .2]] : [])]), tn(s.helm ? bk.headH : bk.head), ...(s.helm ? [tint(ar.helm, Ap)] : [])]);
      const visor = merge([1, -1].map(x => [Sp(.011, 8, 6), T(x * .052, .128, -.1, 0, 0, x * .4, 2.0, .6, .8)]));
      const thigh = cat([merge([[new THREE.ConeGeometry(.026, .1, 6), T(0, -.43, -.1, -Z * .8), ...Sd]]), tn(bk.thigh, .2), tint(ar.cuisse, Ap)]);
      const shin = cat([merge([[RB1(.14 * k, .03, .2, .02), T(0, -.505, -.1), 0x1a1214, .8, 0], ...[-1, 0, 1].map(i => [new THREE.ConeGeometry(.012, .06, 5), T(i * .04, -.49, -.245, -Z), 0x1a1214, .4, .3])]), tn(bk.shin, .12), tint(ar.greave, Ap)]);
      const glow = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .08, metalness: .6, emissive: s.glow, emissiveIntensity: 2.6 });
      const cloak = s.cloak ? merge([[cloakGeo(.66, -.62, .2 * k, .43 * k, 2.1, 5, .08), null, s.cloak, .95, 0]]) : null;
      const hood = s.hood ? merge([[new THREE.SphereGeometry(.152, 14, 10, -.55, Math.PI + 1.1, 0, 1.95), T(0, .135, .045, 0, 0, 0, 1.02, 1.16, 1.66), s.cloak, .95, 0], [new THREE.ConeGeometry(.1, .24, 8), T(0, .2, .27, 1.1), s.cloak, .95, 0]]) : null;
      const plates = s.plates ? merge([[RB1(.34 * k, .14, .26, .04), T(0, .66, .0), ...A], [RB1(.12, .28, .22, .04), T(sx + .12, .52, 0, 0, 0, -.3), ...A], [RB1(.12, .28, .22, .04), T(-sx - .12, .52, 0, 0, 0, .3), ...A], [RB1(.3 * k, .2, .05, .03), T(0, .3, -.17), ...A]]) : null;
      return cache[ck] = { upper, head, visor, thigh, shin, glow, k, cloak, hood, plates };
    } finally { DET = 1; }
  }
  function humanoid(name, scale, team, bm = mat, cm = clothM, who = null) {
    if (bm === alienM) bm = alienMat(); else if (bm === machM) bm = machineMat(); /* own material per body (same program): its seed/LOD uniforms upload when the material switches */
    const s = SKINS[name]; let sg;
    let sg1 = null; /* sg1 = far-LOD geometry set (sculpted aliens only) */
    if (s.human) { const h = hashS(who || '#' + seedN++); sg = humanGeo(name, s, s.sk ?? h % 5, s.hr ?? (h >> 4) % 5); } else if (s.frame) sg = frameGeo(s); else { const safe = l => { try { return skinGeo(name, l); } catch (e) { console.warn('[fps] WARN sculpt:', e.message); return null; } }; /* any failure → primitive body, never a dead run */ sg = SCULPT ? safe(0) : null; if (sg) sg1 = safe(1); else sg = skinGeo0(name); }
    const part = (g0, g1) => { if (!g1) return mk(g0, bm); const o = new THREE.Group(), l = new THREE.LOD(); l.addLevel(mk(g0, bm), 0); l.addLevel(mk(g1, bm), LOD_D); o.add(l); return o; };
    const g = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group();
    upper.position.y = .95; upper.add(part(sg.upper, sg1?.upper)); head.position.y = .7; head.add(part(sg.head, sg1?.head)); if (sg.visor) head.add(mk(sg.visor, sg.glow)); upper.add(head); head.scale.setScalar(s.human ? 1.1 : s.frame ? 1 : 1.22); if (!s.human && !s.frame) head.position.set(0, .68, -.07); // aliens: head juts forward from a hunched back
    if (sg.cloak) { const c = mk(sg.cloak, cm); c.castShadow = false; upper.add(c); } if (sg.hood) { const h = mk(sg.hood, cm); h.castShadow = false; head.add(h); } if (sg.plates) upper.add(mk(sg.plates));
    const leg = s => { const t = part(sg.thigh, sg1?.thigh), sh = part(sg.shin, sg1?.shin); t.position.set(s * .115 * sg.k, .95, 0); sh.position.y = -.43; t.add(sh); return [t, sh]; };
    const [legL, shinL] = leg(-1), [legR, shinR] = leg(1);
    const flash = fx1(new THREE.Mesh(flashG, flashM[team])); flash.position.set(.13, .385, -1.14); flash.visible = false; upper.add(flash);
    g.add(upper, legL, legR, blob(1.5)); g.scale.setScalar(scale);
    const m = { group: g, upper, head, legL, legR, shinL, shinR, flash };
    if (s.frame) { // scanning sensor lens that sweeps the visor slit
      const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .95, .8).multiplyScalar(4) }), lens = new THREE.Mesh(Sp(.014, 8, 6), lm); lens.position.set(0, .135, -.131); head.add(lens); live(lens, t => { lens.position.x = Math.sin(t * 1.7) * .062; }); }
    return m;
  }
  let droneG, coreG;
  function drone() {
    const H = [0x3a3437, .4, .85], R = [0x8f1c15, .45, .5];
    droneG ||= { body: merge([[lathe([[0, -.16], [.2, -.14], [.34, -.04], [.36, .02], [.26, .1], [.1, .15], [0, .16]], 22), null, ...H], [new THREE.TorusGeometry(.37, .028, 8, 24), T(0, 0, 0, Z), ...GUN],
        [Cy(.11, .13, .12, 14), T(0, 0, -.29, Z), ...GUN], [B(.34, .03, .09), T(.42, 0, 0), ...GUN], [B(.34, .03, .09), T(-.42, 0, 0), ...GUN],
        [Cap(.062, .3), T(.56, -.02, -.02, Z), ...R], [Cap(.062, .3), T(-.56, -.02, -.02, Z), ...R], [Cy(.018, .018, .26, 8), T(.56, -.02, -.32, Z), ...GUN], [Cy(.018, .018, .26, 8), T(-.56, -.02, -.32, Z), ...GUN],
        [Cy(.007, .007, .26, 6), T(.1, .26, .1), ...GUN], [Cy(.12, .16, .07, 14), T(0, -.17, 0), ...GUN], [RB(.16, .05, .2, .02), T(0, .15, .08), ...R],
        ...[0, 1, 2, 3, 4, 5].map(i => [B(.03, .02, .1), T(Math.cos(i * 1.047) * .29, .075, Math.sin(i * 1.047) * .29, 0, -i * 1.047 + Z, 0), ...GUN])]),
      eye: merge([[Sp(.075, 12, 8), T(0, 0, -.335)], [Cy(.105, .105, .012, 14), T(0, -.207, 0)], [Sp(.022, 6, 4), T(.56, -.02, .15)], [Sp(.022, 6, 4), T(-.56, -.02, .15)]]),
      glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a22).multiplyScalar(2.6) }) };
    const g = new THREE.Group(), upper = new THREE.Group(); upper.add(mk(droneG.body, machM), mk(droneG.eye, droneG.glow));
    const flash = fx1(new THREE.Mesh(flashG, flashM[1])); flash.position.set(0, -.02, -.5); flash.scale.setScalar(.7); flash.visible = false; upper.add(flash);
    const b = blob(1.4); g.add(upper, b);
    return { group: g, upper, flash, blob: b };
  }
  function core() {
    const H = [0x2c262b, .42, .9];
    coreG ||= { body: merge([[lathe([[0, 0], [.72, 0], [.74, .12], [.56, .3], [.45, .36], [0, .36]], 20), null, ...H], [lathe([[0, 2.0], [.45, 2.0], [.56, 2.06], [.6, 2.3], [.3, 2.42], [0, 2.42]], 20), null, ...H],
        ...[0, 1, 2, 3].map(i => { const a = i * Z + .78; return [...seg(Math.cos(a) * .5, .34, Math.sin(a) * .5, Math.cos(a) * .44, 2.02, Math.sin(a) * .44, .04), ...GUN]; }),
        ...[.7, 1.2, 1.7].map(y => [new THREE.TorusGeometry(.46, .035, 8, 24), T(0, y, 0, Z), 0x8a9098, .3, 1])]), in: Cy(.3, .3, 1.66, 20) };
    const g = new THREE.Group(); g.add(mk(coreG.body, machM)); const gm = new THREE.MeshBasicMaterial({ color: 0xd040ff }), i = new THREE.Mesh(coreG.in, gm); i.position.y = 1.18; g.add(i, blob(2.4));
    return { group: g, glowMat: gm };
  }
  function tag(name) {
    const c = cv(256, 64), x = c.getContext('2d'); x.font = '500 24px Inter,Helvetica,Arial,sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(8,8,8,.6)'; const w = x.measureText(name).width + 24; x.fillRect(128 - w / 2, 4, w, 36);
    x.fillStyle = '#f2f2f2'; x.fillText(name, 128, 31); x.beginPath(); x.moveTo(118, 44); x.lineTo(138, 44); x.lineTo(128, 60); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = fx1(new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false }))); s.scale.set(1.5, .375, 1); s.renderOrder = 5; return s;
  }
  // ---- four-legged siege walker. World-sized (~2.3 m tall, scale argument ignored). Diagonal leg pairs follow legL/legR (driven by fps.js animate()).
  function walker() {
    const g = new THREE.Group(), upper = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), legs = [];
    const H = [0x403c3a, .4, .85], R = [0x86261d, .5, .65], D2 = [0x1c1b1d, .5, .8];
    upper.position.y = .95; body.position.y = .55; upper.add(body);
    const bm = mkM(merge([[RB(1.35, .52, 1.8, .16), null, ...H], [RB(.95, .2, 1.25, .08), T(0, .33, .08), ...R], [RB(1.2, .12, 1.4, .05), T(0, -.28, .0), ...D2],
      ...[-1, 1].flatMap(x => [[RB(.28, .34, .95, .06), T(x * .8, .06, .05), ...R], [Cy(.05, .05, .5, 8), T(x * .8, .1, -.7, Z), ...GUN], [Cy(.07, .07, .08, 8), T(x * .8, .1, -.95, Z), ...GUN]]),
      [RB(.8, .46, .12, .04), T(0, .02, .93), ...D2], ...[-.28, 0, .28].map(x => [B(.1, .34, .14), T(x, .5, .55), ...GUN]), [Cy(.04, .04, .9, 6), T(.6, .62, .5, .2, 0, .1), ...GUN], [Cy(.012, .012, .5, 5), T(-.5, .9, .6), ...GUN]]));
    body.add(bm);
    const ventMat = new THREE.MeshBasicMaterial({ color: 0xff8020 }), vent = new THREE.Mesh(merge([...[-2, -1, 0, 1, 2].map(i => [B(.6, .045, .06), T(0, .02 + i * .075, .995)]), [Cy(.07, .09, .1, 8), T(-.32, .02, 1.0, Z)], [Cy(.07, .09, .1, 8), T(.32, .02, 1.0, Z)]]), ventMat); body.add(vent);
    const hc = new THREE.Color(), hot = new THREE.Color(0xff7a18), cool = new THREE.Color(0xc02808);
    live(vent, t => { const f = .55 + .45 * Math.sin(t * 3.1); ventMat.color.copy(cool).lerp(hot, f).multiplyScalar(1.6 + f * 1.3); });
    head.position.set(0, .98, -.5); const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3010).multiplyScalar(2.6) });
    head.add(mkM(merge([[Sp(.3, 16, 10), T(0, .1, 0, 0, 0, 0, 1.15, .7, 1.25), ...H], [Cy(.3, .34, .1, 16), T(0, -.04, 0), ...D2], [Cy(.075, .095, 1.2, 12), T(.24, .08, -.95, Z), ...GUN], [Cy(.075, .095, 1.2, 12), T(-.24, .08, -.95, Z), ...GUN],
      [Cy(.1, .1, .16, 12), T(.24, .08, -1.6, Z), ...D2], [Cy(.1, .1, .16, 12), T(-.24, .08, -1.6, Z), ...D2], [RB(.5, .1, .3, .04), T(0, .3, .05), ...R], [Cy(.012, .012, .36, 5), T(.18, .42, .1), ...GUN]])), new THREE.Mesh(merge([[Sp(.075, 10, 8), T(0, .13, -.38)], [Sp(.04, 8, 6), T(.14, .2, -.33)], [Sp(.04, 8, 6), T(-.14, .2, -.33)]]), eyeM));
    upper.add(head); const flash = fx1(new THREE.Mesh(flashG, flashM[1])); flash.position.set(0, .08, -1.8); flash.scale.setScalar(1.2); flash.visible = false; head.add(flash);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(x * .62, 1.38, z * .62);
      hip.add(mkM(merge([[Sp(.18), null, ...R], [...seg(0, 0, 0, x * .6, -.55, z * .2, .15), ...H], [RB(.26, .2, .32, .05), T(x * .3, -.26, z * .1, 0, 0, -x * .5), ...R]])));
      knee.position.set(x * .6, -.55, z * .2); knee.add(mkM(merge([[Sp(.14), null, ...R], [...seg(0, 0, 0, x * .2, -.72, z * .05, .115), ...GUN], [RB(.2, .4, .22, .04), T(x * .08, -.34, z * .02, 0, 0, -x * .2), ...R], [RB(.44, .12, .6, .04), T(x * .2, -.77, z * .07), ...H], [RB(.46, .03, .62, .01), T(x * .2, -.82, z * .07), 0x0a0a0c, .9, 0]])));
      hip.add(knee); g.add(hip); legs.push({ hip, knee, pair: x * z > 0 ? 0 : 1 });
    }
    const legL = new THREE.Object3D(), legR = new THREE.Object3D(), shinL = new THREE.Object3D(), shinR = new THREE.Object3D();
    live(bm, () => { for (const l of legs) { const a = l.pair ? legR : legL, s = l.pair ? shinR : shinL; l.hip.rotation.x = a.rotation.x * .5; l.knee.rotation.x = Math.max(0, -s.rotation.x - .04) * .8; } });
    g.add(upper, blob(3.8));
    return { group: g, upper, head, legL, legR, shinL, shinR, legs, vent, ventMat, flash, glowMat: undefined };
  }
  // ---- mite: small kamikaze drone with a blinking lamp. Designed .84 wide.
  function mite() {
    const g = new THREE.Group(), upper = new THREE.Group(), Dm = [0x4a3f3d, .5, .8], Rm = [0x8f1c15, .45, .5];
    const prongs = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3; prongs.push([...seg(Math.cos(a) * .2, .0, Math.sin(a) * .2, Math.cos(a) * .42, -.17, Math.sin(a) * .42, .025), ...GUN], [Sp(.03, 6, 4), T(Math.cos(a) * .42, -.17, Math.sin(a) * .42), ...Rm]); }
    upper.add(mkM(merge([[Sp(.26, 16, 10), T(0, 0, 0, 0, 0, 0, 1, .72, 1), ...Dm], [new THREE.TorusGeometry(.29, .03, 8, 20), T(0, -.02, 0, Z), ...GUN], [Cy(.13, .16, .15, 10), T(0, -.2, 0), ...Rm], [Cy(.15, .15, .035, 10), T(0, -.2, 0), 0xc8a020, .5, .4],
      [RB(.2, .08, .16, .03), T(0, .12, .05), ...GUN], [Cy(.008, .008, .26, 5), T(.1, .3, .08), ...GUN], [B(.06, .05, .08), T(0, .02, -.27), ...GUN], ...prongs])));
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xff2810 }), lamp = new THREE.Mesh(Sp(.055, 10, 8), lampMat); lamp.position.set(0, .19, -.02); upper.add(lamp);
    const on = new THREE.Color(0xff2810).multiplyScalar(4), off = new THREE.Color(0x2a0604); live(lamp, t => { lampMat.color.copy(((t * 4.2) % 1) < .3 ? on : off); });
    const jet = new THREE.Mesh(Cy(.11, .11, .012, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .8, 1).multiplyScalar(2.2) })); jet.position.y = -.285; upper.add(jet);
    const flash = fx1(new THREE.Mesh(flashG, flashM[1])); flash.position.set(0, 0, -.4); flash.scale.setScalar(.5); flash.visible = false; upper.add(flash);
    const b = blob(1); g.add(upper, b); return { group: g, upper, flash, blob: b, lamp, lampMat };
  }
  // ---- defend target: pressure pump / generator with a damaged state
  function guard() {
    const g = new THREE.Group(), dmgG = new THREE.Group(), S1 = [0x56616b, .45, .8], S2 = [0x2b2f35, .5, .8], OR = [0xb8841f, .5, .5];
    g.add(mkM(merge([[RB(1.6, .22, 1.6, .06), T(0, .11, 0), 0x34383e, .6, .7], [lathe([[0, .22], [.64, .22], [.68, .34], [.6, .5], [.6, 1.7], [.5, 1.86], [0, 1.9]], 24), null, ...S1],
      ...[.62, 1.0, 1.38, 1.66].map(y => [new THREE.TorusGeometry(.62, .04, 8, 28), T(0, y, 0, Z), ...S2]), ...[-1, 1].flatMap(x => [[Cy(.1, .1, 1.0, 10), T(x * .95, .85, 0, 0, 0, Z), 0x8a9098, .35, 1], [Cy(.3, .3, 1.1, 16), T(x * 1.2, .8, .05), ...OR], [Cy(.31, .31, .06, 16), T(x * 1.2, 1.38, .05), ...S2], [Cy(.31, .31, .06, 16), T(x * 1.2, .26, .05), ...S2], [new THREE.TorusGeometry(.13, .025, 6, 14), T(x * 1.2, 1.25, -.28, 0, 0, 0), 0xb02020, .4, .6]]),
      [RB(.5, .62, .3, .05), T(.95, .55, -.8), ...S2], [RB(.62, .3, .4, .05), T(-.9, .15, -.85), ...S2], [Cy(.012, .012, 1.0, 5), T(-.4, 2.35, .2), ...S2], [Cy(.05, .05, .18, 8), T(.4, 1.98, .3), ...S2]])));
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x40ccff }); g.add(new THREE.Mesh(merge([[B(.2, 1.0, .06), T(0, 1.1, -.62)], [new THREE.TorusGeometry(.46, .035, 6, 24), T(0, 1.88, 0, Z)], [B(.4, .12, .02), T(.95, .66, -.96)], [Sp(.045, 8, 6), T(-.4, 2.85, .2)]]), coreMat));
    // damage overlay: scorch, a sprung access plate, torn cables, hot sparks
    dmgG.add(mkM(merge([[Sp(.34, 10, 6), T(.12, .9, -.6, 0, 0, 0, 1, 1.5, .14), 0x0b0a0a, .95, 0], [Sp(.25, 10, 6), T(-.28, 1.55, -.55, 0, 0, 0, 1, 1, .12), 0x0b0a0a, .95, 0], [Sp(.3, 10, 6), T(1.2, 1.3, -.28, 0, 0, 0, 1, 1.1, .18), 0x0b0a0a, .95, 0],
      [RB(.5, .85, .05, .02), T(-.3, 1.0, -.7, 0, .0, .55), 0x4a5058, .5, .8], ...[0, 1, 2].map(i => [Cap(.012, .3, 5), T(-.05 + i * .06, .55 - i * .02, -.72, .0, 0, .5 - i * .5), 0x151515, .6, .2])])));
    const sparks = new THREE.Mesh(merge([[Sp(.03, 6, 4), T(-.2, .5, -.68)], [Sp(.025, 6, 4), T(.0, .45, -.7)], [Sp(.03, 6, 4), T(-.35, 1.0, -.72)]]), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .8, .4).multiplyScalar(4) })); dmgG.add(sparks);
    dmgG.visible = false; g.add(dmgG, blob(2.8)); let dmg = 0; const cyan = new THREE.Color(0x40ccff), red = new THREE.Color(0xff2a10), tmp = new THREE.Color();
    live(sparks, t => { sparks.visible = dmg > .6 && ((t * 9) % 1) > .55; const fl = dmg > .6 ? (Math.sin(t * 41) > -.2 ? 1 : .15) : 1; coreMat.color.copy(tmp.copy(cyan).lerp(red, Math.min(1, Math.max(0, (dmg - .3) / .6)))).multiplyScalar(2.4 * fl * (1 - dmg * .35)); });
    return { group: g, coreMat, setDamage(f) { dmg = Math.max(0, Math.min(1, f)); dmgG.visible = dmg > .3; this.dmg = dmg; } };
  }
  function limpet() {const g=new THREE.Group(),glowMat=new THREE.MeshBasicMaterial({color:0xff3820});g.add(mk(merge([[Cy(.22,.25,.13,12),T(0,.1,0),...GUN],[RB(.27,.09,.18,.02),T(0,.21,0),0x6b3620,.5,.7]])),new THREE.Mesh(merge([[Sp(.035),T(0,.28,0)]]),glowMat));return{group:g,glowMat};}
  // ---- air refill station: tank cluster, pulsing ring, status screen, floor glow so it is findable in the dark
  function station() {
    const g = new THREE.Group(), cream = [0xc5d0d7, .45, .4], teal = [0x658f9a, .35, .8];
    g.add(mk(merge([[RB(.85, 1.8, .65, .12), T(0, .9, 0), ...cream], [Cy(.17, .17, 1.3, 14), T(-.52, .95, 0), ...teal], [Cy(.17, .17, 1.3, 14), T(.52, .95, 0), ...teal], ...[.5, .9, 1.3].flatMap(y => [-.52, .52].map(x => [new THREE.TorusGeometry(.175, .02, 6, 16), T(x, y, 0, Z), ...GUN])),
      [RB(.7, .4, .1, .03), T(0, 1.45, -.34), ...GUN], [RB(.3, .24, .16, .04), T(.0, .5, -.38), ...GUN], [Cy(.045, .045, .3, 8), T(.2, .5, -.5, Z), 0xcfd4d8, .3, .9], [new THREE.TorusGeometry(.19, .035, 8, 16), T(.42, .55, -.25, 0, .7, 0), ...GUN],
      ...[0, 1, 2, 3, 4, 5].map(i => [Cap(.03, .1, 6), T(.5 + Math.cos(i * 1.2) * .1, .3 + i * .02, -.1 + Math.sin(i * 1.2) * .1, .4, i, 0), 0x2a2e33, .7, .2]), [B(.9, .06, .7), T(0, 1.81, 0), 0xd0a020, .5, .3], [B(.9, .06, .7), T(0, .03, 0), 0xd0a020, .5, .3]])));
    const gm = new THREE.MeshBasicMaterial({ color: 0x8dffc5 }); g.add(new THREE.Mesh(merge([[B(.52, .15, .015), T(0, 1.45, -.4)], [B(.1, .32, .02), T(0, .6, -.34)], [B(.32, .1, .02), T(0, .6, -.34)], [B(.5, .02, .02), T(0, 1.6, -.34)]]), gm));
    const ringM = new THREE.MeshBasicMaterial({ color: 0x40ff90 }), ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .025, 6, 28).rotateX(Math.PI / 2), ringM); ring.position.y = 2.1; g.add(ring);
    const floor = fx1(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: flashT, color: new THREE.Color(.25, 1, .6), transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }))); floor.position.y = .03; g.add(floor);
    const c1 = new THREE.Color(0x40ff90).multiplyScalar(2.4), c2 = new THREE.Color(0x103a22); live(ring, t => { const f = .5 + .5 * Math.sin(t * 2.4); ringM.color.copy(c2).lerp(c1, f); ring.position.y = 2.1 + Math.sin(t * 2.4) * .06; gm.color.setRGB(.55, 1, .78).multiplyScalar(1.6 + f * .8); });
    g.userData.ring = ring; return g;
  }
  // ---- grenades (thrown meshes, ~.1 m)
  function grenade(kind) {
    const g = new THREE.Group();
    if (kind === 'frag') g.add(mk(merge([[Sp(.05, 12, 9), T(0, 0, 0, 0, 0, 0, 1, 1.15, 1), 0x5c6448, .5, .5], ...[-.04, 0, .04].map(y => [new THREE.TorusGeometry(.0505, .006, 5, 14), T(0, y, 0, Z), 0x2c3024, .6, .4]), [Cy(.017, .02, .04, 8), T(0, .07, 0), 0x9aa0a8, .3, 1], [B(.012, .09, .02), T(.026, .06, 0, 0, 0, -.12), 0x9aa0a8, .3, 1], [new THREE.TorusGeometry(.02, .004, 5, 10), T(-.02, .08, 0, 0, Z, 0), 0xc0c4c8, .3, 1], [Cy(.052, .052, .012, 12), T(0, -.055, 0), 0xc8a020, .5, .4]])));
    else if (kind === 'arcgren') { g.add(mk(merge([[Cy(.04, .04, .12, 12), null, 0x2d3340, .4, .8], [Cy(.045, .045, .018, 12), T(0, .066, 0), 0x9aa0a8, .3, 1], [Cy(.045, .045, .018, 12), T(0, -.066, 0), 0x9aa0a8, .3, 1], ...[1, -1].map(x => [Cy(.006, .006, .06, 5), T(x * .02, .1, 0, 0, 0, x * .3), 0xb8bcc4, .3, 1]), [B(.012, .05, .04), T(.04, .02, 0), 0xc8a020, .5, .4]])));
      g.add(new THREE.Mesh(merge([...[-.03, 0, .03].map(y => [new THREE.TorusGeometry(.0415, .0045, 5, 14), T(0, y, 0, Z)]), [Sp(.012, 6, 4), T(.02, .108, 0)], [Sp(.012, 6, 4), T(-.02, .108, 0)]]), new THREE.MeshBasicMaterial({ color: new THREE.Color(.7, .5, 1).multiplyScalar(2.6) }))); }
    else g.add(mk(merge([[Cy(.042, .042, .15, 14), null, 0x8a9096, .5, .6], [Cy(.043, .043, .035, 14), T(0, .02, 0), 0xd8b020, .5, .3], [Cy(.036, .042, .03, 14), T(0, .09, 0), 0x3c4046, .4, .9], [Cy(.012, .012, .03, 8), T(0, .115, 0), 0x9aa0a8, .3, 1], [new THREE.TorusGeometry(.02, .004, 5, 10), T(.012, .13, 0, 0, Z, 0), 0xc0c4c8, .3, 1], ...[0, 1, 2, 3].map(i => [B(.012, .012, .012), T(Math.cos(i * 1.57) * .026, .075, Math.sin(i * 1.57) * .026), 0x15171b, .8, .2])])));
    return g;
  }
  // extra procedural motion on top of fps.js animate(), called after its pose each frame: m.anim(a, time, dt). Organics (Vharek): breathing, idle head scan,
  // hunched stance, head snap + shoulder kick on hit (a.flinch), death spasms. Machines: servo scan / hover bob. No gameplay state is touched.
  function animFor(kind, m) {
    const h = a => (a.id || 0) * 1.7;
    if (kind === 'drone' || kind === 'mite') return (a, t) => { if (a.alive && m.upper) { m.upper.position.y = Math.sin(t * 3.1 + h(a)) * .045; m.upper.rotation.z += Math.sin(t * 2.3 + h(a)) * .05; } };
    if (kind === 'walker') return (a, t) => { if (a.alive && m.head) m.head.rotation.y += Math.sin(t * .7 + h(a)) * .22 * (a.flashT > 0 ? 0 : 1); };
    if (kind === 'frame') return (a, t) => { if (a.alive && m.head) { const idle = Math.hypot(a.vel.x, a.vel.z) < .3; m.head.rotation.y += (idle ? Math.sin(t * 1.1 + h(a)) * .35 : Math.sin(t * 7 + h(a)) * .015) + (Math.sin(t * 23 + h(a)) > .985 ? .08 : 0); } };
    const S = SKINS[{ trooper: 'vharek' }[kind] || kind]; if (!S || S.human || S.frame || !m.upper) return null; // Vharek bodies only
    const hunch = S.lean ? .16 : S.bulk ? .12 : .09;
    return (a, t, dt) => {
      const u = m.upper, hd = m.head, k = Math.min(1, Math.hypot(a.vel.x, a.vel.z) / 3);
      if (a.alive) {
        const b = Math.sin(t * 2.1 + h(a)) * .5 + .5, fl = Math.min(1, a.flinch || 0), side = a.id % 2 ? 1 : -1;
        u.scale.set(1 + b * .01, 1 + b * .018, 1 + b * .012); u.rotation.x += hunch * (1 - k * .4);
        hd.rotation.x += -hunch * .6 - fl * .5 + Math.sin(t * 1.3 + h(a)) * .03; hd.rotation.y += Math.sin(t * .6 + h(a)) * .14 * (1 - k); hd.rotation.z = fl * .3 * side;
        u.rotation.z += fl * .12 * side; m.legL.rotation.z += fl * .05; m.legR.rotation.z -= fl * .05;
      } else if (a.deadT < 1.4) { const f = Math.max(0, 1 - a.deadT / 1.4), j = Math.sin(a.deadT * 47 + h(a)) * f; m.legL.rotation.z = j * .18; m.legR.rotation.z = -j * .15; u.rotation.z = j * .1; hd.rotation.z = j * .25; m.legR.rotation.x = Math.sin(a.deadT * 31) * f * .12; }
    };
  }
  function actor(kind, team, scale, name) {
    let m = humans && humans.actor(kind, team, scale, name); if (m) { if (team === 0 && name) { m.tag = tag(name); m.tag.position.y = 2.3 * (scale || 1); /* glTF group is unscaled */ m.group.add(m.tag); } return m; }
    seedV = 1 + hashS(name || 'e' + seedN2++) % 2147483000;
    if (kind === 'walker') m = walker(); else if (kind === 'limpet') m = limpet();
    else if (kind === 'mite') { m = mite(); m.group.scale.setScalar(scale ? scale * .9 : .55); }
    else if (kind === 'drone') m = drone();
    else if (kind === 'guard') m = guard();
    else if (kind === 'core') m = core();
    else if (kind === 'saboteur') { m = humanoid('saboteur', scale, team, ghostM, ghostM); m.group.traverse(o => { if (o.isMesh) o.castShadow = false; }); m.upper.traverse(o => { if (o.isMesh) ghostTick(o); }); }
    else { const sk = { officer: 'officer', torv: 'torv', vip: 'vip', frame: 'frame', marine: 'trooper0', trooper: team ? 'vharek' : 'trooper0', brute: 'brute', warden: 'warden', archon: 'archon', sniper: 'sniper', bulwark: 'bulwark', breacher: 'breacher' }[kind] || (team ? 'vharek' : 'trooper0'), S = SKINS[sk];
      m = humanoid(sk, scale, team, S.frame ? machM : S.human ? mat : alienM, undefined, name); }
    if (kind === 'sniper') { // long rifle on a bipod, scope, red laser emitter under the barrel
      m.upper.add(mk(merge([[Cy(.024, .024, .95, 10), T(.13, .385, -1.38, Z), ...GUN], [Cy(.036, .036, .14, 10), T(.13, .385, -1.88, Z), 0x2c2f35, .3, 1], [RB(.07, .1, .5, .016), T(.13, .39, -.62), ...GUN],
        [Cy(.045, .05, .34, 12), T(.13, .5, -.62, Z), ...GUN], [Cy(.06, .06, .05, 12), T(.13, .5, -.8, Z), 0x1a1c20, .2, .6], ...[1, -1].map(x => [Cy(.007, .007, .36, 6), T(.13 + x * .06, .26, -1.2, 0, 0, x * .3), 0x2c2f35, .4, .9]), [RB(.05, .06, .16, .012), T(.13, .33, -1.0), ...GUN]])));
      const lm = new THREE.MeshBasicMaterial({ color: 0xff1010 }); m.laser = new THREE.Mesh(merge([[Sp(.022, 8, 6), T(.13, .33, -1.1)]]), lm); m.upper.add(m.laser); m.flash.position.set(.13, .385, -1.98);
      const lon = new THREE.Color(0xff1008).multiplyScalar(4), loff = new THREE.Color(0x3a0402); live(m.laser, t => { lm.color.copy(((t * 1.6) % 1) < .55 ? lon : loff); }); m.scope = m.upper;
    }
    if (kind === 'bulwark') { // frontal energy shield slab, exposed for the engine
      const slab = m.slab = new THREE.Group(); slab.position.set(-.18, 1, -.78);
      slab.add(mk(merge([[RB(1.0, 1.7, .12, .08), null, 0x403c36, .35, .9], ...[1, -1].map(y => [B(.84, .1, .14), T(0, y * .62, 0), 0xb8892a, .4, .6]), ...[1, -1].map(x => [B(.08, 1.4, .14), T(x * .46, 0, 0), 0x2a2724, .4, .9]), [RB(.14, .4, .2, .03), T(0, 0, .1), 0x2a2724, .4, .9]])));
      const sm = m.shieldMat = new THREE.MeshBasicMaterial({ map: hexT, color: new THREE.Color(1, .5, .16).multiplyScalar(1.1), transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); hexT.repeat.set(2.2, 3.6);
      const sh = m.shield = fx1(new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, .05), sm)); sh.position.z = -.1; slab.add(sh); m.group.add(slab);
      let frac = 1, hitAt = -9, breakAt = -9; const base = new THREE.Color(1, .5, .16), hot = new THREE.Color(1, .9, .6), tc = new THREE.Color();
      m.setShield = f => { f = Math.max(0, Math.min(1, f)); if (f <= 0 && frac > 0) breakAt = now(); if (f > 0 && frac <= 0) { breakAt = -9; sh.visible = true; } frac = f; };
      m.shieldHit = () => { hitAt = now(); };
      live(sh, t => { const bt = t - breakAt, ht = Math.max(0, 1 - (t - hitAt) / .3);
        if (frac <= 0) { if (bt < .5) { sh.visible = true; sm.opacity = (1 - bt / .5) * (Math.sin(bt * 90) > 0 ? .9 : .15); sm.color.copy(hot).multiplyScalar(3); } else sh.visible = false; return; }
        sm.opacity = .16 + .2 * frac + ht * .4 + Math.sin(t * 6) * .03; sm.color.copy(base).lerp(hot, ht).multiplyScalar(.7 + ht * 1.8 + frac * .4); });
    }
    if (kind === 'breacher') { // ram shield plate on the leading arm, back tanks
      const ram = m.ram = new THREE.Group(); ram.position.set(-.2, .3, -.62); ram.rotation.x = -.18;
      const kite = new THREE.Shape(); kite.moveTo(-.46, .42); kite.lineTo(.46, .42); kite.lineTo(.5, .1); kite.lineTo(.3, -.4); kite.lineTo(0, -.58); kite.lineTo(-.3, -.4); kite.lineTo(-.5, .1); kite.closePath();
      ram.add(mk(merge([[new THREE.ExtrudeGeometry(kite, { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), T(0, .02, -.05), 0x4a2a22, .4, .85], [new THREE.ConeGeometry(.12, .4, 10), T(0, .0, -.3, -Z), 0xc5b3a0, .3, .85], [Cy(.16, .16, .06, 12), T(0, 0, -.12, Z), 0xc83a17, .45, .6],
        ...[-.3, .3].map(x => [new THREE.ConeGeometry(.06, .22, 8), T(x, .28, -.16, -Z), 0xc5b3a0, .3, .85]), ...[-.18, 0, .18].map(x => [B(.04, .8, .06), T(x * 2, -.0, -.1), 0x2a2724, .4, .9]), [B(.9, .06, .1), T(0, .42, -.04), 0xc83a17, .45, .6], [RB(.12, .5, .16, .03), T(0, 0, .16), 0x2a2724, .4, .9]]))); m.upper.add(ram);
      const pk = m.pack = mk(merge([[Cy(.1, .1, .5, 10), T(-.12, .3, .27), 0x8a8e94, .35, .9], [Cy(.1, .1, .5, 10), T(.12, .3, .27), 0x8a8e94, .35, .9], [RB(.34, .3, .1, .03), T(0, .35, .22), 0x2a2724, .4, .9], [Cy(.045, .045, .18, 8), T(0, .62, .27, Z), 0xc8a020, .4, .5]]));
      m.upper.add(pk, new THREE.Mesh(merge([[B(.03, .4, .03), T(-.12, .3, .375)], [B(.03, .4, .03), T(.12, .3, .375)]]), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .35, .1).multiplyScalar(2.4) })));
      m.upper.add(mk(merge([...[1, -1].map(x => [new THREE.ConeGeometry(.07, .3, 8), T(x * .38, .82, -.02, 0, 0, -x * .6), 0xc5b3a0, .3, .8]), [RB(.17, .16, .34, .02), T(0, .7, -.12), 0x963422, .45, .6]])));
    }
    if (kind === 'saboteur') { // satchel of charges (solid), blinking green LED
      m.satchel = mk(merge([[RB(.3, .26, .13, .04), T(.2, .22, .26), 0x3a3426, .9, .1], [B(.04, .5, .02), T(.04, .45, .02, .0, 0, -.3), 0x2a2a26, .9, 0], ...[0, 1, 2].map(i => [Cy(.035, .04, .22, 8), T(.12 + i * .08, .26, .34, .1), 0x8d5532, .4, .8]), ...[0, 1, 2].map(i => [Cy(.037, .037, .03, 8), T(.12 + i * .08, .38, .335, .1), 0xc03020, .4, .5])])); m.upper.add(m.satchel);
      const lm = new THREE.MeshBasicMaterial({ color: 0x40ff40 }); m.led = new THREE.Mesh(Sp(.018, 6, 4), lm); m.led.position.set(.24, .13, .335); m.upper.add(m.led); const on = new THREE.Color(0x40ff40).multiplyScalar(4), off = new THREE.Color(0x082008);
      live(m.led, t => { lm.color.copy(((t * 2.2) % 1) < .2 ? on : off); });
    }
    m.anim = animFor(kind, m);
    if (team === 0 && name) { m.tag = tag(name); m.tag.position.y = 2.3 / scale; m.group.add(m.tag); }
    return m;
  }

  const St = [0x9aa0a8, .22, 1]; // bare steel (actor bodies)
  // ---- first-person weapons: geometry, materials, hands and reload poses live in fps-vm.js
  // viewmodel muzzle flashes: one flipbook (4x2 frames, painted in fps-fx.js) + material per style; a random frame per shot
  const FSTYLE = { sidearm: 'pulse', rifle: 'pulse', carbine: 'pulse', lmg: 'pulse', marksman: 'pulse', scatter: 'ball', rivet: 'ball', launcher: 'heavy', lance: 'arc', coil: 'arc', arc: 'arc' }, FCOL = { ball: 0xffd890, pulse: 0xcfe8ff, arc: 0xd8ccff, heavy: 0xffb870 }, FSIZE = { ball: .62, pulse: .5, arc: .62, heavy: 1.05 }, fmats = {};
  const flashMat = st => fmats[st] ||= new THREE.MeshBasicMaterial({ map: muzzleSheet(st), color: new THREE.Color(FCOL[st]).multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const VMS = makeViewmodels({ grenade, live });
  function viewmodel(key) {
    key = key === 'axe' ? 'hookaxe' : key; const v = VMS.build(key), st = FSTYLE[key] || 'ball'; v.flash.material = flashMat(st); v.flash.geometry = flashG; v.flash.scale.setScalar(FSIZE[st]); v.flash.position.set(0, .0, v.mz - .02); v.flashStyle = st; return v;
  }
  // pick a random frame of the flash sheet (bots share one 2x2 sheet, a viewmodel passes itself and uses its own 4x2 flipbook)
  function flashFrame(vm) { if (vm && vm.flash) vm.flash.material.map.offset.set((Math.random() * 4 | 0) * .25, (Math.random() * 2 | 0) * .5); else sheet.offset.set((Math.random() * 2 | 0) * .5, (Math.random() * 2 | 0) * .5); }
  // deployable turret shield (item 21, hit volume in fps-shield.js): navy frame + gold trim, translucent energy pane on layer 1; front is -z, like every actor
  function shield(team) {
    const navy = team ? 0x26211f : 0x14233f, trim = team ? 0xa83a28 : 0xc9a227, g = new THREE.Group(), col = new THREE.Color(TEAM_COL[team]).multiplyScalar(1.5);
    g.add(mk(merge([[RB(2.5, .34, .3, .03), T(0, .17, 0), navy, .5, .6], [RB(.14, 1.45, .2, .03), T(-1.15, .72, 0), navy, .5, .6], [RB(.14, 1.45, .2, .03), T(1.15, .72, 0), navy, .5, .6],
      [RB(2.44, .08, .22, .02), T(0, 1.42, 0), trim, .4, .7], [B(2.3, .05, .32), T(0, .34, 0), trim, .4, .7], [Cy(.09, .11, .12, 10), T(-1.15, 1.5, 0), trim, .4, .7], [Cy(.09, .11, .12, 10), T(1.15, 1.5, 0), trim, .4, .7]])));
    g.add(new THREE.Mesh(merge([[B(2.1, .03, .04), T(0, .4, 0)], [B(2.1, .03, .04), T(0, 1.38, 0)], [B(.03, 1, .04), T(-1.05, .89, 0)], [B(.03, 1, .04), T(1.05, .89, 0)]]), new THREE.MeshBasicMaterial({ color: col })));
    const pane = fx1(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }))); pane.position.y = .89; g.add(pane);
    return { group: g, pane };
  }
  function pickup(type) {
    if (type === 'shield') { const g = new THREE.Group(); g.add(mk(merge([[Cy(.13, .15, .36, 14), null, 0x14233f, .45, .6], [Cy(.16, .16, .05, 14), T(0, .14, 0), 0xc9a227, .4, .7], [Cy(.16, .16, .05, 14), T(0, -.14, 0), 0xc9a227, .4, .7], [B(.34, .05, .05), T(0, .02, 0), 0xc9a227, .4, .7]])));
      g.add(new THREE.Mesh(new THREE.TorusGeometry(.2, .012, 6, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(TEAM_COL[0]).multiplyScalar(1.8) })));
      const h = fx1(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: flashT, color: TEAM_COL[0], transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }))); h.position.y = -.42; g.add(h); return g; }
    const c = type === 'health' ? 0x40ff80 : 0xffc040, g = new THREE.Group();
    g.add(mk(type === 'health' ? merge([[Cap(.13, .22, 14), null, 0xe8eef2, .35, .2], [Cy(.134, .134, .09, 16), T(0, 0, 0), 0x18a050, .4, .2], [Cy(.07, .09, .06, 12), T(0, .26, 0), ...GUN], [Cy(.07, .09, .06, 12), T(0, -.26, 0, Math.PI), ...GUN]])
      : merge([[RB(.42, .24, .26, .03), null, 0x2c3540, .45, .7], [RB(.44, .04, .28, .012), T(0, .135, 0), ...GUN], [new THREE.TorusGeometry(.06, .012, 6, 12, Math.PI), T(0, .15, 0), ...St], [B(.3, .1, .265), T(0, -.02, 0), 0xc89020, .5, .3]])));
    g.add(new THREE.Mesh(type === 'health' ? merge([[B(.05, .14, .28), null], [B(.14, .05, .28), null]]) : merge([[B(.424, .025, .264), T(0, .07, 0)]]), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.8) })));
    const h = fx1(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: flashT, color: c, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }))); h.position.y = -.42; g.add(h);
    return g;
  }
  return { actor, viewmodel, pickup, shield, station, grenade, flashT, flashFrame, setClock: f => { clk.f = f; }, mat };
}
