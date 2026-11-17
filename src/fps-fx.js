// EXPORTS: makeFx(scene) -> { p, burst, smoke, tracer, decal, explode, update, setScale,  + NEW:
//   tracer(a, b, kind, w, life): kind 0 cyan, 1 hostile orange, 2 pale gold (beams), 3 coil slug ion wake (violet-white, thin), 4 arc (violet).
//   aimLine(from, to, k=0..1): sniper laser sight. Call EVERY FRAME while charging (it auto-hides ~.07 s after the last call); k = charge progress (brighter/thicker, flicker
//             near 1) and drops a red dot at `to`.
//   arcChain(points[], life=.3): jagged arc-lightning through Vector3 nodes (first = projector/target 1, ...); re-jitters ~25 Hz, adds node sparks. Up to 4 live chains, 6 links each.
//   smokeCloud(pos, radius, life=12): grenade smoke volume (soft grey puffs that bloom in, hang, thin out). Fire once at detonation; it replaces per-frame fx.smoke feeding.
//   Everything is on layer 1 and lives in `scene` (disposed with disposeAll(scene)).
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
  const sparkT = softTex(false), puffT = softTex(true), sparks = pool(scene, 900, sparkT, true), smokeP = pool(scene, 900, puffT, false);
  const p = (x, y, z, vx, vy, vz, life, hex, grav = 9, sz = .06) => sparks.add(x, y, z, vx, vy, vz, life, hex, grav, sz, sz * .3, 1);
  function burst(pos, n, hex, speed = 4, life = .4, nx = 0, ny = 0, nz = 0, grav = 9) { for (let i = 0; i < n; i++) p(pos.x, pos.y, pos.z, (Math.random() - .5) * speed + nx * speed * .6, (Math.random() - .5) * speed + ny * speed * .6, (Math.random() - .5) * speed + nz * speed * .6, life * (.5 + Math.random()), hex, grav, .025 + Math.random() * .035); }
  // grey puff that rises, spreads and fades
  const smoke = (x, y, z, vx, vy, vz, life = 1.2, sz = .5, alpha = .3, shade = 0x8a8a8a) => smokeP.add(x, y, z, vx, vy, vz, life, shade, -.5, sz * .4, sz * 1.6, alpha, 1.5, 1);
  // beams: two crossed quads with a soft-edged gradient, additive
  const beamT = (() => { const c = cv(64, 8), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(.65, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 8); return new THREE.CanvasTexture(c); })();
  const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), tg = merge([[q, null], [q, T(0, 0, 0, 0, 0, Math.PI / 2)]]);
  const tm = [0x8fe8ff, 0xff6a40, 0xfff0b0, 0xc8c0ff, 0xa070ff].map((h, i) => new THREE.MeshBasicMaterial({ map: beamT, color: new THREE.Color(h).multiplyScalar(i > 2 ? 1.7 : 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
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
  // sniper aim line: +Z-forward beam (geometry z in 0..1), additive red, pooled per call
  const fwd = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), alG = merge([[fwd, null], [fwd, T(0, 0, 0, 0, 0, Math.PI / 2)]]);
  const al = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(alG, new THREE.MeshBasicMaterial({ map: beamT, color: 0xff2010, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 3; scene.add(m); al.push({ m, life: 0 }); } let ai = 0;
  function aimLine(a, b, k = 0) { let t = al.find(o => o.life > 0 && o.m.position.distanceToSquared(a) < .36); if (!t) { t = al[ai]; ai = (ai + 1) % al.length; } // reuse the slot of the same shooter t.m.position.copy(a); t.m.lookAt(b); const w = .012 + k * .03, fl = k > .85 ? .6 + .4 * Math.random() : 1; t.m.scale.set(w, w, a.distanceTo(b)); t.m.material.color.setRGB(1, .12 + k * .1, .06).multiplyScalar((.7 + k * 1.1) * fl); t.m.visible = true; t.life = .07;
    sparks.add(b.x, b.y, b.z, 0, 0, 0, .07, 0xff2010, 0, .12 + k * .22, .1, 1, 0, 2.4); }
  // arc lightning: ribbon pool (two crossed quads per sub-segment), re-jittered a few times per second
  const AS = 7, AL = 6, AQ = AL * AS * 2, ac = []; for (let n = 0; n < 4; n++) { const g = new THREE.BufferGeometry(), pos = new Float32Array(AQ * 12), uv = new Float32Array(AQ * 8), ix = []; for (let q = 0; q < AQ; q++) { const o = q * 4; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); uv.set([0, 0, 1, 0, 0, 1, 1, 1], q * 8); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, tm[4]); m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 3; scene.add(m); ac.push({ m, g, pos, pts: [], life: 0, max: 1, jt: 0 }); } let ci = 0;
  const _d = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _pa = new THREE.Vector3(), _pb = new THREE.Vector3();
  function rebuildArc(c) { let n = 0; const pos = c.pos, put = (v, o, s) => { pos[n++] = v.x + o.x * s; pos[n++] = v.y + o.y * s; pos[n++] = v.z + o.z * s; };
    for (let l = 0; l < Math.min(AL, c.pts.length - 1); l++) { const a = c.pts[l], b = c.pts[l + 1]; _d.subVectors(b, a); const len = _d.length() || 1e-3; _d.divideScalar(len); _p1.crossVectors(_d, Math.abs(_d.y) > .95 ? _pb.set(1, 0, 0) : _up).normalize(); _p2.crossVectors(_d, _p1).normalize(); const amp = Math.min(.45, len * .13); let prev = _pa.copy(a), pv = null;
      for (let s = 1; s <= AS; s++) { const t = s / AS, e = s === AS ? 0 : Math.sin(t * Math.PI) * amp, r1 = (Math.random() - .5) * 2 * e, r2 = (Math.random() - .5) * 2 * e, cur = new THREE.Vector3().copy(a).addScaledVector(_d, len * t).addScaledVector(_p1, r1).addScaledVector(_p2, r2), w = .08 * (.6 + .6 * Math.random()) * (c.life / c.max * .6 + .4);
        for (const per of [_p1, _p2]) { put(prev, per, -w); put(prev, per, w); put(cur, per, -w); put(cur, per, w); } prev = _pa.copy(cur); } }
    c.g.setDrawRange(0, n / 12 * 6); c.g.attributes.position.needsUpdate = true; }
  function arcChain(pts, life = .3) { const c = ac[ci]; ci = (ci + 1) % ac.length; c.pts = pts.map(v => v.clone()); c.life = c.max = life; c.jt = 0; c.m.visible = true; rebuildArc(c); for (const v of pts) burst(v, 5, 0xc8b8ff, 3, .22); }
  // grenade smoke volume: a cloud of big soft puffs (no per-frame feeding needed)
  function smokeCloud(pos, r = 4, life = 12) { const n = 70; for (let i = 0; i < n; i++) { const u = Math.random(), v = Math.random() * 6.283, w = Math.acos(2 * Math.random() - 1), rr = r * .75 * Math.cbrt(u), x = Math.sin(w) * Math.cos(v) * rr, z = Math.sin(w) * Math.sin(v) * rr, y = Math.max(0, Math.cos(w) * rr * .6 + r * .25);
      smokeP.add(pos.x + x, pos.y + y, pos.z + z, x * .12 + (Math.random() - .5) * .2, .05 + Math.random() * .12, z * .12 + (Math.random() - .5) * .2, life * (.75 + Math.random() * .4), Math.random() < .5 ? 0x8b9096 : 0x70757c, 0, r * (.55 + Math.random() * .35), r * (.9 + Math.random() * .5), .26 + Math.random() * .12, .5, 1); } }
  function update(dt) {
    sparks.update(dt); smokeP.update(dt);
    for (const t of al) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.m.visible = false; }
    for (const c of ac) if (c.life > 0) { c.life -= dt; if (c.life <= 0) c.m.visible = false; else if ((c.jt -= dt) <= 0) { c.jt = .04; rebuildArc(c); } }
    for (const t of tr) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.m.visible = false; else { const f = t.life / t.max; t.m.scale.x = t.m.scale.y = t.w * (.4 + .6 * f); } }
    for (const e of ex) if (e.life > 0) { e.life -= dt; if (e.life <= 0) e.m.visible = false; else { const f = 1 - e.life / .3; e.m.scale.setScalar(e.r * (.25 + f * .75)); e.m.material.opacity = (1 - f) * .85; } }
  }
  // gl_PointSize is in pixels: px = world size * (viewport height / (2 tan(fov/2))) / depth
  const setScale = (pxH, fov) => { sparks.mat.uniforms.uScale.value = smokeP.mat.uniforms.uScale.value = pxH / (2 * Math.tan(fov * Math.PI / 360)); };
  return { p, burst, smoke, tracer, decal, explode, update, setScale, aimLine, arcChain, smokeCloud };
}
