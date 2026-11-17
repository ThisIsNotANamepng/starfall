// Ship class stats for the fleet-command mode. Local frame: +x = bow, +z = starboard.
const D = Math.PI / 180;
const pulse = (dir, arc, off, dmg = 11, range = 215, cd = 0.7) => ({ type: 'pulse', name: 'Pulse cannon', dir: dir * D, arc: arc * D, off, dmg, range, cd });
const lance = (dir, arc, off, dmg, range, cd, name = 'Lance battery') => ({ type: 'beam', name, dir: dir * D, arc: arc * D, off, dmg, range, cd });
const torp = (off, dmg, range = 330, cd = 10) => ({ type: 'torp', name: 'Plasma torpedo', dir: 0, arc: 28 * D, off, dmg, range, cd });
const pd = off => ({ type: 'pd', name: 'Point defense', dir: 0, arc: Math.PI, off, dmg: 7, range: 90, cd: 0.32 });

export const CLASSES = {
  frigate: {
    name: 'Wayfinder Scout', vname: 'Talon Raider', code: 'FR', role: 'Scout / skirmisher', cost: 2,
    desc: 'Fast and fragile. Circles its prey with pulse cannons; best sensors per credit. Ability: Emergency Burn.',
    hull: 220, shield: 140, speed: 62, accel: 1.8, turn: 1.9, sensor: 560, radius: 9, style: 'orbit', pref: 150,
    weapons: [pulse(0, 110, [6, -2], 9, 190, 0.5), pulse(0, 110, [6, 2], 9, 190, 0.5), pd([-2, 0])],
    ability: { id: 'burn', name: 'Emergency Burn', cd: 22, dur: 5, desc: 'Engines to 220% for 5s' },
  },
  destroyer: {
    name: 'Sentinel Escort', vname: 'Fang Destroyer', code: 'DD', role: 'Escort', cost: 4,
    desc: 'Screens the fleet: twin point-defense mounts, pulse turrets, a light lance and one torpedo tube. Ability: Torpedo Salvo.',
    hull: 420, shield: 260, speed: 46, accel: 1.3, turn: 1.2, sensor: 480, radius: 13, style: 'face', pref: 190,
    weapons: [pulse(0, 120, [5, -4], 13, 220), pulse(0, 120, [5, 4], 13, 220), lance(0, 50, [12, 0], 34, 240, 2.2, 'Light lance'),
      torp([10, 0], 90, 300, 9), pd([-6, -3]), pd([-6, 3])],
    ability: { id: 'salvo', name: 'Torpedo Salvo', cd: 26, dur: 0, desc: 'Launch 4 plasma torpedoes at once' },
  },
  cruiser: {
    name: 'Horizon Cruiser', vname: 'Reaver Cruiser', code: 'CR', role: 'Line cruiser', cost: 7,
    desc: 'Balanced backbone of any fleet. Forward lance batteries strip shields, torpedoes finish hulls. Ability: Shield Overcharge.',
    hull: 700, shield: 480, speed: 36, accel: 0.9, turn: 0.8, sensor: 520, radius: 18, style: 'face', pref: 250,
    weapons: [lance(0, 75, [16, -3], 55, 290, 2.6), lance(0, 75, [16, 3], 55, 290, 2.6), pulse(-90, 100, [0, -6]), pulse(90, 100, [0, 6]),
      torp([14, -2], 130, 340, 11), torp([14, 2], 130, 340, 11), pd([-10, 0])],
    ability: { id: 'overcharge', name: 'Shield Overcharge', cd: 32, dur: 6, desc: 'Restore 45% shields, 4x regen for 6s' },
  },
  battleship: {
    name: 'Bastion Battleship', vname: 'Maul Dreadnought', code: 'BB', role: 'Heavy line', cost: 12,
    desc: 'Slow, immense, and ruinous. Heavy bow lances plus broadside batteries; turns like a moon. Ability: Alpha Strike.',
    hull: 1500, shield: 900, speed: 22, accel: 0.5, turn: 0.42, sensor: 480, radius: 26, style: 'broadside', pref: 270,
    weapons: [lance(0, 62, [26, -8], 95, 360, 3.4, 'Heavy lance'), lance(0, 62, [26, 8], 95, 360, 3.4, 'Heavy lance'),
      lance(-90, 72, [4, -12], 50, 300, 2.8), lance(-90, 72, [-8, -12], 50, 300, 2.8), lance(90, 72, [4, 12], 50, 300, 2.8), lance(90, 72, [-8, 12], 50, 300, 2.8),
      pulse(0, 140, [10, 0], 14, 230), pulse(180, 140, [-14, 0], 14, 230),
      torp([22, -3], 150, 350, 11), torp([22, 3], 150, 350, 11), pd([0, -8]), pd([0, 8])],
    ability: { id: 'alpha', name: 'Alpha Strike', cd: 38, dur: 6, desc: 'All batteries recharge instantly, 2x fire rate for 6s' },
  },
  carrier: {
    name: 'Haven Carrier', vname: 'Hive Drone-Carrier', code: 'CV', role: 'Carrier', cost: 10,
    desc: 'Launches wings of interceptors that swarm targets far beyond gun range. Weakly armed itself. Ability: Scramble Wing.',
    hull: 900, shield: 500, speed: 26, accel: 0.6, turn: 0.5, sensor: 620, radius: 24, style: 'standoff', pref: 420, hangar: 6,
    weapons: [pulse(0, 180, [8, -8]), pulse(0, 180, [8, 8]), pd([12, 0]), pd([-12, -6]), pd([-12, 6])],
    ability: { id: 'scramble', name: 'Scramble Wing', cd: 34, dur: 0, desc: 'Immediately launch 4 extra interceptors' },
  },
  support: {
    name: 'Mender Support Tender', vname: 'Anvil Forge-Tender', code: 'SP', role: 'Support', cost: 5,
    desc: 'A projector beam recharges the shields of the most battered friendly ship in range. Ability: Repair Drones.',
    hull: 380, shield: 420, speed: 40, accel: 1.1, turn: 1.0, sensor: 500, radius: 14, style: 'standoff', pref: 300, support: true,
    weapons: [{ type: 'repair', name: 'Shield projector', dir: 0, arc: Math.PI, off: [4, 0], dmg: 16, range: 240, cd: 0.5 },
      pulse(0, 180, [8, 0]), pd([-5, -3]), pd([-5, 3])],
    ability: { id: 'drones', name: 'Repair Drones', cd: 30, dur: 6, desc: 'Repair hulls of all friendlies within 240 for 6s' },
  },
};

export const SHIP_TYPES = Object.entries(CLASSES).map(([id, c]) => ({ id, name: c.name, role: c.role, cost: c.cost, desc: c.desc }));
