// Starfall — fleet-command mode: real-time-with-pause tactical fleet combat.
// Sim lives on the XZ plane; heading a => forward (cos a, sin a); meshes use rotation.y = -a.
import * as THREE from 'three';
import { CLASSES, SHIP_TYPES, DMG } from './fleet-data.js';
import { uiSlider, bindUiSlider } from './text-scale.js';
import { showLoading, paint } from './loading.js';
import { FACTION, makeMats, buildShip, buildArcs, buildWorld, FX, Post, Sfx, disposeAll } from './fleet-gfx.js';
import { net } from './net.js';
import { hostNet, clientNet } from './fleet-net.js';

export { SHIP_TYPES };

const AX = 820, AZ = 540; // arena half-extents
const TAU = Math.PI * 2;
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const NAMES = [
  ['Meridian', 'Halcyon', 'Quito Dawn', 'Geneva', 'Long Vigil', 'Copernicus', 'Lumen', 'Wayward Star', 'Verity', 'Tessaly Light', 'Celestine', 'Daybreak', 'Charter', 'Zephyr', 'Lantern', 'Open Hand', 'Far Harbor', 'Pathfinder'],
  ['Penance', 'Iron Tithe', 'Ash Vow', 'Skarn', 'Contrition', 'Vorath', 'Anvil Psalm', 'Cinder Oath', 'Gorvak', 'Last Barge', 'Rust Litany', 'Scourge', 'Black Reckoning', 'Ulkor', 'Furnace Creed', 'Atonement', 'Debt of Varkhul', 'Flense'],
];
const BARK = {
  contact: ['MERIDIAN: New contact — Vharek {v} bearing in.', 'MERIDIAN: Sensor return. {v}, weapons hot.', 'Marrow: There they are. Steady, all ships.'],
  kill: ['Marrow: Good shooting. {n} is gone.', 'MERIDIAN: {n} has lost containment. Scratch one {v}.', 'Marrow: {n} is breaking up — next target.', 'Vrax: The {n} has paid its tithe. Close ranks.'],
  loss: ['MERIDIAN: We have lost the {n}. All hands.', 'Marrow: {n} is down. Hold the line!', 'Vrax: Another Earth hull for the furnace.', 'MERIDIAN: {n} — transponder silent.'],
  shield: ['MERIDIAN: {n} reports shield envelope collapsed.', '{n}: Shields are gone, taking hull damage!'],
  ability: ['{n}: {a} engaged.', '{n}: {a} — aye, Captain.'],
  start: ['Marrow: All ships, this is Marrow. Hold formation and pick your shots.', 'Vrax: Iron Tithe — the debt comes due. Burn them.'],
  win: 'Marrow: The Dominion line is broken. Well fought, all of you.',
  lose: 'Vrax: The tithe is paid in full.',
};

export async function start(root, opts = {}) {
  showLoading(root, 'Fleet Command')(1); await paint(); // textures and meshes are built synchronously (seconds on slow machines): paint the panel first
  return new Promise((resolve, reject) => { const undo = []; try { runBattle(root, opts, resolve, undo); } catch (e) { for (const u of undo.reverse()) try { u(); } catch (e2) {} root.replaceChildren(); reject(e); } }); // undo = teardown of what was built before the throw
}

function runBattle(root, opts, done, undo = []) {
  const diff = clamp(opts.difficulty | 0, 0, 2);
  const autoplay = !!opts.autoplay, timeScale = clamp(+opts.timeScale || 1, 0.1, autoplay ? 2000 : 8);
  const dbg = (...a) => { if (autoplay || opts.debug) console.log('[fleet]', ...a); };
  // co-op (src/fleet-net.js): with friends connected this run is the host; opts.client = a friend's mirror (no sim). ME = the team this screen plays.
  const isClient = !!opts.client, ME = isClient && opts.team === 1 ? 1 : 0, who = { own: isClient ? '' : 'player' }; // who.own = owner id of my ships
  const peers = isClient ? [] : (opts.peers ?? net.peers).filter(p => p.role !== 'join');
  let hostN = null, netc = null;

  // ---------- DOM ----------
  root.replaceChildren();
  const el = document.createElement('div'); el.className = 'sfc'; root.appendChild(el);
  const touch = opts.touch ?? (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0); if (touch) el.classList.add('touch');
  el.innerHTML = `<style>
.sfc{position:absolute;inset:0;overflow:hidden;background:#000;font:12px/1.4 "Inter","Helvetica Neue",Helvetica,Arial,sans-serif;color:#f2f2f2;user-select:none;-webkit-user-select:none}
.sfc canvas.gl,.sfc canvas.ov{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.sfc .pn{position:absolute;background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.sfc .ros{top:12px;display:flex;flex-wrap:wrap;gap:4px;padding:8px 10px;max-width:34vw}
.sfc .ros.f{left:12px}.sfc .ros.e{right:12px;justify-content:flex-end}
.sfc .ros h4{flex-basis:100%;margin:0 0 4px;font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#8a8a8a;font-weight:500}.sfc .ros.e h4{text-align:right}
.sfc .chip{width:36px;padding:4px 4px 5px;border:1px solid rgba(255,255,255,.16);text-align:center;cursor:pointer;font:11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.08em;color:#f2f2f2}
.sfc .chip.al{border-style:dashed;color:#8a8a8a}.sfc .chip.en{color:#ff3b30;cursor:default}
.sfc .chip.cs{border-color:#ff5a1f;color:#ff5a1f}
.sfc .chip.dead{opacity:.25;text-decoration:line-through}
.sfc .chip i,.sfc .bar{display:block;height:2px;background:rgba(255,255,255,.12);margin-top:3px;position:relative}
.sfc u{display:block;height:100%;text-decoration:none}.sfc .s u{background:#f2f2f2}.sfc .h u{background:#8a8a8a}.sfc .h.mid u{background:#ff5a1f}.sfc .h.low u{background:#ff3b30}
.sfc .top{top:12px;left:50%;transform:translateX(-50%);padding:7px 18px;text-align:center;letter-spacing:.24em;font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;text-transform:uppercase;white-space:nowrap}
.sfc .pause{position:absolute;top:64px;left:50%;transform:translateX(-50%);padding:8px 28px;font-size:13px;letter-spacing:.3em;text-transform:uppercase;color:#ff5a1f;border:1px solid #ff5a1f;background:rgba(8,8,8,.6);display:none;pointer-events:none}
.sfc .mini{left:12px;bottom:12px;padding:0;background:#000}.sfc .mini canvas{display:block;cursor:crosshair}
.sfc .sel{left:50%;bottom:12px;transform:translateX(-50%);width:520px;max-width:46vw;min-height:120px;padding:12px 16px}
.sfc .sel .hd{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px}.sfc .sel .nm{font-size:13px;letter-spacing:.24em;color:#f2f2f2!important;text-transform:uppercase;font-weight:500}
.sfc .sel .cl{font-size:11px;color:#8a8a8a;letter-spacing:.18em;text-transform:uppercase}.sfc .sel .bar{margin:17px 0 6px}.sfc .sel .bar em{position:absolute;left:0;top:-15px;font:11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#8a8a8a;font-style:normal;letter-spacing:.12em;white-space:nowrap}
.sfc .wl{display:grid;grid-template-columns:1fr 1fr;gap:3px 18px;margin:10px 0;font-size:11px;color:#8a8a8a;letter-spacing:.14em;text-transform:uppercase}.sfc .wl div{display:flex;align-items:center;gap:8px}.sfc .wl span{flex:1;white-space:nowrap}.sfc .wl i{width:54px;height:2px;background:rgba(255,255,255,.12);display:block}.sfc .wl u{background:#f2f2f2}
.sfc .btns{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;align-items:center}
.sfc button{font:500 11px "Inter","Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#f2f2f2;background:transparent;border:1px solid rgba(255,255,255,.16);padding:7px 11px;cursor:pointer;border-radius:0}
.sfc button:hover{border-color:#f2f2f2}.sfc button.on{border-color:#ff5a1f;color:#ff5a1f}.sfc button.ab{flex:1;text-align:left;border-color:rgba(255,255,255,.4)}.sfc button.ab.cd{color:#8a8a8a;border-color:rgba(255,255,255,.16)}
.sfc button small{float:right;margin-left:10px;font:11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#ff5a1f}.sfc button.cd small{color:#8a8a8a}
.sfc .mc{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
.sfc .log{position:absolute;right:12px;bottom:64px;width:340px;max-width:30vw;pointer-events:none;display:flex;flex-direction:column;gap:2px;font-size:12px}
.sfc .log div{padding:4px 9px;background:rgba(8,8,8,.6);border-left:1px solid rgba(255,255,255,.4);color:#f2f2f2;animation:sfcfade 9s forwards}.sfc .log .bad{border-color:#ff3b30}.sfc .log .good{border-color:#ff5a1f}
@keyframes sfcfade{0%{opacity:0}4%{opacity:1}80%{opacity:1}100%{opacity:0}}
.sfc .hint{position:absolute;right:12px;bottom:12px;max-width:24vw;font-size:10px;color:#8a8a8a;letter-spacing:.1em;text-transform:uppercase;pointer-events:none;text-align:right}
.sfc .modal{position:absolute;inset:0;background:rgba(0,0,0,.72);display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;text-align:center}
.sfc .modal h1{margin:0 0 8px;font-size:34px;letter-spacing:.5em;margin-right:-.5em;font-weight:300;color:#f2f2f2}.sfc .modal.lost h1{color:#ff3b30}
.sfc .modal p{margin:0;color:#8a8a8a;letter-spacing:.18em;font-size:12px;text-transform:uppercase;max-width:70vw}.sfc .modal button{font-size:12px;padding:13px 44px;min-width:240px}
.sfc.touch{touch-action:none}.sfc.touch .hint,.sfc.touch .wl{display:none}.sfc.touch .mini canvas{width:110px;height:auto}.sfc.touch .top{top:4px;padding:4px 10px;font-size:10px}.sfc.touch .ros{top:4px;padding:4px 6px;max-width:30vw}.sfc.touch .ros.f{left:4px}.sfc.touch .ros.e{right:4px}.sfc.touch .chip{width:28px}
.sfc.touch .sel{width:300px;max-width:42vw;min-height:0;padding:6px 10px;bottom:4px}.sfc.touch .mini{left:4px;bottom:4px}.sfc.touch .log{right:auto;left:50%;transform:translateX(-50%);bottom:auto;top:34px;max-width:40vw;font-size:10px}.sfc.touch .pause{top:34px}
.sfc .tb{position:absolute;right:4px;bottom:4px;display:none;flex-direction:column;gap:4px;align-items:stretch}.sfc.touch .tb{display:flex}.sfc .tb{gap:3px}.sfc .tb button{background:rgba(8,8,8,.6);padding:6px 8px;min-width:56px;font-size:10px;letter-spacing:.12em}
</style>
<canvas class="gl"></canvas><canvas class="ov"></canvas>
<div class="pn ros f"></div><div class="pn ros e"></div>
<div class="pn top"></div><div class="pause">Tactical Pause</div>
<div class="pn mini"><canvas width="230" height="156"></canvas></div>
<div class="pn sel"></div><div class="log"></div>
<div class="tb"><button data-act="pause">Pause</button><button data-act="all">All</button><button data-act="amove">Atk-move</button><button data-act="stop">Stop</button><button data-act="focus">Focus</button><button data-act="menu">Menu</button></div>
<div class="hint">LMB select · RMB click move/attack · RMB drag orbit · Wheel zoom · MMB pan · Shift queue · A attack-move · S stop · Q ability · X stance · F focus · Space pause · 1-9 groups (Ctrl/Shift+N assign) · Esc menu</div>
<div class="modal menu"><h1>PAUSED</h1><button data-act="resume">Resume</button><button data-act="gfx"></button><label class="ui-scale">UI size ${uiSlider()}</label><button data-act="quit">Quit battle</button></div>
<div class="modal end"><h1></h1><p class="st"></p><p>Click to continue</p></div>`;
  const $ = q => el.querySelector(q);
  const glc = $('canvas.gl'), ov = $('canvas.ov'), ctx = ov.getContext('2d');
  const rosF = $('.ros.f'), rosE = $('.ros.e'), topEl = $('.top'), pauseEl = $('.pause'), selEl = $('.sel'), logEl = $('.log');
  const miniC = $('.mini canvas'), mctx = miniC.getContext('2d'), menuEl = $('.menu'), endEl = $('.end');

  const listeners = [];
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); };
  undo.push(() => { for (const [t, ev, fn, o] of listeners) t.removeEventListener(ev, fn, o); });
  bindUiSlider($('.ui-scale input'));

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' });
  undo.push(() => { renderer.dispose(); renderer.forceContextLoss(); });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; // shadows are switched per quality via the sun light
  // graphics quality: localStorage.sfcQuality = low|medium|high (default high); auto steps down if fps stays < 50
  const QL = ['low', 'medium', 'high'];
  let qLevel = 'high', post = null;
  if (touch) qLevel = 'low'; // phones: low unless the player chose
  try { const v = localStorage.getItem('sfcQuality'); if (QL.includes(v)) qLevel = v; } catch (e) {}
  if (QL.includes(opts.quality)) qLevel = opts.quality;
  const hiRes = qLevel !== 'low', gq = { scale: 1, shadows: 0, bloom: false, post: false };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 2, 16000);
  const mats = makeMats(hiRes, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
  const sfx = new Sfx(); undo.push(() => sfx.close());

  // ---------- battlefield ----------
  // point-symmetric battlefield (rotate 180 deg about the centre) so neither deployment zone gets better cover
  const asteroids = [], nebulae = [{ x: -180, z: 270, r: 155 }, { x: 180, z: -270, r: 155 }, { x: 0, z: 0, r: 110 }];
  if (opts.rocks) for (const [x, z, r] of opts.rocks) asteroids.push({ x: +x || 0, z: +z || 0, r: +r || 20 }); // the host's field
  else for (const [cx, cz, n] of [[-70, -235, 6], [-25, 30, 2]]) for (let i = 0; i < n; i++) {
    const a = { x: cx + rnd(-110, 110), z: cz + rnd(-80, 80), r: rnd(16, 44) };
    if (asteroids.some(b => Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r + 30) || Math.hypot(a.x, a.z) < a.r + 40) continue;
    asteroids.push(a, { x: -a.x, z: -a.z, r: a.r });
  }
  const planet = opts.planet ?? (Math.random() * 3) | 0, world = buildWorld(renderer, scene, mats, asteroids, nebulae, hiRes, planet);
  const fx = new FX(scene, mats, hiRes); undo.push(() => { post?.dispose(); world.dispose(); hostN?.close(); netc?.close(); });

  // ---------- state ----------
  const ships = [], fighters = [], projs = [], graves = [];
  let sel = [], inspect = null, groups = {}, amode = false;
  let time = 0, paused = false, menuOpen = false, state = 'run', endT = 0, raf = 0, endTimer = 0, finished = false;
  let visT = 0, focusT = 0, hudT = 0, logT = 0, frameN = 0;
  const teamFocus = [null, null];
  const stats = { shots: 0, kills: 0, losses: 0, beams: 0, torps: 0, rails: 0, missiles: 0, pods: 0, mines: 0, shotDown: 0, captures: 0 };
  const clicks = [];
  const cam = { x: ME ? 380 : -380, z: 0, d: 560, gx: ME ? 380 : -380, gz: 0, gd: 560, yaw: +opts.yaw || 0, pitch: opts.pitch ? +opts.pitch : null }; // pitch null = auto from zoom
  let W = 1, H = 1, pr = 1;
  const keys = {}, mouse = { x: -1, y: -1, inside: false };
  let drag = null, pan = null, orbit = null;

  let nextId = 1;
  const nameIdx = opts.names ? opts.names.map(v => v | 0) : [(Math.random() * 18) | 0, (Math.random() * 18) | 0], names0 = nameIdx.slice();
  function addShip(typeId, team, owner, x, z, a) {
    if (!CLASSES[typeId]) { console.warn('[fleet] unknown ship type', typeId); typeId = 'frigate'; }
    const c = CLASSES[typeId];
    // Dominion tilt: more iron, less shield, heavier torpedoes
    const hm = (team ? 1.05 : 1) * 1.7, sm = (team ? 0.85 : 1) * 1.7; // Dominion: +5% hull, -15% shield, +1 armor, +8% torpedo; x1.7 = battle pacing
    const s = {
      id: nextId++, c, typeId, team, owner, ai: owner !== 'player' || autoplay, lvl: team ? diff : 1,
      name: (team ? 'VDS ' : 'UES ') + NAMES[team][nameIdx[team]++ % 18], cname: team ? c.vname : c.name,
      x, z, vx: 0, vz: 0, a, bank: 0, thr: 0, hull: c.hull * hm, maxHull: c.hull * hm, shield: c.shield * sm, maxShield: c.shield * sm, sDelay: 0,
      weapons: c.weapons.map(d => ({ d: team && d.type === 'torp' ? { ...d, dmg: d.dmg * 1.08 } : d, cd: rnd(d.cd), tgt: null })),
      orders: [], focus: null, auto: null, stance: 'aggressive', abCd: rnd(4, 10), abT: 0, alive: true,
      armor: c.armor + (team ? 1 : 0), jammed: false, blackT: 0, board: 0, boardN: 0, disabled: false, grapple: null, charged: false,
      seen: [team === 0, team === 1], inNeb: false, thinkT: rnd(0.5), scanT: rnd(0.25), retreat: 0, retCd: 0, hangarT: 3, nf: 0,
      side: Math.random() < 0.5 ? -1 : 1, shA: 0, shT: 9, maxRange: Math.max(...c.weapons.filter(w => !['pd', 'repair', 'flak', 'ew'].includes(w.type)).map(w => w.range)),
      gfx: buildShip(typeId, team, c, mats),
    };
    s.gfx.group.position.set(x, 0, z); s.gfx.group.rotation.y = -a; s.gfx.group.visible = s.seen[ME];
    scene.add(s.gfx.group); ships.push(s); return s;
  }
  function deploy(list, team, ownerOf) {
    const order = { battleship: 0, cruiser: 1, destroyer: 2, frigate: 3, carrier: 4, support: 5 };
    const sorted = list.map((t, i) => [t, ownerOf(i)]);
    const front = sorted.filter(q => (order[q[0]] ?? 3) < 4), back = sorted.filter(q => (order[q[0]] ?? 3) >= 4);
    const sgn = team ? 1 : -1;
    [front, back].forEach((row, r) => row.forEach(([t, o], i) => {
      const col = Math.floor(i / 7), k = i % 7, n = Math.min(7, row.length - col * 7);
      addShip(t, team, o, sgn * (400 + r * 200 + col * 95) + rnd(-10, 10), (k - (n - 1) / 2) * 82 + rnd(-10, 10), team ? Math.PI : 0);
    }));
  }
  const pl = (opts.player || []).slice(0, 40), al = (opts.allies || []).slice(0, 40), en = (opts.enemy || []).slice(0, 40);
  deploy([...pl, ...al], 0, i => (i < pl.length ? 'player' : 'ally'));
  deploy(en, 1, () => 'enemy');
  const alive = t => ships.filter(s => s.alive && s.team === t);

  // ---------- helpers ----------
  function log(msg, cls = '') {
    const d = document.createElement('div'); d.className = cls; d.textContent = msg; logEl.appendChild(d);
    while (logEl.children.length > 7) logEl.firstChild.remove();
    setTimeout(() => d.remove(), 9000);
  }
  const bark = (k, s, cls, extra = '') => log(pick(BARK[k]).replace('{n}', s ? s.name : '').replace('{v}', s ? s.cname : '').replace('{a}', extra), cls);
  const sndAt = [0, 0], vol = (x, z) => (sndAt[0] = x, sndAt[1] = z, clamp(1.25 - Math.hypot(x - cam.x, z - cam.z) / (cam.d * 1.6 + 200), 0, 1));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function blocked(x1, z1, x2, z2) {
    const dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz || 1;
    for (const a of asteroids) {
      const t = clamp(((a.x - x1) * dx + (a.z - z1) * dz) / l2, 0, 1), px = x1 + dx * t - a.x, pz = z1 + dz * t - a.z;
      if (px * px + pz * pz < a.r * a.r * 0.8) return true;
    }
    return false;
  }
  const muzzle = (s, d) => { const c = Math.cos(s.a), n = Math.sin(s.a); return [s.x + d.off[0] * c - d.off[1] * n, s.z + d.off[0] * n + d.off[1] * c]; };
  const accOf = s => (s.team ? [0.6, 0.8, 0.88][diff] : 0.88); // Admiral = player parity: smarter (lvl 2 AI), no accuracy cheat

  // ---------- combat ----------
  function damage(s, dmg, kind, hx, hz, src) {
    if (!s.alive) return;
    dmg *= 0.6; // global pacing
    const { sm, hm, pen } = DMG[kind];
    if (!(s.abT > 0 && s.c.ability.id === 'overcharge')) s.sDelay = 5;
    if (s.shield > 0 && sm > 0) {
      const d = dmg * sm;
      if (d <= s.shield) { s.shield -= d; dmg = 0; } else {
        dmg *= 1 - s.shield / d; s.shield = 0;
        if (s.owner === 'player' && !autoplay) { bark('shield', s, 'bad'); sfx.play('alert'); }
      }
      const dx = hx - s.x, dz = hz - s.z, c = Math.cos(s.a), n = Math.sin(s.a);
      s.gfx.shield.material.uniforms.uHit.value.set(dx * c + dz * n, 0.25, -dx * n + dz * c).normalize();
      s.shT = 0; s.shA = Math.min(1.3, s.shA + 0.75);
      if (kind !== 'pulse' || Math.random() < 0.3) sfx.play('shield', vol(s.x, s.z));
    }
    if (dmg > 0) {
      const hd = dmg * hm; s.hull -= Math.max(hd * 0.25, hd - s.armor * (1 - pen)); // armor: flat per-hit reduction, 25% always lands
      if (kind !== 'board') fx.burst(hx, hz, kind === 'pulse' || kind === 'missile' ? 3 : 10, 30, 0.5, 2.2, 0.3, 1.5, 0.8, 0.3);
      if (kind !== 'pulse' && kind !== 'board') sfx.play('hit', vol(s.x, s.z));
      if (s.hull <= 0) kill(s, src);
    }
  }
  function kill(s) {
    s.alive = false; s.hull = 0; s.shield = 0;
    if (s.grapple) { s.grapple.t.disabled = false; s.grapple = null; }
    fx.explode(s.x, s.z, s.c.radius, true); sfx.play('boom', Math.max(0.35, vol(s.x, s.z)));
    bury(s);
  }
  function bury(s) { // bookkeeping of a death (a co-op client gets the explosion as an event)
    s.alive = false; scene.remove(s.gfx.group); graves.push(s.gfx.group);
    sel = sel.filter(o => o !== s); if (inspect === s) inspect = null;
    if (s.team !== ME) { stats.kills++; bark('kill', s, 'good'); } else { stats.losses++; bark('loss', s, 'bad'); }
    dbg(`t=${time.toFixed(1)} destroyed ${s.name} (${s.cname}) team=${s.team}`);
    hudT = 0;
  }
  function spawnProj(kind, team, x, z, vx, vz, dmg, life, src, tgt, small, extra) {
    const p = { kind, team, x, z, vx, vz, dmg, life, src, tgt, small, pdKill: kind === 'torp' ? 0.5 : 0, a: Math.atan2(vz, vx), spd: Math.hypot(vx, vz) };
    if (extra) Object.assign(p, extra);
    projs.push(p); return p;
  }
  const GUIDED = { torp: 1, missile: 1, pod: 1, mine: 1 }; // everything point defense and flak can shoot down
  function inArc(s, d, t, pad = 0) {
    const dx = t.x - s.x, dz = t.z - s.z, r = d.range + pad;
    if (dx * dx + dz * dz > r * r) return false;
    return Math.abs(wrap(Math.atan2(dz, dx) - s.a - d.dir)) <= d.arc;
  }
  function canHit(s, w, t) {
    if (!t.alive || t.team === s.team || !t.seen[s.team] || !inArc(s, w.d, t, t.c.radius * 0.5)) return false;
    const ty = w.d.type;
    if (ty === 'boarding') return t.shield <= t.maxShield * 0.15; // pods bounce off a live envelope
    return (ty !== 'beam' && ty !== 'rail') || !blocked(s.x, s.z, t.x, t.z);
  }
  function fire(s, w, t) {
    const d = w.d, [mx, mz] = muzzle(s, d), F = FACTION[s.team], v = vol(mx, mz);
    w.cd = d.cd * rnd(0.9, 1.1); stats.shots++;
    const acc = accOf(s) * (t.stance === 'evasive' ? 0.75 : 1);
    const dx = t.x - mx, dz = t.z - mz, dl = Math.hypot(dx, dz) || 1;
    if (d.type === 'beam') {
      stats.beams++;
      const hit = Math.random() < acc * (t.c.radius < 11 ? 0.85 : 1), k = t.c.radius * 0.8 / dl;
      let ex = t.x - dx * k, ez = t.z - dz * k;
      if (!hit) { const sd = Math.random() < 0.5 ? -1 : 1; ex = t.x + (-dz / dl) * sd * t.c.radius * 2 + dx / dl * 90; ez = t.z + (dx / dl) * sd * t.c.radius * 2 + dz / dl * 90; }
      fx.beam(mx, mz, ex, ez, F.beam, 0.7 + d.dmg / 45, 0.32);
      if (hit) damage(t, d.dmg, 'beam', ex, ez, s);
      sfx.play('beam', v);
    } else if (d.type === 'pulse') {
      const sp = 250, tt = dl / sp, err = (1 - acc * (s.jammed ? 0.85 : 1)) * 55;
      const ax = t.x + t.vx * tt + rnd(-err, err) - mx, az = t.z + t.vz * tt + rnd(-err, err) - mz, al2 = Math.hypot(ax, az) || 1;
      spawnProj('pulse', s.team, mx, mz, ax / al2 * sp, az / al2 * sp, d.dmg, d.range / sp * 1.25, s);
      sfx.play('pulse', v * 0.8);
    } else if (d.type === 'rail') { // unguided hypervelocity slug: leads the target, cannot be intercepted
      const sp = 320, tt = dl / sp, ax = t.x + t.vx * tt - mx, az = t.z + t.vz * tt - mz, al2 = Math.hypot(ax, az) || 1, ch = s.charged;
      spawnProj('rail', s.team, mx, mz, ax / al2 * sp, az / al2 * sp, d.dmg * (ch ? 2.5 : 1), d.range / sp * 1.3, s, null, false, { pierce: ch, hit: new Set() });
      s.charged = false; stats.rails++;
      fx.flash(mx, mz, ch ? 46 : 28, 0.3, ...(s.team ? [3, 1.4, 0.5] : [1.6, 2.6, 3.2])); fx.burst(mx, mz, 12, 60, 0.4, 1.6, 0.2, 2.5, 2.5, 3, 1.5);
      s.vx -= Math.cos(s.a) * 5; s.vz -= Math.sin(s.a) * 5; // recoil
      sfx.play('rail', Math.max(0.3, v));
    } else if (d.type === 'missile') { // salvo of small seekers fanning out of the racks
      const n = d.salvo || 6, lock = s.blackT > 0 ? null : t;
      for (let i = 0; i < n; i++) { const a = Math.atan2(dz, dx) + (i - (n - 1) / 2) * 0.22 + rnd(-0.08, 0.08); spawnProj('missile', s.team, mx, mz, Math.cos(a) * 55, Math.sin(a) * 55, d.dmg, d.range / 85 * 1.7, s, lock, false, { pdKill: 0.6 }); }
      stats.missiles += n; fx.flash(mx, mz, 12, 0.25, 2, 1.6, 1); sfx.play('missile', v);
    } else if (d.type === 'boarding') {
      const a = s.a + d.dir + (d.off[1] < 0 ? -0.5 : 0.5);
      spawnProj('pod', s.team, mx, mz, Math.cos(a) * 40, Math.sin(a) * 40, d.dmg, 9, s, t, false, { pdKill: 0.25, bank: 0 });
      stats.pods++; sfx.play('pod', v);
    } else {
      stats.torps++;
      const a = s.a + d.dir;
      spawnProj('torp', s.team, mx, mz, Math.cos(a) * 60, Math.sin(a) * 60, d.dmg, 9, s, s.blackT > 0 ? null : t, false, { pdKill: 0.5 });
      sfx.play('torp', v);
    }
  }
  function firePD(s, w) {
    const d = w.d, r2 = d.range * d.range; let best = null, bd = r2;
    for (const p of projs) if (p.life > 0 && GUIDED[p.kind] && p.team !== s.team) { const q = (p.x - s.x) ** 2 + (p.z - s.z) ** 2; if (q < bd) { bd = q; best = p; } }
    if (!best) for (const f of fighters) if (f.team !== s.team) { const q = (f.x - s.x) ** 2 + (f.z - s.z) ** 2; if (q < bd) { bd = q; best = f; } }
    if (!best) { w.cd = 0.2; return; }
    w.cd = d.cd; const [mx, mz] = muzzle(s, d);
    if (d.type === 'flak') { // proximity burst: everything small inside the splash radius
      const r2s = d.splash * d.splash, bx = best.x, bz = best.z;
      for (const p of projs) if (p.life > 0 && GUIDED[p.kind] && p.team !== s.team && (p.x - bx) ** 2 + (p.z - bz) ** 2 < r2s && Math.random() < (p.kind === 'mine' ? 1 : 0.7)) { p.life = -1; p.shot = true; stats.shotDown++; }
      for (const f of fighters) if (f.team !== s.team && (f.x - bx) ** 2 + (f.z - bz) ** 2 < r2s) f.hp -= d.dmg;
      fx.beam(mx, mz, bx, bz, [1, 0.8, 0.45], 0.25, 0.07); fx.flak(bx, bz, d.splash); sfx.play('flak', vol(bx, bz));
      return;
    }
    fx.beam(mx, mz, best.x, best.z, [1, 0.95, 0.6], 0.3, 0.09);
    if (best.kind) { if (Math.random() < best.pdKill) { best.life = -1; best.shot = true; stats.shotDown++; } } else best.hp -= d.dmg;
  }
  function fireRepair(s, w) {
    if (s.blackT > 0) { w.tgt = null; return; }
    let best = null, bf = 0.98;
    for (const o of ships) if (o.alive && o.team === s.team && o !== s && dist(o, s) < w.d.range) {
      const f = o.shield / o.maxShield - (o.hull < o.maxHull ? 0.01 : 0); if (f < bf) { bf = f; best = o; }
    }
    w.cd = w.d.cd; w.tgt = best; if (!best) return;
    if (best.shield < best.maxShield) best.shield = Math.min(best.maxShield, best.shield + w.d.dmg); else best.hull = Math.min(best.maxHull, best.hull + w.d.dmg * 0.4);
    const [mx, mz] = muzzle(s, w.d); fx.beam(mx, mz, best.x, best.z, [0.3, 1, 0.5], 0.6, 0.5);
  }
  function launchFighter(s) {
    const a = s.a + rnd(-0.6, 0.6);
    fighters.push({ team: s.team, x: s.x, z: s.z, a, bank: 0, hp: 14, tgt: null, cd: rnd(1), mode: 0, mt: 0, rt: 0, home: s, side: Math.random() < 0.5 ? -1 : 1 });
    s.nf++;
  }
  function useAbility(s) {
    if (!s.alive || s.disabled || s.abCd > 0) return false;
    const ab = s.c.ability;
    if (ab.id === 'salvo') {
      const t = (s.focus && s.focus.alive && s.focus) || nearestEnemy(s, 420); if (!t) return false;
      for (let i = 0; i < 4; i++) { const a = s.a + (i - 1.5) * 0.35; spawnProj('torp', s.team, s.x, s.z, Math.cos(a) * 70, Math.sin(a) * 70, 80, 9, s, t); }
      stats.torps += 4;
    } else if (ab.id === 'overcharge') { s.shield = Math.min(s.maxShield, s.shield + s.maxShield * 0.45); s.shA = 1.3; s.shT = 0; }
    else if (ab.id === 'alpha') { for (const w of s.weapons) if (w.d.type !== 'pd') w.cd = rnd(0.3); }
    else if (ab.id === 'scramble') { for (let i = 0; i < 4 && s.nf < s.c.hangar + 4; i++) launchFighter(s); } /* +4 extras over the hangar, never stacking */
    else if (ab.id === 'mines') { // curtain of six proximity mines astern
      const c = Math.cos(s.a), n = Math.sin(s.a);
      for (let i = 0; i < 6; i++) { const back = s.c.radius + 14 + (i % 2) * 16, lat = (i - 2.5) * 20; spawnProj('mine', s.team, s.x - c * back - n * lat, s.z - n * back + c * lat, 0, 0, 90, 60, s, null, false, { pdKill: 1, arm: 2 }); }
      stats.mines += 6; sfx.play('mine', vol(s.x, s.z));
    } else if (ab.id === 'blackout') { // blind every enemy in 380 and scramble their guided weapons
      for (const e of ships) if (e.alive && e.team !== s.team && dist(e, s) < 380) e.blackT = ab.dur;
      for (const p of projs) if (p.tgt && p.team !== s.team && p.kind !== 'pod' && Math.hypot(p.x - s.x, p.z - s.z) < 380) p.tgt = null;
      fx.ring(s.x, s.z, 380, 1.2, ...(s.team ? [1.4, 0.5, 0.15] : [1.3, 1.0, 0.35])); sfx.play('jam', Math.max(0.4, vol(s.x, s.z))); visT = 0;
    } else if (ab.id === 'driver') { if (!s.weapons.some(w => w.d.type === 'rail')) return false; s.charged = true; for (const w of s.weapons) if (w.d.type === 'rail') w.cd = Math.min(w.cd, 1.2); }
    else if (ab.id === 'board') {
      const t = boardTarget(s); if (!t) return false;
      s.grapple = { t, time: ab.dur }; t.disabled = true; t.orders = [];
      log(`${s.name}: grapples locked on ${t.name} — boarding!`, s.team ? 'bad' : 'good'); sfx.play('pod', vol(s.x, s.z));
    }
    s.abT = ab.dur; s.abCd = ab.cd;
    if (s.owner === 'player' && !autoplay) bark('ability', s, '', ab.name);
    sfx.play('ability', vol(s.x, s.z) * (s.owner === 'player' ? 1 : 0.5));
    fx.flash(s.x, s.z, s.c.radius * 3, 0.5, ...(s.team ? [1, 0.3, 0.1] : [0.3, 1, 0.9]));
    return true;
  }
  /** Crippled, shieldless enemy close enough to grapple. */
  function boardTarget(s) {
    let best = null, bd = 1e9;
    for (const e of ships) if (e.alive && e.team !== s.team && !e.disabled && e.shield <= e.maxShield * 0.15 && e.hull < e.maxHull * 0.35) { const d = dist(s, e) - s.c.radius - e.c.radius; if (d < 90 && d < bd) { bd = d; best = e; } }
    return best;
  }
  function capture(s, t) { // the prize changes sides, hull and all
    if (t.grapple) { t.grapple.t.disabled = false; t.grapple = null; }
    const was = t.team; t.team = s.team; t.owner = s.owner; t.ai = s.ai; t.lvl = s.lvl;
    t.nf = 0; t.disabled = false; t.orders = []; t.focus = t.auto = null; t.seen = [true, true]; t.blackT = 0; t.board = 0; t.abCd = 10; t.retreat = 0; t.gfx.group.visible = true;
    for (const w of t.weapons) w.tgt = null;
    stats.captures++; if (was) stats.kills++; else stats.losses++;
    log(`${t.name} has been ${was ? 'taken by UEN marines' : 'seized by Dominion boarders'}.`, was ? 'good' : 'bad');
    fx.flash(t.x, t.z, t.c.radius * 4, 0.8, ...(s.team ? [1.5, 0.5, 0.15] : [1.5, 1.2, 0.4])); sfx.play('ability', vol(t.x, t.z));
    sel = sel.filter(o => o !== t); if (inspect === t) inspect = null;
    rechip(t);
    dbg(`t=${time.toFixed(1)} captured ${t.name} (${t.cname}) by team=${s.team}`); hudT = 0;
  }
  function nearestEnemy(s, range) {
    let best = null, bd = range;
    for (const e of ships) if (e.alive && e.team !== s.team && e.seen[s.team]) { const d = dist(s, e) - e.c.radius; if (d < bd) { bd = d; best = e; } }
    return best;
  }

  // ---------- AI ----------
  function centroid(list) { let x = 0, z = 0; for (const s of list) { x += s.x; z += s.z; } const n = list.length || 1; return { x: x / n, z: z / n }; }
  function think(s) {
    const lvl = s.lvl, foes = ships.filter(e => e.alive && e.team !== s.team), vis = foes.filter(e => e.seen[s.team]);
    s.thinkT = (lvl === 0 ? 1.3 : 0.6) + rnd(0.4);
    if (!foes.length) { s.orders = []; return; }
    const ec = centroid(vis.length ? vis : foes), cur = s.orders[0] && s.orders[0].k === 'attack' ? s.orders[0].t : null;
    const near = vis.reduce((m, e) => Math.min(m, dist(s, e)), 1e9);
    // abilities
    if (s.abCd <= 0 && vis.length) {
      const id = s.c.ability.id; let go = false;
      if (lvl === 0) go = near < 320 && Math.random() < 0.12 && s.c.ability.id !== 'driver';
      else if (id === 'burn') go = s.retreat > 0 || (cur && dist(s, cur) > s.c.pref * 1.8);
      else if (id === 'salvo') go = cur && dist(s, cur) < 300 && (lvl < 2 || cur.shield < cur.maxShield * 0.5);
      else if (id === 'overcharge') go = s.shield < s.maxShield * 0.35;
      else if (id === 'alpha') go = cur && dist(s, cur) < s.c.pref * 1.05;
      else if (id === 'scramble') go = near < 560;
      else if (id === 'drones') go = ships.some(o => o.alive && o.team === s.team && o.hull < o.maxHull * 0.7 && dist(o, s) < 240);
      else if (id === 'mines') go = near < 230; // something is closing: mine the wake
      else if (id === 'blackout') go = vis.filter(e => dist(e, s) < 380).length >= 2 || (lvl >= 2 && projs.filter(p => p.tgt && p.team !== s.team && Math.hypot(p.x - s.x, p.z - s.z) < 300).length >= 4);
      else if (id === 'driver') { const w = s.weapons.find(w => w.d.type === 'rail'); go = cur && w && w.cd < 1.5 && canHit(s, w, cur) && (lvl < 2 || cur.c.radius >= 13); }
      else if (id === 'board') go = !!boardTarget(s);
      if (go) useAbility(s);
    }
    // retreat to recharge (hard AI only)
    if (s.retreat > 0) {
      if (s.shield > s.maxShield * 0.5) s.retreat = 0; else return;
    } else if (lvl >= 2 && s.retCd <= 0 && s.shield <= 0 && s.hull < s.maxHull * 0.5 && near < 400 && alive(s.team).length > 1) {
      const dx = s.x - ec.x, dz = s.z - ec.z, l = Math.hypot(dx, dz) || 1;
      s.retreat = 11; s.retCd = 32;
      s.orders = [{ k: 'move', x: clamp(s.x + dx / l * 380, -AX, AX), z: clamp(s.z + dz / l * 380, -AZ, AZ) }]; return;
    }
    if (s.c.support || s.c.ew) { // tenders shadow the most battered friend; jammers park on the heaviest hull in the fleet centre
      const friends = ships.filter(o => o.alive && o.team === s.team && !o.c.support && !o.c.ew);
      if (friends.length) {
        let best = friends[0], bs = -1e9; const fc = centroid(friends);
        for (const o of friends) {
          const sc = s.c.ew ? o.c.radius * 8 - Math.hypot(o.x - fc.x, o.z - fc.z) * 0.6 - dist(o, s) * 0.1 : (1 - (o.hull + o.shield) / (o.maxHull + o.maxShield)) * 600 - dist(o, s) * 0.5 + o.c.radius * 4;
          if (sc > bs) { bs = sc; best = o; }
        }
        s.orders = [{ k: 'follow', t: best, ex: ec.x, ez: ec.z }]; return;
      }
    }
    if (!vis.length) {
      // no contacts: advance (allies only screen halfway so they don't abandon the player)
      let tx = ec.x, tz = ec.z;
      const mine = ships.filter(o => o.alive && o.owner === 'player');
      if (s.team === 0 && !autoplay && mine.length) { const pc = centroid(mine); tx = (tx + pc.x) / 2; tz = (tz + pc.z) / 2; }
      s.orders = [{ k: 'amove', x: tx, z: tz }]; return;
    }
    let best = null, bs = -1e9;
    for (const e of vis) {
      let sc = -dist(s, e) * (lvl === 0 ? 1.6 : 1);
      if (lvl >= 1) sc += (1 - (e.hull + e.shield) / (e.maxHull + e.maxShield)) * 220 + (e === teamFocus[s.team] ? 110 * lvl : 0) + (e.c.support ? 70 : 0) + (e.c.hangar ? 40 : 0);
      if (e === cur) sc += 90;
      if (s.typeId === 'assault' && e.shield <= e.maxShield * 0.15) sc += 260 + (e.hull < e.maxHull * 0.35 ? 160 : 0); // boarders hunt the crippled
      if (s.typeId === 'battlecruiser' && lvl >= 1) sc += e.c.radius * 5 - dist(s, e) * -0.5; // the driver wants big, distant hulls
      if (lvl >= 1 && e.c.ew) sc += 90; // "silence the choir"
      if (e.disabled) sc -= 400;
      if (sc > bs) { bs = sc; best = e; }
    }
    s.orders = [{ k: 'attack', t: best }];
  }
  function attackBehave(s, t) {
    const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz), ang = Math.atan2(dz, dx), R = s.c.pref;
    if (d > R) return [ang, 1];
    switch (s.c.style) {
      case 'orbit': return [ang + s.side * (d < R * 0.5 ? 1.9 : 1.3), 1];
      case 'broadside': return [ang + s.side * 0.95, d < R * 0.6 ? 0.15 : 0.4];
      case 'standoff': return d < R * 0.6 ? [ang + s.side * 2.5, 0.9] : [ang, 0];
      default: return [ang, d < R * 0.5 ? 0 : 0.2];
    }
  }
  function drive(s, dt) {
    let o;
    while ((o = s.orders[0])) {
      if ((o.k === 'attack' || o.k === 'follow') && (!o.t.alive || (o.k === 'attack') === (o.t.team === s.team))) { s.orders.shift(); continue; }
      if ((o.k === 'move' || o.k === 'amove') && Math.hypot(o.x - s.x, o.z - s.z) < 16 + (s.orders.length > 1 ? 24 : 0)) { s.orders.shift(); continue; }
      break;
    }
    const auto = s.auto && s.auto.alive && s.auto.team !== s.team && s.auto.seen[s.team] ? s.auto : null;
    let atk = null, goal = null;
    if (!o) { if (!s.ai && s.stance === 'aggressive') atk = auto; }
    else if (o.k === 'attack') atk = o.t;
    else if (o.k === 'amove') { atk = auto; if (!atk) goal = o; }
    else if (o.k === 'move') goal = o;
    else { // follow: sit behind the ward, away from the enemy
      const dx = o.t.x - o.ex, dz = o.t.z - o.ez, l = Math.hypot(dx, dz) || 1;
      goal = { x: o.t.x + dx / l * 85, z: o.t.z + dz / l * 85 };
    }
    s.focus = atk;
    let h = s.a, spd = 0;
    if (atk) [h, spd] = attackBehave(s, atk);
    else if (goal) { const d = Math.hypot(goal.x - s.x, goal.z - s.z); h = Math.atan2(goal.z - s.z, goal.x - s.x); spd = d < 10 ? 0 : clamp(d / (30 + s.c.radius * 2), 0.15, 1); }
    // steering: blend desired heading with repulsion from rocks, ships and the arena edge
    const burn = s.abT > 0 && s.c.ability.id === 'burn';
    if (spd > 0) {
      let ax = Math.cos(h), az = Math.sin(h);
      for (const a of asteroids) {
        const dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz) || 1, cl = d - a.r - s.c.radius;
        if (cl < 55) { const k = (1 - cl / 55) * 1.7; ax += dx / d * k; az += dz / d * k; }
      }
      for (const b of ships) if (b !== s && b.alive) {
        const dx = s.x - b.x, dz = s.z - b.z, d = Math.hypot(dx, dz) || 1, cl = d - b.c.radius - s.c.radius;
        if (cl < 22) { const k = (1 - cl / 22) * 0.8; ax += dx / d * k; az += dz / d * k; }
      }
      if (Math.abs(s.x) > AX) ax -= Math.sign(s.x) * 2;
      if (Math.abs(s.z) > AZ) az -= Math.sign(s.z) * 2;
      h = Math.atan2(az, ax);
    }
    const da = wrap(h - s.a), tr = s.c.turn * (burn ? 1.5 : 1) * dt, turn = clamp(da, -tr, tr);
    s.a = wrap(s.a + turn);
    const target = s.c.speed * (burn ? 2.2 : 1) * spd * (0.3 + 0.7 * Math.max(0, Math.cos(da)));
    const k = Math.min(1, s.c.accel * (burn ? 2 : 1) * dt);
    s.vx += (Math.cos(s.a) * target - s.vx) * k; s.vz += (Math.sin(s.a) * target - s.vz) * k;
    s.x += s.vx * dt; s.z += s.vz * dt;
    s.thr = target / s.c.speed; s.bank += (clamp(da, -1, 1) * 0.4 - s.bank) * Math.min(1, 3 * dt);
  }

  // ---------- sim step ----------
  function updateVisibility() {
    const jam = ships.filter(o => o.alive && o.c.ew && !o.disabled);
    for (const s of ships) if (s.alive) {
      s.inNeb = nebulae.some(n => (s.x - n.x) ** 2 + (s.z - n.z) ** 2 < n.r * n.r);
      s.jammed = s.blackT > 0 || jam.some(j => j.team !== s.team && dist(j, s) < j.c.ew);
    }
    // jammer bubbles: enemy guided weapons inside lose lock at 35%/s (this runs every 0.25s)
    if (jam.length) for (const p of projs) if (p.tgt && p.kind !== 'pod' && Math.random() < 0.0875 && jam.some(j => j.team !== p.team && (p.x - j.x) ** 2 + (p.z - j.z) ** 2 < j.c.ew * j.c.ew)) p.tgt = null;
    for (const e of ships) {
      if (!e.alive) continue;
      const t = 1 - e.team, was = e.seen[t];
      e.seen[t] = !!opts.reveal || ships.some(o => o.alive && !o.disabled && o.team === t && dist(o, e) < (o.blackT > 0 ? 150 : o.c.sensor * (o.jammed ? 0.75 : 1)) * (e.inNeb ? 0.3 : 1) * (o.inNeb ? 0.6 : 1));
      if (t === 0) {
        e.gfx.group.visible = e.seen[0];
        if (e.seen[0] && !was && time - logT > 4) { logT = time; bark('contact', e, 'bad'); sfx.play('alert'); }
      }
    }
  }
  function step(dt) {
    time += dt;
    if ((visT -= dt) <= 0) { visT = 0.25; updateVisibility(); }
    if ((focusT -= dt) <= 0) {
      focusT = 1.5;
      for (const t of [0, 1]) {
        const c = centroid(alive(t)); let best = null, bs = -1e9;
        for (const e of ships) if (e.alive && e.team !== t && e.seen[t]) { const sc = -Math.hypot(e.x - c.x, e.z - c.z) - (e.hull + e.shield) * 0.25; if (sc > bs) { bs = sc; best = e; } }
        teamFocus[t] = best;
      }
    }
    for (const s of ships) {
      if (!s.alive) continue;
      const ab = s.c.ability.id, act = s.abT > 0;
      s.abCd -= dt; s.abT -= dt; s.retreat -= dt; s.retCd -= dt; s.sDelay -= dt;
      s.blackT -= dt;
      if (s.board > 0) { // boarders aboard: slow hull damage until they are cleared
        s.board -= dt; damage(s, 5 * s.boardN * dt, 'board', s.x, s.z, null); if (s.board <= 0) s.boardN = 0;
        if (!s.alive) continue;
        if (Math.random() < dt * 6) fx.spawn(s.x + rnd(-0.5, 0.5) * s.c.radius, 2, s.z + rnd(-0.4, 0.4) * s.c.radius, rnd(-6, 6), rnd(2, 8), rnd(-6, 6), 0.4, 1.6, 0.2, 3, 1.6, 0.4, 1);
      }
      if (s.grapple) { // hold the prize for the full count to capture it
        const g = s.grapple, t = g.t;
        if (!t.alive || t.team === s.team || dist(s, t) > s.c.radius + t.c.radius + 130) { if (t.alive) t.disabled = false; s.grapple = null; }
        else {
          g.time -= dt; s.vx *= 1 - Math.min(1, 2 * dt); s.vz *= 1 - Math.min(1, 2 * dt);
          if ((g.tick = (g.tick || 0) - dt) <= 0) { g.tick = 0.25; fx.beam(s.x, s.z, t.x, t.z, [1, 0.55, 0.15], 0.5, 0.3); }
          if (g.time <= 0) { s.grapple = null; capture(s, t); }
        }
      }
      if (s.disabled) { s.vx *= 1 - Math.min(1, dt); s.vz *= 1 - Math.min(1, dt); s.x += s.vx * dt; s.z += s.vz * dt; s.thr = 0; s.focus = null; continue; }
      if (s.ai && (s.thinkT -= dt) <= 0) think(s);
      if (!s.grapple) drive(s, dt);
      // shields
      const oc = act && ab === 'overcharge';
      if ((s.sDelay <= 0 || oc) && s.shield < s.maxShield) s.shield = Math.min(s.maxShield, s.shield + s.maxShield * 0.035 * (oc ? 4 : 1) * dt);
      if (act && ab === 'drones') for (const o of ships) if (o.alive && o.team === s.team && dist(o, s) < 240 && o.hull < o.maxHull) {
        o.hull = Math.min(o.maxHull, o.hull + o.maxHull * 0.04 * dt);
        if (Math.random() < dt * 8) fx.spawn(o.x + rnd(-1, 1) * o.c.radius, 2, o.z + rnd(-1, 1) * o.c.radius, 0, 6, 0, 0.8, 2.5, 0.5, 0.3, 1, 0.45);
      }
      // hangar
      if (s.c.hangar && (s.hangarT -= dt) <= 0) { s.hangarT = 2.6; if (s.nf < s.c.hangar && nearestEnemy(s, 750)) launchFighter(s); }
      // weapons
      const scan = (s.scanT -= dt) <= 0; if (scan) { s.scanT = 0.25; s.auto = nearestEnemy(s, Math.max(s.maxRange * 1.25, 280)); }
      const rate = dt * (act && ab === 'alpha' ? 2 : 1) * (s.stance === 'evasive' ? 0.75 : 1);
      for (const w of s.weapons) {
        w.cd -= rate; const ty = w.d.type;
        if (w.offT > 0) { w.offT -= dt; continue; } // knocked offline by boarders
        if (ty === 'pd' || ty === 'flak') { if (w.cd <= 0) firePD(s, w); continue; }
        if (ty === 'ew') continue; // passive aura, see updateVisibility
        if (ty === 'repair') { if (w.cd <= 0) fireRepair(s, w); continue; }
        if (s.stance === 'hold') { w.tgt = null; continue; }
        if (scan) {
          if (s.focus && canHit(s, w, s.focus)) w.tgt = s.focus;
          else {
            let best = null, bd = 1e9;
            for (const e of ships) if (e.team !== s.team && canHit(s, w, e)) { const d = dist(s, e) - (e === teamFocus[s.team] && s.lvl ? 60 : 0); if (d < bd) { bd = d; best = e; } }
            w.tgt = best;
          }
        }
        if (w.cd <= 0 && w.tgt) { if (canHit(s, w, w.tgt)) fire(s, w, w.tgt); else w.tgt = null; }
      }
    }
    // hard separation
    for (let i = 0; i < ships.length; i++) {
      const a = ships[i]; if (!a.alive) continue;
      for (let j = i + 1; j < ships.length; j++) {
        const b = ships[j]; if (!b.alive) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, ov2 = (a.c.radius + b.c.radius) * 0.9 - d;
        if (ov2 > 0) { const fa = b.c.radius / (a.c.radius + b.c.radius), px = dx / d * ov2, pz = dz / d * ov2; a.x -= px * fa; a.z -= pz * fa; b.x += px * (1 - fa); b.z += pz * (1 - fa); }
      }
      for (const r of asteroids) {
        const dx = a.x - r.x, dz = a.z - r.z, d = Math.hypot(dx, dz) || 0.01, o2 = r.r + a.c.radius * 0.8 - d;
        if (o2 > 0) { a.x += dx / d * o2; a.z += dz / d * o2; }
      }
      a.x = clamp(a.x, -AX - 60, AX + 60); a.z = clamp(a.z, -AZ - 60, AZ + 60);
    }
    stepFighters(dt); stepProjs(dt);
    // end check
    if (state === 'run') {
      const f = alive(0).length, e = alive(1).length;
      if (!f || !e) { state = 'ending'; endT = 2.5; dbg(`t=${time.toFixed(1)} battle decided: friendly=${f} enemy=${e}`); }
    } else if (state === 'ending' && (endT -= dt) <= 0) finish();
  }
  function stepFighters(dt) {
    for (let i = fighters.length - 1; i >= 0; i--) {
      const f = fighters[i];
      const orphan = !f.home.alive || f.home.team !== f.team; // carrier lost or captured
      if (f.hp <= 0 || orphan) { if (f.hp > 0) f.hp = 0; fx.explode(f.x, f.z, 3, false); if (!orphan) f.home.nf--; fighters[i] = fighters[fighters.length - 1]; fighters.pop(); continue; }
      if ((f.rt -= dt) <= 0) {
        f.rt = 1;
        const hf = f.home.alive && f.home.focus; let best = hf && hf.alive && hf.team !== f.team && hf.seen[f.team] ? hf : null, bd = 1e9;
        if (!best) for (const e of ships) if (e.alive && e.team !== f.team && e.seen[f.team]) { const d = dist(f, e); if (d < bd) { bd = d; best = e; } }
        f.tgt = best;
      }
      const t = f.tgt && f.tgt.alive && f.tgt.team !== f.team ? f.tgt : null, g = t || f.home;
      const dx = g.x - f.x, dz = g.z - f.z, d = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
      let h = ang; f.mt -= dt; f.cd -= dt;
      if (!t) h = ang + (d < 60 ? f.side * 1.5 : 0);
      else if (f.mode) { h = ang + f.side * 2.3; if (f.mt <= 0) f.mode = 0; }
      else if (d < t.c.radius + 14) { f.mode = 1; f.mt = rnd(0.9, 1.6); f.side = -f.side; }
      const da = wrap(h - f.a), tr = clamp(da, -3.4 * dt, 3.4 * dt);
      f.a = wrap(f.a + tr); f.bank += (clamp(da, -1, 1) * 0.9 - f.bank) * Math.min(1, 6 * dt);
      f.x += Math.cos(f.a) * 95 * dt; f.z += Math.sin(f.a) * 95 * dt;
      if (t && !f.mode && f.cd <= 0 && d < 130 && Math.abs(wrap(ang - f.a)) < 0.2) {
        f.cd = 0.4; spawnProj('pulse', f.team, f.x, f.z, Math.cos(f.a) * 260, Math.sin(f.a) * 260, 4, 0.6, f.home, null, true);
      }
    }
  }
  function stepProjs(dt) {
    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i]; p.life -= dt;
      const k = p.kind;
      if (k === 'torp' || k === 'missile' || k === 'pod') { // homing: torpedoes heavy, missiles nimble, pods slow
        const tr = k === 'torp' ? 1.7 : k === 'missile' ? 2.6 : 2.2, top = k === 'torp' ? 125 : k === 'missile' ? 150 : 62;
        if (p.tgt && p.tgt.alive && p.tgt.team !== p.team) p.a = wrap(p.a + clamp(wrap(Math.atan2(p.tgt.z - p.z, p.tgt.x - p.x) - p.a), -tr * dt, tr * dt));
        p.spd = Math.min(top, p.spd + 80 * dt); p.vx = Math.cos(p.a) * p.spd; p.vz = Math.sin(p.a) * p.spd;
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (k === 'mine') {
        p.arm -= dt; let trig = p.life <= 0 && !p.shot;
        if (!p.shot && p.arm <= 0 && !trig) for (const e of ships) if (e.alive && e.team !== p.team && Math.hypot(e.x - p.x, e.z - p.z) < 25 + e.c.radius * 0.6) { trig = true; break; }
        if (trig) { // cluster charge: everything hostile inside 45
          for (const e of ships) if (e.alive && e.team !== p.team && Math.hypot(e.x - p.x, e.z - p.z) < 45 + e.c.radius * 0.6) damage(e, p.dmg, 'mine', p.x, p.z, p.src);
          fx.explode(p.x, p.z, 9, false); fx.ring(p.x, p.z, 45, 0.5, 1.4, 0.7, 0.3); sfx.play('boom', vol(p.x, p.z) * 0.5); p.life = -1;
        }
        if (p.life <= 0) { if (p.shot) fx.explode(p.x, p.z, 3, false); projs[i] = projs[projs.length - 1]; projs.pop(); }
        continue;
      }
      let dead = p.life <= 0, boom = (k === 'torp' || k === 'missile' || k === 'pod') && dead;
      if (!dead) for (const a of asteroids) if ((p.x - a.x) ** 2 + (p.z - a.z) ** 2 < a.r * a.r * 0.85) { dead = boom = true; break; }
      if (!dead) for (const e of ships) {
        if (!e.alive || e.team === p.team) continue;
        const r = e.c.radius * 0.8;
        if ((p.x - e.x) ** 2 + (p.z - e.z) ** 2 < r * r) {
          if (k === 'rail') { if (p.hit.has(e)) continue; p.hit.add(e); damage(e, p.dmg, 'rail', p.x, p.z, p.src); fx.flash(p.x, p.z, 26, 0.3, 3, 2.6, 2); if (!p.pierce) { dead = true; break; } continue; }
          if (k === 'pod') { // latch only through a collapsed envelope
            if (e.shield > e.maxShield * 0.15) { fx.burst(p.x, p.z, 8, 30, 0.4, 1.6, 0.2, 0.6, 1.4, 2); e.shA = 1; e.shT = 0; }
            else {
              e.board = 8; e.boardN = Math.min(4, e.boardN + 1);
              const ws = e.weapons.filter(w => !(w.offT > 0) && w.d.type !== 'ew'); if (ws.length) pick(ws).offT = 10;
              if (e.owner === 'player' && !autoplay) { log(`${e.name}: boarders on the hull! A battery is offline.`, 'bad'); sfx.play('alert'); }
              dbg(`t=${time.toFixed(1)} pod latched on ${e.name}`);
            }
            dead = true; boom = false; break;
          }
          damage(e, p.dmg, k, p.x, p.z, p.src); dead = true; boom = k === 'torp' || k === 'missile'; break;
        }
      }
      if (!dead && p.kind === 'pulse' && fighters.length) for (const f of fighters) if (f.team !== p.team && (p.x - f.x) ** 2 + (p.z - f.z) ** 2 < 40) { f.hp -= p.dmg; dead = true; break; }
      if (dead) { if (boom || p.shot) fx.explode(p.x, p.z, k === 'missile' ? 2.2 : 4, false); projs[i] = projs[projs.length - 1]; projs.pop(); }
    }
  }

  // ---------- visuals ----------
  const v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2();
  function resize() {
    W = el.clientWidth || 1; H = el.clientHeight || 1;
    pr = Math.min(window.devicePixelRatio || 1, Math.sqrt((1600 * 900) / (W * H))) * gq.scale; // cap internal resolution, CSS upscales
    renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
    ov.width = Math.round(W * pr); ov.height = Math.round(H * pr);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    fx.setScale((H * pr) / (2 * Math.tan((camera.fov * Math.PI) / 360))); world.setPixelRatio(pr);
    if (post) post.setSize(W, H, pr);
  }
  function applyQuality() {
    world.setShadows(gq.shadows);
    if (gq.post && !post) post = new Post(renderer, scene, camera);
    if (post) { post.bloom.enabled = gq.bloom; post.grain.enabled = qLevel === 'high'; }
    const b = $('[data-act="gfx"]'); if (b) b.textContent = 'Graphics: ' + qLevel;
    resize();
  }
  function setQuality(level, save) {
    qLevel = level; gq.scale = level === 'medium' ? 0.85 : 1; gq.shadows = level === 'high' ? 2048 : level === 'medium' ? 1024 : 0; gq.post = gq.bloom = level !== 'low';
    if (save) try { localStorage.setItem('sfcQuality', level); } catch (e) {}
    applyQuality();
  }
  function stepDown() { // resolution first, then shadows, then bloom/post
    if (gq.scale > 0.7) gq.scale *= 0.8; else if (gq.shadows) gq.shadows = 0; else if (gq.post) gq.post = gq.bloom = false; else return;
    applyQuality(); dbg(`quality step-down: scale=${gq.scale.toFixed(2)} shadows=${gq.shadows} post=${gq.post}`);
  }
  const autoPitch = () => 0.72 + 0.45 * clamp((cam.d - 150) / 1250, 0, 1);
  function updateCamera(dt) {
    const sp = cam.gd * 1.1 * dt; let px = 0, pz = 0;
    const free = !sel.length;
    if (keys.KeyW || keys.ArrowUp) pz -= 1; if (keys.ArrowDown || (free && keys.KeyS)) pz += 1;
    if (keys.KeyD || keys.ArrowRight) px += 1; if (keys.ArrowLeft || (free && keys.KeyA)) px -= 1;
    if (mouse.inside && !drag && !pan && !orbit && !menuOpen) {
      if (mouse.x < 4) px -= 1; else if (mouse.x > W - 5) px += 1;
      if (mouse.y < 4) pz -= 1; else if (mouse.y > H - 5) pz += 1;
    }
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw); // pan relative to camera heading
    cam.gx = clamp(cam.gx + (px * cy + pz * sy) * sp, -AX - 100, AX + 100); cam.gz = clamp(cam.gz + (-px * sy + pz * cy) * sp, -AZ - 100, AZ + 100);
    if (autoplay) { const c = centroid(ships.filter(s => s.alive && s.seen[ME] && (opts.camTeam === undefined || s.team === opts.camTeam))); cam.gx = c.x; cam.gz = c.z; cam.gd = +opts.zoom || 520; }
    const k = Math.min(1, 12 * dt);
    cam.x += (cam.gx - cam.x) * k; cam.z += (cam.gz - cam.z) * k; cam.d += (cam.gd - cam.d) * k;
    const tilt = cam.pitch ?? autoPitch(), h = cam.d * Math.cos(tilt);
    camera.position.set(cam.x + h * sy, cam.d * Math.sin(tilt), cam.z + h * cy); camera.lookAt(cam.x, 0, cam.z);
    camera.updateMatrixWorld();
  }
  function toScreen(x, z, y = 0) { v3.set(x, y, z).project(camera); return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H]; }
  const pxPerUnit = (x, z) => H / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(v3.set(x, 0, z)));
  function groundAt(cx, cy) {
    ray.setFromCamera(v2.set((cx / W) * 2 - 1, -(cy / H) * 2 + 1), camera);
    return ray.ray.intersectPlane(plane, v3) ? { x: v3.x, z: v3.z } : null;
  }
  function pickShip(cx, cy, filter) {
    let best = null, bd = 1e9;
    for (const s of ships) {
      if (!s.alive || !s.seen[ME] || (filter && !filter(s))) continue;
      const r = Math.max(16, s.c.radius * pxPerUnit(s.x, s.z)), [sx, sy] = toScreen(s.x, s.z), d = Math.hypot(sx - cx, sy - cy);
      if (d < r && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function syncVisuals(dt, simDt) {
    frameN++;
    const primary = sel[0] || null;
    for (const s of ships) {
      if (!s.alive) continue;
      const g = s.gfx; g.group.position.set(s.x, 0, s.z); g.group.rotation.y = -s.a; g.model.rotation.x = s.bank;
      const selected = sel.includes(s) || inspect === s; g.ring.visible = selected;
      if (s === primary && !g.arcs) { g.arcs = buildArcs(s.c, mats); g.group.add(g.arcs); }
      if (g.arcs) g.arcs.visible = s === primary;
      if (!g.group.visible) continue;
      const burn = s.abT > 0 && s.c.ability.id === 'burn', e = 0.28 + s.thr * 0.75 + (burn ? 0.7 : 0) + Math.sin(time * 30 + s.id) * 0.05;
      for (let i = 0; i < g.sprites.length; i++) g.sprites[i].scale.setScalar(g.eng[i][3] * e);
      g.blink.scale.setScalar((time * 0.8 + s.id * 0.37) % 1 < 0.12 ? 3.5 : 0.01);
      if (g.jam) { g.jam.visible = !s.disabled; g.jam.scale.setScalar(s.c.ew); }
      if (s.charged && simDt > 0) { // full charge: coils light up along the keel
        const c = Math.cos(s.a), n = Math.sin(s.a), q = ((time * 2.2) % 1) * 2 - 1, R0 = s.c.radius;
        fx.spawn(s.x + c * R0 * q, 3, s.z + n * R0 * q, 0, 0, 0, 0.25, 7, 2, ...(s.team ? [3, 1.2, 0.3] : [1.4, 2.6, 3.4]), 0.9);
      }
      if (s.shA > 0.01) {
        s.shA *= Math.exp(-2.2 * dt); s.shT += dt; g.shield.visible = true;
        g.shield.material.uniforms.uA.value = s.shA; g.shield.material.uniforms.uT.value = s.shT;
      } else g.shield.visible = false;
      if (simDt > 0 && s.thr > 0.06 && (hiRes || (frameN + s.id) % 2 === 0)) { // engine plume scales with thrust + a faint lingering trail
        const c = Math.cos(s.a), n = Math.sin(s.a), col = s.team ? [3, 0.8, 0.2] : [0.5, 2.4, 2.2], th = s.thr * (burn ? 1.8 : 1), pv = 20 + 70 * th, trail = (frameN + s.id) % 3 === 0;
        for (const en2 of g.eng) {
          const ex = s.x + en2[0] * c - en2[2] * n, ez = s.z + en2[0] * n + en2[2] * c;
          fx.spawn(ex, en2[1], ez, s.vx - c * pv, 0, s.vz - n * pv, 0.14 + 0.22 * th, en2[3] * 0.3 * (0.5 + th), 0.05, col[0], col[1], col[2], 0.9, 0, col[0] * 0.3, col[1] * 0.3, col[2] * 0.5);
          if (trail) fx.spawn(ex, en2[1], ez, -s.vx * 0.2, 0, -s.vz * 0.2, 1.1, en2[3] * 0.3, 0.1, col[0] * 0.3, col[1] * 0.3, col[2] * 0.3, 0.35);
        }
      }
      const hf = s.hull / s.maxHull; // battle damage: fires and smoke venting from low-hull ships
      if (simDt > 0 && hf < 0.6 && Math.random() < (0.6 - hf) * simDt * 16) {
        const R0 = s.c.radius, dx = rnd(-0.6, 0.6) * R0, dz = rnd(-0.35, 0.35) * R0;
        fx.smoke(s.x + dx, 2, s.z + dz, s.vx * 0.3 + rnd(-2, 2), rnd(2, 6), s.vz * 0.3 + rnd(-2, 2), rnd(1.8, 3.4), R0 * 0.22, R0 * 0.85, 0.07, 0.38);
        fx.spawn(s.x + dx, 1.5, s.z + dz, s.vx + rnd(-3, 3), rnd(1, 5), s.vz + rnd(-3, 3), rnd(0.3, 0.7), R0 * 0.22, 0.05, 3, 1.3, 0.35, 0.9, 0, 0.6, 0.1, 0.02);
      }
    }
    if (simDt > 0) {
      for (const p of projs) { // projectile exhaust and glints
        const k = p.kind;
        if (k === 'torp') {
          const c = FACTION[p.team].torp;
          fx.spawn(p.x, 1.5, p.z, 0, 0, 0, 0.12, 6.5, 3, c[0] * 2 + 1.2, c[1] * 2 + 1.2, c[2] * 2 + 1.2, 1);
          fx.spawn(p.x - p.vx * 0.02, 1.5, p.z - p.vz * 0.02, rnd(-4, 4), rnd(-2, 2), rnd(-4, 4), 0.9, 3.4, 0.3, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.8, 0, c[0] * 0.3, c[1] * 0.3, c[2] * 0.3);
        } else if (k === 'missile') { // bright head, thin pale exhaust
          fx.spawn(p.x, 2, p.z, 0, 0, 0, 0.1, 2.6, 1, ...(p.team ? [3, 1.3, 0.4] : [1.2, 2.8, 2.6]), 1);
          fx.spawn(p.x - p.vx * 0.03, 2, p.z - p.vz * 0.03, rnd(-2, 2), rnd(-1, 1), rnd(-2, 2), 0.7, 1.5, 0.5, ...(p.team ? [0.9, 0.5, 0.3] : [0.8, 0.85, 0.9]), 0.45);
        } else if (k === 'rail') { // ionised wake
          for (let q = 0; q < 3; q++) fx.spawn(p.x - p.vx * 0.012 * q, 1.5, p.z - p.vz * 0.012 * q, rnd(-3, 3), rnd(-2, 2), rnd(-3, 3), p.pierce ? 0.8 : 0.45, p.pierce ? 2.6 : 1.6, 0.2, ...(p.team ? [3, 1.4, 0.6] : [1.6, 2.4, 3.2]), 0.8);
        } else if (k === 'pod') {
          if (frameN % 2 === 0) fx.spawn(p.x - Math.cos(p.a) * 3, 2, p.z - Math.sin(p.a) * 3, 0, 0, 0, 0.4, 2.2, 0.3, 3, 1.4, 0.4, 0.8);
        } else if (k === 'mine') { // armed mines blink
          if (p.team && !ships.some(s => s.alive && !s.team && dist(s, p) < 120)) continue;
          const on = p.arm <= 0 && (time * 1.6 + p.x * 0.07) % 1 < 0.18;
          fx.spawn(p.x, 1, p.z, 0, 0, 0, 0.06, on ? 5 : 1.8, 1, ...(on ? (p.team ? [4, 0.8, 0.3] : [0.8, 3.4, 3]) : [0.5, 0.5, 0.55]), 1);
        }
      }
      if (frameN % 3 === 0) for (const f of fighters) fx.spawn(f.x - Math.cos(f.a) * 2, 3, f.z - Math.sin(f.a) * 2, 0, 0, 0, 0.3, 1.6, 0.2, ...(f.team ? [1, 0.4, 0.1] : [0.3, 0.9, 1]), 0.7);
      fx.update(simDt);
    }
    if (mats.jam) for (const m of mats.jam) m.uniforms.uT.value = time;
    fx.sync(projs, fighters, ships, dt);
    world.update(dt, cam.x, cam.z, cam.d);
  }
  function drawOverlay(dt) {
    ctx.setTransform(pr, 0, 0, pr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineWidth = 1.2;
    for (const s of sel) { // order paths
      let [px, py] = toScreen(s.x, s.z);
      const list = s.orders.length ? s.orders : (s.focus ? [{ k: 'attack', t: s.focus, auto: 1 }] : []);
      for (const o of list) {
        const t = o.t || o, atk = o.k === 'attack', [qx, qy] = toScreen(t.x, t.z);
        ctx.strokeStyle = atk ? 'rgba(255,59,48,.8)' : o.k === 'amove' ? 'rgba(255,90,31,.8)' : 'rgba(255,255,255,.55)';
        ctx.setLineDash(o.auto ? [2, 6] : [6, 5]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); if (atk) { const r = Math.max(14, t.c.radius * pxPerUnit(t.x, t.z) * 1.2); ctx.arc(qx, qy, r, 0, TAU); } else ctx.ellipse(qx, qy, 7, 4, 0, 0, TAU); ctx.stroke();
        px = qx; py = qy;
      }
    }
    for (const s of ships) { // floating bars
      if (!s.alive || !s.seen[ME]) continue;
      const [sx, sy] = toScreen(s.x, s.z, s.c.radius * 0.5), ppu = pxPerUnit(s.x, s.z), w = clamp(s.c.radius * ppu * 1.8, 22, 90), y = sy - s.c.radius * ppu * 0.75 - 12, x = sx - w / 2;
      if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) continue;
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x, y, w, 5.5);
      ctx.fillStyle = '#f2f2f2'; ctx.fillRect(x, y, w * s.shield / s.maxShield, 2);
      const hf = s.hull / s.maxHull; ctx.fillStyle = s.team ? '#ff3b30' : hf > 0.5 ? '#8a8a8a' : hf > 0.25 ? '#ff5a1f' : '#ff3b30'; ctx.fillRect(x, y + 3.5, w * hf, 2);
      if (s.owner === who.own) { ctx.fillStyle = '#e0b43a'; ctx.fillRect(x - 4, y, 1.5, 5.5); }
      if (s.abT > 0) { ctx.fillStyle = '#ff5a1f'; ctx.fillRect(x, y + 7, w * s.abT / (s.c.ability.dur || 1), 1.5); }
      const tag = s.disabled ? 'GRAPPLED' : s.board > 0 ? 'BOARDED' : s.blackT > 0 ? 'BLACKOUT' : s.jammed ? 'JAMMED' : '';
      if (tag) { ctx.font = '9px ui-monospace,monospace'; ctx.fillStyle = s.disabled || s.board > 0 ? '#ff5a1f' : '#8a8a8a'; ctx.fillText(tag, x, y - 4); }
    }
    for (let i = clicks.length - 1; i >= 0; i--) { // order pings
      const c = clicks[i]; c.t -= dt; if (c.t <= 0) { clicks.splice(i, 1); continue; }
      const [x, y] = toScreen(c.x, c.z), k = c.t / 0.6;
      ctx.strokeStyle = c.col; ctx.globalAlpha = k; ctx.beginPath(); ctx.ellipse(x, y, 6 + 22 * k, (6 + 22 * k) * 0.6, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (drag && drag.box) {
      ctx.strokeStyle = '#ff5a1f'; ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.fillRect(drag.x0, drag.y0, mouse.x - drag.x0, mouse.y - drag.y0); ctx.strokeRect(drag.x0, drag.y0, mouse.x - drag.x0, mouse.y - drag.y0);
    }
    if (amode) { ctx.strokeStyle = '#ff5a1f'; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 10, 0, TAU); ctx.moveTo(mouse.x - 15, mouse.y); ctx.lineTo(mouse.x + 15, mouse.y); ctx.moveTo(mouse.x, mouse.y - 15); ctx.lineTo(mouse.x, mouse.y + 15); ctx.stroke(); }
  }
  const MW = 230, MH = 156, mk = Math.min(MW / (2 * (AX + 90)), MH / (2 * (AZ + 90)));
  const mm = (x, z) => [MW / 2 + x * mk, MH / 2 + z * mk];
  function drawMinimap() {
    mctx.fillStyle = '#000'; mctx.fillRect(0, 0, MW, MH);
    for (const n of nebulae) { const [x, y] = mm(n.x, n.z); mctx.strokeStyle = 'rgba(255,255,255,.18)'; mctx.beginPath(); mctx.arc(x, y, n.r * mk, 0, TAU); mctx.stroke(); }
    mctx.fillStyle = '#3a3a3a'; for (const a of asteroids) { const [x, y] = mm(a.x, a.z); mctx.beginPath(); mctx.arc(x, y, Math.max(1.5, a.r * mk), 0, TAU); mctx.fill(); }
    for (const s of ships) {
      if (!s.alive || !s.seen[ME]) continue;
      const [x, y] = mm(s.x, s.z), r = 1.5 + s.c.radius * 0.09;
      mctx.fillStyle = s.owner === who.own ? '#e0b43a' : s.team ? '#ff3b30' : '#9a7d2a';
      mctx.fillRect(x - r, y - r, r * 2, r * 2);
      if (sel.includes(s)) { mctx.strokeStyle = '#ff5a1f'; mctx.strokeRect(x - r - 1.5, y - r - 1.5, r * 2 + 3, r * 2 + 3); }
    }
    mctx.strokeStyle = 'rgba(255,255,255,.35)'; mctx.lineWidth = 1; mctx.beginPath();
    [[0, 0], [W, 0], [W, H], [0, H]].forEach(([cx, cy], i) => { const g = groundAt(cx, cy) || { x: ray.ray.origin.x + ray.ray.direction.x * 4000, z: ray.ray.origin.z + ray.ray.direction.z * 4000 }; const [x, y] = mm(g.x, g.z); i ? mctx.lineTo(x, y) : mctx.moveTo(x, y); });
    mctx.closePath(); mctx.stroke();
  }

  // ---------- HUD ----------
  const chips = new Map();
  function buildRoster() {
    rosF.innerHTML = '<h4>United Earth Navy</h4>'; rosE.innerHTML = '<h4>Vharek Dominion</h4>';
    for (const s of ships) {
      const d = document.createElement('div'); d.className = 'chip';
      d.dataset.id = s.id; d.title = `${s.name} — ${s.cname}`;
      d.innerHTML = `<b>${s.c.code}</b><i class="s"><u></u></i><i class="h"><u></u></i>`;
      (s.team ? rosE : rosF).appendChild(d); chips.set(s, d);
    }
  }
  const rechip = t => { const chip = chips.get(t); if (chip) (t.team ? rosE : rosF).appendChild(chip); hudT = 0; };
  const pct = (a, b) => Math.round(clamp(a / b, 0, 1) * 100);
  function updateHud() {
    for (const [s, d] of chips) {
      d.classList.toggle('dead', !s.alive); d.classList.toggle('cs', sel.includes(s)); d.classList.toggle('en', s.team !== ME); d.classList.toggle('al', s.team === ME && s.owner !== who.own);
      d.firstChild.textContent = s.team !== ME && !s.seen[ME] && s.alive ? '??' : s.c.code;
      d.children[1].firstChild.style.width = pct(s.shield, s.maxShield) + '%'; d.children[2].firstChild.style.width = pct(s.hull, s.maxHull) + '%'; d.children[2].className = 'h ' + (s.hull < s.maxHull * 0.25 ? 'low' : s.hull < s.maxHull * 0.5 ? 'mid' : '');
    }
    const m = Math.floor(time / 60), sc = Math.floor(time % 60);
    topEl.textContent = `${alive(0).length} UEN  ·  ${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')}  ·  ${alive(1).length} Dominion`;
    pauseEl.style.display = paused && !menuOpen && state !== 'done' ? 'block' : 'none';
    const stanceBtns = cur => ['aggressive', 'hold', 'evasive'].map(k => `<button data-act="st-${k}" class="${cur === k ? 'on' : ''}">${k === 'hold' ? 'Hold fire' : k}</button>`).join('');
    const s = sel.length === 1 ? sel[0] : !sel.length ? inspect : null;
    let h;
    if (s) {
      const mine = s.owner === who.own, ws = {};
      for (const w of s.weapons) { const k = ws[w.d.name] || (ws[w.d.name] = { n: 0, r: 0 }); k.n++; k.r += w.offT > 0 ? 0 : 1 - clamp(w.cd / (w.d.cd || 1), 0, 1); if (w.offT > 0) k.off = 1; }
      const ab = s.c.ability;
      h = `<div class="hd"><span class="nm">${s.name}</span><span class="cl">${s.cname} · ${s.c.role}${s.inNeb ? ' · IN NEBULA' : ''}${s.blackT > 0 ? ' · BLACKOUT' : s.jammed ? ' · JAMMED' : ''}${s.disabled ? ' · GRAPPLED' : s.board > 0 ? ' · BOARDED' : ''}${s.charged ? ' · DRIVER CHARGED' : ''} · ARMOR ${s.armor}</span></div>
<div class="bar s"><u style="width:${pct(s.shield, s.maxShield)}%"></u><em>SHIELDS ${Math.ceil(s.shield)} / ${Math.round(s.maxShield)}</em></div>
<div class="bar h ${s.hull < s.maxHull * 0.25 ? 'low' : s.hull < s.maxHull * 0.5 ? 'mid' : ''}"><u style="width:${pct(s.hull, s.maxHull)}%"></u><em>HULL ${Math.ceil(s.hull)} / ${Math.round(s.maxHull)}</em></div>
<div class="wl">${Object.entries(ws).map(([n, k]) => `<div><span>${k.n}× ${n}${k.off ? ' — OFFLINE' : ''}</span><i><u style="width:${Math.round(k.r / k.n * 100)}%"></u></i></div>`).join('')}</div>
<div class="btns">${mine ? `<button data-act="ab" class="ab ${s.abCd > 0 ? 'cd' : ''}" title="${ab.desc}">[Q] ${ab.name}<small>${s.abT > 0 ? 'ACTIVE' : s.abCd > 0 ? Math.ceil(s.abCd) + 's' : 'READY'}</small></button>${stanceBtns(s.stance)}` : `<span class="cl">${s.team !== ME ? 'HOSTILE CONTACT' : s.ai ? 'ALLIED SHIP — under fleet AI' : 'ALLIED SHIP — another commander'} · ${ab.name}</span>`}</div>`;
    } else if (sel.length) {
      const ready = sel.filter(o => o.abCd <= 0).length, st = sel.every(o => o.stance === sel[0].stance) ? sel[0].stance : '';
      h = `<div class="hd"><span class="nm">${sel.length} ships selected</span><span class="cl">UEN task group</span></div>
<div class="mc">${sel.map(o => `<div class="chip" data-id="${o.id}" title="${o.name}"><b>${o.c.code}</b><i class="s"><u style="width:${pct(o.shield, o.maxShield)}%"></u></i><i class="h"><u style="width:${pct(o.hull, o.maxHull)}%"></u></i></div>`).join('')}</div>
<div class="btns"><button data-act="ab" class="ab ${ready ? '' : 'cd'}">[Q] Abilities<small>${ready} READY</small></button>${stanceBtns(st)}</div>`;
    } else h = `<div class="hd"><span class="nm">No selection</span><span class="cl">Fleet command</span></div><p class="cl" style="line-height:1.7">Click or drag-box your ships (solid chips, top-left). Right-click to move or attack. Space pauses time — orders still go through.</p>`;
    if (h !== selEl._h) { selEl.innerHTML = selEl._h = h; }
  }

  // ---------- orders / input ----------
  const mine = s => s.alive && s.owner === who.own && !autoplay;
  function apply(s, o, queue) { // one order for one ship (local input, or a friend's `ord` checked by fleet-net)
    if (o.k === 'ab') useAbility(s); else if (o.k === 'st') s.stance = o.v; else if (o.k === 'stop') s.orders = [];
    else if (queue) { if (s.orders.length < 16) s.orders.push(o); } else s.orders = [o]; // cap: a friend's client can't grow the queue without end
  }
  const issue = (s, o, queue) => netc ? netc.order(s, o, queue) : apply(s, o, queue);
  function setSel(list) { sel = list.filter(mine); inspect = null; hudT = 0; }
  function orderMove(g, queue, k) {
    if (!sel.length) return;
    const c = centroid(sel), dx = g.x - c.x, dz = g.z - c.z, l = Math.hypot(dx, dz) || 1, fx2 = dx / l, fz = dz / l;
    const cols = Math.ceil(Math.sqrt(sel.length)), sp = 34 + Math.max(...sel.map(s => s.c.radius)) * 2;
    sel.forEach((s, i) => {
      const r = Math.floor(i / cols), n = Math.min(cols, sel.length - r * cols), q = (i % cols) - (n - 1) / 2;
      const o = { k, x: clamp(g.x - fz * q * sp - fx2 * r * sp, -AX, AX), z: clamp(g.z + fx2 * q * sp - fz * r * sp, -AZ, AZ) };
      issue(s, o, queue);
    });
    clicks.push({ x: g.x, z: g.z, t: 0.6, col: k === 'amove' ? '#ff5a1f' : '#ffffff' }); sfx.play('order');
  }
  function orderAttack(t, queue) {
    if (!sel.length) return;
    for (const s of sel) issue(s, { k: 'attack', t }, queue);
    clicks.push({ x: t.x, z: t.z, t: 0.6, col: '#ff3b30' }); sfx.play('order');
  }
  function focusCam() { const l = sel.length ? sel : ships.filter(s => s.alive && s.owner === who.own); if (l.length) { const c = centroid(l); cam.gx = c.x; cam.gz = c.z; } }
  function setPaused(p) { paused = p; hudT = 0; sfx.play('click'); }
  function setMenu(o) { menuOpen = o; menuEl.style.display = o ? 'flex' : 'none'; hudT = 0; }
  const pos = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  on(ov, 'pointerdown', e => {
    if (touch && e.pointerType === 'touch') return; // handled by the gesture code below
    sfx.resume(); const [x, y] = pos(e); mouse.x = x; mouse.y = y;
    if (state === 'done' || menuOpen) return;
    try { ov.setPointerCapture(e.pointerId); } catch (er) {}
    if (e.button === 0) {
      if (amode) {
        amode = false; ov.style.cursor = '';
        const t = pickShip(x, y, s => s.team !== ME), g = groundAt(x, y);
        if (t) orderAttack(t, e.shiftKey); else if (g) orderMove(g, e.shiftKey, 'amove');
      } else drag = { x0: x, y0: y, box: false, shift: e.shiftKey };
    } else if (e.button === 1) { pan = { x, y }; e.preventDefault(); }
    else if (e.button === 2) orbit = { x0: x, y0: y, x, y, moved: false }; // click = order (on release), drag = orbit
  });
  on(ov, 'pointermove', e => {
    if (touch && e.pointerType === 'touch') return; // handled by the gesture code below
    const [x, y] = pos(e);
    if (pan) {
      const u = 1 / pxPerUnit(cam.x, cam.z), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), dx = (x - pan.x) * u, dy = (y - pan.y) * u * 1.3;
      cam.gx -= dx * cy + dy * sy; cam.gz -= -dx * sy + dy * cy; cam.x = cam.gx; cam.z = cam.gz; pan.x = x; pan.y = y;
    }
    if (orbit) {
      if (!orbit.moved && Math.hypot(x - orbit.x0, y - orbit.y0) > 5) orbit.moved = true;
      if (orbit.moved) { cam.yaw -= (x - orbit.x) * 0.006; cam.pitch = clamp((cam.pitch ?? autoPitch()) + (y - orbit.y) * 0.005, 0.21, 1.536); } // 12..88 deg above the plane
      orbit.x = x; orbit.y = y;
    }
    if (drag && Math.hypot(x - drag.x0, y - drag.y0) > 6) drag.box = true;
    mouse.x = x; mouse.y = y; mouse.inside = true;
  });
  on(ov, 'pointerup', e => {
    if (touch && e.pointerType === 'touch') return; // handled by the gesture code below
    const [x, y] = pos(e);
    if (e.button === 1) pan = null;
    if (e.button === 2 && orbit) {
      if (!orbit.moved && state !== 'done' && !menuOpen) {
        amode = false; ov.style.cursor = '';
        const t = pickShip(orbit.x0, orbit.y0, s => s.team !== ME), g = groundAt(orbit.x0, orbit.y0);
        if (t) orderAttack(t, e.shiftKey); else if (g) orderMove(g, e.shiftKey, 'move');
      }
      orbit = null;
    }
    if (e.button !== 0 || !drag) return;
    let list;
    if (drag.box) {
      const x0 = Math.min(drag.x0, x), x1 = Math.max(drag.x0, x), y0 = Math.min(drag.y0, y), y1 = Math.max(drag.y0, y);
      list = ships.filter(s => { if (!mine(s)) return false; const [sx, sy] = toScreen(s.x, s.z); return sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1; });
    } else {
      const s = pickShip(x, y);
      if (s && !mine(s)) { if (!drag.shift) { sel = []; inspect = s; hudT = 0; } drag = null; return; }
      list = s ? [s] : [];
    }
    if (drag.shift) { const set = new Set(sel); for (const s of list) set.has(s) && !drag.box ? set.delete(s) : set.add(s); list = [...set]; }
    setSel(list); if (list.length) sfx.play('click');
    drag = null;
  });
  on(ov, 'pointercancel', () => { drag = pan = orbit = null; tp.clear(); });
  // touch: tap = select/move/attack, 1-finger drag = pan, long-press drag = box select, 2 fingers = pinch zoom + twist yaw + vertical pitch
  const tp = new Map(); let tgest = null, tlong = 0;
  const tdist = () => { const [a, b] = [...tp.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const tang = () => { const [a, b] = [...tp.values()]; return Math.atan2(b.y - a.y, b.x - a.x); };
  const tmidY = () => { const [a, b] = [...tp.values()]; return (a.y + b.y) / 2; };
  if (touch) {
    on(ov, 'pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      sfx.resume(); e.preventDefault(); if (state === 'done' || menuOpen) return;
      try { ov.setPointerCapture(e.pointerId); } catch (er) {}
      const [x, y] = pos(e); tp.set(e.pointerId, { x, y, x0: x, y0: y, t0: performance.now() });
      clearTimeout(tlong);
      if (tp.size === 1) { tgest = { k: 'one', moved: false, box: false }; tlong = setTimeout(() => { if (tp.size === 1 && !tgest.moved) { tgest.box = true; drag = { x0: x, y0: y, box: true, shift: false }; mouse.x = x; mouse.y = y; } }, 450); }
      else if (tp.size === 2) { drag = null; tgest = { k: 'two', moved: true, d: tdist(), a: tang(), my: tmidY() }; }
    });
    on(ov, 'pointermove', e => {
      const t = tp.get(e.pointerId); if (!t || !tgest) return;
      const [x, y] = pos(e), px = t.x, py = t.y; t.x = x; t.y = y;
      if (tgest.k === 'two' && tp.size === 2) {
        const d = tdist(), a = tang(), my = tmidY();
        cam.gd = clamp(cam.gd * tgest.d / d, 130, 1500); cam.yaw -= Math.atan2(Math.sin(a - tgest.a), Math.cos(a - tgest.a));
        cam.pitch = clamp((cam.pitch ?? autoPitch()) + (my - tgest.my) * 0.005, 0.21, 1.536);
        tgest.d = d; tgest.a = a; tgest.my = my; return;
      }
      if (tgest.k !== 'one') return;
      if (!tgest.moved && Math.hypot(x - t.x0, y - t.y0) > 10) { tgest.moved = true; clearTimeout(tlong); }
      if (tgest.box) { mouse.x = x; mouse.y = y; }
      else if (tgest.moved) { // same ground pan as the mouse
        const u = 1 / pxPerUnit(cam.x, cam.z), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), dx = (x - px) * u, dy = (y - py) * u * 1.3;
        cam.gx -= dx * cy + dy * sy; cam.gz -= -dx * sy + dy * cy; cam.x = cam.gx; cam.z = cam.gz;
      }
    });
    const tend = e => {
      const t = tp.get(e.pointerId); if (!t) return; tp.delete(e.pointerId); clearTimeout(tlong);
      const g0 = tgest; if (tp.size === 0) tgest = null; if (!g0 || g0.k !== 'one' || e.type === 'pointercancel') { if (!tp.size) drag = null; return; }
      const [x, y] = pos(e);
      if (g0.box) {
        const x0 = Math.min(t.x0, x), x1 = Math.max(t.x0, x), y0 = Math.min(t.y0, y), y1 = Math.max(t.y0, y);
        setSel(ships.filter(s => { if (!mine(s)) return false; const [sx, sy] = toScreen(s.x, s.z); return sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1; }));
        drag = null; if (sel.length) sfx.play('click'); return;
      }
      if (g0.moved || state === 'done' || menuOpen) return;
      const s = pickShip(x, y), g = groundAt(x, y);
      if (amode) { amode = false; const en = pickShip(x, y, o => o.team !== ME); if (en) orderAttack(en); else if (g) orderMove(g, false, 'amove'); }
      else if (s && mine(s)) { setSel([s]); sfx.play('click'); }
      else if (s && sel.length) orderAttack(s);
      else if (s) { sel = []; inspect = s; hudT = 0; }
      else if (sel.length && g) orderMove(g, false, 'move');
    };
    on(ov, 'pointerup', e => { if (e.pointerType === 'touch') tend(e); });
    on(ov, 'pointercancel', e => { if (e.pointerType === 'touch') tend(e); });
  }
  on(ov, 'contextmenu', e => e.preventDefault());
  on(el, 'contextmenu', e => e.preventDefault());
  on(ov, 'wheel', e => { // zoom toward the point under the cursor
    e.preventDefault();
    const [x, y] = pos(e), g = groundAt(x, y), d0 = cam.gd; cam.gd = clamp(cam.gd * Math.exp(e.deltaY * 0.0012), 130, 1500);
    if (g && Math.hypot(g.x - cam.gx, g.z - cam.gz) < 3000) { const k = 1 - cam.gd / d0; cam.gx = clamp(cam.gx + (g.x - cam.gx) * k, -AX - 100, AX + 100); cam.gz = clamp(cam.gz + (g.z - cam.gz) * k, -AZ - 100, AZ + 100); }
  }, { passive: false });
  on(document, 'mouseleave', () => { mouse.inside = false; });
  on(window, 'blur', () => { for (const k in keys) keys[k] = false; mouse.inside = false; });
  on(window, 'resize', resize);
  on(window, 'keyup', e => { keys[e.code] = false; });
  on(window, 'keydown', e => {
    if (state === 'done') return;
    const c = e.code;
    if (c === 'Escape') { if (amode) { amode = false; ov.style.cursor = ''; } else setMenu(!menuOpen); e.preventDefault(); return; }
    if (menuOpen) return;
    keys[c] = true;
    if (c === 'Space') { if (!isClient) setPaused(!paused); e.preventDefault(); } // co-op: only the host pauses
    else if (c.startsWith('Digit') && c !== 'Digit0') {
      const n = c.slice(5);
      if (e.ctrlKey || e.shiftKey) { if (sel.length) { groups[n] = sel.slice(); log(`Group ${n} assigned (${sel.length} ships)`); } e.preventDefault(); }
      else if (groups[n]) { const g = groups[n].filter(mine); const same = g.length && g.length === sel.length && g.every(s => sel.includes(s)); setSel(g); if (same) focusCam(); }
    }
    else if (c === 'KeyA' && sel.length) { amode = true; ov.style.cursor = 'crosshair'; }
    else if (c === 'KeyS' && sel.length) { for (const s of sel) issue(s, { k: 'stop' }); sfx.play('order'); }
    else if (c === 'KeyQ') { for (const s of sel) issue(s, { k: 'ab' }); hudT = 0; }
    else if (c === 'KeyF') focusCam();
    else if (c === 'KeyX' && sel.length) { const order = ['aggressive', 'hold', 'evasive'], nx = order[(order.indexOf(sel[0].stance) + 1) % 3]; for (const s of sel) issue(s, { k: 'st', v: nx }); hudT = 0; }
  });
  // HUD interaction (pointerdown delegation: panel HTML is re-rendered, so click targets may be replaced)
  on(el, 'pointerdown', e => {
    sfx.resume();
    const t = e.target.closest && e.target.closest('[data-act],[data-id]'); if (!t || state === 'done' && !t.dataset.act) return;
    const act = t.dataset.act;
    if (act === 'resume') setMenu(false);
    else if (act === 'quit') cleanup({ won: false, quit: true });
    else if (act === 'gfx') setQuality(QL[(QL.indexOf(qLevel) + 1) % 3], true);
    else if (act === 'ab') { for (const s of sel) issue(s, { k: 'ab' }); }
    else if (act === 'pause') { if (!isClient) setPaused(!paused); }
    else if (act === 'all') setSel(ships);
    else if (act === 'amove') { if (sel.length) amode = true; }
    else if (act === 'stop') { for (const s of sel) issue(s, { k: 'stop' }); }
    else if (act === 'focus') focusCam();
    else if (act === 'menu') setMenu(true);
    else if (act && act.startsWith('st-')) { for (const s of sel) issue(s, { k: 'st', v: act.slice(3) }); }
    else if (t.dataset.id) {
      const s = ships.find(o => o.id === +t.dataset.id);
      if (s && s.alive && (s.team === ME || s.seen[ME])) { if (mine(s)) setSel(e.shiftKey ? [...new Set([...sel, s])] : [s]); else { sel = []; inspect = s; } cam.gx = s.x; cam.gz = s.z; }
    }
    hudT = 0; sfx.play('click');
  });
  const miniNav = e => { if (!(e.buttons & 1)) return; const r = miniC.getBoundingClientRect(); cam.gx = ((e.clientX - r.left) / r.width * MW - MW / 2) / mk; cam.gz = ((e.clientY - r.top) / r.height * MH - MH / 2) / mk; };
  on(miniC, 'pointerdown', miniNav); on(miniC, 'pointermove', miniNav);
  on(endEl, 'click', () => { if (state === 'done') cleanup(endEl._res); });

  // ---------- end / cleanup ----------
  function finish(cw, k, l, title) { // co-op client: cw = won, k/l = the host's kill/loss tally; title (HOST LEFT) shows cw as the text
    state = 'done'; if (isClient) { stats.kills = k; stats.losses = l; }
    const won = isClient ? !title && !!cw : alive(1).length === 0 && alive(0).length > 0, uen = won === !ME;
    if (!isClient) hostN?.end(won ? 0 : alive(1).length ? 1 : -1, stats.kills, stats.losses);
    endEl._res = { won };
    endEl.classList.toggle('lost', !won); endEl.querySelector('h1').textContent = title || (won ? 'VICTORY' : 'DEFEAT');
    endEl.querySelector('.st').textContent = title ? cw : `${uen ? BARK.win : BARK.lose}  —  Dominion ships destroyed ${stats.kills} · UES ships lost ${stats.losses} · ${Math.floor(time / 60)}m ${Math.floor(time % 60)}s`;
    endEl.style.display = 'flex'; menuEl.style.display = 'none'; if (!title) sfx.play(won ? 'win' : 'lose');
    dbg(`battle over won=${won} t=${time.toFixed(1)} left=${alive(0).length}v${alive(1).length} ${JSON.stringify(stats)}`);
    if (autoplay) endTimer = setTimeout(() => cleanup(endEl._res), 1200);
  }
  function cleanup(result) {
    if (finished) return; finished = true;
    cancelAnimationFrame(raf); clearTimeout(raf); clearTimeout(endTimer); hostN?.close(); netc?.close();
    for (const [t, ev, fn, o] of listeners) t.removeEventListener(ev, fn, o);
    disposeAll(scene, graves, mats); world.dispose(); if (post) post.dispose();
    if (opts.debug) delete window.__sfcFleet;
    renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
    sfx.close(); root.replaceChildren();
    dbg('cleaned up, resolving', JSON.stringify(result));
    done(result);
  }

  // ---------- main loop ----------
  let last = performance.now(), dbgT = 0, fpsN = 0, fpsT = 0, grace = 2;
  const tick = () => opts.timerLoop ? setTimeout(() => frame(performance.now()), 16) : requestAnimationFrame(frame); // timerLoop: test only (headless virtual time starves rAF)
  function frame(now) {
    raf = tick();
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw); last = now;
    if (!autoplay && !opts.noAutoQuality && raw < 1) { // sustained low frame rate => step quality down
      fpsN++; fpsT += raw;
      if (fpsT >= 3) { const fps = fpsN / fpsT; fpsN = fpsT = 0; if (grace-- <= 0 && fps < 50 && !document.hidden) stepDown(); }
    }
    updateCamera(dt);
    let simDt = 0;
    hostN?.tick(dt);
    if (netc) { if (state !== 'done') netc.tick(dt, paused); simDt = paused ? 0 : dt; }
    else if (!paused && !(menuOpen && !hostN) && state !== 'done') { // co-op host: the Esc menu does not stop time for the friends
      let left = dt * timeScale; simDt = left;
      while (left > 1e-5 && state !== 'done') { const h = Math.min(left, 1 / 30); step(h); left -= h; }
    } else if (state === 'done') simDt = dt; // let the last explosions play out behind the end screen
    if (finished) return;
    syncVisuals(dt, simDt);
    if (opts.drawEvery === undefined || (opts.drawEvery && frameN % opts.drawEvery === 0)) { if (gq.post && post) post.render(time); else renderer.render(scene, camera); } // drawEvery: test-only GPU skip
    drawOverlay(dt);
    if ((hudT -= dt) <= 0) { hudT = 0.12; updateHud(); drawMinimap(); }
    if ((autoplay || opts.debug) && time - dbgT >= 10) {
      dbgT = time; const f = alive(0);
      dbg(`t=${time.toFixed(0)} friendly=${f.length} enemy=${alive(1).length} shots=${stats.shots} beams=${stats.beams} torps=${stats.torps} projs=${projs.length} fighters=${fighters.length} lead=(${f[0] ? f[0].x.toFixed(0) + ',' + f[0].z.toFixed(0) : '-'})`);
    }
  }
  setQuality(qLevel, false); buildRoster(); focusCam(); cam.x = cam.gx; cam.z = cam.gz;
  const D = { toScreen, me: ME, cam, ships, projs, fighters, stats, gq, step, stepProjs, damage, fire, firePD, useAbility, updateVisibility, drive, issue, who, ME, get sel() { return sel; }, get quality() { return qLevel; },
    get hostN() { return hostN; }, get netc() { return netc; }, get state() { return state; }, get paused() { return paused; }, setPaused, quit: () => cleanup({ won: false, quit: true }), end: () => state === 'done' && cleanup(endEl._res) };
  if (opts.debug) window.__sfcFleet = D;
  const R = v => Math.round(v * 10) / 10, nc = { peers, peer: opts.peer ?? net.peer, ships, projs, fighters, fx, sfx, sndAt, vol, who, ME, AX, AZ, apply, bury, rechip, log, focus: focusCam,
    get time() { return time; }, get paused() { return paused; }, mission: { player: pl, allies: al, enemy: en, difficulty: diff, planet, names: names0, rocks: asteroids.map(a => [R(a.x), R(a.z), R(a.r)]) },
    sync(t, p) { time = t; if (p !== paused) { paused = p; hudT = 0; } }, finish: (w, k, l) => finish(w, k, l), leave: text => finish(text, 0, 0, 'HOST LEFT') };
  if (isClient) { netc = clientNet(nc); pauseEl.textContent = 'Paused by host'; } else if (peers.length) hostN = hostNet(nc);
  opts.onReady?.(D);
  if (!isClient) updateVisibility(); updateCamera(0); updateHud();
  log(BARK.start[0]); setTimeout(() => { if (!finished) log(BARK.start[1], 'bad'); }, 2500);
  dbg(`start: ${alive(0).length} friendly vs ${alive(1).length} enemy, difficulty=${diff}, timeScale=${timeScale}`);
  if (!isClient && (!alive(0).length || !alive(1).length)) { state = 'ending'; endT = 0.5; }
  for (let i = 0, n = (+opts.warmup || 0) * 30; i < n && state === 'run'; i++) { step(1 / 30); fx.update(1 / 30); for (const o of ships) o.shA *= 0.93; } // debug: pre-simulate N seconds
  raf = tick();
}
