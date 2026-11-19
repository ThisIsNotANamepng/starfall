// Co-op transport, no dependencies. Two ways to link a host with up to 7 friends, both giving the same Peer objects:
//  * Relay (preferred): the game is served by tools/serve.mjs (`npm run serve`), which also relays JSON over a WebSocket at <site root>/net.
//    relayInfo() -> {host, hosted, friends, max, port, lan:[urls]} or null (static host: no relay). `host` = this browser runs on the server
//    machine (loopback) and may host; open index.html?friend to act as a friend from that machine anyway (two windows on one PC).
//      H: const s = await relayHost();   net.relay = s (s.open, s.pin, s.close()); every friend who joins becomes a Peer in net.peers.
//      J: const peer = await relayJoin(callsign, pin);   pin = the host's 4-digit s.pin (the server refuses a wrong one)
//  * Copy-paste codes (fallback for static hosting): WebRTC DataChannels, one fresh offer code PER FRIEND (an offer pairs with exactly one answer).
//      H: const h = await hostPeer();            show h.code (offer)
//      J: const j = await joinPeer(h.code);      show j.code (answer)          j.peer resolves when connected (waits up to ANSWER_MS)
//      H: const peer = await h.accept(j.code);   resolves when connected
// Every function rejects with an Error whose message is fit to show the player (bad code, wrong kind, timeout, ICE failure, no server).
//
// Peer (the same object on both sides and on both transports):
//   peer.send(msg, fast = false)  msg is any JSON value with a string `t` (type). Default = reliable + ordered.
//                                 fast = unordered, no retransmit on WebRTC (snapshots / input; may drop; keep each message < ~16 KB);
//                                 on the relay it is just another socket message. Returns false if the link is not open. Types starting with "_" are reserved.
//   peer.on(type, fn)             fn(msg, peer) for every received message with msg.t === type (several handlers allowed).
//   peer.off(type, fn)            remove a handler added with on().
//   peer.role                     'host' (runs the simulation) or 'join'; co-op FPS uses it to tell who runs the simulation.
//   peer.onclose = () => {}       fires once when the link dies (channel closed, ICE failed, socket closed, or peer.close()).
//   peer.close()                  hang up (the other side gets onclose; on the relay a host kicks that friend).
//   peer.rtt                      round-trip ms from a built-in ping every 2 s (null until the first pong).
// net.peers = every connected Peer (a host collects one per friend, up to 7; a joiner holds just its host). net.peer = the most recently connected
// one still open, or null. Closing a peer removes only that one. peer.id / peer.name: a host-side peer gets "Friend <id>", replaced by the callsign the
// joiner gave (sent as a reserved `_who` message, sanitized, max 16 chars).
// Handles from hostPeer()/joinPeer() also have cancel() to abandon an unfinished handshake.
// Codes: "SF2O." (offer) / "SF2A." (answer) + base64url of a compact binary (~100-150 chars): checksum, DTLS setup, ICE ufrag/pwd (6 bits a char),
// sha-256 fingerprint (32 bytes), udp candidates (type, IPv4 4 bytes / IPv6 16 / mDNS uuid 16 / text, port); decodeCode rebuilds a
// data-channel-only SDP (mid 0, sctp-port 5000: what Chrome and Firefox both offer). Non-trickle ICE: gathering is awaited (max 3 s).
// pair(latencyMs, dropFast) -> [host, join]: two in-memory peers with the same API for one-page tests (JSON round trip, delayed delivery, `fast` may drop).
// Testing: `node test/unit.mjs` covers the codec, `node test/relay.mjs` the relay server; test/net.html (WebRTC) and test/relay.html (relay) in a browser.
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
const GATHER_MS = 3000, CONNECT_MS = 30000, ANSWER_MS = 600000, PING_MS = 2000;

let ids = 0;
const cleanName = n => String(n ?? '').replace(/[^\w .'-]/g, '').slice(0, 16).trim();
export const net = { peer: null, peers: [], relay: null, iceServers: ICE }; // iceServers: override before hostPeer/joinPeer (tests use [] to stay off the network)

// ---- codec ----
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; // = the ICE ufrag/pwd alphabet (RFC 8839 ice-char)
const SETUP = ['actpass', 'active', 'passive'], TYPES = ['host', 'srflx', 'prflx', 'relay'], PREF = [126, 100, 110, 0];
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const DAMAGED = 'The code is damaged or incomplete. Copy it again.';
const sum = b => b.reduce((s, x) => (s * 31 + x) & 255, 7);
const hex = (b, sep = '') => [...b].map(x => x.toString(16).padStart(2, '0')).join(sep);
function v6bytes(a) { // full or ::-compressed IPv6 -> 16 bytes, null if not one
  if (!/^[0-9a-f:]+$/i.test(a) || (a.match(/::/g) || []).length > 1) return null;
  const [l, r] = a.split('::'), L = l ? l.split(':') : [], R = r ? r.split(':') : [], g = r === undefined ? L : [...L, ...Array(8 - L.length - R.length).fill('0'), ...R];
  if (g.length !== 8 || g.some(x => !/^[0-9a-f]{1,4}$/i.test(x))) return null;
  return g.flatMap(x => [parseInt(x, 16) >> 8, parseInt(x, 16) & 255]);
}
const v6text = b => { const s = Array.from({ length: 8 }, (_, i) => ((b[2 * i] << 8) | b[2 * i + 1]).toString(16)).join(':'), runs = s.match(/(^|:)0(:0)+(:|$)/g); return runs ? s.replace(runs.reduce((x, y) => y.length > x.length ? y : x), '::') : s };

export function packSdp(sdp) { // SDP -> bytes (throws a player-facing Error if the browser produced something we cannot carry)
  const get = re => (sdp.match(re) || [])[1], w = [0];
  const ufrag = get(/a=ice-ufrag:(\S+)/), pwd = get(/a=ice-pwd:(\S+)/), fp = get(/a=fingerprint:sha-256 ([0-9A-Fa-f:]{95})/), setup = SETUP.indexOf(get(/a=setup:(\w+)/) || 'actpass');
  if (!ufrag || !pwd || !fp || setup < 0) throw new Error('This browser made a connection offer Starfall cannot shorten. Try Chrome, Edge or Firefox.');
  w.push(setup);
  for (const s of [ufrag, pwd]) {
    if (!/^[A-Za-z0-9+/]{1,255}$/.test(s)) throw new Error('Unexpected ICE credentials from the browser.');
    w.push(s.length); let acc = 0, bits = 0;
    for (const ch of s) { acc = (acc << 6) | B64.indexOf(ch); bits += 6; if (bits >= 8) { bits -= 8; w.push((acc >> bits) & 255); acc &= (1 << bits) - 1 } }
    if (bits) w.push((acc << (8 - bits)) & 255);
  }
  w.push(...fp.split(':').map(x => parseInt(x, 16)));
  const seen = new Set();
  for (const [, comp, proto, addr, port, type] of sdp.matchAll(/a=candidate:\S+ (\d+) (\w+) \d+ (\S+) (\d+) typ (\w+)/g)) {
    const t = TYPES.indexOf(type), key = addr + ' ' + port; // tcp (rarely useful) and duplicates are dropped
    if (comp !== '1' || proto.toLowerCase() !== 'udp' || t < 0 || seen.has(key) || /^fe80:/i.test(addr)) continue; seen.add(key);
    const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(addr), md = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/.exec(addr), v6 = !v4 && !md && v6bytes(addr);
    if (v4) w.push(t, ...v4.slice(1).map(Number));
    else if (v6) w.push(t | 4, ...v6);
    else if (md) w.push(t | 8, ...md.slice(1).join('').match(/../g).map(x => parseInt(x, 16)));
    else { const b = new TextEncoder().encode(addr); if (b.length > 255) continue; w.push(t | 12, b.length, ...b) }
    w.push(+port >> 8, +port & 255);
  }
  const out = Uint8Array.from(w); out[0] = sum(out.subarray(1)); return out;
}

export function unpackSdp(b) { // bytes -> SDP text (throws DAMAGED)
  let i = 1; const u8 = () => { if (i >= b.length) throw new Error(DAMAGED); return b[i++] }, take = n => Array.from({ length: n }, u8);
  if (!b.length || b[0] !== sum(b.subarray(1))) throw new Error(DAMAGED);
  const setup = SETUP[u8()]; if (!setup) throw new Error(DAMAGED);
  const ice = () => { const n = u8(); let s = '', acc = 0, bits = 0; for (const x of take(Math.ceil(n * 6 / 8))) { acc = (acc << 8) | x; bits += 8; while (bits >= 6 && s.length < n) { bits -= 6; s += B64[(acc >> bits) & 63]; acc &= (1 << bits) - 1 } } return s };
  const ufrag = ice(), pwd = ice(), fp = hex(take(32), ':').toUpperCase(), cands = [];
  while (i < b.length) {
    const k = u8(), t = k & 3, kind = k >> 2; let addr;
    if (k > 15) throw new Error(DAMAGED);
    if (kind === 0) addr = take(4).join('.');
    else if (kind === 1) addr = v6text(take(16));
    else if (kind === 2) addr = hex(take(16)).replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-') + '.local';
    else addr = new TextDecoder().decode(Uint8Array.from(take(u8())));
    const port = (u8() << 8) | u8(), n = cands.length;
    cands.push(`a=candidate:${n + 1} 1 udp ${PREF[t] * 2 ** 24 + (65535 - n) * 256 + 255} ${addr} ${port} typ ${TYPES[t]}${t ? ' raddr 0.0.0.0 rport 0' : ''}`);
  }
  return ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fp}`, `a=setup:${setup}`, 'a=mid:0', 'a=sctp-port:5000', ...cands, ''].join('\r\n');
}

export async function encodeCode(kind, sdp) { return `SF2${kind}.` + b64(packSdp(sdp)) } // kind 'O' offer | 'A' answer
export async function decodeCode(kind, code) {
  const c = String(code ?? '').replace(/\s+/g, '');
  if (!c) throw new Error('Paste a code first.');
  if (/^SF1[OA]\./.test(c)) throw new Error('That code is from an older version of Starfall. Both players need to reload the game, then make new codes.');
  const m = /^SF2([OA])\.([A-Za-z0-9_-]+)$/.exec(c);
  if (!m) throw new Error('That is not a Starfall code (it should start with SF2). Copy the whole code.');
  if (m[1] !== kind) throw new Error(kind === 'O' ? 'That is a reply code. Paste the HOST\'s code here instead.' : 'That is the host\'s code. Paste your FRIEND\'s reply code here instead.');
  let bytes; try { bytes = unb64(m[2]) } catch { throw new Error(DAMAGED) }
  return unpackSdp(bytes);
}

// ---- the Peer object both transports share ----
// tx(text, fast) -> bool sends; hangup() tears the link down. Returns {peer, recv(text), up()}: up() registers a link that just opened.
function makePeer(role, tx, hangup) {
  const handlers = {};
  let closed = false, ping = 0;
  const peer = {
    rtt: null, onclose: null, role, id: 0, name: '', callsign: '',
    send(msg, fast = false) { if (closed) return false; try { return tx(JSON.stringify(msg), fast) } catch { return false } },
    on(type, fn) { (handlers[type] ||= []).push(fn) },
    off(type, fn) { handlers[type] = (handlers[type] || []).filter(f => f !== fn) },
    close() { if (closed) return; closed = true; clearInterval(ping); try { hangup() } catch {} const i = net.peers.indexOf(peer); if (i >= 0) net.peers.splice(i, 1); if (net.peer === peer) net.peer = net.peers[net.peers.length - 1] ?? null; peer.onclose?.() },
  };
  const recv = text => {
    let m; try { m = JSON.parse(text) } catch { return }
    if (m?.t === '_ping') return peer.send({ t: '_pong', ts: m.ts });
    if (m?.t === '_who') return void (peer.name = cleanName(m.name) || peer.name);
    if (m?.t === '_pong') return void (peer.rtt = Math.round(performance.now() - m.ts));
    for (const fn of handlers[m?.t] || []) try { fn(m, peer) } catch (e) { console.error('[net]', e?.stack || e) }
  };
  const up = () => { peer.id = ++ids; peer.name = 'Friend ' + peer.id; net.peers.push(peer); net.peer = peer; if (peer.callsign) peer.send({ t: '_who', name: peer.callsign }); ping = setInterval(() => peer.send({ t: '_ping', ts: performance.now() }), PING_MS); peer.send({ t: '_ping', ts: performance.now() }) };
  return { peer, recv, up };
}

// ---- WebRTC + codes ----
const timeout = (ms, what) => { let id; const p = new Promise((_, rej) => { id = setTimeout(() => rej(new Error(what)), ms) }); return [p, () => clearTimeout(id)] };

function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(res => {
    const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', ch); res() }; // dead STUN: ship what we have
    const ch = () => pc.iceGatheringState === 'complete' && done(), t = setTimeout(done, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', ch);
  });
}

// Wraps a fresh RTCPeerConnection. Both ends create the same two pre-negotiated channels (id 0 reliable, id 1 fast).
function open(role) {
  const pc = new RTCPeerConnection({ iceServers: net.iceServers });
  const rc = pc.createDataChannel('r', { negotiated: true, id: 0 });
  const fc = pc.createDataChannel('f', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
  const { peer, recv, up } = makePeer(role, (s, fast) => { const ch = fast ? fc : rc; if (ch.readyState !== 'open') return false; ch.send(s); return true }, () => pc.close());
  rc.onmessage = fc.onmessage = ev => recv(ev.data);
  rc.onclose = fc.onclose = () => peer.close();
  pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) peer.close() };
  const ready = new Promise((res, rej) => { // resolves when both channels are open
    let n = 0; rc.onopen = fc.onopen = () => { if (++n < 2) return; up(); res(peer) };
    pc.addEventListener('connectionstatechange', () => pc.connectionState === 'failed' && rej(new Error('Connection failed: no route between the two computers (strict NAT or firewall). The host can run the game with npm run serve instead: no codes, and friends connect through it.')));
  });
  return { pc, peer, ready, cancel: () => { if (!net.peers.includes(peer)) peer.close() } };
}

const connecting = (c, ms) => { const [t, stop] = timeout(ms, 'Timed out: the connection was not established. Check both codes and try again.'); return Promise.race([c.ready, t]).catch(e => { c.peer.close(); throw e }).finally(stop) };

export async function hostPeer() {
  const c = open('host');
  try {
    await c.pc.setLocalDescription(await c.pc.createOffer()); await gathered(c.pc);
    return {
      code: await encodeCode('O', c.pc.localDescription.sdp), cancel: c.cancel,
      async accept(answerCode) {
        const sdp = await decodeCode('A', answerCode);
        try { await c.pc.setRemoteDescription({ type: 'answer', sdp }) } catch { throw new Error('That reply code does not match this host code (each friend needs their own host code). Make a new host code.') }
        return connecting(c, CONNECT_MS);
      },
    };
  } catch (e) { c.peer.close(); throw e }
}

export async function joinPeer(offerCode, callsign = '') {
  const sdp = await decodeCode('O', offerCode);
  const c = open('join'); c.peer.callsign = cleanName(callsign);
  try {
    try { await c.pc.setRemoteDescription({ type: 'offer', sdp }) } catch { throw new Error('That host code could not be read. Ask for a new one.') }
    await c.pc.setLocalDescription(await c.pc.createAnswer()); await gathered(c.pc);
    return { code: await encodeCode('A', c.pc.localDescription.sdp), cancel: c.cancel, peer: connecting(c, ANSWER_MS) };
  } catch (e) { c.peer.close(); throw e }
}

// ---- relay (tools/serve.mjs) ----
// Wire: friend <-> server = bare message JSON; host <-> server = "<friendId> <json>", id 0 = server control
// (server -> host {t:'_join',id} / {t:'_leave',id}; host -> server {t:'_kick',id}; server -> anyone {t:'_ok'} / {t:'_err',msg}).
const relayUrl = p => new URL('../' + p, import.meta.url); // the relay lives at the site root, next to index.html
export async function relayInfo() {
  try {
    const r = await fetch(relayUrl('net/info'), { cache: 'no-store', signal: AbortSignal.timeout(3000) }); if (!r.ok) return null;
    const j = await r.json(); return j?.relay ? { ...j, host: !!j.host && !/[?&]friend\b/.test(location.search) } : null;
  } catch { return null }
}
function socket(role, name = '', pin = '') {
  const u = relayUrl('net'); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = new URLSearchParams({ role, name, pin });
  return new WebSocket(u);
}
const ctl = s => { if (!s.startsWith('{"t":"_')) return null; try { return JSON.parse(s) } catch { return null } };
export function relayHost() {
  return new Promise((res, rej) => {
    const ws = socket('host'), friends = new Map(); let err = '';
    const s = { get open() { return ws.readyState === 1 }, close() { ws.close() }, onclose: null, pin: '' };
    ws.onmessage = ev => {
      const d = String(ev.data), sp = d.indexOf(' '), bare = d[0] === '{', id = bare ? 0 : +d.slice(0, sp), body = bare ? d : d.slice(sp + 1); // _ok/_err come bare
      if (id) return friends.get(id)?.recv(body);
      const m = ctl(body); if (!m) return;
      if (m.t === '_ok') { s.pin = String(m.pin || ''); net.relay = s; res(s) }
      else if (m.t === '_err') err = m.msg;
      else if (m.t === '_join' && !friends.has(m.id)) {
        const f = makePeer('host', t => ws.readyState === 1 && (ws.send(m.id + ' ' + t), true), () => { friends.delete(m.id); if (ws.readyState === 1) ws.send('0 ' + JSON.stringify({ t: '_kick', id: m.id })) });
        friends.set(m.id, f); f.up();
      } else if (m.t === '_leave') friends.get(m.id)?.peer.close();
    };
    ws.onclose = () => { if (net.relay === s) net.relay = null; for (const f of [...friends.values()]) f.peer.close(); rej(new Error(err || 'Could not reach the game server.')); s.onclose?.() };
  });
}
export function relayJoin(callsign = '', pin = '') {
  return new Promise((res, rej) => {
    const ws = socket('join', cleanName(callsign), String(pin).trim()); let err = '';
    const f = makePeer('join', t => ws.readyState === 1 && (ws.send(t), true), () => ws.close()); f.peer.callsign = cleanName(callsign);
    ws.onmessage = ev => {
      const d = String(ev.data), m = ctl(d);
      if (m?.t === '_ok') { f.up(); res(f.peer) } else if (m?.t === '_err') err = m.msg; else f.recv(d);
    };
    ws.onclose = () => { f.peer.close(); rej(new Error(err || 'Could not reach the game server.')) };
  });
}

export function pair(latency = 0, drop = 0) {
  const mk = role => {
    const hs = {}, p = {
      rtt: latency * 2, onclose: null, role, other: null, closed: false, id: ++ids, name: 'Friend ' + ids,
      send(msg, fast = false) {
        if (p.closed || p.other.closed) return false;
        if (fast && Math.random() < drop) return true;
        const data = JSON.stringify(msg); setTimeout(() => p.other.recv(data), latency); return true;
      },
      recv(data) { if (p.closed) return; const m = JSON.parse(data); for (const fn of hs[m.t] || []) try { fn(m, p) } catch (e) { console.error('[net]', e?.stack || e) } },
      on(type, fn) { (hs[type] ||= []).push(fn) },
      off(type, fn) { hs[type] = (hs[type] || []).filter(f => f !== fn) },
      close() { if (p.closed) return; p.closed = true; setTimeout(() => p.other.close(), latency); p.onclose?.() },
    };
    return p;
  };
  const a = mk('host'), b = mk('join'); a.other = b; b.other = a; return [a, b];
}
