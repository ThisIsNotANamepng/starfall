// tools/serve.mjs: static files (MIME, traversal/dot-files refused), /net/info, WebSocket relay (host <-> friends both ways, loopback-only host,
// friend leave, kick, 7-friend cap, 64 KB cap, host leaving closes friends). Raw WebSockets from node (global WebSocket, Node >= 22). Run by npm test.
import assert from 'node:assert/strict'; import http from 'node:http';
import { startServer, isLoopback, lockKey, MAX_MSG } from '../tools/serve.mjs';

const srv = await startServer({ port: 0, host: '127.0.0.1', root: '.' }), port = srv.address().port, base = `http://127.0.0.1:${port}`;
const raw = p => new Promise(res => http.get({ host: '127.0.0.1', port, path: p }, r => { r.resume(); r.on('end', () => res(r.statusCode)) }));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, what, ms = 3000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) throw new Error('timeout: ' + what); await sleep(5) } };
function client(role, name = '', s = srv, pin = '') {
  const ws = new WebSocket(`ws://127.0.0.1:${s.address().port}/net?role=${role}&name=${name}&pin=${pin}`), c = { ws, got: [], closed: null };
  ws.onmessage = e => c.got.push(String(e.data)); ws.onclose = e => { c.closed = e.code };
  c.ready = () => until(() => c.got.some(m => m.includes('"_ok"')) || c.closed != null, role + ' handshake');
  return c;
}
try {
  // static
  let r = await fetch(base + '/index.html'); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/html/);
  r = await fetch(base + '/src/net.js'); assert.match(r.headers.get('content-type'), /text\/javascript/); assert.match(await r.text(), /relayJoin/);
  r = await fetch(base + '/'); assert.equal(r.status, 200, 'directory -> index.html'); await r.text();
  for (const p of ['/.git/HEAD', '/nope.js', '/%00']) assert.equal(await raw(p), 404, 'refused: ' + p);
  const sub = await startServer({ port: 0, host: '127.0.0.1', root: 'test' }), rawSub = p => new Promise(res => http.get({ host: '127.0.0.1', port: sub.address().port, path: p }, r => { r.resume(); r.on('end', () => res(r.statusCode)) }));
  assert.equal(await rawSub('/unit.mjs'), 200);
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/x%2f..%2f..%2fpackage.json', '/..%5c..%5cpackage.json', '/shots/%2e%2e/%2e%2e/package.json']) assert.equal(await rawSub(p), 404, 'outside root refused: ' + p);
  sub.close(); sub.closeAllConnections();
  const info = await (await fetch(base + '/net/info')).json(); assert.deepEqual([info.relay, info.host, info.hosted, info.max], [1, true, false, 7]); assert.ok(Array.isArray(info.lan));
  const byName = await new Promise(res => http.get({ host: '127.0.0.1', port, path: '/net/info', headers: { Host: 'my-pc:' + port } }, r => { let t = ''; r.on('data', d => t += d); r.on('end', () => res(JSON.parse(t))) }));
  assert.equal(byName.host, false, 'opened by machine name: no HOST GAME (the host socket would refuse it)'); assert.deepEqual(byName.lan, [], 'LAN addresses only for the host');
  for (const [a, k] of [['203.0.113.7', '203.0.113.7'], ['::ffff:203.0.113.7', '203.0.113.7'], ['2001:db8::1:2:3:4', '2001:db8:0:0'], ['2001:db8::5:6:7:8', '2001:db8:0:0'], ['2001:db8::9', '2001:db8:0:0'], ['2a02:8109:b6c0:1d00::1', '2a02:8109:b6c0:1d00'], ['2a02:8109:b6c0:1d00:aaaa::2', '2a02:8109:b6c0:1d00'], ['2001:0db8:0001:0002:0003:0004:0005:0006', '2001:db8:1:2']]) assert.equal(lockKey(a), k, 'lockKey ' + a); // one /64 = one key, short forms included
  assert.ok(isLoopback('127.0.0.1') && isLoopback('::1') && isLoopback('::ffff:127.0.0.1') && !isLoopback('192.168.1.5') && !isLoopback('::ffff:10.0.0.2'));

  // nobody hosting -> a friend is refused with a reason
  const early = client('join'); await until(() => early.closed != null, 'early friend refused'); assert.match(early.got.join(), /Nobody is hosting/);
  // host + two friends, relay both ways
  const H = client('host'); await H.ready(); assert.ok(H.got[0].includes('_ok')); const PIN = JSON.parse(H.got[0]).pin; assert.match(PIN, /^\d{4}$/, 'host gets a PIN');
  const bad = client('join', 'X', srv, PIN === '0000' ? '0001' : '0000'); await until(() => bad.closed != null, 'wrong PIN refused'); assert.match(bad.got.join(), /Wrong PIN/);
  const F1 = client('join', 'Pat', srv, PIN); await F1.ready(); const F2 = client('join', 'Rook', srv, PIN); await F2.ready(); // one after the other: ids follow the join order
  await until(() => H.got.filter(m => m.includes('_join')).length === 2, 'host told about both friends');
  const ids = H.got.filter(m => m.includes('_join')).map(m => JSON.parse(m.slice(2)).id);
  assert.ok((await (await fetch(base + '/net/info')).json()).hosted);
  const second = client('host'); await until(() => second.closed != null, 'second host refused'); assert.match(second.got.join(), /already has a host/);
  F1.ws.send('{"t":"in","n":1}'); F2.ws.send('{"t":"in","n":2}');
  await until(() => H.got.includes(`${ids[0]} {"t":"in","n":1}`) && H.got.includes(`${ids[1]} {"t":"in","n":2}`), 'friend -> host, tagged with the friend id');
  H.ws.send(`${ids[1]} {"t":"snap","x":"${'y'.repeat(40000)}"}`); await until(() => F2.got.some(m => m.startsWith('{"t":"snap"')), 'host -> one friend (large frame)');
  assert.ok(!F1.got.some(m => m.includes('snap')), 'only the addressed friend gets it');
  // leave, kick
  F1.ws.close(); await until(() => H.got.some(m => m.includes('_leave') && m.includes(`"id":${ids[0]}`)), 'leave notification');
  H.ws.send('0 ' + JSON.stringify({ t: '_kick', id: ids[1] })); await until(() => F2.closed != null, 'kick'); await until(() => H.got.some(m => m.includes('_leave') && m.includes(`"id":${ids[1]}`)), 'kick -> leave');
  // cap: 7 friends, the 8th is refused
  const many = Array.from({ length: 7 }, (_, i) => client('join', 'f' + i, srv, PIN)); for (const c of many) await c.ready(); assert.ok(many.every(c => c.closed == null));
  const eighth = client('join', '', srv, PIN); await until(() => eighth.closed != null, '8th refused'); assert.match(eighth.got.join(), /full/);
  // size cap: a frame over MAX_MSG closes that socket (1009)
  many[0].ws.send('x'.repeat(MAX_MSG + 10)); await until(() => many[0].closed != null, 'oversize closes'); assert.equal(many[0].closed, 1009);
  // host leaves -> every friend is closed
  H.ws.close(); await until(() => many.slice(1).every(c => c.closed != null), 'host left closes friends');
  // loopback-only host rule: a server that sees the caller as remote refuses the host role
  const remote = await startServer({ port: 0, host: '127.0.0.1', root: '.', hostOk: () => false }), rh = client('host', '', remote);
  await until(() => rh.closed != null, 'remote host refused'); assert.match(rh.got.join(), /Only the computer running the server can host/); remote.close(); remote.closeAllConnections();
  // keep-alive: a host alone sends nothing; the server's pings (answered by the client) keep it past the idle timeout
  const quick = await startServer({ port: 0, host: '127.0.0.1', root: '.', idleMs: 300 }), lone = client('host', '', quick); await lone.ready();
  await sleep(1000); assert.equal(lone.closed, null, 'silent host kept alive'); lone.ws.close(); quick.close(); quick.closeAllConnections();
  // same-origin: a page from another site is refused; hosting also needs a loopback Host name (DNS rebinding)
  const up = headers => new Promise(res => http.request({ host: '127.0.0.1', port, path: '/net?role=host', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', ...headers } })
    .on('response', r => { r.resume(); res(String(r.statusCode)) })
    .on('upgrade', (r, s, head) => { let t = head.toString(); s.on('data', d => t += d); setTimeout(() => { s.destroy(); res(r.statusCode + ' ' + t) }, 200) }).end());
  assert.equal(await up({ Origin: 'http://evil.example' }), '403', 'foreign origin refused');
  assert.match(await up({ Host: 'evil.example:' + port, Origin: 'http://evil.example:' + port }), /^101 .*Only the computer running the server can host/s, 'rebound name cannot host');
  assert.match(await up({ Origin: 'http://127.0.0.1:' + port }), /^101 .*_ok/s, 'own page can host');
  // brute force: after 5 wrong PINs this address is refused even with the right one, until hosting restarts
  const bf = await startServer({ port: 0, host: '127.0.0.1', root: '.' }), bh = client('host', '', bf); await bh.ready(); const bp = JSON.parse(bh.got[0]).pin, wrong = bp === '0000' ? '0001' : '0000';
  for (let i = 0; i < 5; i++) { const w = client('join', '', bf, wrong); await until(() => w.closed != null, 'wrong ' + i); }
  const late = client('join', '', bf, bp); await until(() => late.closed != null, 'locked out'); assert.match(late.got.join(), /Too many wrong PINs/);
  bh.ws.close(); await sleep(50); const bh2 = client('host', '', bf); await bh2.ready(); const ok2 = client('join', '', bf, JSON.parse(bh2.got[0]).pin); await ok2.ready(); assert.equal(ok2.closed, null, 'new hosting session clears the lock');
  bh2.ws.close(); bf.close(); bf.closeAllConnections();
  console.log('relay server ok');
} finally { srv.close(); srv.closeAllConnections?.() }
