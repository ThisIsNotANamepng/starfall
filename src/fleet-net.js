// Fleet Command co-op glue (step 4d) for src/fleet.js over src/net.js Peers. Same shape as fps-net.js: the host runs the only simulation.
//
//   hostNet(c)   announces the battle (`mission` with fleet:1 and the asteroid field / ship names / planet, so the joiner builds the same scene), lets
//                each friend `join` a side and deals that side's CPU ships among the friends on it, round-robin by ship id: team 0 = the builder's
//                "Allied CPU" ships, team 1 = every enemy ship. Dealt again whenever a friend joins or leaves (a leaver's ships go back to the CPU AI);
//                the host's own ships are never dealt. ~12x/s it builds ONE `snap` for every joined friend.
//   clientNet(c) the joiner runs NO simulation: ships are interpolated ~120 ms behind the host, projectiles/fighters extrapolated from the last
//                snapshot, fx/sounds replayed from events; selecting and ordering its own ships sends `ord` messages.
// Messages. reliable: host->join `mission` {name, fleet:1, o}, `welcome` {own, team}, `end` {w (winning team, -1 = none), k, l (kills, losses)}, `bye`;
//                     join->host `hello` (resend mission), `join` {team}, `leave`,
//                     `ord` {id, k:'move'|'amove'|'attack'|'stop'|'ab'|'st', x, z (move/amove), tg (attack target id), v (stance), q (queue)}.
//            fast:    host->join `snap` {n, ts, tm (battle clock), ps (paused), s: ship rows ([id] once dead), p: projectiles, f: fighters, ev: events}.
// Trust: the host applies an `ord` only to a live ship that friend owns (anything else is counted in `rejected` and dropped) and reads only clamped
//        numbers and known keywords. Joiners receive the whole battle state; fog of war is display-only on their side.
// Pause: only the host's Space pauses (everyone, "Paused by host"); while friends may be connected the host's Esc menu does not stop time.
const R1 = v => Math.round(v * 10) / 10, R2 = v => Math.round(v * 100) / 100, num = (v, d = 0) => Number.isFinite(v) ? v : d, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const SNAP_HZ = 12, DELAY = .12, STANCE = ['aggressive', 'hold', 'evasive'], KINDS = ['pulse', 'rail', 'torp', 'missile', 'pod', 'mine'];
const FXK = ['beam', 'burst', 'flash', 'explode', 'ring', 'flak'], UI = new Set(['alert', 'click', 'order', 'win', 'lose']), ORD = new Set(['move', 'amove', 'attack', 'stop', 'ab', 'st']);
const CPU = ['ally', 'enemy'], DEAD_N = 36; // a dead ship's `[id]` row goes out for 3 s (fast channel may drop some), then the row is left out

export function hostNet(c) {
  const { peers, ships } = c, rem = new Map(), prevClose = new Map(), evs = []; let acc = 0, n = 0, depth = 0, deadUntil = 0;
  const out = { rejected: 0, bytes: 0, rem };
  const push = e => { if (rem.size && evs.length < 80) evs.push(e); };
  for (const k of FXK) { const f = c.fx[k].bind(c.fx); c.fx[k] = (...a) => { if (!depth) push([k, ...a.map(v => typeof v === 'number' ? R2(v) : Array.isArray(v) ? v.map(R2) : v)]); depth++; try { return f(...a); } finally { depth--; } }; } // nested calls (explode -> flash) replay on their own
  const play = c.sfx.play.bind(c.sfx); c.sfx.play = (k, v) => { if (!UI.has(k)) push(['s', k, R1(c.sndAt[0]), R1(c.sndAt[1])]); return play(k, v); }; // sndAt = the spot the last vol() call measured
  function deal(team) {
    const fr = [...rem.values()].filter(f => f.team === team);
    ships.filter(s => s.alive && s.team === team && s.owner !== 'player').sort((a, b) => a.id - b.id).forEach((s, i) => {
      const o = fr.length ? fr[i % fr.length].own : CPU[team]; if (s.owner !== o) { s.owner = o; s.ai = !fr.length; s.orders = []; }
    });
  }
  const drop = p => { const f = rem.get(p); if (!f) return; rem.delete(p); deal(f.team); c.log(`${f.name} left the battle.`, 'bad'); if (!rem.size) evs.length = 0; };
  const onHello = (m, p) => p.send({ t: 'mission', name: 'Fleet battle', fleet: 1, o: c.mission });
  const onJoin = (m, p) => {
    if (rem.has(p)) return; const f = { own: 'f' + p.id, team: m?.team === 1 ? 1 : 0, name: p.name }; rem.set(p, f); deal(f.team); deadUntil = n + DEAD_N; /* a late joiner needs the dead rows too */
    p.send({ t: 'welcome', own: f.own, team: f.team }); c.log(`${f.name} joined (${f.team ? 'Vharek' : 'UEN'}) · ${ships.filter(s => s.alive && s.owner === f.own).length} ships`, 'good');
  };
  const onOrd = (m, p) => {
    const f = rem.get(p), s = f && ships.find(o => o.id === m?.id); let o = null;
    if (s && s.alive && s.owner === f.own && ORD.has(m.k)) {
      o = { k: m.k };
      if (m.k === 'attack') { o.t = ships.find(e => e.id === m.tg); if (!o.t || !o.t.alive || o.t.team === s.team) o = null; }
      else if (m.k === 'move' || m.k === 'amove') { o.x = clamp(num(m.x), -c.AX, c.AX); o.z = clamp(num(m.z), -c.AZ, c.AZ); }
      else if (m.k === 'st' && !STANCE.includes(o.v = m.v)) o = null;
    }
    if (o) c.apply(s, o, !!m.q); else out.rejected++;
  };
  const hs = [['hello', onHello], ['join', onJoin], ['ord', onOrd], ['leave', (m, p) => drop(p)]];
  for (const p of peers) { for (const [k, f] of hs) p.on(k, f); prevClose.set(p, p.onclose); p.onclose = () => { drop(p); prevClose.get(p)?.(); }; onHello(null, p); } // a friend waiting in the lobby launches at once
  const ordRow = s => s.owner[0] !== 'f' ? 0 :  /* the client only draws order paths of its own (friend-owned) ships */ s.orders.slice(0, 6).map(o => o.t ? [o.k, o.t.id] : [o.k, R1(o.x), R1(o.z)]);
  function snapshot() {
    const m = { t: 'snap', n: ++n, ts: performance.now() / 1000, tm: R1(c.time), ps: c.paused ? 1 : 0,
      s: ships.map(s => !s.alive ? ((s.dn ??= n) + DEAD_N > n || n < deadUntil ? [s.id] : null) : [s.id, s.team, s.owner, R1(s.x), R1(s.z), R2(s.a), R2(s.bank), R2(s.thr), R1(s.vx), R1(s.vz), Math.ceil(s.hull), Math.ceil(s.shield),
        (s.seen[0] ? 2 : 0) | (s.seen[1] ? 4 : 0) | (s.disabled ? 8 : 0) | (s.charged ? 16 : 0) | (s.jammed ? 32 : 0) | (s.board > 0 ? 64 : 0) | (s.blackT > 0 ? 128 : 0) | (s.inNeb ? 256 : 0),
        R1(Math.max(0, s.abCd)), R1(Math.max(0, s.abT)), STANCE.indexOf(s.stance), R2(s.shA), ordRow(s)]).filter(Boolean),
      p: c.projs.map(p => [KINDS.indexOf(p.kind), p.team, Math.round(p.x), Math.round(p.z), Math.round(p.vx), Math.round(p.vz), (p.small ? 1 : 0) | (p.pierce ? 2 : 0) | (p.arm > 0 ? 4 : 0)]),
      f: c.fighters.map(f => [f.team, Math.round(f.x), Math.round(f.z), R2(f.a)]), ev: evs.splice(0) };
    let len = JSON.stringify(m).length;
    if (len > 14000) { m.ev = []; m.p = m.p.filter(p => p[0]); len = JSON.stringify(m).length; } // fast channel budget: events and pulse bolts go first
    if (len > 14000) m.p = m.p.slice(0, 120); // shortcut: a huge fleet's torpedo cloud is truncated; per-friend interest filtering would fix it
    out.bytes = len; return m;
  }
  return Object.assign(out, {
    tick(dt) { if (rem.size && (acc += dt) >= 1 / SNAP_HZ) { acc = 0; const m = snapshot(); for (const p of rem.keys()) p.send(m, true); } }, // real time: a paused host keeps streaming
    end(w, k, l) { for (const p of rem.keys()) p.send({ t: 'end', w, k, l }); },
    close() { for (const p of peers) { p.send({ t: 'bye' }); for (const [k, f] of hs) p.off(k, f); p.onclose = prevClose.get(p); } rem.clear(); },
  });
}

export function clientNet(c) {
  const { peer, ships } = c, byId = new Map(ships.map(s => [s.id, s])), prevClose = peer.onclose; let off = null, lastN = 0, joinT = 8, joined = false, focused = false, ended = false, closed = false;
  const out = { snaps: 0 };
  const unO = r => r.length === 2 ? { k: r[0], t: byId.get(r[1]) } : { k: r[0], x: r[1], z: r[2] };
  function onSnap(m) {
    if (!(m.n > lastN) || ended) return; lastN = m.n; out.snaps++;
    const d = performance.now() / 1000 - m.ts; off = off === null || d < off ? d : off + (d - off) * .02; // follows the fastest delivery, creeps up slowly
    c.sync(num(m.tm), !!m.ps);
    for (const r of m.s) {
      const s = byId.get(r[0]); if (!s) continue;
      if (r.length === 1) { if (s.alive) c.bury(s); continue; }
      if (!s.alive) continue;
      const [, team, owner, x, z, a, bank, thr, vx, vz, hull, sh, fl, abCd, abT, st, shA, ord] = r;
      if (team !== s.team) { s.team = team ? 1 : 0; c.rechip(s); }
      Object.assign(s, { owner: String(owner), bank, thr, vx, vz, hull, shield: sh, abCd, abT, stance: STANCE[st] || 'aggressive', seen: [!!(fl & 2), !!(fl & 4)], disabled: !!(fl & 8), charged: !!(fl & 16),
        jammed: !!(fl & 32), board: fl & 64 ? 1 : 0, blackT: fl & 128 ? 1 : 0, inNeb: !!(fl & 256), orders: ord ? ord.map(unO).filter(o => 'x' in o || o.t) : [] });
      if (shA > s.shA + .1) { s.shA = shA; s.shT = 0; }
      s.gfx.group.visible = s.seen[c.ME];
      (s.buf ||= []).push([m.ts, x, z, a]); if (s.buf.length > 8) s.buf.shift();
    }
    c.projs.length = 0;
    for (const [k, team, x, z, vx, vz, f] of m.p) c.projs.push({ kind: KINDS[k] || 'pulse', team, x, z, vx, vz, a: Math.atan2(vz, vx), small: !!(f & 1), pierce: !!(f & 2), arm: f & 4 ? 1 : 0 });
    c.fighters.length = 0;
    for (const [team, x, z, a] of m.f) c.fighters.push({ team, x, z, a, bank: 0 });
    for (const [k, ...a] of m.ev) { if (k === 's') c.sfx.play(a[0], c.vol(a[1], a[2])); else if (FXK.includes(k)) c.fx[k](...a); }
    if (!focused && c.who.own && ships.some(s => s.alive && s.owner === c.who.own)) { focused = true; c.focus(); c.log(`You command ${ships.filter(s => s.alive && s.owner === c.who.own).length} ships. The host runs the battle.`, 'good'); }
  }
  const bye = text => { if (ended) return; ended = true; c.leave(text); };
  const hs = [['welcome', m => { joined = true; c.who.own = String(m.own); }], ['snap', onSnap], ['end', m => { if (ended) return; ended = true; c.finish(m.w === c.ME, m.k | 0, m.l | 0); }], ['bye', () => bye('The host left the battle.')]];
  for (const [k, f] of hs) peer.on(k, f);
  peer.onclose = () => { bye('The link to the host was lost.'); prevClose?.(); };
  peer.send({ t: 'join', team: c.ME });
  return Object.assign(out, {
    order(s, o, q) { peer.send({ t: 'ord', id: s.id, k: o.k, x: o.x, z: o.z, tg: o.t?.id, v: o.v, q: !!q }); },
    tick(dt, paused) {
      if (!joined && (joinT -= dt) <= 0) bye('The host did not answer.');
      if (!paused) { for (const p of c.projs) { p.x += p.vx * dt; p.z += p.vz * dt; } for (const f of c.fighters) { f.x += Math.cos(f.a) * 95 * dt; f.z += Math.sin(f.a) * 95 * dt; } }
      if (off === null) return; const rt = performance.now() / 1000 - off - DELAY;
      for (const s of ships) { const b = s.buf; if (!s.alive || !b?.length) continue; let j = -1; while (j + 1 < b.length && b[j + 1][0] <= rt) j++;
        const p = b[Math.max(j, 0)], q = b[Math.min(j + 1, b.length - 1)], k = q[0] > p[0] && j >= 0 ? clamp((rt - p[0]) / (q[0] - p[0]), 0, 1) : 0;
        s.x = p[1] + (q[1] - p[1]) * k; s.z = p[2] + (q[2] - p[2]) * k; s.a = p[3] + Math.atan2(Math.sin(q[3] - p[3]), Math.cos(q[3] - p[3])) * k; }
    },
    close() { if (closed) return; closed = true; if (!ended) peer.send({ t: 'leave' }); peer.onclose = prevClose; for (const [k, f] of hs) peer.off(k, f); },
  });
}
