// Fleet co-op trust rules (fleet-net.js hostNet with a fake battle) + ship stat drift between story/arsenal-data.js and src/fleet-data.js.
import assert from 'node:assert/strict';
import { pair } from '../src/net.js';
import { hostNet } from '../src/fleet-net.js';
import { SHIP_CLASSES } from '../story/arsenal-data.js';
import { CLASSES } from '../src/fleet-data.js';

{ // drift: the same weapons (by type+name, with counts), ability cooldown/duration and hangar in both tables
  const tally = (list, n) => { const m = {}; for (const w of list) m[w.type + '/' + w.name] = (m[w.type + '/' + w.name] || 0) + n(w); return JSON.stringify(Object.entries(m).sort()); };
  for (const a of SHIP_CLASSES) {
    const c = CLASSES[a.id]; assert.ok(c, a.id + ' missing in fleet-data');
    assert.equal(tally(c.weapons, () => 1), tally(a.weapons, w => w.count), a.id + ' weapons drifted');
    assert.equal(c.ability.id, a.ability.id, a.id + ' ability id'); assert.equal(c.ability.cd, a.ability.cooldown, a.id + ' ability cooldown'); assert.equal(c.ability.dur, a.ability.duration, a.id + ' ability duration');
    assert.equal(c.hangar || 0, a.hangar || 0, a.id + ' hangar');
  }
}

const tick = () => new Promise(r => setTimeout(r, 5));
const ship = (id, team, owner) => ({ id, team, owner, alive: true, ai: owner === 'ally' || owner === 'enemy', orders: [], x: 0, z: 0, a: 0, bank: 0, thr: 0, vx: 0, vz: 0, hull: 1, shield: 1, seen: [true, true], abCd: 0, abT: 0, stance: 'aggressive', shA: 0 });
const ships = [ship(1, 0, 'player'), ship(2, 0, 'ally'), ship(3, 0, 'ally'), ship(4, 0, 'ally'), ship(5, 1, 'enemy'), ship(6, 1, 'enemy')];
const applied = [], noop = () => {};
const c = { ships, projs: [], fighters: [], AX: 1000, AZ: 600, time: 0, paused: false, mission: {}, sndAt: [0, 0], log: noop, apply: (s, o, q) => applied.push([s.id, o, q]),
  fx: { beam: noop, burst: noop, flash: noop, explode: noop, ring: noop, flak: noop }, sfx: { play: noop } };
const [h1, j1] = pair(0), [h2, j2] = pair(0); c.peers = [h1, h2];
const hn = hostNet(c);
j1.send({ t: 'join', team: 0 }); await tick();
assert.equal(ships.filter(s => s.owner === 'f' + h1.id).length, 3, 'one friend gets all CPU allies'); assert.equal(ships[0].owner, 'player', 'host ships are never dealt');
const mine = ships.find(s => s.owner === 'f' + h1.id), host = ships[0], foe = ships[4];
const ord = m => { j1.send({ t: 'ord', ...m }); return tick(); };
await ord({ id: mine.id, k: 'move', x: 5, z: 6 }); assert.equal(applied.length, 1, 'own ship accepted');
await ord({ id: mine.id, k: 'move', x: NaN, z: 1e12 }); assert.deepEqual([applied[1][1].x, applied[1][1].z], [0, 600], 'NaN -> 0, huge clamped');
await ord({ id: mine.id, k: 'move', x: -1e9, z: Infinity }); assert.deepEqual([applied[2][1].x, applied[2][1].z], [-1000, 0], 'Infinity -> 0');
const n = applied.length, rej = hn.rejected;
await ord({ id: host.id, k: 'stop' }); await ord({ id: foe.id, k: 'stop' }); await ord({ id: 999, k: 'stop' }); // host's, enemy's, unknown ship
await ord({ id: mine.id, k: 'bogus' }); await ord({ id: mine.id, k: 'st', v: 'berserk' });
await ord({ id: mine.id, k: 'attack', tg: ships[1].id }); // own team
await ord({ id: mine.id, k: 'attack', tg: 999 });
foe.alive = false; await ord({ id: mine.id, k: 'attack', tg: foe.id }); foe.alive = true; // dead target
assert.equal(applied.length, n, 'nothing else applied'); assert.equal(hn.rejected, rej + 8);
await ord({ id: mine.id, k: 'attack', tg: foe.id, q: true }); await ord({ id: mine.id, k: 'st', v: 'hold' });
assert.equal(applied.length, n + 2, 'valid attack and stance accepted');
mine.alive = false; await ord({ id: mine.id, k: 'stop' }); assert.equal(applied.length, n + 2, 'dead own ship rejected'); mine.alive = true;
j2.send({ t: 'ord', id: ships[2].id, k: 'stop' }); await tick(); assert.equal(applied.length, n + 2, 'a friend who never joined cannot order');
// leaving re-deals: the second friend joins (round-robin), the first leaves (ships go to the second), then the second leaves (back to the CPU)
j2.send({ t: 'join', team: 0 }); await tick();
assert.deepEqual(ships.slice(1, 4).map(s => s.owner).sort(), ['f' + h1.id, 'f' + h1.id, 'f' + h2.id].sort(), 'round-robin between two friends');
j1.send({ t: 'leave' }); await tick(); assert.ok(ships.slice(1, 4).every(s => s.owner === 'f' + h2.id && !s.ai), 'leaver ships re-dealt');
j2.send({ t: 'leave' }); await tick(); assert.ok(ships.slice(1, 4).every(s => s.owner === 'ally' && s.ai), 'back to the CPU');
{ // snapshots: dead rows stop after a while; order rows only for friend-owned ships
  const got = []; j1.on('snap', m => got.push(m)); j1.send({ t: 'join', team: 0 }); await tick(); ships[1].orders = [{ k: 'move', x: 1, z: 2 }]; ships[4].alive = false;
  hn.tick(1); await tick(); const m = got.at(-1), row = id => m.s.find(r => r[0] === id);
  assert.equal(row(5).length, 1, 'dead ship row sent'); assert.ok(Array.isArray(row(2)[17]), 'friend ship carries orders'); assert.equal(row(1)[17], 0, 'host ship: no order row');
  for (let i = 0; i < 80; i++) hn.tick(1);
  await tick(); assert.equal(got.at(-1).s.find(r => r[0] === 5), undefined, 'dead row dropped after a few ticks');
}
hn.close();
console.log('FLEET PASS');
