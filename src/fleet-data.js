import { SHIP_CLASSES } from '../story/arsenal-data.js';
// Ship class data for the fleet-command mode. Hull/speed/cost/names come from story/arsenal-data.js (single source); this file adds mounts, abilities and menu text. Local frame: +x = bow, +z = starboard.
const D = Math.PI / 180;
const pulse = (dir, arc, off, dmg = 11, range = 215, cd = 0.7) => ({ type: 'pulse', name: 'Pulse cannon', dir: dir * D, arc: arc * D, off, dmg, range, cd });
const lance = (dir, arc, off, dmg, range, cd, name = 'Lance battery') => ({ type: 'beam', name, dir: dir * D, arc: arc * D, off, dmg, range, cd });
const torp = (off, dmg, range = 330, cd = 10) => ({ type: 'torp', name: 'Plasma torpedo', dir: 0, arc: 28 * D, off, dmg, range, cd });
const pd = off => ({ type: 'pd', name: 'Point defense', dir: 0, arc: Math.PI, off, dmg: 7, range: 90, cd: 0.32 });
// --- arsenal additions (story/arsenal-data.js) ---
const rail = (off, dmg, range, cd) => ({ type: 'rail', name: 'Spinal coil driver', dir: 0, arc: 5 * D, off, dmg, range, cd });
const missile = (off, dmg = 26, range = 440, cd = 7) => ({ type: 'missile', name: 'Guided missile rack', dir: 0, arc: Math.PI, off, dmg, range, cd, salvo: 6 });
const flak = off => ({ type: 'flak', name: 'Flak battery', dir: 0, arc: Math.PI, off, dmg: 9, range: 140, cd: 0.9, splash: 22 });
const ew = off => ({ type: 'ew', name: 'Jammer array', dir: 0, arc: Math.PI, off, dmg: 0, range: 300, cd: 0 });
const pods = off => ({ type: 'boarding', name: 'Boarding pod launcher', dir: 0, arc: 45 * D, off, dmg: 40, range: 180, cd: 16 });

/** Per damage kind: shield multiplier, hull multiplier, fraction of armor ignored. */
export const DMG = {
  pulse: { sm: 1, hm: 1, pen: 0 }, beam: { sm: 1.4, hm: 0.8, pen: 0.5 }, torp: { sm: 0.5, hm: 1.8, pen: 0.5 },
  rail: { sm: 0.8, hm: 1.2, pen: 0.75 }, missile: { sm: 1, hm: 1, pen: 0 }, mine: { sm: 0.6, hm: 1.4, pen: 0.3 }, board: { sm: 0, hm: 1, pen: 1 },
};

export const CLASSES = {
  frigate: {
    desc: 'Fast and fragile. Circles its prey with pulse cannons; best sensors per credit. Ability: Emergency Burn.',
    weapons: [pulse(0, 110, [6, -2], 9, 190, 0.5), pulse(0, 110, [6, 2], 9, 190, 0.5), pd([-2, 0])],
    ability: { id: 'burn', name: 'Emergency Burn', cd: 22, dur: 5, desc: 'Engines to 220% for 5s' },
  },
  destroyer: {
    desc: 'Screens the fleet: twin point-defense mounts, pulse turrets, a light lance and one torpedo tube. Ability: Torpedo Salvo.',
    weapons: [pulse(0, 120, [5, -4], 13, 220), pulse(0, 120, [5, 4], 13, 220), lance(0, 50, [12, 0], 34, 240, 2.2, 'Light lance'),
      torp([10, 0], 90, 300, 9), pd([-6, -3]), pd([-6, 3])],
    ability: { id: 'salvo', name: 'Torpedo Salvo', cd: 26, dur: 0, desc: 'Launch 4 plasma torpedoes at once' },
  },
  cruiser: {
    desc: 'Balanced backbone of any fleet. Forward lance batteries strip shields, torpedoes finish hulls. Ability: Shield Overcharge.',
    weapons: [lance(0, 75, [16, -3], 55, 290, 2.6), lance(0, 75, [16, 3], 55, 290, 2.6), pulse(-90, 100, [0, -6]), pulse(90, 100, [0, 6]),
      torp([14, -2], 130, 340, 11), torp([14, 2], 130, 340, 11), pd([-10, 0])],
    ability: { id: 'overcharge', name: 'Shield Overcharge', cd: 32, dur: 6, desc: 'Restore 45% shields, 4x regen for 6s' },
  },
  battleship: {
    desc: 'Slow, immense, and ruinous. Heavy bow lances plus broadside batteries; turns like a moon. Ability: Alpha Strike.',
    weapons: [lance(0, 62, [26, -8], 95, 360, 3.4, 'Heavy lance'), lance(0, 62, [26, 8], 95, 360, 3.4, 'Heavy lance'),
      lance(-90, 72, [4, -12], 50, 300, 2.8), lance(-90, 72, [-8, -12], 50, 300, 2.8), lance(90, 72, [4, 12], 50, 300, 2.8), lance(90, 72, [-8, 12], 50, 300, 2.8),
      pulse(0, 140, [10, 0], 14, 230), pulse(180, 140, [-14, 0], 14, 230),
      torp([22, -3], 150, 350, 11), torp([22, 3], 150, 350, 11), pd([0, -8]), pd([0, 8])],
    ability: { id: 'alpha', name: 'Alpha Strike', cd: 38, dur: 6, desc: 'All batteries recharge instantly, 2x fire rate for 6s' },
  },
  carrier: {
    desc: 'Launches wings of interceptors that swarm targets far beyond gun range. Weakly armed itself. Ability: Scramble Wing.',
    hangar: 6,
    weapons: [pulse(0, 180, [8, -8]), pulse(0, 180, [8, 8]), pd([12, 0]), pd([-12, -6]), pd([-12, 6])],
    ability: { id: 'scramble', name: 'Scramble Wing', cd: 34, dur: 0, desc: 'Immediately launch 4 extra interceptors' },
  },
  support: {
    desc: 'A projector beam recharges the shields of the most battered friendly ship in range. Ability: Repair Drones.',
    support: true,
    weapons: [{ type: 'repair', name: 'Shield projector', dir: 0, arc: Math.PI, off: [4, 0], dmg: 16, range: 240, cd: 0.5 },
      pulse(0, 180, [8, 0]), pd([-5, -3]), pd([-5, 3])],
    ability: { id: 'drones', name: 'Repair Drones', cd: 30, dur: 6, desc: 'Repair hulls of all friendlies within 240 for 6s' },
  },
  missile: {
    desc: 'Ripples six-missile salvos from beyond every gun line and kites. Point defense, flak and jammers gut its salvos; helpless if caught. Ability: Mine Curtain.',
    weapons: [missile([3, -2.6]), missile([-4, 2.6]), pulse(0, 90, [10, 0]), pd([-8, 0])],
    ability: { id: 'mines', name: 'Mine Curtain', cd: 28, dur: 0, desc: 'Drop 6 proximity mines astern' },
  },
  command: {
    desc: 'Longest sensors in the fleet. Its jammer bubble breaks torpedo and missile locks and spoils enemy gunnery. Barely armed and a priority target. Ability: Blackout.',
    ew: 300,
    weapons: [ew([0, 0]), pulse(0, 90, [10, -1.6]), pulse(0, 90, [10, 1.6]), flak([-3, 0]), pd([5, 0]), pd([-10, 0])],
    ability: { id: 'blackout', name: 'Blackout', cd: 36, dur: 7, desc: 'Enemies within 380: sensors cut to 150, guided weapons lose lock, 7s' },
  },
  assault: {
    desc: 'Armored brick that closes and takes ships. Boarding pods only latch when the target envelope is below 15%. Useless against healthy shields. Ability: Grapple & Board.',
    weapons: [pulse(0, 70, [9, -5], 12, 200), pulse(0, 70, [9, 5], 12, 200), pulse(0, 70, [4, -6.5], 12, 200), pulse(0, 70, [4, 6.5], 12, 200),
      pods([-2, -7]), pods([-2, 7]), pd([-9, -4]), pd([-9, 4])],
    ability: { id: 'board', name: 'Grapple & Board', cd: 40, dur: 8, desc: 'Latch a shieldless ship under 35% hull within 90; hold 8s to capture it' },
  },
  battlecruiser: {
    desc: 'Cruiser speed, battleship reach. The keel-length coil driver breaks armor at 480, but the whole ship must aim it and small fast hulls sidestep the slug. Ability: Full Charge.',
    weapons: [rail([24, 0], 190, 480, 6.5), lance(0, 35, [15, -2.4], 55, 290, 2.6), lance(0, 35, [15, 2.4], 55, 290, 2.6), pulse(-90, 50, [2, -3.4]), pulse(90, 50, [2, 3.4]),
      torp([19, 0], 130, 340, 11), flak([-6, 0]), pd([-14, 0])],
    ability: { id: 'driver', name: 'Full Charge', cd: 30, dur: 0, desc: 'Next driver shot deals x2.5 and pierces every ship in line' },
  },
};

const ORDER = ['frigate', 'missile', 'destroyer', 'command', 'support', 'assault', 'cruiser', 'battlecruiser', 'carrier', 'battleship'];
for (const s of SHIP_CLASSES) Object.assign(CLASSES[s.id], { name: s.concordName, vname: s.dominionName, code: s.code, role: s.role, cost: s.cost,
  hull: s.hull, shield: s.shield, armor: s.armor, speed: s.speed, accel: s.accel, turn: s.turn, sensor: s.sensor, radius: s.radius, style: s.style, pref: s.prefRange });

export const SHIP_TYPES = ORDER.map(id => { const c = CLASSES[id]; return { id, name: c.name, role: c.role, cost: c.cost, desc: c.desc }; });
