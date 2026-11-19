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
import { SCENES } from '../src/fps-sky.js';
import { cleanStats, hostNet, safeObj } from '../src/fps-net.js';
import { pair } from '../src/net.js';

const L = levels();
assert.equal(L.missions, 24); assert.equal(L.maps, 11); assert.equal(L.distinctLayouts, 35);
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
// Story set-pieces (src/fps-sky.js): every stage `scene` names a known SCENES key; every scene builds, keys run forward in time
{ const used = CAMPAIGN.flatMap(m => [m, ...Object.values(m.variants || {})].flatMap(x => x.stages)).filter(s => s.scene).map(s => typeof s.scene === 'string' ? s.scene : s.scene.k);
  for (const k of used) assert.ok(Object.hasOwn(SCENES, k), 'unknown stage scene ' + k);
  assert.ok(used.length >= 4, 'at least 4 set-pieces placed');
  for (const [k, f] of Object.entries(SCENES)) { const sc = f(Math.random); assert.ok(sc.life > 0 && sc.f.length, k);
    for (const fl of sc.f) fl.k.forEach((kf, i) => { assert.equal(kf[1].length, 3, k); if (i) assert.ok(kf[0] >= fl.k[i - 1][0], k + ' keys out of order'); assert.ok(kf[0] <= sc.life, k + ' key after life'); }); } }
// Stage `stay`: every name must be a squadmate that exists by then (mission/stage allies up to and including that stage, or a held/free/escort party of an EARLIER stage)
for (const m of CAMPAIGN) m.stages.forEach((s, j) => { const known = new Set(m.allies || []);
  m.stages.forEach((e, i) => { if (i <= j) (e.allies || []).forEach(n => known.add(n)); if (i < j) [...(e.held || []), ...(e.free || []), ...(e.escort ? [e.escort] : [])].forEach(n => known.add(n)); });
  for (const n of s.stay || []) assert.ok(known.has(n), `${m.name} stage ${j}: stay "${n}" is not an ally by then`); });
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

// Net codes (src/net.js): compact SF2 codes round-trip real-looking Chrome/Firefox SDP (host/srflx/mDNS/IPv6), clear errors for bad / wrong-kind / old / damaged codes
{ const { encodeCode, decodeCode } = await import('../src/net.js');
  const CR = s => s.trim().split('\n').map(l => l.trim()).join('\r\n') + '\r\n';
  const chrome = CR(`v=0
    o=- 5284149112715601929 2 IN IP4 127.0.0.1
    s=-
    t=0 0
    a=group:BUNDLE 0
    a=extmap-allow-mixed
    a=msid-semantic: WMS
    m=application 54400 UDP/DTLS/SCTP webrtc-datachannel
    c=IN IP4 203.0.113.7
    a=candidate:2846283410 1 udp 2113937151 3f2c8a6e-6b0c-4b4e-9b8e-0d1b6e6a5c11.local 54400 typ host generation 0 network-cost 999
    a=candidate:1418493466 1 udp 2113939711 5a7c1e2d-1f3b-4c5d-8e9f-a0b1c2d3e4f5.local 54401 typ host generation 0 network-cost 999
    a=candidate:842163049 1 udp 1677729535 203.0.113.7 54400 typ srflx raddr 0.0.0.0 rport 0 generation 0 network-cost 999
    a=candidate:842163049 1 udp 1677729535 203.0.113.7 54400 typ srflx raddr 0.0.0.0 rport 0 generation 0 network-cost 999
    a=candidate:3132465034 1 tcp 1518283007 3f2c8a6e-6b0c-4b4e-9b8e-0d1b6e6a5c11.local 9 typ host tcptype active generation 0 network-cost 999
    a=ice-ufrag:gmvx
    a=ice-pwd:B9Pbv93tSnk++3RStHv3d5Fs
    a=ice-options:trickle
    a=fingerprint:sha-256 16:34:CF:EB:E8:96:CB:AA:04:2E:20:B3:31:AE:79:3F:4C:6D:23:44:93:93:92:2E:71:E4:27:6D:73:28:E5:2E
    a=setup:actpass
    a=mid:0
    a=sctp-port:5000
    a=max-message-size:262144`);
  const firefox = CR(`v=0
    o=mozilla...THIS_IS_SDPARTA-128.0 4471231337338512455 0 IN IP4 0.0.0.0
    s=-
    t=0 0
    a=sendrecv
    a=fingerprint:sha-256 8A:1F:00:3C:D4:E5:F6:07:18:29:3A:4B:5C:6D:7E:8F:90:A1:B2:C3:D4:E5:F6:07:18:29:3A:4B:5C:6D:7E:FF
    a=group:BUNDLE 0
    a=ice-options:trickle
    a=msid-semantic:WMS *
    m=application 52011 UDP/DTLS/SCTP webrtc-datachannel
    c=IN IP4 198.51.100.9
    a=candidate:0 1 UDP 2122252543 9c1a5b2f-0d55-4a8e-b3f4-6c2d1e7a8b90.local 52011 typ host
    a=candidate:3 1 UDP 2122187007 2001:db8:85a3::8a2e:370:7334 52012 typ host
    a=candidate:4 1 UDP 2122187007 fe80::1 52013 typ host
    a=candidate:5 1 UDP 2122187006 192.168.1.20 52014 typ host
    a=candidate:2 1 TCP 2105524479 9c1a5b2f-0d55-4a8e-b3f4-6c2d1e7a8b90.local 9 typ host tcptype active
    a=candidate:1 1 UDP 1686052863 198.51.100.9 52011 typ srflx raddr 192.168.1.20 rport 52014
    a=candidate:6 1 UDP 92217087 relay.example.org 3478 typ relay raddr 198.51.100.9 rport 52011
    a=sendrecv
    a=end-of-candidates
    a=ice-pwd:3a1b2c3d4e5f60718293a4b5c6d7e8f9
    a=ice-ufrag:9f8e7d6c
    a=mid:0
    a=setup:active
    a=sctp-port:5000
    a=max-message-size:1073741823`);
  const field = (sdp, re) => [...sdp.matchAll(re)].map(m => m[1]).join('|');
  const cands = sdp => [...sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+ \d+ typ \w+)/gi)].map(m => m[1]);
  for (const [name, sdp, kind, want] of [['chrome', chrome, 'O', ['3f2c8a6e-6b0c-4b4e-9b8e-0d1b6e6a5c11.local 54400 typ host', '5a7c1e2d-1f3b-4c5d-8e9f-a0b1c2d3e4f5.local 54401 typ host', '203.0.113.7 54400 typ srflx']],
    ['firefox', firefox, 'A', ['9c1a5b2f-0d55-4a8e-b3f4-6c2d1e7a8b90.local 52011 typ host', '2001:db8:85a3::8a2e:370:7334 52012 typ host', '192.168.1.20 52014 typ host', '198.51.100.9 52011 typ srflx', 'relay.example.org 3478 typ relay']]]) {
    const code = await encodeCode(kind, sdp), back = await decodeCode(kind, ' ' + code.slice(0, 20) + '\n  ' + code.slice(20) + ' ');
    assert.match(code, new RegExp(`^SF2${kind}\\.[A-Za-z0-9_-]+$`)); console.log(`net code ${name}: ${code.length} chars (${sdp.length} chars of SDP)`);
    assert.ok(code.length < 200, name + ' code too long: ' + code.length);
    for (const re of [/a=ice-ufrag:(\S+)/g, /a=ice-pwd:(\S+)/g, /a=fingerprint:(.+)\r/g]) assert.equal(field(back, re), field(sdp, re), name + ' ' + re);
    assert.equal(field(back, /a=setup:(\w+)/g), kind === 'O' ? 'actpass' : 'active');
    assert.deepEqual(cands(back), want, name + ' candidates (udp only, no duplicates / link-local)');
    assert.ok(back.startsWith('v=0\r\n') && back.endsWith('\r\n') && back.includes('m=application 9 UDP/DTLS/SCTP webrtc-datachannel') && back.includes('a=mid:0'), name + ' template');
  }
  const code = await encodeCode('O', chrome), flip = code.slice(0, -3) + (code.at(-3) === 'A' ? 'B' : 'A') + code.slice(-2);
  for (const [k, c, re] of [['O', '', /Paste/], ['O', 'hello', /not a Starfall code/], ['A', code, /host's code/], ['O', 'SF2A.abc', /reply code/], ['O', code.slice(0, 30), /damaged/], ['O', flip, /damaged/],
    ['O', 'SF2O.@@@', /not a Starfall code/], ['O', 'SF1O.abcdef', /older version/]])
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
{ // fps-net cleanStats: a host's `end` stats become numbers only (the end screen builds HTML from them)
  const s = cleanStats({ me: '3', tm: 61.7, t: [[1, '<b>']], rows: [[3, 'Pat<i>', '"><img>', '<x>', 2, 0, 5, 6, 7, 8]] });
  assert.deepEqual(s, { me: 3, tm: 61, t: [[1, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], rows: [[3, 'Pat<i>', 1, 0, 2, 0, 5, 6, 7, 8]] });
  console.log('stats sanitizer ok');
}
{ // turret shield (item 21): front-only blocking, the owner's team shoots through, solid hp, campaign table points at real hold/defend stages
  const { SHIELD, SHIELD_STAGES, mkShield, shieldHit, behindShield } = await import('../src/fps-shield.js'), { CAMPAIGN_DEFS } = await import('../src/fps-levels.js');
  const s = mkShield(1, 0, 10, 10, 0); // faces -z (north); the owner stands south of it
  assert(SHIELD.hp >= 300 && SHIELD.hp <= 400, 'hp 3-4x the player shield');
  assert(Math.abs(shieldHit(s, 1, 10, 1, 4, 0, 0, 1, 20) - (6 - SHIELD.th)) < 1e-9, 'a Dominion shot from the front hits the front face');
  assert.equal(shieldHit(s, 0, 10, 1, 4, 0, 0, 1, 20), -1, 'the owner team shoots through it');
  assert.equal(shieldHit(s, 1, 10, 1, 16, 0, 0, -1, 20), -1, 'from behind passes (it only covers its front)');
  assert.equal(shieldHit(s, 1, 12.5, 1, 4, 0, 0, 1, 20), -1, 'past the edge');
  assert.equal(shieldHit(s, 1, 10, 2, 4, 0, 0, 1, 20), -1, 'over the top');
  assert.equal(shieldHit(s, 1, 10, 1, 4, 0, 0, 1, 5), -1, 'out of range');
  s.hp = 0; assert.equal(shieldHit(s, 1, 10, 1, 4, 0, 0, 1, 20), -1, 'a broken shield is gone');
  assert(behindShield(s, 10, 11.2, 0) && !behindShield(s, 10, 11.2, Math.PI) && !behindShield(s, 10, 8.8, 0) && !behindShield(s, 10, 13, 0), 'crouch only right behind it, facing the same way');
  for (const [i, js] of Object.entries(SHIELD_STAGES)) for (const j of js) assert(['hold', 'defend'].includes(CAMPAIGN_DEFS[i].stages[j]?.t), `mission ${i} stage ${j} is a hold/defend stage`);
  console.log('turret shield ok');
}

// squad split orders + ammo-box grenade top-up (src/fps-squad.js)
{
  const { splitAssign, grenadeTopUp } = await import('../src/fps-squad.js');
  const P2 = [{ x: 0, z: 0 }, { x: 100, z: 0 }], near = (x, n) => Array.from({ length: n }, (_, i) => ({ x: x + i, z: 1 }));
  const a = splitAssign(P2, [...near(0, 3), ...near(100, 3)]); assert.deepEqual(a, [0, 0, 0, 1, 1, 1], 'each point takes the allies near it');
  const b = splitAssign(P2, near(0, 4)); assert.deepEqual(b.filter(j => j === 0).length, 2, 'even split even when everyone stands at one point');
  assert.deepEqual(splitAssign([{ x: 5, z: 5 }], near(0, 3)), [0, 0, 0], 'one point takes all'); assert.deepEqual(splitAssign(P2, []), [], 'no allies');
  const G = ['frag', 'arcgren', 'smoke'];
  assert.equal(grenadeTopUp({ frag: 2, arcgren: 0, smoke: 0 }, ['frag'], 'frag', G), 'frag', 'under 3: +1 of the selected type');
  assert.equal(grenadeTopUp({ frag: 2, arcgren: 1, smoke: 0 }, ['frag', 'arcgren'], 'frag', G), null, '3 in total: nothing');
  assert.equal(grenadeTopUp({ frag: 0, arcgren: 0, smoke: 9 }, ['frag'], 'smoke', G), 'frag', 'unissued types neither count nor get picked');
  assert.equal(grenadeTopUp({}, [], 'frag', G), null, 'nothing issued');
  console.log('squad orders ok');
}
// Audio: room acoustics, impulse responses, occlusion, distance (src/fps-audio.js, pure parts)
{
  const { roomParams, makeIR, t60, occlusion, occFilter, airFreq, SURF } = await import('../src/fps-audio.js'), { Level } = await import('../src/fps-levels.js');
  const A = new Level(80, 40, 'concord'); A.r(2, 2, 4, 4).r(20, 2, 40, 30).r(66, 2, 8, 8, true).walls(); A.labels = [{ name: 'Closet', x: 4, y: 4, w: 4, h: 4 }, { name: 'Hall', x: 40, y: 17, w: 40, h: 30 }];
  const small = roomParams(A, 4, 4, 'clean'), hall = roomParams(A, 40, 17, 'clean'), yard = roomParams(A, 70, 6, 'clean'), iron = roomParams(A, 40, 17, 'iron');
  assert.ok(small.rt60 < hall.rt60 && hall.rt60 >= 1.2 && small.rt60 <= 1, 'bigger room, longer reverb: ' + small.rt60 + ' < ' + hall.rt60);
  assert.ok(iron.rt60 >= hall.rt60, 'hard iron walls ring at least as long as clean panels'); assert.ok(yard.out && yard.rt60 <= .5 && yard.wet < small.wet, 'outdoors: short slap');
  for (const p of [small, hall, yard]) { const ir = makeIR(48000, p), m = t60(ir[0], 48000); assert.ok(Math.abs(m - p.rt60) < .2 * p.rt60 + .03, `IR decay ${m.toFixed(2)} s vs rt60 ${p.rt60.toFixed(2)}`); assert.ok(ir[0].length / 48000 > p.rt60, 'IR is longer than its rt60'); }
  assert.notDeepEqual(makeIR(48000, small)[0], makeIR(48000, small)[1], 'stereo channels are decorrelated'); assert.deepEqual(makeIR(48000, small)[0], makeIR(48000, small)[0], 'IRs are deterministic');
  assert.equal(occlusion(A, 50, 20, 110, 50), 0, 'open floor: no occlusion'); const wall = occlusion(A, 9, 9, 81, 35); assert.ok(wall > .8, 'through solid cells: ' + wall);
  assert.ok(occFilter(wall).freq < 800 && occFilter(wall).gain < .5 && occFilter(0).freq > 10000 && occFilter(0).gain === 1, 'occlusion low-pass + gain drop engage');
  assert.ok(airFreq(5) > airFreq(40) && airFreq(40) > airFreq(150) && airFreq(1000) >= 700, 'air absorption falls with distance');
  for (const t of Object.values(THEMES)) assert.ok(SURF[t.style], 'footstep surface for style ' + t.style);
  console.log('audio rooms ok');
}
// Sculpted alien bodies: surface-nets winding, determinism, head height (src/fps-sculpt.js)
{
  const { sculpt, E, C, bakeAlien } = await import('../src/fps-sculpt.js');
  const s = sculpt([E([0, 0, 0], [.3, .2, .2]), C([0, 0, 0], [.3, .2, 0], .1, .05, .03)], [-.5, -.4, -.4, .6, .4, .4], .03);
  let inward = 0; for (let i = 0; i < s.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => s.idx[i + j]), P = v => [0, 1, 2].map(q => s.pos[v * 3 + q]), A = P(a), B = P(b), D = P(c), u = B.map((v, q) => v - A[q]), w = D.map((v, q) => v - A[q]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (n[0] * s.nor[a * 3] + n[1] * s.nor[a * 3 + 1] + n[2] * s.nor[a * 3 + 2] < 0) inward++; }
  assert.ok(s.idx.length > 500 && inward === 0, 'sculpt triangles wind outward: ' + inward);
  const a = bakeAlien(1, 1), b = bakeAlien(1, 1); assert.equal(a, b, 'bake is cached');
  const h = a.head.attributes.position; let top = -9; for (let i = 0; i < h.count; i++) top = Math.max(top, h.getY(i)); assert.ok(top > .22 && top < .3, 'skull top ~.24 above the neck pivot: ' + top);
  console.log('sculpt ok');
}

{ // co-op host: validation of a friend's `in` reports, join rate limit, objective-line escaping
  assert.equal(safeObj('<img onerror=1>'), '&lt;img onerror=1>'); assert.equal(safeObj('go <em>x</em>'), 'go <em>x</em>');
  const [hp, cp] = pair(0, 0), tps = [], made = [], wait = () => new Promise(r => setTimeout(r, 15)), sleep = ms => new Promise(r => setTimeout(r, ms));
  cp.on('tp', m => tps.push(m));
  const actors = [], c = { peers: [hp], actors, fx: {}, opts: {}, def: { name: 'T' }, el: { coop: {} }, mkRemote: (team, name) => { const a = { id: 9, name, team, alive: true, pos: { x: 0, y: 0, z: 0 }, net: { n: 0, rs: 0, pc: 0, rc: 0, gc: 0, uc: 0, fc: 0 } }; actors.push(a); made.push(a); return a; }, dropRemote() {} };
  const h = hostNet(c); cp.send({ t: 'join', team: 0, name: 'Bob' }); await wait(); cp.send({ t: 'join', team: 0, name: 'Bob2' }); await wait();
  assert.equal(made.length, 1, 'one actor per join'); const a = made[0], q = a.net;
  const send = m => { cp.send({ t: 'in', rs: q.rs, ...m }); return wait(); };
  await send({ n: 1, x: 0, z: 0, y: 5 }); assert.equal(q.y, 1.6, 'y clamped to 1.6'); // first message: dt floor .05 s, no motion
  a.pos.x = 0; await sleep(100); await send({ n: '2', x: 6, z: 0, y: 0 }); assert.equal(q.n, 2, 'numeric string n is stored as a number'); await send({ n: 'x', x: 0, z: 0 }); assert.equal(q.n, 2, 'junk n rejected');
  await send({ n: 3, x: 6, z: 0, y: 0 }); assert.ok(q.x > 0 && q.x < 6, 'a 6 m step in ~0.1 s is clamped by the distance budget: ' + q.x);
  await send({ n: 4, x: 500, z: 0 }); await send({ n: 5, x: 500, z: 0 }); await send({ n: 6, x: -500, z: 0 }); assert.equal(tps.length, 1, 'far jumps teleport at most once a second: ' + tps.length);
  await sleep(1050); await send({ n: 7, x: 500, z: 0 }); assert.equal(tps.length, 2, 'teleports again after a second');
  h.close(); hp.close(); cp.close();
}

{ // co-op host speed cap: a distance budget (10 m/s refill, small burst), not a per-packet allowance
  const [hp, cp] = pair(0, 0), made = [], wait = () => new Promise(r => setTimeout(r, 4)), sleep = ms => new Promise(r => setTimeout(r, ms));
  const actors = [], c = { peers: [hp], actors, fx: {}, opts: {}, def: { name: 'T' }, el: { coop: {} }, mkRemote: (team, name) => { const a = { id: 9, name, team, alive: true, pos: { x: 0, y: 0, z: 0 }, net: { n: 0, rs: 0, pc: 0, rc: 0, gc: 0, uc: 0, fc: 0 } }; actors.push(a); made.push(a); return a; }, dropRemote() {} };
  const h = hostNet(c); cp.send({ t: 'join', team: 0, name: 'Eve' }); await wait(); await wait(); const q = made[0].net;
  let n = 0, x = 0; const send = (dx, extra = {}) => { x += dx; cp.send({ t: 'in', rs: q.rs, n: ++n, x, z: 0, ...extra }); return wait().then(() => { made[0].pos.x = q.x; }); }; // the game glides the body to q; here it just follows
  await send(0); await sleep(500); // burst allowance is full
  const t0 = performance.now(); for (let i = 0; i < 100; i++) await send(2); const el = (performance.now() - t0) / 1000;
  assert.ok(q.x <= 10 * el + 6, `100 rapid +2 m packets over ${el.toFixed(2)} s moved ${q.x} m (cap ${10 * el + 6})`);
  // normal sprint: 30 Hz, 7.6 m/s, accepted unchanged
  q.x = made[0].pos.x = x = 0; await sleep(500); let worst = 0; for (let i = 0; i < 40; i++) { const t = performance.now(); await send(7.6 / 30); await sleep(Math.max(0, 33 - (performance.now() - t))); worst = Math.max(worst, x - q.x); }
  assert.ok(worst < .05, 'sprint packets at 30 Hz are not clamped, lag ' + worst);
  // 300 ms lag spike then a burst of 10 packets (~2.3 m of catch-up) is accepted
  await sleep(300); for (let i = 0; i < 10; i++) await send(.23); assert.ok(x - q.x < .05, 'burst after a 300 ms gap is accepted, lag ' + (x - q.x));
  h.close(); hp.close(); cp.close();
}
