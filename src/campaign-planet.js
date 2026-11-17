// Campaign planet view: click a system on the star map and the camera swoops in on a slowly turning procedural planet (src/planet-gfx.js);
// each mission is a marker ON the surface or on a small installation / ship in orbit. Labels are real DOM <button>s projected from 3D,
// plus a side list, so it stays usable with overlapping labels, keyboard and text scale. One WebGLRenderer per open view, disposed on close.
// Only loaded on demand by campaign-map.js. Returns null from planetView() if the system has no view or WebGL is unavailable (caller falls back to the list).
import * as THREE from 'three';
import { makePlanet } from './planet-gfx.js';
import { orbitals } from './planet-ships.js';
import { disposeTrees } from './dispose.js';

// ---- the data table: where each mission lives. k = PLANETS kind in planet-gfx.js, r = radius, at = body position, tilt = axial tilt (rad).
// Site: n = name, m = mission indices (0-based, every mission exactly once per system, checked in test/unit.mjs), b = body index,
//   surface: ll = [lat, lon] degrees, up = height of a tower/tether above the ground, or orbit: o = [radius, inclination, phase, angular speed]; model = prop to draw.
export const VIEWS = {
  Sol: { d: 5.7, focus: [-1.05, .1, 0], bodies: [{ k: 0, r: 1, at: [0, 0, 0], tilt: .41 }, { k: 7, r: .27, at: [-3.2, .55, -1.1], tilt: .1 }], sites: [
    { n: 'Geneva', m: [10], b: 0, ll: [40, 8] },
    { n: 'Quito Skyhook', m: [14], b: 0, ll: [-2, -52], up: .55, model: 'hook' },
    { n: 'Copernicus Yards', m: [15], b: 1, ll: [12, -4], up: .1, model: 'dock' }] },
  Kessar: { d: 4.8, bodies: [{ k: 1, r: 1, at: [0, 0, 0], tilt: .3 }], sites: [
    { n: 'UES Meridian', m: [0, 1], b: 0, o: [1.55, .3, 2.5, .05], model: 'uen:cruiser' },
    { n: 'Kessar IV colony', m: [4], b: 0, ll: [8, 5] }] },
  Tessaly: { d: 4.8, bodies: [{ k: 3, r: 1, at: [0, 0, 0], tilt: .2 }], sites: [
    { n: 'Tessa Station', m: [2, 3], b: 0, o: [1.5, .25, 2.2, .045], model: 'station' }] },
  Harrow: { d: 4.4, bodies: [{ k: 2, r: .9, at: [0, 0, 0], tilt: .15 }], sites: [
    { n: 'Harrow colony', m: [5], b: 0, ll: [25, 0] }] },
  Orrin: { d: 5.4, bodies: [{ k: 8, r: .6, at: [0, 0, 0], tilt: .2 }], belt: 1, sites: [
    { n: 'Drone Foundry', m: [6], b: 0, ll: [18, 8] },
    { n: 'Patient Grief', m: [8], b: 0, o: [1.7, .2, 2.0, .04], model: 'dom:destroyer' },
    { n: 'UES Meridian', m: [9], b: 0, o: [2.25, -.15, 3.9, .035], model: 'uen:cruiser' }] },
  Varkhul: { d: 4.8, bodies: [{ k: 4, r: 1, at: [0, 0, 0], tilt: .25 }], sites: [
    { n: 'Ringhold Teshavar', m: [11], b: 0, o: [1.6, .45, 2.3, .03], model: 'ring' },
    { n: 'Brig-ship Penance', m: [12], b: 0, o: [1.45, -.35, 3.9, .05], model: 'dom:cruiser' },
    { n: 'Kethra Crater', m: [13], b: 0, ll: [-12, 6] }] },
  "Varkhul's Maw": { d: 5.0, bodies: [{ k: 5, r: 1, at: [0, 0, 0], tilt: .15 }], ring: 1, sites: [
    { n: 'Mother of Iron', m: [16], b: 0, o: [1.75, .3, 2.2, .035], model: 'dom:carrier' },
    { n: 'Outer Hangar', m: [17], b: 0, ll: [22, 24], model: 'shard' },
    { n: 'Shard Reactors', m: [18], b: 0, ll: [-6, -12], model: 'shard' },
    { n: 'Command Spine', m: [19], b: 0, ll: [30, -34], up: .3, model: 'shard' }] },
  Ilum: { d: 4.8, bodies: [{ k: 6, r: 1, at: [0, 0, 0], tilt: .2 }], sites: [
    { n: 'UES Halcyon (derelict)', m: [7], b: 0, o: [1.5, .4, 2.0, .03], model: 'wreck:destroyer' },
    { n: 'The Spindle', m: [20, 21, 22, 23], b: 0, ll: [10, -4], up: .4, model: 'spire' }] },
};

const SUN = new THREE.Vector3(-.85, .32, .45).normalize();
const D2R = Math.PI / 180, ease = k => k * k * (3 - 2 * k);
const dirOf = (lat, lon) => new THREE.Vector3(-Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.sin(lat * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- small procedural props for the Lattice sites (ships, stations and the dry dock come from src/planet-ships.js) ----
const M = (c, e = 0, ec = c) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, metalness: .2, emissive: ec, emissiveIntensity: e });
const mesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const isOrb = m => m && m !== 'spire' && m !== 'shard';
function prop(kind) {
  const g = new THREE.Group(), dark = M(0x1a1a1e);
  if (kind === 'spire') { // built along +y, in the planet's local frame (caller orients it)
    const c = M(0x2a1f55, .6, 0x6a58d0);
    g.add(mesh(new THREE.CylinderGeometry(.012, .035, 1, 6), c, 0, .5), mesh(new THREE.OctahedronGeometry(.03), M(0x102030, 3, 0x70e8ff), 0, 1.02));
    for (let i = 1; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(.04 - i * .006, .004, 5, 18), M(0x102030, 2.5, 0x70e8ff), 0, i * .25, 0, Math.PI / 2));
  } else if (kind === 'shard') {
    g.add(mesh(new THREE.ConeGeometry(.03, .16, 5), M(0x100808, 1.2, 0xc01808), 0, .07), mesh(new THREE.ConeGeometry(.018, .1, 5), dark, .04, .04, .01, 0, 0, -.5));
  }
  return g;
}
function lumpyRock() { // faceted asteroid, coincident vertices get the same displacement
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5) % 1, k = .7 + .45 * h; p.setXYZ(i, x * k, y * k * .8, z * k); }
  g.computeVertexNormals(); return g;
}

export function planetView(host, { sys, C, unlocked, go, onClose }) {
  const V = VIEWS[sys.name]; if (!V) return null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false }); if (!renderer.getContext()) throw 0; } catch { renderer?.dispose(); return null; }
  const next = i => i === unlocked, done = i => i < unlocked, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const root = host.appendChild(Object.assign(document.createElement('div'), { className: 'pview' }));
  renderer.setClearColor(0x000000); root.append(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .05, 400);
  scene.add(new THREE.DirectionalLight(0xfff2e0, 3.2).translateX(SUN.x * 50).translateY(SUN.y * 50).translateZ(SUN.z * 50), new THREE.HemisphereLight(0x4a5878, 0x14141c, .9));
  { const n = 700, a = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.randomDirection().multiplyScalar(150); a.set([v.x, v.y, v.z], i * 3); }
    scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.3, sizeAttenuation: false, opacity: .7, transparent: true, depthWrite: false }))); }

  // bodies: group(tilt) → spin → planet mesh (scaled) + site props; halo beside the spin group
  const bodies = V.bodies.map((B, bi) => {
    const pl = makePlanet(renderer, B.k, { sun: SUN, hi: B.r > .5 }), grp = new THREE.Group(), spin = new THREE.Group();
    grp.position.set(...B.at); grp.rotation.z = B.tilt; pl.planet.scale.setScalar(B.r); pl.halo.scale.setScalar(B.r * 1.03);
    spin.add(pl.planet); grp.add(spin, pl.halo); scene.add(grp);
    return { ...B, pl, grp, spin, w: bi ? .03 : .07 };
  });
  const sites = V.sites.map(S => {
    const B = bodies[S.b], o = { S, B, p: new THREE.Vector3(), obj: null, lift: .1 + (S.m.length - 1) * .08 }; // lift: the marker floats above the model, clear of the stacked mission buttons
    if (S.o) { o.pivot = new THREE.Group(); o.pivot.rotation.x = S.o[1]; B.grp.add(o.pivot); o.a = S.o[2]; }
    else {
      const n = dirOf(...S.ll), up = S.up || .05; o.n = n; o.top = n.clone().multiplyScalar(B.r + up);
      B.spin.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([n.clone().multiplyScalar(B.r * .995), o.top]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5 })));
    }
    if (S.model && !isOrb(S.model)) mount(o, prop(S.model));
    return o;
  });
  function mount(o, obj) { // hang a model on its site: orbit pivot, or standing on the ground (the hook's model axis is X = up the tether, everything else Y)
    const { S, B, n } = o; o.obj = obj;
    if (o.pivot) { o.pivot.add(obj); o.lift = obj.userData.lift + (S.m.length - 1) * .08; return; }
    obj.position.copy(S.model === 'hook' ? o.top : n.clone().multiplyScalar(B.r * .995));
    obj.quaternion.setFromUnitVectors(S.model === 'hook' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), n); B.spin.add(obj);
    if (S.model === 'spire') obj.scale.setScalar(S.up);
  }
  function addShips() { // after the first frame: generating hull textures/geometry is the slow part (cached across opens), so the planet appears first
    if (dead) return; try { const orb = orbitals(); for (const o of sites) if (isOrb(o.S.model)) mount(o, orb.make(o.S.model)); } catch (e) { console.warn('[planet] ships:', e); }
  }
  bodies.forEach(B => { const s = sites.find(s => s.n && s.B === B); if (s) B.spin.rotation.y = -Math.atan2(s.n.x, s.n.z) - .25; }); // first ground site faces the camera at the start
  if (V.belt) { // rock ring around Orrin
    const n = 220, im = new THREE.InstancedMesh(lumpyRock(), M(0x6b5b4c), n), o = new THREE.Object3D(), pivot = new THREE.Group();
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 1.25 + Math.pow(Math.random(), 1.4) * 1.5; o.position.set(Math.cos(a) * r, (Math.random() - .5) * .16, Math.sin(a) * r); o.rotation.set(Math.random() * 6, Math.random() * 6, 0); o.scale.setScalar(.012 + Math.pow(Math.random(), 3) * .07); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    pivot.add(im); pivot.rotation.x = .2; scene.add(pivot); bodies.belt = pivot;
  }
  if (V.ring) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.32, .006, 6, 160), M(0x300606, 2, 0xff2a10)); r.rotation.x = Math.PI / 2 - .3; scene.add(r); }

  // DOM: one marker group per site (name + a button per mission), a side list, a back button
  const state = i => (next(i) ? 'next' : done(i) ? 'done' : i > unlocked ? 'lock' : 'open');
  const btn = (i, extra = '') => `<button class="${state(i)}" data-i=${i} ${i > unlocked ? 'disabled' : ''}><span>${i + 1}. ${esc(C[i].name)}</span>${extra}</button>`;
  const ms = V.sites.flatMap(s => s.m), cleared = ms.filter(done).length;
  const side = Object.assign(document.createElement('aside'), { className: 'pside', innerHTML: `<h4>${esc(sys.name)}</h4><p>${cleared}/${ms.length} cleared</p>${ms.map(i => btn(i, `<small>${esc(C[i].place || '')}</small>`)).join('')}` });
  const labels = sites.map(o => Object.assign(document.createElement('div'), { className: 'psite', innerHTML: `<span>${esc(o.S.n)}</span>${o.S.m.map(i => btn(i)).join('')}` }));
  const back = Object.assign(document.createElement('button'), { className: 'pback', textContent: '← Star map' }); // bottom-left, where the star map's own Back sits
  root.append(...labels, side, back);
  root.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.i) { close(true); go(+b.dataset.i); } else if (b.className === 'pback') close(); };

  // camera: orbit params; swoop = ease from far/high/side to the resting view
  const focus = new THREE.Vector3(...(V.focus || [0, 0, 0])), rest = { az: 0, el: .2, d: V.d }, from = { az: .9, el: .55, d: V.d * 4.5 }, cur = {}, user = { az: 0, el: 0 };
  let phase = 'in', t0 = performance.now(), prev = t0, time = 0, raf = 0, dead = false, timer = 0, w = 0, h = 0, drag = null;
  const dur = calm ? 1 : 1100, ndc = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Vector3();
  const size = () => {
    w = innerWidth; h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.1e6 / (w * h)))); renderer.setSize(w, h, false);
    cam.aspect = w / h; if (w / h > 1.3) cam.setViewOffset(w, h, w * .07, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix();
  };
  size(); addEventListener('resize', size);
  const pointer = e => { if (e.type === 'pointerdown') drag = [e.clientX, e.clientY]; else if (e.type === 'pointermove' && drag && e.buttons) { user.az = (user.az - (e.clientX - drag[0]) * .005) % (2 * Math.PI); user.el = Math.max(-.2, Math.min(.5, user.el + (e.clientY - drag[1]) * .004)); drag = [e.clientX, e.clientY]; } else drag = null; };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointerleave']) renderer.domElement.addEventListener(t, pointer);

  function frame() { // own clock: rAF timestamps and performance.now() can disagree (virtual time), and the timer below also calls this
    if (dead) return; const now = performance.now();
    if (!root.isConnected || !root.getClientRects().length) return dispose(); // menu left / hidden: never keep a GPU context behind a game
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(.1, (now - prev) / 1000)); prev = now; time += dt;
    const k = Math.min(1, (now - t0) / dur), e = ease(phase === 'out' ? 1 - k : k);
    for (const key of ['az', 'el', 'd']) cur[key] = from[key] + (rest[key] - from[key]) * e;
    if (phase === 'in' && k >= 1) { phase = 'idle'; root.classList.add('ready'); }
    if (phase === 'out' && k >= 1) return dispose();
    update(dt);
  }
  function update(dt) {
    bodies.forEach(B => { B.spin.rotation.y += dt * B.w; B.pl.update(time); });
    if (bodies.belt) bodies.belt.rotation.y += dt * .01;
    scene.updateMatrixWorld();
    sites.forEach(o => { // world position of each site's anchor
      if (o.pivot) {
        o.pivot.rotation.y = -(o.a + time * o.S.o[3]); const r = o.S.o[0], m = o.S.model, u = o.obj?.userData;
        if (o.obj) { o.obj.position.set(r, 0, 0);
          if (u.spin) { o.obj.rotation.set(0, -o.pivot.rotation.y - 1.15, .35); o.obj.children[0].rotation.x = time * u.spin; } // stations hold a fixed attitude (ring face-on to the camera) and turn on their own axis
          else o.obj.rotation.set(m.startsWith('wreck') ? time * .1 : 0, -Math.PI / 2 + (m.startsWith('wreck') ? time * .2 : 0), m.startsWith('wreck') ? .6 : 0); } // bow along the direction of travel; the derelict tumbles
        o.p.set(r, o.lift, 0).applyMatrix4(o.pivot.matrixWorld); }
      else { o.p.copy(o.top).applyMatrix4(o.B.spin.matrixWorld); }
    });
    const az = cur.az + user.az, el = cur.el + user.el;
    cam.position.set(focus.x + cur.d * Math.sin(az) * Math.cos(el), focus.y + cur.d * Math.sin(el), focus.z + cur.d * Math.cos(az) * Math.cos(el)); cam.lookAt(focus); cam.updateMatrixWorld();
    renderer.render(scene, cam);
    labels.forEach((el2, i) => {
      const o = sites[i]; ndc.copy(o.p).project(cam); tmp.copy(o.p).sub(cam.position);
      let hide = ndc.z > 1 || Math.abs(ndc.x) > 1.05 || Math.abs(ndc.y) > 1.05;
      for (const B of bodies) { // ray camera→anchor against each body sphere (a hair inside the surface so ground markers on their own body pass)
        const r = B.r * .985, c = q.copy(B.grp.position).sub(cam.position), L = tmp.length(), u = tmp.dot(c) / L, d2 = c.lengthSq() - u * u;
        if (d2 < r * r && u > 0 && u - Math.sqrt(r * r - d2) < L) { hide = true; break; }
      }
      el2.style.left = (ndc.x * .5 + .5) * 100 + '%'; el2.style.top = (.5 - ndc.y * .5) * 100 + '%';
      el2.classList.toggle('far', hide); el2.classList.toggle('flip', ndc.x > .45);
    });
  }
  // the camera is parked at the first frame so a still screenshot (or a stalled rAF) shows a valid view
  frame();
  timer = setInterval(() => { if (!document.hidden && performance.now() - prev > 250) frame(); }, 100); // safety net where rAF is starved (headless virtual time)
  side.querySelector('button:not([disabled]):not(.pback)')?.focus({ preventScroll: true });
  setTimeout(addShips, 50);

  function close(instant) { // animated swoop back out (Esc / Back); instant = a mission is launching
    if (dead) return; if (instant || calm) return dispose();
    if (phase === 'out') return; phase = 'out'; t0 = performance.now(); root.classList.remove('ready'); root.classList.add('out');
  }
  function dispose() {
    if (dead) return; dead = true; cancelAnimationFrame(raf); clearInterval(timer); removeEventListener('resize', size);
    disposeTrees([scene]); bodies.forEach(B => B.pl.dispose()); 
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); root.remove(); onClose?.();
  }
  return { close, dispose, get open() { return !dead; } };
}
