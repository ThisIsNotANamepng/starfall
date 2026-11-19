// Realistic human figures for the FPS (team 0: officer / torv / trooper / vip).
// ASSETS (CC0, see assets/LICENSE.md): assets/uen-soldier.glb = Quaternius "Universal Base Characters" male body (textured 2K→1K, 65-bone UE rig, 12.5k tris + two
//   index-only LODs made with meshopt), eyes, eyebrows, three hair/beard meshes, and 16 clips from Quaternius "Universal Animation Library" (all on the same rig);
//   assets/uen-skin-light.webp = the light skin variant of the body colour map. Models face +Z, metres, T-pose bind, head centre ~1.71 m (= the engine's head height).
// CONTRACT (unchanged)
//   export async function loadHumans() -> null | { actor(kind, team, scale, name) -> handle | null }
//   null (or a throw) when an asset can't load: fps-models.js then builds its procedural figures. actor() returns null for kinds it doesn't cover.
//   handle = { group, upper, head, flash, update(dt, s) }, s = { alive, deadT, speed (m/s), fwd (-1..1), pitch, flinch, firing, crouch, time, cam? (THREE.Vector3, for LOD) }.
//   fps.js positions/rotates handle.group while alive and calls update() every frame instead of its leg/torso code (also after death).
// HOW IT IS BUILT
//   The uniform is NOT in the asset: the body is a nude base, so clothes are shells generated at load from the body triangles (offset along the normals, bound to the
//   same weights): shirt/trousers/belt/boots/gloves ("cloth", twill normal map, vertex colours) and a vest ("kit"). Rigid gear (pouches, epaulets, rank bars, cap/helmet,
//   glasses, sidearm) is built from boxes/spheres bound to one bone each and merged per kind+look into three skinned meshes (cloth, kit, metal) shared by every actor
//   of that look. Each actor owns one cloned armature + Skeleton; every mesh of the actor shares it (bone matrices are uploaded once per frame).
//   Per actor variety (skin tone, hair style/colour, beard, cap, glasses, bulk) is seeded by the name hash (deterministic: co-op joiners build the same people).
//   Animation: two layers (lower = legs/hips, upper = spine/arms) blended by explicit normalised weights, plus one-shot hit react and death over both.
//   LOD (by distance to s.cam): 0 full; 1 (>14 m) body LOD1, no eyes/brows/gear detail; 2 (>38 m) body LOD2 + cloth only.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = new URL('../assets/', import.meta.url).href, URL_GLB = BASE + 'uen-soldier.glb', URL_LIGHT = BASE + 'uen-skin-light.webp';
const NAVY = 0x14233f, GOLD = 0xc9a227;
const hash = s => { let h = 7; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
// per kind: shirt / trousers / vest / boots / gloves colours, vest style, head, bulk (x/z), armed
const VARIANTS = {
  officer: { shirt: 0x15264a, pants: 0x101c34, vest: 0, boots: 0x0c0e12, glove: 0x15181e, look: 'bare', bars: 2, width: 1, armed: true },
  torv: { shirt: 0x1d3562, pants: 0x14264a, vest: 0x4a505c, boots: 0x14161a, glove: 0x1a1d22, look: 'beard', bars: 3, width: 1.08, armed: true },
  trooper: { shirt: 0x14233f, pants: 0x0f1a2e, vest: 0x1b2230, boots: 0x0c0e12, glove: 0x101216, look: 'helmet', bars: 1, width: 1.03, armed: true },
  vip: { shirt: 0xd4d0c4, pants: 0x585d66, vest: 0, boots: 0x2a2c30, glove: 0, look: 'civ', bars: 0, width: 1, armed: false } };
const SKINS = [[0, 1], [0, .86], [1, 1], [1, .72], [1, .52]], HAIRS = [0x1b1612, 0x3a2a1c, 0x6b4a2a, 0x8a8a8c, 0x2a1d14]; // [texture 0 dark /1 light, tint]
const UPPER = /^(spine|neck|Head|clavicle|upperarm|lowerarm|hand|index|middle|pinky|ring|thumb)/;
const NEED = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Pistol_Idle_Loop', 'Pistol_Aim_Neutral', 'Pistol_Aim_Up', 'Pistol_Aim_Down', 'Pistol_Shoot', 'Hit_Chest', 'Hit_Head', 'Death01'];

function weaveNormal() { // 128 px twill weave as a tangent-space normal map
  const N = 128, h = new Float32Array(N * N), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + y) / 4 * Math.PI, v = (x - y) / 16 * Math.PI; h[y * N + x] = .5 + .35 * Math.sin(u) * (.7 + .3 * Math.cos(v)) + .15 * Math.sin(x * 1.7 + y * .3) * Math.sin(y * 1.3); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], k = 1.6, l = Math.hypot(dx * k, dy * k, 1), o = (y * N + x) * 4;
    im.data[o] = (-dx * k / l * .5 + .5) * 255; im.data[o + 1] = (dy * k / l * .5 + .5) * 255; im.data[o + 2] = (1 / l * .5 + .5) * 255; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(28, 28); t.anisotropy = 4; return t;
}
function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,220,150,.55)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function loadHumans(url = URL_GLB) { // url: test hook (missing-asset fallback)
  let gltf, light;
  try { [gltf, light] = await Promise.all([new GLTFLoader().loadAsync(url), new THREE.TextureLoader().loadAsync(URL_LIGHT).catch(() => null)]); }
  catch (e) { console.warn('[fps] WARN humans: asset not loaded (' + (e && e.message || e) + '), procedural figures used'); return null; }
  const clips = {}; for (const c of gltf.animations) clips[c.name] = c;
  for (const n of NEED) if (!clips[n]) { console.warn('[fps] WARN humans: clip ' + n + ' missing, procedural figures used'); return null; }
  const tpl = gltf.scene, M = {}; // M = skinned meshes by name
  tpl.traverse(o => { if (o.isSkinnedMesh) M[o.name] = o; });
  for (const n of ['SuperHero_Male', 'Body_LOD1', 'Body_LOD2', 'Eyes', 'Eyebrows', 'Hair_Buzzed', 'Hair_SimpleParted', 'Hair_Beard']) if (!M[n]) { console.warn('[fps] WARN humans: mesh ' + n + ' missing, procedural figures used'); return null; }
  for (const n in M) if (n !== 'SuperHero_Male') M[n].removeFromParent(); // actors build their own meshes on one shared skeleton
  tpl.updateMatrixWorld(true);
  const body = M.SuperHero_Male, bg = body.geometry, bones = body.skeleton.bones, bi = {}; bones.forEach((b, i) => bi[b.name] = i);
  const bindMatrix = body.bindMatrix.clone(), boneInv = body.skeleton.boneInverses.map(m => m.clone());
  const keepSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.35); // skinned bounds are bind-pose: T-pose arms are wider than the posed body, crouch/death move it
  // skin materials are authored for a PBR sheen: the metallicRoughness map's blue channel (= roughness here) must not become metalness
  const bodyMap = body.material.map, normal = body.material.normalMap, rough = body.material.roughnessMap || body.material.metalnessMap;
  for (const t of [bodyMap, normal, rough, light]) if (t) t.anisotropy = 4;
  if (light) { light.flipY = false; light.colorSpace = THREE.SRGBColorSpace; }
  const skinMats = SKINS.map(([tex, tint]) => new THREE.MeshPhysicalMaterial({ map: tex && light ? light : bodyMap, color: new THREE.Color(tint, tint, tint), normalMap: normal, normalScale: new THREE.Vector2(.8, .8), roughnessMap: rough, roughness: 1, metalness: 0,
    sheen: .6, sheenColor: new THREE.Color(.9, .45, .35), sheenRoughness: .55, specularIntensity: .5 }));
  const hairMats = HAIRS.map(c => { const m = M.Hair_Buzzed.material.clone(); m.color.set(c).multiplyScalar(1.7); m.roughness = .7; m.side = THREE.DoubleSide; return m; });
  const eyeMat = M.Eyes.material.clone(); eyeMat.metalness = 0;
  const weave = weaveNormal();
  const clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, normalMap: weave, normalScale: new THREE.Vector2(.7, .7) });
  const kitMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .15 }), metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .85 });
  const flashM = new THREE.MeshBasicMaterial({ map: flashTexture(), color: new THREE.Color(.66, .93, 1).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flashG = mergeGeometries([new THREE.PlaneGeometry(.45, .45), new THREE.PlaneGeometry(.3, .8).rotateY(Math.PI / 2).translate(0, 0, .3), new THREE.PlaneGeometry(.3, .8).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0, .3)]);

  // ---- clothing shells from the body triangles (bind pose, metres)
  const P = bg.attributes.position, Nn = bg.attributes.normal, UV = bg.attributes.uv, SI = bg.attributes.skinIndex, SW = bg.attributes.skinWeight, NV = P.count;
  const dom = new Array(NV); for (let v = 0; v < NV; v++) { let bw = -1, bj = 0; for (let k = 0; k < 4; k++) if (SW.getComponent(v, k) > bw) { bw = SW.getComponent(v, k); bj = SI.getComponent(v, k); } dom[v] = bones[bj].name; }
  const cls = v => { const n = dom[v], y = P.getY(v), ax = Math.abs(P.getX(v));
    if (/^(hand|index|middle|pinky|ring|thumb)/.test(n)) return 'glove';
    if (/^(foot|ball)/.test(n) || (/^calf/.test(n) && y < .2)) return 'boot';
    if (/^(pelvis|spine|thigh)/.test(n) && y > .95 && y < 1.03) return 'belt';
    if (/^(spine|clavicle)/.test(n) && y > 1.03 && y < 1.5 && ax < .2) return 'vest';
    if (/^(pelvis|spine|clavicle|upperarm|lowerarm|thigh|calf)/.test(n)) return y < .95 ? 'pants' : 'shirt';
    return ''; };
  const CLS = new Array(NV); for (let v = 0; v < NV; v++) CLS[v] = cls(v);
  // pass: geometry of the triangles (from `index`) whose three vertices are in `want`, pushed out along the normals, vertex-coloured by class
  function shell(index, want, offs, colors) {
    const map = new Map(), pos = [], nor = [], uv = [], sI = [], sW = [], col = [], idx = [];
    const add = v => { let n = map.get(v); if (n !== undefined) return n; n = pos.length / 3; map.set(v, n); const c = CLS[v], o = offs[c] || 0, cc = colors[c];
      pos.push(P.getX(v) + Nn.getX(v) * o, P.getY(v) + Nn.getY(v) * o, P.getZ(v) + Nn.getZ(v) * o); nor.push(Nn.getX(v), Nn.getY(v), Nn.getZ(v)); uv.push(UV.getX(v), UV.getY(v));
      for (let k = 0; k < 4; k++) { sI.push(SI.getComponent(v, k)); sW.push(SW.getComponent(v, k)); } col.push(cc.r, cc.g, cc.b); return n; };
    for (let i = 0; i < index.length; i += 3) { const a = index[i], b = index[i + 1], c = index[i + 2]; if (want.has(CLS[a]) && want.has(CLS[b]) && want.has(CLS[c])) idx.push(add(a), add(b), add(c)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
  }
  const lodIdx = [bg.index.array, M.Body_LOD1.geometry.index.array, M.Body_LOD2.geometry.index.array];
  // rigid gear: geometry in bind space bound 100 % to one bone, vertex colour, same attribute set as the shells so they merge
  const gear = (g, bone, color) => { const n = g.attributes.position.count, c = new THREE.Color(color); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => i % 4 ? 0 : bi[bone]), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => i % 4 ? 0 : 1), 4));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); return g.index ? g : g.toNonIndexed(); };
  const bx = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
  const sph = (rx, ry, rz, x, y, z, ph = Math.PI) => new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, ph).scale(rx, ry, rz).translate(x, y, z);
  // sidearm in the right hand, defined in the T-pose: forearm axis = -X, the hand's thumb side = +Z (the aim pose rolls the thumb up), so barrel -X, sights +Z, grip -Z
  const HX = -.8, HY = 1.455, HZ = -.075;
  const gunG = () => [ // barrel/slide along -X, grip toward -Z under the palm
    gear(bx(.26, .034, .04, HX - .09, HY + .018, HZ + .02), 'hand_r', 0x3a404a), gear(bx(.04, .03, .1, HX + .005, HY, HZ - .035), 'hand_r', 0x22262c), gear(bx(.02, .016, .016, HX - .245, HY + .022, HZ + .03), 'hand_r', 0x15171a)];
  const FACTORY = {}; // kind|look key -> { cloth:{0,1,2}, kit:{0,1,2}, metal } merged geometries (shared by all actors of that look)
  function gearSet(kind, look) {
    const key = kind + '|' + look; if (FACTORY[key]) return FACTORY[key];
    const V = VARIANTS[kind], c = k => new THREE.Color(V[k] || 0x000000), cap = look.includes('cap'), gl = look.includes('glasses'), kit = [], metal = [], cl = [];
    const colors = { shirt: c('shirt'), pants: c('pants'), belt: new THREE.Color(0x0e1014), boot: c('boots'), glove: c('glove'), vest: c('shirt') }, vestCol = { vest: V.vest ? c('vest') : c('shirt') };
    const offs = { shirt: .01, pants: .022, belt: .026, boot: .014, glove: .004, vest: .006 }, vestOff = { vest: .026 };
    const set = { cloth: [], kit: [], metal: [] };
    const want = new Set(['shirt', 'pants', 'belt', 'boot', ...(V.glove ? ['glove'] : []), 'vest']);
    for (let l = 0; l < 3; l++) { set.cloth[l] = shell(lodIdx[l], want, offs, colors); if (V.vest) kit[l] = shell(lodIdx[l], new Set(['vest']), vestOff, vestCol); }
    // chest rig, pouches
    const rigG = [];
    if (V.vest) { for (const x of [-.06, 0, .06]) rigG.push(gear(bx(.05, .08, .045, x, 1.28, .15), 'spine_03', 0x232a36)); for (const s of [1, -1]) rigG.push(gear(bx(.07, .09, .06, s * .19, .99, .02), 'pelvis', 0x232a36)); rigG.push(gear(bx(.04, .1, .035, -.17, 1.5, -.02), 'clavicle_l', 0x2a313d)); }
    if (cap) { rigG.push(gear(sph(.098, .06, .108, 0, 1.775, -.02, Math.PI * .5), 'Head', 0x14233f), gear(new THREE.CylinderGeometry(.099, .101, .045, 18).translate(0, 1.768, -.02), 'Head', 0x14233f), gear(bx(.14, .008, .07, 0, 1.762, .085), 'Head', 0x0e1830)); metal.push(gear(new THREE.CylinderGeometry(.1, .1, .014, 18).translate(0, 1.762, -.02), 'Head', GOLD), gear(bx(.03, .03, .006, 0, 1.79, .09), 'Head', GOLD)); }
    if (look.includes('helmet')) { rigG.push(gear(sph(.108, .1, .122, 0, 1.745, -.02, Math.PI * .58), 'Head', 0x1a2130), gear(bx(.16, .012, .06, 0, 1.795, .095), 'Head', 0x1a2130)); metal.push(gear(bx(.022, .006, .2, 0, 1.848, -.02), 'Head', GOLD)); }
    if (gl) metal.push(...[1, -1].map(s => gear(new THREE.TorusGeometry(.018, .0025, 5, 14).translate(s * .033, 1.724, .088), 'Head', 0x1a1c20)), gear(bx(.02, .003, .003, 0, 1.736, .09), 'Head', 0x1a1c20));
    // trim: epaulets, sleeve bars, buckle, chest bars
    if (V.bars) { for (const s of [1, -1]) { const b = s > 0 ? 'upperarm_l' : 'upperarm_r'; metal.push(gear(bx(.1, .012, .085, s * .19, 1.55, -.05), b, GOLD));
      for (let i = 0; i < V.bars; i++) metal.push(gear(new THREE.TorusGeometry(.078, .006, 5, 14).rotateY(Math.PI / 2).translate(s * (.29 + i * .03), 1.46, -.07), b, GOLD)); }
      metal.push(gear(bx(.05, .035, .012, 0, .99, .125), 'pelvis', GOLD), gear(bx(.06, .006, .004, .09, 1.37, .15), 'spine_03', GOLD), gear(bx(.06, .006, .004, .09, 1.355, .15), 'spine_03', GOLD)); }
    if (V.armed) metal.push(...gunG());
    set.kit = kit.map((g, l) => mergeGeometries([g, ...(l === 0 ? rigG : l === 1 ? rigG : [])].filter(Boolean))); // L2 keeps the vest shell
    if (!V.vest) set.kit = [0, 1, 2].map(l => rigG.length && l < 2 ? mergeGeometries(rigG) : null);
    set.metal = metal.length ? mergeGeometries(metal) : null; return (FACTORY[key] = set);
  }
  // attach a plain mesh under a bone at a bind-space matrix (used for the muzzle flash)
  const m4 = new THREE.Matrix4();
  const attach = (bone, mesh, mat) => { mesh.matrixAutoUpdate = false; mesh.matrix.multiplyMatrices(boneInv[bones.findIndex(b => b.name === bone.name)], mat); bone.add(mesh); return mesh; };

  // ---- animation clips split into layers (lower = everything else, upper = spine/neck/arms)
  const part = (clip, upper, tag) => { const tr = clip.tracks.filter(t => UPPER.test(t.name.split('.')[0]) === upper); return new THREE.AnimationClip(clip.name + tag, clip.duration, tr.map(t => t.clone())); };
  const L = {}, U = {}; for (const n of NEED) { if (clips[n].tracks.length) { L[n] = part(clips[n], false, '_L'); U[n] = part(clips[n], true, '_U'); } }

  function actor(kind, team, scale, name) {
    if (team !== 0 || !VARIANTS[kind]) return null;
    const V = VARIANTS[kind], h = hash(name || kind + Math.random()), hairI = (h >> 3) % HAIRS.length;
    const style = V.look === 'helmet' ? '' : (h >> 5) & 1 ? 'Hair_SimpleParted' : 'Hair_Buzzed', beard = V.look === 'beard' || (V.look !== 'civ' && V.look !== 'helmet' && !((h >> 9) % 5));
    const capped = V.look === 'bare' && ((h >> 6) & 1), glasses = V.look === 'civ';
    const look = (capped ? 'cap' : V.look === 'helmet' ? 'helmet' : 'bare') + (glasses ? 'glasses' : ''), G = gearSet(kind, look);
    const rig = clone(tpl); rig.updateMatrixWorld(true);
    let bodyM; rig.traverse(o => { if (o.isSkinnedMesh) bodyM = o; }); const skel = bodyM.skeleton;
    const meshes = [], mk = (geo, mat, cast = false, lodMin = 0, lodMax = 2) => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(skel, bindMatrix); m.boundingSphere = keepSphere; m.castShadow = cast; m.receiveShadow = true; m.userData.lod = [lodMin, lodMax]; rig.add(m); meshes.push(m); return m; };
    bodyM.removeFromParent(); [bg, M.Body_LOD1.geometry, M.Body_LOD2.geometry].forEach((g, l) => mk(g, skinMats[h % SKINS.length], true, l, l));
    mk(M.Eyes.geometry, eyeMat, false, 0, 0); mk(M.Eyebrows.geometry, hairMats[hairI], false, 0, 0);
    if (style) mk(M[style].geometry, hairMats[hairI], false, 0, 1); if (beard) mk(M.Hair_Beard.geometry, hairMats[(hairI + 1) % HAIRS.length], false, 0, 1);
    [0, 1, 2].forEach(l => mk(G.cloth[l], clothMat, false, l, l)); if (G.kit) [0, 1, 2].forEach(l => G.kit[l] && mk(G.kit[l], kitMat, false, l, l));
    if (G.metal) mk(G.metal, metalMat, false, 0, 1);
    const flash = new THREE.Mesh(flashG, flashM); flash.layers.set(1); flash.visible = false;
    attach(skel.bones.find(b => b.name === 'hand_r'), flash, m4.makeRotationY(-Math.PI / 2).setPosition(HX - .26, HY + .022, HZ + .03).multiply(new THREE.Matrix4().makeScale(.5, .5, .5)));
    // bulk and height are seeded; head height stays 1.71 m x scale
    const group = new THREE.Group(), wrap = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group(), bulk = V.width * (.97 + ((h >> 11) % 7) * .01);
    rig.rotation.y = Math.PI; rig.scale.setScalar(scale); wrap.add(rig); wrap.scale.set(bulk, 1, bulk); upper.position.y = 1.1 * scale; head.position.y = 1.7 * scale; group.add(wrap, upper, head);

    // ---- mixer: always-playing looped actions whose weights are driven every frame
    const mixer = new THREE.AnimationMixer(rig), A = {}, off = (h % 1000) / 1000;
    const act = (key, clip, loop = true) => { const a = mixer.clipAction(clip); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.play(); a.setEffectiveWeight(0); if (loop) a.time = off * clip.duration; A[key] = a; return a; };
    const armed = V.armed, lowerSet = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop'];
    for (const n of lowerSet) act(n, armed ? L[n] || clips[n] : clips[n]);
    if (armed) for (const n of ['Pistol_Idle_Loop', 'Pistol_Aim_Neutral', 'Pistol_Aim_Up', 'Pistol_Aim_Down', 'Pistol_Shoot']) act(n, U[n]);
    for (const n of ['Hit_Chest', 'Hit_Head', 'Death01']) A[n] = mixer.clipAction(clips[n]).setLoop(THREE.LoopOnce, 1); A.Death01.clampWhenFinished = true; // started on demand
    const W = {}, setW = (n, w) => { const a = A[n]; if (a) { a.setEffectiveWeight(w); a.enabled = w > .002; } };
    let lod = -1, hitT = 0, hitW = 0, deadW = 0, wasDead = false, hitN = 0, mv = 0, fire = 0;
    const setLod = l => { lod = l; for (const m of meshes) m.visible = l >= m.userData.lod[0] && l <= m.userData.lod[1]; };
    setLod(0);
    const ease = (cur, tgt, dt, r) => cur + (tgt - cur) * Math.min(1, r * dt);
    return { group, upper, head, flash, update(dt, s) {
      if (s.cam) { const dx = group.position.x - s.cam.x, dz = group.position.z - s.cam.z, d2 = dx * dx + dz * dz, l = d2 > 1444 ? 2 : d2 > 196 ? 1 : 0; if (l !== lod) setLod(l); }
      const sp = s.speed, crouch = !!s.crouch;
      if (!s.alive) { if (!wasDead) { wasDead = true; A.Death01.reset().play().setEffectiveWeight(0); } deadW = ease(deadW, 1, dt, 14); }
      else {
        if (wasDead) { wasDead = false; deadW = 0; A.Death01.stop(); }
        if (s.flinch > .6 && hitT <= 0) { hitT = .36; hitN++; W.hit = A[hitN % 3 ? 'Hit_Chest' : 'Hit_Head']; W.hit.reset().play().setEffectiveWeight(0); }
        hitT -= dt; hitW = ease(hitW, hitT > 0 ? 1 : 0, dt, hitT > 0 ? 30 : 12);
        if (hitT <= -.1 && W.hit) { W.hit.stop(); W.hit = null; }
      }
      // ---- layer weights (each layer normalised to 1, then scaled by 1 - hit - death; hit/death clips cover every bone)
      const ov = Math.min(1, deadW), hw = Math.min(hitW, 1 - ov) * (W.hit ? 1 : 0), keep = 1 - ov - hw;
      const back = s.fwd < -.3 && sp > .4, run = sp > 5.6 ? 'Sprint_Loop' : sp > 2.7 ? 'Jog_Fwd_Loop' : sp > .4 ? 'Walk_Loop' : 'Idle_Loop';
      const loc = crouch ? (sp > .4 ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop') : run, rate = 8;
      for (const n of lowerSet) { const t = n === loc ? 1 : 0, a = A[n]; W[n] = ease(W[n] ?? t, t, dt, rate); }
      let lt = 0; for (const n of lowerSet) lt += W[n]; for (const n of lowerSet) { setW(n, W[n] / (lt || 1) * keep); }
      const dir = back ? -1 : 1; A.Walk_Loop.timeScale = dir * Math.max(.6, Math.min(1.7, sp / 1.45)); A.Jog_Fwd_Loop.timeScale = dir * Math.max(.7, Math.min(1.5, sp / 3.9)); A.Sprint_Loop.timeScale = dir * Math.max(.8, Math.min(1.4, sp / 6.2)); A.Crouch_Fwd_Loop.timeScale = dir * Math.max(.6, Math.min(1.6, sp / 1.4));
      if (armed) {
        fire = ease(fire, s.firing ? 1 : 0, dt, s.firing ? 30 : 6);
        const moving = sp > .4 ? 1 : 0, p = Math.max(-1, Math.min(1, s.pitch * 1.6)), aim = ease(W.aim ?? moving, 1, dt, 6); W.aim = aim; // aim pose any time we are alert; idle pose only when nothing is going on
        const up = Math.max(0, p), dn = Math.max(0, -p), tgt = { Pistol_Aim_Up: up, Pistol_Aim_Down: dn, Pistol_Aim_Neutral: (1 - up - dn) * (1 - fire), Pistol_Shoot: fire * (1 - up - dn), Pistol_Idle_Loop: 0 };
        let ut = 0; for (const n in tgt) { W['u' + n] = ease(W['u' + n] ?? tgt[n], tgt[n], dt, 12); ut += W['u' + n]; } for (const n in tgt) setW(n, W['u' + n] / (ut || 1) * keep);
        if (s.firing && A.Pistol_Shoot.getEffectiveWeight() > .3 && A.Pistol_Shoot.time > .5) A.Pistol_Shoot.time = 0;
      }
      if (W.hit) W.hit.setEffectiveWeight(hw); if (wasDead) A.Death01.setEffectiveWeight(ov);
      mixer.update(dt);
    } };
  }
  return { actor };
}
