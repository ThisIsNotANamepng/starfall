// Starfall (United Earth Navy) — game-ready hardware numbers. Design rationale lives in story/arsenal.md.
// Scale matches src/fps.js WEAPONS/KINDS and src/fleet-data.js CLASSES. Pure data, no imports.
//
// INFANTRY_WEAPONS field map to src/fps.js WEAPONS:
//   damage=dmg  rpm=rpm  mag=mag  reserve=reserve  reloadSec=reload  spreadDeg=spread  spreadBloom=add  spreadMax=max
//   rangeM=range  [falloffStartM, falloffEndM, falloffMinMult]=fall  headshotMult=head  pellets=pellets
//   hitscan=!proj  projectileSpeed/projectileGrav/splashRadius=proj.{speed,grav,radius}  chargeSec=charge  recoil=kick  aiPrefM=pref
// New optional mechanics (default in brackets): shieldMult [1] multiplies damage dealt to shield points;
//   machineMult [1] vs drones/striders/cores; pierce [0] extra bodies a hitscan shot passes through;
//   chain [0] extra targets within chainRadius hit at chainMult; moveMult [1] wielder speed; zoomFov [52 ADS];
//   melee [false]; ignoresArmor [false] bypasses ENEMY_KINDS.armor; fuseSec (grenades); effect: 'smoke'|'stun' (see arsenal.md §1.4); ammoPool 'concord'|'vharek'.
// slot: 'secondary' | 'primary' | 'heavy' | 'melee' | 'grenade' | 'npc' (enemy-only).
export const INFANTRY_WEAPONS = [
  // ---- the existing five: values copied verbatim from src/fps.js ----
  { id: 'sidearm', name: 'PS-4 Vesper Pulse Sidearm', faction: 'concord', slot: 'secondary', auto: false, damage: 30, rpm: 380, mag: 12, reserve: 72, reloadSec: 1.2,
    spreadDeg: .3, spreadBloom: .55, spreadMax: 2.4, rangeM: 70, falloffStartM: 22, falloffEndM: 60, falloffMinMult: .5, headshotMult: 2, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: 1, aiPrefM: 10, ammoPool: 'concord', notes: 'Infinite reserve in-engine (softlock guard). Fast draw.' },
  { id: 'rifle', name: 'Tessa-9 Pulse Rifle', faction: 'concord', slot: 'primary', auto: true, damage: 15, rpm: 620, mag: 32, reserve: 160, reloadSec: 1.9,
    spreadDeg: .45, spreadBloom: .3, spreadMax: 3.4, rangeM: 90, falloffStartM: 30, falloffEndM: 80, falloffMinMult: .6, headshotMult: 1.6, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: .55, aiPrefM: 13, ammoPool: 'concord', notes: 'Baseline. Every other weapon is tuned against it.' },
  { id: 'scatter', name: 'Breaker M3 Scattergun', faction: 'concord', slot: 'primary', auto: false, damage: 10, rpm: 72, mag: 6, reserve: 30, reloadSec: 2.5,
    spreadDeg: 4.2, spreadBloom: 1, spreadMax: 6, rangeM: 30, falloffStartM: 6, falloffEndM: 26, falloffMinMult: .15, headshotMult: 1.25, pellets: 9, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: 2.4, aiPrefM: 5, ammoPool: 'concord', notes: '90 dmg point-blank; one-shots a trooper inside 6 m.' },
  { id: 'lance', name: 'SL-2 Shardlight Lance', faction: 'concord', slot: 'heavy', auto: false, damage: 135, rpm: 45, mag: 4, reserve: 16, reloadSec: 2.9,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 220, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 2.5, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: .75, recoil: 2.8, aiPrefM: 26, zoomFov: 26, shieldMult: 1.25, blockedBySmoke: true, ammoPool: 'concord',
    notes: 'NEW: shieldMult 1.25 (shard-light vs shard-field). Beam is stopped by Murk smoke.' },
  { id: 'launcher', name: 'Maelstrom PL-6 Plasma Launcher', faction: 'concord', slot: 'heavy', auto: false, damage: 125, rpm: 48, mag: 3, reserve: 9, reloadSec: 3.1,
    spreadDeg: .3, spreadBloom: 0, spreadMax: .3, rangeM: 120, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 30, projectileGrav: 5, splashRadius: 5.5, chargeSec: 0, recoil: 3.2, aiPrefM: 15, machineMult: 1.2, ammoPool: 'concord',
    notes: 'Splash falls off linearly to 15% at edge; self-damage 50%.' },
  // ---- new UEN issue ----
  { id: 'carbine', name: 'PC-7 Kestrel Pulse Carbine', faction: 'concord', slot: 'primary', auto: true, damage: 13, rpm: 900, mag: 40, reserve: 200, reloadSec: 1.6,
    spreadDeg: .7, spreadBloom: .22, spreadMax: 3.8, rangeM: 50, falloffStartM: 12, falloffEndM: 40, falloffMinMult: .45, headshotMult: 1.4, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: .4, aiPrefM: 8, moveMult: 1.06, ammoPool: 'concord',
    notes: 'Corridor gun. 195 dps inside 12 m vs rifle 155; loses past 25 m. Fastest swap (0.3 s).' },
  { id: 'marksman', name: 'M-12 Longwatch Marksman Rifle', faction: 'concord', slot: 'primary', auto: false, damage: 52, rpm: 120, mag: 10, reserve: 50, reloadSec: 2.3,
    spreadDeg: .08, spreadBloom: .9, spreadMax: 2.2, rangeM: 180, falloffStartM: 70, falloffEndM: 160, falloffMinMult: .75, headshotMult: 2.2, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: 1.4, aiPrefM: 30, zoomFov: 34, ammoPool: 'concord',
    notes: 'Headshot (114) one-shots troopers. Bloom punishes spam: pace shots ~0.6 s for full accuracy.' },
  { id: 'lmg', name: 'SPG-14 Hadrin Squad Pulse Gun', faction: 'concord', slot: 'primary', auto: true, damage: 16, rpm: 600, mag: 90, reserve: 180, reloadSec: 4.4,
    spreadDeg: .6, spreadBloom: .16, spreadMax: 4.2, rangeM: 100, falloffStartM: 35, falloffEndM: 90, falloffMinMult: .6, headshotMult: 1.4, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: .6, aiPrefM: 16, moveMult: .82, ammoPool: 'concord',
    notes: '"The Kettle". Crouched/ADS spread x0.5 extra. Long reload is the price of 90 rounds. +1 dmg over rifle matters vs armor.' },
  { id: 'coil', name: 'KR-3 Hammerwright Coil Rifle', faction: 'concord', slot: 'heavy', auto: false, damage: 95, rpm: 60, mag: 5, reserve: 20, reloadSec: 2.8,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 250, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 2, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: .35, recoil: 3, aiPrefM: 28, zoomFov: 30, pierce: 2, shieldMult: .7, ignoresArmor: true, ammoPool: 'concord',
    notes: 'Kinetic slug: ignores armor (see ENEMY_KINDS.armor), pierces 2 bodies, passes through smoke, weak vs shields.' },
  { id: 'arc', name: 'AP-2 Cutter Arc Projector', faction: 'concord', slot: 'heavy', auto: true, damage: 12, rpm: 600, mag: 100, reserve: 200, reloadSec: 2,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 14, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: .15, aiPrefM: 8, shieldMult: 2.2, hullMult: .8, machineMult: 2, ignoresArmor: true, chain: 2, chainRadius: 4, chainMult: .6, ammoPool: 'concord',
    notes: 'Continuous auto-locking arc to nearest target in a 10-degree cone. Strips shields, fries drones, weak vs flesh (hullMult .8), conducts through armor.' },
  // ---- captured Vharek ----
  { id: 'rivet', name: 'Ghor-pattern Rivet Driver ("Nailer")', faction: 'vharek', slot: 'primary', auto: true, damage: 34, rpm: 240, mag: 16, reserve: 64, reloadSec: 2.6,
    spreadDeg: .5, spreadBloom: .35, spreadMax: 2.6, rangeM: 80, falloffStartM: 25, falloffEndM: 70, falloffMinMult: .6, headshotMult: 1.75, pellets: 1, hitscan: false,
    projectileSpeed: 90, projectileGrav: 2, splashRadius: 0, chargeSec: 0, recoil: 1.6, aiPrefM: 14, shieldMult: .7, ammoPool: 'vharek',
    notes: 'Glowing hot rivets; slow enough to lead. Ammo only from Vharek drops. Sticks in walls (decal).' },
  { id: 'hookaxe', name: 'Khal Boarding Hook-Axe', faction: 'vharek', slot: 'melee', auto: false, damage: 110, rpm: 60, mag: 0, reserve: 0, reloadSec: 0,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 2.2, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: 1.2, aiPrefM: 1.5, melee: true, ignoresArmor: true, backstabMult: 1.5, moveMult: 1.1,
    notes: 'Quick-melee on V for any loadout once picked up. One-hits troopers; pries DOOR tiles open in 1 s instead of 3.' },
  // ---- grenades (slot G, separate count; mag = carried, reserve = max) ----
  { id: 'frag', name: 'G-1 Splinter Grenade', faction: 'concord', slot: 'grenade', auto: false, damage: 120, rpm: 60, mag: 2, reserve: 4, reloadSec: 0,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 25, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 16, projectileGrav: 9.8, splashRadius: 5, chargeSec: 0, recoil: 0, aiPrefM: 12, fuseSec: 2.2, ammoPool: 'concord', notes: 'Bounces. Cook by holding.' },
  { id: 'arcgren', name: 'G-4 Tinder Arc Grenade', faction: 'concord', slot: 'grenade', auto: false, damage: 40, rpm: 60, mag: 2, reserve: 4, reloadSec: 0,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 25, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 16, projectileGrav: 9.8, splashRadius: 6, chargeSec: 0, recoil: 0, aiPrefM: 12, fuseSec: 1.2, shieldMult: 4, machineMult: 2, effect: 'stun', stunSec: 3, ammoPool: 'concord',
    notes: '160 to shields. Stuns machines 3 s, drops Bulwark slab shields, detonates Sapper limpets.' },
  { id: 'smoke', name: 'G-7 Murk Obscurant', faction: 'concord', slot: 'grenade', auto: false, damage: 0, rpm: 60, mag: 1, reserve: 3, reloadSec: 0,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 25, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 16, projectileGrav: 9.8, splashRadius: 7, chargeSec: 0, recoil: 0, aiPrefM: 12, fuseSec: 1, effect: 'smoke', durationSec: 12, ammoPool: 'concord',
    notes: 'Metallic aerosol: blocks AI line of sight, lance beams and drone sensors for 12 s. Coil slugs pass through.' },
  // ---- enemy-only (slot npc); stinger and ravager are verbatim from src/fps.js ----
  { id: 'stinger', name: 'Drone Stinger', faction: 'vharek', slot: 'npc', auto: true, damage: 8, rpm: 260, mag: 10, reserve: 0, reloadSec: 1.5,
    spreadDeg: 1.2, spreadBloom: .2, spreadMax: 2.5, rangeM: 60, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 42, splashRadius: 0, chargeSec: 0, recoil: 0, aiPrefM: 9, notes: 'Existing.' },
  { id: 'ravager', name: 'Ravager Siege Projector', faction: 'vharek', slot: 'npc', auto: true, damage: 48, rpm: 55, mag: 5, reserve: 0, reloadSec: 2.4,
    spreadDeg: 1, spreadBloom: 0, spreadMax: 1, rangeM: 100, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 28, splashRadius: 4, chargeSec: 0, recoil: 0, aiPrefM: 14, notes: 'Existing (Archon).' },
  { id: 'spike', name: 'Drask Spike-Thrower', faction: 'vharek', slot: 'npc', auto: false, damage: 45, rpm: 40, mag: 4, reserve: 0, reloadSec: 2.8,
    spreadDeg: .05, spreadBloom: 0, spreadMax: 0, rangeM: 200, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: .9, recoil: 0, aiPrefM: 35, shieldMult: .7, notes: 'Charge = visible red ranging-laser telegraph (0.9 s) before the shot.' },
  { id: 'grinder', name: 'Grinder Scatter-Bore', faction: 'vharek', slot: 'npc', auto: false, damage: 8, rpm: 80, mag: 5, reserve: 0, reloadSec: 2.2,
    spreadDeg: 5, spreadBloom: 1, spreadMax: 6.5, rangeM: 20, falloffStartM: 5, falloffEndM: 18, falloffMinMult: .2, headshotMult: 1, pellets: 8, hitscan: true,
    projectileSpeed: 0, splashRadius: 0, chargeSec: 0, recoil: 0, aiPrefM: 4, notes: 'Breacher shotgun; scrap-metal charge.' },
  { id: 'strider_gun', name: 'Strider Chain-Driver', faction: 'vharek', slot: 'npc', auto: true, damage: 22, rpm: 180, mag: 30, reserve: 0, reloadSec: 3.5,
    spreadDeg: 1.4, spreadBloom: .1, spreadMax: 3, rangeM: 90, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 55, splashRadius: 1.5, chargeSec: 0, recoil: 0, aiPrefM: 18, notes: '1 s spin-up whine before first shot (audio cue).' },
  { id: 'mite_charge', name: 'Mite Shaped Charge', faction: 'vharek', slot: 'npc', auto: false, damage: 60, rpm: 60, mag: 1, reserve: 0, reloadSec: 0,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 2.5, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 0, splashRadius: 3, chargeSec: .5, recoil: 0, aiPrefM: 0, notes: 'Detonates on contact or death after 0.5 s chirp. Kills itself.' },
  { id: 'limpet', name: 'Sapper Limpet Mine', faction: 'vharek', slot: 'npc', auto: false, damage: 90, rpm: 6, mag: 3, reserve: 0, reloadSec: 0,
    spreadDeg: 0, spreadBloom: 0, spreadMax: 0, rangeM: 3, falloffStartM: 0, falloffEndM: 0, falloffMinMult: 1, headshotMult: 1, pellets: 1, hitscan: false,
    projectileSpeed: 0, splashRadius: 4, chargeSec: 1.5, recoil: 0, aiPrefM: 0, ignoresArmor: true, notes: 'Placed, arms after 1.5 s, trips at 3 m. 10 hp: shootable. Red blink every 1 s.' },
];

// Same scale as src/fps.js KINDS (player = 100 hp + 100 shield). New optional fields:
//   armor [0] flat damage removed from every hit on hp (not shield), min 25% of the hit gets through; weapons with ignoresArmor skip it. Applied per pellet.
//   accuracy: multiplier on AI aim quality, 1 = current trooper. secondaryWeaponId, scale, fly, machine (arc/EMP bonus), slab (frontal shield hp).
// behavior ids: existing AI = 'hunt' (default). New ones are specified in story/arsenal.md §2.
export const ENEMY_KINDS = [
  { id: 'trooper', name: 'Vharek Trooper', hp: 85, shield: 0, armor: 0, speed: 4.3, weaponId: 'rifle', accuracy: 1, behavior: 'hunt',
    notes: 'Existing. Lore-correct weapon is rivet; swap weaponId to "rivet" when that weapon ships.' },
  { id: 'brute', name: 'Vharek Heavy', hp: 330, shield: 0, armor: 2, speed: 2.7, scale: 1.3, weaponId: 'scatter', accuracy: .8, behavior: 'hunt',
    notes: 'Existing + armor 2: rifle 15->13, scattergun pellet 10->8. Use lance/coil/launcher.' },
  { id: 'warden', name: 'Vharek Warden', hp: 260, shield: 120, armor: 2, speed: 4.4, scale: 1.14, weaponId: 'lance', secondaryWeaponId: 'rifle', accuracy: 1.25, behavior: 'hunt',
    notes: 'Existing. Only Vharek infantry with a skinfield. Arc/lance/arc-grenade strip it.' },
  { id: 'drone', name: 'Vharek Drone', hp: 45, shield: 0, armor: 0, speed: 6, fly: true, machine: true, weaponId: 'stinger', accuracy: .9, behavior: 'hunt', notes: 'Existing.' },
  { id: 'archon', name: 'Archon Dravak Sool', hp: 3000, shield: 300, armor: 4, speed: 3.6, scale: 1.7, weaponId: 'ravager', secondaryWeaponId: 'rifle', accuracy: 1.3, behavior: 'boss', notes: 'Existing boss.' },
  // ---- new ----
  { id: 'spotter', name: 'Vharek Spotter', hp: 80, shield: 0, armor: 0, speed: 3.8, weaponId: 'spike', accuracy: 1.6, behavior: 'snipe',
    notes: 'Holds 30-45 m on a long sightline, relocates after 2 shots. Red ranging laser is the tell. Counter: smoke, flank, marksman.' },
  { id: 'bulwark', name: 'Vharek Bulwark', hp: 200, shield: 0, armor: 3, slab: 400, speed: 3.2, scale: 1.2, weaponId: 'rivet', accuracy: .9, behavior: 'escort',
    notes: 'Frontal slab (90-degree arc, 400 hp, blocks shots and AI fire for allies behind). Arc grenade drops slab 4 s; coil pierces it.' },
  { id: 'breacher', name: 'Vharek Breacher', hp: 140, shield: 0, armor: 3, speed: 5.2, weaponId: 'grinder', secondaryWeaponId: 'hookaxe', accuracy: .85, behavior: 'rush',
    notes: 'Enters through doors first, charges in a straight line, melees at 2 m. Counter: scattergun, LMG, stepping sideways.' },
  { id: 'sapper', name: 'Vharek Sapper', hp: 70, shield: 0, armor: 0, speed: 4.8, weaponId: 'rivet', secondaryWeaponId: 'limpet', accuracy: .8, behavior: 'sapper',
    notes: 'Mines chokepoints and objectives (max 3 live limpets), flees when engaged. Counter: shoot mines, arc grenade, kill first.' },
  { id: 'mite', name: 'Mite Swarm Drone', hp: 20, shield: 0, armor: 0, speed: 7.5, fly: true, machine: true, scale: .6, weaponId: 'mite_charge', accuracy: 1, behavior: 'kamikaze',
    notes: 'Arrives in packs of 4-6 from vents. Counter: arc projector, carbine, falling back through a door.' },
  { id: 'strider', name: 'Vharek Siege Strider', hp: 900, shield: 0, armor: 6, speed: 2.2, scale: 1.8, machine: true, weaponId: 'strider_gun', secondaryWeaponId: 'ravager', accuracy: .9, behavior: 'siege',
    notes: 'Four-legged heavy drone. Rear reactor vent takes x2 damage and ignores armor. Arc stun 3 s. Counter: coil, launcher, flank.' },
];

// ---------------------------------------------------------------- fleet ----------------------------------------------------------------
// Same raw scale as src/fleet-data.js (fleet.js then applies dmg x0.6 global pacing, enemy HP x1.7).
// vsShield/vsHull are the damage() multipliers; pulse/beam/torp copy fleet.js exactly (sm/hm in damage()).
// armorPen: fraction of the target's armor ignored. pdKill: chance one PD/flak shot destroys one of these. jammable: EW can break lock.
export const SHIP_WEAPONS = [
  { type: 'pulse', name: 'Pulse cannon', faction: 'both', vsShield: 1, vsHull: 1, armorPen: 0, projectileSpeed: 250, pdKill: 0, jammable: false,
    desc: 'Ionized-gas packets. Workhorse vs light hulls and strike craft. Shredded by armor.', counters: 'frigates, fighters, pods', counteredBy: 'armor' },
  { type: 'beam', name: 'Lance battery', faction: 'both', vsShield: 1.4, vsHull: .8, armorPen: .5, projectileSpeed: 0, pdKill: 0, jammable: false,
    desc: 'Shard-light beam, hitscan, charge-limited. Strips shield envelopes.', counters: 'shields', counteredBy: 'range, evasive small hulls (hit x0.85 vs radius<11)' },
  { type: 'torp', name: 'Plasma torpedo', faction: 'both', vsShield: .5, vsHull: 1.8, armorPen: .5, projectileSpeed: 60, pdKill: .5, jammable: true,
    desc: 'Contained plasma bolt in a magnetic bottle, homing. Hull-killer once shields are down.', counters: 'hull, armor', counteredBy: 'PD, flak, EW, shields up' },
  { type: 'pd', name: 'Point defense', faction: 'both', vsShield: 1, vsHull: 1, armorPen: 0, projectileSpeed: 0, pdKill: 0, jammable: false,
    desc: 'Short pulse turret slaved to fire control. One target per shot.', counters: 'torpedoes, missiles, fighters, mines', counteredBy: 'saturation' },
  { type: 'repair', name: 'Shield projector', faction: 'both', vsShield: 1, vsHull: .4, armorPen: 0, projectileSpeed: 0, pdKill: 0, jammable: false,
    desc: 'Lends shard envelope to an ally; hull repair at 40% once shields are full.', counters: 'attrition', counteredBy: 'focus fire, EW' },
  // ---- new ----
  { type: 'rail', name: 'Spinal coil driver', faction: 'both', vsShield: .8, vsHull: 1.2, armorPen: .75, projectileSpeed: 320, pdKill: 0, jammable: false,
    desc: 'Fixed keel-length coil gun, 10-degree arc: the whole ship aims. Unstoppable once fired; slow.', counters: 'armor, big slow hulls', counteredBy: 'small fast ships (dodge), flanking' },
  { type: 'missile', name: 'Guided missile rack', faction: 'both', vsShield: 1, vsHull: 1, armorPen: 0, projectileSpeed: 85, salvo: 6, homing: true, pdKill: .6, jammable: true,
    desc: 'Six-cell salvo of small seeker missiles; out-range every gun.', counters: 'low-PD ships, retreating targets', counteredBy: 'PD, flak, EW' },
  { type: 'flak', name: 'Flak battery', faction: 'both', vsShield: 1, vsHull: 1, armorPen: 0, projectileSpeed: 0, splash: 22, pdKill: .7, jammable: false,
    desc: 'Proximity-fused canister bursts; hits every fighter, missile and mine in the burst radius.', counters: 'swarms, missile salvos, minefields', counteredBy: 'ships (useless vs hulls: dmg vs ships x0.25)' },
  { type: 'mine', name: 'Proximity mine', faction: 'both', vsShield: .6, vsHull: 1.4, armorPen: .3, projectileSpeed: 0, triggerRadius: 25, armSec: 2, lifeSec: 60, hp: 5, pdKill: 1, jammable: false,
    desc: 'Stationary cluster charge. Laid by ability.', counters: 'pursuers, big slow ships', counteredBy: 'PD/flak sweep, sensors (mines visible within 120)' },
  { type: 'ew', name: 'Jammer array', faction: 'both', vsShield: 0, vsHull: 0, armorPen: 0, projectileSpeed: 0, pdKill: 0, jammable: false, lockBreakPerSec: .35, accuracyMalus: .15,
    desc: 'Passive bubble: enemy torpedoes/missiles inside lose lock (35%/s), enemy gun accuracy -15%.', counters: 'torpedoes, missiles', counteredBy: 'kill the emitter (fragile), beams/rails unaffected' },
  { type: 'boarding', name: 'Boarding pod launcher', faction: 'both', vsShield: 0, vsHull: 1, armorPen: 1, projectileSpeed: 50, podHp: 30, pdKill: .25, jammable: false,
    desc: 'Pod bounces off any envelope above 15%; otherwise latches: damage over 8 s + one random enemy weapon offline 10 s.', counters: 'crippled/unshielded ships', counteredBy: 'shields, PD, pulse' },
  { type: 'craft', name: 'Strike craft wing', faction: 'both', vsShield: 1, vsHull: 1, armorPen: 0, projectileSpeed: 0, pdKill: 0, jammable: false,
    desc: 'See STRIKE_CRAFT. Carriers launch interceptors by default.', counters: 'anything beyond gun range', counteredBy: 'PD, flak, interceptors' },
];

// hp/dmg on the scale of fleet.js fighters (hp 14). 'interceptor' is today's fighter.
export const STRIKE_CRAFT = [
  { id: 'interceptor', concordName: 'Kite interceptor', dominionName: 'Gnat drone', hp: 14, speed: 120, weapon: 'pulse', damage: 4, cooldown: .6, range: 60, role: 'Kills craft, missiles and pods; harasses.' },
  { id: 'bomber', concordName: 'Harrow torpedo bomber', dominionName: 'Wasp torpedo drone', hp: 24, speed: 80, weapon: 'torp', damage: 60, cooldown: 0, range: 120, role: 'One torpedo, then returns to rearm (12 s).' },
  { id: 'sloop', concordName: 'Threshold boarding cutter', dominionName: 'Tithe-pod', hp: 30, speed: 60, weapon: 'boarding', damage: 40, cooldown: 0, range: 20, role: 'Delivers a boarding team; same rules as boarding pods.' },
];

// SHIP_CLASSES weapons: dirDeg relative to bow (+ starboard), arcDeg full arc, count = identical mounts (spread offsets along the hull).
// To transplant: lance -> lance(dir, arc, off, damage, range, cooldown, name); pulse -> pulse(...); torp -> torp(off, damage, range, cooldown); pd -> pd(off).
// armor: flat reduction per hit on HULL damage after pacing; at least 25% of each hit always lands. Suggest Dominion tilt +1 armor.
const W = (type, name, dirDeg, arcDeg, damage, range, cooldown, count = 1) => ({ type, name, dirDeg, arcDeg, damage, range, cooldown, count });
const PD = n => W('pd', 'Point defense', 0, 180, 7, 90, .32, n);
const FLAK = n => W('flak', 'Flak battery', 0, 360, 9, 140, .9, n);
export const SHIP_CLASSES = [
  { id: 'frigate', concordName: 'Wayfinder Scout', dominionName: 'Talon Raider', code: 'FR', role: 'Scout / skirmisher', cost: 2,
    hull: 220, shield: 140, armor: 0, speed: 62, accel: 1.8, turn: 1.9, sensor: 560, radius: 9, style: 'orbit', prefRange: 150,
    weapons: [W('pulse', 'Pulse cannon', 0, 110, 9, 190, .5, 2), PD(1)],
    ability: { id: 'burn', name: 'Emergency Burn', cooldown: 22, duration: 5, desc: 'Engines to 220% for 5s' },
    desc: 'Unchanged. Spots for the fleet; dodges spinal drivers; dies to flak and anything that catches it.' },
  { id: 'missile', concordName: 'Quiver Missile Frigate', dominionName: 'Sleet Rocket Frigate', code: 'MF', role: 'Stand-off fire support', cost: 4,
    hull: 300, shield: 220, armor: 0, speed: 44, accel: 1.2, turn: 1.1, sensor: 560, radius: 12, style: 'standoff', prefRange: 400,
    weapons: [W('missile', 'Guided missile rack', 0, 360, 26, 440, 7, 2), W('pulse', 'Pulse cannon', 0, 180, 11, 215, .7), PD(1)],
    ability: { id: 'mines', name: 'Mine Curtain', cooldown: 28, duration: 0, desc: 'Drop 6 proximity mines astern' },
    desc: 'Outranges every gun line and kites. Salvos die to PD, flak and jammers; helpless if caught.' },
  { id: 'destroyer', concordName: 'Sentinel Escort', dominionName: 'Fang Destroyer', code: 'DD', role: 'Escort', cost: 4,
    hull: 420, shield: 260, armor: 1, speed: 46, accel: 1.3, turn: 1.2, sensor: 480, radius: 13, style: 'face', prefRange: 190,
    weapons: [W('pulse', 'Pulse cannon', 0, 120, 13, 220, .7, 2), W('beam', 'Light lance', 0, 50, 34, 240, 2.2), W('torp', 'Plasma torpedo', 0, 28, 90, 300, 9), PD(2)],
    ability: { id: 'salvo', name: 'Torpedo Salvo', cooldown: 26, duration: 0, desc: 'Launch 4 plasma torpedoes at once' },
    desc: 'Unchanged stats + armor 1. The PD umbrella that makes torpedo and missile doctrine expensive.' },
  { id: 'command', concordName: 'Chorus Command Ship', dominionName: 'Shroud Jammer', code: 'EW', role: 'Electronic warfare / command', cost: 6,
    hull: 440, shield: 400, armor: 1, speed: 40, accel: 1.1, turn: 1.0, sensor: 820, radius: 15, style: 'standoff', prefRange: 330,
    weapons: [W('ew', 'Jammer array', 0, 360, 0, 300, 0), W('pulse', 'Pulse cannon', 0, 180, 11, 215, .7, 2), FLAK(1), PD(2)],
    ability: { id: 'blackout', name: 'Blackout', cooldown: 36, duration: 7, desc: 'Enemies within 380: sensors 150, guided weapons lose lock, 7s' },
    desc: 'Longest sensors in the game; its bubble breaks torpedo and missile locks. Fragile and a priority target.' },
  { id: 'support', concordName: 'Mender Support Tender', dominionName: 'Anvil Forge-Tender', code: 'SP', role: 'Support', cost: 5,
    hull: 380, shield: 420, armor: 1, speed: 40, accel: 1.1, turn: 1.0, sensor: 500, radius: 14, style: 'standoff', prefRange: 300,
    weapons: [W('repair', 'Shield projector', 0, 180, 16, 240, .5), W('pulse', 'Pulse cannon', 0, 180, 11, 215, .7), PD(2)],
    ability: { id: 'drones', name: 'Repair Drones', cooldown: 30, duration: 6, desc: 'Repair hulls of all friendlies within 240 for 6s' },
    desc: 'Unchanged + armor 1. Wins attrition; boarding pods and missiles hunt it.' },
  { id: 'assault', concordName: 'Threshold Assault Transport', dominionName: 'Grapple Boarding Ship', code: 'AS', role: 'Boarding / assault', cost: 6,
    hull: 640, shield: 260, armor: 4, speed: 42, accel: 1.1, turn: .9, sensor: 460, radius: 16, style: 'face', prefRange: 120,
    weapons: [W('pulse', 'Pulse cannon', 0, 140, 12, 200, .7, 4), W('boarding', 'Boarding pod launcher', 0, 90, 40, 180, 16, 2), PD(2)],
    ability: { id: 'board', name: 'Grapple & Board', cooldown: 40, duration: 8, desc: 'Latch a shieldless ship <35% hull within 90; hold 8s to capture' },
    desc: 'Armored brick that closes and takes ships. Useless against healthy shields; lances and torpedoes kill it on approach.' },
  { id: 'cruiser', concordName: 'Horizon Cruiser', dominionName: 'Reaver Cruiser', code: 'CR', role: 'Line cruiser', cost: 7,
    hull: 700, shield: 480, armor: 2, speed: 36, accel: .9, turn: .8, sensor: 520, radius: 18, style: 'face', prefRange: 250,
    weapons: [W('beam', 'Lance battery', 0, 75, 55, 290, 2.6, 2), W('pulse', 'Pulse cannon', -90, 100, 11, 215, .7), W('pulse', 'Pulse cannon', 90, 100, 11, 215, .7),
      W('torp', 'Plasma torpedo', 0, 28, 130, 340, 11, 2), PD(1)],
    ability: { id: 'overcharge', name: 'Shield Overcharge', cooldown: 32, duration: 6, desc: 'Restore 45% shields, 4x regen for 6s' },
    desc: 'Unchanged + armor 2. The balanced reference hull.' },
  { id: 'battlecruiser', concordName: 'Vigil Battlecruiser', dominionName: 'Cleaver Ram-Cruiser', code: 'BC', role: 'Heavy strike', cost: 10,
    hull: 1050, shield: 620, armor: 3, speed: 34, accel: .8, turn: .62, sensor: 520, radius: 22, style: 'face', prefRange: 360,
    weapons: [W('rail', 'Spinal coil driver', 0, 10, 190, 480, 6.5), W('beam', 'Lance battery', 0, 70, 55, 290, 2.6, 2), W('pulse', 'Pulse cannon', -90, 100, 11, 215, .7),
      W('pulse', 'Pulse cannon', 90, 100, 11, 215, .7), W('torp', 'Plasma torpedo', 0, 28, 130, 340, 11), FLAK(1), PD(1)],
    ability: { id: 'driver', name: 'Full Charge', cooldown: 30, duration: 0, desc: 'Next driver shot x2.5 damage and pierces every ship in line' },
    desc: 'Cruiser speed, battleship reach. The spinal driver kills armor at 480; anything small and fast dodges it.' },
  { id: 'carrier', concordName: 'Haven Carrier', dominionName: 'Hive Drone-Carrier', code: 'CV', role: 'Carrier', cost: 10,
    hull: 900, shield: 500, armor: 2, speed: 26, accel: .6, turn: .5, sensor: 620, radius: 24, style: 'standoff', prefRange: 420, hangar: 6,
    weapons: [W('pulse', 'Pulse cannon', 0, 180, 11, 215, .7, 2), PD(3)],
    ability: { id: 'scramble', name: 'Scramble Wing', cooldown: 34, duration: 0, desc: 'Immediately launch 4 extra interceptors' },
    desc: 'Unchanged + armor 2. Optional: hangar mix (STRIKE_CRAFT) 4 interceptors + 2 bombers.' },
  { id: 'battleship', concordName: 'Bastion Battleship', dominionName: 'Maul Dreadnought', code: 'BB', role: 'Heavy line', cost: 12,
    hull: 1500, shield: 900, armor: 4, speed: 22, accel: .5, turn: .42, sensor: 480, radius: 26, style: 'broadside', prefRange: 270,
    weapons: [W('beam', 'Heavy lance', 0, 62, 95, 360, 3.4, 2), W('beam', 'Lance battery', -90, 72, 50, 300, 2.8, 2), W('beam', 'Lance battery', 90, 72, 50, 300, 2.8, 2),
      W('pulse', 'Pulse cannon', 0, 140, 14, 230, .7), W('pulse', 'Pulse cannon', 180, 140, 14, 230, .7), W('torp', 'Plasma torpedo', 0, 28, 150, 350, 11, 2), PD(2)],
    ability: { id: 'alpha', name: 'Alpha Strike', cooldown: 38, duration: 6, desc: 'All batteries recharge instantly, 2x fire rate for 6s' },
    desc: 'Unchanged + armor 4. Wins any straight fight; loses to being outranged, boarded when crippled, or mined.' },
];

// Integrity self-check: node -e "import('./story/arsenal-data.js').then(m=>m.selfCheck())"
export function selfCheck() {
  const wid = new Set(INFANTRY_WEAPONS.map(w => w.id)), stype = new Set(SHIP_WEAPONS.map(w => w.type));
  const bad = [];
  if (wid.size !== INFANTRY_WEAPONS.length) bad.push('duplicate weapon id');
  for (const k of ENEMY_KINDS) for (const w of [k.weaponId, k.secondaryWeaponId]) if (w && !wid.has(w)) bad.push(`${k.id}: unknown weapon ${w}`);
  for (const c of SHIP_CLASSES) for (const w of c.weapons) if (!stype.has(w.type)) bad.push(`${c.id}: unknown ship weapon ${w.type}`);
  if (new Set(SHIP_CLASSES.map(c => c.code)).size !== SHIP_CLASSES.length) bad.push('duplicate ship code');
  if (bad.length) throw new Error(bad.join('; '));
  return true;
}
