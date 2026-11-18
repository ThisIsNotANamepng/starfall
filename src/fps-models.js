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

export const TEAM_COL = [0xe0b43a, 0xff5030]; // UEN gold, Vharek red
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1);
const Sp = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h), Cap = (r, l, rs = 10) => new THREE.CapsuleGeometry(r, l, 4, rs);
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
  vharek: { skin: 0x687f66, A: 0x3d3639, D: 0x131012, T: 0x9a2018, glow: 0xff2a1a, am: .85, crest: 1 },
  brute: { skin: 0x84574a, A: 0x4c3c36, D: 0x161111, T: 0x741410, glow: 0xff3418, am: .85, crest: 1, bulk: 1, helm: 1 },
  warden: { skin: 0x636d8c, A: 0x302b32, D: 0x100e12, T: 0xc79a2a, glow: 0xff3a22, am: .9, crest: 1, helm: 1 },
  archon: { skin: 0x735580, A: 0x261d24, D: 0x0c090b, T: 0xd8a830, glow: 0xff4a28, am: .95, crest: 1, bulk: 1, horns: 1, helm: 1 },
};
SKINS.sniper={...SKINS.vharek,skin:0x6c7088,A:0x3c3d4a,T:0x696270,glow:0xff1818,cloak:0x2b2d36,hood:1,lean:1};
SKINS.saboteur={...SKINS.vharek,skin:0x56806e,A:0x252f30,T:0x32625c,glow:0xb5ff7d,cloak:0x1d2a28,hood:1,lean:1};
SKINS.bulwark={...SKINS.brute,skin:0x7a6248,T:0x8a622a,plates:1};
SKINS.breacher={...SKINS.brute,skin:0x8a4c3c,T:0xc83a17,plates:1};
const GUN = [0x1c1e23, .36, .9], GLV = [0x15171b, .72, .1];
// rifle carried at the shoulder (right grip at gx, left hand on the foregrip); acc = accent colour of the top rail
const rifleParts = (gx, acc) => [[RB(.065, .12, .44, .016), T(gx, .37, -.5), ...GUN], [B(.03, .025, .3), T(gx, .44, -.5), ...GLV], [Cy(.022, .022, .34, 10), T(gx, .385, -.88, Z), ...GUN], [Cy(.032, .032, .08, 10), T(gx, .385, -1.05, Z), 0x2c2f35, .3, 1],
  [RB(.05, .1, .22, .02), T(gx, .37, -.17), ...GLV], [RB(.045, .14, .07, .012), T(gx, .26, -.45, .15), ...GUN], [RB(.04, .1, .05, .012), T(gx, .28, -.33, .3), ...GLV], [RB(.05, .05, .2, .015), T(gx, .325, -.72), ...GLV], [B(.07, .016, .2), T(gx, .39, -.52), ...acc]];

function muzzleSheet() { // 2x2 sheet of star-shaped flashes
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
  const mat = pbrMat({ envMapIntensity: 1.1 });
  const flashT = glowTex('rgba(255,255,255,1)', 'rgba(255,220,150,.5)'), sheet = muzzleSheet();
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
  const mk = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); if (m === mat) o.castShadow = o.receiveShadow = true; return o; };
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
        ringAt(sx, .33, -.06, gx + .02, .3, -.33, .75, .06, .009, Gd), ringAt(-sx + .02, .34, -.2, gx - .03, .3, -.7, .78, .06, .009, Gd), ...rifleParts(gx, Gd));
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
        ringAt(sx, .33, -.06, gx + .02, .3, -.33, .7, .07, .01, Gd), ringAt(-sx + .02, .34, -.2, gx - .03, .3, -.7, .72, .07, .01, Gd), ...rifleParts(gx, Gd)];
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
  function skinGeo(name) {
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
      ...rifleParts(gx, Tm)]);
    // head, local to the neck pivot: skull sweeps back, face is narrow and noseless, mandible tusks flank a wide dark mouth
    const eyeP = [1, -1].map(x => [Sp(.02, 8, 6), T(x * .052, .128, -.112, 0, 0, x * .4, 2.1, .75, .9)]);
    const head = merge([[Cy(.052, .068, .14, 10), T(0, -.02, .02, .2), ...Sk], [Sp(.1, 20, 14), T(0, .14, .05, 0, 0, 0, .92, 1.08, 1.7), ...Sk], [Sp(.07, 14, 10), T(0, .085, -.07, 0, 0, 0, .88, 1.05, 1.05), ...Sk], [Sp(.045, 12, 8), T(0, .03, -.07, 0, 0, 0, .9, .9, 1.15), ...Sk],
      [RB(.17, .03, .07, .012), T(0, .158, -.1, .15), ...Sd], ...[1, -1].map(x => [Sp(.03, 8, 6), T(x * .05, .128, -.1, 0, 0, x * .4, 1.5, .7, .8), ...Sd]),
      ...[1, -1].map(x => [B(.006, .016, .01), T(x * .011, .078, -.138), 0x1a1214, .5, 0]), [B(.075, .009, .02), T(0, .04, -.112), 0x1a0e10, .5, 0],
      ...[1, -1].flatMap(x => [[new THREE.ConeGeometry(.007, .045, 5), T(x * .036, .052, -.122), 0xcfc8b0, .4, 0], [...seg(x * .055, .06, -.085, x * .07, -.005, -.115, .011), ...Sd], [new THREE.ConeGeometry(.016, .075, 5), T(x * .105, .15, .07, 0, 0, -x * (Z - .35)), ...Sd]]),
      ...(s.helm ? [[new THREE.SphereGeometry(.105, 16, 10, Math.PI / 2 - 1.3, 2.6, .3, 1.7), T(0, .14, .05, 0, 0, 0, .92 * 1.06, 1.08 * 1.06, 1.7 * 1.04), ...A]] : [[Sp(.045, 8, 6), T(0, .2, -.02, 0, 0, 0, 1.6, .5, 2.6), ...Sd], [RB(.15, .012, .05, .006), T(0, .19, -.115, .1), ...Sd]]),
      ...(s.crest ? [[RB(.022, .05, .34, .01), T(0, .252, .09, .3), ...Sd], [B(.01, .008, .26), T(0, .283, .09, .3), ...Tm], ...[0, 1, 2, 3].map(i => [new THREE.ConeGeometry(.012, .05, 5), T(0, .27 - i * .012, .0 + i * .085, -.3 + i * .15), ...Sd])] : []),
      ...(s.horns ? [[new THREE.ConeGeometry(.04, .3, 8), T(.13, .3, 0, 0, 0, -.5), ...Tm], [new THREE.ConeGeometry(.04, .3, 8), T(-.13, .3, 0, 0, 0, .5), ...Tm]] : [])]);
    const visor = merge(eyeP);
    // digitigrade legs: thigh slopes forward to the knee, calf swings back to a thin ankle, a toed foot points forward. Cloth thigh wraps, skin lower leg, flat armour plates (no ball joints)
    const thigh = merge([[...seg(0, -.02, .09, 0, -.43, 0, .105 * k), ...Cl], [...seg(0, -.02, .09, 0, -.2, .05, .115 * k), ...Cl], [RB(.15 * k, .22, .05, .02), T(0, -.2, -.075 * k, .3), ...A], [RB(.17 * k, .05, .13, .02), T(0, -.43, -.03), ...A], [Cy(.113 * k, .113 * k, .035, 10), T(0, -.12, .06, .5), ...Tm]]);
    const shin = merge([[...seg(0, -.02, .02, 0, -.2, .1, .078 * k), ...Cl], [...seg(0, -.2, .1, 0, -.36, .1, .042), ...Sd], [...seg(0, -.36, .1, 0, -.47, -.04, .045), ...Sd], [RB(.14 * k, .03, .2, .02), T(0, -.49, -.1), 0x1a1214, .8, 0], [RB(.09 * k, .2, .045, .015), T(0, -.2, -.065, -.15), ...A],
      ...[-1, 0, 1].map(i => [new THREE.ConeGeometry(.012, .06, 5), T(i * .04, -.49, -.2, -Z), 0x1a1214, .4, .3])]);
    const glow = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .08, metalness: .6, emissive: s.glow, emissiveIntensity: 2.6 });
    const cloak = s.cloak ? merge([[cloakGeo(.66, -.62, .2 * k, .43 * k, 2.1, 5, .08), null, s.cloak, .95, 0]]) : null;
    const hood = s.hood ? merge([[new THREE.SphereGeometry(.152, 14, 10, -.55, Math.PI + 1.1, 0, 1.95), T(0, .135, .045, 0, 0, 0, 1.02, 1.16, 1.66), s.cloak, .95, 0], [new THREE.ConeGeometry(.1, .24, 8), T(0, .2, .27, 1.1), s.cloak, .95, 0]]) : null;
    const plates = s.plates ? merge([[RB(.34 * k, .14, .26, .04), T(0, .66, .0), ...A], [RB(.12, .28, .22, .04), T(sx + .12, .52, 0, 0, 0, -.3), ...A], [RB(.12, .28, .22, .04), T(-sx - .12, .52, 0, 0, 0, .3), ...A], [RB(.3 * k, .2, .05, .03), T(0, .3, -.17), ...A]]) : null;
    return cache[name] = { upper, head, visor, thigh, shin, glow, k, cloak, hood, plates };
  }
  function humanoid(name, scale, team, bm = mat, cm = clothM, who = null) {
    const s = SKINS[name]; let sg;
    if (s.human) { const h = hashS(who || '#' + seedN++); sg = humanGeo(name, s, s.sk ?? h % 5, s.hr ?? (h >> 4) % 5); } else sg = s.frame ? frameGeo(s) : skinGeo(name);
    const g = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group();
    upper.position.y = .95; upper.add(mk(sg.upper, bm)); head.position.y = .7; head.add(mk(sg.head, bm)); if (sg.visor) head.add(mk(sg.visor, sg.glow)); upper.add(head); head.scale.setScalar(s.human ? 1.1 : s.frame ? 1 : 1.22); if (!s.human && !s.frame) head.position.set(0, .68, -.07); // aliens: head juts forward from a hunched back
    if (sg.cloak) { const c = mk(sg.cloak, cm); c.castShadow = false; upper.add(c); } if (sg.hood) { const h = mk(sg.hood, cm); h.castShadow = false; head.add(h); } if (sg.plates) upper.add(mk(sg.plates));
    const leg = s => { const t = mk(sg.thigh, bm), sh = mk(sg.shin, bm); t.position.set(s * .115 * sg.k, .95, 0); sh.position.y = -.43; t.add(sh); return [t, sh]; };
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
    const g = new THREE.Group(), upper = new THREE.Group(); upper.add(mk(droneG.body), mk(droneG.eye, droneG.glow));
    const flash = fx1(new THREE.Mesh(flashG, flashM[1])); flash.position.set(0, -.02, -.5); flash.scale.setScalar(.7); flash.visible = false; upper.add(flash);
    const b = blob(1.4); g.add(upper, b);
    return { group: g, upper, flash, blob: b };
  }
  function core() {
    const H = [0x2c262b, .42, .9];
    coreG ||= { body: merge([[lathe([[0, 0], [.72, 0], [.74, .12], [.56, .3], [.45, .36], [0, .36]], 20), null, ...H], [lathe([[0, 2.0], [.45, 2.0], [.56, 2.06], [.6, 2.3], [.3, 2.42], [0, 2.42]], 20), null, ...H],
        ...[0, 1, 2, 3].map(i => { const a = i * Z + .78; return [...seg(Math.cos(a) * .5, .34, Math.sin(a) * .5, Math.cos(a) * .44, 2.02, Math.sin(a) * .44, .04), ...GUN]; }),
        ...[.7, 1.2, 1.7].map(y => [new THREE.TorusGeometry(.46, .035, 8, 24), T(0, y, 0, Z), 0x8a9098, .3, 1])]), in: Cy(.3, .3, 1.66, 20) };
    const g = new THREE.Group(); g.add(mk(coreG.body)); const gm = new THREE.MeshBasicMaterial({ color: 0xd040ff }), i = new THREE.Mesh(coreG.in, gm); i.position.y = 1.18; g.add(i, blob(2.4));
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
    const bm = mk(merge([[RB(1.35, .52, 1.8, .16), null, ...H], [RB(.95, .2, 1.25, .08), T(0, .33, .08), ...R], [RB(1.2, .12, 1.4, .05), T(0, -.28, .0), ...D2],
      ...[-1, 1].flatMap(x => [[RB(.28, .34, .95, .06), T(x * .8, .06, .05), ...R], [Cy(.05, .05, .5, 8), T(x * .8, .1, -.7, Z), ...GUN], [Cy(.07, .07, .08, 8), T(x * .8, .1, -.95, Z), ...GUN]]),
      [RB(.8, .46, .12, .04), T(0, .02, .93), ...D2], ...[-.28, 0, .28].map(x => [B(.1, .34, .14), T(x, .5, .55), ...GUN]), [Cy(.04, .04, .9, 6), T(.6, .62, .5, .2, 0, .1), ...GUN], [Cy(.012, .012, .5, 5), T(-.5, .9, .6), ...GUN]]));
    body.add(bm);
    const ventMat = new THREE.MeshBasicMaterial({ color: 0xff8020 }), vent = new THREE.Mesh(merge([...[-2, -1, 0, 1, 2].map(i => [B(.6, .045, .06), T(0, .02 + i * .075, .995)]), [Cy(.07, .09, .1, 8), T(-.32, .02, 1.0, Z)], [Cy(.07, .09, .1, 8), T(.32, .02, 1.0, Z)]]), ventMat); body.add(vent);
    const hc = new THREE.Color(), hot = new THREE.Color(0xff7a18), cool = new THREE.Color(0xc02808);
    live(vent, t => { const f = .55 + .45 * Math.sin(t * 3.1); ventMat.color.copy(cool).lerp(hot, f).multiplyScalar(1.6 + f * 1.3); });
    head.position.set(0, .98, -.5); const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3010).multiplyScalar(2.6) });
    head.add(mk(merge([[Sp(.3, 16, 10), T(0, .1, 0, 0, 0, 0, 1.15, .7, 1.25), ...H], [Cy(.3, .34, .1, 16), T(0, -.04, 0), ...D2], [Cy(.075, .095, 1.2, 12), T(.24, .08, -.95, Z), ...GUN], [Cy(.075, .095, 1.2, 12), T(-.24, .08, -.95, Z), ...GUN],
      [Cy(.1, .1, .16, 12), T(.24, .08, -1.6, Z), ...D2], [Cy(.1, .1, .16, 12), T(-.24, .08, -1.6, Z), ...D2], [RB(.5, .1, .3, .04), T(0, .3, .05), ...R], [Cy(.012, .012, .36, 5), T(.18, .42, .1), ...GUN]])), new THREE.Mesh(merge([[Sp(.075, 10, 8), T(0, .13, -.38)], [Sp(.04, 8, 6), T(.14, .2, -.33)], [Sp(.04, 8, 6), T(-.14, .2, -.33)]]), eyeM));
    upper.add(head); const flash = fx1(new THREE.Mesh(flashG, flashM[1])); flash.position.set(0, .08, -1.8); flash.scale.setScalar(1.2); flash.visible = false; head.add(flash);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(x * .62, 1.38, z * .62);
      hip.add(mk(merge([[Sp(.18), null, ...R], [...seg(0, 0, 0, x * .6, -.55, z * .2, .15), ...H], [RB(.26, .2, .32, .05), T(x * .3, -.26, z * .1, 0, 0, -x * .5), ...R]])));
      knee.position.set(x * .6, -.55, z * .2); knee.add(mk(merge([[Sp(.14), null, ...R], [...seg(0, 0, 0, x * .2, -.72, z * .05, .115), ...GUN], [RB(.2, .4, .22, .04), T(x * .08, -.34, z * .02, 0, 0, -x * .2), ...R], [RB(.44, .12, .6, .04), T(x * .2, -.77, z * .07), ...H], [RB(.46, .03, .62, .01), T(x * .2, -.82, z * .07), 0x0a0a0c, .9, 0]])));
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
    upper.add(mk(merge([[Sp(.26, 16, 10), T(0, 0, 0, 0, 0, 0, 1, .72, 1), ...Dm], [new THREE.TorusGeometry(.29, .03, 8, 20), T(0, -.02, 0, Z), ...GUN], [Cy(.13, .16, .15, 10), T(0, -.2, 0), ...Rm], [Cy(.15, .15, .035, 10), T(0, -.2, 0), 0xc8a020, .5, .4],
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
    g.add(mk(merge([[RB(1.6, .22, 1.6, .06), T(0, .11, 0), 0x34383e, .6, .7], [lathe([[0, .22], [.64, .22], [.68, .34], [.6, .5], [.6, 1.7], [.5, 1.86], [0, 1.9]], 24), null, ...S1],
      ...[.62, 1.0, 1.38, 1.66].map(y => [new THREE.TorusGeometry(.62, .04, 8, 28), T(0, y, 0, Z), ...S2]), ...[-1, 1].flatMap(x => [[Cy(.1, .1, 1.0, 10), T(x * .95, .85, 0, 0, 0, Z), 0x8a9098, .35, 1], [Cy(.3, .3, 1.1, 16), T(x * 1.2, .8, .05), ...OR], [Cy(.31, .31, .06, 16), T(x * 1.2, 1.38, .05), ...S2], [Cy(.31, .31, .06, 16), T(x * 1.2, .26, .05), ...S2], [new THREE.TorusGeometry(.13, .025, 6, 14), T(x * 1.2, 1.25, -.28, 0, 0, 0), 0xb02020, .4, .6]]),
      [RB(.5, .62, .3, .05), T(.95, .55, -.8), ...S2], [RB(.62, .3, .4, .05), T(-.9, .15, -.85), ...S2], [Cy(.012, .012, 1.0, 5), T(-.4, 2.35, .2), ...S2], [Cy(.05, .05, .18, 8), T(.4, 1.98, .3), ...S2]])));
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x40ccff }); g.add(new THREE.Mesh(merge([[B(.2, 1.0, .06), T(0, 1.1, -.62)], [new THREE.TorusGeometry(.46, .035, 6, 24), T(0, 1.88, 0, Z)], [B(.4, .12, .02), T(.95, .66, -.96)], [Sp(.045, 8, 6), T(-.4, 2.85, .2)]]), coreMat));
    // damage overlay: scorch, a sprung access plate, torn cables, hot sparks
    dmgG.add(mk(merge([[Sp(.34, 10, 6), T(.12, .9, -.6, 0, 0, 0, 1, 1.5, .14), 0x0b0a0a, .95, 0], [Sp(.25, 10, 6), T(-.28, 1.55, -.55, 0, 0, 0, 1, 1, .12), 0x0b0a0a, .95, 0], [Sp(.3, 10, 6), T(1.2, 1.3, -.28, 0, 0, 0, 1, 1.1, .18), 0x0b0a0a, .95, 0],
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
  function actor(kind, team, scale, name) {
    let m = humans && humans.actor(kind, team, scale, name); if (m) { if (team === 0 && name) { m.tag = tag(name); m.tag.position.y = 2.3 * (scale || 1); /* glTF group is unscaled */ m.group.add(m.tag); } return m; }
    if (kind === 'walker') m = walker(); else if (kind === 'limpet') m = limpet();
    else if (kind === 'mite') { m = mite(); m.group.scale.setScalar(scale ? scale * .9 : .55); }
    else if (kind === 'drone') m = drone();
    else if (kind === 'guard') m = guard();
    else if (kind === 'core') m = core();
    else if (kind === 'saboteur') { m = humanoid('saboteur', scale, team, ghostM, ghostM); m.group.traverse(o => { if (o.isMesh) o.castShadow = false; }); ghostTick(m.upper.children[0]); }
    else m = humanoid({ officer: 'officer', torv: 'torv', vip: 'vip', frame: 'frame', marine: 'trooper0', trooper: team ? 'vharek' : 'trooper0', brute: 'brute', warden: 'warden', archon: 'archon', sniper: 'sniper', bulwark: 'bulwark', breacher: 'breacher' }[kind] || (team ? 'vharek' : 'trooper0'), scale, team, undefined, undefined, name);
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
    if (team === 0 && name) { m.tag = tag(name); m.tag.position.y = 2.3 / scale; m.group.add(m.tag); }
    return m;
  }

  // ---- first-person weapons (barrel along -Z, origin at the grip) with both arms
  const Wc = [0xcfd6dc, .38, .45], Dk = [0x2a2e35, .42, .85], Bl = [0x2f6fc8, .45, .35], St = [0x9aa0a8, .22, 1], SLV = [0x14233f, .85, 0], PAD = [0x1c3258, .5, .3], GOLD = [0xc9a227, .3, .85];
  const rArm = [[...seg(.015, -.12, .09, .13, -.33, .6, .052), ...SLV], ringAt(.015, -.12, .09, .13, -.33, .6, .16, .056, .009, GOLD), ringAt(.015, -.12, .09, .13, -.33, .6, .24, .056, .006, GOLD), [RB(.1, .07, .2, .03), T(.065, -.2, .3, .38, -.2, 0), ...PAD], [RB(.078, .115, .095, .03), T(0, -.085, .03, .25), ...GLV], [Cap(.016, .05, 6), T(-.035, -.045, -.01, Z, 0, .3), ...GLV]];
  const lArm = (x, y, z) => [[...seg(x - .02, y - .02, z + .03, x - .34, y - .26, z + .62, .052), ...SLV], ringAt(x - .02, y - .02, z + .03, x - .34, y - .26, z + .62, .14, .056, .009, GOLD), ringAt(x - .02, y - .02, z + .03, x - .34, y - .26, z + .62, .22, .056, .006, GOLD), [RB(.1, .07, .2, .03), T(x - .16, y - .12, z + .3, .38, .52, 0), ...PAD], [Sp(.056, 12, 8), T(x, y, z, 0, 0, 0, 1.1, .9, 1.25), ...GLV]];
  const grip = (z = .01) => [RB(.042, .12, .056, .014), T(0, -.085, z, .28), ...Dk];
  const VM = {
    sidearm: { p: [[RB(.05, .062, .3, .014), T(0, .046, -.12), ...Wc], [RB(.044, .05, .24, .012), T(0, -.004, -.1), ...Dk], grip(.006), [Cy(.013, .013, .05, 10), T(0, .046, -.285, Z), ...St], [B(.03, .014, .014), T(0, .084, .012), ...Dk], [B(.008, .016, .014), T(0, .085, -.25), ...Dk],
      [new THREE.TorusGeometry(.028, .006, 6, 12, Math.PI), T(0, -.03, -.045, 0, Z, Math.PI), ...Dk], [B(.052, .03, .1), T(0, .046, .0), ...Dk], ...[0, 1, 2, 3, 4].map(i => [B(.053, .034, .006), T(0, .046, -.03 + i * .016), 0x15171b, .5, .8])],
      g: [[B(.053, .012, .13), T(0, .05, -.15)], [B(.01, .01, .012), T(0, .086, .012)]], mz: -.33, lh: [-.035, -.12, .03] },
    rifle: { p: [[RB(.066, .1, .46, .016), T(0, .02, -.2), ...Wc], [RB(.072, .078, .27, .016), T(0, .02, -.56), ...Dk], [Cy(.015, .015, .22, 10), T(0, .03, -.78, Z), ...St], [Cy(.022, .022, .07, 10), T(0, .03, -.88, Z), ...Dk], [B(.03, .02, .52), T(0, .08, -.3), ...Dk],
      [RB(.03, .04, .04, .008), T(0, .105, -.06), ...Dk], [RB(.012, .04, .02, .004), T(0, .105, -.54), ...Dk], [Cy(.024, .024, .12, 12), T(0, .122, -.27, Z), ...Dk], [B(.02, .03, .05), T(0, .095, -.27), ...Dk],
      [RB(.046, .17, .076, .012), T(0, -.11, -.22, .15), ...Dk], grip(.0), [RB(.056, .09, .24, .02), T(0, .012, .17), ...Dk], [RB(.06, .11, .03, .012), T(0, .005, .295), ...GLV], ...[0, 1, 2, 3].map(i => [B(.074, .012, .03), T(0, .045, -.47 - i * .05), 0x15171b, .5, .8]), [RB(.04, .06, .04, .01), T(0, -.035, -.5), ...Dk]],
      g: [[B(.068, .014, .22), T(0, .048, -.2)], [B(.048, .05, .004), T(0, -.1, -.26)]], mz: -.92, lh: [0, -.085, -.5] },
    scatter: { p: [[RB(.086, .11, .36, .018), T(0, .02, -.1), ...Dk], [Cy(.026, .026, .52, 12), T(.027, .05, -.5, Z), ...St], [Cy(.026, .026, .52, 12), T(-.027, .05, -.5, Z), ...St], [RB(.122, .05, .3, .016), T(0, .052, -.38), ...Wc],
      [RB(.1, .062, .2, .02), T(0, -.02, -.45), ...Bl], ...[0, 1, 2, 3].map(i => [B(.104, .066, .014), T(0, -.02, -.39 - i * .04), 0x15171b, .5, .6]), [RB(.066, .095, .26, .022), T(0, -.004, .2), ...Dk], [RB(.07, .115, .03, .012), T(0, -.008, .335), ...GLV], grip(.03),
      ...[0, 1, 2].map(i => [Cy(.014, .014, .05, 8), T(.05, .0 + i * .034, -.06, 0, 0, Z), 0xc04020, .4, .4]), [B(.012, .02, .012), T(0, .088, -.74), ...Dk]],
      g: [[B(.09, .012, .2), T(0, .082, -.1)]], mz: -.78, lh: [0, -.075, -.45] },
    lance: { p: [[RB(.058, .095, .6, .016), T(0, .02, -.2), ...Wc], [RB(.018, .066, .74, .006), T(.034, .03, -.78), ...Dk], [RB(.018, .066, .74, .006), T(-.034, .03, -.78), ...Dk], ...[0, 1, 2, 3, 4].map(i => [new THREE.TorusGeometry(.04, .007, 6, 14), T(0, .03, -.5 - i * .14), ...St]),
      [Cy(.028, .028, .28, 14), T(0, .118, -.15, Z), ...Dk], [Cy(.034, .034, .04, 14), T(0, .118, -.3, Z), ...Dk], [B(.016, .03, .03), T(0, .082, -.06), ...Dk], [B(.016, .03, .03), T(0, .082, -.24), ...Dk],
      [RB(.056, .09, .26, .02), T(0, .01, .21), ...Dk], [RB(.06, .11, .03, .012), T(0, .005, .345), ...GLV], grip(.03), [Cy(.034, .034, .13, 12), T(0, -.055, -.28, 0, 0, Z), ...Bl], [RB(.04, .05, .14, .012), T(0, -.03, -.5), ...Dk]],
      g: [[Cy(.011, .011, .74, 8), T(0, .03, -.78, Z)], [B(.06, .012, .3), T(0, .05, -.2)]], mz: -1.16, lh: [0, -.075, -.5] },
    launcher: { p: [[Cy(.075, .075, .7, 18), T(0, .05, -.35, Z), ...Wc], [Cy(.098, .08, .1, 18), T(0, .05, -.74, Z), ...Dk], [Cy(.08, .08, .04, 18), T(0, .05, .01, Z), ...Dk], [Cy(.1, .1, .14, 18), T(0, -.03, -.15, Z), ...Dk],
      ...[0, 1, 2, 3, 4, 5].map(i => [Cy(.026, .026, .15, 8), T(Math.cos(i * 1.047) * .066, -.03 + Math.sin(i * 1.047) * .066, -.15, Z), ...St]), grip(.04), [RB(.04, .11, .05, .014), T(0, -.075, -.42), ...Dk], [RB(.03, .05, .1, .01), T(0, .14, -.2), ...Dk], [B(.05, .012, .3), T(0, .127, -.3), ...Dk],
      [RB(.07, .09, .2, .02), T(0, .03, .13), ...Dk], [RB(.076, .1, .03, .012), T(0, .03, .24), ...GLV]],
      g: [[new THREE.TorusGeometry(.078, .008, 6, 20), T(0, .05, -.6)], [new THREE.TorusGeometry(.078, .008, 6, 20), T(0, .05, -.5)], [B(.02, .02, .004), T(0, .14, -.149)]], mz: -.82, lh: [0, -.13, -.42] },
  };
  const Cu = [0xb4703a, .3, .9], RS = [0x66372c, .62, .7], IRN = [0x4a3c36, .6, .8], RAG = [0x6b5a44, .95, 0];
  // carbine: compact concord PDW with a red-dot sight
  VM.carbine = { p: [[RB(.07, .12, .3, .025), T(0, .02, -.17), ...Wc], [RB(.082, .09, .2, .022), T(0, .025, -.42), ...Dk], [Cy(.02, .02, .14, 12), T(0, .025, -.58, Z), ...St], [Cy(.03, .03, .06, 12), T(0, .025, -.68, Z), ...Dk], ...[0, 1, 2].map(i => [B(.09, .014, .01), T(0, .025, -.66 - i * .016), 0x15171b, .5, .8]),
    grip(), [RB(.044, .16, .07, .014), T(0, -.1, -.2, .12), ...Dk], [RB(.058, .08, .14, .02), T(0, .01, .12), ...Dk], [RB(.06, .09, .025, .01), T(0, .01, .2), ...GLV], [B(.03, .02, .3), T(0, .088, -.2), ...Dk], [RB(.045, .06, .07, .012), T(0, .115, -.1), ...Dk], [B(.012, .02, .06), T(0, .066, -.34), ...Dk], [B(.075, .03, .06), T(0, .0, -.05), ...Dk], [B(.052, .012, .1), T(0, -.04, -.31), ...Bl]],
    g: [[B(.074, .012, .16), T(0, .06, -.2)], [Cy(.014, .014, .004, 10), T(0, .12, -.134, Z)]], mz: -.74, lh: [0, -.07, -.42] };
  // marksman: long fluted barrel, scope with lens glow, folded bipod, cheek rest
  VM.marksman = { p: [[RB(.07, .11, .5, .016), T(0, .02, -.2), ...Wc], [RB(.076, .08, .3, .016), T(0, .02, -.62), ...Dk], [Cy(.019, .019, .7, 12), T(0, .03, -.98, Z), ...St], ...[0, 1, 2, 3].map(i => [Cy(.027, .027, .06, 12), T(0, .03, -.75 - i * .1, Z), ...Dk]), [Cy(.03, .03, .1, 12), T(0, .03, -1.36, Z), ...Dk], ...[0, 1, 2].map(i => [B(.07, .012, .012), T(0, .03, -1.33 - i * .03), 0x15171b, .5, .8]),
    [Cy(.034, .034, .34, 16), T(0, .165, -.26, Z), ...Dk], [Cy(.05, .042, .09, 16), T(0, .165, -.46, Z), ...Dk], [Cy(.04, .04, .05, 16), T(0, .165, -.07, Z), ...Dk], [RB(.03, .07, .05, .01), T(0, .115, -.16), ...Dk], [RB(.03, .07, .05, .01), T(0, .115, -.36), ...Dk], [Cy(.012, .012, .06, 8), T(.05, .17, -.26, 0, 0, Z), ...St], [Cy(.012, .012, .05, 8), T(0, .21, -.26), ...St],
    [RB(.046, .15, .07, .012), T(0, -.1, -.26, .15), ...Dk], grip(), [RB(.058, .1, .26, .02), T(0, .012, .18), ...Dk], [RB(.045, .035, .17, .012), T(0, .08, .17), ...GLV], [RB(.062, .11, .03, .012), T(0, .005, .32), ...GLV], ...[1, -1].map(x => [Cy(.007, .007, .34, 6), T(x * .05, -.07, -.66, 0, 0, x * .2), ...St]), [B(.012, .05, .012), T(.05, .06, -.05), ...Dk]],
    g: [[Cy(.034, .034, .006, 16), T(0, .165, -.508, Z)], [B(.068, .014, .22), T(0, .048, -.2)]], mz: -1.4, lh: [0, -.085, -.58] };
  // lmg: squad gun with a belt drum, carry handle, vented shroud
  VM.lmg = { p: [[RB(.1, .13, .5, .025), T(0, .01, -.22), ...Wc], [RB(.092, .105, .32, .02), T(0, .015, -.62), ...Dk], ...[0, 1, 2, 3, 4, 5].map(i => [B(.095, .016, .022), T(0, .067, -.5 - i * .045), ...GLV]), [Cy(.024, .024, .3, 12), T(0, .02, -.92, Z), ...St], [Cy(.036, .03, .08, 12), T(0, .02, -1.1, Z), ...Dk],
    [Cy(.105, .105, .17, 18), T(0, -.12, -.2, Z), ...Dk], [Cy(.11, .11, .02, 18), T(0, -.12, -.12, Z), ...St], [Cy(.11, .11, .02, 18), T(0, -.12, -.28, Z), ...St], [new THREE.TorusGeometry(.09, .01, 6, 16, 4.2), T(.0, -.12, -.2, 0, Z, 1), ...Cu], ...[0, 1, 2, 3, 4, 5].map(i => [Cy(.012, .012, .05, 8), T(.095 + i * .0, -.04 + i * .012, -.17, 0, 0, Z), 0xc49332, .35, .8]),
    [new THREE.TorusGeometry(.055, .012, 6, 14, Math.PI), T(0, .11, -.3, 0, Z, 0), ...Dk], [RB(.07, .03, .16, .01), T(0, .085, -.3), ...Dk], [RB(.04, .06, .08, .012), T(0, .06, -.05), ...Dk],
    grip(.0), [RB(.06, .1, .26, .02), T(0, .012, .2), ...Dk], [RB(.064, .12, .03, .012), T(0, .005, .34), ...GLV], [Cy(.008, .008, .36, 6), T(.055, -.06, -.82, 0, 0, -.2), ...St], [Cy(.008, .008, .36, 6), T(-.055, -.06, -.82, 0, 0, .2), ...St]],
    g: [[B(.102, .014, .26), T(0, .078, -.22)], [Cy(.1, .1, .008, 18), T(0, -.12, -.285, Z)]], mz: -1.14, lh: [0, -.09, -.62] };
  // coil rifle: twin rails with a glowing bore, stacked accelerator rings, side capacitors (own glow material)
  VM.coil = { p: [[RB(.09, .12, .36, .02), T(0, .01, -.1), ...Dk], [RB(.1, .06, .22, .02), T(0, .075, -.12), ...Wc], ...[1, -1].map(x => [RB(.02, .045, 1.0, .006), T(x * .034, .05, -.78), ...St]), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [new THREE.TorusGeometry(.064, .012, 8, 18), T(0, .05, -.38 - i * .105), ...Wc]), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [B(.05, .028, .03), T(0, -.02, -.38 - i * .105), ...Dk]),
    [B(.14, .02, .16), T(0, .05, -.3), ...Dk], [RB(.07, .12, .08, .02), T(0, .035, -1.34), ...Dk], [RB(.06, .1, .22, .02), T(0, .01, .17), ...Dk], grip(), [RB(.062, .15, .08, .012), T(0, -.1, -.17), ...Dk], [RB(.07, .035, .26, .01), T(0, .1, .1), ...GLV], ...[1, -1].map(x => [Cy(.036, .036, .26, 14), T(x * .105, .035, -.14, Z), ...Dk]), ...[1, -1].map(x => [Cy(.04, .04, .02, 14), T(x * .105, .035, -.27, Z), ...St])],
    g: [[Cy(.01, .01, .96, 8), T(0, .05, -.78, Z)], ...[0, 1, 2, 3].map(i => [new THREE.TorusGeometry(.046, .005, 6, 14), T(0, .05, -.4 - i * .21)])], x: [...[1, -1].map(x => [Cy(.028, .028, .22, 14), T(x * .105, .035, -.14, Z)]), ...[1, -1].map(x => [Cy(.03, .03, .01, 14), T(x * .105, .035, -.26, Z)])], mz: -1.4, lh: [0, -.065, -.6] };
  // arc projector: ceramic-white body, copper-wound drum, two diverging prongs, live arc between the tips
  const zz = []; { let px = -.07, py = .03, pz = -.86; const N = 7; for (let i = 1; i <= N; i++) { const t = i / N, nx = -.07 + .14 * t, ny = .03 + (i % 2 ? .03 : -.03) * (i < N), nz = -.86 - (i % 2 ? .015 : -.015); zz.push([...seg(px, py, pz, nx, ny, nz, .007)]); px = nx; py = ny; pz = nz; } }
  VM.arc = { p: [[RB(.115, .125, .36, .035), T(0, .02, -.17), ...Wc], grip(), [RB(.07, .09, .14, .02), T(0, .01, .11), ...Dk], [RB(.074, .11, .03, .012), T(0, .005, .2), ...GLV],
    ...[1, -1].flatMap(x => [[Cy(.026, .04, .42, 12), T(x * .075, .03, -.56, 0.0, 0, 0).multiply(new THREE.Matrix4().makeRotationX(Z)).multiply(new THREE.Matrix4().makeRotationZ(0)), ...Dk], [Cy(.016, .026, .1, 12), T(x * .08, .03, -.83, Z), ...St], ...[0, 1, 2].map(i => [new THREE.TorusGeometry(.036 - i * .004, .008, 6, 14), T(x * .076, .03, -.45 - i * .08, 0, Z, 0), 0xe8eef2, .4, .1])]),
    [Cy(.075, .075, .22, 16), T(0, -.065, -.2, Z), ...Dk], ...[0, 1, 2, 3, 4, 5].map(i => [new THREE.TorusGeometry(.078, .011, 6, 18), T(0, -.065, -.12 - i * .035, 0, Z, 0), ...Cu]), [Cy(.05, .05, .22, 12), T(0, .13, -.2, Z), ...Dk], [Cy(.055, .055, .03, 12), T(0, .13, -.32, Z), ...St], [B(.03, .03, .1), T(0, .09, -.2), ...Dk]],
    g: [[Sp(.024, 8, 6), T(.08, .03, -.88)], [Sp(.024, 8, 6), T(-.08, .03, -.88)], [Cy(.012, .012, .02, 8), T(0, -.065, -.12, Z)]], x: [...zz, [Cy(.036, .036, .2, 12), T(0, .13, -.2, Z)]], mz: -.9, lh: [0, -.1, -.42] };
  // captured rivet driver: crude Vharek iron, welded patches, pressure tank, hot barrel
  VM.rivet = { p: [[RB(.125, .14, .3, .02), T(0, .02, -.12), ...RS], [RB(.13, .05, .24, .01), T(.0, .1, -.12), 0x4a2a22, .7, .6], [Cy(.045, .062, .42, 10), T(0, .05, -.46, Z), ...IRN], [Cy(.068, .068, .06, 10), T(0, .05, -.7, Z), ...Dk], [Cy(.052, .052, .04, 10), T(0, .05, -.28, Z), ...St],
    [Cy(.082, .082, .28, 12), T(0, -.095, -.2, Z), 0x5a4a3a, .75, .6], [Cy(.084, .084, .02, 12), T(0, -.095, -.07, Z), ...St], [Cy(.084, .084, .02, 12), T(0, -.095, -.33, Z), ...St], [Cy(.012, .012, .35, 6), T(.08, .1, -.4, 0, 0, Z), ...St], [Cy(.012, .012, .35, 6), T(-.08, .1, -.4, 0, 0, Z), ...St],
    [RB(.1, .02, .13, .006), T(.065, .06, -.06, 0, 0, .2), 0x6b7a6a, .6, .5], [RB(.09, .12, .03, .006), T(-.063, .03, -.2, 0, .0, 0), 0x6b5a30, .6, .5], ...[0, 1, 2, 3, 4].map(i => [Cy(.01, .01, .014, 6), T(-.064, .0 + (i % 2) * .04, -.1 - i * .035, 0, 0, Z), ...St]),
    grip(.02), [Cy(.016, .016, .1, 6), T(0, -.075, .03, .4), ...RAG], ...[0, 1, 2].map(i => [Cy(.03, .03, .014, 8), T(0, -.075 - i * .02, .02 + i * .01, .3), ...RAG]), [RB(.07, .09, .17, .02), T(0, .02, .1), ...IRN], [B(.05, .04, .06), T(0, .1, -.1), ...Dk], [new THREE.TorusGeometry(.04, .006, 6, 12, Math.PI), T(0, -.04, -.08, 0, Z, Math.PI), ...IRN], [Cy(.014, .014, .1, 6), T(.07, .0, .05, 1.2, 0, Z), ...St]],
    g: [[Cy(.046, .046, .006, 10), T(0, .05, -.7, Z)], ...[0, 1, 2].map(i => [B(.12, .012, .012), T(0, .05 + i * .0, -.55 - i * .07)])], mz: -.76, lh: [0, -.12, -.42] };
  // hook-axe: banded haft, forward cutting bit and a back hook, lit edge
  const axeSh = new THREE.Shape(); [[-.04, -.11], [.18, -.15], [.31, .0], [.29, .17], [.14, .27], [.0, .3], [-.1, .22], [-.27, .12], [-.34, -.04], [-.31, -.17], [-.22, -.07], [-.1, .02]].forEach(([u, v], i) => i ? axeSh.lineTo(u, v) : axeSh.moveTo(u, v));
  const axeG = new THREE.ExtrudeGeometry(axeSh, { depth: .034, bevelEnabled: true, bevelSize: .007, bevelThickness: .008, bevelSegments: 2 }); axeG.translate(0, 0, -.017); axeG.rotateY(Math.PI / 2); axeG.scale(1, .72, .72);
  const hd = V(.1, .62, -.78).normalize(), hq = new THREE.Quaternion().setFromUnitVectors(UP, hd), tip = V(.0, -.18, .16).addScaledVector(hd, .72);
  VM.hookaxe = { p: [[Cy(.022, .027, .78, 10), new THREE.Matrix4().compose(V(0, -.18, .16).addScaledVector(hd, .36), hq, ONE), ...Dk], ...[0, 1, 2, 3, 4].map(i => [Cy(.03, .03, .03, 10), new THREE.Matrix4().compose(V(0, -.18, .16).addScaledVector(hd, .12 + i * .045), hq, ONE), ...RAG]), [Cy(.034, .034, .16, 10), new THREE.Matrix4().compose(V(0, -.18, .16).addScaledVector(hd, .05), hq, ONE), ...GLV],
    [axeG, new THREE.Matrix4().compose(tip.clone().addScaledVector(hd, -.02), hq, ONE), 0xc4ccd4, .3, .9], [Cy(.035, .03, .14, 8), new THREE.Matrix4().compose(tip.clone().addScaledVector(hd, -.12), hq, ONE), ...Dk], [new THREE.ConeGeometry(.018, .16, 6), new THREE.Matrix4().compose(tip.clone().addScaledVector(hd, .3), hq, ONE), ...St]],
    g: [[B(.012, .02, .02), new THREE.Matrix4().compose(tip.clone().addScaledVector(hd, .06).add(V(0, .0, -.31 * .85)), hq, ONE)]], mz: -.3, lh: [-.01, -.0, -.2], melee: 1 };
  // grenade viewmodels: the right hand cups the grenade, left thumb on the pin
  for (const k of ['frag', 'arcgren', 'smoke']) VM[k] = { p: [], g: [[Sp(.004, 4, 3), T(0, 0, 0)]], mz: -.2, lh: [-.02, -.06, -.04], gren: k };
  const vmSheet = sheet.clone(), vmFlashM = new THREE.MeshBasicMaterial({ map: vmSheet, color: new THREE.Color(0xffdca0).multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  VM.axe = VM.hookaxe;
  function viewmodel(key) {
    const s = VM[key], g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); inner.add(new THREE.Mesh(merge([...s.p, ...rArm, ...lArm(...s.lh)].filter(Boolean)), mat));
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58e0ff).multiplyScalar(2) }); inner.add(new THREE.Mesh(merge(s.g), glowMat));
    const parts = {}; // extra emissive handles
    if (s.x) { const xm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58e0ff).multiplyScalar(2.4) }), xo = new THREE.Mesh(merge(s.x), xm); inner.add(xo); parts.cap = parts.prongs = xm; parts.xMesh = xo;
      const c0 = new THREE.Color(key === 'arc' ? 0xb580ff : 0x58e0ff).multiplyScalar(2.6), c1 = new THREE.Color(key === 'arc' ? 0x40307a : 0x1a5a70);
      live(xo, t => { const f = .5 + .5 * Math.sin(t * (key === 'arc' ? 23 : 3)); xm.color.copy(c1).lerp(c0, f); }); }
    if (s.gren) { const gr = grenade(s.gren); gr.scale.setScalar(1.7); gr.position.set(.0, -.02, -.12); gr.rotation.set(.3, .4, .2); inner.add(gr); }
    const flash = new THREE.Mesh(flashG, vmFlashM); flash.position.set(0, .04, s.mz - .06); flash.scale.setScalar(.55); flash.visible = false; g.add(flash);
    // melee swing on the inner pivot: windup .0-.3, strike .3-.55, recover .55-1
    const ease = x => x * x * (3 - 2 * x), swing = p => { if (!s.melee) return; p = Math.max(0, Math.min(1, p)); let a;
      if (p < .3) a = ease(p / .3) * -1; else if (p < .55) a = -1 + ease((p - .3) / .25) * 2.7; else a = 1.7 * (1 - ease((p - .55) / .45));
      inner.rotation.set(a * .5, a * -.14, a * .22); inner.position.set(a * .02, -Math.abs(a) * .03 + (a < 0 ? .04 : 0), a * -.07); };
    return { group: g, flash, mz: s.mz, glowMat, inner, swing, parts };
  }
  // pick a random frame of the flash sheet (bots share one, the viewmodel has its own)
  function flashFrame(vm) { (vm ? vmSheet : sheet).offset.set((Math.random() * 2 | 0) * .5, (Math.random() * 2 | 0) * .5); }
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
