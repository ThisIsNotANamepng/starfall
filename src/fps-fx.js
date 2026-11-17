// Pooled effects for the FPS module: spark + smoke particle systems, soft beams/tracers, scorch decals, explosion flashes.
import * as THREE from 'three';
import { cv, merge, T } from './fps-world.js';

const VS = 'attribute float size;attribute vec4 pc;varying vec4 vC;uniform float uScale;void main(){vC=pc;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*uScale/max(.1,-mv.z);gl_Position=projectionMatrix*mv;}';
const FS = 'uniform sampler2D map;varying vec4 vC;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vC.rgb*t.rgb,vC.a*t.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

function softTex(puff) {
  const c = cv(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (puff) { gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = Math.random() * 20, rr = 5 + Math.random() * 9, q = g.createRadialGradient(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 0, 32 + Math.cos(a) * r, 32 + Math.sin(a) * r, rr); q.addColorStop(0, `rgba(${Math.random() < .5 ? '255,255,255' : '150,150,150'},.22)`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } }
  else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  return new THREE.CanvasTexture(c);
}
// one CPU particle pool rendered as sized points
function pool(scene, N, tex, additive) {
  const pos = new Float32Array(N * 3), pc = new Float32Array(N * 4), size = new Float32Array(N), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), grav = new Float32Array(N), s0 = new Float32Array(N), s1 = new Float32Array(N), a0 = new Float32Array(N), drag = new Float32Array(N);
  pos.fill(-999); let pi = 0;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('pc', new THREE.BufferAttribute(pc, 4)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, uScale: { value: 500 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = additive ? 3 : 2; scene.add(pts);
  const c = new THREE.Color();
  return {
    mat,
    add(x, y, z, vx, vy, vz, lf, hex, g, sa, sb, alpha, dr = 0, k = 1.6) { const i = pi, j = i * 3; pi = (pi + 1) % N; pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; life[i] = max[i] = lf; grav[i] = g; s0[i] = sa; s1[i] = sb; a0[i] = alpha; drag[i] = dr; c.set(hex); pc[i * 4] = c.r * k; pc[i * 4 + 1] = c.g * k; pc[i * 4 + 2] = c.b * k; pc[i * 4 + 3] = alpha; size[i] = sa; },
    update(dt) {
      for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; const k = i * 3; life[i] -= dt;
        if (life[i] <= 0) { pos[k + 1] = -999; continue; }
        if (drag[i]) { const f = Math.exp(-drag[i] * dt); vel[k] *= f; vel[k + 1] *= f; vel[k + 2] *= f; }
        vel[k + 1] -= grav[i] * dt; pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        if (additive && pos[k + 1] < .02) { pos[k + 1] = .02; vel[k + 1] *= -.4; vel[k] *= .7; vel[k + 2] *= .7; }
        const f = life[i] / max[i]; size[i] = s1[i] + (s0[i] - s1[i]) * f; pc[i * 4 + 3] = a0[i] * (additive ? f : Math.min(1, f * 1.6) * Math.min(1, (1 - f) * 6 + .15)); }
      geo.attributes.position.needsUpdate = geo.attributes.pc.needsUpdate = geo.attributes.size.needsUpdate = true;
    },
  };
}

export function makeFx(scene) {
  const sparkT = softTex(false), puffT = softTex(true), sparks = pool(scene, 900, sparkT, true), smokeP = pool(scene, 420, puffT, false);
  const p = (x, y, z, vx, vy, vz, life, hex, grav = 9, sz = .06) => sparks.add(x, y, z, vx, vy, vz, life, hex, grav, sz, sz * .3, 1);
  function burst(pos, n, hex, speed = 4, life = .4, nx = 0, ny = 0, nz = 0, grav = 9) { for (let i = 0; i < n; i++) p(pos.x, pos.y, pos.z, (Math.random() - .5) * speed + nx * speed * .6, (Math.random() - .5) * speed + ny * speed * .6, (Math.random() - .5) * speed + nz * speed * .6, life * (.5 + Math.random()), hex, grav, .025 + Math.random() * .035); }
  // grey puff that rises, spreads and fades
  const smoke = (x, y, z, vx, vy, vz, life = 1.2, sz = .5, alpha = .3, shade = 0x8a8a8a) => smokeP.add(x, y, z, vx, vy, vz, life, shade, -.5, sz * .4, sz * 1.6, alpha, 1.5, 1);
  // beams: two crossed quads with a soft-edged gradient, additive
  const beamT = (() => { const c = cv(64, 8), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(.65, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 8); return new THREE.CanvasTexture(c); })();
  const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -.5), tg = merge([[q, null], [q, T(0, 0, 0, 0, 0, Math.PI / 2)]]);
  const tm = [0x8fe8ff, 0xff6a40, 0xfff0b0].map(h => new THREE.MeshBasicMaterial({ map: beamT, color: new THREE.Color(h).multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const tr = []; for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(tg, tm[0]); m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 3; scene.add(m); tr.push({ m, life: 0, max: 1, w: 1 }); } let ti = 0;
  function tracer(a, b, kind, w = .03, life = .07) { const t = tr[ti]; ti = (ti + 1) % tr.length; t.m.material = tm[kind]; t.m.position.copy(a); t.m.lookAt(b); const W = w * 4; t.m.scale.set(W, W, a.distanceTo(b)); t.m.visible = true; t.life = t.max = life; t.w = W; }
  // scorch decals
  const DN = 110, dm = new THREE.InstancedMesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ map: (() => { const cc = cv(128, 128), g = cc.getContext('2d'), gr = g.createRadialGradient(64, 64, 3, 64, 64, 60); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(.3, 'rgba(14,9,6,.75)'); gr.addColorStop(.7, 'rgba(10,8,6,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.strokeStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, l = 14 + Math.random() * 22; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(64 + Math.cos(a) * 8, 64 + Math.sin(a) * 8); g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); g.stroke(); }
    g.fillStyle = 'rgba(70,60,54,.6)'; g.beginPath(); g.arc(64, 64, 5, 0, 7); g.fill(); return new THREE.CanvasTexture(cc); })(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), DN);
  dm.frustumCulled = false; dm.count = 0; dm.layers.set(1); scene.add(dm); let di = 0; const dd = new THREE.Object3D(), zv = new THREE.Vector3(0, 0, 1), nv = new THREE.Vector3();
  function decal(pos, nx, ny, nz, s = 1) { dd.position.set(pos.x + nx * .012, pos.y + ny * .012, pos.z + nz * .012); dd.quaternion.setFromUnitVectors(zv, nv.set(nx, ny, nz)); dd.rotateZ(Math.random() * 6); dd.scale.setScalar((.6 + Math.random() * .7) * s); dd.updateMatrix(); dm.setMatrixAt(di, dd.matrix); di = (di + 1) % DN; dm.count = Math.min(DN, dm.count + 1); dm.instanceMatrix.needsUpdate = true; }
  // explosion fireballs
  const eg = new THREE.SphereGeometry(1, 16, 10), ex = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.layers.set(1); scene.add(m); ex.push({ m, life: 0, r: 1 }); } let ei = 0;
  function explode(pos, r, hex) { const e = ex[ei]; ei = (ei + 1) % ex.length; e.m.position.copy(pos); e.m.material.color.set(hex).multiplyScalar(2.5); e.m.visible = true; e.life = .3; e.r = r;
    burst(pos, 40, hex, r * 4, .8, 0, .5, 0, 7); burst(pos, 16, 0xffffff, r * 2.2, .3);
    for (let i = 0; i < 10; i++) smoke(pos.x + (Math.random() - .5) * r * .6, pos.y + Math.random() * r * .4, pos.z + (Math.random() - .5) * r * .6, (Math.random() - .5) * r, .6 + Math.random() * 1.2, (Math.random() - .5) * r, 1.6 + Math.random(), r * 1.1, .34, 0x4a4644); }
  function update(dt) {
    sparks.update(dt); smokeP.update(dt);
    for (const t of tr) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.m.visible = false; else { const f = t.life / t.max; t.m.scale.x = t.m.scale.y = t.w * (.4 + .6 * f); } }
    for (const e of ex) if (e.life > 0) { e.life -= dt; if (e.life <= 0) e.m.visible = false; else { const f = 1 - e.life / .3; e.m.scale.setScalar(e.r * (.25 + f * .75)); e.m.material.opacity = (1 - f) * .85; } }
  }
  // gl_PointSize is in pixels: px = world size * (viewport height / (2 tan(fov/2))) / depth
  const setScale = (pxH, fov) => { sparks.mat.uniforms.uScale.value = smokeP.mat.uniforms.uScale.value = pxH / (2 * Math.tan(fov * Math.PI / 360)); };
  return { p, burst, smoke, tracer, decal, explode, update, setScale };
}
