// glTF human figures for the FPS (owned by the "humans" agent; see journal/humans.md).
// ASSET: assets/uen-human.glb — Quaternius "SWAT" character, CC0 1.0 (see assets/LICENSE.md). 1.5 MB, 4 skinned meshes (shared 62-bone rig),
//   flat-colour materials Swat / Swat_Black / Skin / Visor, 24 clips ("CharacterArmature|Idle_Gun_Pointing", "Run_Shoot", "Walk", "Death"…). Faces +Z.
// CONTRACT
//   export async function loadHumans() -> null | { actor(kind, team, scale, name) -> handle | null }
//   Return null (or throw) when the asset can't load: fps-models.js then builds its procedural figures. actor() returns null for kinds it
//   doesn't cover (aliens, robots, drones…), so only the human kinds use the glTF.
//   handle = { group, upper, head, flash, update(dt, s) } where s = { alive, deadT, speed (m/s), fwd (-1..1, + = forward), pitch, flinch, firing, crouch, time }.
//   fps.js animate() positions/rotates handle.group while alive and calls update() every frame instead of its leg/torso code (also after death).
//   `upper`/`head` must exist (fps.js attaches name tags / cones to group and reads head for some effects); `flash` = muzzle flash Mesh (visible toggled by fps.js).
// Covers kinds officer / torv / trooper (marine, open visor) / vip (unarmed) on team 0 only. Geometry, materials, clips and the flash are shared by every clone;
// only skeletons and mixers are per actor. Per-actor skeleton bone textures are freed with the GL context (dispose.js doesn't know Skeleton).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const URL_GLB = new URL('../assets/uen-human.glb', import.meta.url).href;
const HEIGHT = 1.85; // engine actor height (head sphere centre 1.71 m + .24 m radius at scale 1)
const NAVY = 0x14233f, NAVY_KIT = 0x0a1322, GOLD = 0xc9a227;
const SKINS = [0xc99a78, 0x8d5e43, 0xe0b894, 0x6b4430, 0xd8a98a], HAIRS = [0x1b1612, 0x3a2a1c, 0x6b4a2a, 0x8a8a8c];
// per kind: cloth = Swat material, kit = Swat_Black (vest, gloves, boots), look = head style, trim = gold, width = x/z bulk, armed
const VARIANTS = {
  officer: { cloth: NAVY, kit: NAVY_KIT, look: 'bare', trim: true, width: 1, armed: true },           // bare head, hair or peaked cap with gold band
  torv: { cloth: 0x1a3258, kit: 0x4a505c, look: 'beard', trim: true, width: 1.14, armed: true },    // bulkier, lighter navy, grey armour vest, beard, three bars
  trooper: { cloth: NAVY, kit: 0x161c28, look: 'open', trim: true, width: 1.04, armed: true },      // marine: helmet with the visor removed, face shows
  vip: { cloth: 0xd9d5c9, kit: 0x7b808a, look: 'civ', trim: false, width: 1, armed: false } };       // bare head, glasses, unarmed
const hash = s => { let h = 7; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

export async function loadHumans(url = URL_GLB) { // url: test hook (missing-asset fallback)
  let gltf;
  try { gltf = await new GLTFLoader().loadAsync(url); } catch (e) { console.warn('[fps] WARN humans: asset not loaded (' + (e && e.message || e) + '), procedural figures used'); return null; }
  const tpl = gltf.scene, clips = {};
  for (const c of gltf.animations) clips[c.name.split('|').pop()] = c;
  for (const n of ['Idle_Neutral', 'Run', 'Idle_Gun_Pointing', 'Idle_Gun_Shoot', 'Walk', 'Run_Shoot', 'Run_Back', 'HitRecieve', 'Death']) if (!clips[n]) { console.warn('[fps] WARN humans: clip ' + n + ' missing, procedural figures used'); return null; }
  tpl.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(tpl), K = HEIGHT / (box.max.y - box.min.y), FOOT = -box.min.y * K;

  const std = (color, rough = .6, metal = .1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const mats = {}; // cache: variant|skin|hair -> { Swat, Swat_Black, Skin, Visor }
  const matSet = (v, si, hi) => mats[v + si + hi] ||= { Swat: std(VARIANTS[v].cloth, .62), Swat_Black: std(VARIANTS[v].kit, .7, .15), Skin: std(SKINS[si], .75, 0), Visor: std(0x05080c, .18, .6) };
  const gold = std(GOLD, .32, .85), hairM = HAIRS.map(c => std(c, .85, 0)), eyeM = std(0x0c0c0e, .3, 0), whiteM = std(0xf0ece4, .5, 0), lipM = std(0x7a3f3c, .7, 0), glassM = std(0x1a1c20, .3, .8), capM = std(NAVY, .6, .1);
  // shared trim / head / gun geometry, authored in metres in rig space (+Z forward, +Y up) and attached to bones via attach()
  const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const epaulet = bx(.13, .022, .11, 0, 0, 0), bar = new THREE.TorusGeometry(.062, .008, 5, 14).rotateY(Math.PI / 2);
  const SP = (r, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs);
  const headG = SP(.105, 14, 10).scale(.92, 1.08, 1), hairG = new THREE.SphereGeometry(.112, 14, 8, 0, Math.PI * 2, 0, Math.PI * .4).scale(.95, 1.08, 1.04);
  const beardG = new THREE.SphereGeometry(.111, 14, 8, 0, Math.PI * 2, Math.PI * .7, Math.PI * .26).scale(.95, 1.08, 1.06), earG = SP(.022, 6, 4).scale(.5, 1, .8);
  const eyeW = SP(.014, 8, 6).scale(1.35, .8, .45), eyeG = SP(.0075, 6, 4), browG = bx(.05, .011, .014, 0, 0, 0), mouthG = bx(.042, .008, .01, 0, 0, 0), noseG = new THREE.ConeGeometry(.016, .034, 5).rotateX(Math.PI / 2);
  const glassG = mergeGeometries([...[1, -1].map(x => new THREE.TorusGeometry(.027, .0035, 5, 14).translate(x * .038, 0, 0)), bx(.025, .004, .004, 0, .008, 0)]);
  const capG = mergeGeometries([new THREE.CylinderGeometry(.118, .122, .07, 16).translate(0, .035, 0), SP(.12, 16, 6).scale(1, .55, 1.04).translate(0, .075, 0)]), capBandG = new THREE.CylinderGeometry(.123, .123, .018, 16), peakG = bx(.15, .008, .075, 0, 0, 0);
  // carbine, grip at the origin, barrel +Z (~.9 m long overall)
  const gunG = mergeGeometries([bx(.03, .11, .05, 0, -.055, -.01), bx(.05, .085, .42, 0, .04, .12), bx(.058, .07, .24, 0, .035, .47), new THREE.CylinderGeometry(.012, .012, .3, 8).rotateX(Math.PI / 2).translate(0, .04, .72), bx(.02, .022, .3, 0, .092, .15),
    bx(.03, .13, .06, 0, -.075, .17), bx(.045, .1, .22, 0, .03, -.2), bx(.025, .035, .05, 0, .06, .83)]);
  const domeG = new THREE.SphereGeometry(.128, 16, 8, 0, Math.PI * 2, 0, Math.PI * .5).scale(1, 1.05, 1.1), helmM = std(0x1a2130, .5, .3);
  const gunM = std(0x4a525e, .45, .7);
  const flashTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,220,150,.55)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flashG = mergeGeometries([new THREE.PlaneGeometry(.45, .45), new THREE.PlaneGeometry(.3, .8).rotateY(Math.PI / 2).translate(0, 0, .3), new THREE.PlaneGeometry(.3, .8).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0, .3)]);
  const flashM = new THREE.MeshBasicMaterial({ map: flashTex, color: new THREE.Color(.66, .93, 1).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });

  const m4 = new THREE.Matrix4(), inv = new THREE.Matrix4();
  // put a mesh under `bone` at a rig-space (bind pose, metres, +Z front) position: bone-local = boneInverse * inverse(skinnedMesh.matrixWorld) * P, because the node pose in the file isn't the bind pose (the mesh node carries the x100 scale)
  const attach = (bone, mesh, x, y, z, ry = 0) => { const sk = bone.userData.sk.skeleton; m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)); mesh.matrixAutoUpdate = false; mesh.matrix.multiplyMatrices(sk.boneInverses[sk.bones.indexOf(bone)], inv.copy(bone.userData.sk.matrixWorld).invert()).multiply(m4); bone.add(mesh); return mesh; };
  const part = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

  function actor(kind, team, scale, name) {
    if (team !== 0 || !VARIANTS[kind]) return null;
    const V = VARIANTS[kind], h = hash(name || kind + Math.random()), look = V.look, si = h % SKINS.length, hi = (h >> 3) % HAIRS.length, ms = matSet(kind, si, hi);
    const rig = clone(tpl); rig.updateMatrixWorld(true);
    rig.traverse(o => { if (!o.isSkinnedMesh) return; o.castShadow = o.receiveShadow = true; const nm = o.material.name;
      o.material = ms[nm] || ms.Swat;
      if (o.parent.name === 'Swat_Head') o.visible = false; /* glTF helmet is faceless: every kind gets a built head */ o.computeBoundingSphere(); o.boundingSphere.radius *= 1.6; });
    let sk0; rig.traverse(o => { if (o.isSkinnedMesh && !sk0) sk0 = o; });
    const bone = n => { const b = rig.getObjectByName(n); b.userData.sk = sk0; return b; };
    if (V.trim) { // gold epaulets, sleeve rank bars, belt plate, helmet stripe (bind pose is a T-pose: arms along X, +L = +X)
      for (const s of [1, -1]) { const side = s > 0 ? 'L' : 'R'; attach(bone('UpperArm' + side), part(epaulet, gold), s * .215, 1.49, .06);
        for (let i = 0; i < (kind === 'torv' ? 3 : 2); i++) attach(bone('UpperArm' + side), part(bar, gold), s * (.27 + i * .035), 1.432, .06); }
      attach(bone('Abdomen'), part(bx(.075, .045, .02, 0, 0, 0), gold), 0, 1.0, .135);
    }
    { // the glTF has no face: build one (skin sphere, ears, eyes, brows, nose, mouth) and hair / cap / beard / glasses by look
      const hb = bone('Head'), hr = hairM[hi], dk = hi === 3 ? hairM[0] : hr;
      attach(hb, part(headG, ms.Skin), 0, 1.71, .05); for (const s of [1, -1]) attach(hb, part(earG, ms.Skin), s * .097, 1.7, .045);
      for (const s of [1, -1]) { attach(hb, part(eyeW, whiteM), s * .037, 1.722, .146); attach(hb, part(eyeG, eyeM), s * .037, 1.722, .15);
        const br = attach(hb, part(browG, look === 'civ' ? dk : hr), s * .038, 1.752, .146); }
      attach(hb, part(noseG, ms.Skin), 0, 1.695, .163); attach(hb, part(mouthG, lipM), 0, 1.655, .152);
      if (look === 'bare' || look === 'civ' || look === 'beard') {
        if (look === 'bare' && (h >> 6) & 1) { // peaked navy cap with a gold band
          attach(hb, part(capG, capM), 0, 1.745, .045); attach(hb, part(capBandG, gold), 0, 1.76, .045); attach(hb, part(peakG, capM), 0, 1.757, .16); attach(hb, part(hairG, hr), 0, 1.73, .02);
        } else attach(hb, part(hairG, hr), 0, 1.74, .035);
      }
      if (look === 'open') { attach(hb, part(domeG, helmM), 0, 1.745, .04); attach(hb, part(bx(.026, .012, .17, 0, 0, 0), gold), 0, 1.868, .04); } // marine helmet, face open
      if (look === 'beard') attach(hb, part(beardG, hairM[(hi + 1) % 4]), 0, 1.71, .05);
      if (look === 'civ') attach(hb, part(glassG, glassM), 0, 1.725, .158);
    }
    // sidearm in the right hand: barrel along the finger axis (bone +Y), roll π (found by eye) puts the magazine below
    const hand = bone('WristR'), fing = new THREE.Vector3(0, 1, 0), roll = Math.PI;
    const up = new THREE.Vector3(1, 0, 0).applyAxisAngle(fing, roll), right = new THREE.Vector3().crossVectors(up, fing).normalize();
    const gun = new THREE.Group(); gun.matrixAutoUpdate = false; gun.matrix.makeBasis(right, up, fing).scale(new THREE.Vector3(.01, .01, .01)).setPosition(0, .0002, 0); hand.add(gun);
    if (V.armed) gun.add(part(gunG, gunM)); // unarmed vip keeps the (never shown) flash so the contract holds
    const flash = new THREE.Mesh(flashG, flashM); flash.position.set(0, .04, .88); flash.visible = false; flash.layers.set(1); gun.add(flash);

    const group = new THREE.Group(), wrap = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group();
    rig.rotation.y = Math.PI; rig.scale.setScalar(K * scale); rig.position.y = FOOT * scale; wrap.add(rig); wrap.scale.set(V.width, 1, V.width); upper.position.y = 1.1 * scale; head.position.y = 1.7 * scale; group.add(wrap, upper, head);

    const mixer = new THREE.AnimationMixer(rig), act = {}, get = n => act[n] ||= mixer.clipAction(clips[n]);
    let cur = null, wasDead = false, hitT = 0, sq = 1;
    const play = (n, ts = 1, fade = .18) => { const a = get(n); a.timeScale = ts; if (a === cur) return; if (n === 'Death' || n === 'HitRecieve') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = n === 'Death'; }
      a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (cur) cur.fadeOut(fade); cur = a; };
    return { group, upper, head, flash, update(dt, s) {
      if (!s.alive) { if (!wasDead) { wasDead = true; play('Death', 1, .08); } }
      else {
        if (wasDead) { wasDead = false; mixer.stopAllAction(); cur = null; hitT = 0; }
        if (s.flinch > .6 && hitT <= 0) { hitT = .54; play('HitRecieve', 1.2, .06); }
        if (hitT > 0) hitT -= dt;
        if (hitT <= 0) {
          if (s.speed > .4 && s.fwd < -.3) play('Run_Back', Math.min(1.4, s.speed / 4));
          else if (s.speed > 2.7 && !s.crouch) play(V.armed ? 'Run_Shoot' : 'Run', Math.min(1.5, Math.max(.8, s.speed / 5)));
          else if (s.speed > .4) play('Walk', Math.max(.6, s.speed / 1.8));
          else play(!V.armed ? 'Idle_Neutral' : s.firing ? 'Idle_Gun_Shoot' : 'Idle_Gun_Pointing');
        }
        sq += ((s.crouch ? .82 : 1) - sq) * Math.min(1, 10 * dt); rig.scale.y = K * scale * sq;
      }
      mixer.update(dt);
    } };
  }
  return { actor };
}
