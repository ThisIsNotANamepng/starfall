// FPS weapon and unit tables, derived from story/arsenal-data.js (the single source for the numbers).
import { INFANTRY_WEAPONS, ENEMY_KINDS } from '../story/arsenal-data.js';

export const WEAPONS = {};
for (const w of INFANTRY_WEAPONS) WEAPONS[w.id] = {
  key: w.id, name: w.name.replace(/ \(.*\)$/, ''), slot: w.slot, auto: !!w.auto, dmg: w.damage, rpm: w.rpm, mag: w.mag, reserve: w.reserve, reload: w.reloadSec,
  spread: w.spreadDeg, add: w.spreadBloom, max: w.spreadMax, range: w.rangeM, fall: w.falloffEndM ? [w.falloffStartM, w.falloffEndM, w.falloffMinMult] : null, head: w.headshotMult,
  pellets: w.pellets > 1 ? w.pellets : 0, proj: w.hitscan ? null : { speed: w.projectileSpeed, grav: w.projectileGrav || 0, radius: w.splashRadius || 0 },
  charge: w.chargeSec || 0, kick: w.recoil, pref: w.aiPrefM, shieldMult: w.shieldMult || 1, hullMult: w.hullMult || 1, machineMult: w.machineMult || 1, pierce: w.pierce || 0,
  chain: w.chain || 0, chainRadius: w.chainRadius || 0, chainMult: w.chainMult || 0, moveMult: w.moveMult || 1, zoomFov: w.zoomFov || 52, melee: !!w.melee, ignoresArmor: !!w.ignoresArmor,
  backstab: w.backstabMult || 1, fuse: w.fuseSec || 0, effect: w.effect || null, stunSec: w.stunSec || 0, duration: w.durationSec || 0, pool: w.ammoPool || 'concord', smokeBlocks: !!w.blockedBySmoke || w.id === 'spike',
  beam: w.id === 'lance' || w.id === 'spike', slug: w.id === 'coil',
};
// player weapon bar order (keys 1-9, 0, -, =) and grenade types (G throws, H cycles)
export const ARSENAL = ['sidearm', 'rifle', 'scatter', 'lance', 'launcher', 'carbine', 'marksman', 'lmg', 'coil', 'arc', 'rivet', 'hookaxe'];
export const GRENADES = ['frag', 'arcgren', 'smoke'];
// first campaign mission index (0-based) at which each item is issued. The first four follow story/campaign.js `newWeapon` (frags are issued from mission 1); the rest are spread over missions 8-18.
export const UNLOCK = { sidearm: 0, rifle: 0, scatter: 2, lance: 4, launcher: 6, carbine: 7, frag: 0, marksman: 9, smoke: 10, lmg: 11, arcgren: 12, coil: 13, rivet: 14, arc: 15, hookaxe: 17 };
export const unlockedAt = i => [...ARSENAL, ...GRENADES].filter(k => UNLOCK[k] <= i);

// campaign/engine ids differ from the arsenal's names for three units
const IDS = { spotter: 'sniper', sapper: 'saboteur', strider: 'walker' };
const EXTRA = { // engine-side fields the data file does not carry: collision radius, charge stretch, hit shape
  brute: { r: .55 }, archon: { r: .7 }, bulwark: { r: .55 }, breacher: { r: .48 }, walker: { r: .9, big: 1 }, mite: { r: .3 }, drone: { r: .45 }, sniper: { chargeMul: 1.33, sight: 70 },
};
export const KINDS = {
  player: { hp: 100, shield: 100, speed: 5, w: [] },
  officer: { hp: 120, shield: 50, speed: 4.6, w: ['rifle'] },
  torv: { hp: 260, shield: 60, speed: 4.2, scale: 1.12, r: .46, w: ['scatter'] },
  vip: { hp: 400, shield: 150, speed: 4.6, w: ['sidearm'] },
  core: { hp: 260, static: true, machine: true, r: .75, w: [], label: 'Reactor Cradle' },
  guard: { hp: 400, static: true, machine: true, r: .8, w: [], label: 'Objective' },
  limpet: { hp: 10, static: true, machine: true, r: .25, w: [], label: 'Limpet Charge' },
};
for (const k of ENEMY_KINDS) { const id = IDS[k.id] || k.id;
  KINDS[id] = { hp: k.hp, shield: k.shield || 0, armor: k.armor || 0, speed: k.speed, scale: k.scale || 1, fly: !!k.fly, machine: !!k.machine, slab: k.slab || 0, accuracy: k.accuracy || 1,
    behavior: k.behavior || 'hunt', w: [k.weaponId, k.secondaryWeaponId].filter(x => x && x !== 'limpet' && x !== 'hookaxe' && x !== 'mite_charge'), label: k.name.replace('Vharek Spotter', 'Vharek Sniper').replace('Vharek Sapper', 'Vharek Saboteur').replace('Vharek Siege Strider', 'Siege Walker'), ...(EXTRA[id] || {}) }; }
// Atlas combat frame (UEN robot ally): heavy plating, no shield, slow, squad pulse gun.
KINDS.frame = { hp: 300, shield: 0, armor: 6, speed: 4.4, scale: 1.15, r: .5, machine: true, accuracy: 1, behavior: 'hunt', w: ['lmg'], label: 'Atlas Frame' };
KINDS.warden.w = ['lance', 'rifle']; KINDS.archon.w = ['ravager', 'rifle']; KINDS.walker.w = ['strider_gun', 'ravager'];

// Shield points consume their fraction of the incoming hit before hull modifiers and flat armour.
export function damageParts(amount, target, weapon = {}, rear = false) {
  const machine = target.K?.machine || target.machine, armor = target.K?.armor || target.armor || 0;
  const raw = amount * (machine ? weapon.machineMult ?? 1 : 1) * (rear ? 2 : 1), sm = weapon.shieldMult ?? 1;
  const shield = Math.min(target.shield || 0, raw * sm), hull = Math.max(0, raw - shield / sm) * (weapon.hullMult ?? 1);
  return { shield, hp: weapon.ignoresArmor || rear ? hull : Math.max(hull * .25, hull - armor) };
}

// ---- Robot rules (EARTH.md section 5). Robot = any `machine` kind. Living = humans and Vharek.
// No regenerating shield and heavy armour come from KINDS data; vacuum never matters because only the player has an oxygen meter.
export const isRobot = t => !!(t.K?.machine || t.machine);
export const headMult = (weapon, t) => isRobot(t) ? 1 : weapon.head || 1;          // no headshot bonus on robots
export const stunFor = (weapon, t) => isRobot(t) ? weapon.stunSec || (weapon.chain ? .5 : 0) : 0; // arc weapons keep robots stunned
export const ROBOT = { reactMult: 1.25, repair: { frame: { delay: 6, rate: 5 } }, explodes: ['frame', 'walker'],
  blast: { key: 'robot_blast', dmg: 30, proj: { radius: 3.5 } } };               // death splash; boom() spares the dead robot's own team
export const repairRate = (t, sinceHit) => isRobot(t) && ROBOT.repair[t.kind] && sinceHit >= ROBOT.repair[t.kind].delay ? ROBOT.repair[t.kind].rate : 0;
