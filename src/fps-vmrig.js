// Spring pose rig for the first-person weapon: recoil, sway, bob, breathing, ADS, sprint, landing dip, reload tilt, slide/pump. Pure maths + the viewmodel objects of fps-vm.js.
// EXPORTS: makeVmRig() -> { look(dx, dy), kick(vm, mult = 1), step(dt, st), S }, VM_HIP.
//   look(dx, dy)  mouse movement in pixels: the gun lags, turns against the motion, springs back.
//   kick(vm, m)   one shot: impulses on the offset springs (class numbers in VM_FAMILY of fps-vm.js), slide / pump motion.
//   step(dt, st)  st = { vm, ads, sprint, low 0..1, bob, bobK 0..1, onGround, vy, reloadP (0 = not reloading, else 0..1), charge, empty, time } -> writes vm.group position / rotation,
//                 vm.slide position and calls vm.reload(p) (left hand + magazine).
import { VM_FAMILY } from './fps-vm.js';

export const VM_HIP = [.23, -.23, -.6];
const SPR = { pos: [.05, -.1, .03], rot: [-.32, .62, .2] };
export function makeVmRig() {
  const sp = () => ({ p: 0, v: 0 }), S = { x: sp(), y: sp(), z: sp(), rx: sp(), ry: sp(), rz: sp() }, sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  let adsK = 0, sprK = 0, lastGround = true, airVy = 0, slideP = 0, slideV = 0, pumpT = 0, fam = VM_FAMILY.rifle, rlK = 0;
  const integ = (s, k, c, dt) => { const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n; for (let i = 0; i < n; i++) { s.v += (-k * s.p - c * s.v) * h; s.p += s.v * h; } }; // sub-stepped semi-implicit Euler
  return {
    S,
    look(dx, dy) { S.x.v += -dx * .0016; S.y.v += dy * .0016; S.ry.v += -dx * .0042; S.rx.v += -dy * .0035; S.rz.v += -dx * .0028; },
    kick(vm, mult = 1) {
      fam = VM_FAMILY[vm.fam] || VM_FAMILY.rifle; const f = fam, r = () => Math.random() - .5, m = 18 * mult;
      S.z.v += f.z * m; S.rx.v += f.up * m; S.ry.v += f.side * r() * 2 * m; S.rz.v += f.roll * r() * 2 * m; S.y.v -= f.drop * m; S.x.v += f.side * r() * .5 * m;
      if (vm.slide) { if (vm.fam === 'shotgun') pumpT = .55; else slideV += 3.2; }
    },
    step(dt, a) {
      const vm = a.vm, f = fam = VM_FAMILY[vm.fam] || VM_FAMILY.rifle, k = f.k, c = 2 * f.zeta * Math.sqrt(k), t = a.time;
      for (const key in S) integ(S[key], k, c, dt);
      adsK += ((a.ads && vm.ads ? 1 : 0) - adsK) * Math.min(1, 14 * dt); sprK += ((a.sprint && !a.ads ? 1 : 0) - sprK) * Math.min(1, 7 * dt);
      const p = a.reloadP || 0, rl = p > 0 && p < 1 ? sm(Math.min(p / .14, (1 - p) / .12, 1)) : 0; rlK += (rl - rlK) * Math.min(1, 20 * dt);
      if (!a.onGround) airVy = Math.min(airVy, a.vy); else if (!lastGround) { const d = Math.max(-9, airVy); S.y.v += d * .05; S.rx.v += d * .06; S.z.v -= d * .02; airVy = 0; } lastGround = a.onGround; // landing dip
      const heavy = vm.heavy ? 1.5 : 1, ae = adsK * (1 - rlK), bob = 1 - ae * .85, g = vm.group, [hx, hy, hz] = VM_HIP;
      const ay = vm.ads ? -.85 * vm.ads.y : hy, az = vm.ads ? -vm.ads.d - .85 * vm.ads.z : hz, breath = Math.sin(t * 1.3) * (1 - ae * .5);
      g.position.set(
        hx + (0 - hx) * ae + SPR.pos[0] * sprK - .04 * rlK * heavy + S.x.p + Math.cos(a.bob) * .012 * a.bobK * bob * (1 + sprK * 1.7),
        hy + (ay - hy) * ae + SPR.pos[1] * sprK - Math.min(1, a.low) * .3 - .035 * rlK * heavy + S.y.p - Math.abs(Math.sin(a.bob)) * .014 * a.bobK * bob + breath * .0016 + a.vy * -.004 * (1 - ae),
        hz + (az - hz) * ae + SPR.pos[2] * sprK + S.z.p + (a.charge > 0 ? (Math.random() - .5) * .006 : 0));
      g.rotation.set(
        SPR.rot[0] * sprK - Math.min(1, a.low) * .7 - .22 * rlK * heavy + S.rx.p + breath * .003 + Math.sin(a.bob * 2) * .004 * a.bobK * bob,
        SPR.rot[1] * sprK + .22 * rlK * heavy + S.ry.p,
        SPR.rot[2] * sprK + .55 * rlK * heavy * (vm.fam === 'pistol' ? .5 : 1) + S.rz.p + Math.sin(a.bob) * .012 * a.bobK * bob * (1 + sprK * 2));
      if (p > 0 && p < 1) { vm.reload(p); vm.inRl = true; } else if (vm.inRl) { vm.reload(0); vm.inRl = false; }
      if (vm.slide) {
        if (vm.fam === 'shotgun') { pumpT = Math.max(0, pumpT - dt); const u = pumpT > 0 ? 1 - pumpT / .55 : 1, w = u < .25 ? 0 : u < .55 ? sm((u - .25) / .3) : sm(1 - (u - .55) / .35); slideP = vm.slideTravel * (pumpT > 0 ? w : 0); }
        else { slideV += (-900 * slideP - 36 * slideV) * dt; slideP += slideV * dt; const tgt = a.empty && !p ? vm.slideTravel * .9 : 0; if (tgt) { slideP += (tgt - slideP) * Math.min(1, 30 * dt); slideV = 0; } slideP = Math.max(0, Math.min(vm.slideTravel, slideP)); }
        vm.slide.position.z = slideP;
        if (vm.fam === 'shotgun' && vm.lhand && !p) vm.lhand.position.z = vm.lh0z + slideP; // the support hand rides the pump
      }
    },
  };
}
