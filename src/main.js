// Menu shell: picks a mode, hands a full-screen root to src/fps.js or src/fleet.js, returns to menu when it resolves.
import { CODEX, ACTS } from './lore.js';
// Story scenes load lazily: a missing or broken story/interludes.js must never take the menu down with it.
import { esc } from './util.js';
import { servers } from './servers.js';
let CAST = {}, INTERLUDES = [], CHOICE = null, ENDINGS = {};
import('../story/interludes.js').then(m => ({ CAST, INTERLUDES, CHOICE, ENDINGS } = m), e => console.warn('[menu] story scenes unavailable:', e.message));
import { portrait } from './portraits.js';
import { campaignMap } from './campaign-map.js';
import { uiScale, uiSlider, bindUiSlider } from './text-scale.js';
const menu = document.getElementById('menu'), game = document.getElementById('game');
const save = {
  get unlocked() { try { return Math.min(24, Math.max(0, +localStorage.sfcUnlocked2 | 0)) /* 24-mission campaign (old key held 12-mission progress); a corrupt value must not lock the map */ } catch { return 0 } },
  set unlocked(v) { try { localStorage.sfcUnlocked2 = v } catch {} },
  get ending() { try { return localStorage.sfcEnding || '' } catch { return '' } },
  set ending(v) { try { localStorage.sfcEnding = v } catch {} },
  get mp() { try { return localStorage.sfcMultiplayer === '1' } catch { return false } }, // multiplayer is opt-in (Settings)
  set mp(v) { try { localStorage.sfcMultiplayer = v ? '1' : '0' } catch {} },
  get callsign() { try { return localStorage.sfcCallsign || '' } catch { return '' } }, // co-op name tag (a joiner types it; blank = the host's "Friend N")
  set callsign(v) { try { localStorage.sfcCallsign = v } catch {} },
};
let keyFn = null; // the interlude's key handler; cleared whenever another screen is drawn
addEventListener('keydown', e => !playing && keyFn?.(e)); // a scene left open (co-op friend) must not take keys during a mission
document.documentElement.style.setProperty('--ui', uiScale()); // apply without saving (a defaulted size is not a choice)
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild };
const DIFF = '<option value=0>Cadet<option value=1 selected>Officer<option value=2>Admiral';

function screen(title, build) {
  keyFn = null; menu.replaceChildren(h(`<h2>${title}</h2>`));
  const p = h('<div class=panel></div>'); menu.append(p); build(p);
  if (title) { const b = h('<button>← Back</button>'); b.onclick = home; p.append(b) }
  p.querySelector('button')?.focus();
}
function fail(what, e) {
  console.error(e); document.getElementById('err')?.remove();
  const missing = /dynamically imported|Importing a module/i.test(String(e));
  menu.append(h(`<div id=err>${missing ? what + ' is not installed yet (module still under construction).' : what + ' failed: ' + String(e?.stack || e).replace(/</g, '&lt;')}</div>`));
}
function btn(p, label, sub, fn, disabled) {
  const b = h(`<button ${disabled ? 'disabled' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`);
  b.onclick = async () => { try { await fn() } catch (e) { fail(label, e) } }; p.append(b); return b;
}

// Chrome no longer falls back to software WebGL: with graphics acceleration off or a blocked GPU driver there is no context at all.
function hasGL() { try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g } catch { return false } }
const NO_GL = 'This browser has 3D graphics (WebGL 2) turned off, so the game cannot start. In Chrome or Edge: Settings → System → turn on "Use graphics acceleration when available", relaunch the browser, and check chrome://gpu shows WebGL2 as "Hardware accelerated". Updating the graphics driver or using Firefox also works.';
async function play(file, opts, after) {
  if (!hasGL()) { document.getElementById('err')?.remove(); menu.append(h(`<div id=err>${NO_GL}</div>`)); return }
  menu.style.display = 'none'; playing = true;
  let res = { won: false };
  try { res = await (await import(file)).start(game, opts) || res }
  catch (e) { var err = e }
  game.replaceChildren(); document.exitPointerLock?.();
  menu.style.display = ''; playing = false;
  await after?.(res);
  if (err) fail(file, err);
}

function home() {
  keyFn = null;
  menu.replaceChildren(h('<h1>STARFALL<small><b>UNITED EARTH NAVY</b> · SURVEY COMMAND · UES MERIDIAN</small></h1>'));
  const p = h('<div class=panel></div>'); menu.append(p);
  btn(p, 'CAMPAIGN', 'First-person story missions: the United Earth Navy against the Vharek invasion', campaign);
  btn(p, 'SKIRMISH', 'First-person team battle with CPU squadmates and enemies', skirmish);
  btn(p, 'FIRING RANGE', 'Test mode: every weapon, a dummy that shows the damage it takes, an endless ammo box', () => play('./fps.js', { mode: 'skirmish', map: 'range', range: true, allies: 0, enemies: 1, difficulty: 1, scoreLimit: Infinity }, home));
  btn(p, 'FLEET COMMAND', 'Command starships in tactical fleet battles', fleet);
  if (save.mp || relayUp) btn(p, 'CO-OP', relayUp ? 'Play with friends through this server' : 'Connect to friends (peer to peer, copy-paste codes)', coop);
  const framed = window.parent !== window; // this copy is itself running as a server inside another player's game
  if (!framed) btn(p, 'SERVERS', 'Join a public server or any address', () => servers({ screen, btn, h }, { get: () => save.callsign, set: v => { save.callsign = v } }));
  btn(p, 'SETTINGS', 'UI size, multiplayer', settings);
  btn(p, 'CODEX', 'Earth, the colonies, the Vharek Dominion — the world so far', codex);
  if (framed) btn(p, 'LEAVE SERVER', 'Back to your own game', () => parent.postMessage({ t: 'starfall-leave' }, '*'));
  p.querySelector('button').focus();
  menu.append(h('<div id=tele><span>KESSAR DRIFT · 2190 CE</span><span>ALL SYSTEMS NOMINAL</span></div>'));
}

async function campaign() {
  const { CAMPAIGN } = await import('./fps.js');
  const go = async i => { try { await launch(CAMPAIGN, i) } catch (e) { fail(CAMPAIGN[i].name, e) } };
  screen('CAMPAIGN', p => { keyFn = campaignMap(p, { C: CAMPAIGN, unlocked: save.unlocked, go }) });
  (menu.querySelector('.stars .node.next') || menu.querySelector('.sol'))?.focus(); // screen() focused the first button
}

// Win → story scene → next mission. The finale always asks the choice first; its epilogue depends on the answer.
function launch(C, i, variant) {
  const last = i === C.length - 1;
  if (last && !variant && CHOICE) return choose(C, i);
  coopScene = null;
  return play('./fps.js', { mode: 'campaign', level: i, variant }, r => {
    if (!r.won) return campaign();
    save.unlocked = Math.max(save.unlocked, i + 1); if (last && variant) save.ending = variant; // the ending counts once it is won, not when picked
    const sc = last ? ENDINGS[variant] : INTERLUDES[i]; // undefined when scenes failed to load → straight back to the list
    if (!sc) return campaign();
    const toMenu = () => { coopScene = null; coopCast({ t: 'lobby' }); campaign(); }; // friends go back to their waiting screen
    interlude(sc, p => {
      if (last) btn(p, 'CAMPAIGN COMPLETE', variant === 'take' ? 'You took it up. Play the finale again to set it down.' : 'You set it down. Play the finale again to take it up.', toMenu);
      else btn(p, `CONTINUE — ${i + 2}. ${C[i + 1].name}`, C[i + 1].place, () => launch(C, i + 1));
      btn(p, 'CAMPAIGN MENU', '', toMenu);
    }, n => coopCast(coopScene = { t: 'scene', i, v: last ? variant : '', n })); // co-op friends watch the same scene, line by line
  });
}

function choose(C, i) {
  screen('', p => {
    p.before(h(`<div class=scene><h3>${ACTS[C[i].act]} · MISSION ${i + 1}</h3><p class=line>${CHOICE.prompt}</p></div>`));
    for (const o of CHOICE.options) btn(p, o.label, o.sub, () => launch(C, i, o.id));
    btn(p, '← Back', '', campaign);
  });
}

// One scene: portraits of everyone who speaks, one line at a time. Click / Space / Enter advances, Esc skips to the end.
// onStep(n) reports each line shown (n = lines.length at the end); follow = a co-op friend's copy: no input, returns to(n) driven by the host.
function interlude(sc, end, onStep, follow) {
  const who = [...new Set(sc.lines.map(l => l[0]))];
  menu.replaceChildren(h(`<div class=scene><h3>${sc.place}${sc.time ? ' · ' + sc.time : ''}</h3><h2>${sc.title}</h2>
<div class=cast>${who.map(k => `<figure data-k="${k}">${portrait(k, CAST)}<figcaption>${CAST[k]?.name || k}</figcaption></figure>`).join('')}</div>
<div class=say><b></b><span class=role></span><p></p><i></i><small>CLICK OR SPACE — CONTINUE · ESC — SKIP</small></div></div>`));
  const box = menu.querySelector('.say'), figs = [...menu.querySelectorAll('figure')];
  let n = -1;
  const step = () => {
    ++n; onStep?.(Math.min(n, sc.lines.length)); // not onStep?.(++n): ?. skips the ++ when onStep is null
    if (n >= sc.lines.length) {
      keyFn = null; box.onclick = null; box.querySelector('small').remove(); figs.forEach(f => f.classList.remove('on'));
      const p = h('<div class=panel></div>'); menu.append(p); end(p); p.querySelector('button')?.focus(); return;
    }
    const [k, text, dir] = sc.lines[n];
    figs.forEach(f => f.classList.toggle('on', f.dataset.k === k));
    box.querySelector('b').textContent = CAST[k]?.name || k; box.querySelector('.role').textContent = CAST[k]?.role || '';
    box.querySelector('p').textContent = text; box.querySelector('i').textContent = dir || '';
  };
  if (follow) box.querySelector('small').textContent = 'THE HOST ADVANCES THE SCENE';
  else { box.onclick = step; keyFn = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); step(); } else if (e.code === 'Escape') { n = sc.lines.length - 1; step(); } }; }
  step();
  return to => { while (n < Math.min(to, sc.lines.length)) step(); };
}

// Co-op lobby (transport only, src/net.js): host/join by swapping two codes. A host repeats that for each friend (up to MAX_FRIENDS) and sees them listed;
// a joiner holds one link. Leaving the screen keeps the links; only Disconnect closes them.
// Session follow (4c-1): the host's menu tells friends about every launch (fps-net's `mission`), story scene line (`scene` {i,v,n}) and return to the
// menu (`lobby`); a friend's menu follows outside a mission and launches each mission on the side they picked first. Friends never touch their own save.
const MAX_FRIENDS = 7;
{ const m = window.parent !== window && /^#name=([^&]{1,60})/.exec(location.hash); if (m) try { save.callsign = decodeURIComponent(m[1]).replace(/[^\w .'-]/g, '').slice(0, 16) } catch { /* bad escape */ } } // callsign handed over by the player's own game (servers.js)
let relayUp = false; // served by tools/serve.mjs: CO-OP shows even with Settings → Multiplayer off (friends just open the link)
import('./net.js').then(m => m.relayInfo()).then(i => { relayUp = !!i; if (i && !save.mp && menu.querySelector('h1')) home(); }, () => {});
let pendingLink = null, NET = null, playing = false, coopScene = null, coopTeam = null, following = null;
const hooked = new WeakSet();
function coopCast(m) { for (const x of NET?.net.peers || []) if (x.role === 'host') { hookHost(x); x.send(m); } }
function hookHost(x) { // a friend back from a mission (or just connected) says `hello`: show them the scene still running; fps-net answers it during a mission
  if (hooked.has(x)) return; hooked.add(x); x.on('hello', () => { if (!playing && coopScene) x.send(coopScene); });
}
function hookJoin(x) {
  if (hooked.has(x)) return; hooked.add(x);
  x.on('mission', m => { if (playing) return; following = null; coopTeam == null ? coopPick(m) : coopGo(m, coopTeam); });
  x.on('scene', m => {
    if (playing) return; const sc = m.v ? ENDINGS[m.v] : INTERLUDES[m.i]; if (!sc) return;
    const key = m.i + '|' + m.v, n = Math.max(0, +m.n | 0);
    if (following?.key !== key || !following.el.isConnected) following = { key, to: interlude(sc, p => { p.append(h('<label>Waiting for the host to continue…</label>')); btn(p, 'CO-OP LOBBY', '', coop); }, null, true), el: menu.firstChild };
    following.to(n);
  });
  x.on('lobby', () => { if (!playing && following?.el.isConnected) coop(); });
}
const coopGo = (m, team) => { coopTeam = team; if (m.fleet) return play('./fleet.js', { ...m.o, client: true, team, peer: NET.net.peer }, coop); return play('./fps.js', { ...m.o, scoreLimit: m.o.scoreLimit < 0 ? Infinity : m.o.scoreLimit, client: true, team, peer: NET.net.peer, name: save.callsign }, coop); };
const coopPick = m => screen('CO-OP · MISSION RUNNING', p => {
  p.append(h(`<label>${String(m.name).replace(/[<&]/g, '')} — your friend is playing. Pick a side (you keep it for the next missions):</label>`));
  btn(p, 'JOIN AS UEN SQUADMATE', 'Fight beside the host', () => coopGo(m, 0)); btn(p, 'JOIN AS VHAREK', 'Hunt the host and the Navy', () => coopGo(m, 1));
});
async function coop() {
  NET = await import('./net.js'); const { net, hostPeer, joinPeer, relayInfo, relayHost, relayJoin } = NET;
  pendingLink?.cancel(); pendingLink = null;
  const relay = await relayInfo(); // tools/serve.mjs relay: {host (this is the server machine), hosted, port, lan} or null on a static host
  const copy = async (ta, b) => {
    try { await navigator.clipboard.writeText(ta.value) } catch { ta.select(); document.execCommand('copy') }
    b.firstChild.textContent = 'COPIED'; setTimeout(() => { b.firstChild.textContent = 'COPY CODE' }, 1500);
  };
  const status = (p, text) => { let l = p.querySelector('.st:not(.pl):not(.url)'); if (!l) p.append(l = h('<label class=st><span>STATUS</span><b></b></label>')); l.lastChild.textContent = text };
  const box = (p, label, ro) => { p.append(h(`<label>${label}</label>`)); const t = h(`<textarea rows=2 spellcheck=false ${ro ? 'readonly' : ''}></textarea>`); p.append(t); return t };
  const callsign = p => { const cs = h(`<label>Your callsign <input id=cs maxlength=16 placeholder="Friend" value="${esc(save.callsign.replace(/[^\w .'-]/g, ''))}"></label>`); p.append(cs); return () => (save.callsign = cs.firstElementChild.value) };
  const friends = () => net.peers.filter(x => x.role === 'host');
  // Host: friends listed as they connect. Relay: friends join by opening this server's address. Codes: one fresh code per friend, renewed after each connect.
  const hosting = () => screen('CO-OP · HOST', p => {
    pendingLink?.cancel(); pendingLink = null;
    const rl = !!net.relay?.open, list = h('<div></div>'); status(p, 'HOSTING'); p.append(list);
    if (rl) {
      const local = /^(localhost|127\.|\[::1\])/.test(location.hostname), url = local ? `http://<your public IP>:${relay.port}/` : location.origin + location.pathname.replace(/index\.html$/, '');
      p.append(h(`<label class="st url"><span>PIN for friends</span><b>${esc(net.relay.pin)}</b></label>`), h(`<label class="st url"><span>Friends open</span><b>${esc(url)}</b></label>`));
      if (local && relay.lan.length) p.append(h(`<label class="st url"><span>Same network</span><b>${relay.lan.map(esc).join('<br>')}</b></label>`));
      p.append(h(`<label>then CO-OP → JOIN GAME and type the PIN. No codes.${local ? ` Over the internet: forward TCP port ${relay.port} on your router to this computer.` : ''}</label>`));
    }
    let inv = null;
    if (!rl) {
      inv = h('<div class=col></div>'); p.append(inv);
      inv.append(h('<label>Each friend needs their own code: it works once. After a friend connects, the next code appears here.</label>'));
      const off = box(inv, '1 · Send this code to ONE friend', true); off.value = 'Preparing code…';
      const cb = btn(inv, 'COPY CODE', '', () => copy(off, cb)), ans = box(inv, '2 · Paste the reply code they send back', false), st = h('<label></label>');
      let link; const go = btn(inv, 'CONNECT', '', async () => {
        st.textContent = 'CONNECTING…';
        try { await link.accept(ans.value); if (p.isConnected) hosting() } catch (e) { st.textContent = 'FAILED · ' + e.message }
      }, true);
      inv.append(st); btn(inv, 'NEW CODE', 'If this code got lost or the connection failed', hosting);
      hostPeer().then(l => { if (!p.isConnected) return l.cancel(); link = pendingLink = l; off.value = l.code; go.disabled = false; st.textContent = `Code ready (${l.code.length} characters)` }, e => { st.textContent = 'FAILED · ' + e.message });
    }
    const draw = () => {
      if (rl && !net.relay?.open) { clearInterval(tick); return p.isConnected && coop() } // the server went away
      const ps = friends(); ps.forEach(hookHost);
      status(p, ps.length ? `HOSTING · ${ps.length + 1} PLAYERS` : 'HOSTING · WAITING FOR FRIENDS'); if (inv) inv.hidden = ps.length >= MAX_FRIENDS;
      list.replaceChildren(...ps.map(x => { const r = h('<label class="st pl"><span></span><b></b></label>'); r.firstChild.textContent = x.name; r.lastChild.textContent = `PING ${x.rtt ?? '—'} ms`; return r }));
    };
    const tick = setInterval(() => p.isConnected ? draw() : clearInterval(tick), 500); draw();
    p.append(h(`<label>Start a Campaign or Skirmish mission or a Fleet battle from the main menu: friends join it and each picks a side (in Fleet Command, friends on your side take over the Allied CPU ships). Up to ${MAX_FRIENDS} friends; links stay open while you browse.</label>`));
    btn(p, 'DISCONNECT ALL', rl ? 'Stop hosting' : '', () => { pendingLink?.cancel(); pendingLink = null; net.peers.slice().forEach(x => x.close()); net.relay?.close(); coop() });
  });
  const joined = () => screen('CO-OP', p => {
    const peer = net.peer; status(p, 'CONNECTED'); hookJoin(peer); // joiner: missions and scenes arrive through hookJoin (the host re-sends on `hello`)
    const tick = setInterval(() => { if (!p.isConnected) return clearInterval(tick); status(p, `CONNECTED · PING ${peer.rtt ?? '—'} ms`) }, 500);
    peer.onclose = () => { clearInterval(tick); following = null; if (p.isConnected) coop() };
    p.append(h('<label>Waiting for the host to start a mission…</label>')); peer.send({ t: 'hello' });
    if (coopTeam != null) btn(p, `SIDE · ${coopTeam ? 'VHAREK' : 'UEN SQUADMATE'}`, 'Click to switch for the next mission', () => { coopTeam = 1 - coopTeam; joined(); });
    btn(p, 'DISCONNECT', '', () => peer.close());
  });
  const connected = () => net.relay?.open || friends().length ? hosting() : joined();
  const join = () => screen('CO-OP · JOIN', p => {
    const name = callsign(p);
    const inp = box(p, '1 · Paste the host\'s code (one code per friend)', false);
    const out = box(p, '2 · Send this reply code to the host', true);
    out.hidden = out.previousSibling.hidden = true; let cp;
    btn(p, 'CREATE REPLY', '', async () => {
      try {
        const link = await joinPeer(inp.value, name()); pendingLink = link;
        out.value = link.code; out.hidden = out.previousSibling.hidden = false; out.select(); cp.hidden = false;
        status(p, 'WAITING FOR THE HOST TO CONNECT (UP TO 10 MIN)');
        try { await link.peer; connected() } catch (e) { status(p, 'FAILED · ' + e.message) }
      } catch (e) { status(p, 'FAILED · ' + e.message) }
    });
    cp = btn(p, 'COPY CODE', '', () => copy(out, cp)); cp.hidden = true;
    status(p, 'PASTE THE HOST\'S CODE');
  });
  if (net.peer || net.peers.length || net.relay?.open) return connected();
  screen('CO-OP', p => {
    if (relay?.host) btn(p, 'HOST GAME', 'Friends open this server\'s address and click JOIN GAME: no codes', async () => {
      status(p, 'STARTING…'); try { await relayHost(); hosting() } catch (e) { status(p, 'FAILED · ' + e.message) }
    });
    else if (relay) {
      const name = callsign(p), pin = h('<label>Host\'s PIN <input id=pin maxlength=4 inputmode=numeric autocomplete=off placeholder="0000"></label>'); p.append(pin); // the 4-digit PIN on the host's CO-OP screen
      btn(p, 'JOIN GAME', relay.hosted ? 'The host is waiting for you' : 'Nobody is hosting yet: ask the host to open CO-OP → HOST GAME', async () => {
        status(p, 'CONNECTING…'); try { await relayJoin(name(), pin.firstElementChild.value); joined() } catch (e) { status(p, 'FAILED · ' + e.message) }
      });
    }
    btn(p, 'HOST A GAME', relay ? 'With codes instead of this server (one code per friend)' : 'Make a code for each friend', hosting);
    btn(p, 'JOIN A GAME', relay ? 'With a code instead of this server' : 'Paste the code your friend sent you', join);
  });
}

function settings() {
  screen('SETTINGS', p => {
    p.append(h(`<label>UI size ${uiSlider('ts')}</label>`)); bindUiSlider(p.querySelector('#ts'));
    p.append(h(`<label>Multiplayer (CO-OP on the main menu) <input id=mp type=checkbox ${save.mp ? 'checked' : ''} aria-label="Enable multiplayer"></label>`));
    p.querySelector('#mp').onchange = e => { save.mp = e.target.checked; if (!save.mp) import('./net.js').then(m => { m.net.peers.slice().forEach(x => x.close()); m.net.relay?.close(); }, () => {}); }; // turning it off hangs up any open link
  });
}

function codex() {
  screen('CODEX', p => {
    const open = CODEX.filter(c => (c.after == null || save.unlocked > c.after) && (!c.ending || c.ending === save.ending)); // `ending`: entry belongs to one finale
    open.forEach(c => p.append(h(`<details><summary>${c.title}</summary><p>${c.text}</p></details>`)));
    if (open.length < CODEX.filter(c => !c.ending || c.ending === save.ending).length) p.append(h(`<label>${CODEX.filter(c => !c.ending || c.ending === save.ending).length - open.length} entries locked — advance the campaign</label>`));
    INTERLUDES.forEach((sc, i) => { if (sc && save.unlocked > i) btn(p, `Scene ${i + 1}: ${sc.title}`, sc.place, () => interlude(sc, q => btn(q, '← Back', '', codex))); });
    if (save.ending && ENDINGS[save.ending] && save.unlocked >= INTERLUDES.length) btn(p, `Epilogue: ${ENDINGS[save.ending].title}`, ENDINGS[save.ending].place, () => interlude(ENDINGS[save.ending], q => btn(q, '← Back', '', codex)));
  });
}

async function skirmish() {
  const { MAPS, SK_KINDS } = await import('./fps.js');
  screen('SKIRMISH', p => {
    p.append(h(`<label>Arena <select id=map>${MAPS.map(m => `<option value="${m.id}">${m.name}`).join('')}</select></label>`),
      h('<label>UEN soldiers (CPU) <input id=allies type=number min=0 max=100 value=3></label>'),
      h('<label>UEN robots (Atlas Frames) <input id=robots type=number min=0 max=100 value=1></label>'),
      h('<label>Vharek enemies (CPU) <input id=enemies type=number min=1 max=100 value=4></label>'),
      h(`<label>Difficulty <select id=diff>${DIFF}</select></label>`),
      h('<label>Score limit <input id=score type=number min=5 max=1000 step=5 value=20></label>'),
      h('<label>Infinite <input id=inf type=checkbox aria-label="No score limit"></label>'),
      h(`<fieldset class=foes><legend>Vharek enemy types</legend>${SK_KINDS.map(k => `<label>${k.name}${k.robot ? ' (robot)' : ''} <input type=checkbox data-foe=${k.id} checked></label>`).join('')}</fieldset>`));
    p.querySelector('#inf').onchange = e => { p.querySelector('#score').disabled = e.target.checked; };
    const pv = h('<img class=arena-pv alt="">'), sel = p.querySelector('#map'); // arena preview on the right (assets/previews/<id>.jpg, game renders); hidden if missing
    pv.onerror = () => { pv.style.visibility = 'hidden'; }; sel.onchange = () => { pv.style.visibility = ''; pv.src = `assets/previews/${sel.value}.jpg`; }; menu.prepend(pv); sel.onchange();
    const v = id => p.querySelector('#' + id).value, n = (id, lo, hi) => Math.min(hi, Math.max(lo, +v(id) || lo));
    btn(p, 'DEPLOY', '', () => { const men = n('allies', 0, 100), robots = Math.min(n('robots', 0, 100), 100 - men), // 100 UEN CPUs at most, soldiers first
      foes = [...p.querySelectorAll('[data-foe]:checked')].map(c => c.dataset.foe); // none ticked = the default mix
      play('./fps.js', { mode: 'skirmish', map: v('map'), allies: men + robots, robots, foes,
      enemies: n('enemies', 1, 100), difficulty: +v('diff'), scoreLimit: p.querySelector('#inf').checked ? Infinity : n('score', 5, 1000) }, skirmish); });
  });
}

async function fleet() {
  const { SHIP_TYPES } = await import('./fleet.js');
  const sides = [['player', 'Your command'], ['allies', 'Allied CPU / co-op friends'], ['enemy', 'Enemy CPU / Vharek friends']];
  screen('FLEET COMMAND', p => {
    p.append(h(`<table><tr><th>Class</th>${sides.map(s => `<th>${s[1]}</th>`).join('')}</tr>${SHIP_TYPES.map((t, i) =>
      `<tr><td>${t.name} <small>${t.role || ''}</small><br><small>${t.desc || ''}</small></td>${sides.map(([s]) =>
        `<td><input type=number min=0 max=6 data-side=${s} data-id="${t.id}" value=${s == 'allies' ? 0 : i < 3 ? 1 : 0}></td>`).join('')}</tr>`).join('')}</table>`),
      h(`<label>Difficulty <select id=diff>${DIFF}</select></label>`));
    btn(p, 'ENGAGE', '', () => {
      const o = { player: [], allies: [], enemy: [], difficulty: +p.querySelector('#diff').value };
      p.querySelectorAll('td input').forEach(i => { for (let k = Math.min(6, Math.max(0, +i.value | 0)); k--;) o[i.dataset.side].push(i.dataset.id) });
      if (!o.player.length || !o.enemy.length) return alert('You and the enemy each need at least one ship.');
      play('./fleet.js', o, fleet);
    });
  });
}

home();
