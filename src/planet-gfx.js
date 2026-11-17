// Procedural planets shared by Fleet Command (backdrop) and the campaign planet view.
// makePlanet(renderer, kind, {sun, hi}) bakes a surface map (tA: rgb + gloss) and a cloud/lights/height map (tB) once on the GPU,
// then draws a unit sphere with a cheap textured shader plus an additive atmosphere halo. Scale/position/rotate the meshes yourself.
import * as THREE from 'three';

export const NOISE = `float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++){ s += a * noise(p); p = p * 2.03 + 11.3; a *= .5; } return s; }`;
const BAKE_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const BAKE_DIR = `vec3 dirOf(vec2 uv){ float lon = uv.x * 6.2831853, lat = (uv.y - .5) * 3.14159265; return vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)); }`;
const CRATERS = `float craters(vec3 p, float s){ p *= s; vec3 i = floor(p); float r = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 c = i + vec3(float(x), float(y), float(z)); if (hash(c + 21.) > .55) continue;
    float d = length(p - c - vec3(hash(c), hash(c + 7.3), hash(c + 13.1))) / (.14 + .3 * hash(c + 3.7));
    r += -(1. - smoothstep(0., .9, d)) * .5 + smoothstep(.8, 1., d) * (1. - smoothstep(1., 1.25, d)) * .5; }
  return r; }`;
const HEIGHT = seed => `vec3 ps = p + vec3(${seed}); float h = fbm(ps * 1.9 + fbm(ps * 3.7) * .7); float ice = smoothstep(.80, .9, abs(p.y) + (fbm(p * 9.) - .5) * .22);`;
const CITY = `land * (1. - ice) * smoothstep(.56, .7, fbm(p * 7. + 31.)) * smoothstep(.6, .78, fbm(p * 70.)) * step(h, .64)`;
const ROCK = tint => `float cr = craters(p, 4.) + craters(p, 11.) * .6;
  vec3 col = mix(${tint} * .55, ${tint}, fbm(p * 6.)) * (.8 + cr * .55) * (1. - .4 * smoothstep(.5, .62, fbm(p * 2.5 + 3.)));
  gl_FragColor = vec4(col, 1.);`; // alpha 1 = no sun glint

// seed: noise offset; cl/ct: cloud and light-layer strength; city: GLSL float expr for the light layer (has h, p, land, ice); col: its colour;
// pre: GLSL helpers placed before main(); lit: 1 = the light layer also glows by day (lava, energy lines); atm/rim: atmosphere colour and strength
export const PLANETS = [
  { name: 'earth', seed: '0.', cl: '1.', ct: '1.', city: CITY, atm: [.26, .5, 1.], rim: .85, a: `${HEIGHT('0.')}
    float land = smoothstep(.505, .525, h);
    vec3 sea = mix(vec3(.004, .020, .060), vec3(.012, .085, .13), smoothstep(.40, .505, h));
    float dry = smoothstep(.35, .7, fbm(p * 4.2 + 3.) + (.5 - abs(p.y)) * .35);
    vec3 gnd = mix(vec3(.045, .085, .030), vec3(.30, .22, .12), dry);
    gnd = mix(gnd, vec3(.20, .17, .15), smoothstep(.62, .75, h)) * (.7 + .6 * fbm(p * 22.));
    vec3 col = mix(sea, gnd, land); col = mix(col, vec3(.82, .86, .9), ice);
    gl_FragColor = vec4(col, max(land, ice));` },
  { name: 'desert', seed: '0.', cl: '.25', ct: '.12', city: CITY, atm: [.9, .45, .22], rim: .6, a: `${HEIGHT('0.')}
    float land = smoothstep(.40, .43, h);
    vec3 sand = mix(vec3(.36, .13, .06), vec3(.62, .30, .13), fbm(p * 5.)) * (.7 + .6 * fbm(p * 24.));
    sand = mix(sand, vec3(.20, .08, .05), smoothstep(.6, .72, h));
    vec3 col = mix(vec3(.10, .035, .025), sand, land); col = mix(col, vec3(.8, .62, .55), ice * .6);
    gl_FragColor = vec4(col, land * .6);` },
  { name: 'ice', seed: '0.', cl: '0.', ct: '0.', city: CITY, atm: [.5, .6, .75], rim: .08, a: `${HEIGHT('0.')}
    float cr = smoothstep(.55, .75, fbm(p * 14.)) * .35 + fbm(p * 40.) * .15;
    vec3 col = mix(vec3(.55, .62, .70), vec3(.88, .92, .95), fbm(p * 6.)) * (.8 - cr * .8) + vec3(.05, .09, .14) * smoothstep(.5, .6, fbm(p * 3. + 8.)) * .5;
    gl_FragColor = vec4(col, 0.);` },
  { name: 'temperate', seed: '4.2', cl: '.55', ct: '.35', city: CITY, atm: [.3, .6, .95], rim: .7, a: `${HEIGHT('4.2')}
    float land = smoothstep(.47, .49, h);
    vec3 sea = mix(vec3(.01, .05, .10), vec3(.03, .19, .22), smoothstep(.36, .47, h));
    vec3 gnd = mix(vec3(.05, .14, .04), vec3(.26, .24, .10), smoothstep(.3, .8, fbm(p * 4. + 9.)));
    gnd = mix(gnd, vec3(.28, .25, .22), smoothstep(.66, .78, h)) * (.7 + .6 * fbm(p * 22.));
    vec3 col = mix(sea, gnd, land); col = mix(col, vec3(.85, .9, .92), ice * .9);
    gl_FragColor = vec4(col, max(land, ice));` },
  { name: 'volcanic', seed: '1.7', cl: '0.', ct: '2.', lit: 1, col: [1., .32, .06], atm: [.7, .32, .18], rim: .4,
    city: `(1. - smoothstep(0., .03, abs(fbm(p * 5. + 2.) - .5))) * smoothstep(.42, .58, fbm(p * 2. + 5.))`, a: `${HEIGHT('1.7')}
    vec3 col = mix(vec3(.035, .03, .03), vec3(.20, .14, .11), fbm(p * 6.)) * (.6 + .8 * fbm(p * 20.));
    col = mix(col, vec3(.30, .27, .25), smoothstep(.6, .75, h) * .5);
    gl_FragColor = vec4(col, 1.);` },
  { name: 'iron', seed: '0.', cl: '0.', ct: '2.', lit: 1, col: [1., .16, .08], atm: [.75, .1, .08], rim: .35,
    city: `(1. - smoothstep(0., .05, .5 - max(abs(fract(atan(p.z, p.x) / 6.2832 * 28.) - .5), abs(fract(asin(p.y) / 3.1416 * 14.) - .5)))) * step(.5, fbm(p * 3. + 7.))`, a: `${HEIGHT('0.')}
    vec3 col = vec3(.075, .07, .08) * (.55 + .9 * fbm(p * 18.)) * (.8 + .4 * step(.55, fbm(p * 8.)));
    gl_FragColor = vec4(col, .5);` },
  { name: 'crystal', seed: '9.1', cl: '0.', ct: '.8', lit: .7, col: [.4, .75, 1.], atm: [.55, .45, .95], rim: .55,
    city: `smoothstep(.93, 1., 1. - abs(2. * fbm(p * 3.2 + 9.1) - 1.))`, a: `${HEIGHT('9.1')}
    float r = 1. - abs(2. * fbm(p * 3.2 + 9.1) - 1.); r *= r;
    vec3 col = mix(vec3(.09, .06, .20), vec3(.46, .34, .80), r) * (.75 + .5 * fbm(p * 30.)); col += vec3(.04, .12, .14) * smoothstep(.5, .9, fbm(p * 12.));
    gl_FragColor = vec4(col, r * .8);` },
  { name: 'moon', seed: '0.', cl: '0.', ct: '0.', city: '0.', atm: [.5, .5, .5], rim: 0., pre: CRATERS, a: ROCK('vec3(.62, .60, .57)') },
  { name: 'rock', seed: '0.', cl: '0.', ct: '0.', city: '0.', atm: [.5, .4, .3], rim: 0., pre: CRATERS, a: ROCK('vec3(.50, .38, .27)') },
];

export function makePlanet(renderer, kind, { sun, hi = true } = {}) {
  const K = PLANETS[kind] || PLANETS[0], aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const pw = hi ? 2048 : 1024, rtOpt = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false };
  const tA = new THREE.WebGLRenderTarget(pw, pw / 2, rtOpt), tB = new THREE.WebGLRenderTarget(pw, pw / 2, rtOpt);
  tA.texture.anisotropy = tB.texture.anisotropy = aniso;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), bakeCam = new THREE.Camera();
  const bake = (target, body, pre = '') => {
    quad.material = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: `varying vec2 vUv; ${NOISE} ${BAKE_DIR} ${pre} void main(){ vec3 p = dirOf(vUv); ${body} }`, depthTest: false });
    renderer.setRenderTarget(target); renderer.render(quad, bakeCam); renderer.setRenderTarget(null); quad.material.dispose();
  };
  bake(tA, K.a, K.pre);
  bake(tB, `${HEIGHT(K.seed)}
    vec3 q = p * vec3(1., 1.8, 1.);
    float c = fbm(q * 2.6 + vec3(fbm(q * 3.4 + 4.), fbm(q * 3.4 + 9.), 0.) * 1.5);
    float cl = smoothstep(.47, .72, c) * (.55 + .6 * fbm(p * 17.)) + smoothstep(.6, .8, fbm(q * 7. + 20.)) * .35;
    float land = smoothstep(.505, .525, h);
    float city = ${K.city};
    gl_FragColor = vec4(clamp(cl * ${K.cl}, 0., 1.), city * ${K.ct}, h, 1.);`);
  quad.geometry.dispose();
  const planetU = { tA: { value: tA.texture }, tB: { value: tB.texture }, uSun: { value: sun }, uSunO: { value: new THREE.Vector3() }, uT: { value: 0 }, uAtm: { value: new THREE.Vector3(...K.atm) }, uRim: { value: K.rim },
    uCityCol: { value: new THREE.Vector3(...(K.col || [1., .66, .3])) }, uLit: { value: K.lit || 0 } };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: planetU,
    vertexShader: `varying vec3 vP, vN, vW; varying vec2 vUv; void main(){ vUv = uv; vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tA, tB; uniform vec3 uSun, uSunO, uAtm, uCityCol; uniform float uT, uRim, uLit; varying vec3 vP, vN, vW; varying vec2 vUv;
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
        col += uCityCol * city * (1. - day * (1. - uLit)) * (1. - cl * .85) * 2.4;
        vec3 atm = mix(vec3(1., .42, .16), uAtm, smoothstep(-.02, .4, ndl));
        float rim = pow(1. - ndv, 2.6);
        col = mix(col, atm * (day * .9 + .02), rim * uRim) + uAtm * .07 * day * uRim;
        gl_FragColor = vec4(col * .55, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const halo = new THREE.Mesh(planet.geometry, new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun }, uAtm: { value: planetU.uAtm.value }, uRim: planetU.uRim }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun, uAtm; uniform float uRim; varying vec3 vN, vW; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      float a = pow(smoothstep(0., -.24, dot(n, v)), 2.2), day = smoothstep(-.25, .3, dot(n, uSun));
      gl_FragColor = vec4(mix(vec3(1., .45, .2), uAtm, smoothstep(-.1, .3, dot(n, uSun))), a * day * .45 * uRim); }`,
  }));
  const inv = new THREE.Matrix4();
  return {
    planet, halo, name: K.name,
    /** t = elapsed seconds; call after changing planet.rotation/position. The halo is a separate mesh: copy the planet's transform (scale ×1.03). */
    update(t) {
      planetU.uT.value = t * 0.0004; planet.updateMatrixWorld();
      planetU.uSunO.value.copy(sun).transformDirection(inv.copy(planet.matrixWorld).invert());
    },
    dispose() { tA.dispose(); tB.dispose(); },
  };
}
