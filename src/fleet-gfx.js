// Procedural graphics + audio for the fleet-command mode: ship models, backdrop, pooled FX, synth SFX.
import * as THREE from 'three';

export const FACTION = [
  { name: 'Concord', css: '#5fe8e0', glow: new THREE.Color(0.3, 1.6, 1.45), beam: [0.35, 0.85, 1.0], pulse: [0.45, 0.8, 1.0], torp: [0.6, 0.95, 1.0] },
  { name: 'Vharek Dominion', css: '#ff5a3c', glow: new THREE.Color(2.0, 0.42, 0.14), beam: [1.0, 0.3, 0.12], pulse: [1.0, 0.55, 0.15], torp: [1.0, 0.2, 0.45] },
];

// ---------- textures ----------
function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = () => canvasTex(64, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
const cloudTex = () => canvasTex(256, (g, s) => {
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * 6.28, d = Math.random() * s * 0.28, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d, r = s * (0.06 + Math.random() * 0.14);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }
});
const panelTex = (base, lo, hi, win) => {
  const t = canvasTex(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = Math.random() < 0.5 ? lo : hi; g.globalAlpha = 0.25 + Math.random() * 0.35;
      g.fillRect((Math.random() * 16 | 0) * 16, (Math.random() * 16 | 0) * 16, 16 * (1 + (Math.random() * 3 | 0)), 16 * (1 + (Math.random() * 2 | 0)));
    }
    g.globalAlpha = 0.5; g.strokeStyle = lo; g.lineWidth = 1;
    for (let i = 0; i <= 8; i++) { g.strokeRect(i * 32 + 0.5, -1, 0, s + 2); g.strokeRect(-1, i * 32 + 0.5, s + 2, 0); }
    g.globalAlpha = 1; g.fillStyle = win;
    for (let i = 0; i < 40; i++) g.fillRect(Math.random() * s | 0, (Math.random() * 16 | 0) * 16 + 6, 3, 2);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};

// ---------- shared geometry (forward = +X) ----------
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const hullPts = [[-1, 0], [-0.96, 0.22], [-0.65, 0.42], [-0.15, 0.5], [0.4, 0.4], [0.8, 0.2], [1, 0]].map(([x, r]) => new THREE.Vector2(r, x));
  const rock = new THREE.IcosahedronGeometry(1, 2); const p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.22 * Math.sin(x * 5.1 + y * 3.3) + 0.18 * Math.sin(z * 6.7 + x * 2.1) + 0.12 * Math.sin(y * 9.3 + z * 4.2);
    p.setXYZ(i, x * k, y * k * 0.8, z * k);
  }
  rock.computeVertexNormals();
  GEO = {
    hull: new THREE.LatheGeometry(hullPts, 20).rotateZ(-Math.PI / 2),
    sph: new THREE.SphereGeometry(1, 20, 12),
    box: new THREE.BoxGeometry(1, 1, 1),
    cone: new THREE.ConeGeometry(1, 1, 8).rotateZ(-Math.PI / 2),
    caps: new THREE.CapsuleGeometry(1, 2, 4, 10).rotateZ(Math.PI / 2),
    ringX: new THREE.TorusGeometry(1, 0.07, 8, 32).rotateY(Math.PI / 2),
    arc: new THREE.TorusGeometry(1, 0.13, 8, 24, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateZ(Math.PI / 2),
    selRing: new THREE.RingGeometry(0.975, 1, 64).rotateX(-Math.PI / 2),
    shock: new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2),
    tetra: new THREE.TetrahedronGeometry(1),
    fighter: new THREE.ConeGeometry(1, 1, 4).rotateZ(-Math.PI / 2),
    rock,
  };
  return GEO;
}

export function makeMats() {
  const gt = glowTex();
  const ct = panelTex('#d9e1ea', '#a9b6c6', '#f4f8fc', '#7fe9ff');
  const vt = panelTex('#4a4046', '#2a2428', '#62565c', '#ff6a3a'); vt.repeat.set(0.09, 0.09);
  const f = [
    { hull: new THREE.MeshStandardMaterial({ map: ct, metalness: 0.25, roughness: 0.45 }),
      accent: new THREE.MeshStandardMaterial({ color: 0x2c64a8, metalness: 0.3, roughness: 0.4 }),
      glow: new THREE.MeshBasicMaterial({ color: FACTION[0].glow }) },
    { hull: new THREE.MeshStandardMaterial({ map: vt, metalness: 0.45, roughness: 0.55, flatShading: true }),
      accent: new THREE.MeshStandardMaterial({ color: 0x7a1c14, metalness: 0.4, roughness: 0.5, flatShading: true }),
      glow: new THREE.MeshBasicMaterial({ color: FACTION[1].glow }) },
  ];
  const spr = c => new THREE.SpriteMaterial({ map: gt, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  return {
    f, gt,
    engine: [spr(new THREE.Color(0.25, 1, 0.9)), spr(new THREE.Color(1, 0.3, 0.1))],
    blink: spr(new THREE.Color(1, 1, 1)),
    ring: [0xff5a1f, 0xff3b30].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })),
    line: { beam: 0xffffff, pulse: 0x9a9a9a, torp: 0xff5a1f, repair: 0x9a9a9a },
  };
}

function P(g, geo, mat, p, s, r) {
  const m = new THREE.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); m.scale.set(s[0], s[1], s[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  g.add(m); return m;
}

// ---------- Concord hulls: sleek spindles, crescent wings, glowing engine pods ----------
function concord(id, g, m, eng) {
  const G = geos();
  const H = (p, s, mat = m.hull, r) => P(g, G.hull, mat, p, s, r);
  const pod = (x, y, z, len, r) => {
    P(g, G.caps, m.hull, [x, y, z], [len / 4, r, r]);
    P(g, G.box, m.glow, [x, y, z], [len * 0.55, r * 2.12, r * 0.3]);
    P(g, G.sph, m.glow, [x - len / 2 + r * 0.4, y, z], [r * 0.9, r * 0.75, r * 0.75]);
    eng.push([x - len / 2 - r * 0.3, y, z, r * 5]);
  };
  const pods = (x, y, z, len, r) => { pod(x, y, -z, len, r); pod(x, y, z, len, r); };
  if (id === 'frigate') {
    H([0, 0, 0], [10, 3.4, 5.5]); H([-3, 0, 0], [5, 0.9, 16]);
    pods(-5, 0.4, 7.6, 9, 1.1);
    P(g, G.sph, m.accent, [2.5, 1.5, 0], [2.6, 1, 1.7]);
  } else if (id === 'destroyer') {
    H([0, 0, 0], [14, 4.2, 6.5]); H([3, -0.6, 0], [8, 1.3, 10], m.accent);
    P(g, G.box, m.hull, [-7, 2, -5.4], [2.2, 0.6, 7], [0.5, 0, 0]); P(g, G.box, m.hull, [-7, 2, 5.4], [2.2, 0.6, 7], [-0.5, 0, 0]);
    pods(-8, 3.7, 8.2, 12, 1.4);
    H([-6, -2.6, 0], [5, 5, 0.7]);
    P(g, G.sph, m.accent, [4, 1.9, 0], [3, 1.1, 2]);
  } else if (id === 'cruiser') {
    H([0, 0, 0], [20, 5.2, 7.2]);
    P(g, G.arc, m.hull, [-4, 0.6, 0], [12, 4, 14]);
    pods(-6, 0.8, 14, 20, 1.7);
    P(g, G.ringX, m.glow, [7, 0, 0], [1, 4.1, 5.6]);
    P(g, G.sph, m.accent, [3, 2.4, 0], [5, 1.4, 2.6]); H([-9, 2.4, 0], [6, 3, 1.6], m.accent);
  } else if (id === 'battleship') {
    H([0, 0, -8.5], [30, 5.6, 6.2]); H([0, 0, 8.5], [30, 5.6, 6.2]); H([-2, 0.5, 0], [22, 7.5, 13]);
    H([-4, 4.6, 0], [9, 4.5, 4.5], m.accent);
    P(g, G.arc, m.hull, [-10, 3.6, 0], [14, 4.5, 16.5]);
    pods(-18, 4.6, 16.5, 22, 2.2); pods(-20, -3, 11.5, 16, 1.8);
    P(g, G.ringX, m.glow, [14, 0, -8.5], [1, 4, 4.4]); P(g, G.ringX, m.glow, [14, 0, 8.5], [1, 4, 4.4]);
    P(g, G.box, m.glow, [-2, 4.1, 0], [16, 0.5, 0.5]);
  } else if (id === 'carrier') {
    H([0, 0, 0], [26, 4.6, 15]);
    P(g, G.box, m.accent, [2, 2.3, 0], [32, 0.7, 9]);
    P(g, G.box, m.glow, [2, 2.7, -3.2], [30, 0.25, 0.45]); P(g, G.box, m.glow, [2, 2.7, 3.2], [30, 0.25, 0.45]);
    P(g, G.box, m.glow, [18.2, 1.2, 0], [0.5, 1.4, 7]);
    P(g, G.box, m.hull, [-12, -0.5, -12], [5, 0.8, 7]); P(g, G.box, m.hull, [-12, -0.5, 12], [5, 0.8, 7]);
    pods(-14, -0.8, 16, 24, 2.4);
    P(g, G.box, m.hull, [-6, 4.4, 7.5], [6, 3.6, 2.4]); P(g, G.sph, m.glow, [-6, 6.6, 7.5], [0.5, 0.5, 0.5]);
  } else { // support: ring ship
    H([0, 0, 0], [15, 4.2, 4.6]);
    const ring = P(g, G.ringX, m.hull, [-1, 0, 0], [2.4, 10, 10]); ring.scale.x = 14; // thicken along hull axis
    P(g, G.ringX, m.glow, [-1, 0, 0], [1, 9.1, 9.1]);
    P(g, G.box, m.hull, [-1, 0, 0], [1.4, 0.7, 19.5]); P(g, G.box, m.hull, [-1, 0, 0], [1.4, 19.5, 0.7]);
    pods(-8, 0, 10, 9, 1.2);
    P(g, G.sph, m.accent, [5, 1.6, 0], [3, 1.1, 1.9]);
  }
}

// ---------- Vharek hulls: layered angular plates, spikes, furnace-red vents ----------
const VH = {
  frigate: { p: [[11, 0], [2, 2.5], [-4, 7.5], [-8, 7], [-5, 2.5], [-9, 1.5]], t: 1.8, sp: [[3, 3.2, 7]], en: [[-9, 0, 1.6]] },
  destroyer: { p: [[15, 0], [5, 3], [1, 6], [9, 9.5], [10.5, 11], [-6, 9.5], [-11, 4.5], [-9, 1.5]], t: 2.4, sp: [[6, 0, 6]], en: [[-10, 2.6, 1.8]] },
  cruiser: { p: [[7, 0], [9, 3.2], [21, 5], [22, 6.8], [4, 9.5], [-10, 12.5], [-17, 8.5], [-14, 3], [-18, 1.6]], t: 3.2, sp: [[-2, 11, 8]], en: [[-17, 0, 2.2], [-16, 5.5, 2]] },
  battleship: { p: [[31, 0], [14, 5], [10, 12], [17, 15.5], [4, 18], [-16, 21], [-27, 12], [-23, 5], [-29, 3]], t: 6, sp: [[12, 8.5, 12], [-6, 20, 12], [20, 0, 10]], en: [[-28, 0, 3.4], [-25, 8.5, 3], [-20, 16, 2.4]] },
  carrier: { p: [[10, 0], [12, 8], [25, 16], [27, 20.5], [6, 22.5], [-14, 18.5], [-21, 8], [-17, 0]], t: 5, sp: [[14, 21, 9]], en: [[-19, 4, 3], [-16, 13, 2.6]] },
  support: { p: [[12, 0], [9, 5], [0, 9.5], [-9, 7.5], [-13, 3], [-11, 0]], t: 3.4, sp: [[6, 6, 7], [10, 0, 6]], en: [[-12, 1.8, 2]] },
};
function plateGeo(pts, t, k) {
  const full = pts.concat(pts.slice().reverse().filter(q => q[1] !== 0).map(q => [q[0], -q[1]]));
  const sh = new THREE.Shape(full.map(q => new THREE.Vector2(q[0] * k, q[1] * k)));
  return new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: t * 0.3, bevelSize: 0.5 * k + 0.2, bevelSegments: 1 })
    .rotateX(Math.PI / 2).translate(0, t / 2, 0);
}
const vhCache = {};
function vharek(id, g, m, eng) {
  const G = geos(), d = VH[id];
  const c = vhCache[id] || (vhCache[id] = [plateGeo(d.p, d.t, 1), plateGeo(d.p, d.t * 1.7, 0.6), plateGeo(d.p, d.t * 2.5, 0.3)]);
  const L = d.p[0][0] - d.p[d.p.length - 1][0], Wd = Math.max(...d.p.map(q => q[1]));
  P(g, c[0], m.hull, [0, 0, 0], [1, 1, 1]);
  P(g, c[1], m.accent, [-L * 0.08, 0, 0], [1, 1, 1]);
  P(g, c[2], m.hull, [-L * 0.14, 0, 0], [1, 1, 1]);
  for (const sg of [-1, 1]) {
    P(g, G.box, m.glow, [-L * 0.1, 0, sg * Wd * 0.24], [L * 0.34, d.t * 1.82, 0.5]);
    for (const [x, z, len] of d.sp) if (z || sg > 0) P(g, G.cone, m.hull, [x + len / 2, d.t * 0.2, sg * z], [len, len * 0.085, len * 0.11]);
    for (const [x, z, s] of d.en) if (z || sg > 0) {
      P(g, G.box, m.glow, [x - 0.4, 0, sg * z], [1.6, d.t * 0.62, s * 1.5]);
      eng.push([x - 1.4, 0, sg * z, s * 4.2]);
    }
  }
}

export const SHIELD_FRAG = `uniform vec3 uHit, uCol; uniform float uT, uA; varying vec3 vP, vN, vV;
void main(){ float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.5);
  float d = acos(clamp(dot(normalize(vP), uHit), -1., 1.));
  float ring = exp(-pow((d - uT * 2.6) * 5., 2.));
  float core = exp(-d * 3.) * exp(-uT * 4.);
  float hex = .55 + .45 * sin(vP.x * 38.) * sin(vP.y * 38. + vP.z * 38.);
  float a = uA * (fr * .4 + ring * .9 * hex + core * 1.5);
  gl_FragColor = vec4(uCol * 1.4, a); }`;
const NV_VERT = `varying vec3 vP, vN, vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;

/** Build one ship's scene graph. Returns handles the sim animates. */
export function buildShip(id, team, c, mats) {
  const G = geos(), m = mats.f[team];
  const group = new THREE.Group(), model = new THREE.Group(), eng = [];
  group.add(model);
  (team ? vharek : concord)(id, model, m, eng);
  const sprites = eng.map(e => { const s = new THREE.Sprite(mats.engine[team]); s.position.set(e[0], e[1], e[2]); s.scale.setScalar(e[3]); model.add(s); return s; });
  const blink = new THREE.Sprite(mats.blink); blink.position.set(c.radius * 0.5, c.radius * 0.35 + 2, 0); model.add(blink);
  const col = team ? new THREE.Color(1, 0.35, 0.15) : new THREE.Color(0.3, 0.85, 1);
  const shield = new THREE.Mesh(G.sph, new THREE.ShaderMaterial({
    uniforms: { uHit: { value: new THREE.Vector3(1, 0, 0) }, uT: { value: 9 }, uA: { value: 0 }, uCol: { value: col } },
    vertexShader: NV_VERT, fragmentShader: SHIELD_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  shield.scale.set(c.radius * 1.45, c.radius * 0.7, c.radius * 1.15); shield.visible = false; group.add(shield);
  const ring = new THREE.Mesh(G.selRing, mats.ring[team]); ring.scale.setScalar(c.radius * 1.5); ring.position.y = -1; ring.visible = false; group.add(ring);
  return { group, model, eng, sprites, blink, shield, ring, arcs: null };
}

/** Range ring + weapon arc wedges for the primary selected ship (built lazily, child of ship group). */
export function buildArcs(c, mats) {
  const g = new THREE.Group(), seen = new Set();
  let maxR = 0;
  for (const w of c.weapons) {
    if (w.type === 'pd') continue;
    maxR = Math.max(maxR, w.range);
    const key = w.type + w.dir.toFixed(2) + w.range; if (seen.has(key)) continue; seen.add(key);
    const pts = [];
    if (w.arc < Math.PI) pts.push(new THREE.Vector3(Math.cos(w.dir - w.arc) * c.radius, 0, Math.sin(w.dir - w.arc) * c.radius));
    for (let i = 0; i <= 32; i++) { const a = w.dir - w.arc + (2 * w.arc * i) / 32; pts.push(new THREE.Vector3(Math.cos(a) * w.range, 0, Math.sin(a) * w.range)); }
    if (w.arc < Math.PI) pts.push(new THREE.Vector3(Math.cos(w.dir + w.arc) * c.radius, 0, Math.sin(w.dir + w.arc) * c.radius));
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: mats.line[w.type], transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false })));
  }
  g.position.y = -0.5;
  return g;
}

// ---------- backdrop ----------
const NOISE = `float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * noise(p); p *= 2.03; a *= .5; } return s; }`;

/** Bakes a nebula cubemap once (cheap per frame afterwards), adds crisp point stars, planet, lights, asteroids, nebula patches. */
export function buildWorld(renderer, scene, mats, asteroids, nebulae) {
  const G = geos();
  const rt = new THREE.WebGLCubeRenderTarget(1024);
  const skyScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vD; ${NOISE}
      void main(){ vec3 d = normalize(vD);
        vec3 col = vec3(.004, .006, .016);
        col += vec3(.16, .04, .30) * pow(fbm(d * 2.2 + 3.1), 3.) * 1.6;
        col += vec3(.02, .20, .26) * pow(fbm(d * 3.4 - 7.4), 4.) * 2.4;
        col += vec3(.30, .09, .05) * pow(fbm(d * 1.6 + 11.), 5.) * 3.;
        gl_FragColor = vec4(col * .4, 1.); }`,
  });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat);
  skyScene.add(skyMesh);
  new THREE.CubeCamera(1, 100, rt).update(renderer, skyScene);
  skyMesh.geometry.dispose(); skyMat.dispose();
  scene.background = rt.texture;

  const N = 2600, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(7000); sp.set([v.x, v.y, v.z], i * 3);
    const b = 0.25 + Math.pow(Math.random(), 4) * 1.4, w = Math.random();
    sc.set([b * (0.7 + 0.3 * w), b * 0.85, b * (1 - 0.3 * w)], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false }));
  stars.frustumCulled = false; scene.add(stars);

  const sun = new THREE.Vector3(-0.55, 0.75, 0.45).normalize();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun } },
    vertexShader: `varying vec3 vP, vN, vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun; varying vec3 vP, vN, vW; ${NOISE}
      void main(){ vec3 p = normalize(vP), n = normalize(vN), v = normalize(cameraPosition - vW);
        float w = fbm(p * 3.5);
        float b = fbm(vec3(p.x * 1.5, p.y * 9. + w * 2.2, p.z * 1.5));
        vec3 base = mix(vec3(.05, .16, .30), vec3(.55, .72, .78), smoothstep(.25, .75, b));
        base = mix(base, vec3(.62, .36, .22), smoothstep(.55, .8, fbm(p * vec3(2., 14., 2.) + 5.)) * .55);
        float lit = clamp(dot(n, uSun) * 1.15 + .12, 0., 1.);
        float rim = pow(1. - max(dot(n, v), 0.), 3.);
        gl_FragColor = vec4(base * lit * .42 + vec3(.2, .5, 1.) * rim * (lit * .5 + .03), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  planet.scale.setScalar(700); planet.position.set(760, -1900, -1000); planet.rotation.z = 0.35; scene.add(planet);

  const key = new THREE.DirectionalLight(0xfff2e0, 2.5); key.position.copy(sun).multiplyScalar(100); scene.add(key);
  const rim = new THREE.DirectionalLight(0x4fb8ff, 1.1); rim.position.set(60, 20, -80); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xa8c4ff, 0x2a1840, 1.0));

  // asteroids: blockers (in-plane) + decorative pebbles
  const deco = [];
  for (const a of asteroids) for (let i = 0; i < 4; i++) {
    const an = Math.random() * 6.28, d = a.r + 20 + Math.random() * 90;
    deco.push({ x: a.x + Math.cos(an) * d, z: a.z + Math.sin(an) * d, y: (Math.random() - 0.5) * 60, r: 2 + Math.random() * 6 });
  }
  const rocks = new THREE.InstancedMesh(G.rock, new THREE.MeshStandardMaterial({ color: 0x6f6a66, roughness: 0.95, metalness: 0.05, flatShading: true }), asteroids.length + deco.length);
  const o = new THREE.Object3D();
  [...asteroids.map(a => ({ ...a, y: 0 })), ...deco].forEach((a, i) => {
    o.position.set(a.x, a.y, a.z); o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); o.scale.setScalar(a.r * 0.95); o.updateMatrix();
    rocks.setMatrixAt(i, o.matrix);
  });
  scene.add(rocks);

  const ct = cloudTex();
  const cols = [new THREE.Color(0.55, 0.2, 0.9), new THREE.Color(0.1, 0.6, 0.7), new THREE.Color(0.8, 0.3, 0.25)];
  nebulae.forEach((n, i) => {
    const mat = new THREE.SpriteMaterial({ map: ct, color: cols[i % 3], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Sprite(mat), an = Math.random() * 6.28, d = Math.random() * n.r * 0.55;
      s.position.set(n.x + Math.cos(an) * d, -4 + Math.random() * 8, n.z + Math.sin(an) * d);
      s.scale.setScalar(n.r * (1.5 + Math.random() * 0.9)); s.material.rotation = Math.random() * 6; scene.add(s);
    }
  });
  return { rt, planet };
}

// ---------- pooled FX ----------
export class FX {
  constructor(scene, mats) {
    const G = geos(); this.o = new THREE.Object3D(); this.col = new THREE.Color();
    // particles
    const n = this.n = 5000; this.head = 0;
    this.pos = new Float32Array(n * 3); this.colA = new Float32Array(n * 4); this.size = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n); this.drag = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.colA, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.pmat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aCol; attribute float aSize; uniform float uScale; varying vec4 vC;
        void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .05, d); gl_FragColor = vec4(vC.rgb, vC.a * a * a); }`,
    });
    this.points = new THREE.Points(g, this.pmat); this.points.frustumCulled = false; scene.add(this.points);
    // bolts
    this.bolts = new THREE.InstancedMesh(G.box, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), 500);
    this.bolts.frustumCulled = false; this.bolts.setColorAt(0, this.col.set(1, 1, 1)); this.bolts.count = 0; scene.add(this.bolts);
    // fighters
    this.fighters = [0, 1].map(t => {
      const m = new THREE.InstancedMesh(G.fighter, new THREE.MeshBasicMaterial({ color: t ? new THREE.Color(1.3, 0.5, 0.3) : new THREE.Color(0.6, 1.2, 1.3) }), 80);
      m.frustumCulled = false; m.count = 0; scene.add(m); return m;
    });
    // beams
    this.beams = [];
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(G.cyl, new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color() }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: NV_VERT,
        fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(uCol, vec3(1.), pow(f, 5.)) * 1.6, pow(f, 1.8) * uA); }`,
      }));
      m.visible = false; m.frustumCulled = false; scene.add(m); this.beams.push({ m, t: 0, dur: 1 });
    }
    this.bi = 0;
    // flashes + shock rings
    this.flashes = []; this.shocks = [];
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.gt, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.visible = false; scene.add(s); this.flashes.push({ s, t: 0, dur: 1, size: 1 });
    }
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(G.shock, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
      m.visible = false; scene.add(m); this.shocks.push({ m, t: 0, dur: 1, size: 1 });
    }
    this.fi = this.si = 0;
    // debris
    this.debris = new THREE.InstancedMesh(G.tetra, new THREE.MeshStandardMaterial({ color: 0x55504c, roughness: 0.8, flatShading: true }), 96);
    this.debris.frustumCulled = false; scene.add(this.debris);
    this.deb = Array.from({ length: 96 }, () => ({ life: 0 })); this.di = 0;
    this.o.scale.setScalar(0); this.o.updateMatrix();
    for (let i = 0; i < 96; i++) this.debris.setMatrixAt(i, this.o.matrix);
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, drag = 0) {
    const i = this.head; this.head = (i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.colA[i * 4] = r; this.colA[i * 4 + 1] = g; this.colA[i * 4 + 2] = b; this.colA[i * 4 + 3] = a;
    this.life[i] = this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a; this.drag[i] = drag;
  }
  burst(x, z, n, speed, life, s0, s1, r, g, b, y = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = (Math.random() - 0.5) * 1.4, v = speed * (0.25 + Math.random());
      this.spawn(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, life * (0.5 + Math.random()), s0, s1, r, g, b, 1, 1.5);
    }
  }
  beam(x1, z1, x2, z2, c, w, dur) {
    const b = this.beams[this.bi]; this.bi = (this.bi + 1) % this.beams.length;
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    b.m.position.set((x1 + x2) / 2, 1.5, (z1 + z2) / 2); b.m.rotation.y = -Math.atan2(dz, dx); b.m.scale.set(len, w, w);
    b.m.material.uniforms.uCol.value.setRGB(c[0], c[1], c[2]); b.t = b.dur = dur; b.m.visible = true;
  }
  flash(x, z, size, dur, r, g, b) {
    const f = this.flashes[this.fi]; this.fi = (this.fi + 1) % this.flashes.length;
    f.s.position.set(x, 3, z); f.s.material.color.setRGB(r, g, b); f.t = f.dur = dur; f.size = size; f.s.scale.setScalar(size * 0.7); f.s.material.opacity = 1; f.s.visible = true;
  }
  explode(x, z, R, big) {
    this.flash(x, z, R * (big ? 6.5 : 5), big ? 0.7 : 0.35, 1.3, 0.85, 0.45);
    this.burst(x, z, big ? 50 + R * 3 : 14, R * (big ? 2.6 : 3), big ? 1.6 : 0.6, R * (big ? 0.9 : 0.6), 0.2, 1.5, 0.75, 0.25);
    this.burst(x, z, big ? 30 : 6, R * 1.2, big ? 2.4 : 0.8, R * (big ? 1.4 : 0.7), R * (big ? 2.4 : 1), 0.5, 0.16, 0.06);
    if (!big) return;
    const s = this.shocks[this.si]; this.si = (this.si + 1) % this.shocks.length;
    s.m.position.set(x, 0.5, z); s.t = s.dur = 1.1; s.size = R * 6; s.m.scale.setScalar(0.01); s.m.material.color.setRGB(1, 0.55, 0.25); s.m.visible = true;
    for (let i = 0; i < 6 + R / 3; i++) {
      const d = this.deb[this.di]; this.di = (this.di + 1) % 96;
      const a = Math.random() * 6.283, v = 8 + Math.random() * 30;
      Object.assign(d, { x, y: 0, z, vx: Math.cos(a) * v, vy: (Math.random() - 0.5) * 16, vz: Math.sin(a) * v, r: Math.random() * 6, sp: 1 + Math.random() * 4, life: 5 + Math.random() * 4, s: R * (0.06 + Math.random() * 0.14) });
    }
  }
  update(dt) {
    const { pos, vel, life, max, size, colA, s0, s1, a0, drag, n } = this;
    for (let i = 0; i < n; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { size[i] = 0; colA[i * 4 + 3] = 0; continue; }
      const k = life[i] / max[i], dr = 1 - Math.min(1, drag[i] * dt);
      vel[i * 3] *= dr; vel[i * 3 + 1] *= dr; vel[i * 3 + 2] *= dr;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      size[i] = s1[i] + (s0[i] - s1[i]) * k; colA[i * 4 + 3] = a0[i] * k;
    }
    const at = this.points.geometry.attributes; at.position.needsUpdate = at.aCol.needsUpdate = at.aSize.needsUpdate = true;
    for (const b of this.beams) if (b.m.visible) { b.t -= dt; if (b.t <= 0) b.m.visible = false; else b.m.material.uniforms.uA.value = b.t / b.dur; }
    for (const f of this.flashes) if (f.s.visible) {
      f.t -= dt; if (f.t <= 0) { f.s.visible = false; continue; }
      const k = f.t / f.dur; f.s.scale.setScalar(f.size * (1.3 - k * 0.6)); f.s.material.opacity = k;
    }
    for (const s of this.shocks) if (s.m.visible) {
      s.t -= dt; if (s.t <= 0) { s.m.visible = false; continue; }
      const k = s.t / s.dur; s.m.scale.setScalar(s.size * (1 - k * k)); s.m.material.opacity = k * 0.4;
    }
    const o = this.o;
    this.deb.forEach((d, i) => {
      if (d.life <= 0) return;
      d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.r += d.sp * dt;
      o.position.set(d.x, d.y, d.z); o.rotation.set(d.r, d.r * 0.7, 0); o.scale.setScalar(d.life <= 0 ? 0 : d.s * Math.min(1, d.life)); o.updateMatrix();
      this.debris.setMatrixAt(i, o.matrix);
    });
    this.debris.instanceMatrix.needsUpdate = true;
  }
  /** Sync instanced bolts + fighters from sim arrays. */
  sync(projs, fighters) {
    const o = this.o, c = this.col; let n = 0;
    for (const p of projs) {
      if (p.kind !== 'pulse' || n >= 500) continue;
      o.position.set(p.x, 1.5, p.z); o.rotation.set(0, -Math.atan2(p.vz, p.vx), 0);
      o.scale.set(p.small ? 4 : 8, p.small ? 0.35 : 0.6, p.small ? 0.35 : 0.6); o.updateMatrix();
      this.bolts.setMatrixAt(n, o.matrix); const f = FACTION[p.team].pulse; this.bolts.setColorAt(n, c.setRGB(f[0] * 1.5, f[1] * 1.5, f[2] * 1.5)); n++;
    }
    this.bolts.count = n; this.bolts.instanceMatrix.needsUpdate = true; this.bolts.instanceColor.needsUpdate = true;
    const cnt = [0, 0];
    for (const f of fighters) {
      const i = cnt[f.team]; if (i >= 80) continue;
      o.position.set(f.x, 3, f.z); o.rotation.set(f.bank, -f.a, 0); o.scale.set(4.5, 0.6, 2.2); o.updateMatrix();
      this.fighters[f.team].setMatrixAt(i, o.matrix); cnt[f.team]++;
    }
    for (const t of [0, 1]) { this.fighters[t].count = cnt[t]; this.fighters[t].instanceMatrix.needsUpdate = true; }
  }
}

export function disposeAll(scene, extra = []) {
  const seen = new Set();
  const kill = o => o.traverse(n => {
    if (n.geometry && !seen.has(n.geometry)) { seen.add(n.geometry); n.geometry.dispose(); }
    for (const m of [].concat(n.material || [])) if (!seen.has(m)) { seen.add(m); if (m.map) m.map.dispose(); m.dispose(); }
    if (n.isInstancedMesh) n.dispose();
  });
  kill(scene); extra.forEach(kill);
  if (GEO) { Object.values(GEO).forEach(g => g.dispose()); GEO = null; }
  for (const k in vhCache) { vhCache[k].forEach(g => g.dispose()); delete vhCache[k]; }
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
      // quiet bridge hum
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
