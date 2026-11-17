// Focused integration checks against the actual paused battle simulation.
import { start, SHIP_TYPES } from '/src/fleet.js';
import { CLASSES } from '/src/fleet-data.js';
import { SHIP_CLASSES } from '/story/arsenal-data.js';
window.addEventListener('error', e => console.log('PAGEERROR', e.message));
window.addEventListener('unhandledrejection', e => console.log('REJECTION', e.reason?.stack || e.reason));
const root = document.querySelector('#root'), all = SHIP_TYPES.map(s => s.id);
const result = start(root, { player: all, enemy: all, debug: true, quality: 'low', noAutoQuality: true });
let F; while (!(F = window.__sfcFleet)) await new Promise(r => setTimeout(r, 20)); // start() is async since the loading screen
const originals = F.ships.map(s => ({ s, team: s.team, owner: s.owner }));
window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
const check = (ok, why) => { if (!ok) throw new Error(why); };
const close = (a, b) => Math.abs(a - b) < 1e-6;
const ship = (id, team = 0) => F.ships.find(s => s.typeId === id && s.team === team);
const reset = () => {
  F.projs.length = F.fighters.length = 0;
  for (const { s, team, owner } of originals) {
    Object.assign(s, { team, owner, ai: false, x: team ? 700 : -700, z: 450, a: team ? Math.PI : 0,
      vx: 0, vz: 0, hull: 10000, maxHull: 10000, shield: 0, maxShield: 1000, armor: 0, sDelay: 100,
      blackT: 0, board: 0, boardN: 0, disabled: false, grapple: null, charged: false,
      orders: [], focus: null, auto: null, stance: 'hold', abCd: 0, abT: 0, seen: [true, true], hangarT: 10000 });
    for (const w of s.weapons) Object.assign(w, { cd: 10000, offT: 0, tgt: null });
  }
};
let tests = 0;
function test(name, fn) { reset(); fn(); tests++; console.log('PASS', name); }
try {
  check(all.length === 10 && new Set(all).size === 10, 'ten unique menu classes');
  for (const d of SHIP_CLASSES) {
    const c = CLASSES[d.id];
    for (const key of ['hull', 'shield', 'armor', 'speed', 'accel', 'turn', 'sensor', 'radius', 'cost']) check(c[key] === d[key], `${d.id} ${key}`);
    check(c.code === d.code && c.weapons.length === d.weapons.reduce((n, w) => n + w.count, 0), `${d.id} hardpoints`);
  }
  console.log('PASS arsenal class stats, armor, mount counts and menu exports'); tests++;
  test('armor, penetration, shield overflow and 25% floor', () => {
    const t = ship('cruiser', 1); t.armor = 5; t.hull = 1000;
    F.damage(t, 100, 'pulse', t.x, t.z); check(close(t.hull, 945), 'pulse flat armor');
    t.hull = 1000; F.damage(t, 100, 'rail', t.x, t.z); check(close(t.hull, 929.25), 'rail armor penetration');
    t.hull = 1000; F.damage(t, 1, 'pulse', t.x, t.z); check(close(t.hull, 999.85), 'minimum quarter hit');
    t.hull = 1000; t.shield = 30; F.damage(t, 100, 'pulse', t.x, t.z); check(close(t.hull, 975) && !t.shield, 'shield overflow then armor');
  });
  test('missile six-cell salvos and interceptable ability torpedoes', () => {
    const m = ship('missile'), d = ship('destroyer'), t = ship('cruiser', 1);
    F.fire(m, m.weapons.find(w => w.d.type === 'missile'), t);
    check(F.projs.length === 6 && F.projs.every(p => p.kind === 'missile' && p.tgt === t && p.pdKill === 0.6), 'six guided missiles');
    F.projs.length = 0; d.focus = t; check(F.useAbility(d), 'salvo used');
    check(F.projs.length === 4 && F.projs.every(p => p.pdKill === 0.5), 'salvo torpedoes have PD chance');
    const escort = ship('destroyer', 1); Object.assign(escort, { x: d.x, z: d.z });
    const saved = Math.random; Math.random = () => 0;
    try { F.firePD(escort, escort.weapons.find(w => w.d.type === 'pd')); } finally { Math.random = saved; }
    check(F.projs.some(p => p.shot), 'PD kills ability torpedo');
  });
  test('flak clears a cluster, ignores rail slugs; swept mines do no damage', () => {
    const s = ship('command'), t = ship('cruiser', 1); s.x = t.x = -700; t.z = s.z + 40;
    const mine = { kind: 'mine', team: 1, x: s.x, z: s.z, vx: 0, vz: 0, life: 60, arm: -1, pdKill: 1, dmg: 90 };
    F.projs.push(mine, { ...mine, z: s.z + 5 }, { kind: 'rail', team: 1, x: s.x, z: s.z, life: 1 });
    F.firePD(s, s.weapons.find(w => w.d.type === 'flak'));
    check(F.projs[0].shot && F.projs[1].shot && !F.projs[2].shot, 'area PD excludes rails');
    F.projs.pop(); const hp = s.hull; F.stepProjs(0); check(s.hull === hp && !F.projs.length, 'intercepted mine harmless');
  });
  test('mine curtain arms before proximity damage', () => {
    const m = ship('missile'), t = ship('cruiser', 1); check(F.useAbility(m), 'mine curtain used');
    check(F.projs.length === 6 && F.projs.every(p => p.arm === 2), 'six mines, two-second fuse');
    F.projs.splice(1); Object.assign(t, { x: F.projs[0].x, z: F.projs[0].z });
    const hp = t.hull; F.stepProjs(1); check(t.hull === hp, 'unarmed mine harmless');
    F.stepProjs(1.1); check(t.hull < hp && !F.projs.length, 'armed mine triggers');
  });
  test('jammer sensors, Blackout and lost missile lock', () => {
    const j = ship('command', 1), scout = ship('frigate'), target = ship('carrier', 1);
    // Other friendly sensors are out of range; scout is jammed, target lies beyond its reduced reach.
    for (const s of F.ships) if (!s.team) { s.x = -820; s.z = -540; }
    Object.assign(scout, { x: -700, z: 450 }); Object.assign(j, { x: -450, z: 450 }); Object.assign(target, { x: -230, z: 450 });
    F.updateVisibility(); check(scout.jammed && !target.seen[0], 'aura reduces sensor range');
    const m = ship('missile'); Object.assign(m, { x: -650, z: 450 });
    F.fire(m, m.weapons.find(w => w.d.type === 'missile'), target);
    check(F.useAbility(j) && scout.blackT === 7 && F.projs.every(p => p.tgt === null), 'Blackout blinds and breaks locks');
  });
  test('boarding pods bounce, then latch and disable a weapon', () => {
    const a = ship('assault'), t = ship('cruiser', 1); t.x = a.x; t.z = a.z; t.shield = 200;
    const pod = () => F.projs.push({ kind: 'pod', team: 0, x: t.x, z: t.z, vx: 0, vz: 0, spd: 0, a: 0, life: 2, dmg: 40, src: a });
    pod(); F.stepProjs(0); check(t.board === 0 && !F.projs.length, 'live shield bounces pod');
    t.shield = 0; pod(); F.stepProjs(0); check(t.board === 8 && t.weapons.some(w => w.offT === 10), 'boarders latch and disable battery');
    const hp = t.hull; F.step(0.1); check(t.hull < hp, 'boarders damage hull over time');
  });
  test('grapple captures crippled targets and clears stale friendly targets', () => {
    const a = ship('assault'), t = ship('cruiser', 1), guard = ship('frigate');
    Object.assign(a, { x: -700, z: 450 }); Object.assign(t, { x: -650, z: 450, hull: 3000 });
    check(F.useAbility(a) && t.disabled, 'grapple latches');
    t.abCd = 0; check(!F.useAbility(t), 'disabled target cannot use abilities');
    for (let i = 0; i < 250; i++) F.step(1 / 30);
    check(t.team === 0 && t.owner === 'player' && !t.disabled && !a.grapple, 'capture transfers control');
    guard.stance = 'aggressive'; guard.auto = t; F.drive(guard, 0); check(!guard.focus, 'captured friend not auto-attacked');
  });
  test('destroying the grappler releases its target', () => {
    const a = ship('assault'), t = ship('cruiser', 1); Object.assign(t, { x: a.x + 50, z: a.z, hull: 3000 });
    check(F.useAbility(a) && t.disabled, 'grapple latches');
    F.damage(a, 1e6, 'rail', a.x, a.z); check(!a.alive && !t.disabled, 'surviving target released');
  });
  test('Full Charge fires one piercing rail shot', () => {
    const b = ship('battlecruiser'), t = ship('cruiser', 1), w = b.weapons.find(w => w.d.type === 'rail');
    check(F.useAbility(b) && b.charged, 'charge primed'); F.fire(b, w, t);
    check(F.projs[0].pierce && F.projs[0].dmg === w.d.dmg * 2.5 && !b.charged, 'charged slug and one-shot consumption');
  });
  console.log('SYSTEMS PASS', tests);
} catch (e) { console.log('SYSTEMS FAIL', e.stack); }
window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
root.querySelector('[data-act="quit"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
console.log('SYSTEMS RESOLVED', JSON.stringify(await result), 'rootChildren=' + root.childElementCount, 'debugHook=' + !!window.__sfcFleet);
