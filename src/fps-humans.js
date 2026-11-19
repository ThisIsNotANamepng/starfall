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
  officer: { shirt: 0x15264a, pants: 0x101c34, vest: 0, boots: 0x0c0e12, glove: 0x2a2e36, look: 'bare', bars: 2, width: .94, armed: true, gun: 'pistol' },
  torv: { shirt: 0x1d3562, pants: 0x14264a, vest: 0x2b3038, boots: 0x14161a, glove: 0x2a2e36, look: 'beard', bars: 3, width: 1.0, armed: true, gun: 'rifle' },
  trooper: { shirt: 0x14233f, pants: 0x0f1a2e, vest: 0x1b2230, boots: 0x0c0e12, glove: 0x23272e, look: 'helmet', bars: 1, width: .97, armed: true, gun: 'rifle' },
  vip: { shirt: 0x30343d, pants: 0x23262d, vest: 0, boots: 0x2e2018, glove: 0, look: 'civ', bars: 0, width: .94, armed: false } };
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
function poreTexture() { // 256 px tiling skin micro-detail: rg = tangent-space slope of fine pores, a = roughness variation (seeded: deterministic)
  const N = 256, h = new Float32Array(N * N), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); let sd = 12345; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1400; i++) { const cx = rnd() * N, cy = rnd() * N, r = 1 + rnd() * 1.8, d = .5 + rnd() * .5; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const k = Math.exp(-(x * x + y * y) / (r * r)); h[(((cy | 0) + y + N) % N) * N + ((cx | 0) + x + N) % N] -= d * k; } }
  for (let i = 0; i < N * N; i++) h[i] += (rnd() - .5) * .35;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], o = (y * N + x) * 4;
    im.data[o] = Math.max(0, Math.min(255, 128 + dx * 60)); im.data[o + 1] = Math.max(0, Math.min(255, 128 + dy * 60)); im.data[o + 2] = 255; im.data[o + 3] = Math.max(0, Math.min(255, 150 + h[y * N + x] * 70)); }
  const t = new THREE.DataTexture(new Uint8Array(im.data.buffer), N, N); /* not a canvas: a 2D canvas premultiplies alpha and would quantise the slopes where pores are deepest */
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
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
  const pore = poreTexture(); // skin: pore micro-normal, roughness variation, darker lips and a lash line (masks in bind space, the face looks +Z)
  const skinShader = sh => { sh.uniforms.poreMap = { value: pore };
    sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    sh.fragmentShader = 'uniform sampler2D poreMap;\nvarying vec3 vBind;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 lp = (vBind.xy - vec2(0.0, 1.656)) / vec2(0.027, 0.0085); float lips = (1.0 - smoothstep(0.75, 1.1, length(lp))) * step(0.07, vBind.z) * step(abs(lp.y), 0.8 + 0.0 * lp.x);
        vec2 e1 = (vec2(abs(vBind.x), vBind.y) - vec2(0.032, 1.716)) / vec2(0.019, 0.0075); float lash = (1.0 - smoothstep(0.7, 1.15, length(e1))) * step(0.07, vBind.z);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.78, 0.5, 0.5), lips * 0.85) * (1.0 - 0.28 * lash); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * (0.8 + 0.4 * texture2D(poreMap, vRoughnessMapUv * 6.0).a), 0.3, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 pn = texture2D(poreMap, vNormalMapUv * 70.0).xy * 2.0 - 1.0; normal = normalize(normal + (tbn[0] * pn.x + tbn[1] * pn.y) * 0.35); }`); };
  skinMats.forEach(m => { m.onBeforeCompile = skinShader; m.sheen = .25; m.sheenRoughness = .7; });
  const hairMats = HAIRS.map(c => { const m = M.Hair_Buzzed.material.clone(); m.color.set(c).multiplyScalar(1.7); m.roughness = .7; m.side = THREE.DoubleSide; return m; });
  const browMats = hairMats.map(m => { const b = m.clone(); b.color.multiplyScalar(.55); return b; });
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: M.Eyes.material.map, color: M.Eyes.material.color, roughness: .25, metalness: 0, clearcoat: 1, clearcoatRoughness: .04 }); // wet cornea highlight
  const weave = weaveNormal();
  const clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, normalMap: weave, normalScale: new THREE.Vector2(.4, .4) });
  const kitMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .15 }), metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .85 });
  const flashM = new THREE.MeshBasicMaterial({ map: flashTexture(), color: new THREE.Color(.66, .93, 1).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flashG = mergeGeometries([new THREE.PlaneGeometry(.45, .45), new THREE.PlaneGeometry(.3, .8).rotateY(Math.PI / 2).translate(0, 0, .3), new THREE.PlaneGeometry(.3, .8).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0, .3)]);

  // ---- clothing shells from the body triangles (bind pose, metres)
  const P = bg.attributes.position, Nn = bg.attributes.normal, UV = bg.attributes.uv, SI = bg.attributes.skinIndex, SW = bg.attributes.skinWeight, NV = P.count;
  const dom = new Array(NV); for (let v = 0; v < NV; v++) { let bw = -1, bj = 0; for (let k = 0; k < 4; k++) if (SW.getComponent(v, k) > bw) { bw = SW.getComponent(v, k); bj = SI.getComponent(v, k); } dom[v] = bones[bj].name; }
  const cls = (v, vest) => { const n = dom[v], y = P.getY(v), ax = Math.abs(P.getX(v));
    if (/^(hand|index|middle|pinky|ring|thumb)/.test(n)) return 'glove';
    if (/^(foot|ball)/.test(n) || (/^calf/.test(n) && y < .235)) return 'boot';
    if (/^(pelvis|spine|thigh)/.test(n) && y > .95 && y < 1.03) return 'belt';
    if (vest && /^(spine|clavicle)/.test(n) && y > 1.03 && y < 1.5 && ax < .2) return 'vest';
    if (/^(pelvis|spine|clavicle|upperarm|lowerarm|thigh|calf)/.test(n)) return y < .95 ? 'pants' : 'shirt';
    return ''; };
  // welded vertex groups (UV seams duplicate vertices) and their edge neighbours, for smoothing and normals
  const grp = new Int32Array(NV), gRep = [], gKey = new Map();
  for (let v = 0; v < NV; v++) { const k = Math.round(P.getX(v) * 4e3) + ',' + Math.round(P.getY(v) * 4e3) + ',' + Math.round(P.getZ(v) * 4e3); let g = gKey.get(k); if (g === undefined) { g = gRep.length; gKey.set(k, g); gRep.push(v); } grp[v] = g; }
  const NG = gRep.length, adj = Array.from({ length: NG }, () => new Set()); { const ix = bg.index.array; for (let i = 0; i < ix.length; i += 3) for (let e = 0; e < 3; e++) { const a = grp[ix[i + e]], b = grp[ix[i + (e + 1) % 3]]; if (a !== b) { adj[a].add(b); adj[b].add(a); } } }
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // shell offset (m) by class and place: loose cut, bloused trouser hem, flared cuffs, then folds near the joints
  const OFF = { shirt: .04, pants: .04, belt: .04, boot: .014, glove: .004, vest: .058 };
  const offAt = (c, v, loose) => { const y = P.getY(v), ax = Math.abs(P.getX(v)), n = dom[v]; let o = OFF[c] * loose;
    if (c === 'pants') o += .018 * Math.sin(sstep(.235, .39, y) * Math.PI) - .008 * sstep(.8, .95, y) + (y > .6 && y < .95 ? .004 * sstep(.6, .8, y) : 0);
    if (c === 'shirt' && /^(upperarm|lowerarm)/.test(n)) o += ax > .56 ? -.014 * sstep(.56, .7, ax) : .004 * Math.sin(sstep(.2, .5, ax) * Math.PI);
    if (c === 'shirt' && /^spine/.test(n) && y < 1.2) o += .012 * sstep(1.2, 1.05, y);
    let f = 0; for (const [jx, jy, jz, w] of JOINTS) { const d2 = (P.getX(v) - jx) ** 2 + (P.getY(v) - jy) ** 2 + (P.getZ(v) - jz) ** 2; if (d2 < .0121) f += w * Math.exp(-d2 / .0025); }
    if (f && (c === 'shirt' || c === 'pants')) o += f * .008 * Math.sin(P.getX(v) * 70 + P.getY(v) * 95 + P.getZ(v) * 40);
    return o; };
  const TUBE = y => { const k = [[.93, .108], [.75, .1], [.55, .094], [.4, .09], [.3, .093], [.235, .086], [0, .08]]; for (let i = 1; i < k.length; i++) if (y >= k[i][0]) { const t = (y - k[i][0]) / (k[i - 1][0] - k[i][0]); return k[i][1] + (k[i - 1][1] - k[i][1]) * t; } return .08; };
  const JOINTS = [[.463, 1.455, -.073, 1], [-.463, 1.455, -.073, 1], [.114, .542, -.036, 1], [-.114, .542, -.036, 1], [.114, .95, -.03, .8], [-.114, .95, -.03, .8], [0, 1.0, .02, .5]];
  // displaced + smoothed positions and smooth normals for every vertex group of the classes in `cl`: offset along normal, Laplacian smoothing within the class, push back out so no body bulge shows through
  function shellField(vest, cl, loose = 1, iters = 6) {
    const C = new Array(NG), pos = new Float32Array(NG * 3), mino = new Float32Array(NG); let live = [];
    for (let g = 0; g < NG; g++) { const v = gRep[g], c = cls(v, vest); C[g] = c; if (!cl.has(c)) continue; live.push(g); const o = offAt(c, v, loose); mino[g] = Math.max(.006, OFF[c] * loose * (c === 'vest' ? .92 : .55));
      pos[g * 3] = P.getX(v) + Nn.getX(v) * o; pos[g * 3 + 1] = P.getY(v) + Nn.getY(v) * o; pos[g * 3 + 2] = P.getZ(v) + Nn.getZ(v) * o;
      if (c === 'pants' && /^(thigh|calf)/.test(dom[v]) && P.getY(v) < .93) { // straight trouser tube around the leg axis: ignores the muscle bumps, bloused above the boot
        const y = P.getY(v), ax = Math.sign(P.getX(v) || 1) * (.114 - .014 * sstep(.6, .1, y)), dx = P.getX(v) - ax, dz = P.getZ(v) + .035, rb = Math.hypot(dx, dz) || 1e-3, r = Math.max(rb + .018 * loose, TUBE(y) * loose);
        pos[g * 3] = ax + dx / rb * r; pos[g * 3 + 2] = -.035 + dz / rb * r; } }
    for (let it = 0; it < iters; it++) { const nx = pos.slice(); for (const g of live) { if (C[g] === 'glove') continue; let n = 0, sx = 0, sy = 0, sz = 0; for (const h of adj[g]) if (C[h] === C[g]) { n++; sx += pos[h * 3]; sy += pos[h * 3 + 1]; sz += pos[h * 3 + 2]; }
      if (n) { nx[g * 3] += (sx / n - pos[g * 3]) * .6; nx[g * 3 + 1] += (sy / n - pos[g * 3 + 1]) * .6; nx[g * 3 + 2] += (sz / n - pos[g * 3 + 2]) * .6; } } pos.set(nx); }
    for (const g of live) { const v = gRep[g], d = (pos[g * 3] - P.getX(v)) * Nn.getX(v) + (pos[g * 3 + 1] - P.getY(v)) * Nn.getY(v) + (pos[g * 3 + 2] - P.getZ(v)) * Nn.getZ(v);
      if (d < mino[g] && C[g] !== 'glove') { const k = mino[g] - d; pos[g * 3] += Nn.getX(v) * k; pos[g * 3 + 1] += Nn.getY(v) * k; pos[g * 3 + 2] += Nn.getZ(v) * k; } }
    const nor = new Float32Array(NG * 3), ix = bg.index.array, A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
    for (let i = 0; i < ix.length; i += 3) { const a = grp[ix[i]], b = grp[ix[i + 1]], c = grp[ix[i + 2]]; if (!cl.has(C[a]) || C[a] !== C[b] || C[a] !== C[c]) continue;
      A.fromArray(pos, b * 3).sub(D.fromArray(pos, a * 3)); B.fromArray(pos, c * 3).sub(D); A.cross(B); for (const g of [a, b, c]) { nor[g * 3] += A.x; nor[g * 3 + 1] += A.y; nor[g * 3 + 2] += A.z; } }
    for (let g = 0; g < NG; g++) { const l = Math.hypot(nor[g * 3], nor[g * 3 + 1], nor[g * 3 + 2]) || 1; nor[g * 3] /= l; nor[g * 3 + 1] /= l; nor[g * 3 + 2] /= l; }
    return { C, pos, nor };
  }
  // geometry of the triangles (from `index`) whose three vertices are in `want`, vertex-coloured by class
  function shell(index, F, want, colors) {
    const map = new Map(), pos = [], nor = [], uv = [], sI = [], sW = [], col = [], idx = [];
    const add = v => { let n = map.get(v); if (n !== undefined) return n; n = pos.length / 3; map.set(v, n); const g = grp[v], cc = colors[F.C[g]];
      pos.push(F.pos[g * 3], F.pos[g * 3 + 1], F.pos[g * 3 + 2]); nor.push(F.nor[g * 3], F.nor[g * 3 + 1], F.nor[g * 3 + 2]); uv.push(UV.getX(v), UV.getY(v));
      for (let k = 0; k < 4; k++) { sI.push(SI.getComponent(v, k)); sW.push(SW.getComponent(v, k)); } col.push(cc.r, cc.g, cc.b); return n; };
    for (let i = 0; i < index.length; i += 3) { const a = index[i], b = index[i + 1], c = index[i + 2]; if (want.has(F.C[grp[a]]) && want.has(F.C[grp[b]]) && want.has(F.C[grp[c]])) idx.push(add(a), add(b), add(c)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
  }
  const lodIdx = [bg.index.array, M.Body_LOD1.geometry.index.array, M.Body_LOD2.geometry.index.array];
  // rigid gear: geometry in bind space bound 100 % to one bone, vertex colour, same attribute set as the shells so they merge
  const gear = (g, bone, color) => { const n = g.attributes.position.count, c = new THREE.Color(color); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => i % 4 ? 0 : bi[bone]), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => i % 4 ? 0 : 1), 4));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); return g.index ? g : g.toNonIndexed(); };
  const paint = (g, color) => { const c = new THREE.Color(color), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); return g.deleteAttribute('uv'), g; };
  const bx = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
  const sph = (rx, ry, rz, x, y, z, ph = Math.PI) => new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, ph).scale(rx, ry, rz).translate(x, y, z);
  // sidearm (officers) in the right hand, defined in the T-pose: forearm axis = -X, the hand's thumb side = +Z (the aim pose rolls the thumb up), so barrel -X, sights +Z, grip -Z
  const HX = -.8, HY = 1.455, HZ = -.075;
  const gunG = () => [ // barrel/slide along -X, grip toward -Z under the palm
    gear(bx(.26, .034, .04, HX - .09, HY + .018, HZ + .02), 'hand_r', 0x3a404a), gear(bx(.04, .03, .1, HX + .005, HY, HZ - .035), 'hand_r', 0x22262c), gear(bx(.02, .016, .016, HX - .245, HY + .022, HZ + .03), 'hand_r', 0x15171a)];
  // carbine (troopers, torv): own frame, muzzle +Z, up +Y, origin = receiver centre; shared by every rifle carrier
  const RIFLE = (() => { const gm = 0x2e3239, gm2 = 0x3a3e46, ol = 0x34402e, blk = 0x121316, cyl = (r0, r1, len, z, y = 0, seg = 10, x = 0) => new THREE.CylinderGeometry(r0, r1, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
    const parts = [[bx(.04, .05, .27, 0, .004, .02), gm], [bx(.038, .04, .17, 0, -.036, .0), gm2], /* upper/lower receiver */
      [bx(.03, .008, .2, 0, .032, .06), gm2], [bx(.012, .02, .02, 0, .036, .31), blk], /* top rail, front sight post */
      [cyl(.0275, .0275, .24, .24, .0, 8), gm], [cyl(.021, .021, .06, .13, .0, 8), gm2], [bx(.012, .02, .18, .0, -.024, .25), gm2], /* handguard, ring, underside rail */
      [cyl(.0075, .0075, .12, .42, .0, 8), blk], [cyl(.0125, .011, .05, .495, .0, 8), blk], /* barrel, flash hider */
      [new THREE.BoxGeometry(.028, .115, .044).rotateX(.22).translate(0, -.1, .045), gm], [new THREE.BoxGeometry(.03, .02, .046).rotateX(.22).translate(0, -.16, .062), blk], /* magazine */
      [new THREE.BoxGeometry(.026, .09, .036).rotateX(-.35).translate(0, -.085, -.095), ol], /* pistol grip */
      [bx(.03, .05, .1, 0, -.004, -.18), gm], [cyl(.011, .011, .12, -.25, .008, 8), gm2], [new THREE.BoxGeometry(.04, .1, .035).rotateX(.1).translate(0, -.012, -.34), ol], /* stock: buffer tube, cheek, butt pad */
      [bx(.012, .03, .06, 0, .05, -.01), blk], [bx(.03, .018, .05, 0, .046, .1), gm2], [bx(.032, .034, .06, 0, .069, .1), blk], [bx(.026, .026, .004, 0, .07, .131), 0x3a1c1c], /* small red-dot optic */
      [bx(.01, .01, .03, .02, .004, .1), blk]]; /* charging handle */
    return mergeGeometries(parts.map(([g, c]) => paint(g.index ? g.toNonIndexed() : g, c))); })();
  const rifleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .6 });
  const FACTORY = {}; // kind|look key -> { cloth:{0,1,2}, kit:{0,1,2}, metal } merged geometries (shared by all actors of that look)
  function gearSet(kind, look) {
    const key = kind + '|' + look; if (FACTORY[key]) return FACTORY[key];
    const V = VARIANTS[kind], c = k => new THREE.Color(V[k] || 0x000000), cap = look.includes('cap'), gl = look.includes('glasses'), kit = [], metal = [];
    const colors = { shirt: c('shirt'), pants: c('pants'), belt: new THREE.Color(0x0e1014), boot: c('boots'), glove: c('glove'), vest: c('vest') }, civ = V.look === 'civ';
    const hasVest = !!V.vest, want = new Set(['shirt', 'pants', 'belt', 'boot', ...(V.glove ? ['glove'] : []), ...(hasVest ? ['vest'] : [])]);
    const F = shellField(hasVest, want, civ ? 1.15 : 1), set = { cloth: [], kit: [], metal: [] };
    for (let l = 0; l < 3; l++) { set.cloth[l] = shell(lodIdx[l], F, want, colors); }
    // measuring the finished shell: front-most z / side-most |x| / top y of a class near a spot
    const gpos = (g, i) => F.pos[g * 3 + i], front = (y, cl) => { let m = -9; for (let g = 0; g < NG; g++) if (cl.includes(F.C[g]) && Math.abs(gpos(g, 0)) < .035 && Math.abs(gpos(g, 1) - y) < .02) m = Math.max(m, gpos(g, 2)); return m; };
    const side = (y, s, cl, z0 = -.07, z1 = .04) => { let m = 0; for (let g = 0; g < NG; g++) if (cl === F.C[g] && gpos(g, 0) * s > 0 && Math.abs(gpos(g, 1) - y) < .02 && gpos(g, 2) > z0 && gpos(g, 2) < z1) m = Math.max(m, Math.abs(gpos(g, 0))); return m; };
    const topY = (x, z, cl) => { let m = -9; for (let g = 0; g < NG; g++) if (cl === F.C[g] && Math.abs(gpos(g, 0) - x) < .03 && Math.abs(gpos(g, 2) - z) < .02 && gpos(g, 1) < .2) m = Math.max(m, gpos(g, 1)); return m; };
    const chestC = hasVest ? ['vest'] : ['shirt'], fz = y => front(y, chestC), kitG = [], seam = hasVest ? 0x151a26 : new THREE.Color(V.shirt).multiplyScalar(.7).getHex();
    // ---- uniform tailoring (all dark cloth in the `kit` material): collar, placket, cuffs, pocket flaps, belt, seams
    const shirtC = new THREE.Color(V.shirt), dark = shirtC.clone().multiplyScalar(.62).getHex(), lite = shirtC.clone().multiplyScalar(1.25).getHex();
    const zf = fz(1.4) , zc = front(1.46, ['shirt', 'vest']);
    kitG.push(gear(new THREE.CylinderGeometry(.071, .082, .034, 22, 1, true, Math.PI * .11, Math.PI * 1.78).translate(0, 1.532, -.03), 'neck_01', civ ? 0xe4e1d8 : lite)); // collar, open at the front
    if (!hasVest || civ) kitG.push(gear(bx(.008, .26, .004, 0, 1.31, front(1.31, ['shirt']) + .002), 'spine_03', seam)); // placket seam
    for (const s of [1, -1]) { const b = s > 0 ? 'lowerarm_l' : 'lowerarm_r'; kitG.push(gear(new THREE.CylinderGeometry(.064, .06, .045, 18, 1, true).rotateZ(Math.PI / 2).translate(s * .665, 1.455, -.07), b, dark)); } // sleeve cuffs
    if (civ) { kitG.push(gear(bx(.036, .2, .008, 0, 1.38, fz(1.38) + .002), 'spine_03', 0x7a2430), gear(bx(.04, .05, .008, 0, 1.49, fz(1.49) + .002), 'spine_03', 0x7a2430));
      for (const s of [1, -1]) kitG.push(gear(new THREE.BoxGeometry(.05, .24, .008).rotateZ(-s * .1).translate(s * .075, 1.34, fz(1.34)), 'spine_03', 0x2a2d35)); } // tie, jacket lapels
    if (!civ) for (const s of [1, -1]) { const sx = side(.7, s, 'pants'), tz = -.0; // cargo pockets on the thighs
      kitG.push(gear(bx(.036, .15, .115, s * (sx + .012), .7, tz), s > 0 ? 'thigh_l' : 'thigh_r', dark), gear(bx(.04, .03, .12, s * (sx + .014), .775, tz), s > 0 ? 'thigh_l' : 'thigh_r', seam));
      kitG.push(gear(bx(.02, .13, .016, s * (sx + .03), .7, tz + .045), s > 0 ? 'thigh_l' : 'thigh_r', dark)); }
    // boots: sole, heel, toe cap, laces, shaft strap (sized from the finished boot shell)
    const fe = { z0: 9, z1: -9, x0: 9, x1: 0, y0: 9 }; for (let g = 0; g < NG; g++) if (F.C[g] === 'boot' && gpos(g, 0) > 0 && gpos(g, 1) < .12) { fe.z0 = Math.min(fe.z0, gpos(g, 2)); fe.z1 = Math.max(fe.z1, gpos(g, 2)); fe.x0 = Math.min(fe.x0, gpos(g, 0)); fe.x1 = Math.max(fe.x1, gpos(g, 0)); fe.y0 = Math.min(fe.y0, gpos(g, 1)); }
    const fw = fe.x1 - fe.x0 + .01, fx = (fe.x0 + fe.x1) / 2, fl = fe.z1 - fe.z0, fcz = (fe.z0 + fe.z1) / 2, zhalf = fe.z0 + fl * .55;
    for (const s of [1, -1]) { const fb = s > 0 ? 'foot_l' : 'foot_r', bb = s > 0 ? 'ball_l' : 'ball_r', cb = s > 0 ? 'calf_l' : 'calf_r', x = s * .114, rub = 0x0a0b0d;
      kitG.push(gear(bx(fw + .002, .024, zhalf - fe.z0 + .004, s * fx, fe.y0 + .006, (fe.z0 + zhalf) / 2), fb, rub), gear(bx(fw, .034, .07, s * fx, fe.y0 + .032, fe.z0 + .03), fb, 0x15161a), gear(bx(fw + .002, .024, fe.z1 - zhalf + .004, s * fx, fe.y0 + .006, (zhalf + fe.z1) / 2), bb, rub), gear(sph(fw * .5, .03, (fe.z1 - zhalf) * .8, s * fx, fe.y0 + .03, fe.z1 - (fe.z1 - zhalf) * .55, Math.PI * .5), bb, new THREE.Color(V.boots).multiplyScalar(1.5).getHex()));
      for (let i = 0; i < 5; i++) { const z = fe.z0 + fl * (.3 + i * .12), ty = topY(x, z, 'boot'); if (ty > 0) kitG.push(gear(bx(.07, .005, .009, x, ty + .001, z), z > .055 ? bb : fb, 0x6a6a64)); }
    }
    // chest rig and belt kit
    if (hasVest) { const z = fz(1.3), zb = front(1.3, ['vest']);
      kitG.push(gear(bx(.2, .22, .018, 0, 1.28, zb + .008), 'spine_03', 0x2b3340), gear(bx(.2, .2, .016, 0, 1.28, -(.0) - .0 + (-.03) - .06 + .0), 'spine_03', 0x2b3340)); // front and back plates
      for (const x of [-.065, 0, .065]) kitG.push(gear(bx(.055, .085, .04, x, 1.185, zb + .012), 'spine_02', 0x222831), gear(bx(.05, .012, .042, x, 1.23, zb + .012), 'spine_02', 0x30384a));
      for (const s of [1, -1]) kitG.push(gear(bx(.08, .1, .07, s * .17, .985, .02), 'pelvis', 0x222831), gear(bx(.035, .014, .22, s * .14, 1.5, -.02), s > 0 ? 'clavicle_l' : 'clavicle_r', 0x2b3340)); }
    else for (const s of [1, -1]) kitG.push(gear(bx(.06, .075, .04, s * .17, .99, .03), 'pelvis', 0x1a1d24)); // belt pouches
    kitG.push(gear(bx(.03, .026, .014, 0, .99, front(.99, ['belt']) + .002), 'pelvis', 0x15161a));
    kitG.push(gear(new THREE.TorusGeometry(.2, .005, 4, 22).rotateX(Math.PI / 2).scale(1, 1, .72).translate(0, .99, -.03), 'pelvis', 0x15161a));
    if (cap) { kitG.push(gear(sph(.098, .06, .108, 0, 1.775, -.02, Math.PI * .5), 'Head', 0x14233f), gear(new THREE.CylinderGeometry(.099, .101, .045, 18).translate(0, 1.768, -.02), 'Head', 0x14233f), gear(bx(.14, .008, .07, 0, 1.762, .085), 'Head', 0x0e1830)); metal.push(gear(new THREE.CylinderGeometry(.1, .1, .014, 18).translate(0, 1.762, -.02), 'Head', GOLD), gear(bx(.03, .03, .006, 0, 1.79, .09), 'Head', GOLD)); }
    if (look.includes('helmet')) { kitG.push(gear(sph(.108, .1, .122, 0, 1.745, -.02, Math.PI * .58), 'Head', 0x1a2130), gear(bx(.16, .012, .06, 0, 1.795, .095), 'Head', 0x1a2130)); metal.push(gear(bx(.026, .008, .2, 0, 1.838, -.02), 'Head', GOLD)); }
    if (gl) { // thin wire frames: rounded-rect rims, bridge, temples to the ears
      const rim = s => { const pts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), k = .35; pts.push(new THREE.Vector3(s * .031 + Math.sign(c) * Math.pow(Math.abs(c), k) * .021, 1.698 + Math.sign(sn) * Math.pow(Math.abs(sn), k) * .0135, .097)); } return gear(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, .0011, 4, true), 'Head', 0x2a2c30); };
      const temple = s => gear(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * .0545, 1.707, .097), new THREE.Vector3(s * .072, 1.707, .06), new THREE.Vector3(s * .078, 1.705, -.01), new THREE.Vector3(s * .077, 1.69, -.035)]), 12, .0011, 4), 'Head', 0x2a2c30);
      metal.push(rim(1), rim(-1), temple(1), temple(-1), gear(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.008, 1.706, .099), new THREE.Vector3(0, 1.711, .101), new THREE.Vector3(.008, 1.706, .099)]), 6, .0011, 4), 'Head', 0x2a2c30)); }
    // trim: epaulets, sleeve bars, buckle, chest bars
    if (V.bars) { for (const s of [1, -1]) { const b = s > 0 ? 'upperarm_l' : 'upperarm_r'; metal.push(gear(new THREE.BoxGeometry(.085, .01, .07).rotateZ(-s * .3).translate(s * .165, shY(s) + .004, -.02), s > 0 ? 'clavicle_l' : 'clavicle_r', GOLD));
      for (let i = 0; i < V.bars; i++) metal.push(gear(new THREE.TorusGeometry(.082, .005, 5, 14).rotateY(Math.PI / 2).translate(s * (.29 + i * .03), 1.455, -.07), b, GOLD)); }
      metal.push(gear(bx(.05, .035, .012, 0, .99, front(.99, ['belt']) + .008), 'pelvis', GOLD), gear(bx(.06, .006, .004, .09, 1.37, zb(1.37) + .004), 'spine_03', GOLD), gear(bx(.06, .006, .004, .09, 1.355, zb(1.355) + .004), 'spine_03', GOLD)); }
    function zb(y) { return fz(y); }
    function shY(s) { let m = 0; for (let g = 0; g < NG; g++) if ((F.C[g] === 'shirt' || F.C[g] === 'vest') && s * gpos(g, 0) > .12 && s * gpos(g, 0) < .2 && Math.abs(gpos(g, 2) + .02) < .05) m = Math.max(m, gpos(g, 1)); return m; }
    if (V.gun === 'pistol') metal.push(...gunG());
    set.kit = [0, 1, 2].map(l => l < 2 ? mergeGeometries(kitG) : null);
    set.metal = metal.length ? mergeGeometries(metal) : null; return (FACTORY[key] = set);
  }
  // attach a plain mesh under a bone at a bind-space matrix (used for the muzzle flash)
  const m4 = new THREE.Matrix4();
  const attach = (bone, mesh, mat) => { mesh.matrixAutoUpdate = false; mesh.matrix.multiplyMatrices(boneInv[bones.findIndex(b => b.name === bone.name)], mat); bone.add(mesh); return mesh; };

  // ---- animation clips split into layers (lower = everything else, upper = spine/neck/arms)
  const part = (clip, upper, tag) => { const tr = clip.tracks.filter(t => UPPER.test(t.name.split('.')[0]) === upper); return new THREE.AnimationClip(clip.name + tag, clip.duration, tr.map(t => t.clone())); };
  const L = {}, U = {}; for (const n of NEED) { if (clips[n].tracks.length) { L[n] = part(clips[n], false, '_L'); U[n] = part(clips[n], true, '_U'); } }

  // ---- rifle hold: the gun sits on the chest bone (shoulder pivot, pitched with the aim), both arms are solved onto it after the mixer (two-bone IK in rig space)
  const bq = n => new THREE.Quaternion().setFromRotationMatrix(bones[bi[n]].matrixWorld), BQ = { hand_r: bq('hand_r'), hand_l: bq('hand_l') };
  const PIVOT = new THREE.Vector3(-.16, 1.43, .02), GUN0 = new THREE.Vector3(-.075, 1.485, .27), qd = (c1, c2, c3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...c1), new THREE.Vector3(...c2), new THREE.Vector3(...c3)));
  const DELTA = { r: qd([0, 0, -1], [-1, 0, 0], [0, 1, 0]), l: qd([0, 0, 1], [1, 0, 0], [0, 1, 0]) }; // T-pose hand -> hand on the gun (fingers forward, thumb up; left palm toward the gun)
  const GRIP = { r: new THREE.Vector3(0, -.075, -.075), l: new THREE.Vector3(0, -.03, .235) }, PALM = { r: new THREE.Vector3(-.06, 0, .02), l: new THREE.Vector3(.06, 0, .02) }, POLE = { r: new THREE.Vector3(-.35, -.55, -.4), l: new THREE.Vector3(.4, -.55, -.2) };
  const t1 = new THREE.Matrix4(), t2 = new THREE.Matrix4(), t3 = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), inv = new THREE.Matrix4(), gunM = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  const rigM = (b, out) => out.multiplyMatrices(inv, b.matrixWorld); // bone matrix in rig space
  function setRigQ(b, q) { rigM(b.parent, t3).decompose(v4, q3, v2); b.quaternion.copy(q3.invert().multiply(q)); b.updateMatrixWorld(true); }
  function twoBone(ub, lb, hb, T, pole) {
    rigM(ub, t1); const A = v1.setFromMatrixPosition(t1).clone(); rigM(lb, t1); const B = v2.setFromMatrixPosition(t1).clone(); rigM(hb, t1); const C = v3.setFromMatrixPosition(t1).clone();
    const l1 = A.distanceTo(B), l2 = B.distanceTo(C), d = Math.min(Math.max(A.distanceTo(T), Math.abs(l1 - l2) + .01), l1 + l2 - .002), dir = T.clone().sub(A).normalize(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const pv = pole.clone().sub(A); pv.addScaledVector(dir, -pv.dot(dir)).normalize(); const B2 = A.clone().addScaledVector(dir, a).addScaledVector(pv, h);
    rigM(ub, t1).decompose(v4, q1, v1); q2.setFromUnitVectors(B.clone().sub(A).normalize(), B2.clone().sub(A).normalize()); setRigQ(ub, q2.multiply(q1));
    rigM(lb, t1); const B3 = v1.setFromMatrixPosition(t1).clone(); rigM(hb, t1); const C2 = v2.setFromMatrixPosition(t1).clone(); rigM(lb, t1).decompose(v4, q1, v1);
    q2.setFromUnitVectors(C2.sub(B3).normalize(), T.clone().sub(B3).normalize()); setRigQ(lb, q2.multiply(q1));
  }
  // finger curl (rad per joint, bone-local axis) while holding the rifle: right hand = pistol grip with the trigger finger along the guard; left = wrapped under the handguard
  const CAXIS = { index: new THREE.Vector3(0, 0, 1), middle: new THREE.Vector3(0, 0, 1), ring: new THREE.Vector3(0, 0, 1), pinky: new THREE.Vector3(0, 0, 1), thumb: new THREE.Vector3(0, 0, 1) };
  const CURL = { r: [['index', [.35, .15, .1]], ['middle', [1.0, 1.2, .8]], ['ring', [1.1, 1.3, .9]], ['pinky', [1.2, 1.3, .9]], ['thumb', [.2, .35, .3]]], l: [['index', [.9, 1.1, .7]], ['middle', [1.0, 1.2, .8]], ['ring', [1.1, 1.3, .9]], ['pinky', [1.2, 1.3, .9]], ['thumb', [.15, .2, .2]]] };
  function holdRifle(rig, skel, gunRoot, pitch, sp, firing, fire, keep) {
    const sh = skel.bones, sp3 = sh[bi.spine_03];
    const lowr = !firing && sp > 4.2 ? .38 : 0, th = -Math.max(-1.1, Math.min(1.1, pitch)) * .85 + lowr - fire * .035; // radians about the shoulder pivot: positive lowers the muzzle in rig space
    q1.setFromAxisAngle(v1.set(1, 0, 0), th); t1.makeTranslation(PIVOT.x, PIVOT.y, PIVOT.z).multiply(t2.makeRotationFromQuaternion(q1)).multiply(t2.makeTranslation(-PIVOT.x, -PIVOT.y, -PIVOT.z)).multiply(t2.makeTranslation(GUN0.x, GUN0.y, GUN0.z - fire * .02));
    gunRoot.matrix.multiplyMatrices(boneInv[bi.spine_03], t1); rig.updateWorldMatrix(true, true); inv.copy(rig.matrixWorld).invert();
    gunM.multiplyMatrices(rigM(sp3, t3), gunRoot.matrix); const gq = new THREE.Quaternion().setFromRotationMatrix(gunM);
    const orig = []; for (const s of ['r', 'l']) for (const n of ['upperarm_', 'lowerarm_', 'hand_']) orig.push(sh[bi[n + s]].quaternion.clone());
    let i = 0;
    for (const s of ['r', 'l']) {
      const qt = gq.clone().multiply(DELTA[s]); const wr = GRIP[s].clone().applyMatrix4(gunM).sub(PALM[s].clone().applyQuaternion(qt));
      const pole = new THREE.Vector3().setFromMatrixPosition(rigM(sh[bi['upperarm_' + s]], t1)).add(POLE[s]);
      twoBone(sh[bi['upperarm_' + s]], sh[bi['lowerarm_' + s]], sh[bi['hand_' + s]], wr, pole);
      setRigQ(sh[bi['hand_' + s]], qt.clone().multiply(BQ['hand_' + s]));
    }
    for (const s of ['r', 'l']) for (const [f, a] of CURL[s]) for (let k = 0; k < a.length; k++) { const b = sh[bi[f + '_0' + (k + 1) + '_' + s]]; if (b) b.quaternion.multiply(q1.setFromAxisAngle(CAXIS[f], a[k] * Math.max(0, keep))); }
    if (keep < .999) { i = 0; for (const s of ['r', 'l']) for (const n of ['upperarm_', 'lowerarm_', 'hand_']) { const b = sh[bi[n + s]]; b.quaternion.slerp(orig[i++], 1 - Math.max(0, keep)); } sh[bi.upperarm_r].updateMatrixWorld(true); sh[bi.upperarm_l].updateMatrixWorld(true); }
  }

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
    mk(M.Eyes.geometry, eyeMat, false, 0, 0); mk(M.Eyebrows.geometry, browMats[hairI], false, 0, 0);
    if (style) mk(M[style].geometry, hairMats[hairI], false, 0, 1); if (beard) mk(M.Hair_Beard.geometry, hairMats[(hairI + 1) % HAIRS.length], false, 0, 1);
    [0, 1, 2].forEach(l => mk(G.cloth[l], clothMat, false, l, l)); if (G.kit) [0, 1, 2].forEach(l => G.kit[l] && mk(G.kit[l], kitMat, false, l, l));
    if (G.metal) mk(G.metal, metalMat, false, 0, 1);
    const flash = new THREE.Mesh(flashG, flashM); flash.layers.set(1); flash.visible = false;
    const rifle = V.gun === 'rifle'; let gunRoot = null;
    if (rifle) { gunRoot = new THREE.Object3D(); gunRoot.matrixAutoUpdate = false; const gm = new THREE.Mesh(RIFLE, rifleMat); gm.castShadow = false; gunRoot.add(gm); flash.position.set(0, .004, .52); flash.scale.setScalar(.5); gunRoot.add(flash); skel.bones[bi.spine_03].add(gunRoot); }
    else attach(skel.bones.find(b => b.name === 'hand_r'), flash, m4.makeRotationY(-Math.PI / 2).setPosition(HX - .26, HY + .022, HZ + .03).multiply(new THREE.Matrix4().makeScale(.5, .5, .5)));
    // bulk and height are seeded; head height stays 1.71 m x scale
    const group = new THREE.Group(), wrap = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group(), bulk = V.width * (.97 + ((h >> 11) % 7) * .01);
    rig.rotation.y = Math.PI; rig.scale.setScalar(scale); wrap.add(rig); wrap.scale.set(bulk, 1, bulk); upper.position.y = 1.1 * scale; head.position.y = 1.7 * scale; group.add(wrap, upper, head);

    // ---- mixer: always-playing looped actions whose weights are driven every frame
    const mixer = new THREE.AnimationMixer(rig), A = {}, off = (h % 1000) / 1000;
    const act = (key, clip, loop = true) => { const a = mixer.clipAction(clip); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.play(); a.setEffectiveWeight(0); if (loop) a.time = off * clip.duration; A[key] = a; return a; };
    const armed = V.gun === 'pistol', lowerSet = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop'];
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
      if (rifle) { fire = ease(fire, s.firing ? 1 : 0, dt, s.firing ? 30 : 6); gunRoot.visible = deadW < .5; if (gunRoot.visible && lod < 2) holdRifle(rig, skel, gunRoot, s.pitch, sp, s.firing, fire, keep); } /* no arm IK beyond ~38 m: the clip pose reads the same there */
    } };
  }
  return { actor };
}
