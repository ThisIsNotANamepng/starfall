// Procedural characters, drones, first-person weapons and pickups for the FPS module.
// Everything is merged smooth primitives (capsules, lathes, rounded boxes) with per-vertex colour + roughness/metalness.
import * as THREE from 'three';
import { cv, B, RB, Cy, T, merge, pbrMat, glowTex } from './fps-world.js';

export const TEAM_COL = [0x66e0ff, 0xff5030];
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1);
const Sp = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h), Cap = (r, l, rs = 10) => new THREE.CapsuleGeometry(r, l, 4, rs);
const Z = Math.PI / 2; // rotate a Y-axis primitive to lie along Z
// capsule limb between two points -> [geometry, matrix]
function seg(ax, ay, az, bx, by, bz, r) {
  const d = V(bx - ax, by - ay, bz - az), len = d.length();
  return [Cap(r, Math.max(.01, len - r * .5)), new THREE.Matrix4().compose(V((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE)];
}
const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);

// A armour, D undersuit, T team paint, am = armour metalness
const SKINS = {
  concord: { A: 0xdfe6ec, D: 0x243244, T: 0x2f7fe0, glow: 0x7fe8ff, am: .25 },
  torv: { A: 0xb9c2cb, D: 0x343a42, T: 0x2f7fe0, glow: 0x7fe8ff, am: .35, bulk: 1 },
  vip: { A: 0xeef1f3, D: 0x1f4a48, T: 0x30c0a0, glow: 0xa0ffe0, am: .2 },
  vharek: { A: 0x3d3639, D: 0x131012, T: 0x9a2018, glow: 0xff4a22, am: .85, crest: 1 },
  brute: { A: 0x4c3c36, D: 0x161111, T: 0x741410, glow: 0xff7a22, am: .85, crest: 1, bulk: 1 },
  warden: { A: 0x302b32, D: 0x100e12, T: 0xc79a2a, glow: 0xffb040, am: .9, crest: 1 },
  archon: { A: 0x261d24, D: 0x0c090b, T: 0xd8a830, glow: 0xffd060, am: .95, crest: 1, bulk: 1, horns: 1 },
};
SKINS.sniper={...SKINS.vharek,A:0x3c3d4a,T:0x696270,glow:0xff1818};
SKINS.saboteur={...SKINS.vharek,A:0x252f30,T:0x32625c,glow:0xb5ff7d};
SKINS.bulwark={...SKINS.brute,T:0x8a622a};
SKINS.breacher={...SKINS.brute,T:0xc83a17};
const GUN = [0x1c1e23, .36, .9], GLV = [0x15171b, .72, .1];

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

export function makeModels() {
  const mat = pbrMat({ envMapIntensity: 1.1 });
  const flashT = glowTex('rgba(255,255,255,1)', 'rgba(255,220,150,.5)'), sheet = muzzleSheet();
  const fm = (c, k = 2.2) => new THREE.MeshBasicMaterial({ map: sheet, color: new THREE.Color(c).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flashM = [fm(0xa8ecff), fm(0xff8a50)];
  // muzzle flash: a face-on star plus two long planes so it reads from the side
  const flashG = merge([[new THREE.PlaneGeometry(.55, .55), null], [new THREE.PlaneGeometry(.3, .8), T(0, 0, -.3, Z, 0, 0)], [new THREE.PlaneGeometry(.3, .8), T(0, 0, -.3, Z, 0, Z)]]);
  const blobM = new THREE.MeshBasicMaterial({ map: (() => { const c = cv(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.6, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, fog: false });
  const blobG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cache = {};
  const mk = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); if (m === mat) o.castShadow = o.receiveShadow = true; return o; };
  const fx1 = o => { o.layers.set(1); return o; }; // layer 1 = skipped by the AO pass
  const blob = (s) => { const b = fx1(new THREE.Mesh(blobG, blobM)); b.scale.setScalar(s); b.position.y = .025; b.renderOrder = 1; return b; };

  function skinGeo(name) {
    if (cache[name]) return cache[name];
    const s = SKINS[name], k = s.bulk ? 1.2 : 1, A = [s.A, .42, s.am], D = [s.D, .86, 0], Tm = [s.T, .45, .35];
    const sx = .27 * k, gx = .13;
    const upper = merge([
      [Sp(.15), T(0, .02, 0, 0, 0, 0, 1.15 * k, .75, .9), ...D], [Cy(.15, .15, .07, 16), T(0, .1, 0, 0, 0, 0, 1.1 * k, 1, .85), ...GUN], [Cap(.125, .1, 12), T(0, .2, 0, 0, 0, 0, 1.1 * k, 1, .85), ...D],
      [lathe([[.1, .26], [.17, .3], [.2, .42], [.2, .52], [.15, .6], [.07, .645]]), T(0, 0, 0, 0, 0, 0, 1.33 * k, 1, .95), ...A],
      [RB(.27 * k, .17, .07, .03), T(0, .47, -.165), ...Tm], [RB(.09, .04, .02, .008), T(-.06 * k, .5, -.203), 0xe8e8e8, .3, .2], [new THREE.TorusGeometry(.085, .03, 8, 14), T(0, .64, 0, Z), ...D],
      [RB(.28, .36, .13, .045), T(0, .44, .2), ...GUN], [Cap(.045, .2), T(.08, .46, .275), ...A], [Cap(.045, .2), T(-.08, .46, .275), ...A],
      [Sp(.13), T(sx + .01, .6, 0, 0, 0, -.4, 1.3 * k, .68, 1.35), ...Tm], [Sp(.13), T(-sx - .01, .6, 0, 0, 0, .4, 1.3 * k, .68, 1.35), ...Tm], [RB(.1, .17, .13, .03), T(.17 * k, .0, 0), ...A], [RB(.1, .17, .13, .03), T(-.17 * k, .0, 0), ...A],
      [...seg(sx, .56, 0, sx, .33, -.06, .066), ...D], [...seg(sx, .33, -.06, gx + .02, .3, -.33, .06), ...A], [Sp(.056), T(gx + .02, .3, -.34), ...GLV],
      [...seg(-sx, .56, 0, -sx + .02, .34, -.2, .066), ...D], [...seg(-sx + .02, .34, -.2, gx - .03, .3, -.7, .06), ...A], [Sp(.056), T(gx - .03, .31, -.71), ...GLV],
      // rifle carried at the shoulder
      [RB(.065, .12, .44, .016), T(gx, .37, -.5), ...GUN], [B(.03, .025, .3), T(gx, .44, -.5), ...GLV], [Cy(.022, .022, .34, 10), T(gx, .385, -.88, Z), ...GUN], [Cy(.032, .032, .08, 10), T(gx, .385, -1.05, Z), 0x2c2f35, .3, 1],
      [RB(.05, .1, .22, .02), T(gx, .37, -.17), ...GLV], [RB(.045, .14, .07, .012), T(gx, .26, -.45, .15), ...GUN], [RB(.04, .1, .05, .012), T(gx, .28, -.33, .3), ...GLV], [RB(.05, .05, .2, .015), T(gx, .325, -.72), ...GLV], [B(.07, .016, .2), T(gx, .39, -.52), ...Tm],
    ]);
    const head = merge([[Cy(.055, .065, .1, 10), T(0, -.02, 0), ...D], [Sp(.117, 18, 14), T(0, .115, 0, 0, 0, 0, 1, 1.1, 1.12), ...A], [RB(.13, .08, .1, .03), T(0, .04, -.1), ...GUN],
      [Cy(.036, .036, .26, 10), T(0, .11, 0, 0, 0, Z), ...GUN], [RB(.2, .03, .2, .012), T(0, .2, .03, -.2), ...A],
      ...(s.crest ? [[RB(.035, .1, .28, .014), T(0, .255, .01), ...Tm]] : [[Cy(.006, .006, .16, 6), T(.11, .25, .05), ...GUN]]),
      ...(s.horns ? [[new THREE.ConeGeometry(.04, .3, 8), T(.13, .3, 0, 0, 0, -.5), ...Tm], [new THREE.ConeGeometry(.04, .3, 8), T(-.13, .3, 0, 0, 0, .5), ...Tm]] : [])]);
    // visor: a band of a slightly larger sphere, centred on the face (-Z)
    const visor = new THREE.SphereGeometry(.121, 16, 5, Math.PI * 1.5 - .95, 1.9, 1.22, .42); visor.applyMatrix4(T(0, .115, 0, 0, 0, 0, 1, 1.1, 1.12));
    const thigh = merge([[Cap(.097 * k, .24, 12), T(0, -.21, 0), ...D], [RB(.175 * k, .27, .12, .04), T(0, -.2, -.06), ...A], [RB(.06, .14, .1, .02), T(.085 * k, -.16, 0), ...GUN]]);
    const shin = merge([[Sp(.072), T(0, 0, -.02), ...Tm], [Cap(.08 * k, .25, 12), T(0, -.22, 0), ...A], [RB(.13 * k, .25, .08, .025), T(0, -.2, -.055), ...A], [RB(.135 * k, .11, .3, .04), T(0, -.455, -.05), ...GLV], [RB(.14 * k, .03, .31, .01), T(0, -.5, -.05), 0x0a0a0c, .9, 0]]);
    const glow = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .08, metalness: .6, emissive: s.glow, emissiveIntensity: 2.2 });
    return cache[name] = { upper, head, visor, thigh, shin, glow, k };
  }
  function humanoid(name, scale, team) {
    const sg = skinGeo(name), g = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group();
    upper.position.y = .95; upper.add(mk(sg.upper)); head.position.y = .7; head.add(mk(sg.head), mk(sg.visor, sg.glow)); upper.add(head);
    const leg = s => { const t = mk(sg.thigh), sh = mk(sg.shin); t.position.set(s * .115 * sg.k, .95, 0); sh.position.y = -.43; t.add(sh); return [t, sh]; };
    const [legL, shinL] = leg(-1), [legR, shinR] = leg(1);
    const flash = fx1(new THREE.Mesh(flashG, flashM[team])); flash.position.set(.13, .385, -1.14); flash.visible = false; upper.add(flash);
    g.add(upper, legL, legR, blob(1.5)); g.scale.setScalar(scale);
    return { group: g, upper, head, legL, legR, shinL, shinR, flash };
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
  function walker() {
    const g=new THREE.Group(),upper=new THREE.Group(),legs=[],H=[0x403c3a,.4,.85],R=[0x86261d,.5,.65];
    upper.position.y=1.45;
    upper.add(mk(merge([[RB(1.35,.52,1.8,.16),null,...H],[RB(.85,.22,1.2,.08),T(0,.35,0),...R],[Cy(.22,.3,.6,16),T(0,.28,-.7,Z),...GUN],
      [Cy(.09,.11,1.1,12),T(.35,.3,-1.1,Z),...GUN],[Cy(.09,.11,1.1,12),T(-.35,.3,-1.1,Z),...GUN],
      ...[-1,1].flatMap(x=>[-.65,.6].map(z=>[RB(.22,.32,.45,.06),T(x*.72,0,z),...R])),
      ...[-.28,0,.28].map(x=>[B(.12,.4,.16),T(x,.0,.97),...GUN])])));
    const glowMat=new THREE.MeshBasicMaterial({color:new THREE.Color(0xff8020).multiplyScalar(2.2)});
    upper.add(new THREE.Mesh(merge([[RB(.6,.28,.03,.01),T(0,0,.99)],[Sp(.1),T(0,.18,-.96)]]),glowMat));
    for(const x of [-1,1])for(const z of [-.65,.65]){const leg=new THREE.Group();leg.position.set(x*.62,1.4,z);
      leg.add(mk(merge([[Sp(.17),null,...R],[...seg(0,0,0,x*.6,-.55,z*.2,.12),...H],[RB(.22,.45,.25,.04),T(x*.55,-.8,z*.2,0,0,-x*.25),...R],[...seg(x*.6,-.55,z*.2,x*.8,-1.25,z*.25,.09),...GUN],[RB(.42,.12,.6,.04),T(x*.8,-1.31,z*.25),...H]])));legs.push(leg);g.add(leg);}
    const flash=fx1(new THREE.Mesh(flashG,flashM[1]));flash.position.set(0,.3,-1.7);flash.visible=false;upper.add(flash);g.add(upper,blob(3.8));return{group:g,upper,legs,flash,glowMat};
  }
  function limpet() {const g=new THREE.Group(),glowMat=new THREE.MeshBasicMaterial({color:0xff3820});g.add(mk(merge([[Cy(.22,.25,.13,12),T(0,.1,0),...GUN],[RB(.27,.09,.18,.02),T(0,.21,0),0x6b3620,.5,.7]])),new THREE.Mesh(merge([[Sp(.035),T(0,.28,0)]]),glowMat));return{group:g,glowMat};}
  function station(type) {
    const g=new THREE.Group();g.add(mk(merge([[RB(.85,1.8,.65,.12),T(0,.9,0),0xc5d0d7,.45,.4],[Cy(.16,.16,1.1,14),T(-.22,1,0),0x658f9a,.35,.8],[Cy(.16,.16,1.1,14),T(.22,1,0),0x658f9a,.35,.8],[RB(.7,.4,.1,.03),T(0,1.45,-.34),...GUN],[new THREE.TorusGeometry(.19,.035,8,16),T(.42,.55,-.25,0,.7,0),...GUN]])));
    g.add(new THREE.Mesh(merge([[B(.52,.15,.015),T(0,1.45,-.4)],[B(.1,.32,.02),T(0,.6,-.34)],[B(.32,.1,.02),T(0,.6,-.34)]]),new THREE.MeshBasicMaterial({color:0x8dffc5})));return g;
  }
  function actor(kind, team, scale, name) {
    let m;
    if(kind==='walker')m=walker();else if(kind==='limpet')m=limpet();else if(kind==='drone'||kind==='mite'){m=drone();if(kind==='mite')m.group.scale.setScalar(.52);}
    else if(kind==='core'||kind==='guard'){m=core();if(kind==='guard')m.glowMat.color.setHex(0x40ccff);}
    else m=humanoid({officer:'concord',torv:'torv',vip:'vip',trooper:team?'vharek':'concord',brute:'brute',warden:'warden',archon:'archon',sniper:'sniper',saboteur:'saboteur',bulwark:'bulwark',breacher:'breacher'}[kind]||(team?'vharek':'concord'),scale,team);
    if(kind==='sniper'){m.upper.add(mk(merge([[Cy(.025,.025,.65,10),T(.13,.385,-1.32,Z),...GUN],[Cy(.065,.055,.26,12),T(.13,.53,-.6,Z),...GUN],[Cy(.006,.006,.5,6),T(.26,.8,.2),...GUN]])));}
    if(kind==='bulwark') {m.slab=new THREE.Group();m.slab.position.set(-.18,1,-.78);m.slab.add(mk(merge([[RB(.9,1.65,.13,.1),null,0x403c36,.35,.9],[B(.7,.12,.14),T(0,.58,0),0xb8892a,.4,.6],[B(.7,.12,.14),T(0,-.58,0),0xb8892a,.4,.6]])));
      const slabM=new THREE.MeshStandardMaterial({color:0xff8a32,emissive:0xff5a18,emissiveIntensity:1.4,transparent:true,opacity:.3,roughness:.2,metalness:.6,depthWrite:false});const energy=fx1(new THREE.Mesh(RB(1.13,1.83,.05,.06),slabM));energy.position.z=-.1;m.slab.add(energy);m.group.add(m.slab);}
    if(kind==='breacher'){m.upper.add(mk(merge([...[1,-1].map(x=>[new THREE.ConeGeometry(.07,.3,8),T(x*.38,.82,-.02,0,0,-x*.6),0xc5b3a0,.3,.8]),[RB(.17,.16,.34,.02),T(0,.7,-.12),0x963422,.45,.6]])));}
    if(kind==='saboteur'){m.upper.add(mk(merge([...[1,-1].flatMap(x=>[0,1,2].map(i=>[Cy(.04,.045,.12,8),T(x*.2,.25+i*.14,.28,Z),0x8d5532,.4,.8]))])));
      m.group.traverse(o=>{if(o.isMesh&&o.material===mat){o.material=mat.clone();o.material.transparent=true;o.material.opacity=.48;o.material.depthWrite=true;}});}
    if (team === 0 && name) { m.tag = tag(name); m.tag.position.y = 2.3 / scale; m.group.add(m.tag); }
    return m;
  }

  // ---- first-person weapons (barrel along -Z, origin at the grip) with both arms
  const Wc = [0xcfd6dc, .38, .45], Dk = [0x2a2e35, .42, .85], Bl = [0x2f6fc8, .45, .35], St = [0x9aa0a8, .22, 1], SLV = [0x25364a, .85, 0], PAD = [0x3d4856, .5, .4];
  const rArm = [[...seg(.015, -.12, .09, .13, -.33, .6, .052), ...SLV], [RB(.1, .07, .2, .03), T(.065, -.2, .3, .38, -.2, 0), ...PAD], [RB(.078, .115, .095, .03), T(0, -.085, .03, .25), ...GLV], [Cap(.016, .05, 6), T(-.035, -.045, -.01, Z, 0, .3), ...GLV]];
  const lArm = (x, y, z) => [[...seg(x - .02, y - .02, z + .03, x - .34, y - .26, z + .62, .052), ...SLV], [RB(.1, .07, .2, .03), T(x - .16, y - .12, z + .3, .38, .52, 0), ...PAD], [Sp(.056, 12, 8), T(x, y, z, 0, 0, 0, 1.1, .9, 1.25), ...GLV]];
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
  VM.carbine={p:[[RB(.076,.12,.32,.025),T(0,.02,-.17),...Wc],[RB(.084,.09,.19,.022),T(0,.025,-.42),...Dk],[Cy(.025,.025,.12,12),T(0,.02,-.56,Z),...St],grip(),[RB(.06,.17,.09,.015),T(0,-.1,-.18,.2),...Dk],[RB(.06,.08,.12,.02),T(0,.01,.12),...Dk],[new THREE.TorusGeometry(.035,.008,6,14),T(0,.13,-.16),...Dk]],g:[[B(.078,.014,.17),T(0,.05,-.2)]],mz:-.64,lh:[0,-.07,-.4]};
  VM.marksman={p:[...VM.rifle.p,[Cy(.018,.018,.48,12),T(0,.03,-1.02,Z),...St],[Cy(.043,.05,.35,16),T(0,.18,-.24,Z),...Dk],[Cy(.065,.065,.06,16),T(0,.18,-.44,Z),...Wc],[RB(.025,.08,.08,.01),T(0,.13,-.18),...Dk],...[1,-1].map(x=>[Cy(.008,.008,.3,8),T(x*.06,-.13,-.67,0,0,x*.25),...St])],g:[[B(.068,.014,.22),T(0,.048,-.2)],[Cy(.055,.055,.005,16),T(0,.18,-.475,Z)]],mz:-1.28,lh:[0,-.085,-.55]};
  VM.lmg={p:[...VM.rifle.p,[RB(.13,.13,.36,.025),T(0,.01,-.49),...Wc],[Cy(.105,.105,.18,16),T(0,-.12,-.19,Z),...Dk],[RB(.035,.035,.3,.01),T(.1,.1,-.2),...St],...[0,1,2,3,4,5].map(i=>[B(.135,.016,.022),T(0,.04,-.42-i*.045),...Dk]),...[0,1,2,3,4].map(i=>[Cy(.014,.014,.065,8),T(.09,-.07+i*.023,-.17,0,0,Z),0xc49332,.35,.8])],g:[[B(.137,.014,.24),T(0,.06,-.53)]],mz:-.94,lh:[0,-.09,-.55]};
  VM.coil={p:[[RB(.085,.12,.35,.02),T(0,.01,-.12),...Dk],[Cy(.023,.023,.9,14),T(0,.05,-.67,Z),...St],...[0,1,2,3,4,5,6,7].map(i=>[new THREE.TorusGeometry(.062,.014,8,16),T(0,.05,-.4-i*.095),...Wc]),[RB(.06,.1,.24,.02),T(0,.01,.17),...Dk],grip(),[Cy(.032,.032,.2,12),T(0,.16,-.15,Z),...Dk],[RB(.065,.17,.08,.012),T(0,-.1,-.17),...Dk]],g:[...[0,1,2,3,4,5,6,7].map(i=>[new THREE.TorusGeometry(.046,.005,6,14),T(0,.05,-.4-i*.095)])],mz:-1.15,lh:[0,-.065,-.55]};
  VM.arc={p:[[RB(.12,.12,.36,.035),T(0,.02,-.18),...Wc],grip(),...[1,-1].flatMap(x=>[[Cy(.026,.04,.4,12),T(x*.075,.03,-.57,Z),...Dk],[Cy(.017,.025,.12,12),T(x*.075,.03,-.81,Z),...St]]),[Cy(.075,.075,.2,16),T(0,-.055,-.23,0,0,Z),...Dk],[RB(.07,.09,.12,.02),T(0,.01,.1),...Dk],...[0,1,2].map(i=>[new THREE.TorusGeometry(.065,.013,8,16,Math.PI),T(0,-.08,-.19-i*.035,0,Z,Z),...Dk])],g:[[Cy(.055,.055,.13,16),T(0,-.055,-.23,0,0,Z)],...[1,-1].map(x=>[Sp(.026),T(x*.075,.03,-.88)])],mz:-.88,lh:[0,-.1,-.43]};
  VM.rivet={p:[[RB(.12,.13,.28,.025),T(0,.02,-.14),0x66372c,.5,.85],[Cy(.045,.065,.38,12),T(0,.045,-.45,Z),...St],[Cy(.065,.065,.06,12),T(0,.045,-.66,Z),...Dk],grip(),[Cy(.08,.08,.25,12),T(0,-.1,-.2,Z),...Dk],[RB(.07,.08,.16,.02),T(0,.02,.11),...Dk],...[1,-1].map(x=>[Cy(.012,.012,.35,8),T(x*.075,.07,-.35,Z),...St]),...[0,1,2].map(i=>[B(.125,.015,.02),T(0,.1,-.06-i*.07),...Dk])],g:[[Cy(.033,.033,.08,12),T(0,.045,-.665,Z)],[B(.123,.02,.1),T(0,.035,-.16)]],mz:-.7,lh:[0,-.12,-.39]};
  const blade=new THREE.Shape();blade.moveTo(-.035,0);blade.lineTo(-.22,.07);blade.lineTo(-.27,.27);blade.lineTo(-.17,.22);blade.lineTo(.04,.29);blade.lineTo(.18,.18);blade.lineTo(.045,.11);blade.closePath();
  VM.hookaxe={p:[[Cy(.025,.03,.63,12),T(.035,.08,-.23,0,0,.12),...Dk],[new THREE.ExtrudeGeometry(blade,{depth:.035,bevelEnabled:true,bevelSize:.008,bevelThickness:.006,bevelSegments:2,steps:1}),T(.03,.31,-.25,0,.15,.12),...St],...[0,1,2,3].map(i=>[Cy(.029,.029,.027,10),T(.05,-.1+i*.05,-.23),...GLV])],g:[[B(.018,.1,.015),T(.07,.48,-.22)]],mz:-.24,lh:[-.01,-.13,-.24]};
  const vmSheet = sheet.clone(), vmFlashM = new THREE.MeshBasicMaterial({ map: vmSheet, color: new THREE.Color(0xa8ecff).multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  function viewmodel(key) {
    const s = VM[key], g = new THREE.Group(); g.add(new THREE.Mesh(merge([...s.p, ...rArm, ...lArm(...s.lh)]), mat));
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58e0ff).multiplyScalar(2) }); g.add(new THREE.Mesh(merge(s.g), glowMat));
    const flash = new THREE.Mesh(flashG, vmFlashM); flash.position.set(0, .04, s.mz - .06); flash.scale.setScalar(.55); flash.visible = false; g.add(flash);
    return { group: g, flash, mz: s.mz, glowMat };
  }
  // pick a random frame of the flash sheet (bots share one, the viewmodel has its own)
  function flashFrame(vm) { (vm ? vmSheet : sheet).offset.set((Math.random() * 2 | 0) * .5, (Math.random() * 2 | 0) * .5); }
  function pickup(type) {
    const c = type === 'health' ? 0x40ff80 : 0xffc040, g = new THREE.Group();
    g.add(mk(type === 'health' ? merge([[Cap(.13, .22, 14), null, 0xe8eef2, .35, .2], [Cy(.134, .134, .09, 16), T(0, 0, 0), 0x18a050, .4, .2], [Cy(.07, .09, .06, 12), T(0, .26, 0), ...GUN], [Cy(.07, .09, .06, 12), T(0, -.26, 0, Math.PI), ...GUN]])
      : merge([[RB(.42, .24, .26, .03), null, 0x2c3540, .45, .7], [RB(.44, .04, .28, .012), T(0, .135, 0), ...GUN], [new THREE.TorusGeometry(.06, .012, 6, 12, Math.PI), T(0, .15, 0), ...St], [B(.3, .1, .265), T(0, -.02, 0), 0xc89020, .5, .3]])));
    g.add(new THREE.Mesh(type === 'health' ? merge([[B(.05, .14, .28), null], [B(.14, .05, .28), null]]) : merge([[B(.424, .025, .264), T(0, .07, 0)]]), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.8) })));
    const h = fx1(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: flashT, color: c, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }))); h.position.y = -.42; g.add(h);
    return g;
  }
  return { actor, viewmodel, pickup, station, flashT, flashFrame, mat };
}
