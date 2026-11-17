// Fleet-mode rendering: backdrop (baked sky, stars, textured planet, PBR asteroids, sun + shadows + env map),
// pooled FX (textured particles, beams, explosions, turrets), post-processing chain, synth SFX.
import * as THREE from 'three';
import { disposeTrees } from './dispose.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mkNoise, normalFromHeight, makeShipMats, buildShip as buildShipModel, buildArcs, turretGeometry, disposeShips } from './fleet-ships.js';

export { buildArcs };
export const FACTION = [
  { name: 'United Earth Navy', beam: [1.0, 0.82, 0.3], pulse: [1.0, 0.78, 0.32], torp: [1.0, 0.9, 0.55] },
  { name: 'Vharek Dominion', beam: [1.0, 0.3, 0.12], pulse: [1.0, 0.55, 0.15], torp: [1.0, 0.2, 0.45] },
];
const SUN = new THREE.Vector3(-0.62, 0.5, 0.36).normalize();
const PLANET_POS = new THREE.Vector3(2300, -3400, -2600), PLANET_R = 1900;

// ---------- small canvas textures ----------
function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = () => canvasTex(128, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,.7)'); gr.addColorStop(0.4, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
/** Billowy puff used for fire, smoke and nebula sprites: many soft blobs inside a disc. */
const puffTex = (n, alpha) => canvasTex(128, (g, s) => {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, d = Math.pow(Math.random(), 0.7) * s * 0.27, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d, r = s * (0.08 + Math.random() * 0.14);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${alpha})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }
});

export function makeMats(hi, aniso) {
  const m = makeShipMats(hi, aniso), gt = glowTex();
  const spr = c => new THREE.SpriteMaterial({ map: gt, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  m.gt = gt; m.puff = puffTex(46, 0.16);
  m.sprites = { engine: [spr(new THREE.Color(1.6, 1.25, 0.6)), spr(new THREE.Color(1.8, 0.5, 0.15))], blink: spr(new THREE.Color(2, 2, 2)) };
  return m;
}

const NV_VERT = `varying vec3 vP, vN, vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const SHIELD_FRAG = `uniform vec3 uHit, uCol; uniform float uT, uA; varying vec3 vP, vN, vV;
float hexEdge(vec2 p){ vec2 r = vec2(1., 1.7320508), h = r * .5; vec2 a = mod(p, r) - h, b = mod(p - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; g = abs(g);
  return smoothstep(.40, .5, max(dot(g, normalize(r)), g.x)); }
void main(){ vec3 p = normalize(vP);
  float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.5);
  float d = acos(clamp(dot(p, uHit), -1., 1.));
  float ring = exp(-pow((d - uT * 2.6) * 4.5, 2.));
  float core = exp(-d * 3.) * exp(-uT * 4.);
  float hex = hexEdge(vec2(atan(p.z, p.x) * 5.5, p.y * 9.));
  float a = uA * (fr * .22 + (ring * .9 + core * 1.2) * (.3 + .7 * hex) + hex * fr * .22 + core * .5);
  gl_FragColor = vec4(uCol * 1.7, a * .6); }`;
const shieldMat = team => new THREE.ShaderMaterial({
  uniforms: { uHit: { value: new THREE.Vector3(1, 0, 0) }, uT: { value: 9 }, uA: { value: 0 }, uCol: { value: team ? new THREE.Color(1, 0.35, 0.15) : new THREE.Color(1, 0.78, 0.3) } },
  vertexShader: NV_VERT, fragmentShader: SHIELD_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});
/** Jammer bubble edge: a faint crawling interference band on the battle plane. */
const jamMat = team => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uCol: { value: team ? new THREE.Color(1.3, 0.5, 0.15) : new THREE.Color(1.2, 0.95, 0.35) } },
  vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform float uT; uniform vec3 uCol; varying vec3 vP;
    void main(){ float r = length(vP.xz), a = atan(vP.z, vP.x);
      float band = smoothstep(.93, .985, r) * smoothstep(1., .99, r);
      float n = .5 + .5 * sin(a * 90. + uT * 3.) * sin(a * 23. - uT * 1.7 + r * 60.);
      float inner = smoothstep(.80, .93, r) * (1. - smoothstep(.93, .95, r)) * (.5 + .5 * sin(r * 260. - uT * 6.)) * .25;
      gl_FragColor = vec4(uCol, (band * (.2 + .6 * n) + inner * n * .5) * .22); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
export function buildShip(id, team, c, mats) {
  const g = buildShipModel(id, team, c, mats, shieldMat, mats.sprites);
  if (c.ew) {
    if (!mats.jam) { mats.jam = [jamMat(0), jamMat(1)]; mats.jamGeo = new THREE.RingGeometry(0.78, 1, 128, 4).rotateX(-Math.PI / 2); }
    g.jam = new THREE.Mesh(mats.jamGeo, mats.jam[team]); g.jam.scale.setScalar(c.ew); g.jam.position.y = -0.4; g.group.add(g.jam);
  }
  return g;
}

// ---------- backdrop ----------
const NOISE = `float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++){ s += a * noise(p); p = p * 2.03 + 11.3; a *= .5; } return s; }`;
const BAKE_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const BAKE_DIR = `vec3 dirOf(vec2 uv){ float lon = uv.x * 6.2831853, lat = (uv.y - .5) * 3.14159265; return vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)); }`;

function rockGeometry(detail, seed) {
  const N = mkNoise(seed), g = mergeVertices(new THREE.IcosahedronGeometry(1, detail)), p = g.attributes.position, v = new THREE.Vector3();
  const craters = Array.from({ length: 12 }, () => ({ c: new THREE.Vector3().randomDirection(), r: 0.18 + N.r() * 0.4, d: 0.05 + N.r() * 0.09 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let h = 1 + (N.fbm(v.x * 1.3 + 5, v.y * 1.3 + 5, v.z * 1.3 + 5, 3) - 0.5) * 0.9 + (N.fbm(v.x * 5 + 9, v.y * 5 + 9, v.z * 5 + 9, 3) - 0.5) * 0.16;
    for (const c of craters) { const d = v.angleTo(c.c) / c.r; if (d < 1.25) h += d < 1 ? -c.d * (1 - d * d) : c.d * 0.35 * (1 - (d - 1) / 0.25); }
    p.setXYZ(i, v.x * h, v.y * h * 0.82, v.z * h);
  }
  g.computeVertexNormals(); return g;
}
function rockMaterial(aniso) {
  const S = 512, N = mkNoise(91), mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const ca = mk(), ch = mk(), ga = ca.getContext('2d'), gh = ch.getContext('2d'), ia = ga.createImageData(S, S), ih = gh.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * 8, v = y / S * 8, n = N.fbm(u, v, 1.5, 5, 8), m = N.fbm(u * 0.5, v * 0.5, 9.1, 3, 4), sp = N.n3(u * 16, v * 16, 3.3, 128), i = (y * S + x) * 4;
    const b = 0.3 + n * 0.75 + (sp > 0.82 ? 0.25 : 0), hgt = Math.abs(n - 0.5) * 2;
    ia.data[i] = 150 * b * (0.9 + m * 0.3); ia.data[i + 1] = 138 * b; ia.data[i + 2] = 124 * b * (1.05 - m * 0.2); ia.data[i + 3] = 255;
    ih.data[i] = ih.data[i + 1] = ih.data[i + 2] = (1 - hgt) * 200 + sp * 55; ih.data[i + 3] = 255;
  }
  ga.putImageData(ia, 0, 0); gh.putImageData(ih, 0, 0);
  const map = new THREE.CanvasTexture(ca); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = aniso; map.repeat.set(3, 2);
  const nm = normalFromHeight(ch, 5, aniso); nm.repeat.set(3, 2);
  return new THREE.MeshStandardMaterial({ map, normalMap: nm, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.94, metalness: 0.04, envMapIntensity: 0.5 });
}

/** Builds everything that is not a ship. `hi` picks texture resolutions. Returns handles + update/dispose. */
export function buildWorld(renderer, scene, mats, asteroids, nebulae, hi, kind = 0) { // kind: 0 Earth-like ocean world, 1 red desert colony, 2 ice moon
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy()), disposables = [];
  // --- sky: restrained nebula + galactic band + sun, baked once to an HDR cube ---
  const rt = new THREE.WebGLCubeRenderTarget(hi ? 1024 : 512, { type: THREE.HalfFloatType });
  const envScene = new THREE.Scene(), bandN = new THREE.Vector3(0.35, 0.85, -0.4).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uSun: { value: SUN }, uBand: { value: bandN } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uSun, uBand; ${NOISE}
      void main(){ vec3 d = normalize(vD);
        float band = exp(-pow(dot(d, uBand) * 3.4, 2.));
        vec3 col = vec3(.0012, .0016, .003);
        col += vec3(.034, .030, .027) * band * (.25 + 2.6 * fbm(d * 5. + 2.) * fbm(d * 13.));
        col *= 1. - band * smoothstep(.46, .66, fbm(d * 8. + 7.)) * .75;
        col += vec3(.030, .008, .045) * pow(fbm(d * 2.2 + 3.1), 4.) * 6.;
        col += vec3(.004, .022, .030) * pow(fbm(d * 3.1 - 7.4), 4.) * 6.;
        float sd = max(dot(d, uSun), 0.);
        col += vec3(1., .95, .86) * (smoothstep(.99985, .99995, sd) * 40. + pow(sd, 3000.) * 6. + pow(sd, 200.) * .5 + pow(sd, 24.) * .05);
        gl_FragColor = vec4(col, 1.); }`,
  });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), skyMat);
  envScene.add(skyMesh);
  new THREE.CubeCamera(1, 100, rt).update(renderer, envScene);
  scene.background = rt.texture;
  // env map for reflections: sky + a broad blue "planet shine" from below
  const shine = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.17, 0.3) }));
  shine.position.copy(PLANET_POS).normalize().multiplyScalar(40); envScene.add(shine);
  const pm = new THREE.PMREMGenerator(renderer), envRT = pm.fromScene(envScene, 0, 1, 100);
  scene.environment = envRT.texture; scene.environmentIntensity = 1.0; pm.dispose();
  skyMesh.geometry.dispose(); skyMat.dispose(); shine.geometry.dispose(); shine.material.dispose();

  // --- stars: point sprites, steep magnitude distribution, temperature tint, denser along the band ---
  const N = hi ? 11000 : 5000, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3), ss = new Float32Array(N), v = new THREE.Vector3();
  const tints = [[0.62, 0.74, 1], [0.85, 0.9, 1], [1, 1, 1], [1, 0.95, 0.82], [1, 0.82, 0.6], [1, 0.66, 0.45]];
  for (let i = 0; i < N; i++) {
    v.randomDirection();
    if (i % 5 < 2) v.addScaledVector(bandN, -v.dot(bandN) * (0.7 + Math.random() * 0.3)).normalize();
    sp.set([v.x * 9000, v.y * 9000, v.z * 9000], i * 3);
    const m = Math.pow(Math.random(), 7), b = 0.1 + m * 2.4 + Math.random() * 0.12, t = tints[(Math.pow(Math.random(), 1.4) * 6) | 0];
    sc.set([t[0] * b, t[1] * b, t[2] * b], i * 3); ss[i] = 1.1 + m * 2.6;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aCol', new THREE.BufferAttribute(sc, 3)); sg.setAttribute('aSize', new THREE.BufferAttribute(ss, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aSize; uniform float uPx; varying vec3 vC; void main(){ vC = aCol; gl_PointSize = aSize * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC, smoothstep(.5, .1, d)); }`,
  });
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; scene.add(stars);
  // sun glare (only in frame when the camera is orbited low enough to see it)
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.gt, color: new THREE.Color(5, 4.6, 3.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  glare.position.copy(SUN).multiplyScalar(9000); glare.scale.setScalar(2600); scene.add(glare);

  // --- planet: surface + cloud/city maps baked once, cheap textured shader at runtime ---
  const pw = hi ? 2048 : 1024, rtOpt = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false };
  const tA = new THREE.WebGLRenderTarget(pw, pw / 2, rtOpt), tB = new THREE.WebGLRenderTarget(pw, pw / 2, rtOpt);
  tA.texture.anisotropy = tB.texture.anisotropy = aniso;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), bakeCam = new THREE.Camera();
  const bake = (target, body) => {
    quad.material = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: `varying vec2 vUv; ${NOISE} ${BAKE_DIR} void main(){ vec3 p = dirOf(vUv); ${body} }`, depthTest: false });
    renderer.setRenderTarget(target); renderer.render(quad, bakeCam); renderer.setRenderTarget(null); quad.material.dispose();
  };
  const HEIGHT = `float h = fbm(p * 1.9 + fbm(p * 3.7) * .7); float ice = smoothstep(.80, .9, abs(p.y) + (fbm(p * 9.) - .5) * .22);`;
  const A_EARTH = `${HEIGHT}
    float land = smoothstep(.505, .525, h);
    vec3 sea = mix(vec3(.004, .020, .060), vec3(.012, .085, .13), smoothstep(.40, .505, h));
    float dry = smoothstep(.35, .7, fbm(p * 4.2 + 3.) + (.5 - abs(p.y)) * .35);
    vec3 gnd = mix(vec3(.045, .085, .030), vec3(.30, .22, .12), dry);
    gnd = mix(gnd, vec3(.20, .17, .15), smoothstep(.62, .75, h)) * (.7 + .6 * fbm(p * 22.));
    vec3 col = mix(sea, gnd, land); col = mix(col, vec3(.82, .86, .9), ice);
    gl_FragColor = vec4(col, max(land, ice));`;
  const A_DESERT = `${HEIGHT}
    float land = smoothstep(.40, .43, h);
    vec3 sand = mix(vec3(.36, .13, .06), vec3(.62, .30, .13), fbm(p * 5.)) * (.7 + .6 * fbm(p * 24.));
    sand = mix(sand, vec3(.20, .08, .05), smoothstep(.6, .72, h));
    vec3 col = mix(vec3(.10, .035, .025), sand, land); col = mix(col, vec3(.8, .62, .55), ice * .6);
    gl_FragColor = vec4(col, land * .6);`;
  const A_ICE = `${HEIGHT}
    float cr = smoothstep(.55, .75, fbm(p * 14.)) * .35 + fbm(p * 40.) * .15;
    vec3 col = mix(vec3(.55, .62, .70), vec3(.88, .92, .95), fbm(p * 6.)) * (.8 - cr * .8) + vec3(.05, .09, .14) * smoothstep(.5, .6, fbm(p * 3. + 8.)) * .5;
    gl_FragColor = vec4(col, 0.);`;
  bake(tA, [A_EARTH, A_DESERT, A_ICE][kind]);
  bake(tB, `${HEIGHT}
    vec3 q = p * vec3(1., 1.8, 1.);
    float c = fbm(q * 2.6 + vec3(fbm(q * 3.4 + 4.), fbm(q * 3.4 + 9.), 0.) * 1.5);
    float cl = smoothstep(.47, .72, c) * (.55 + .6 * fbm(p * 17.)) + smoothstep(.6, .8, fbm(q * 7. + 20.)) * .35;
    float land = smoothstep(.505, .525, h);
    float city = land * (1. - ice) * smoothstep(.56, .7, fbm(p * 7. + 31.)) * smoothstep(.6, .78, fbm(p * 70.)) * step(h, .64);
    gl_FragColor = vec4(clamp(cl * ${['1.', '.25', '0.'][kind]}, 0., 1.), city * ${['1.', '.12', '0.'][kind]}, h, 1.);`);
  quad.geometry.dispose();
  const planetU = { tA: { value: tA.texture }, tB: { value: tB.texture }, uSun: { value: SUN }, uSunO: { value: new THREE.Vector3() }, uT: { value: 0 }, uAtm: { value: new THREE.Vector3(...[[.26, .5, 1.], [.9, .45, .22], [.5, .6, .75]][kind]) }, uRim: { value: [.85, .6, .08][kind] } };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: planetU,
    vertexShader: `varying vec3 vP, vN, vW; varying vec2 vUv; void main(){ vUv = uv; vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tA, tB; uniform vec3 uSun, uSunO, uAtm; uniform float uT, uRim; varying vec3 vP, vN, vW; varying vec2 vUv;
      void main(){ vec3 p = normalize(vP), n = normalize(vN), v = normalize(cameraPosition - vW);
        vec4 s = texture2D(tA, vUv);
        vec2 cuv = vUv + vec2(uT, 0.);
        vec3 tu = normalize(cross(vec3(0., 1., 0.), p)), tv = cross(p, tu);
        vec2 off = vec2(-dot(uSunO, tu), dot(uSunO, tv)) * .0035;
        float cl = texture2D(tB, cuv).r, sh = texture2D(tB, cuv + off).r, city = texture2D(tB, vUv).g;
        float ndl = dot(n, uSun), day = smoothstep(-.08, .32, ndl), ndv = max(dot(n, v), 0.);
        vec3 col = s.rgb * (1. - sh * .6) * 1.5;
        float spec = pow(max(dot(reflect(-uSun, n), v), 0.), 70.) * (1. - s.a) * (1. - cl);
        col = (col + spec * vec3(1., .88, .7) * .9) * day;
        col = mix(col, vec3(.86, .88, .9) * (day * .95 + .004) * (1. - sh * .25), cl);
        col += vec3(1., .66, .3) * city * (1. - day) * (1. - cl * .85) * 2.4;
        vec3 atm = mix(vec3(1., .42, .16), uAtm, smoothstep(-.02, .4, ndl));
        float rim = pow(1. - ndv, 2.6);
        col = mix(col, atm * (day * .9 + .02), rim * uRim) + uAtm * .07 * day * uRim;
        gl_FragColor = vec4(col * .55, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  planet.scale.setScalar(PLANET_R); planet.position.copy(PLANET_POS); planet.rotation.set(0.5, 1.2, 0.3); scene.add(planet);
  const halo = new THREE.Mesh(planet.geometry, new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN }, uAtm: { value: planetU.uAtm.value }, uRim: planetU.uRim }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun, uAtm; uniform float uRim; varying vec3 vN, vW; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      float a = pow(smoothstep(0., -.24, dot(n, v)), 2.2), day = smoothstep(-.25, .3, dot(n, uSun));
      gl_FragColor = vec4(mix(vec3(1., .45, .2), uAtm, smoothstep(-.1, .3, dot(n, uSun))), a * day * .45 * uRim); }`,
  }));
  halo.scale.setScalar(PLANET_R * 1.03); halo.position.copy(PLANET_POS); scene.add(halo);

  // --- lights: hard sun (one shadow map following the camera focus), faint cool fill, planet bounce ---
  const sun = new THREE.DirectionalLight(0xfff4e6, 4.6);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.5; scene.add(sun); scene.add(sun.target);
  const bounce = new THREE.DirectionalLight(0x5f8fd8, 0.55); bounce.position.copy(PLANET_POS).normalize().multiplyScalar(100); scene.add(bounce);
  scene.add(new THREE.HemisphereLight(0x2a3550, 0x0c0e16, 0.5));

  // --- asteroids: smooth cratered rocks with PBR textures; blockers in-plane + scattered debris ---
  const deco = [];
  for (const a of asteroids) for (let i = 0; i < 5; i++) {
    const an = Math.random() * 6.28, d = a.r + 16 + Math.random() * 95;
    deco.push({ x: a.x + Math.cos(an) * d, z: a.z + Math.sin(an) * d, y: (Math.random() - 0.5) * 60, r: 1.2 + Math.pow(Math.random(), 2) * 7 });
  }
  const rockMat = rockMaterial(aniso), o = new THREE.Object3D();
  const place = (geo, list) => {
    const im = new THREE.InstancedMesh(geo, rockMat, list.length); im.castShadow = im.receiveShadow = true;
    list.forEach((a, i) => {
      o.position.set(a.x, a.y || 0, a.z); o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      o.scale.set(a.r * 0.95, a.r * (0.8 + Math.random() * 0.3), a.r * (0.85 + Math.random() * 0.25)); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    });
    scene.add(im);
  };
  place(rockGeometry(hi ? 16 : 9, 7), asteroids); place(rockGeometry(4, 19), deco);

  // --- nebula patches (sensor-dampening gameplay zones): faint dust ---
  const cols = [new THREE.Color(0.32, 0.2, 0.5), new THREE.Color(0.12, 0.3, 0.36), new THREE.Color(0.42, 0.2, 0.16)];
  nebulae.forEach((n, i) => {
    const mat = new THREE.SpriteMaterial({ map: mats.puff, color: cols[i % 3], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.13 });
    for (let k = 0; k < 7; k++) {
      const s = new THREE.Sprite(mat), an = Math.random() * 6.28, d = Math.random() * n.r * 0.6;
      s.position.set(n.x + Math.cos(an) * d, -6 + Math.random() * 12, n.z + Math.sin(an) * d); s.scale.setScalar(n.r * (1.3 + Math.random() * 0.9)); scene.add(s);
    }
  });

  let shadowSize = 0, t = 0;
  const inv = new THREE.Matrix4();
  return {
    planet, sun,
    setShadows(size) { // 0 disables; changing size reallocates the single shadow map
      if (size === shadowSize) return; shadowSize = size;
      sun.castShadow = size > 0;
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      if (size) sun.shadow.mapSize.set(size, size);
    },
    setPixelRatio(pr) { starMat.uniforms.uPx.value = Math.max(1, pr * 1.15); },
    update(dt, cx, cz, d) {
      t += dt; planet.rotation.y += dt * 0.002; planetU.uT.value = t * 0.0004;
      planet.updateMatrixWorld(); planetU.uSunO.value.copy(SUN).transformDirection(inv.copy(planet.matrixWorld).invert());
      // shadow frustum hugs the camera focus; quantised so the map doesn't swim
      const h = 110 * Math.pow(1.3, Math.ceil(Math.log(Math.max(1, d * 0.8 / 110)) / Math.log(1.3))), q = h / 64;
      const tx = Math.round(cx / q) * q, tz = Math.round(cz / q) * q, c = sun.shadow.camera;
      sun.target.position.set(tx, 0, tz); sun.position.set(tx, 0, tz).addScaledVector(SUN, 1500);
      if (c.right !== h) { c.left = c.bottom = -h; c.right = c.top = h; c.near = 600; c.far = 2400; c.updateProjectionMatrix(); }
    },
    dispose() { rt.dispose(); envRT.dispose(); tA.dispose(); tB.dispose(); if (sun.shadow.map) sun.shadow.map.dispose(); },
  };
}

// ---------- pooled particles (textured, rotated point sprites; colour cools over life) ----------
class Parts {
  constructor(scene, n, tex, additive) {
    this.n = n; this.head = 0; this.additive = additive;
    this.pos = new Float32Array(n * 3); this.colA = new Float32Array(n * 4); this.size = new Float32Array(n); this.rot = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n); this.drag = new Float32Array(n);
    this.c0 = new Float32Array(n * 3); this.c1 = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry(), dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(this.pos, 3)); g.setAttribute('aCol', dyn(this.colA, 4)); g.setAttribute('aSize', dyn(this.size, 1)); g.setAttribute('aRot', dyn(this.rot, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 }, uTex: { value: tex } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 aCol; attribute float aSize, aRot; uniform float uScale; varying vec4 vC; varying vec2 vR;
        void main(){ vC = aCol; vR = vec2(cos(aRot), sin(aRot)); vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uTex; varying vec4 vC; varying vec2 vR;
        void main(){ vec2 q = gl_PointCoord - .5; q = vec2(q.x * vR.x - q.y * vR.y, q.x * vR.y + q.y * vR.x) + .5; float a = texture2D(uTex, q).a * vC.a; if (a < .004) discard; gl_FragColor = vec4(vC.rgb, a); }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, drag = 0, r1 = r, g1 = g, b1 = b) {
    const i = this.head; this.head = (i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.c0[i * 3] = r; this.c0[i * 3 + 1] = g; this.c0[i * 3 + 2] = b; this.c1[i * 3] = r1; this.c1[i * 3 + 1] = g1; this.c1[i * 3 + 2] = b1;
    this.life[i] = this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a; this.drag[i] = drag; this.rot[i] = Math.random() * 6.283;
  }
  update(dt) {
    const { pos, vel, life, max, size, colA, s0, s1, a0, drag, c0, c1, n, additive } = this;
    for (let i = 0; i < n; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { size[i] = 0; colA[i * 4 + 3] = 0; continue; }
      const k = life[i] / max[i], dr = 1 - Math.min(1, drag[i] * dt), j = i * 3, q = i * 4;
      vel[j] *= dr; vel[j + 1] *= dr; vel[j + 2] *= dr;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      size[i] = s1[i] + (s0[i] - s1[i]) * k;
      const h = additive ? k * k : k; // fire cools fast, then lingers dim
      colA[q] = c1[j] + (c0[j] - c1[j]) * h; colA[q + 1] = c1[j + 1] + (c0[j + 1] - c1[j + 1]) * h; colA[q + 2] = c1[j + 2] + (c0[j + 2] - c1[j + 2]) * h;
      colA[q + 3] = a0[i] * (additive ? k : Math.min(1, (1 - k) * 6) * k);
    }
    const at = this.points.geometry.attributes; at.position.needsUpdate = at.aCol.needsUpdate = at.aSize.needsUpdate = at.aRot.needsUpdate = true;
  }
}

export class FX {
  constructor(scene, mats, hi) {
    this.o = new THREE.Object3D(); this.col = new THREE.Color(); this.m4 = new THREE.Matrix4(); this.hi = hi;
    this.fire = new Parts(scene, hi ? 7000 : 4500, mats.gt, true);    // sparks, plumes, trails (soft dots)
    this.puff = new Parts(scene, hi ? 1400 : 700, mats.puff, true);   // fireball billows
    this.smk = new Parts(scene, hi ? 1400 : 600, mats.puff, false);   // smoke
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.bolts = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), 500);
    this.bolts.frustumCulled = false; this.bolts.setColorAt(0, this.col.set(1, 1, 1)); this.bolts.count = 0; scene.add(this.bolts);
    const fg = new THREE.ConeGeometry(1, 1, 4).rotateZ(-Math.PI / 2);
    this.fighters = [0, 1].map(t => {
      const m = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ color: t ? 0x4a3436 : 0x2a3a5c, metalness: 0.6, roughness: 0.4, emissive: t ? 0x661505 : 0x4a3a0a }), 80);
      m.frustumCulled = false; m.count = 0; scene.add(m); return m;
    });
    this.turrets = new THREE.InstancedMesh(turretGeometry(), mats.turret, 400);
    this.turrets.frustumCulled = false; this.turrets.setColorAt(0, this.col.set(1, 1, 1)); this.turrets.count = 0; scene.add(this.turrets);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateZ(Math.PI / 2);
    this.beams = [];
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(cyl, new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color() }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: NV_VERT,
        fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(uCol * 1.5, uCol * 1.2 + 1.3, pow(f, 8.)), pow(f, 2.6) * uA); }`,
      }));
      m.visible = false; m.frustumCulled = false; scene.add(m); this.beams.push({ m, t: 0, dur: 1 });
    }
    this.bi = 0; this.flashes = []; this.shocks = [];
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.gt, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.visible = false; scene.add(s); this.flashes.push({ s, t: 0, dur: 1, size: 1 });
    }
    const ring = new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
      m.visible = false; scene.add(m); this.shocks.push({ m, t: 0, dur: 1, size: 1 });
    }
    this.fi = this.si = 0;
    this.debris = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial(), 96);
    this.debris.frustumCulled = false; scene.add(this.debris);
    this.deb = Array.from({ length: 96 }, () => ({ life: 0 })); this.di = 0;
    this.o.scale.setScalar(0); this.o.updateMatrix();
    for (let i = 0; i < 96; i++) { this.debris.setMatrixAt(i, this.o.matrix); this.debris.setColorAt(i, this.col.set(0, 0, 0)); }
  }
  setScale(v) { this.fire.mat.uniforms.uScale.value = this.puff.mat.uniforms.uScale.value = this.smk.mat.uniforms.uScale.value = v; }
  spawn(...a) { this.fire.spawn(...a); }
  smoke(x, y, z, vx, vy, vz, life, s0, s1, shade = 0.1, a = 0.4) { this.smk.spawn(x, y, z, vx, vy, vz, life, s0, s1, shade, shade, shade * 1.05, a, 0.6); }
  burst(x, z, n, speed, life, s0, s1, r, g, b, y = 1, r1 = r * 0.4, g1 = g * 0.15, b1 = b * 0.1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = (Math.random() - 0.5) * 1.4, v = speed * (0.25 + Math.random());
      this.fire.spawn(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, life * (0.5 + Math.random()), s0, s1, r, g, b, 1, 1.5, r1, g1, b1);
    }
  }
  beam(x1, z1, x2, z2, c, w, dur) {
    const b = this.beams[this.bi]; this.bi = (this.bi + 1) % this.beams.length;
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    b.m.position.set((x1 + x2) / 2, 1.5, (z1 + z2) / 2); b.m.rotation.y = -Math.atan2(dz, dx); b.m.scale.set(len, w * 0.6, w * 0.6);
    b.m.material.uniforms.uCol.value.setRGB(c[0], c[1], c[2]); b.m.material.uniforms.uA.value = 1; b.t = b.dur = dur; b.m.visible = true;
    if (w > 0.45) { // muzzle + impact flares
      this.flash(x1, z1, w * 5, dur * 0.8, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6); this.flash(x2, z2, w * 9, dur, c[0] * 2 + 0.5, c[1] * 2 + 0.5, c[2] * 2 + 0.5);
      this.burst(x2, z2, 4, 26, 0.35, 1.3, 0.2, c[0] * 2 + 1, c[1] * 2 + 1, c[2] * 2 + 1, 1.5);
    }
  }
  flash(x, z, size, dur, r, g, b) {
    const f = this.flashes[this.fi]; this.fi = (this.fi + 1) % this.flashes.length;
    f.s.position.set(x, 3, z); f.s.material.color.setRGB(r, g, b); f.t = f.dur = dur; f.size = size; f.s.scale.setScalar(size * 0.7); f.s.material.opacity = 1; f.s.visible = true;
  }
  ring(x, z, size, dur, r, g, b) { // expanding ground ring: shockwaves, blackout pulse, mine blast
    const s = this.shocks[this.si]; this.si = (this.si + 1) % this.shocks.length;
    s.m.position.set(x, 0.5, z); s.t = s.dur = dur; s.size = size; s.m.scale.setScalar(0.01); s.m.material.color.setRGB(r, g, b); s.m.visible = true;
  }
  flak(x, z, R) { // dirty proximity burst
    this.flash(x, z, R * 1.4, 0.16, 2.6, 2, 1.2);
    for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283, v = Math.random() * R * 0.8; this.smoke(x, 2, z, Math.cos(a) * v, (Math.random() - 0.3) * 8, Math.sin(a) * v, 0.8 + Math.random() * 0.9, R * 0.3, R * 0.9, 0.09, 0.4); }
    this.burst(x, z, 14, R * 3.2, 0.3, 0.8, 0.1, 3, 2.2, 1, 2);
  }
  explode(x, z, R, big) {
    const rn = (a, b) => a + Math.random() * (b - a);
    this.flash(x, z, R * (big ? 3.6 : 3), big ? 0.22 : 0.18, 3.5, 2.8, 1.8);
    this.flash(x, z, R * (big ? 4.5 : 3), big ? 0.9 : 0.35, 0.7, 0.3, 0.1);
    for (let i = 0, n = big ? 12 + R * 0.5 : 4; i < n; i++) { // fireball billows, cooling white-yellow -> deep red
      const a = Math.random() * 6.283, v = rn(0.1, 1) * R * (big ? 1.1 : 1.6), s = R * (big ? rn(0.5, 0.95) : 0.7);
      this.puff.spawn(x + Math.cos(a) * R * 0.2, rn(0, 3), z + Math.sin(a) * R * 0.2, Math.cos(a) * v, rn(-0.3, 0.6) * R * 0.5, Math.sin(a) * v, rn(0.7, big ? 1.9 : 0.8), s, s * 2.1, 3, 1.9, 0.7, 0.9, 2.2, 0.55, 0.07, 0.02);
    }
    for (let i = 0, n = big ? 8 + R * 0.3 : 2; i < n; i++) { // smoke that outlives the fire
      const a = Math.random() * 6.283, v = rn(0.1, 0.7) * R * 0.8, s = R * rn(0.5, 0.9);
      this.smoke(x, rn(0, 3), z, Math.cos(a) * v, rn(-0.2, 0.5) * R * 0.3, Math.sin(a) * v, rn(2.5, 5), s, s * 2.8, rn(0.05, 0.12), 0.45);
    }
    this.burst(x, z, big ? 40 + R * 2.5 : 10, R * (big ? 4.5 : 4), big ? 1.3 : 0.6, big ? 1.4 : 1, 0.15, 3.4, 2.3, 1.0, 1, 1.2, 0.25, 0.04);
    if (!big) return;
    this.ring(x, z, R * 6, 1.0, 1.2, 0.6, 0.28);
    for (let i = 0; i < 8 + R / 2.5; i++) {
      const d = this.deb[this.di]; this.di = (this.di + 1) % 96;
      const a = Math.random() * 6.283, v = 8 + Math.random() * 34, life = 5 + Math.random() * 4;
      Object.assign(d, { x, y: 0, z, vx: Math.cos(a) * v, vy: (Math.random() - 0.5) * 18, vz: Math.sin(a) * v, r: Math.random() * 6, sp: 1 + Math.random() * 4, life, l0: life, s: R * (0.05 + Math.random() * 0.13) });
    }
  }
  update(dt) {
    this.fire.update(dt); this.puff.update(dt); this.smk.update(dt);
    for (const b of this.beams) if (b.m.visible) { b.t -= dt; if (b.t <= 0) b.m.visible = false; else b.m.material.uniforms.uA.value = b.t / b.dur; }
    for (const f of this.flashes) if (f.s.visible) {
      f.t -= dt; if (f.t <= 0) { f.s.visible = false; continue; }
      const k = f.t / f.dur; f.s.scale.setScalar(f.size * (1.3 - k * 0.6)); f.s.material.opacity = k * k;
    }
    for (const s of this.shocks) if (s.m.visible) {
      s.t -= dt; if (s.t <= 0) { s.m.visible = false; continue; }
      const k = s.t / s.dur; s.m.scale.setScalar(s.size * (1 - k * k)); s.m.material.opacity = k * 0.35;
    }
    const o = this.o, c = this.col;
    this.deb.forEach((d, i) => {
      if (d.life <= 0) return;
      d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.r += d.sp * dt;
      o.position.set(d.x, d.y, d.z); o.rotation.set(d.r, d.r * 0.7, 0); o.scale.setScalar(d.life <= 0 ? 0 : d.s * Math.min(1, d.life)); o.updateMatrix();
      this.debris.setMatrixAt(i, o.matrix);
      const h = Math.pow(Math.max(0, d.life / d.l0 - 0.6) / 0.4, 2); // emissive cooling
      this.debris.setColorAt(i, c.setRGB(0.07 + h * 1.8, 0.065 + h * 0.6, 0.06 + h * 0.12));
    });
    this.debris.instanceMatrix.needsUpdate = true; this.debris.instanceColor.needsUpdate = true;
  }
  /** Sync instanced bolts, fighters and tracking turrets from sim state. */
  sync(projs, fighters, ships, dt) {
    const o = this.o, c = this.col; let n = 0;
    for (const p of projs) {
      const rail = p.kind === 'rail';
      if ((p.kind !== 'pulse' && !rail) || n >= 500) continue;
      o.position.set(p.x, 1.5, p.z); o.rotation.set(0, -Math.atan2(p.vz, p.vx), 0);
      if (rail) o.scale.set(p.pierce ? 44 : 30, p.pierce ? 1.3 : 0.8, p.pierce ? 1.3 : 0.8); else o.scale.set(p.small ? 4 : 9, p.small ? 0.3 : 0.5, p.small ? 0.3 : 0.5);
      o.updateMatrix(); this.bolts.setMatrixAt(n, o.matrix); const f = FACTION[p.team].pulse;
      if (rail) this.bolts.setColorAt(n, p.team ? c.setRGB(5, 2.6, 1.2) : c.setRGB(5, 4, 1.6)); else this.bolts.setColorAt(n, c.setRGB(f[0] * 2.6, f[1] * 2.6, f[2] * 2.6));
      n++;
    }
    this.bolts.count = n; this.bolts.instanceMatrix.needsUpdate = true; this.bolts.instanceColor.needsUpdate = true;
    const cnt = [0, 0];
    for (const f of fighters) {
      const i = cnt[f.team]; if (i >= 80) continue;
      o.position.set(f.x, 3, f.z); o.rotation.set(f.bank, -f.a, 0); o.scale.set(4.5, 0.6, 2.2); o.updateMatrix();
      this.fighters[f.team].setMatrixAt(i, o.matrix); cnt[f.team]++;
    }
    for (const p of projs) { // boarding pods: stubby solid craft
      if (p.kind !== 'pod') continue; const i = cnt[p.team]; if (i >= 80) continue;
      o.position.set(p.x, 2, p.z); o.rotation.set(0, -p.a, 0); o.scale.set(4, 1.5, 1.7); o.updateMatrix();
      this.fighters[p.team].setMatrixAt(i, o.matrix); cnt[p.team]++;
    }
    for (const t of [0, 1]) { this.fighters[t].count = cnt[t]; this.fighters[t].instanceMatrix.needsUpdate = true; }
    n = 0; const turn = 2.5 * dt;
    for (const s of ships) {
      if (!s.alive || !s.gfx.group.visible) continue;
      s.gfx.model.updateWorldMatrix(true, false);
      const hp = s.gfx.hard, k0 = 0.55 + s.c.radius / 30;
      for (let i = 0; i < s.weapons.length && n < 400; i++) {
        const w = s.weapons[i], d = w.d; if (!TURRETED[d.type]) continue;
        let aim = d.dir;
        if (w.tgt && w.tgt.alive && d.type !== 'pd' && d.type !== 'flak') aim = Math.atan2(w.tgt.z - s.z, w.tgt.x - s.x) - s.a;
        let da = aim - (w.aim || 0); da = Math.atan2(Math.sin(da), Math.cos(da));
        w.aim = (w.aim || 0) + Math.max(-turn, Math.min(turn, da));
        o.position.set(hp[i][0], hp[i][1], hp[i][2]); o.rotation.set(0, -w.aim, 0);
        o.scale.setScalar(k0 * (d.type === 'beam' || d.type === 'flak' ? 1.15 : d.type === 'pd' ? 0.5 : 0.85)); o.updateMatrix();
        this.turrets.setMatrixAt(n, this.m4.multiplyMatrices(s.gfx.model.matrixWorld, o.matrix));
        this.turrets.setColorAt(n, s.team ? c.setRGB(0.22, 0.2, 0.21) : c.setRGB(0.5, 0.45, 0.3)); n++;
      }
    }
    this.turrets.count = n; this.turrets.instanceMatrix.needsUpdate = true; this.turrets.instanceColor.needsUpdate = true;
  }
}

const TURRETED = { pulse: 1, beam: 1, pd: 1, flak: 1, repair: 1 };

// ---------- post-processing: HDR bloom -> ACES output -> FXAA -> vignette + grain ----------
export class Post {
  constructor(renderer, scene, camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.5, 0.55, 1.0); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.fxaa = new FXAAPass(); this.composer.addPass(this.fxaa);
    this.grain = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uT: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uT) * 43758.5453); }
        void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - .5; c.rgb *= 1. - dot(q, q) * .5; c.rgb += (h(gl_FragCoord.xy) - .5) * .022; gl_FragColor = c; }`,
    });
    this.composer.addPass(this.grain);
  }
  setSize(w, h, pr) { this.composer.setPixelRatio(pr); this.composer.setSize(w, h); }
  render(t) { this.grain.uniforms.uT.value = t % 10; this.composer.render(); }
  dispose() { this.bloom.dispose(); this.fxaa.dispose(); this.grain.dispose(); this.composer.dispose(); }
}

export function disposeAll(scene, extra = [], mats = null) {
  const killMat = disposeTrees([scene, ...extra]);
  if (mats) { mats.f.forEach(f => { killMat(f.body); killMat(f.glow); }); mats.ring.forEach(killMat); killMat(mats.turret); Object.values(mats.sprites).flat().forEach(killMat); mats.gt.dispose(); mats.puff.dispose(); if (mats.jam) { mats.jam.forEach(killMat); mats.jamGeo.dispose(); } }
  disposeShips();
}

// ---------- synthesized audio ----------
export class Sfx {
  constructor() {
    this.last = {};
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC();
      this.out = this.ctx.createGain(); this.out.gain.value = 0.3; this.out.connect(this.ctx.destination);
      const len = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, len, len), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      this.hum = [55, 82.7].map(f => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = f; g.gain.value = 0.035; o.connect(g).connect(this.out); return o; });
    } catch (e) { this.ctx = null; }
  }
  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this.humOn) { this.humOn = true; this.hum.forEach(o => o.start()); }
  }
  tone(type, f0, f1, dur, vol) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(f0, f1, dur, vol) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl).connect(g).connect(this.out); s.start(t); s.stop(t + dur + 0.02);
  }
  play(kind, vol = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || vol < 0.03) return;
    const now = this.ctx.currentTime; if (now - (this.last[kind] || 0) < 0.07) return; this.last[kind] = now;
    switch (kind) {
      case 'beam': this.tone('sawtooth', 1100, 320, 0.28, 0.12 * vol); break;
      case 'pulse': this.tone('square', 720, 180, 0.09, 0.06 * vol); break;
      case 'torp': this.tone('sine', 220, 60, 0.5, 0.2 * vol); this.hiss(1800, 200, 0.4, 0.1 * vol); break;
      case 'hit': this.hiss(2500, 300, 0.18, 0.14 * vol); break;
      case 'rail': this.tone('square', 2400, 90, 0.16, 0.2 * vol); this.tone('sine', 120, 30, 0.7, 0.45 * vol); this.hiss(6000, 400, 0.35, 0.3 * vol); break;
      case 'missile': this.hiss(900, 3200, 0.55, 0.16 * vol); this.tone('sawtooth', 160, 320, 0.4, 0.05 * vol); break;
      case 'flak': this.hiss(3000, 200, 0.12, 0.2 * vol); this.tone('sine', 150, 60, 0.12, 0.15 * vol); break;
      case 'jam': this.tone('sawtooth', 90, 1400, 0.9, 0.1 * vol); this.tone('square', 1300, 70, 1.1, 0.07 * vol); this.hiss(4000, 800, 1.0, 0.12 * vol); break;
      case 'pod': this.tone('triangle', 300, 110, 0.35, 0.16 * vol); this.hiss(700, 150, 0.3, 0.12 * vol); break;
      case 'mine': this.tone('square', 980, 980, 0.05, 0.08 * vol); this.tone('square', 740, 740, 0.12, 0.06 * vol); break;
      case 'shield': this.tone('sine', 1500, 700, 0.14, 0.05 * vol); break;
      case 'boom': this.hiss(1200, 50, 1.4, 0.7 * vol); this.tone('sine', 90, 28, 1.1, 0.5 * vol); break;
      case 'click': this.tone('sine', 880, 660, 0.06, 0.12); break;
      case 'order': this.tone('triangle', 520, 780, 0.09, 0.12); break;
      case 'ability': this.tone('sawtooth', 200, 900, 0.45, 0.12); break;
      case 'alert': this.tone('square', 660, 640, 0.16, 0.08); break;
      case 'win': this.tone('triangle', 440, 880, 0.9, 0.2); this.tone('triangle', 660, 1320, 1.2, 0.14); break;
      case 'lose': this.tone('sawtooth', 220, 55, 1.6, 0.2); break;
    }
  }
  close() { if (this.ctx) { try { if (this.humOn) this.hum.forEach(o => o.stop()); } catch (e) {} this.ctx.close().catch(() => {}); this.ctx = null; } }
}
