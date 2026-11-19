// Co-op glue for src/fps.js over a src/net.js Peer: two halves, both built from a context object `c` that fps.js assembles (see `nc` there).
//
//   hostNet(c)   the host keeps simulating everything. Up to 7 friends (c.peers, one Peer each) can `join` independently (team 0 = UEN squadmate, 1 = Vharek
//                enemy): each gets an ordinary actor (c.mkRemote) driven by the position/aim/fire state they report instead of by AI. ~18x/s the host
//                builds ONE `snap` (fast channel), sends it to every joined friend; it holds every actor (other friends included), projectile, pickup, used console, objective text, score and the fx/sound/radio/kill-feed events since the last one.
//   clientNet(c) the joiner builds the same level (levels are deterministic), runs NO bots or stages, shows interpolated mirror actors, predicts and
//                owns its own movement (reports it at 30 Hz), and plays muzzle/sound feedback itself. Hits and damage are decided by the host.
//
// Messages. reliable: host->join `mission` (what is running), `welcome` {id,team,x,z,yaw,rs}, `tp` {x,y,z,yaw,rs} (respawn / correction), `end` {won,why}, `bye`;
//                     join->host `hello` (resend mission), `join` {team,name}, `leave`.
// Turret shields (item 21): `snap.sh` = [[id,x,z,yaw,hp,team],…] (every shield, a few bytes each; the client mirrors them as solid/crouch cover and draws them); `am.k` = 1 while that friend carries one;
//            `in.fc` = running count of F presses (the host places the shield from the friend's body position/yaw, if it carries one).
//            fast:    host->join `snap`, `am` {w:[[mag,reserve],…] (that friend's weapons in slot order), g:{grenadeKey:n}} (the friend's real ammo, host-authoritative; sent when it changes, plus once a second); join->host `in` {n,rs,x,y,z,yaw,pitch,vx,vz,crouch,aim,fire,pc,rc,gc,gi,uc,slot} (pc/rc/gc/uc = running counters of
//                     presses / reloads / grenade throws / uses so a dropped packet loses nothing).
// Events in `snap` (host->join) include ['sky', k, x, z, ox, oz]: a story set-piece outside (src/fps-sky.js), played at that anchor.
// Trust: the host only reads numbers/booleans from `in`; the client only sets text via textContent or a tag-stripped objective line.
import * as THREE from 'three';

const R2 = v => Math.round(v * 100) / 100, num = (v, d = 0) => Number.isFinite(v) ? v : d, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const MAX_SPEED = 10 /* sprint 7.6 x weapon mult + slack */, BURST = 5 /* m: a ~0.5 s lag spike caught up at once */, SNAP_HZ = 18, IN_HZ = 30, LERP_DELAY = .1;
// Interest filtering (100v100 skirmish): with more than ACT_CAP actors each friend's `snap` holds only the ACT_CAP / 2 nearest actors of EACH side (so a friend
// standing in a crowd of 100 allies still sees the enemy; always included on top: their own body,
// the host, other friends, props and the boss; members of the last set get an 8 m bonus so the edge doesn't flicker) and projectiles within PROJ_R, flagged f:1.
// The client hides mirrors that drop out of a filtered snap (and forgets them after HIDE_T s) instead of deleting them, so re-entry costs no model rebuild.
const ACT_CAP = 48, PROJ_CAP = 40, PROJ_R = 45, HIDE_T = 20, SNAP_MAX = 15000;

// the joiner's main.js turns scoreLimit -1 back into Infinity (JSON has no Infinity)
export const missionMsg = (o, def) => ({ t: 'mission', name: def.name, o: { mode: o.mode, level: o.level, variant: o.variant, map: o.map, allies: o.allies, enemies: o.enemies, difficulty: o.difficulty, scoreLimit: o.scoreLimit === Infinity ? -1 : o.scoreLimit } });

export const safeObj = h => String(h).replace(/<(?!\/?em>)/g, '&lt;'); // the objective line may carry <em>, nothing else

export function hostNet(c) {
  const { peers, actors, fx } = c; let acc = 0, uiT = 0, n = 0; const evs = [], rem = new Map(), prevClose = new Map(); // rem: peer -> that friend's actor, once they `join`
  const V = v => v && v.isVector3 ? { x: R2(v.x), y: R2(v.y), z: R2(v.z) } : Array.isArray(v) ? v.map(V) : v;
  for (const k of ['tracer', 'burst', 'explode', 'decal', 'smokeCloud', 'arcChain']) { const f = fx[k]; if (f) fx[k] = (...a) => { if (rem.size && evs.length < 60) evs.push([k, ...a.map(V)]); return f(...a); }; }
  const ev = (...e) => { if (rem.size && evs.length < 60) evs.push(e); };
  const pose = a => ({ x: R2(a.pos.x), y: R2(a.pos.y), z: R2(a.pos.z), yaw: R2(a.yaw), rs: a.net.rs });
  function teleport(a) { const q = a.net; q.rs++; q.x = a.pos.x; q.y = a.pos.y; q.z = a.pos.z; a.peer?.send({ t: 'tp', ...pose(a) }); } // client re-seeds and echoes rs; older `in` are ignored
  const drop = p => { const a = rem.get(p); if (a) c.dropRemote(a); rem.delete(p); if (!rem.size) evs.length = 0; };
  const onHello = (m, p) => p.send(missionMsg(c.opts, c.def));
  const joinT = new Map(), onJoin = (m, p) => { const t = performance.now(); if (rem.has(p) || t - (joinT.get(p) ?? -1e9) < 2000) return; joinT.set(p, t); const a = c.mkRemote(m?.team === 1 ? 1 : 0, String(m?.name || '').replace(/[^\w .'-]/g, '').slice(0, 16) || p.name); a.peer = p; rem.set(p, a); p.send({ t: 'welcome', id: a.id, team: a.team, ...pose(a) }); };
  const onIn = (m, p) => {
    const a = rem.get(p), q = a?.net, mn = +m.n; if (!a || !a.alive || m.rs !== q.rs || !(mn > q.n)) return; // stale (unordered channel) or from before a teleport
    const now = performance.now() / 1000; q.bud = Math.min(BURST, (q.bud ?? BURST) + MAX_SPEED * (now - (q.bt ?? now))); q.bt = now; // distance budget: refills at MAX_SPEED per real second, so packet rate buys nothing
    let x = num(m.x, a.pos.x), z = num(m.z, a.pos.z); const qx = num(q.x, a.pos.x), qz = num(q.z, a.pos.z), d = Math.hypot(x - qx, z - qz); // measured from the last accepted target
    if (d > 8) { if (now - (q.tpT ?? -9) < 1) return; q.tpT = now; return teleport(a); } // implausible jump: pull them back (at most once a second)
    if (d > q.bud) { x = qx + (x - qx) * q.bud / d; z = qz + (z - qz) * q.bud / d; q.bud = 0; } else q.bud -= d;
    q.n = mn; q.x = x; q.z = z; q.y = clamp(num(m.y), 0, 1.6); q.vx = clamp(num(m.vx), -12, 12); q.vz = clamp(num(m.vz), -12, 12); q.yaw = num(m.yaw); q.pitch = clamp(num(m.pitch), -1.5, 1.5);
    q.crouch = !!m.crouch; q.aim = !!m.aim; q.fire = !!m.fire; q.slot = num(m.slot, -1) | 0; q.gi = num(m.gi) | 0;
    if (m.pc > q.pc) q.pressT = .15; q.pc = num(m.pc, q.pc); q.rc = Math.max(q.rc, num(m.rc)); q.gc = Math.max(q.gc, num(m.gc)); q.uc = Math.max(q.uc, num(m.uc)); q.fc = Math.max(q.fc, num(m.fc));
  };
  const hs = [['hello', onHello], ['join', onJoin], ['in', onIn], ['leave', (m, p) => drop(p)]];
  for (const p of peers) { for (const [k, f] of hs) p.on(k, f); prevClose.set(p, p.onclose); p.onclose = () => { drop(p); prevClose.get(p)?.(); }; onHello(null, p); } // announce the mission; a joiner already waiting in the lobby sees it at once
  function snapshot() {
    const as = actors.map(a => [a.id, a.kind === 'player' ? 'officer' : a.kind, a.team, a.name, R2(a.pos.x), R2(a.pos.y), R2(a.pos.z), R2(a.yaw), R2(a.pitch), Math.max(0, a.hp | 0), a.maxHp | 0, a.shield | 0,
      (a.alive ? 1 : 0) | (a.crouch ? 2 : 0) | (a.stunT > 0 ? 4 : 0), R2(a.vel.x), R2(a.vel.z), a.shotN, a.kills, a.deaths]);
    const st = c.stage, boss = st?.t === 'boss' && c.st.boss;
    const m = { t: 'snap', n: ++n, ts: performance.now() / 1000, a: as, o: c.objText, sc: c.score.slice(), al: c.alarm ? 1 : 0, ot: c.objTargets().slice(0, 8).map(t => [Math.round(t.x * 10) / 10, Math.round(t.z * 10) / 10]), bs: boss ? [boss.name, R2(boss.hp / boss.maxHp)] : 0, tm: st?.timer ? R2(c.st.timer) : -1,
      ct: st?.t === 'use' ? st.tag ?? '' : null, cu: c.world.consoles.flatMap((k, i) => k.used ? [i] : []),
      pk: c.pickups.filter(p => p.on).map(p => [p.type, R2(p.x), R2(p.z)]), sh: c.shields.map(s => [s.id, R2(s.x), R2(s.z), R2(s.yaw), s.hp | 0, s.team]),
      pr: c.projs.flatMap((p, i) => p.on ? [[i, R2(p.pos.x), R2(p.pos.y), R2(p.pos.z), R2(p.vel.x), R2(p.vel.y), R2(p.vel.z), p.owner.team, p.def.fuse && p.def.key ? p.def.key : '', p.def.proj.radius ? 1 : 0]] : []), ev: evs.splice(0) };
    return m;
  }
  function forFriend(m, me) { // nearest actors/projectiles only (see ACT_CAP)
    const keep = me.keep ||= new Set(), boss = c.st?.boss, sc = actors.map((o, i) => [o === me || o === c.P || o.remote || o.static || o === boss ? -1e9 : Math.hypot(o.pos.x - me.pos.x, o.pos.z - me.pos.z) - (keep.has(o.id) ? 8 : 0), i]);
    sc.sort((x, y) => x[0] - y[0]); keep.clear(); const nT = [0, 0], a = [];
    for (const [v, i] of sc) { const t = actors[i].team ? 1 : 0; if (v > -1e9 && (nT[t] >= ACT_CAP / 2 || (!actors[i].alive && actors[i].deadT > 3))) continue; /* corpses older than 3 s don't take a slot */ nT[t]++; keep.add(actors[i].id); a.push(m.a[i]); }
    return { ...m, a, pr: m.pr.filter(r => Math.hypot(r[1] - me.pos.x, r[3] - me.pos.z) < PROJ_R).slice(0, PROJ_CAP), f: 1 };
  }
  const fit = m => { if (JSON.stringify(m).length > SNAP_MAX) m.ev = []; return m; }; // fast channel messages must stay small
  return {
    ev, teleport,
    tick(dt) {
      if ((uiT -= dt) <= 0) { uiT = .5; const r = [...rem.keys()].map(p => p.rtt).filter(v => v != null), lo = Math.min(...r), hi = Math.max(...r);
        c.el.coop.textContent = rem.size ? `CO-OP · ${rem.size + 1} PLAYERS · PING ${r.length ? (lo === hi ? lo : lo + '–' + hi) : '—'} MS` : 'CO-OP · WAITING FOR A FRIEND TO JOIN'; }
      if (rem.size && (acc += dt) >= 1 / SNAP_HZ) { acc = 0; const m = snapshot(), big = actors.length > ACT_CAP; if (!big) fit(m); for (const [p, a] of rem) { const sm = big ? fit(forFriend(m, a)) : m; p.send(sm, true); const s = JSON.stringify({ t: 'am', w: a.weapons.map(w => [w.mag, w.reserve]), g: a.net.gren, k: a.kit ? 1 : 0, x: c.stage?.air && a.air != null ? Math.ceil(a.air) : -1 }); if (s !== a.amS || m.n % SNAP_HZ === 0) { a.amS = s; p.send(JSON.parse(s), true); } } } // built once, sent to every friend
    },
    end(won, why, st) { for (const p of peers) p.send({ t: 'end', won: !!won, why: why || '', st: st && { ...st, me: rem.get(p)?.id } }); },
    close() { for (const p of peers) { p.send({ t: 'bye' }); for (const [k, f] of hs) p.off(k, f); p.onclose = prevClose.get(p); drop(p); } },
  };
}

// the end screen builds HTML from these: force every field to a number (names are escaped there) so a bad host can't inject markup or crash it
const N = v => +v || 0;
export const cleanStats = st => ({ me: N(st.me), tm: N(st.tm) | 0, t: [0, 1].map(i => Array.from({ length: 7 }, (_, j) => N(st.t?.[i]?.[j]))),
  rows: (Array.isArray(st.rows) ? st.rows : []).slice(0, 16).map(x => [N(x?.[0]), String(x?.[1] ?? ''), x?.[2] ? 1 : 0, ...Array.from({ length: 7 }, (_, j) => N(x?.[j + 3]))]) });
export function clientNet(c) {
  const { peer, actors, P, fx, scene, world } = c; let myId = 0, off = null, lastN = 0, lastRs = 0, joined = false, lowT = -9, joinT = 0, inT = 0, seq = 0, ct = null, closed = false, ended = false;
  const mirrors = new Map(), pkm = new Map(), pool = [], cnt = { pc: 0, rc: 0, gc: 0, uc: 0, fc: 0 }, prevClose = peer.onclose;
  const unV = v => v && typeof v === 'object' && !Array.isArray(v) && 'x' in v ? new THREE.Vector3(v.x, v.y, v.z) : Array.isArray(v) ? v.map(unV) : v;
  const gone = a => { const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); if (a.model) c.freeModel(a); }; // frees the per-actor tag/skeleton too

  function onWelcome(m) { myId = m.id; joined = true; onTp(m); }
  function onTp(m) {
    P.pos.set(num(m.x), num(m.y), num(m.z)); P.vel.set(0, 0, 0); P.yaw = num(m.yaw, P.yaw); P.pitch = 0; P.eye = 1.62; P.deadT = 0; P.onGround = true; lastRs = m.rs;
    P.reloadT = P.charge = P.heat = 0;
  }
  function onAm(m) { // the host owns our ammo: its numbers replace the local prediction
    if (Array.isArray(m.w)) m.w.forEach((v, i) => { const w = P.weapons[i]; if (w && Array.isArray(v)) { w.mag = clamp(num(v[0]), 0, w.def.mag); w.reserve = clamp(num(v[1]), 0, 9999); } });
    P.kit = m.k ? 1 : 0; c.netAir = num(m.x, -1); const t = performance.now() / 1000; if (c.netAir >= 0 && c.netAir < 20 && P.alive && t - lowT > 4) { lowT = t; c.sfx('airlow'); } // the host runs our oxygen; same warning as the host's
    if (m.g && typeof m.g === 'object') for (const k in c.grenades) c.grenades[k] = clamp(num(m.g[k]), 0, 99);
  }
  function onSnap(m) {
    if (!(m.n > lastN) || ended) return; lastN = m.n;
    const d = performance.now() / 1000 - m.ts; off = off === null || d < off ? d : off + (d - off) * .02; // follows the fastest delivery, creeps up slowly
    const seen = new Set();
    for (const r of m.a) {
      const [id, kind, team, name, x, y, z, yaw, pitch, hp, maxHp, sh, f, vx, vz, shots, kills, deaths] = r, alive = !!(f & 1);
      if (id === myId) {
        if (P.alive && !alive) { P.alive = false; P.deadT = 0; c.sfx('lose', null, .5); } else if (!P.alive && alive) P.alive = true;
        const lost = P.hp + P.shield - hp - sh; if (lost > 0 && alive) c.hurt(lost);
        P.hp = hp; P.maxHp = maxHp; P.shield = sh; P.kills = kills; P.deaths = deaths; continue;
      }
      seen.add(id); let a = mirrors.get(id);
      if (!a) { a = c.mkActor(kind, team, x, z, name, 'net'); a.buf = []; mirrors.set(id, a); }
      else if (a.hidT !== undefined) { a.hidT = undefined; a.buf.length = 0; a.pos.set(x, y, z); actors.push(a); if (a.model) a.model.group.visible = true; } // back in this friend's interest set
      if (alive && !a.alive) c.resetModel(a); a.alive = alive; a.crouch = !!(f & 2); a.stunT = f & 4 ? 1 : 0;
      if (a.kind === 'guard' && hp !== a.hp) a.model?.setDamage?.(clamp(1 - hp / Math.max(1, maxHp), 0, 1));
      a.hp = hp; a.maxHp = maxHp; a.shield = sh; a.vel.set(vx, 0, vz); a.kills = kills; a.deaths = deaths;
      if (a.cShots !== undefined && shots !== a.cShots) a.flashT = .06; a.cShots = shots;
      a.buf.push([m.ts, x, y, z, yaw, pitch]); if (a.buf.length > 8) a.buf.shift();
    }
    for (const [id, a] of mirrors) if (!seen.has(id)) {
      if (m.f && (a.hidT ??= m.ts) > m.ts - HIDE_T) { if (a.hidT === m.ts) { const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); if (a.model) a.model.group.visible = false; } } // out of range: hidden, kept
      else { if (a.hidT === undefined) gone(a); else if (a.model) c.freeModel(a); mirrors.delete(id); } }
    c.objText = safeObj(m.o || ''); c.alarm = !!m.al; c.netTargets = Array.isArray(m.ot) ? m.ot.slice(0, 8).map(t => ({ x: num(t?.[0]), z: num(t?.[1]) })) : []; c.score[0] = m.sc[0] | 0; c.score[1] = m.sc[1] | 0; ct = m.ct;
    c.el.boss.style.display = m.bs ? 'block' : 'none'; if (m.bs) { c.el.bossN.textContent = String(m.bs[0]); c.el.bossI.style.width = clamp(m.bs[1], 0, 1) * 100 + '%'; }
    c.el.timer.style.display = m.tm >= 0 ? 'block' : 'none'; if (m.tm >= 0) c.el.timer.textContent = m.tm.toFixed(1);
    for (const i of m.cu) { const k = world.consoles[i]; if (k && !k.used) { k.used = true; k.mat.color.set(0x40ffc0); } }
    const keys = new Set(); for (const [type, x, z] of m.pk) { const k = type + '|' + x + '|' + z; keys.add(k); if (!pkm.has(k)) pkm.set(k, c.addPickup(type, x, z)); }
    for (const [k, p] of pkm) if (!keys.has(k)) { pkm.delete(k); scene.remove(p.mesh); p.on = false; const i = c.pickups.indexOf(p); if (i >= 0) c.pickups.splice(i, 1); }
    const shs = new Set(); for (const r of Array.isArray(m.sh) ? m.sh.slice(0, 32) : []) { const [id, x, z, yaw, hp, team] = r.map(num); shs.add(id); const s = c.shields.find(o => o.id === id) || c.addShield(team ? 1 : 0, x, z, yaw, hp, id); s.hp = clamp(hp, 0, s.max); }
    for (const s of [...c.shields]) if (!shs.has(s.id)) c.removeShield(s); // a broken one: the host's explode/sound events already played
    const act = new Set(); for (const [i, x, y, z, vx, vy, vz, team, gk, rad] of m.pr) { act.add(i); const p = pool[i] ||= mkProj(); p.setup(team, gk, rad); p.pos.set(x, y, z); p.vel.set(vx, vy, vz); p.on = true; p.show(true); }
    pool.forEach((p, i) => { if (p && !act.has(i) && p.on) { p.on = false; p.show(false); } });
    for (const e of m.ev) event(e);
  }
  function mkProj() { // pooled visual only (the host simulates)
    const mesh = new THREE.Mesh(c.projG, c.projM[0]); mesh.visible = false; scene.add(mesh); let gm = null, gk = '';
    const p = { on: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rad: 0, team: 0,
      setup(team, key, rad) { p.team = team; p.rad = rad; mesh.material = c.projM[team]; mesh.scale.setScalar(rad ? .17 : .07); if (key && key !== gk) { gm?.removeFromParent(); gm = c.models.grenade(key); scene.add(gm); gk = key; } p.key = key; },
      show(v) { const g = v && p.key; mesh.visible = v && !g; if (gm) gm.visible = !!g; }, move(dt) { p.pos.addScaledVector(p.vel, dt); p.vel.y -= (p.key ? 9.8 : 0) * dt; mesh.position.copy(p.pos); if (gm) { gm.position.copy(p.pos); gm.rotation.x += dt * 9; } } };
    return p;
  }
  function event(e) {
    const [k, ...a] = e;
    if (k === 's') { const [name, x, y, z, vol] = a; if (c.WEAPONS[name] && Math.hypot(x - P.pos.x, z - P.pos.z) < 1.5) return; c.sfx(name, { x, y, z }, vol); } // own shots already sounded locally
    else if (k === 'say') c.say([a[0]]);
    else if (k === 'sky') c.sky.play(String(a[0]), { x: num(a[1]), z: num(a[2]), ox: num(a[3]), oz: num(a[4], 1) }); // story set-piece outside (host's stage machine)
    else if (k === 'k') c.feedKill(a[0] ? 1 : 0, String(a[1]), !!a[2], a[3] ? 1 : 0, String(a[4])); // teams go into a class name: numbers only
    else if (k === 'hm') { if (a[2] === myId) c.hitMark(a[0], a[1]); } // hit marker only for the shooter
    else if (fx[k]) fx[k](...a.map(unV));
  }
  const bye = text => { if (ended) return; ended = true; c.leave(text); };
  const hs = [['welcome', onWelcome], ['tp', onTp], ['snap', onSnap], ['am', onAm], ['end', m => { ended = true; c.finish(!!m.won, String(m.why || ''), m.st?.rows ? cleanStats(m.st) : undefined); }], ['bye', () => bye('Host left')]];
  for (const [k, f] of hs) peer.on(k, f);
  peer.onclose = () => { bye('Host left'); prevClose?.(); };
  return {
    cnt, get ct() { return ct; },
    join() { peer.send({ t: 'join', team: P.team, name: P.name }); joinT = 8; },
    grenade() { if (c.spend()) cnt.gc++; },
    interp(dt) {
      if (joinT > 0 && !joined && (joinT -= dt) <= 0) bye('The host did not answer');
      if (off === null) return; const rt = performance.now() / 1000 - off - LERP_DELAY;
      for (const a of mirrors.values()) { const b = a.buf; if (!b.length) continue; let j = -1; while (j + 1 < b.length && b[j + 1][0] <= rt) j++;
        const p = b[Math.max(j, 0)], q = b[Math.min(j + 1, b.length - 1)], k = q[0] > p[0] && j >= 0 ? clamp((rt - p[0]) / (q[0] - p[0]), 0, 1) : 0, dy = Math.atan2(Math.sin(q[4] - p[4]), Math.cos(q[4] - p[4]));
        a.pos.set(p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k, p[3] + (q[3] - p[3]) * k); a.yaw = p[4] + dy * k; a.pitch = p[5] + (q[5] - p[5]) * k; }
    },
    update(dt) {
      for (const p of pool) if (p?.on) { p.move(dt); fx.p(p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, p.rad ? .25 : .1, p.team ? 0xff5a30 : 0xe0b43a, 0); }
      c.el.coop.textContent = `CO-OP · ${P.team ? 'DOMINION' : 'UEN'} · PING ${peer.rtt ?? '—'} MS`;
      if (!joined || (inT += dt) < 1 / IN_HZ) return; inT = 0; const i = c.input();
      peer.send({ t: 'in', n: ++seq, rs: lastRs, x: R2(P.pos.x), y: R2(P.pos.y), z: R2(P.pos.z), yaw: R2(P.yaw), pitch: R2(P.pitch), vx: R2(P.vel.x), vz: R2(P.vel.z), crouch: P.crouch, aim: i.aim, fire: i.fire && P.alive, ...cnt, gi: c.gren, slot: P.cur }, true);
    },
    close() { if (closed) return; closed = true; peer.send({ t: 'leave' }); peer.onclose = prevClose; for (const [k, f] of hs) peer.off(k, f); },
  };
}
