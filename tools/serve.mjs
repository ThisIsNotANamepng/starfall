// Game server for playing with friends: serves the built site/ folder and relays co-op messages over a WebSocket (src/net.js relayHost/relayJoin).
// Usage: npm run serve  (= npm run site, then node tools/serve.mjs)   options: --port 8137  --host 0.0.0.0  --root site  --name "My server" (shown in other players' SERVERS list)
// Friends open http://<your public IP>:<port>/ (forward that TCP port on your router) or the LAN URL printed at start.
// Only a browser on this computer (a loopback address) may host; everyone else joins as a friend (1 host + 7 friends).
// HTTP: GET static files under --root (no dot-files, no path traversal), GET /net/info (JSON), WebSocket /net?role=host|join&name=&pin=.
// Friends need the host's 4-digit PIN (made fresh each time hosting starts, sent only to the host); 5 wrong PINs lock that address out until the next hosting session.
// Wire (text frames): friend <-> server = bare JSON; host <-> server = "<friendId> <json>", id 0 = control (see src/net.js).
// Node built-ins only. startServer(opts) is exported for test/relay.mjs.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import os from 'node:os';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream' };
export const MAX_FRIENDS = 7, MAX_MSG = 65536, IDLE_MS = 30000, PIN_TRIES = 5;
export const isLoopback = a => /^(127\.|::1$|::ffff:127\.)/.test(String(a));
// wrong-PIN lock-out key: IPv4 address, or an IPv6 /64 (one home line owns a whole /64). Expand '::' first: Node prints short forms like 2001:db8::1:2:3:4
export const lockKey = a => { a = String(a).replace(/^::ffff:/, ''); if (!a.includes(':')) return a; const [h, t = ''] = a.split('::'), H = h ? h.split(':') : [], T = t ? t.split(':') : [];
  const g = a.includes('::') ? [...H, ...Array(Math.max(0, 8 - H.length - T.length)).fill('0'), ...T] : H; return g.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(':'); };
const VIRTUAL = /^(docker|br-|veth|virbr|lxc|cni|flannel|vmnet|vboxnet|podman)/; // container/VM bridges: friends never reach the game there
const lanUrls = port => Object.entries(os.networkInterfaces()).filter(([n]) => !VIRTUAL.test(n)).flatMap(([, l]) => l).filter(i => i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${port}/`);

// ---- WebSocket (RFC 6455, server side: text frames, client frames masked) ----
function frame(op, data) {
  const p = Buffer.isBuffer(data) ? data : Buffer.from(data), n = p.length;
  const h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127]), (b => (b.writeBigUInt64BE(BigInt(n)), b))(Buffer.alloc(8))]);
  return Buffer.concat([h, p]);
}
function wsAccept(req, sock, onOpen, idleMs = IDLE_MS) {
  const key = req.headers['sec-websocket-key'];
  if (!key || req.headers.upgrade?.toLowerCase() !== 'websocket') return sock.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\n\r\n`);
  sock.setNoDelay(true);
  let buf = Buffer.alloc(0), parts = [], partLen = 0, closed = false, idle;
  const ws = {
    onmessage: null, onclose: null,
    send(text) { if (!closed) sock.write(frame(1, text)) },
    close(code = 1000, reason = '') { if (closed) return; const b = Buffer.alloc(2); b.writeUInt16BE(code); sock.write(frame(8, Buffer.concat([b, Buffer.from(reason)]))); done(); sock.end() },
  };
  const done = () => { if (closed) return; closed = true; clearTimeout(idle); clearInterval(pinger); ws.onclose?.() };
  const alive = () => { clearTimeout(idle); idle = setTimeout(() => { ws.close(1001, 'idle'); sock.destroy() }, idleMs); idle.unref() };
  const pinger = setInterval(() => closed || sock.write(frame(9, '')), idleMs / 3); pinger.unref(); // browsers answer pings by themselves: a host waiting alone for friends stays connected, a dead link still times out
  sock.on('data', d => {
    alive(); buf = Buffer.concat([buf, d]);
    while (buf.length >= 2 && !closed) {
      const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80; let n = buf[1] & 127, o = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4 } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10 }
      if (!masked) return ws.close(1002, 'unmasked');
      if (n + partLen > MAX_MSG) return ws.close(1009, 'message too big');
      if (buf.length < o + 4 + n) return;
      const mask = buf.subarray(o, o + 4), p = Buffer.from(buf.subarray(o + 4, o + 4 + n)); buf = buf.subarray(o + 4 + n);
      for (let i = 0; i < p.length; i++) p[i] ^= mask[i & 3];
      if (op === 8) { ws.close(); return }
      if (op === 9) { sock.write(frame(10, p)); continue }
      if (op === 10) continue;
      if (op === 2) return ws.close(1003, 'text only');
      if (op !== 0 && op !== 1) return ws.close(1002, 'bad opcode');
      parts.push(p); partLen += n;
      if (fin) { const text = Buffer.concat(parts).toString('utf8'); parts = []; partLen = 0; ws.onmessage?.(text) }
    }
  });
  sock.on('close', done); sock.on('error', done); alive();
  onOpen(ws);
}

// ---- relay: one host, up to MAX_FRIENDS friends ----
function relay(log) {
  let host = null, next = 0, pin = '', fails = new Map(); const friends = new Map(); // id -> ws; fails: address -> wrong PINs this hosting session
  const ctl = m => '0 ' + JSON.stringify(m), err = (ws, msg) => { ws.send(JSON.stringify({ t: '_err', msg })); ws.close(4000, 'refused') };
  return {
    info: canHost => ({ relay: 1, host: canHost, hosted: !!host, friends: friends.size, max: MAX_FRIENDS }),
    connect(ws, role, name, canHost, given = '', addr = '') {
      if (role === 'host') {
        if (!canHost) return err(ws, 'Only the computer running the server can host. Open the game there at http://127.0.0.1:<port>/');
        if (host) return err(ws, 'This server already has a host (another window is hosting).');
        host = ws; pin = String(crypto.randomInt(10000)).padStart(4, '0'); fails = new Map(); ws.send(JSON.stringify({ t: '_ok', pin })); log('host connected, PIN ' + pin);
        ws.onmessage = d => { const sp = d.indexOf(' '), id = +d.slice(0, sp); if (id) return friends.get(id)?.send(d.slice(sp + 1)); try { const m = JSON.parse(d.slice(sp + 1)); if (m.t === '_kick') friends.get(m.id)?.close(4001, 'kicked') } catch {} };
        ws.onclose = () => { host = null; log('host left: closing friends'); for (const f of [...friends.values()]) f.close(4002, 'host left') };
        return;
      }
      if (!host) return err(ws, 'Nobody is hosting yet. Ask the host to open CO-OP → HOST GAME, then try again.');
      addr = lockKey(addr); // IPv6: count wrong PINs per /64
      if ((fails.get(addr) || 0) >= PIN_TRIES) return err(ws, 'Too many wrong PINs. Ask the host to stop hosting and start again.');
      if (given !== pin) { fails.set(addr, (fails.get(addr) || 0) + 1); log(`wrong PIN from ${addr}`); return err(ws, "Wrong PIN. The host's CO-OP screen shows the 4-digit PIN."); }
      if (friends.size >= MAX_FRIENDS) return err(ws, `The game is full (${MAX_FRIENDS + 1} players).`);
      const id = ++next; friends.set(id, ws); host.send(ctl({ t: '_join', id })); ws.send(JSON.stringify({ t: '_ok' })); log(`friend ${id} joined (${name || 'no callsign'})`);
      ws.onmessage = d => host?.send(id + ' ' + d);
      ws.onclose = () => { friends.delete(id); host?.send(ctl({ t: '_leave', id })); log(`friend ${id} left`) };
    },
  };
}

// ---- HTTP ----
// WebSockets skip the browser's same-origin rules: refuse pages from other sites (a browser always sends Origin), and let only a loopback Host name host (stops DNS rebinding)
const sameSite = req => !req.headers.origin || req.headers.origin.replace(/^https?:\/\//, '') === req.headers.host;
const localName = h => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/.test(h || '');
export function startServer({ port = 8137, host = '0.0.0.0', root = 'site', hostOk = isLoopback, log = () => {}, idleMs = IDLE_MS, name = '' } = {}) {
  root = path.resolve(root); const R = relay(log), canHost = req => hostOk(req.socket.remoteAddress) && localName(req.headers.host); // the same rule for the HOST GAME button and the host socket
  const server = http.createServer((req, res) => {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400).end(); return }
    if (p === '/net/info') { const local = canHost(req); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(local ? {} : { 'Access-Control-Allow-Origin': '*' }) /* the SERVERS screen of other players reads this; never the host's own answer, it holds LAN addresses */ }); res.end(JSON.stringify({ name, ...R.info(local), port: server.address().port, lan: local ? lanUrls(server.address().port) : [] })); return } // LAN addresses only for the host's own browser
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return }
    let f = path.resolve(root, '.' + path.posix.normalize('/' + p));
    if ((f !== root && !f.startsWith(root + path.sep)) || /[\0\\]/.test(p) || p.split('/').some(s => s.startsWith('.'))) { res.writeHead(404).end('not found'); return }
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html') } catch {}
    fs.stat(f, (e, st) => {
      if (e || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found'); return }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(f).pipe(res);
    });
  });
  server.on('upgrade', (req, sock) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname !== '/net') return sock.end('HTTP/1.1 404 Not Found\r\n\r\n');
    if (!sameSite(req)) return sock.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    wsAccept(req, sock, ws => R.connect(ws, u.searchParams.get('role'), String(u.searchParams.get('name') || '').replace(/[^\w .'-]/g, '').slice(0, 16), canHost(req), String(u.searchParams.get('pin') || ''), req.socket.remoteAddress), idleMs);
  });
  return new Promise((res, rej) => { server.once('error', rej); server.listen(port, host, () => res(server)) });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d };
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), root = path.resolve(repo, arg('root', 'site')), port = +arg('port', 8137), host = arg('host', '0.0.0.0');
  if (!fs.existsSync(path.join(root, 'index.html'))) { console.log(`${root} has no index.html: building it (npm run site)…`); execFileSync(process.execPath, ['tools/site.mjs'], { cwd: repo, stdio: 'inherit' }) }
  startServer({ port, host, root, name: String(arg('name', '')).slice(0, 40), log: m => console.log(new Date().toTimeString().slice(0, 8), m) }).then(() => {
    console.log(`\nStarfall server: serving ${root} (only that folder) + co-op relay on ${host}:${port}
  Host (this computer): open http://127.0.0.1:${port}/  →  CO-OP → HOST GAME (it shows the PIN friends need)
  Friends on your network: ${lanUrls(port).join('  ') || '(no LAN address found)'}
  Friends on the internet: http://<your public IP>:${port}/  (forward TCP port ${port} on your router to this computer)
  Ctrl+C to stop.\n`);
  }, e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy: close the other server or use --port <n>.` : e.message); process.exit(1) });
}
