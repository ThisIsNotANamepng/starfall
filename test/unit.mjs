// Fast checks that need no browser: run with `npm test`.
import assert from 'node:assert/strict';
import { selfCheck as levels } from '../src/fps-levels.js';
import { selfCheck as arsenal } from '../story/arsenal-data.js';
import { WEAPONS, KINDS, damageParts, isRobot, headMult, stunFor, repairRate } from '../src/fps-arsenal.js';
import { CAMPAIGN } from '../story/campaign.js';
import { CAST, INTERLUDES, CHOICE, ENDINGS } from '../story/interludes.js';
import { portrait } from '../src/portraits.js';
import { loadHumans } from '../src/fps-humans.js';
import fs from 'node:fs';
import { THEME_MATS, MATERIALS } from '../src/fps-materials.js';
import { SYSTEMS } from '../src/campaign-map.js';
import { VIEWS } from '../src/campaign-planet.js';
import { PLANETS } from '../src/planet-gfx.js';
import { THEMES } from '../src/fps-world.js';

const L = levels();
assert.equal(L.missions, 24); assert.equal(L.maps, 6); assert.equal(L.distinctLayouts, 30);
assert.equal(arsenal(), true);

const hit = (w, kind, rear = false) => damageParts(WEAPONS[w].dmg ?? WEAPONS[w].damage, { K: KINDS[kind] }, WEAPONS[w], rear).hp;
const rifle = WEAPONS.rifle.dmg ?? WEAPONS.rifle.damage;
assert.equal(hit('rifle', 'brute'), rifle - KINDS.brute.armor, 'flat armor comes off each hit');
assert.ok(hit('rifle', 'walker') >= rifle * .25 - 1e-9, '25% of a hit always gets through');
assert.ok(hit('coil', 'walker') > hit('rifle', 'walker'), 'coil ignores armor');
assert.equal(hit('rifle', 'walker', true), rifle * 2, 'walker rear vent takes double and skips armor');
assert.equal(damageParts(10, { shield: 100 }, { shieldMult: 2 }).shield, 20, 'shield takes shieldMult x the hit');
// Robot rules
assert.equal(headMult(WEAPONS.marksman, { K: KINDS.frame }), 1, 'no headshot bonus on robots');
assert.equal(headMult(WEAPONS.marksman, { K: KINDS.trooper }), WEAPONS.marksman.head, 'living keep headshots');
for (const k of ['sidearm','rifle','scatter','lance','launcher','carbine','marksman','lmg','coil','arc','rivet','hookaxe']) assert(WEAPONS[k].head >= 1.5, k + ' head multiplier >= 1.5');
assert(WEAPONS.marksman.head > WEAPONS.rifle.head && WEAPONS.lance.head > WEAPONS.rifle.head, 'snipers out-headshot the rifle');
assert.ok(isRobot({ K: KINDS.frame }) && isRobot({ K: KINDS.drone }) && !isRobot({ K: KINDS.trooper }));
assert.equal(KINDS.frame.shield, 0); assert.ok(KINDS.frame.armor > 0 && KINDS.frame.w[0] === 'lmg');
assert.ok(stunFor(WEAPONS.arc, { K: KINDS.frame }) > 0 && stunFor(WEAPONS.arc, { K: KINDS.trooper }) === 0, 'arc stuns robots only');
assert.ok(stunFor(WEAPONS.arcgren, { K: KINDS.walker }) > 0);
assert.ok(hit('arc', 'frame') > hit('rifle', 'frame'), 'arc does extra damage to frames');
assert.ok(repairRate({ K: KINDS.frame, kind: 'frame' }, 7) > 0 && repairRate({ K: KINDS.frame, kind: 'frame' }, 1) === 0 && repairRate({ K: KINDS.drone, kind: 'drone' }, 99) === 0);
// Story delivery: every speaker has a portrait entry, one scene per mission, finale variants line up with the original stages.
const barks = m => [m.intro, ...m.stages.flatMap(s => [s.start, s.each, s.done, ...(s.phases || []).map(p => p.say)])].flat().filter(Boolean);
const speakers = new Set([...CAMPAIGN.flatMap(barks), ...INTERLUDES.filter(Boolean).flatMap(s => s.lines), ...Object.values(ENDINGS).flatMap(s => s.lines)].map(l => l[0]));
for (const k of speakers) { assert.ok(CAST[k], 'no CAST entry for speaker ' + k); assert.match(portrait(k, CAST), /^<svg/); }
assert.equal(INTERLUDES.length, CAMPAIGN.length); assert.equal(INTERLUDES.at(-1), null);
for (const o of CHOICE.options) assert.ok(ENDINGS[o.id], 'no epilogue for choice ' + o.id);
const fin = CAMPAIGN.at(-1);
for (const [id, v] of Object.entries(fin.variants || {})) {
  assert.equal(v.stages.length, fin.stages.length, id + ': stage count');
  v.stages.forEach((s, j) => { if (s.each) assert.equal(s.each.length, fin.stages[j].each.length, `${id} stage ${j}: each count`); });
  if (v.pads) assert.equal(v.pads.length, fin.pads.length, id + ': pad count');
}
// Missing glTF asset must fall back to procedural figures (null), never throw
{ const warn = console.warn; let said = ''; console.warn = m => { said += m; };
  assert.equal(await loadHumans('file:///missing.glb'), null, 'missing human asset → null'); console.warn = warn; assert.match(said, /WARN humans/); }
// Photo-scan materials: every theme mapped, every id known, every file on disk
for (const t of Object.keys(THEMES)) assert.ok(THEME_MATS[t], `THEME_MATS has no entry for theme ${t}`);
for (const [t, s] of Object.entries(THEME_MATS)) for (const k of ['wall', 'floor', 'ceil', 'crate']) assert.ok(MATERIALS[s[k]], `THEME_MATS.${t}.${k} -> unknown material ${s[k]}`);
for (const e of Object.values(MATERIALS)) for (const f of Object.values(e.files)) assert.ok(fs.existsSync(new URL(`../assets/materials/${e.dir}/${f}`, import.meta.url)), `missing assets/materials/${e.dir}/${f}`);
console.log('unit ok', JSON.stringify(L));

// Campaign map: every mission sits on exactly one star-map node, and in that system's planet view on exactly one site
assert.deepEqual(SYSTEMS.flatMap(s => s.m).sort((a, b) => a - b), CAMPAIGN.map((_, i) => i), 'campaign map must place each mission once');
for (const s of SYSTEMS) {
  const v = VIEWS[s.name]; assert.ok(v, `no planet view for ${s.name}`);
  assert.deepEqual(v.sites.flatMap(x => x.m).sort((a, b) => a - b), [...s.m].sort((a, b) => a - b), `planet view sites of ${s.name} must hold exactly its missions`);
  for (const x of v.sites) { assert.ok(v.bodies[x.b], `${x.n}: bad body`); assert.ok(!!x.ll !== !!x.o, `${x.n}: surface (ll) or orbit (o), not both`); }
  for (const b of v.bodies) assert.ok(PLANETS[b.k], `${s.name}: unknown planet kind ${b.k}`);
}

// Net codes (src/net.js): round trip, whitespace tolerance, and clear errors for bad / wrong-kind / damaged codes
{ const { encodeCode, decodeCode } = await import('../src/net.js');
  const sdp = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\na=ice-ufrag:abcd\r\na=max-message-size:262144\r\na=candidate:1 1 tcp 1 1.2.3.4 9 typ host\r\na=candidate:2 1 udp 1 1.2.3.4 9 typ host\r\n';
  const code = await encodeCode('O', sdp);
  assert.match(code, /^SF1O\.[A-Za-z0-9_-]+$/);
  const back = await decodeCode('O', ' ' + code.slice(0, 20) + '\n  ' + code.slice(20) + ' ');
  assert.ok(back.includes('a=candidate:2 1 udp') && !back.includes(' tcp ') && !back.includes('max-message-size') && back.endsWith('\r\n'), 'slimmed SDP survives');
  for (const [k, c, re] of [['O', '', /Paste/], ['O', 'hello', /not a Starfall code/], ['A', code, /host's code/], ['O', 'SF1A.abc', /reply code/], ['O', code.slice(0, 30), /damaged/], ['O', 'SF1O.@@@', /not a Starfall code/]])
    await assert.rejects(decodeCode(k, c), re);
}
{ // in-memory peer pair: roles, delayed JSON delivery, off(), close on both sides
  const { pair } = await import('../src/net.js'), [a, b] = pair(5), got = [], f = m => got.push(m.n);
  assert.equal(a.role + b.role, 'hostjoin'); b.on('x', f); a.send({ t: 'x', n: 1 }); a.send({ t: 'x', n: 2 }, true); assert.equal(got.length, 0, 'delivery is delayed');
  await new Promise(r => setTimeout(r, 30)); assert.deepEqual(got, [1, 2]); b.off('x', f); a.send({ t: 'x', n: 3 }); await new Promise(r => setTimeout(r, 30)); assert.deepEqual(got, [1, 2]);
  let closed = 0; b.onclose = () => closed++; a.close(); await new Promise(r => setTimeout(r, 30)); assert.equal(closed, 1); assert.equal(b.send({ t: 'x' }), false);
}
{ // peer set: a host keeps one pair per friend (up to 7); each peer has its own id/name, closing one leaves the others open and delivering
  const { pair } = await import('../src/net.js'), ps = Array.from({ length: 7 }, () => pair(0)), hosts = ps.map(p => p[0]), got = hosts.map(() => 0);
  assert.equal(new Set(hosts.map(p => p.id)).size, 7, 'unique peer ids'); assert.ok(hosts.every(p => /^Friend \d+$/.test(p.name)), 'default names');
  ps.forEach(([, b], i) => b.on('snap', () => got[i]++)); for (const h of hosts) h.send({ t: 'snap' }, true); await new Promise(r => setTimeout(r, 20)); assert.deepEqual(got, [1, 1, 1, 1, 1, 1, 1], 'one broadcast reaches every friend');
  hosts[3].close(); await new Promise(r => setTimeout(r, 20)); assert.equal(ps[3][1].send({ t: 'snap' }), false, 'closed friend is gone');
  for (const h of hosts) h.send({ t: 'snap' }, true); await new Promise(r => setTimeout(r, 20)); assert.deepEqual(got, [2, 2, 2, 1, 2, 2, 2], 'the others are unaffected');
}
console.log('net codec ok');
