// Peer-to-peer transport (WebRTC DataChannels) with copy-paste signalling: no server, no dependencies.
//
// Flow (host H, joiner J; codes travel over any chat):
//   H: const h = await hostPeer();            show h.code (offer)
//   J: const j = await joinPeer(h.code);      show j.code (answer)          j.peer resolves when connected
//   H: const peer = await h.accept(j.code);   resolves when connected
// Every function rejects with an Error whose message is fit to show the player (bad code, wrong kind, timeout, ICE failure).
//
// Peer (the same object on both sides):
//   peer.send(msg, fast = false)  msg is any JSON value with a string `t` (type). Default = reliable + ordered channel.
//                                 fast = unordered, no retransmit (snapshots / input; may drop; keep each message < ~16 KB).
//                                 Returns false if the channel is not open. Types starting with "_" are reserved (ping).
//   peer.on(type, fn)             fn(msg, peer) for every received message with msg.t === type (several handlers allowed).
//   peer.off(type, fn)            remove a handler added with on().
//   peer.role                     'host' (made the offer) or 'join' (answered it); co-op FPS uses it to tell who runs the simulation.
//   peer.onclose = () => {}       fires once when the link dies (channel closed, ICE failed, or peer.close()).
//   peer.close()                  hang up (the other side gets onclose).
//   peer.rtt                      round-trip ms from a built-in ping every 2 s (null until the first pong).
// net.peers = every connected Peer (a host collects one per friend, up to 7; a joiner holds just its host). net.peer = the most recently connected
// one still open, or null. Closing a peer removes only that one. peer.id / peer.name: a host-side peer gets "Friend <id>", replaced by the callsign the
// joiner gave joinPeer(code, callsign) (sent as a reserved `_who` message, sanitized, max 16 chars).
// Handles from hostPeer()/joinPeer() also have cancel() to abandon an unfinished handshake.
// Codes: "SF1O." (offer) / "SF1A." (answer) + base64url(deflate-raw(trimmed SDP)). Non-trickle ICE: gathering is awaited (max 3 s).
// pair(latencyMs, dropFast) -> [host, join]: two in-memory peers with the same API for one-page tests (JSON round trip, delayed delivery, `fast` may drop).
// Testing: `node test/unit.mjs` covers the codec; test/net.html connects two peers in one page.
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
const GATHER_MS = 3000, CONNECT_MS = 30000, ANSWER_MS = 120000, PING_MS = 2000;

let ids = 0;
const cleanName = n => String(n ?? '').replace(/[^\w .'-]/g, '').slice(0, 16).trim();
export const net = { peer: null, peers: [], iceServers: ICE }; // iceServers: override before hostPeer/joinPeer (tests use [] to stay off the network)

// ---- codec ----
// Lines the receiving side can live without (tcp candidates, hints, size limits); everything else the handshake needs stays.
const DROP = /^a=(candidate:.* tcp |end-of-candidates|extmap-allow-mixed|msid-semantic|max-message-size)/;
const slim = sdp => sdp.split(/\r?\n/).filter(l => l && !DROP.test(l)).join('\n');
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function encodeCode(kind, sdp) { // kind 'O' offer | 'A' answer
  return `SF1${kind}.` + b64(await pipe(new TextEncoder().encode(slim(sdp)), new CompressionStream('deflate-raw')));
}
export async function decodeCode(kind, code) {
  const c = String(code ?? '').replace(/\s+/g, '');
  if (!c) throw new Error('Paste a code first.');
  const m = /^SF1([OA])\.([A-Za-z0-9_-]+)$/.exec(c);
  if (!m) throw new Error('That is not a Starfall code (it should start with SF1). Copy the whole code.');
  if (m[1] !== kind) throw new Error(kind === 'O' ? 'That is a reply code. Paste the HOST\'s code here instead.' : 'That is the host\'s code. Paste your FRIEND\'s reply code here instead.');
  let sdp;
  try { sdp = new TextDecoder().decode(await pipe(unb64(m[2]), new DecompressionStream('deflate-raw'))) }
  catch { throw new Error('The code is damaged or incomplete. Copy it again.') }
  if (!sdp.startsWith('v=0')) throw new Error('The code is damaged or incomplete. Copy it again.');
  return sdp.split('\n').join('\r\n') + '\r\n';
}

// ---- connection ----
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
function open() {
  const pc = new RTCPeerConnection({ iceServers: net.iceServers });
  const rc = pc.createDataChannel('r', { negotiated: true, id: 0 });
  const fc = pc.createDataChannel('f', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
  const handlers = {};
  let closed = false, ping = 0;
  const peer = {
    rtt: null, onclose: null, role: null, id: 0, name: '', callsign: '',
    send(msg, fast = false) {
      const ch = fast ? fc : rc;
      if (ch.readyState !== 'open') return false;
      try { ch.send(JSON.stringify(msg)) } catch { return false }
      return true;
    },
    on(type, fn) { (handlers[type] ||= []).push(fn) },
    off(type, fn) { handlers[type] = (handlers[type] || []).filter(f => f !== fn) },
    close() { if (closed) return; closed = true; clearInterval(ping); try { pc.close() } catch {} const i = net.peers.indexOf(peer); if (i >= 0) net.peers.splice(i, 1); if (net.peer === peer) net.peer = net.peers[net.peers.length - 1] ?? null; peer.onclose?.() },
  };
  const got = ev => {
    let m; try { m = JSON.parse(ev.data) } catch { return }
    if (m?.t === '_ping') return peer.send({ t: '_pong', ts: m.ts });
    if (m?.t === '_who') return void (peer.name = cleanName(m.name) || peer.name);
    if (m?.t === '_pong') return void (peer.rtt = Math.round(performance.now() - m.ts));
    for (const fn of handlers[m?.t] || []) try { fn(m, peer) } catch (e) { console.error('[net]', e) }
  };
  rc.onmessage = fc.onmessage = got;
  rc.onclose = fc.onclose = () => peer.close();
  pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) peer.close() };
  const ready = new Promise((res, rej) => { // resolves when both channels are open
    let n = 0; const up = () => { if (++n < 2) return; peer.id = ++ids; peer.name = 'Friend ' + peer.id; net.peers.push(peer); net.peer = peer; if (peer.callsign) peer.send({ t: '_who', name: peer.callsign }); ping = setInterval(() => peer.send({ t: '_ping', ts: performance.now() }), PING_MS); peer.send({ t: '_ping', ts: performance.now() }); res(peer) };
    rc.onopen = fc.onopen = up;
    pc.addEventListener('connectionstatechange', () => pc.connectionState === 'failed' && rej(new Error('Connection failed: no route between the two computers (strict NAT or firewall).')));
  });
  return { pc, peer, ready, cancel: () => { if (!net.peers.includes(peer)) peer.close() } };
}

const connecting = (c, ms) => { const [t, stop] = timeout(ms, 'Timed out: the connection was not established. Check both codes and try again.'); return Promise.race([c.ready, t]).catch(e => { c.peer.close(); throw e }).finally(stop) };

export async function hostPeer() {
  const c = open(); c.peer.role = 'host';
  try {
    await c.pc.setLocalDescription(await c.pc.createOffer()); await gathered(c.pc);
    return {
      code: await encodeCode('O', c.pc.localDescription.sdp), cancel: c.cancel,
      async accept(answerCode) {
        const sdp = await decodeCode('A', answerCode);
        try { await c.pc.setRemoteDescription({ type: 'answer', sdp }) } catch { throw new Error('That reply code does not match this host code. Start a new host code.') }
        return connecting(c, CONNECT_MS);
      },
    };
  } catch (e) { c.peer.close(); throw e }
}

export async function joinPeer(offerCode, callsign = '') {
  const sdp = await decodeCode('O', offerCode);
  const c = open(); c.peer.role = 'join'; c.peer.callsign = cleanName(callsign);
  try {
    try { await c.pc.setRemoteDescription({ type: 'offer', sdp }) } catch { throw new Error('That host code could not be read. Ask for a new one.') }
    await c.pc.setLocalDescription(await c.pc.createAnswer()); await gathered(c.pc);
    return { code: await encodeCode('A', c.pc.localDescription.sdp), cancel: c.cancel, peer: connecting(c, ANSWER_MS) };
  } catch (e) { c.peer.close(); throw e }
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
