// EXPORTS: makeFx(scene) -> { p, burst, smoke, tracer, decal, explode, update, setScale, aimLine, arcChain, smokeCloud, + hyperreal pass:
//   impact(pos, nx,ny,nz, kind 'metal'|'stone'|'flesh'|'shield'|'plasma', tint hex, scale=1): surface impact (sparks + glowing fragments + dust / splash + bullet-hole decal).
//   hit(pos, dx,dy,dz, kind): hit on an actor, (dx,dy,dz) = direction of the shot; kind 'flesh' (organic Vharek splash) | 'metal' (robot sparks) | 'shield'.
//   casing(pos, vel, kind 0 heat cell|1 shotshell|2 brass): ejected casing (instanced, ballistic bounce on the floor y=0, rests, shrinks away).
//   setAmbient(r,g,b): tint for lit smoke/dust (0..1, 1 = untouched). setDepth(tex, near, far): enables soft particles from a scene depth texture (high tier; null = off).
//   setQuality('low'|'medium'|'high'): scales particle/debris counts. stats(): live counts.
//   tracer(a, b, kind, w, life): kind 0 cyan, 1 hostile orange, 2 pale gold (beams), 3 coil slug ion wake (violet-white, thin), 4 arc (violet).
//   aimLine(from, to, k=0..1): sniper laser sight. Call EVERY FRAME while charging (it auto-hides ~.07 s after the last call); k = charge progress.
//   arcChain(points[], life=.3): jagged arc-lightning through Vector3 nodes. Up to 4 live chains, 6 links each.
//   smokeCloud(pos, radius, life=12): grenade smoke volume (flipbook puffs that bloom in, hang, thin out). Fire once at detonation.
//   explode(pos, r, hex): fireball flipbook + white flash + shockwave dust ring (near the floor) + hot debris + sparks + lingering smoke.
//   Sprites are point sprites reading flipbook atlases painted once on canvas from noise (smoke 4x4, fire 4x4); sparks/drops are speed-stretched instanced streaks; debris + casings are
//   instanced meshes (one draw call each). Draw calls: sparks 1, drops 1, smoke 1, fire 1, chunks 1, casings 1, decals 1, rings <= 4, beams as before. Everything on layer 1 except chunks/casings.
// Also: muzzleSheet(style) -> CanvasTexture 4x2 flipbook (frame offsets via t.offset), styles 'ball' | 'pulse' | 'arc' | 'heavy', used by fps-models viewmodel flashes.
import * as THREE from 'three';
import { cv, merge, T } from './fps-world.js';

// ---------- procedural noise + atlases (painted once per page) ----------
const hash3 = (x, y, z) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const sstep = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
function vnoise(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = sstep(x - xi), v = sstep(y - yi), w = sstep(z - zi);
  return lerp(lerp(lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v), lerp(lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w); }
const fbm = (x, y, z, o = 3) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); a *= .5; f *= 2.03; } return s / (1 - .5 ** o); };
let ATL = null;
function atlases() {
  if (ATL) return ATL;
  const C = 4, S = 128, mk = () => { const c = cv(C * S, C * S), g = c.getContext('2d'); return { c, g, img: g.createImageData(C * S, C * S) }; };
  const sm = mk(), fi = mk();
  for (let f = 0; f < C * C; f++) { const t = f / (C * C - 1), cx0 = (f % C) * S, cy0 = (f >> 2) * S, seed = f * .37;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S - .5) * 2, v = (y / S - .5) * 2, d = Math.hypot(u, v), i = ((cy0 + y) * C * S + cx0 + x) * 4;
      // ---- smoke: billowing puff, noise erodes as the frame advances; light from the upper left baked into the grey
      const dens = (uu, vv) => { const dd = Math.hypot(uu, vv), n = fbm(uu * 2.1 + 5 + seed * .1, vv * 2.1 + 9, t * 1.3 + 2, 3), R = .5 + .4 * Math.sqrt(t); return Math.max(0, Math.min(1, (R * (.5 + .95 * n) - dd) / .3)) ** 1.25 * (1 - .45 * t * t); };
      const dn = dens(u, v), dl = dens(u + .1, v + .1), sh = Math.max(.25, Math.min(1.1, .66 + (dn - dl) * 2.2 + (fbm(u * 5, v * 5, 9, 2) - .5) * .35));
      sm.img.data[i] = sm.img.data[i + 1] = sm.img.data[i + 2] = Math.min(255, sh * 235); sm.img.data[i + 3] = dn * 255 * Math.max(0, Math.min(1, (1 - d) * 4));
      // ---- fire: expanding then cooling ball; colour ramp white-yellow -> orange -> red -> dark
      const n2 = fbm(u * 2.4 + 3 + seed * .05, v * 2.4 + 1, t * 1.8 + 7, 3), R2 = .3 + .55 * Math.min(1, t * 2.2), dn2 = Math.max(0, Math.min(1, (R2 * (.6 + .8 * n2) - d) / .28)), Tm = dn2 * (1 - t) ** 1.25 * (.65 + .7 * n2) * 1.5;
      const r = Tm > .85 ? 1 : Tm > .5 ? 1 : Tm > .25 ? .75 + Tm : Tm * 3, gg = Tm > .85 ? .95 : Tm > .5 ? .5 + (Tm - .5) * 1.3 : Tm > .25 ? (Tm - .25) * 2 : 0, bb = Tm > .85 ? .65 : Tm > .6 ? (Tm - .6) * 1.2 : Tm > .35 ? .03 : 0;
      fi.img.data[i] = Math.min(255, r * 255); fi.img.data[i + 1] = Math.min(255, gg * 255); fi.img.data[i + 2] = Math.min(255, bb * 255); fi.img.data[i + 3] = Math.min(255, Tm * 3.2 * 255) * Math.max(0, Math.min(1, (1 - d) * 4)); } }
  const tex = o => { o.g.putImageData(o.img, 0, 0); const t = new THREE.CanvasTexture(o.c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  // decals: 2x2 cells (0 metal puncture, 1 concrete chip, 2 plasma scorch, 3 fragment scar)
  const dc = cv(512, 512), dg = dc.getContext('2d'), rnd = Math.random;
  const cell = (i, fn) => { dg.save(); dg.translate((i % 2) * 256 + 128, (i >> 1) * 256 + 128); dg.beginPath(); dg.rect(-128, -128, 256, 256); dg.clip(); fn(); dg.restore(); };
  const rg = (r0, r1, stops) => { const g = dg.createRadialGradient(0, 0, r0, 0, 0, r1); for (const [o, c] of stops) g.addColorStop(o, c); return g; };
  cell(0, () => { dg.fillStyle = rg(0, 120, [[0, 'rgba(0,0,0,.9)'], [.25, 'rgba(8,6,5,.6)'], [.6, 'rgba(10,8,6,.22)'], [1, 'rgba(0,0,0,0)']]); dg.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + rnd() * .3, l = 26 + rnd() * 50; dg.strokeStyle = `rgba(0,0,0,${.18 + rnd() * .25})`; dg.lineWidth = 1 + rnd() * 2.2; dg.beginPath(); dg.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); dg.lineTo(Math.cos(a) * l, Math.sin(a) * l); dg.stroke(); }
    dg.strokeStyle = 'rgba(150,150,155,.55)'; dg.lineWidth = 3; dg.beginPath(); dg.arc(-1.5, -1.5, 13, 3.4, 5.4); dg.stroke(); dg.fillStyle = '#020202'; dg.beginPath(); dg.arc(0, 0, 10, 0, 7); dg.fill(); dg.strokeStyle = 'rgba(40,36,32,.8)'; dg.lineWidth = 3; dg.beginPath(); dg.arc(0, 0, 11, 0, 7); dg.stroke(); });
  cell(1, () => { dg.fillStyle = rg(0, 120, [[0, 'rgba(18,16,14,.85)'], [.22, 'rgba(60,56,50,.55)'], [.5, 'rgba(150,146,138,.28)'], [1, 'rgba(150,146,138,0)']]); dg.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, r = 12 + rnd() * 70; dg.fillStyle = `rgba(${170 + rnd() * 50 | 0},${166 + rnd() * 40 | 0},${158 + rnd() * 40 | 0},${.12 + rnd() * .3})`; dg.beginPath(); dg.arc(Math.cos(a) * r, Math.sin(a) * r, 1.5 + rnd() * 5, 0, 7); dg.fill(); }
    dg.fillStyle = 'rgba(0,0,0,.9)'; dg.beginPath(); dg.ellipse(0, 0, 9, 8, rnd() * 3, 0, 7); dg.fill(); });
  cell(2, () => { dg.fillStyle = rg(0, 125, [[0, 'rgba(0,0,0,.95)'], [.3, 'rgba(14,9,6,.75)'], [.7, 'rgba(10,8,6,.25)'], [1, 'rgba(0,0,0,0)']]); dg.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, l = 28 + rnd() * 44; dg.strokeStyle = 'rgba(0,0,0,.3)'; dg.lineWidth = 1 + rnd() * 2; dg.beginPath(); dg.moveTo(Math.cos(a) * 16, Math.sin(a) * 16); dg.lineTo(Math.cos(a) * l, Math.sin(a) * l); dg.stroke(); } dg.fillStyle = 'rgba(70,60,54,.6)'; dg.beginPath(); dg.arc(0, 0, 8, 0, 7); dg.fill(); });
  cell(3, () => { dg.fillStyle = rg(0, 120, [[0, 'rgba(0,0,0,.8)'], [.3, 'rgba(12,10,8,.55)'], [.75, 'rgba(12,10,8,.15)'], [1, 'rgba(0,0,0,0)']]); dg.fillRect(-128, -128, 256, 256); for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, r = 6 + rnd() * 60; dg.fillStyle = 'rgba(0,0,0,.65)'; dg.beginPath(); dg.arc(Math.cos(a) * r, Math.sin(a) * r, .8 + rnd() * 3, 0, 7); dg.fill(); } });
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace;
  // ring for the shockwave (soft torus profile)
  const rc = cv(128, 128), rgx = rc.getContext('2d'), rr = rgx.createRadialGradient(64, 64, 20, 64, 64, 62); rr.addColorStop(0, 'rgba(255,255,255,0)'); rr.addColorStop(.7, 'rgba(255,255,255,.5)'); rr.addColorStop(.88, 'rgba(255,255,255,.85)'); rr.addColorStop(1, 'rgba(255,255,255,0)'); rgx.fillStyle = rr; rgx.fillRect(0, 0, 128, 128);
  return ATL = { smoke: tex(sm), fire: tex(fi), decal: dt, ring: new THREE.CanvasTexture(rc) };
}

// muzzle flash flipbook: 4x2 frames of 128 px; offsets picked per shot. style: ball | pulse | arc | heavy
export function muzzleSheet(style = 'ball') {
  const c = cv(512, 256), g = c.getContext('2d'), rnd = Math.random;
  for (let f = 0; f < 8; f++) { const ox = (f % 4) * 128 + 64, oy = (f >> 2) * 128 + 64; g.save(); g.beginPath(); g.rect(ox - 64, oy - 64, 128, 128); g.clip(); g.translate(ox, oy); g.rotate(rnd() * 6.283);
    const rad = (r, st) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, col] of st) q.addColorStop(o, col); return q; };
    if (style === 'ball' || style === 'heavy') { const big = style === 'heavy' ? 1.35 : 1;
      g.fillStyle = rad(60 * big, [[0, 'rgba(255,255,255,1)'], [.2, 'rgba(255,238,190,.85)'], [.5, 'rgba(255,170,70,.35)'], [1, 'rgba(255,110,30,0)']]); g.fillRect(-64, -64, 128, 128);
      const n = 5 + (rnd() * 4 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd() * .6, l = (28 + rnd() * 34) * big, w = .07 + rnd() * .12; const sg = g.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l); sg.addColorStop(0, 'rgba(255,255,255,.95)'); sg.addColorStop(.5, 'rgba(255,215,150,.5)'); sg.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = sg;
        g.beginPath(); g.moveTo(Math.cos(a - w) * 6, Math.sin(a - w) * 6); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + w) * 6, Math.sin(a + w) * 6); g.fill(); }
      if (style === 'heavy') for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, r = rnd() * 26; g.fillStyle = rad(18 + rnd() * 16, [[0, 'rgba(255,200,110,.7)'], [1, 'rgba(255,90,20,0)']]); g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.fillRect(-40, -40, 80, 80); g.restore(); }
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,230,170,.9)'; g.beginPath(); g.arc((rnd() - .5) * 90, (rnd() - .5) * 90, .8 + rnd() * 1.4, 0, 7); g.fill(); } }
    else if (style === 'pulse') { g.fillStyle = rad(46, [[0, 'rgba(255,255,255,1)'], [.14, 'rgba(210,240,255,.95)'], [.4, 'rgba(110,190,255,.4)'], [1, 'rgba(70,140,255,0)']]); g.fillRect(-64, -64, 128, 128);
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2 + (rnd() - .5) * .12); const l = 40 + rnd() * 22, sg = g.createLinearGradient(0, 0, l, 0); sg.addColorStop(0, 'rgba(255,255,255,.95)'); sg.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = sg; g.fillRect(2, -1.6, l, 3.2); }
      g.strokeStyle = 'rgba(190,230,255,.5)'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 18 + rnd() * 8, 0, 7); g.stroke(); }
    else { g.fillStyle = rad(50, [[0, 'rgba(255,255,255,1)'], [.16, 'rgba(230,215,255,.9)'], [.45, 'rgba(150,110,255,.38)'], [1, 'rgba(90,60,255,0)']]); g.fillRect(-64, -64, 128, 128);
      for (let k = 0; k < 7; k++) { let a = rnd() * 6.283, x = 0, y = 0; g.strokeStyle = `rgba(${200 + rnd() * 55 | 0},${190 + rnd() * 50 | 0},255,${.6 + rnd() * .4})`; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(0, 0); for (let s = 0; s < 6; s++) { a += (rnd() - .5) * 1.3; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); } g.stroke(); } }
    g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(.25, .5); return t;
}

// ---------- flipbook point sprites ----------
const SVS = `attribute float size;attribute vec4 pc;attribute vec3 fa;varying vec4 vC;varying vec3 vFa;varying float vZ;uniform float uScale;
void main(){vC=pc;vFa=fa;vec4 mv=modelViewMatrix*vec4(position,1.);vZ=-mv.z;gl_PointSize=min(size*uScale/max(.1,vZ),1500.);gl_Position=projectionMatrix*mv;}`;
const SFS = `uniform sampler2D map;uniform sampler2D tDepth;uniform vec2 uRes;uniform vec2 uNF;uniform vec3 uAmb;uniform float uN;varying vec4 vC;varying vec3 vFa;varying float vZ;
vec4 cellAt(float f,vec2 p){f=clamp(f,0.,uN-1.);float r=floor(f/4.),c=f-r*4.;return texture2D(map,vec2((c+p.x)/4.,1.-(r+p.y)/4.));}
void main(){vec2 p=gl_PointCoord-.5;float cs=cos(vFa.y),sn=sin(vFa.y);p=vec2(cs*p.x-sn*p.y,sn*p.x+cs*p.y);if(dot(p,p)>.25)discard;p+=.5;
 float f0=floor(vFa.x);vec4 t=mix(cellAt(f0,p),cellAt(f0+1.,p),vFa.x-f0);float a=vC.a*t.a;
 #ifdef SOFT
 float d=texture2D(tDepth,gl_FragCoord.xy/uRes).x;float sz=(uNF.x*uNF.y)/((uNF.y-uNF.x)*d-uNF.y);a*=clamp((-sz-vZ)/max(.15,vFa.z)+.15,0.,1.);
 #endif
 a*=clamp((vZ-.2)/.5,0.,1.);
 #if ADD
 gl_FragColor=vec4(vC.rgb*t.rgb,a);
 #else
 gl_FragColor=vec4(vC.rgb*t.rgb*uAmb,a);
 #endif
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
function sprites(scene, N, tex, additive, uniforms) {
  const pos = new Float32Array(N * 3), pc = new Float32Array(N * 4), size = new Float32Array(N), fa = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), grav = new Float32Array(N),
    s0 = new Float32Array(N), s1 = new Float32Array(N), a0 = new Float32Array(N), drag = new Float32Array(N), fr0 = new Float32Array(N), span = new Float32Array(N), spin = new Float32Array(N); pos.fill(-999); let pi = 0, live = 0;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('pc', new THREE.BufferAttribute(pc, 4)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1)); geo.setAttribute('fa', new THREE.BufferAttribute(fa, 3));
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, uScale: uniforms.uScale, tDepth: uniforms.tDepth, uRes: uniforms.uRes, uNF: uniforms.uNF, uAmb: uniforms.uAmb, uN: { value: 16 } }, defines: { ADD: additive ? 1 : 0 }, vertexShader: SVS, fragmentShader: SFS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = additive ? 4 : 2; scene.add(pts);
  const c = new THREE.Color();
  return {
    mat, get live() { return live; },
    // add(x,y,z, vx,vy,vz, life, hex, gravity, size0, size1, alpha, drag, k = colour gain, frame0 (0..15), frames traversed over the life, rot0, spin, softRadius)
    add(x, y, z, vx, vy, vz, lf, hex, g, sa, sb, alpha, dr = 0, k = 1.6, f0 = 0, sp = 15, rot = Math.random() * 6.28, spn = (Math.random() - .5) * .8, soft = 0) {
      const i = pi, j = i * 3; pi = (pi + 1) % N; pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; life[i] = max[i] = lf; grav[i] = g; s0[i] = sa; s1[i] = sb; a0[i] = alpha; drag[i] = dr; fr0[i] = f0; span[i] = sp; spin[i] = spn;
      c.set(hex); pc[i * 4] = c.r * k; pc[i * 4 + 1] = c.g * k; pc[i * 4 + 2] = c.b * k; pc[i * 4 + 3] = alpha; size[i] = sa; fa[i * 3] = f0; fa[i * 3 + 1] = rot; fa[i * 3 + 2] = soft || Math.max(sa, sb) * .5; },
    update(dt) { live = 0;
      for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; const k = i * 3; life[i] -= dt;
        if (life[i] <= 0) { pos[k + 1] = -999; continue; } live++;
        if (drag[i]) { const f = Math.exp(-drag[i] * dt); vel[k] *= f; vel[k + 1] *= f; vel[k + 2] *= f; }
        vel[k + 1] -= grav[i] * dt; pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt; if (pos[k + 1] < .03 && vel[k + 1] < 0) { pos[k + 1] = .03; vel[k + 1] *= -.2; }
        const f = life[i] / max[i], age = 1 - f; size[i] = s1[i] + (s0[i] - s1[i]) * f; fa[k] = fr0[i] + age * span[i]; fa[k + 1] += spin[i] * dt;
        pc[i * 4 + 3] = a0[i] * (additive ? f : Math.min(1, f * 1.6) * Math.min(1, age * 6 + .15)); }
      geo.attributes.position.needsUpdate = geo.attributes.pc.needsUpdate = geo.attributes.size.needsUpdate = geo.attributes.fa.needsUpdate = true; },
  };
}

// ---------- instanced speed-stretched streaks (sparks, blood drops) ----------
const KVS = `attribute vec3 ip;attribute vec3 iv;attribute vec4 ic;attribute float is;varying vec4 vC;varying vec2 vU;uniform float uK;
void main(){vec4 a=modelViewMatrix*vec4(ip,1.);vec3 vv=mat3(modelViewMatrix)*iv;float sp=length(vv);vec3 dir=sp>1e-3?vv/sp:vec3(0.,1.,0.);float len=max(is,sp*uK);
 vec3 side=cross(dir,vec3(0.,0.,1.));float sl=length(side);side=sl>1e-3?side/sl:vec3(1.,0.,0.);
 vec3 P=a.xyz-dir*(position.y+.5)*len+side*position.x*is;gl_Position=projectionMatrix*vec4(P,1.);vU=position.xy+.5;vC=ic;}`;
const KFS = `varying vec4 vC;varying vec2 vU;void main(){float cr=pow(max(0.,1.-abs(vU.x*2.-1.)),1.4),al=smoothstep(0.,.75,1.-vU.y)*(1.-smoothstep(.9,1.,1.-vU.y));float a=cr*al*vC.a;
 vec3 col=mix(vC.rgb,vec3(1.,.95,.8)*max(vC.r,max(vC.g,vC.b)),ADDK*pow(1.-vU.y,3.));gl_FragColor=vec4(col,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
function streaks(scene, N, additive) {
  const base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const ip = new Float32Array(N * 3).fill(-999), iv = new Float32Array(N * 3), ic = new Float32Array(N * 4), is = new Float32Array(N), life = new Float32Array(N), max = new Float32Array(N), grav = new Float32Array(N), a0 = new Float32Array(N);
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 3)); g.setAttribute('iv', new THREE.InstancedBufferAttribute(iv, 3)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 4)); g.setAttribute('is', new THREE.InstancedBufferAttribute(is, 1)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({ uniforms: { uK: { value: .028 } }, defines: { ADDK: additive ? '.8' : '0.' }, vertexShader: KVS, fragmentShader: KFS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.layers.set(1); o.renderOrder = additive ? 4 : 3; scene.add(o); let pi = 0, live = 0; const c = new THREE.Color();
  return {
    get live() { return live; },
    add(x, y, z, vx, vy, vz, lf, hex, gr, sz, alpha = 1, k = 1) { const i = pi, j = i * 3; pi = (pi + 1) % N; ip[j] = x; ip[j + 1] = y; ip[j + 2] = z; iv[j] = vx; iv[j + 1] = vy; iv[j + 2] = vz; life[i] = max[i] = lf; grav[i] = gr; a0[i] = alpha; is[i] = sz; c.set(hex); ic[i * 4] = c.r * k; ic[i * 4 + 1] = c.g * k; ic[i * 4 + 2] = c.b * k; ic[i * 4 + 3] = alpha; },
    update(dt) { live = 0;
      for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; const k = i * 3; life[i] -= dt; if (life[i] <= 0) { ip[k + 1] = -999; ic[i * 4 + 3] = 0; continue; } live++;
        iv[k + 1] -= grav[i] * dt; ip[k] += iv[k] * dt; ip[k + 1] += iv[k + 1] * dt; ip[k + 2] += iv[k + 2] * dt;
        if (ip[k + 1] < .02) { ip[k + 1] = .02; iv[k + 1] *= -.38; iv[k] *= .6; iv[k + 2] *= .6; }
        ic[i * 4 + 3] = a0[i] * Math.min(1, life[i] / max[i] * 2.2); }
      g.attributes.ip.needsUpdate = g.attributes.iv.needsUpdate = g.attributes.ic.needsUpdate = true; },
  };
}

// ---------- instanced rigid chunks: debris / glowing fragments / casings ----------
function chunks(scene, N, geo, life0) {
  const mat = new THREE.MeshStandardMaterial({ roughness: .55, metalness: .6 }), heat = new Float32Array(N);
  geo.setAttribute('heat', new THREE.InstancedBufferAttribute(heat, 1));
  mat.onBeforeCompile = sh => { sh.vertexShader = 'attribute float heat;varying float vHeat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat=heat;'); sh.fragmentShader = 'varying float vHeat;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(vec3(1.,.28,.05),vec3(1.,.8,.4),vHeat*vHeat)*vHeat*2.6;'); };
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.count = N; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.castShadow = false; mesh.receiveShadow = false;
  const px = new Float32Array(N * 3), v = new Float32Array(N * 3), rot = new Float32Array(N * 3), w = new Float32Array(N * 3), sc = new Float32Array(N * 3), age = new Float32Array(N), max = new Float32Array(N).fill(0), cool = new Float32Array(N), rest = new Uint8Array(N);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) mesh.setMatrixAt(i, zero); mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(mesh); // instanceColor up front: creating it on the first add() recompiles the shader mid-fight
  const o = new THREE.Object3D(), col = new THREE.Color(); let pi = 0, liveN = 0;
  return { mesh, get live() { return liveN; },
    add(x, y, z, vx, vy, vz, hex, sx, sy, sz, lf, hot = 0, spin = 14) { const i = pi; pi = (pi + 1) % N; px.set([x, y, z], i * 3); v.set([vx, vy, vz], i * 3); rot.set([Math.random() * 6, Math.random() * 6, Math.random() * 6], i * 3); w.set([(Math.random() - .5) * spin, (Math.random() - .5) * spin, (Math.random() - .5) * spin], i * 3); sc.set([sx, sy, sz], i * 3);
      age[i] = 0; max[i] = lf || life0; heat[i] = hot; cool[i] = hot ? 1.1 + Math.random() * .8 : 1; rest[i] = 0; mesh.setColorAt(i, col.set(hex)); mesh.instanceColor.needsUpdate = true; },
    update(dt) { liveN = 0; let any = false;
      for (let i = 0; i < N; i++) { if (max[i] <= 0) continue; age[i] += dt; const k = i * 3; if (age[i] >= max[i]) { max[i] = 0; mesh.setMatrixAt(i, zero); heat[i] = 0; any = true; continue; } liveN++; any = true;
        if (!rest[i]) { v[k + 1] -= 9.8 * dt; px[k] += v[k] * dt; px[k + 1] += v[k + 1] * dt; px[k + 2] += v[k + 2] * dt; rot[k] += w[k] * dt; rot[k + 1] += w[k + 1] * dt; rot[k + 2] += w[k + 2] * dt; const fl = Math.min(sc[k + 1], sc[k]) * .5 + .005;
          if (px[k + 1] < fl) { px[k + 1] = fl; if (Math.abs(v[k + 1]) < .8) { rest[i] = 1; w[k] = w[k + 1] = w[k + 2] = 0; rot[k] = 0; rot[k + 2] = Math.PI / 2 * (sc[k] < sc[k + 1] ? 1 : 0); } else { v[k + 1] *= -.38; v[k] *= .62; v[k + 2] *= .62; w[k] *= .6; w[k + 1] *= .6; w[k + 2] *= .6; } } }
        const f = age[i] / max[i], s = f > .82 ? (1 - f) / .18 : 1; if (heat[i] > 0) heat[i] = Math.max(0, heat[i] - dt / cool[i]);
        o.position.set(px[k], px[k + 1], px[k + 2]); o.rotation.set(rot[k], rot[k + 1], rot[k + 2]); o.scale.set(sc[k] * s, sc[k + 1] * s, sc[k + 2] * s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
      if (any) { mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.heat.needsUpdate = true; } },
  };
}

export function makeFx(scene) {
  const A = atlases(), Q = { n: 1, name: 'high' };
  const U = { uScale: { value: 500 }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1280, 720) }, uNF: { value: new THREE.Vector2(.08, 400) }, uAmb: { value: new THREE.Vector3(1, 1, 1) } };
  const smokeP = sprites(scene, 1100, A.smoke, false, U), fireP = sprites(scene, 220, A.fire, true, U);
  const sparks = streaks(scene, 1300, true), drops = streaks(scene, 300, false);
  const dbg = chunks(scene, 160, new THREE.BoxGeometry(1, 1, 1), 4), cas = chunks(scene, 96, new THREE.CylinderGeometry(.5, .5, 1, 7), 8);
  const rnd = Math.random, hot = [0xfff2c0, 0xffd27a, 0xffb040];
  // legacy particle: a tiny additive spark / dot
  const p = (x, y, z, vx, vy, vz, life, hex, grav = 9, sz = .06) => sparks.add(x, y, z, vx, vy, vz, life, hex, grav, sz * .8, 1, 1.4);
  function burst(pos, n, hex, speed = 4, life = .4, nx = 0, ny = 0, nz = 0, grav = 9) { n = Math.ceil(n * (.5 + .5 * Q.n)); for (let i = 0; i < n; i++) sparks.add(pos.x, pos.y, pos.z, (rnd() - .5) * speed + nx * speed * .6, (rnd() - .5) * speed + ny * speed * .6, (rnd() - .5) * speed + nz * speed * .6, life * (.5 + rnd()), hex, grav, .012 + rnd() * .014, 1, 1.6); }
  // grey puff that rises, spreads and fades (flipbook billow, tinted by the scene ambient)
  const smoke = (x, y, z, vx, vy, vz, life = 1.2, sz = .5, alpha = .3, shade = 0x8a8a8a) => smokeP.add(x, y, z, vx, vy, vz, life, shade, -.5, sz * .4, sz * 1.6, alpha * 1.5, 1.5, 1, rnd() * 4 | 0, 9);
  const fire = (x, y, z, vx, vy, vz, life, s0, s1, hex = 0xffffff, alpha = 1, f0 = 0, span = 14) => fireP.add(x, y, z, vx, vy, vz, life, hex, 0, s0, s1, alpha, 1.2, 1.5, f0, span);
  // beams: two crossed quads with a soft-edged gradient, additive
  const beamT = (() => { const c = cv(64, 8), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(.65, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 8); return new THREE.CanvasTexture(c); })();
  const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), tg = merge([[q, null], [q, T(0, 0, 0, 0, 0, Math.PI / 2)]]);
  const tm = [0x8fe8ff, 0xff6a40, 0xfff0b0, 0xc8c0ff, 0xa070ff].map((h, i) => new THREE.MeshBasicMaterial({ map: beamT, color: new THREE.Color(h).multiplyScalar(i > 2 ? 1.7 : 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const tr = []; for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(tg, tm[0]); m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 3; scene.add(m); tr.push({ m, life: 0, max: 1, w: 1 }); } let ti = 0;
  function tracer(a, b, kind, w = .03, life = .07) { const t = tr[ti]; ti = (ti + 1) % tr.length; t.m.material = tm[kind]; t.m.position.copy(a); t.m.lookAt(b); const W = w * 4; t.m.scale.set(W, W, a.distanceTo(b)); t.m.visible = true; t.life = t.max = life; t.w = W; }
  // bullet-hole / scorch decals: one instanced mesh, atlas cell per instance (0 metal puncture, 1 concrete chip, 2 plasma scorch, 3 fragment scar)
  const DN = 160, dgeo = new THREE.PlaneGeometry(.5, .5), dcell = new Float32Array(DN * 2); dgeo.setAttribute('dcell', new THREE.InstancedBufferAttribute(dcell, 2));
  const dmat = new THREE.MeshBasicMaterial({ map: A.decal, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  dmat.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec2 dcell;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vMapUv*.5+dcell;'); };
  const dm = new THREE.InstancedMesh(dgeo, dmat, DN); dm.frustumCulled = false; dm.count = 0; dm.layers.set(1); scene.add(dm); let di = 0; const dd = new THREE.Object3D(), zv = new THREE.Vector3(0, 0, 1), nv = new THREE.Vector3();
  function decal(pos, nx, ny, nz, s = 1, kind = 2) { dd.position.set(pos.x + nx * .012, pos.y + ny * .012, pos.z + nz * .012); dd.quaternion.setFromUnitVectors(zv, nv.set(nx, ny, nz)); dd.rotateZ(rnd() * 6); dd.scale.setScalar((.6 + rnd() * .7) * s); dd.updateMatrix(); dm.setMatrixAt(di, dd.matrix);
    dcell[di * 2] = (kind % 2) * .5; dcell[di * 2 + 1] = kind >> 1 ? 0 : .5; di = (di + 1) % DN; dm.count = Math.min(DN, dm.count + 1); dm.instanceMatrix.needsUpdate = true; dgeo.attributes.dcell.needsUpdate = true; }
  // shockwave rings (flat, normal blend, on layer 1)
  const rm = [], rg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: A.ring, color: 0xc8bfae, transparent: true, depthWrite: false, fog: false, opacity: 0 })); m.visible = false; m.layers.set(1); m.renderOrder = 2; scene.add(m); rm.push({ m, life: 0, max: .5, r: 1 }); } let ri = 0;
  const base = new THREE.Vector3(), tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
  const basis = (nx, ny, nz) => { base.set(nx, ny, nz); tv.set(Math.abs(ny) > .9 ? 1 : 0, Math.abs(ny) > .9 ? 0 : 1, 0).cross(base).normalize(); tv2.crossVectors(base, tv); };
  // ---- surface impacts
  function impact(pos, nx, ny, nz, kind = 'metal', tint = 0xffc060, s = 1) { const n = Q.n; basis(nx, ny, nz);
    const spray = (cnt, sp, hex, life, sz, grav = 9) => { for (let i = 0; i < cnt; i++) { const a = rnd() * 6.283, r = rnd() * rnd(), sv = sp * (.35 + rnd() * .9); sparks.add(pos.x, pos.y, pos.z, (nx * (.5 + rnd() * .8) + tv.x * Math.cos(a) * r + tv2.x * Math.sin(a) * r) * sv, (ny * (.5 + rnd() * .8) + tv.y * Math.cos(a) * r + tv2.y * Math.sin(a) * r) * sv, (nz * (.5 + rnd() * .8) + tv.z * Math.cos(a) * r + tv2.z * Math.sin(a) * r) * sv, life * (.5 + rnd()), hex, grav, sz * (.6 + rnd() * .8), 1, 1.5); } };
    const puff = (cnt, hex, sz, al, up = .5, life = 1) => { for (let i = 0; i < cnt; i++) smokeP.add(pos.x + nx * .05, pos.y + ny * .05, pos.z + nz * .05, nx * (.4 + rnd() * .8) + (rnd() - .5) * .8, ny * .5 + up * (.4 + rnd()) + (rnd() - .5) * .4, nz * (.4 + rnd() * .8) + (rnd() - .5) * .8, life * (.7 + rnd() * .6), hex, -.2, sz * .4, sz * 1.5, al, 2.2, 1, rnd() * 5 | 0, 7); };
    const chip = (cnt, hex, hot0 = 0, sc = .02, sp = 3) => { for (let i = 0; i < cnt; i++) { const sv = sp * (.4 + rnd()); dbg.add(pos.x, pos.y, pos.z, (nx + (rnd() - .5) * 1.4) * sv, (ny + (rnd() - .5) * 1.4) * sv + .5, (nz + (rnd() - .5) * 1.4) * sv, hex, sc * (.6 + rnd()), sc * (.4 + rnd() * .6), sc * (.6 + rnd()), 1.8 + rnd() * 1.6, hot0 ? 1 : 0); } };
    if (kind === 'metal') { spray(Math.ceil(11 * n * s), 5.2, 0xffcf70, .38, .016); chip(Math.ceil(2 * n), 0x6a6e74, 1, .012, 3); fire(pos.x + nx * .04, pos.y + ny * .04, pos.z + nz * .04, 0, 0, 0, .09, .22 * s, .38 * s, 0xffd8a0, .9, 0, 6); puff(1, 0x6a6a6c, .3 * s, .22, .6, .7); decal(pos, nx, ny, nz, .55 * s, 0); }
    else if (kind === 'stone') { puff(Math.ceil(2 * n), 0xa59d90, .55 * s, .34, .3, 1.1); chip(Math.ceil(5 * n), 0x7d776e, 0, .022, 3.2); spray(Math.ceil(3 * n), 3, 0xffd890, .2, .012); decal(pos, nx, ny, nz, .65 * s, 1); }
    else if (kind === 'plasma') { const c = new THREE.Color(tint); spray(Math.ceil(9 * n), 4.2, c.getHex(), .3, .017); fire(pos.x + nx * .05, pos.y + ny * .05, pos.z + nz * .05, 0, 0, 0, .14, .5 * s, .85 * s, tint, .9, 0, 8); puff(1, 0x55514e, .45 * s, .2, .5, .8); chip(Math.ceil(2 * n), 0x303236, 1, .012, 2.5); decal(pos, nx, ny, nz, 1.5 * s, 2); }
    else if (kind === 'shield') { spray(Math.ceil(8 * n), 3.5, 0x7fe8ff, .3, .014, 2); fire(pos.x, pos.y, pos.z, 0, 0, 0, .1, .3, .5, 0x7fe8ff, .8, 0, 6); }
    else hit(pos, -nx, -ny, -nz, 'flesh'); }
  // ---- hit on an actor: organic Vharek splash / robot sparks / shield flash. (dx,dy,dz) = shot direction
  function hit(pos, dx, dy, dz, kind = 'flesh') { const n = Q.n;
    if (kind === 'metal') { for (let i = 0; i < 10 * n; i++) sparks.add(pos.x, pos.y, pos.z, (-dx * .5 + (rnd() - .5) * 1.4) * 5, (-dy * .5 + (rnd() - .5) * 1.4) * 5 + 1, (-dz * .5 + (rnd() - .5) * 1.4) * 5, .25 + rnd() * .3, 0xffc060, 9, .015, 1, 1.5); return; }
    if (kind === 'shield') { burst(pos, 7, 0x7fe8ff, 3, .3); return; }
    for (let i = 0; i < Math.ceil(9 * n); i++) { const sv = 2 + rnd() * 4; drops.add(pos.x, pos.y, pos.z, (dx * .8 + (rnd() - .5) * 1.4) * sv, (dy * .8 + (rnd() - .5) * 1.4) * sv + .8, (dz * .8 + (rnd() - .5) * 1.4) * sv, .45 + rnd() * .4, i & 1 ? 0x8a1020 : 0x5a0a18, 9, .016 + rnd() * .012, .95, 1); }
    for (let i = 0; i < Math.ceil(2 * n); i++) smokeP.add(pos.x, pos.y, pos.z, dx * .8 + (rnd() - .5) * .5, .3 + rnd() * .3, dz * .8 + (rnd() - .5) * .5, .5 + rnd() * .3, 0x7a1a2a, 0, .12, .42, .42, 3, 1, rnd() * 5 | 0, 5); }
  // ---- casings
  function casing(pos, vel, kind = 0) { const c = [0x34383e, 0xb4261c, 0xb08a36][kind] || 0x34383e, L = [.028, .042, .03][kind], R = [.0055, .0085, .0056][kind]; if (Q.n < .5 && rnd() < .5) return; cas.add(pos.x, pos.y, pos.z, vel.x, vel.y, vel.z, c, R * 2, L, R * 2, 7 + rnd() * 3, kind === 0 ? 1 : 0, 26); }
  // ---- explosions
  function explode(pos, r, hex) { const n = Q.n, c = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), .45).getHex(), low = pos.y < Math.max(1.6, r * .9);
    fire(pos.x, pos.y + r * .1, pos.z, 0, r * .5, 0, .62, r * 1.7, r * 3.3, c, 1, 0, 15);
    for (let i = 0; i < Math.ceil(6 * n); i++) fire(pos.x + (rnd() - .5) * r * .8, pos.y + rnd() * r * .5, pos.z + (rnd() - .5) * r * .8, (rnd() - .5) * r * 1.6, rnd() * r * 1.4, (rnd() - .5) * r * 1.6, .45 + rnd() * .3, r * .8, r * 1.9, c, .9, rnd() * 3 | 0, 14);
    fireP.add(pos.x, pos.y, pos.z, 0, 0, 0, .1, 0xffffff, 0, r * 2.5, r * 4.6, 1, 0, 1.8, 0, 3, 0, 0);
    for (let i = 0; i < Math.ceil(46 * n); i++) { const a = rnd() * 6.283, e = rnd() * 1.4 - .1, sv = r * (2 + rnd() * 3.2); sparks.add(pos.x, pos.y, pos.z, Math.cos(a) * Math.cos(e) * sv, Math.sin(e) * sv + 2, Math.sin(a) * Math.cos(e) * sv, .5 + rnd() * .7, hot[i % 3], 8, .02 + rnd() * .02, 1, 1.7); }
    for (let i = 0; i < Math.ceil(16 * n); i++) { const a = rnd() * 6.283, e = .3 + rnd() * 1.1, sv = r * (1.6 + rnd() * 2.2), hotn = i % 3 === 0; dbg.add(pos.x, pos.y, pos.z, Math.cos(a) * Math.cos(e) * sv, Math.sin(e) * sv + 1, Math.sin(a) * Math.cos(e) * sv, hotn ? 0x5a4838 : 0x3a3c40, .035 + rnd() * .06, .02 + rnd() * .04, .03 + rnd() * .06, 3 + rnd() * 3, hotn ? 1 : 0, 12); }
    for (let i = 0; i < Math.ceil(9 * n); i++) smokeP.add(pos.x + (rnd() - .5) * r * .7, pos.y + rnd() * r * .5, pos.z + (rnd() - .5) * r * .7, (rnd() - .5) * r * .5, .7 + rnd() * 1.4, (rnd() - .5) * r * .5, 2.4 + rnd() * 2.4, i & 1 ? 0x3a3836 : 0x514d4a, -.3, r * .9, r * 2.3, .5, 1.1, 1, rnd() * 3 | 0, 9);
    if (low) { const g = rm[ri]; ri = (ri + 1) % rm.length; g.m.position.set(pos.x, .06, pos.z); g.m.visible = true; g.life = g.max = .55; g.r = r;
      for (let i = 0; i < Math.ceil(14 * n); i++) { const a = i / (14 * n) * 6.283 + rnd() * .4, sv = r * (2.6 + rnd() * 1.4); smokeP.add(pos.x + Math.cos(a) * r * .4, .25, pos.z + Math.sin(a) * r * .4, Math.cos(a) * sv, .3 + rnd() * .5, Math.sin(a) * sv, .8 + rnd() * .5, 0x9b9488, 0, r * .5, r * 1.5, .34, 3.2, 1, rnd() * 5 | 0, 9); }
      decal(pos.y < .6 ? pos : tv.set(pos.x, .02, pos.z), 0, 1, 0, Math.max(1.5, r * 1.2), 3); } }
  // sniper aim line: +Z-forward beam (geometry z in 0..1), additive red, pooled per call
  const fwd = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), alG = merge([[fwd, null], [fwd, T(0, 0, 0, 0, 0, Math.PI / 2)]]);
  const al = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(alG, new THREE.MeshBasicMaterial({ map: beamT, color: 0xff2010, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 3; scene.add(m); al.push({ m, life: 0 }); } let ai = 0;
  function aimLine(a, b, k = 0) { let t = al.find(o => o.life > 0 && o.m.position.distanceToSquared(a) < .36); if (!t) { t = al[ai]; ai = (ai + 1) % al.length; } /* reuse the slot of the same shooter */ t.m.position.copy(a); t.m.lookAt(b); const w = .012 + k * .03, fl = k > .85 ? .6 + .4 * rnd() : 1; t.m.scale.set(w, w, a.distanceTo(b)); t.m.material.color.setRGB(1, .12 + k * .1, .06).multiplyScalar((.7 + k * 1.1) * fl); t.m.visible = true; t.life = .07;
    fireP.add(b.x, b.y, b.z, 0, 0, 0, .07, 0xff2010, 0, .12 + k * .22, .1, 1, 0, 2.4, 0, 1, 0, 0); }
  // arc lightning: ribbon pool (two crossed quads per sub-segment), re-jittered a few times per second
  const AS = 7, AL = 6, AQ = AL * AS * 2, ac = []; for (let n = 0; n < 4; n++) { const g = new THREE.BufferGeometry(), pos = new Float32Array(AQ * 12), uv = new Float32Array(AQ * 8), ix = []; for (let q = 0; q < AQ; q++) { const o = q * 4; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); uv.set([0, 0, 1, 0, 0, 1, 1, 1], q * 8); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, tm[4]); m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 3; scene.add(m); ac.push({ m, g, pos, pts: [], life: 0, max: 1, jt: 0 }); } let ci = 0;
  const _d = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _pa = new THREE.Vector3(), _pb = new THREE.Vector3();
  function rebuildArc(c) { let n = 0; const pos = c.pos, put = (v, o, s) => { pos[n++] = v.x + o.x * s; pos[n++] = v.y + o.y * s; pos[n++] = v.z + o.z * s; };
    for (let l = 0; l < Math.min(AL, c.pts.length - 1); l++) { const a = c.pts[l], b = c.pts[l + 1]; _d.subVectors(b, a); const len = _d.length() || 1e-3; _d.divideScalar(len); _p1.crossVectors(_d, Math.abs(_d.y) > .95 ? _pb.set(1, 0, 0) : _up).normalize(); _p2.crossVectors(_d, _p1).normalize(); const amp = Math.min(.45, len * .13); let prev = _pa.copy(a);
      for (let s = 1; s <= AS; s++) { const t = s / AS, e = s === AS ? 0 : Math.sin(t * Math.PI) * amp, r1 = (rnd() - .5) * 2 * e, r2 = (rnd() - .5) * 2 * e, cur = new THREE.Vector3().copy(a).addScaledVector(_d, len * t).addScaledVector(_p1, r1).addScaledVector(_p2, r2), w = .08 * (.6 + .6 * rnd()) * (c.life / c.max * .6 + .4);
        for (const per of [_p1, _p2]) { put(prev, per, -w); put(prev, per, w); put(cur, per, -w); put(cur, per, w); } prev = _pa.copy(cur); } }
    c.g.setDrawRange(0, n / 12 * 6); c.g.attributes.position.needsUpdate = true; }
  function arcChain(pts, life = .3) { const c = ac[ci]; ci = (ci + 1) % ac.length; c.pts = pts.map(v => v.clone()); c.life = c.max = life; c.jt = 0; c.m.visible = true; rebuildArc(c); for (const v of pts) burst(v, 5, 0xc8b8ff, 3, .22); }
  // grenade smoke volume: a cloud of big flipbook puffs (no per-frame feeding needed)
  function smokeCloud(pos, r = 4, life = 12) { const n = Math.ceil(70 * (.45 + .55 * Q.n)); for (let i = 0; i < n; i++) { const u = rnd(), v = rnd() * 6.283, w = Math.acos(2 * rnd() - 1), rr = r * .75 * Math.cbrt(u), x = Math.sin(w) * Math.cos(v) * rr, z = Math.sin(w) * Math.sin(v) * rr, y = Math.max(0, Math.cos(w) * rr * .6 + r * .25);
      smokeP.add(pos.x + x, pos.y + y, pos.z + z, x * .12 + (rnd() - .5) * .2, .05 + rnd() * .12, z * .12 + (rnd() - .5) * .2, life * (.75 + rnd() * .4), rnd() < .5 ? 0xb7bcc2 : 0x9aa0a8, 0, r * (.55 + rnd() * .35), r * (.9 + rnd() * .5), .3 + rnd() * .14, .5, 1, rnd() * 6 | 0, 6, rnd() * 6.28, (rnd() - .5) * .15, r * .6); } }
  function update(dt) {
    smokeP.update(dt); fireP.update(dt); sparks.update(dt); drops.update(dt); dbg.update(dt); cas.update(dt);
    for (const t of al) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.m.visible = false; }
    for (const c of ac) if (c.life > 0) { c.life -= dt; if (c.life <= 0) c.m.visible = false; else if ((c.jt -= dt) <= 0) { c.jt = .04; rebuildArc(c); } }
    for (const t of tr) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.m.visible = false; else { const f = t.life / t.max; t.m.scale.x = t.m.scale.y = t.w * (.4 + .6 * f); } }
    for (const g of rm) if (g.life > 0) { g.life -= dt; if (g.life <= 0) g.m.visible = false; else { const f = 1 - g.life / g.max; g.m.scale.setScalar(g.r * (.6 + f * 4.2)); g.m.material.opacity = (1 - f) * (1 - f) * .7; } }
  }
  // gl_PointSize is in pixels: px = world size * (viewport height / (2 tan(fov/2))) / depth
  const setScale = (pxH, fov, pxW) => { U.uScale.value = pxH / (2 * Math.tan(fov * Math.PI / 360)); U.uRes.value.set(pxW || pxH * 16 / 9, pxH); };
  const setAmbient = (r, g, b) => U.uAmb.value.set(r, g, b);
  function setDepth(tex, near = .08, far = 400) { U.tDepth.value = tex || null; U.uNF.value.set(near, far); for (const s of [smokeP, fireP]) { if (!!tex !== ('SOFT' in s.mat.defines)) { if (tex) s.mat.defines.SOFT = 1; else delete s.mat.defines.SOFT; s.mat.needsUpdate = true; } } }
  const setQuality = name => { Q.name = name; Q.n = name === 'low' ? .35 : name === 'medium' ? .7 : 1; };
  const stats = () => ({ smoke: smokeP.live, fire: fireP.live, sparks: sparks.live, drops: drops.live, chunks: dbg.live, casings: cas.live, decals: dm.count });
  return { p, burst, smoke, tracer, decal, explode, update, setScale, aimLine, arcChain, smokeCloud, impact, hit, casing, setAmbient, setDepth, setQuality, stats, fire };
}
