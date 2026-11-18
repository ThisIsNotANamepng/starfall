// Deployable turret shield (item 21): constants, the campaign placement table and the pure hit geometry (no three.js, so test/unit.mjs can assert on it).
// A shield is a plain object (see mkShield) kept in `shields` by fps.js; the model comes from fps-models.js `shield(team)`.
// Facing: front = the way its placer was looking, (fx, fz) = (-sin yaw, -cos yaw) like every actor; (rx, rz) = its right-hand side.
export const SHIELD = { hp: 350, half: 1.1, h: 1.45, th: .1, reach: 1.4, behind: 1.7 }; // hp 3.5x the player's 100 shield; half-width / height / half-thickness (m); place distance; crouch zone depth
// campaign: mission index -> hold/defend stage indices; one pickup lies ~8 m (4 cells) down the path from each stage's `area` back toward the player's start
export const SHIELD_STAGES = { 0: [5, 15], 1: [2, 9], 2: [6, 11], 4: [5, 14], 5: [8, 17], 7: [12, 14], 8: [12, 15], 9: [10, 16], 10: [9, 15], 11: [14, 17], 12: [15, 17], 13: [10], 14: [16, 18], 15: [3, 14], 16: [2, 14], 17: [3, 15], 18: [6, 8], 19: [4, 10], 20: [2, 9], 21: [11, 15], 22: [7, 15], 23: [6, 14] };
export const SHIELD_SKIRMISH = 4, SHIELD_RESPAWN = 45; // seeded random floor cells per skirmish map; a taken one comes back after 45 s
export const mkShield = (id, team, x, z, yaw, hp = SHIELD.hp) => ({ id, team, x, z, yaw, hp, max: SHIELD.hp, fl: 0, fx: -Math.sin(yaw), fz: -Math.cos(yaw), rx: Math.cos(yaw), rz: -Math.sin(yaw) });
// distance along a unit-direction ray to the shield's FRONT face, or -1: shots from its own team or from behind pass, so the owner fires through it
export function shieldHit(s, team, ox, oy, oz, dx, dy, dz, maxT) {
  if (s.team === team || s.hp <= 0) return -1;
  const f0 = (ox - s.x) * s.fx + (oz - s.z) * s.fz, df = dx * s.fx + dz * s.fz; // start height above the centre plane, closing rate
  if (df >= -1e-6 || f0 <= SHIELD.th) return -1;
  const t = (f0 - SHIELD.th) / -df; if (t > maxT) return -1;
  const y = oy + dy * t, u = (ox + dx * t - s.x) * s.rx + (oz + dz * t - s.z) * s.rz;
  return Math.abs(u) <= SHIELD.half && y >= 0 && y <= SHIELD.h ? t : -1;
}
// true when (x, z) is right behind the shield and looking roughly the way it faces (within 60 degrees): that is where the owner auto-crouches
export function behindShield(s, x, z, yaw) {
  const dx = x - s.x, dz = z - s.z, f = dx * s.fx + dz * s.fz, u = dx * s.rx + dz * s.rz;
  return f < -SHIELD.th - .1 && f > -SHIELD.behind && Math.abs(u) < SHIELD.half + .2 && -Math.sin(yaw) * s.fx - Math.cos(yaw) * s.fz > .5;
}
