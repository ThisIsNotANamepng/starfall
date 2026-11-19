// Spring rig sanity (node, no browser): a shot kicks the muzzle up and it recovers, ADS lands the sight on the camera axis, reload pose is requested, everything stays finite.
import { makeVmRig } from '../src/fps-vmrig.js';
const v3 = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } });
const vm = { fam: 'rifle', group: { position: v3(), rotation: v3() }, ads: { y: .1, z: -.1, d: .4 }, heavy: false, slide: { position: { z: 0 } }, slideTravel: .03, lhand: { position: { z: 0 } }, lh0z: -.4, reload(p) { this.lastP = p; }, rl: {} };
const r = makeVmRig(), st = { vm, ads: false, sprint: false, low: 0, bob: 0, bobK: 0, onGround: true, vy: 0, reloadP: 0, charge: 0, empty: false, time: 0 };
let peak = 0, fin = true;
r.kick(vm, 1);
for (let i = 0; i < 180; i++) { st.time += 1 / 60; r.step(1 / 60, st); peak = Math.max(peak, vm.group.rotation.x); fin = fin && [vm.group.position.x, vm.group.position.y, vm.group.position.z, vm.group.rotation.x].every(Number.isFinite); }
const ok = (c, m) => { if (!c) { console.error('FAIL vmrig:', m); process.exit(1); } };
ok(fin, 'finite'); ok(peak > .02, 'muzzle climbs on a shot (' + peak + ')'); ok(Math.abs(vm.group.rotation.x) < .01, 'recovers to rest (' + vm.group.rotation.x + ')');
st.ads = true; for (let i = 0; i < 90; i++) { st.time += 1 / 60; r.step(1 / 60, st); }
ok(Math.abs(vm.group.position.x) < .005 && Math.abs(vm.group.position.y + .085) < .005 && Math.abs(vm.group.position.z + (.4 + .85 * -.1)) < .01, 'ADS puts the sight on the axis: ' + [vm.group.position.x, vm.group.position.y, vm.group.position.z].map(n => n.toFixed(3)));
st.ads = false; st.reloadP = .5; r.step(1 / 60, st); ok(vm.lastP === .5, 'reload pose requested');
st.reloadP = 0; r.step(1 / 60, st); ok(vm.lastP === 0, 'reload pose reset');
console.log('vmrig ok peak=' + peak.toFixed(3));
