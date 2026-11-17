// Starfall Concord — first-person module. Contract: CAMPAIGN, MAPS, start(root, opts).
// Debug hook: opts.autoplay (or ?bot in the URL) lets an AI drive the player; opts.timeScale runs N sim steps per frame; opts.god = invulnerable.
import * as THREE from 'three';
import { ACTS } from './lore.js';
import { CELL, WALL_H, CRATE_H, VOID, FLOOR, CRATE, DOOR, CONSOLE, CAMPAIGN_DEFS, MAP_DEFS, buildLevel } from './fps-levels.js';
import { buildWorld, makeEnv, disposeAll } from './fps-world.js';
import { makeModels, TEAM_COL } from './fps-models.js';
import { makeFx } from './fps-fx.js';
import { makePost } from './fps-post.js';
import { createAudio } from './fps-audio.js';

export const CAMPAIGN = CAMPAIGN_DEFS.map(m => ({ name: m.name, brief: m.brief, act: m.act, place: m.place }));
export const MAPS = MAP_DEFS.map(m => ({ id: m.id, name: m.name }));
export async function start(root, opts = {}) {
  return new Promise((resolve, reject) => { try { run(root, opts, resolve); } catch (e) { root.replaceChildren(); reject(e); } });
}

const WEAPONS = {
  sidearm: { name: 'Vesper Pulse Sidearm', dmg: 30, rpm: 380, mag: 12, reserve: 72, reload: 1.2, spread: .3, add: .55, max: 2.4, range: 70, fall: [22, 60, .5], head: 2, kick: 1, pref: 10 },
  rifle: { name: 'Tessa-9 Pulse Rifle', auto: true, dmg: 15, rpm: 620, mag: 32, reserve: 160, reload: 1.9, spread: .45, add: .3, max: 3.4, range: 90, fall: [30, 80, .6], head: 1.6, kick: .55, pref: 13 },
  scatter: { name: 'Breaker Scattergun', dmg: 10, pellets: 9, rpm: 72, mag: 6, reserve: 30, reload: 2.5, spread: 4.2, add: 1, max: 6, range: 30, fall: [6, 26, .15], head: 1.25, kick: 2.4, pref: 5 },
  lance: { name: 'Shardlight Lance', charge: .75, dmg: 135, rpm: 45, mag: 4, reserve: 16, reload: 2.9, spread: 0, add: 0, max: 0, range: 220, head: 2.5, kick: 2.8, pref: 26, beam: true },
  launcher: { name: 'Maelstrom Plasma Launcher', proj: { speed: 30, radius: 5.5, grav: 5 }, dmg: 125, rpm: 48, mag: 3, reserve: 9, reload: 3.1, spread: .3, add: 0, max: .3, range: 120, kick: 3.2, pref: 15 },
  stinger: { name: 'Drone Stinger', auto: true, proj: { speed: 42, radius: 0, grav: 0 }, dmg: 8, rpm: 260, mag: 10, reload: 1.5, spread: 1.2, add: .2, max: 2.5, range: 60, pref: 9 },
  ravager: { name: 'Ravager', auto: true, proj: { speed: 28, radius: 4, grav: 0 }, dmg: 48, rpm: 55, mag: 5, reload: 2.4, spread: 1, add: 0, max: 1, range: 100, pref: 14 },
};
const ARSENAL = ['sidearm', 'rifle', 'scatter', 'lance', 'launcher'];
const KINDS = {
  player: { hp: 100, shield: 100, speed: 5, w: [] },
  officer: { hp: 120, shield: 50, speed: 4.6, w: ['rifle'] },
  torv: { hp: 260, shield: 60, speed: 4.2, scale: 1.12, r: .46, w: ['scatter'] },
  vip: { hp: 240, shield: 100, speed: 4.6, w: ['sidearm'] },
  trooper: { hp: 85, speed: 4.3, w: ['rifle'], label: 'Vharek Trooper' },
  brute: { hp: 330, speed: 2.7, scale: 1.3, r: .55, w: ['scatter'], label: 'Vharek Heavy' },
  warden: { hp: 260, shield: 120, speed: 4.4, scale: 1.14, w: ['lance', 'rifle'], label: 'Vharek Warden' },
  drone: { hp: 45, speed: 6, fly: true, r: .45, w: ['stinger'], label: 'Vharek Drone' },
  archon: { hp: 3000, shield: 300, speed: 3.6, scale: 1.7, r: .7, w: ['ravager', 'rifle'], label: 'Archon Sool' },
  core: { hp: 260, static: true, r: .75, w: [], label: 'Reactor Cradle' },
};
const SKIRMISH_NAMES = [['Sgt. Torv', 'Ens. Ilyan', 'Cpl. Hadd', 'Crew. Oran', 'Crew. Sethe', 'Ens. Mirov', 'PO Quill', 'Cpl. Denholm'], ['Krath', 'Vorzag', 'Dhurn', 'Sketh', 'Morvak', 'Ghazr', 'Ulvek', 'Tharn', 'Brokk', 'Zhev', 'Ragan', 'Yurth']];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const CSS = `
.sfc{position:absolute;inset:0;overflow:hidden;font:13px/1.35 "Inter","Helvetica Neue",Helvetica,Arial,sans-serif;color:#f2f2f2;user-select:none;cursor:default;background:#000}
.sfc canvas.v{position:absolute;inset:0;width:100%;height:100%;display:block}
.sfc .hud{position:absolute;inset:0;pointer-events:none}
.sfc .num{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}
.sfc .lbl,.sfc h4,.sfc h5,.sfc th{font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#8a8a8a;font-weight:500;margin:0}
.sfc .pan{background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(6px)}
.sfc .vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(255,59,48,.12) 70%,rgba(255,59,48,.6) 100%);opacity:0}
.sfc .x{position:absolute;left:50%;top:50%;--g:8px}
.sfc .x i{position:absolute;background:#fff}
.sfc .x i:nth-child(1){left:var(--g);top:0;width:8px;height:1px}.sfc .x i:nth-child(2){right:var(--g);top:0;width:8px;height:1px}
.sfc .x i:nth-child(3){top:var(--g);left:0;width:1px;height:8px}.sfc .x i:nth-child(4){bottom:var(--g);left:0;width:1px;height:8px}
.sfc .x b{position:absolute;left:0;top:0;width:1px;height:1px;background:#fff}
.sfc .hm{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px;opacity:0;--c:#fff;background:linear-gradient(45deg,transparent 47%,var(--c) 47%,var(--c) 53%,transparent 53%),linear-gradient(-45deg,transparent 47%,var(--c) 47%,var(--c) 53%,transparent 53%);-webkit-mask:radial-gradient(circle,transparent 5px,#000 6px);mask:radial-gradient(circle,transparent 5px,#000 6px)}
.sfc .hm.on{animation:sfchm .25s ease-out}.sfc .hm.hd{--c:#ff5a1f}.sfc .hm.kl{--c:#ff3b30;width:30px;height:30px;margin:-15px}
@keyframes sfchm{0%{opacity:1;transform:scale(1.35)}100%{opacity:0;transform:scale(1)}}
.sfc .chg{position:absolute;left:50%;top:calc(50% + 30px);width:80px;height:2px;margin-left:-40px;background:rgba(255,255,255,.16);display:none}.sfc .chg i{display:block;height:100%;background:#ff5a1f}
.sfc .di{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0}.sfc .di.on{animation:sfcdi 1.1s ease-out}
.sfc .di i{position:absolute;left:-70px;top:-170px;width:140px;height:3px;background:#ff3b30}
@keyframes sfcdi{0%{opacity:1}100%{opacity:0}}
.sfc .obj{position:absolute;left:20px;top:20px;max-width:440px;padding:10px 14px}.sfc .obj h4{color:#ff5a1f;margin-bottom:4px}.sfc .obj p{margin:0;font-size:14px}
.sfc .obj em{font-style:normal;color:#8a8a8a;font-family:ui-monospace,Menlo,Consolas,monospace}
.sfc .radio{position:absolute;left:20px;top:96px;width:440px;display:flex;flex-direction:column;gap:6px}
.sfc .radio div{background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.16);padding:8px 14px;font-size:14px;animation:sfcin .2s}
.sfc .radio b{display:block;font-size:11px;letter-spacing:.24em;color:#8a8a8a;font-weight:500;margin-bottom:2px}.sfc .radio .foe b{color:#ff3b30}
@keyframes sfcin{from{opacity:0;transform:translateY(-6px)}}
.sfc .score{position:absolute;left:50%;top:20px;transform:translateX(-50%);display:flex}
.sfc .score span{padding:6px 16px;font-size:20px;background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.16);font-family:ui-monospace,Menlo,Consolas,monospace}.sfc .score span+span{border-left:0}.sfc .score .b{color:#ff3b30}
.sfc .score small{font:500 10px "Inter","Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.24em;color:#8a8a8a;margin:0 6px;vertical-align:middle}
.sfc .boss{position:absolute;left:50%;top:64px;width:40%;transform:translateX(-50%);display:none;text-align:center}
.sfc .boss span{font-size:11px;letter-spacing:.3em;color:#ff3b30}.sfc .boss div{height:2px;background:rgba(255,255,255,.16);margin-top:6px}.sfc .boss i{display:block;height:100%;background:#ff3b30}
.sfc .map{position:absolute;right:20px;top:20px;width:180px;height:180px;border:1px solid rgba(255,255,255,.16);overflow:hidden}
.sfc .feed{position:absolute;right:20px;top:212px;text-align:right;font-size:12px;display:flex;flex-direction:column;gap:3px;align-items:flex-end}
.sfc .feed div{background:rgba(8,8,8,.6);padding:3px 10px;color:#8a8a8a}.sfc .c0{color:#f2f2f2}.sfc .c1{color:#ff3b30}
.sfc .vit{position:absolute;left:20px;bottom:20px;width:260px;padding:10px 14px}
.sfc .vit .r{display:flex;justify-content:space-between;align-items:baseline;margin-top:6px}.sfc .vit .r:first-child{margin-top:0}.sfc .vit .r b{font-weight:400;font-size:15px}
.sfc .bar{height:2px;background:rgba(255,255,255,.16);margin-top:4px}.sfc .bar i{display:block;height:100%;background:#f2f2f2;transition:width .12s}.sfc .hp.lo i{background:#ff3b30}.sfc .sh i{background:#8a8a8a}
.sfc .ammo{position:absolute;right:20px;bottom:20px;text-align:right;padding:10px 14px;min-width:200px}.sfc .ammo .n{font-size:34px;line-height:1.05}.sfc .ammo .n small{font-size:15px;color:#8a8a8a}
.sfc .ammo .bar{margin:6px 0}.sfc .slots{display:flex;gap:4px;justify-content:flex-end;margin-top:8px}
.sfc .slots i{font-style:normal;font-size:11px;padding:1px 7px;border:1px solid rgba(255,255,255,.16);color:#8a8a8a}.sfc .slots i.on{border-color:#ff5a1f;color:#f2f2f2}.sfc .slots i.mt{color:#ff3b30}
.sfc .prompt{position:absolute;left:50%;top:62%;transform:translateX(-50%);font-size:12px;letter-spacing:.18em;text-transform:uppercase;background:rgba(8,8,8,.6);padding:7px 16px;border:1px solid rgba(255,255,255,.16);display:none}.sfc .prompt b{color:#ff5a1f;font-weight:500}
.sfc .timer{position:absolute;left:50%;top:96px;transform:translateX(-50%);font-size:28px;color:#ff5a1f;display:none}
.sfc .sb{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:16px 22px;display:none;min-width:520px}
.sfc .sb table{width:100%;border-collapse:collapse;font-size:13px}.sfc .sb td,.sfc .sb th{padding:4px 12px;text-align:left;border-bottom:1px solid rgba(255,255,255,.08)}.sfc .sb .me td{color:#ff5a1f}
.sfc .padv{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,80%);padding:22px 26px;display:none;background:rgba(8,8,8,.85)}
.sfc .padv h3{margin:0 0 12px;font-weight:500;letter-spacing:.24em;color:#ff5a1f;font-size:11px;text-transform:uppercase}.sfc .padv p{margin:0 0 14px;font-size:15px;line-height:1.6}.sfc .padv small{color:#8a8a8a;letter-spacing:.24em;font-size:11px}
.sfc .ov{position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(0,0,0,.72);text-align:left;cursor:pointer}
.sfc .ov .card{width:min(680px,86%);padding:32px 38px;border:1px solid rgba(255,255,255,.16);background:rgba(8,8,8,.6);backdrop-filter:blur(8px)}
.sfc .ov h5{color:#ff5a1f}.sfc .ov h1{margin:14px 0 6px;font-size:40px;font-weight:300;letter-spacing:.08em;text-transform:uppercase;color:#f2f2f2}
.sfc .ov h2{margin:0 0 18px;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#8a8a8a;font-weight:500}.sfc .ov p{font-size:15px;line-height:1.55;margin:10px 0}
.sfc .ov .k{font-size:11px;color:#8a8a8a;letter-spacing:.14em;text-transform:uppercase;border-top:1px solid rgba(255,255,255,.16);padding-top:14px;margin-top:18px;font-family:ui-monospace,Menlo,Consolas,monospace}
.sfc .ov .go{margin-top:18px;font-size:11px;letter-spacing:.3em;color:#ff5a1f;animation:sfcbl 1s infinite alternate}@keyframes sfcbl{to{opacity:.35}}
.sfc .ov .acc{color:#ff5a1f;font-size:11px;letter-spacing:.24em;text-transform:uppercase}
.sfc .ov button{display:block;width:100%;font:inherit;font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:#f2f2f2;background:transparent;border:1px solid rgba(255,255,255,.16);padding:13px 18px;margin:8px 0 0;cursor:pointer;text-align:left}.sfc .ov button:hover{border-color:#ff5a1f;color:#ff5a1f}
.sfc .ov.bad h1{color:#ff3b30}
.sfc .ov .qrow{display:flex;gap:8px}.sfc .ov .qrow button{text-align:center}.sfc .ov .qrow button.on{border-color:#ff5a1f;color:#ff5a1f}`;

function run(root, opts, resolve) {
  const skirmish = opts.mode === 'skirmish';
  const def = skirmish ? (MAP_DEFS.find(m => m.id === opts.map) || MAP_DEFS[0]) : CAMPAIGN_DEFS[clamp(opts.level | 0, 0, CAMPAIGN_DEFS.length - 1)];
  const auto = !!opts.autoplay || /[?&]bot\b/.test(location.search), tscale = Math.max(1, opts.timeScale | 0);
  const L = buildLevel(def, skirmish), W = L.w, H = L.h;
  const dlev = skirmish ? [0, .5, 1][clamp(opts.difficulty ?? 1, 0, 2)] : def.index / 11;
  const foeDmg = skirmish ? .45 + .55 * dlev : .3 + .3 * dlev, foeErr = skirmish ? 5 - 3.2 * dlev : 5 - 2 * dlev, foeReact = skirmish ? .7 - .45 * dlev : .6 - .25 * dlev;
  const scoreLimit = Math.max(1, opts.scoreLimit | 0 || 20), score = [0, 0];
  const log = (...a) => { if (auto || opts.debug) console.log('[fps]', ...a); };

  // ------------------------------------------------------------ DOM
  root.innerHTML = `<div class="sfc"><style>${CSS}</style><canvas class="v"></canvas><div class="hud"><div class="vig"></div>
<div class="x"><i></i><i></i><i></i><i></i><b></b></div><div class="hm"></div><div class="chg"><i></i></div><div class="di"><i></i></div><div class="di"><i></i></div><div class="di"><i></i></div>
<div class="obj pan"><h4>OBJECTIVE</h4><p></p></div><div class="radio"></div><div class="score"></div><div class="boss"><span></span><div><i></i></div></div><div class="timer num"></div>
<div class="map"><canvas width="180" height="180"></canvas></div><div class="feed"></div>
<div class="vit pan"><div class="r"><span class="lbl">Shield</span><b class="num shn"></b></div><div class="bar sh"><i></i></div><div class="r"><span class="lbl">Health</span><b class="num hpn"></b></div><div class="bar hp"><i></i></div></div>
<div class="ammo pan"><div class="lbl w"></div><div class="n num"></div><div class="bar am"><i></i></div><div class="slots num"></div></div><div class="prompt"></div><div class="sb pan"></div><div class="padv pan"></div></div><div class="ov"></div></div>`;
  const $ = s => root.querySelector(s), wrap = $('.sfc'), canvas = $('canvas.v'), ov = $('.ov');
  const el = { x: $('.x'), hm: $('.hm'), chg: $('.chg'), chgI: $('.chg i'), vig: $('.vig'), obj: $('.obj p'), radio: $('.radio'), score: $('.score'), boss: $('.boss'), bossI: $('.boss i'), bossN: $('.boss span'), timer: $('.timer'),
    feed: $('.feed'), sh: $('.sh i'), hp: $('.hp i'), hpB: $('.hp'), shn: $('.shn'), hpn: $('.hpn'), am: $('.am i'), ammoN: $('.ammo .n'), ammoW: $('.ammo .w'), slots: $('.slots'), prompt: $('.prompt'), sb: $('.sb'), padv: $('.padv'), di: [...root.querySelectorAll('.di')] };
  const mapCtx = $('.map canvas').getContext('2d');

  // ------------------------------------------------------------ renderer / scenes / quality
  // LOW = forward render only (no shadows/post). MEDIUM adds shadows + bloom + lens finish. HIGH adds GTAO, bigger shadow map, up to ~1440p.
  const QUAL = { low: { px: 1600 * 900, post: 0, ao: 0, bloom: 0, shadow: 0, lights: 0 }, medium: { px: 1600 * 900, post: 1, ao: 0, bloom: 1, shadow: 1024, lights: 2 }, high: { px: 2560 * 1440, post: 1, ao: 1, bloom: 1, shadow: 2048, lights: 3 } };
  let qName = opts.quality; if (!QUAL[qName]) { try { qName = localStorage.getItem('sfcQuality'); } catch (e) { /* storage blocked */ } } if (!QUAL[qName]) qName = 'high';
  let q = { ...QUAL[qName], res: 1 }, post = null; // q is the live setting; the frame-time watchdog only ever lowers this copy
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.autoClear = false; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), vmScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, .08, 400), vmCam = new THREE.PerspectiveCamera(52, 1, .01, 6);
  camera.rotation.order = 'YXZ'; camera.layers.enable(1); scene.add(camera);
  const world = buildWorld(L, { aniso: Math.min(8, renderer.capabilities.getMaxAnisotropy()) }), th = world.th; scene.add(world.group);
  renderer.toneMappingExposure = th.expo;
  scene.fog = new THREE.FogExp2(th.fog, th.fogD);
  const envRT = makeEnv(renderer, world); scene.environment = vmScene.environment = envRT.texture; scene.environmentIntensity = th.env; vmScene.environmentIntensity = Math.max(.45, th.env);
  const lightCol = new THREE.Color(th.light[0], th.light[1], th.light[2]); { const m = Math.max(lightCol.r, lightCol.g, lightCol.b); lightCol.multiplyScalar(1 / m); }
  const hemi = new THREE.HemisphereLight(th.sky ? 0xbfd4ff : 0xffffff, th.sky ? 0x9a6a48 : 0xa8a8b4, th.hemi); scene.add(hemi);
  // key light: the only shadow caster. Sun outdoors; indoors a steep overhead light whose shadow box follows the player.
  const key = new THREE.DirectionalLight(th.sky ? 0xffd9b0 : lightCol, th.key), keyDir = th.sky ? world.sky.sun.clone() : new THREE.Vector3(.3, 1, .2).normalize(), keyR = th.sky ? 30 : 20;
  Object.assign(key.shadow.camera, { left: -keyR, right: keyR, top: keyR, bottom: -keyR, near: 1, far: 110 }); key.shadow.bias = -.0006; key.shadow.normalBias = .05; key.shadow.radius = 2.5; scene.add(key, key.target);
  let torch;
  if (th.torch) { torch = new THREE.SpotLight(0xdfeeff, 190, 36, .5, .6, 1.5); torch.position.set(.2, -.1, 0); camera.add(torch); torch.target.position.set(0, 0, -1); camera.add(torch.target); }
  else { torch = new THREE.PointLight(0xffffff, 3, 12, 1.8); camera.add(torch); }
  const fxLight = new THREE.PointLight(0xffffff, 0, 22, 1.6); scene.add(fxLight);
  // a small pool of real point lights that hop between the ceiling fixtures nearest the player
  const fillI = 24 * th.key, fill = [0, 1, 2].map(() => { const l = new THREE.PointLight(lightCol, 0, 14, 1.6); l.userData.f = null; scene.add(l); return l; });
  vmScene.add(new THREE.HemisphereLight(0xffffff, 0x334050, th.torch ? .35 : .7)); const vmSun = new THREE.DirectionalLight(th.sky ? 0xffd9b0 : lightCol, th.torch ? .7 : 1.5); vmSun.position.set(-.4, 1, .6); vmScene.add(vmSun);
  const vmFlash = new THREE.PointLight(TEAM_COL[0], 0, 3, 1.5); vmFlash.position.set(.2, -.1, -1); vmScene.add(vmFlash);
  const models = makeModels(), fx = makeFx(scene);
  const vms = {}; for (const k of ARSENAL) { vms[k] = models.viewmodel(k); vms[k].group.visible = false; vms[k].group.scale.setScalar(.85); vmScene.add(vms[k].group); }
  const exitRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, .07, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x60ff90).multiplyScalar(2) })); exitRing.visible = false; exitRing.layers.set(1); scene.add(exitRing);
  function resize() {
    const w = wrap.clientWidth || innerWidth, h = wrap.clientHeight || innerHeight, s = Math.min(devicePixelRatio || 1, Math.sqrt(q.px * q.res / (w * h)));
    const pw = Math.max(2, Math.round(w * s)), ph = Math.max(2, Math.round(h * s));
    renderer.setPixelRatio(1); renderer.setSize(pw, ph, false); if (post) post.setSize(pw, ph); fx.setScale(ph, camera.fov);
    camera.aspect = vmCam.aspect = w / h; camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
  }
  function applyQuality() {
    renderer.shadowMap.enabled = key.castShadow = q.shadow > 0;
    if (q.shadow && key.shadow.mapSize.x !== q.shadow) { key.shadow.mapSize.set(q.shadow, q.shadow); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    fill.forEach((l, i) => { l.visible = i < q.lights; });
    world.cones.visible = q.post > 0;
    if (q.post && !post) post = makePost(renderer, scene, camera, vmScene, vmCam);
    if (post) { post.gtao.enabled = !!q.ao; post.bloom.enabled = !!q.bloom; }
    resize();
  }
  // watchdog: under ~50 fps drop resolution first, then AO, shadows, bloom, and finally the whole post chain
  let fpsT = 0, fpsN = 0, fpsWarm = 2;
  function stepDown() {
    if (q.res > .7) q.res *= .8; else if (q.ao) q.ao = 0; else if (q.shadow) q.shadow = 0; else if (q.bloom) q.bloom = 0; else if (q.post) { q.post = 0; q.lights = 0; } else return;
    log('quality step down', JSON.stringify(q)); applyQuality(); fpsWarm = 1.5;
  }
  function updateLights() {
    key.target.position.set(Math.round(P.pos.x), 0, Math.round(P.pos.z)); key.position.copy(key.target.position).addScaledVector(keyDir, 50);
    for (let i = 0; i < q.lights; i++) { const l = fill[i]; let f = l.userData.f, d = f ? Math.hypot(f.x - P.pos.x, f.z - P.pos.z) : 99;
      if (!f || d > 15) { let best = null, bd = 13; for (const c of world.fixtures) { if (c.used) continue; const dd = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (dd < bd) { bd = dd; best = c; } }
        if (f) f.used = false; l.userData.f = f = best; d = bd; if (f) { f.used = true; l.position.set(f.x, WALL_H - .55, f.z); } }
      l.intensity = f ? fillI * clamp(1 - (d - 8) / 6, 0, 1) : 0; }
  }

  // ------------------------------------------------------------ grid physics
  const cx = x => (x + .5) * CELL, cellOf = v => Math.floor(v / CELL);
  const doorAt = new Array(W * H); for (const d of world.doors) doorAt[d.x + d.y * W] = d;
  function solidAt(x, y, fly) {
    const t = L.get(x, y); if (t === FLOOR) return false; if (t === DOOR) return doorAt[x + y * W].open < .5;
    if (t === CRATE || t === CONSOLE) return !fly; return true;
  }
  function collide(p, r, fly) {
    for (let it = 0; it < 2; it++) {
      const x0 = cellOf(p.x - r), x1 = cellOf(p.x + r), z0 = cellOf(p.z - r), z1 = cellOf(p.z + r);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        if (!solidAt(x, z, fly)) continue;
        const nx = clamp(p.x, x * CELL, (x + 1) * CELL), nz = clamp(p.z, z * CELL, (z + 1) * CELL), dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
        else { const l = p.x - x * CELL, rr = (x + 1) * CELL - p.x, t = p.z - z * CELL, b = (z + 1) * CELL - p.z, m = Math.min(l, rr, t, b);
          if (m === l) p.x = x * CELL - r; else if (m === rr) p.x = (x + 1) * CELL + r; else if (m === t) p.z = z * CELL - r; else p.z = (z + 1) * CELL + r; }
      }
    }
  }
  let hnx = 0, hny = 0, hnz = 0;
  function rayGrid(ox, oy, oz, dx, dy, dz, maxT) {
    let x = cellOf(ox), z = cellOf(oz);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, tdx = dx !== 0 ? Math.abs(CELL / dx) : 1e9, tdz = dz !== 0 ? Math.abs(CELL / dz) : 1e9;
    let tmx = dx !== 0 ? ((x + (dx > 0 ? 1 : 0)) * CELL - ox) / dx : 1e9, tmz = dz !== 0 ? ((z + (dz > 0 ? 1 : 0)) * CELL - oz) / dz : 1e9;
    const tF = dy < 0 ? -oy / dy : 1e9, tC = dy > 0 ? (WALL_H - oy) / dy : 1e9;
    for (let i = 0; i < 240; i++) {
      const tn = Math.min(tmx, tmz);
      if (tF <= tn) { if (tF > maxT) return maxT; hnx = 0; hny = 1; hnz = 0; return tF; }
      if (tC <= tn && x >= 0 && z >= 0 && x < W && z < H && !L.out[x + z * W]) { if (tC > maxT) return maxT; hnx = 0; hny = -1; hnz = 0; return tC; }
      if (tn > maxT) return maxT;
      let ax; if (tmx < tmz) { x += sx; tmx += tdx; ax = 0; } else { z += sz; tmz += tdz; ax = 1; }
      const y = oy + dy * tn, ty = L.get(x, z);
      if (ty === FLOOR) continue;
      if (ty === DOOR && doorAt[x + z * W].open >= .5) continue;
      if (ty === CRATE || ty === CONSOLE) {
        if (y >= CRATE_H) { const te = Math.min(tmx, tmz); if (dy < 0 && oy + dy * te < CRATE_H) { const tt = (CRATE_H - oy) / dy; if (tt > maxT) return maxT; hnx = 0; hny = 1; hnz = 0; return tt; } continue; }
      } else if (y >= WALL_H) continue;
      hnx = ax === 0 ? -sx : 0; hnz = ax === 1 ? -sz : 0; hny = 0; return tn;
    }
    return maxT;
  }
  let rHead = false;
  function rayActor(ox, oy, oz, dx, dy, dz, b, maxT) {
    const px = b.pos.x - ox, pz = b.pos.z - oz; let best = -1; rHead = false;
    if (b.headR > 0) { const py = b.pos.y + b.headY - oy, tca = px * dx + py * dy + pz * dz;
      if (tca > 0) { const d2 = px * px + py * py + pz * pz - tca * tca, r2 = b.headR * b.headR; if (d2 < r2) { const t = tca - Math.sqrt(r2 - d2); if (t > 0 && t < maxT) { best = t; rHead = true; } } } }
    const a2 = dx * dx + dz * dz;
    if (a2 > 1e-6) { const tb = (px * dx + pz * dz) / a2, qx = px - dx * tb, qz = pz - dz * tb, d2 = qx * qx + qz * qz, r = b.hitR;
      if (d2 < r * r) { const t0 = tb - Math.sqrt((r * r - d2) / a2), y0 = oy + dy * t0 - b.pos.y, y1 = oy + dy * tb - b.pos.y;
        if (t0 > 0 && t0 < maxT && ((y0 > b.bodyLo && y0 < b.bodyHi) || (y1 > b.bodyLo && y1 < b.bodyHi)) && (best < 0 || t0 < best)) { best = t0; rHead = false; } } }
    return best;
  }
  const dist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
  function los(a, b) {
    const ox = a.pos.x, oy = a.pos.y + a.eye, oz = a.pos.z, dx = b.pos.x - ox, dy = b.pos.y + b.aimY - oy, dz = b.pos.z - oz, d = Math.hypot(dx, dy, dz);
    return d < .01 || rayGrid(ox, oy, oz, dx / d, dy / d, dz / d, d) >= d - .02;
  }
  // BFS pathfinding on the cell grid (searches from the goal so the chain reads start -> goal)
  const N = W * H, prev = new Int32Array(N), queue = new Int32Array(N), mark = new Uint32Array(N); let stamp = 0;
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
  const walkable = (x, y, fly) => { const t = L.get(x, y); return t === FLOOR || t === DOOR || (fly && (t === CRATE || t === CONSOLE)); };
  function findPath(sxw, szw, gxw, gzw, fly) {
    const sx = cellOf(sxw), sy = cellOf(szw); let gx = cellOf(gxw), gy = cellOf(gzw), exact = true;
    if (!walkable(gx, gy, fly)) { let bd = 1e9, bx = -1, by = -1; exact = false;
      for (let k = 0; k < 8; k++) { const x = gx + DX[k], y = gy + DY[k]; if (walkable(x, y, fly)) { const d = (x - sx) ** 2 + (y - sy) ** 2 + (k > 3 ? 1e4 : 0); if (d < bd) { bd = d; bx = x; by = y; } } }
      if (bx < 0) return null; gx = bx; gy = by; }
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) return null;
    const si = sx + sy * W, gi = gx + gy * W;
    if (si === gi) return [exact ? { x: gxw, z: gzw } : { x: cx(gx), z: cx(gy) }];
    stamp++; let qh = 0, qt = 0; queue[qt++] = gi; mark[gi] = stamp; prev[gi] = -1;
    while (qh < qt) { const c = queue[qh++]; if (c === si) break; const x = c % W, y = (c / W) | 0;
      for (let k = 0; k < 8; k++) { const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = nx + ny * W;
        if (mark[ni] === stamp || (!walkable(nx, ny, fly) && ni !== si)) continue;
        if (k >= 4 && (!walkable(nx, y, fly) || !walkable(x, ny, fly))) continue;
        mark[ni] = stamp; prev[ni] = c; queue[qt++] = ni; } }
    if (mark[si] !== stamp) return null;
    const out = []; let c = prev[si]; while (c !== -1) { out.push({ x: cx(c % W), z: cx((c / W) | 0) }); c = prev[c]; }
    if (exact && out.length) { out[out.length - 1].x = gxw; out[out.length - 1].z = gzw; }
    return out;
  }
  function walkClear(b, wp) {
    const dx = wp.x - b.pos.x, dz = wp.z - b.pos.z, d = Math.hypot(dx, dz); if (d < .01) return true;
    const ux = dx / d, uz = dz / d, r = b.r + .05;
    for (let s = 0; s <= d; s += .5) { const x = b.pos.x + ux * s, z = b.pos.z + uz * s;
      if (solidAt(cellOf(x - uz * r), cellOf(z + ux * r), b.fly) || solidAt(cellOf(x + uz * r), cellOf(z - ux * r), b.fly)) return false; }
    return true;
  }

  // ------------------------------------------------------------ state
  const audio = createAudio(), actors = [], projs = [], pickups = [], keys = {};
  let state = 'brief', paused = false, reading = false, time = 0, raf = 0, last = 0, nid = 1, ended = false;
  let mouse0 = false, pressed = false, aiming = false, onGround = true, recoil = 0, vmKick = 0, shake = 0, bob = 0, swayX = 0, swayY = 0, stepD = 0, lowerT = 0, pendingW = -1, dmgFlash = 0, hudT = 0, mapT = 0, shots = 0, hits = 0, lastLog = 0, failT = 0, failWhy = '', ventT = 0;
  let stageI = -1, stage = null, st = {}, reachAt = null, objText = '', nearCon = null, nearPad = null;
  const radioQ = []; let radioT = 0; const radioEls = [], feedEls = [];
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), vO = new THREE.Vector3(), vD = new THREE.Vector3(), vM = new THREE.Vector3(), vE = new THREE.Vector3();

  function sfx(name, pos, vol = 1) {
    if (tscale > 1) return;
    if (!pos) return audio.play(name, vol);
    const dx = pos.x - camera.position.x, dz = pos.z - camera.position.z, d = Math.hypot(dx, dz), v = vol / (1 + d * d / 90); if (v < .02) return;
    audio.play(name, v, d > .5 ? (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d : 0);
  }
  function say(list) { if (list) for (const l of list) if (l) radioQ.push(l); }
  function feed(html) { const d = document.createElement('div'); d.innerHTML = html; el.feed.prepend(d); feedEls.push({ d, t: time + 6 }); if (feedEls.length > 6) feedEls.shift().d.remove(); }

  function mkActor(kind, team, x, z, name, role) {
    const K = KINDS[kind], sc = K.scale || 1;
    const a = { id: nid++, kind, K, team, name: name || K.label || kind, pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
      hp: K.hp, maxHp: K.hp, shield: K.shield || 0, maxShield: K.shield || 0, shieldT: 0, alive: true, deadT: 0, r: K.r || .4, hitR: (K.r || .4) + .08,
      headY: 1.71 * sc, headR: .24 * sc, bodyLo: 0, bodyHi: 1.55 * sc, eye: 1.6 * sc, aimY: 1.15 * sc, sc, fly: !!K.fly, static: !!K.static,
      weapons: K.w.map(k => ({ key: k, def: WEAPONS[k], mag: WEAPONS[k].mag, reserve: WEAPONS[k].reserve || 0 })), cur: 0, fireCd: 0, reloadT: 0, switchT: 0, charge: 0, heat: 0,
      kills: 0, deaths: 0, flinch: 0, walk: 0, flashT: 0, isPlayer: false, respawnT: 0, rage: 0, crouch: false, model: null,
      ai: { role, target: null, react: 0, path: null, pi: 0, goalCell: -1, repath: 0, strafe: 1, strafeT: 0, burstT: 0, firing: true, coverT: 0, coverCd: 0, cover: null, alert: role !== 'guard', thinkT: Math.random() * .25, stuckT: 0, sx: x, sz: z, settle: 0, hint: null } };
    if (a.fly) { a.pos.y = 2.1; a.headR = 0; a.bodyLo = -.42; a.bodyHi = .42; a.eye = 0; a.aimY = 0; a.hitR = .5; }
    if (kind === 'core') { a.headR = 0; a.bodyHi = 2.3; a.aimY = 1.2; a.hitR = .75; a.eye = 1.2; }
    if (kind !== 'player') { a.model = models.actor(kind, team, sc, team === 0 ? a.name : null); a.model.group.rotation.order = 'YXZ'; a.model.group.position.copy(a.pos); scene.add(a.model.group); }
    actors.push(a); return a;
  }
  const P = mkActor('player', 0, cx(L.player.x), cx(L.player.y), 'Lt. Vale', 'auto'); P.isPlayer = true; P.eye = 1.62;
  P.weapons = ARSENAL.slice(0, skirmish ? 5 : def.weapons).map(k => ({ key: k, def: WEAPONS[k], mag: WEAPONS[k].mag, reserve: WEAPONS[k].reserve })); P.cur = 1;

  function spawnFoe(kind, role = 'hunt', far = true) {
    let best = null, bs = -1e9;
    for (const s of L.spawns[1]) { const d = Math.hypot(cx(s.x) - P.pos.x, cx(s.y) - P.pos.z); const sc = (far ? Math.min(d, 30) : 0) + Math.random() * 14; if (sc > bs) { bs = sc; best = s; } }
    const a = mkActor(kind, 1, cx(best.x) + Math.random() - .5, cx(best.y) + Math.random() - .5, null, role);
    fx.burst(v1.set(a.pos.x, 1.2, a.pos.z), 24, 0xff5030, 5, .5); sfx('door', a.pos, .8); return a;
  }
  function pickSpawn(team) { let best = L.spawns[team][0], bs = -1;
    for (const s of L.spawns[team]) { let m = 60; for (const o of actors) if (o.alive && o.team !== team) m = Math.min(m, Math.hypot(cx(s.x) - o.pos.x, cx(s.y) - o.pos.z)); m += Math.random() * 8; if (m > bs) { bs = m; best = s; } }
    return best; }
  function respawn(a) {
    const s = pickSpawn(a.team); a.pos.set(cx(s.x), a.fly ? 2.1 : 0, cx(s.y)); a.vel.set(0, 0, 0); a.hp = a.maxHp; a.shield = a.maxShield; a.alive = true; a.deadT = 0; a.reloadT = a.charge = a.heat = 0;
    for (const w of a.weapons) { w.mag = w.def.mag; w.reserve = w.def.reserve || 0; }
    a.ai.target = null; a.ai.path = null; a.ai.goalCell = -1;
    if (a.model) { const m = a.model; m.group.visible = true; m.group.rotation.set(0, a.yaw, 0); if (m.tag) m.tag.visible = true; if (m.blob) m.blob.visible = true; if (m.legL) for (const o of [m.legL, m.legR, m.shinL, m.shinR, m.upper, m.head]) o.rotation.set(0, 0, 0); }
    if (a.isPlayer) { P.pitch = 0; onGround = true; }
  }
  function addPickup(type, x, z, temp) { const m = models.pickup(type); m.position.set(x, .9, z); scene.add(m); pickups.push({ type, x, z, mesh: m, on: true, t: 0, temp }); }

  // ------------------------------------------------------------ combat
  function spreadDir(d, deg) {
    if (deg <= 0) return d; const a = deg * .01745 * Math.sqrt(Math.random()), ph = Math.random() * 6.283;
    v1.set(0, 1, 0); if (Math.abs(d.y) > .95) v1.set(1, 0, 0); v2.crossVectors(d, v1).normalize(); v3.crossVectors(d, v2);
    const s = Math.sin(a); return d.multiplyScalar(Math.cos(a)).addScaledVector(v2, Math.cos(ph) * s).addScaledVector(v3, Math.sin(ph) * s).normalize();
  }
  const human = a => a.isPlayer && !auto;
  function dmgScale(src, t) { if (src.isPlayer) return 1; if (src.team === 1) return t.isPlayer ? foeDmg : skirmish ? .9 + .5 * dlev : foeDmg * 1.1; return skirmish ? .65 : .55; }
  function shoot(a, w) {
    const def = w.def; w.mag--; a.fireCd = 60 / def.rpm * (a.isPlayer || def.auto ? 1 : 1.5) / (1 + .35 * a.rage);
    vO.set(a.pos.x, a.pos.y + a.eye, a.pos.z); let spread = def.spread + a.heat;
    if (human(a)) {
      const p = a.pitch + recoil * .012; vD.set(-Math.sin(a.yaw) * Math.cos(p), Math.sin(p), -Math.cos(a.yaw) * Math.cos(p));
      spread += Math.hypot(a.vel.x, a.vel.z) * .22 + (onGround ? 0 : 2); if (aiming) spread *= .45; if (a.crouch) spread *= .7;
      vM.set(.2, -.15, -.8).applyQuaternion(camera.quaternion).add(camera.position);
      recoil += def.kick; vmKick += def.kick; shake = Math.min(1.2, shake + def.kick * .12); shots++;
      const vm = vms[w.key]; vm.flash.visible = true; vm.flash.rotation.z = Math.random() * 6; models.flashFrame(true); a.flashT = .05; vmFlash.intensity = 6;
    } else {
      const t = a.ai.target;
      if (t) { let lead = 0; if (def.proj) lead = dist(a, t) / def.proj.speed;
        vD.set(t.pos.x + t.vel.x * lead - vO.x, t.pos.y + t.aimY - vO.y + (def.proj && def.proj.grav ? .5 * def.proj.grav * lead * lead : 0), t.pos.z + t.vel.z * lead - vO.z).normalize();
        spread += (a.team === 1 ? foeErr : 2.6) * (1 + a.ai.settle) * (def.beam ? .35 : 1); }
      else vD.set(-Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), -Math.cos(a.yaw) * Math.cos(a.pitch));
      vM.copy(vO).addScaledVector(vD, 1.05 * a.sc); if (!a.fly) vM.y -= .26 * a.sc; a.flashT = .06; models.flashFrame(false);
      if (a.isPlayer) shots++;
    }
    fxLight.position.copy(vM); fxLight.color.set(TEAM_COL[a.team]); fxLight.intensity = Math.max(fxLight.intensity, 5);
    sfx(w.key, a.isPlayer ? null : a.pos, a.isPlayer ? .9 : 1);
    if (!def.beam) fx.smoke(vM.x + vD.x * .15, vM.y, vM.z + vD.z * .15, vD.x * 1.2, .25, vD.z * 1.2, .5 + Math.random() * .3, def.pellets || def.proj ? .5 : .28, .1);
    for (let i = 0; i < (def.pellets || 1); i++) {
      const d = spreadDir(vE.copy(vD), spread);
      if (def.proj) launch(a, def, vO, d); else hitscan(a, def, d);
    }
    a.heat = Math.min(def.max, a.heat + def.add);
    for (const o of actors) if (o.team !== a.team && o.alive && !o.ai.alert && dist(a, o) < 26) o.ai.alert = true;
  }
  function hitscan(a, def, d) {
    let t = rayGrid(vO.x, vO.y, vO.z, d.x, d.y, d.z, def.range), wall = t < def.range; const nx = hnx, ny = hny, nz = hnz; let hitA = null, head = false;
    for (const b of actors) { if (!b.alive || b.team === a.team || b === a) continue; const r = rayActor(vO.x, vO.y, vO.z, d.x, d.y, d.z, b, t); if (r >= 0) { t = r; hitA = b; head = rHead; } }
    v1.copy(vO).addScaledVector(d, t);
    fx.tracer(vM, v1, def.beam ? 2 : a.team, def.beam ? .09 : .028, def.beam ? .28 : .07);
    if (hitA) {
      let dm = def.dmg * dmgScale(a, hitA); if (def.fall && t > def.fall[0]) dm *= 1 - (1 - def.fall[2]) * Math.min(1, (t - def.fall[0]) / (def.fall[1] - def.fall[0]));
      if (head && def.head) dm *= def.head;
      if (hitA !== P) fx.burst(v1, 7, hitA.shield > 0 ? 0x7fe8ff : hitA.fly || hitA.static ? 0xffc060 : 0xff3020, 3, .3);
      damage(hitA, dm, a, head);
    } else if (wall) { fx.burst(v1, def.beam ? 16 : 6, TEAM_COL[a.team], 3.5, .35, nx, ny, nz); fx.decal(v1, nx, ny, nz, def.beam ? 1.8 : 1); if (def.beam || Math.random() < .5) fx.smoke(v1.x + nx * .1, v1.y + ny * .1, v1.z + nz * .1, nx * .6, .3 + ny * .5, nz * .6, .9, def.beam ? .7 : .35, .16, 0x6a6660); if (Math.random() < .5) sfx('impact', v1, .5); }
  }
  const projG = new THREE.SphereGeometry(1, 10, 8), projM = [0, 1].map(t => new THREE.MeshBasicMaterial({ color: new THREE.Color(t ? 0xff5a30 : 0x70ffd0).multiplyScalar(2), fog: false }));
  function launch(a, def, o, d) {
    let p = projs.find(q => !q.on); if (!p) { if (projs.length >= 40) return; p = { on: false, mesh: new THREE.Mesh(projG, projM[0]), pos: new THREE.Vector3(), vel: new THREE.Vector3() }; scene.add(p.mesh); projs.push(p); }
    p.on = true; p.def = def; p.owner = a; p.life = 4; p.pos.copy(o).addScaledVector(d, .7); p.vel.copy(d).multiplyScalar(def.proj.speed);
    p.mesh.material = projM[a.team]; p.mesh.scale.setScalar(def.proj.radius ? .17 : .07); p.mesh.visible = true; p.mesh.position.copy(p.pos);
  }
  function boom(pos, def, owner) {
    const R = def.proj.radius; fx.explode(pos, R * .55, owner.team ? 0xff6a30 : 0x60ffd0); sfx('explode', pos, 1.3);
    fxLight.position.copy(pos); fxLight.color.set(owner.team ? 0xff7a40 : 0x70ffd0); fxLight.intensity = 45;
    const dp = pos.distanceTo(camera.position); if (dp < 18) shake = Math.min(2, shake + 1.6 * (1 - dp / 18));
    for (const b of actors) { if (!b.alive || (b.team === owner.team && b !== owner)) continue;
      const dx = b.pos.x - pos.x, dy = b.pos.y + b.aimY - pos.y, dz = b.pos.z - pos.z, d = Math.hypot(dx, dy, dz); if (d > R) continue;
      if (d > .6 && rayGrid(pos.x, Math.max(.1, pos.y), pos.z, dx / d, dy / d, dz / d, d) < d - .3) continue;
      damage(b, def.dmg * dmgScale(owner, b) * Math.max(.15, 1 - d / R) * (b === owner ? .5 : 1), owner, false); }
  }
  function updateProjs(dt) {
    for (const p of projs) { if (!p.on) continue; const def = p.def, sp = p.vel.length(), step = sp * dt, d = v2.copy(p.vel).divideScalar(sp || 1);
      let t = rayGrid(p.pos.x, p.pos.y, p.pos.z, d.x, d.y, d.z, step), hit = t < step, hitA = null;
      for (const b of actors) { if (!b.alive || b.team === p.owner.team) continue; const r = rayActor(p.pos.x, p.pos.y, p.pos.z, d.x, d.y, d.z, b, t); if (r >= 0) { t = r; hitA = b; hit = true; } }
      p.pos.addScaledVector(d, t); p.vel.y -= def.proj.grav * dt; p.life -= dt; p.mesh.position.copy(p.pos);
      fx.p(p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, def.proj.radius ? .25 : .1, p.owner.team ? 0xff5a30 : 0x60ffd0, 0);
      if (hit || p.life <= 0) { p.on = false; p.mesh.visible = false;
        if (def.proj.radius) boom(p.pos, def, p.owner); else { fx.burst(p.pos, 5, 0xff6a40, 3, .25); if (hitA) damage(hitA, def.dmg * dmgScale(p.owner, hitA), p.owner, false); } } }
  }
  function damage(t, amt, src, head) {
    if (!t.alive || ended) return; if (t.isPlayer && opts.god) amt = 0;
    let rem = amt; if (t.shield > 0) { const s = Math.min(t.shield, rem); t.shield -= s; rem -= s; }
    t.shieldT = 4; t.hp -= rem; t.flinch = 1; t.ai.alert = true; if (src && src.team !== t.team) t.ai.hint = src;
    if (t.isPlayer && amt > 0) { dmgFlash = Math.min(1, dmgFlash + amt / 40); shake = Math.min(1.5, shake + amt / 60); sfx(t.shield > 0 ? 'shield' : 'hurt', null, .8);
      if (src && src !== t) { const dx = src.pos.x - t.pos.x, dz = src.pos.z - t.pos.z, ang = Math.atan2(dx * Math.cos(t.yaw) - dz * Math.sin(t.yaw), -dx * Math.sin(t.yaw) - dz * Math.cos(t.yaw));
        const e = el.di.shift(); el.di.push(e); e.style.transform = `rotate(${ang}rad)`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); } }
    if (src === P && t !== P) { hits++; const k = t.hp <= 0; el.hm.className = 'hm'; void el.hm.offsetWidth; el.hm.className = 'hm on' + (k ? ' kl' : head ? ' hd' : ''); sfx(k ? 'kill' : head ? 'head' : 'hit', null, .7); }
    if (t.hp <= 0) kill(t, src, head);
  }
  function kill(t, src, head) {
    t.alive = false; t.deadT = 0; t.deaths++; t.vel.set(0, 0, 0); t.ai.target = null; t.charge = 0;
    if (src && src.team !== t.team) { src.kills++; if (skirmish) score[src.team]++; }
    if (t.kind !== 'core') feed(`<span class="c${src ? src.team : 1}">${esc(src ? src.name : '—')}</span> ${head ? '◎' : '▸'} <span class="c${t.team}">${esc(t.name)}</span>`);
    if (t.model && t.model.tag) t.model.tag.visible = false;
    if (t.fly || t.kind === 'core') { fx.explode(v1.set(t.pos.x, t.pos.y + t.aimY, t.pos.z), t.fly ? 1 : 2.4, 0xff8a40); sfx('explode', t.pos, t.fly ? .6 : 1.2); if (t.kind === 'core') t.model.group.visible = false; }
    if (!skirmish && t.team === 1 && !t.static) { const r = Math.random(); if (r < .4) addPickup(r < .14 ? 'health' : 'ammo', t.pos.x, t.pos.z, true); }
    if (skirmish) t.respawnT = t.isPlayer ? 3 : 4;
    if (t.isPlayer) { sfx('lose', null, .5); if (!skirmish) { failT = 2; failWhy = 'Lt. Vale was killed in action.'; } }
    if (t.kind === 'vip') { failT = 1.5; failWhy = 'Dr. Thessaly was lost.'; }
    log('kill', src ? src.name : '?', '->', t.name);
  }
  function updateWeapon(a, dt, held, press) {
    const w = a.weapons[a.cur], def = w.def;
    a.fireCd -= dt; if (a.fireCd < -.08) a.heat = Math.max(0, a.heat - dt * (def.max || 1) * 2.2);
    if (a.switchT > 0) { a.switchT -= dt; return; }
    if (a.reloadT > 0) { a.reloadT -= dt; if (a.reloadT <= 0) { const need = def.mag - w.mag, inf = !a.isPlayer || w.key === 'sidearm', take = inf ? need : Math.min(need, w.reserve); w.mag += take; if (!inf) w.reserve -= take; } return; }
    if (w.mag <= 0) { a.charge = 0; if (!a.isPlayer || w.reserve > 0 || w.key === 'sidearm') reload(a);
      else if (pendingW < 0) { let n = a.weapons.findIndex(x => x.mag + x.reserve > 0); if (n < 0) n = 0; if (press) sfx('empty'); if (auto) a.cur = n; else switchTo(n); } // dry: fall back to a weapon that still has ammo
      return; }
    if (def.charge) {
      if (held || (a.charge > 0 && !human(a))) { if (a.fireCd <= 0) { if (a.charge === 0) sfx('charge', a.isPlayer ? null : a.pos, .8); a.charge += dt; if (a.charge >= def.charge) { a.charge = 0; shoot(a, w); } } } else a.charge = 0;
      return;
    }
    if ((def.auto ? held : press) && a.fireCd <= 0) shoot(a, w);
  }
  function reload(a) { const w = a.weapons[a.cur]; if (a.reloadT > 0 || w.mag >= w.def.mag || (a.isPlayer && w.reserve <= 0 && w.key !== 'sidearm')) return; a.reloadT = w.def.reload; a.charge = 0; sfx('reload', a.isPlayer ? null : a.pos, .7); }
  function switchTo(i) { if (i < 0 || i >= P.weapons.length || i === P.cur || !P.alive) return; pendingW = i; lowerT = .22; P.reloadT = 0; P.charge = 0; P.switchT = .45; sfx('swap'); }

  // ------------------------------------------------------------ AI
  function nearestFoe(b) { let best = null, bd = 1e9; for (const o of actors) { if (!o.alive || o.team === b.team) continue; const d = dist(b, o) + (o.static ? 6 : 0); if (d < bd) { bd = d; best = o; } } return best; }
  function autoGoal() {
    if (!stage) return null;
    if (stage.t === 'use') { let best = null, bd = 1e9; for (const c of world.consoles) if (!c.used && c.tag === stage.tag) { const d = Math.hypot(c.wx - P.pos.x, c.wz - P.pos.z); if (d < bd) { bd = d; best = c; } } return best && { x: best.wx, z: best.wz }; }
    if (stage.t === 'reach') return reachAt;
    return null;
  }
  function goalFor(b) {
    const ai = b.ai;
    if (ai.role === 'auto') { const g = autoGoal(); if (g) return g; }
    if (ai.role === 'follow' && P.alive) return dist(b, P) > 4.5 ? P.pos : null;
    if (ai.role === 'guard' && !ai.alert) return null;
    const e = nearestFoe(b); return e ? e.pos : null;
  }
  function findCover(b, threat) {
    let best = null, bd = 1e9; const bx = cellOf(b.pos.x), bz = cellOf(b.pos.z), ty = threat.pos.y + threat.eye;
    for (let i = 0; i < 14; i++) { const x = bx + ((Math.random() * 9) | 0) - 4, z = bz + ((Math.random() * 9) | 0) - 4; if (!walkable(x, z, false)) continue;
      const dx = cx(x) - threat.pos.x, dz = cx(z) - threat.pos.z, dy = 1 - ty, d = Math.hypot(dx, dy, dz); if (d < 2) continue;
      if (rayGrid(threat.pos.x, ty, threat.pos.z, dx / d, dy / d, dz / d, d) >= d - .02) continue;
      const m = Math.hypot(cx(x) - b.pos.x, cx(z) - b.pos.z); if (m < bd) { bd = m; best = { x: cx(x), z: cx(z) }; } }
    return best;
  }
  function think(b) {
    const ai = b.ai; let best = null, bs = 1e9;
    if (b.weapons.length) for (const o of actors) { if (!o.alive || o.team === b.team) continue; const d = dist(b, o); if (d > (ai.alert ? 55 : 24)) continue;
      const s = d + (o.static ? 14 : 0) - (o === ai.target ? 4 : 0); if (s < bs && los(b, o)) { bs = s; best = o; } }
    if (best && !ai.target) { ai.react = (b.team === 1 ? foeReact : .35) * (.6 + Math.random() * .8); ai.settle = 1; }
    if (best && !ai.alert) { ai.alert = true; for (const o of actors) if (o.team === b.team && dist(o, b) < 14) o.ai.alert = true; }
    ai.target = best; if (b.static) return;
    let goal = null;
    if (best && b.kind !== 'vip') {
      const d = dist(b, best);
      if (b.weapons.length > 1 && !b.isPlayer) { const c = d > 15 ? 0 : 1; if (c !== b.cur && b.charge === 0) { b.cur = c; b.reloadT = 0; } }
      const pref = b.weapons[b.cur].def.pref;
      if (b.hp < b.maxHp * .35 && ai.coverCd <= 0 && !b.fly && b.kind !== 'archon') { ai.cover = findCover(b, best); ai.coverCd = 7; ai.coverT = ai.cover ? 2.5 : 0; }
      if (ai.coverT > 0 && ai.cover) goal = ai.cover;
      else if (ai.role === 'follow' && P.alive && dist(b, P) > 12) goal = P.pos;
      else if (ai.role === 'auto' && stage && stage.t === 'reach' && stage.timer) goal = reachAt;
      else if (d > pref * 1.3) goal = best.pos;
    } else goal = goalFor(b);
    if (goal) { const gc = cellOf(goal.x) + cellOf(goal.z) * W;
      if (gc !== ai.goalCell || time > ai.repath || !ai.path) { ai.path = findPath(b.pos.x, b.pos.z, goal.x, goal.z, b.fly); ai.pi = 0; ai.goalCell = gc; ai.repath = time + .8 + Math.random() * .6; }
      if (ai.path) while (ai.pi + 1 < ai.path.length && walkClear(b, ai.path[ai.pi + 1])) ai.pi++;
    } else { ai.path = null; ai.goalCell = -1; }
  }
  function botUpdate(b, dt) {
    const ai = b.ai; ai.thinkT -= dt; ai.react -= dt; ai.coverT -= dt; ai.coverCd -= dt; ai.settle = Math.max(0, ai.settle - dt * 1.5);
    if (ai.thinkT <= 0) { ai.thinkT = .2 + Math.random() * .08; think(b); }
    const t = ai.target && ai.target.alive ? ai.target : null; let mx = 0, mz = 0;
    if (!b.static) {
      if (ai.path && ai.pi < ai.path.length) { const wp = ai.path[ai.pi], dx = wp.x - b.pos.x, dz = wp.z - b.pos.z, d = Math.hypot(dx, dz); if (d < .5) ai.pi++; else { mx = dx / d; mz = dz / d; } }
      else if (t && b.kind !== 'vip') { const dx = t.pos.x - b.pos.x, dz = t.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1, tx = dx / d, tz = dz / d;
        ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = .7 + Math.random() * 1.4; ai.strafe = Math.random() < .2 ? 0 : Math.random() < .5 ? -1 : 1; }
        mx = -tz * ai.strafe * .7; mz = tx * ai.strafe * .7; if (d < b.weapons[b.cur].def.pref * .5) { mx -= tx * .7; mz -= tz * .7; }
        if (solidAt(cellOf(b.pos.x + mx * 1.4), cellOf(b.pos.z + mz * 1.4), b.fly)) { ai.strafe = -ai.strafe; mx = mz = 0; } }
      const sp = b.K.speed * (1 + .2 * b.rage), k = Math.min(1, 8 * dt);
      b.vel.x += (mx * sp - b.vel.x) * k; b.vel.z += (mz * sp - b.vel.z) * k; b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; collide(b.pos, b.r, b.fly);
      if (mx || mz) { ai.stuckT += dt; if (ai.stuckT > 1) { if (Math.hypot(b.pos.x - ai.sx, b.pos.z - ai.sz) < .4) { ai.goalCell = -1; ai.repath = 0; b.pos.x += Math.random() - .5; b.pos.z += Math.random() - .5; collide(b.pos, b.r, b.fly); } ai.sx = b.pos.x; ai.sz = b.pos.z; ai.stuckT = 0; } }
      if (b.fly) b.pos.y = 2.1 + Math.sin(time * 2.3 + b.id) * .22;
    }
    let wy = b.yaw, wp = 0;
    if (t) { const dx = t.pos.x - b.pos.x, dz = t.pos.z - b.pos.z; wy = Math.atan2(-dx, -dz); wp = Math.atan2(t.pos.y + t.aimY - b.pos.y - b.eye, Math.hypot(dx, dz)); }
    else if (ai.hint && ai.hint.alive && !ai.path && !b.static) wy = Math.atan2(-(ai.hint.pos.x - b.pos.x), -(ai.hint.pos.z - b.pos.z));
    else if (Math.abs(b.vel.x) + Math.abs(b.vel.z) > .5) wy = Math.atan2(-b.vel.x, -b.vel.z);
    let dy = wy - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += clamp(dy, -7 * dt, 7 * dt); b.pitch += (wp - b.pitch) * Math.min(1, 10 * dt);
    if (!b.weapons.length) return;
    let held = false;
    if (t && ai.react <= 0 && Math.abs(dy) < .3) { ai.burstT -= dt; if (ai.burstT <= 0) { ai.firing = !ai.firing; ai.burstT = ai.firing ? .35 + Math.random() * .7 : .2 + Math.random() * (b.team === 1 ? 1 - .5 * dlev : .5); } held = ai.firing; }
    updateWeapon(b, dt, held, held);
  }

  // ------------------------------------------------------------ mission script
  function spawnWave(kinds) { for (const k of kinds) spawnFoe(k); }
  function nextStage() {
    if (stage) say(stage.done);
    stage = def.stages[++stageI]; exitRing.visible = false; reachAt = null;
    if (!stage) return finish(true);
    st = { wave: 0, timer: stage.timer || stage.time || 0, spawnT: 2.5, phase: 0, n: 0, pi: 0 };
    if (stage.t === 'reach') { const pr = stage.at && L.props.find(p => p.kind === stage.at), e = pr || L.exit; reachAt = { x: cx(e.x) + (pr ? -3 : 0), z: cx(e.y) }; exitRing.position.set(reachAt.x, .1, reachAt.z); exitRing.visible = true; }
    if (stage.t === 'boss') { el.boss.style.display = 'block'; el.bossN.textContent = 'ARCHON DRAVAK SOOL'; }
    log('stage', stageI, stage.t, stage.text);
  }
  function useConsole(c) {
    c.used = true; c.mat.color.set(0x40ffc0); sfx('use'); const n = world.consoles.filter(o => o.used && o.tag === stage.tag).length;
    if (stage.each) say([stage.each[n - 1]]);
    if (stage.reinforce) spawnWave(stage.reinforce);
    if (stage.free) { const a = mkActor('officer', 0, c.wx, c.wz, stage.free[n - 1], 'follow'); collide(a.pos, a.r + .3, false); fx.burst(v1.set(a.pos.x, 1, a.pos.z), 16, 0x7fe8ff, 3, .5); }
    log('console used', c.label, n);
  }
  function missionTick(dt) {
    if (failT > 0) { failT -= dt; if (failT <= 0) finish(false, failWhy); return; }
    if (skirmish) { objText = `Team deathmatch — first to <em>${scoreLimit}</em>`; if (score[0] >= scoreLimit || score[1] >= scoreLimit) finish(score[0] >= scoreLimit); return; }
    if (!stage) return;
    let foes = 0; for (const a of actors) if (a.alive && a.team === 1 && !a.static) foes++;
    let extra = '';
    switch (stage.t) {
      case 'kill': extra = `${foes} hostiles`; if (!foes) nextStage(); break;
      case 'waves': extra = `wave ${Math.max(1, st.wave)}/${stage.waves.length} · ${foes} hostiles`;
        if (!foes) { if (st.wave >= stage.waves.length) nextStage(); else if ((st.spawnT -= dt) <= 0) { spawnWave(stage.waves[st.wave]); if (stage.each) say([stage.each[st.wave]]); st.wave++; st.spawnT = 3; } } break;
      case 'hold': st.timer -= dt; extra = `${Math.max(0, Math.ceil(st.timer))}s`;
        if ((st.spawnT -= dt) <= 0 && foes < stage.cap) { for (let i = 0; i < 3; i++) spawnFoe(stage.pool[st.pi++ % stage.pool.length]); st.spawnT = 7; }
        if (st.timer <= 0) nextStage(); break;
      case 'use': { const all = world.consoles.filter(c => c.tag === stage.tag), n = all.filter(c => c.used).length; if (all.length > 1) extra = `${n}/${all.length}`; if (n === all.length) nextStage(); break; }
      case 'destroy': { let n = 0, tot = 0; for (const a of actors) if (a.kind === 'core') { tot++; if (!a.alive) n++; } extra = `${n}/${tot}`; if (n > st.n) { st.n = n; if (stage.each) say([stage.each[n - 1]]); } if (n === tot) nextStage(); break; }
      case 'reach': if (stage.timer) { st.timer -= dt; extra = `${Math.max(0, Math.ceil(st.timer))}s`; if (st.timer <= 0) { finish(false, 'You did not make it out in time.'); return; } }
        if (P.alive && Math.hypot(P.pos.x - reachAt.x, P.pos.z - reachAt.z) < 2.4) nextStage(); break;
      case 'boss': { const b = actors.find(a => a.kind === 'archon'); el.bossI.style.width = Math.max(0, b.hp / b.maxHp * 100) + '%';
        const ph = stage.phases[st.phase]; if (ph && b.alive && b.hp / b.maxHp <= ph.at) { st.phase++; b.rage = st.phase; b.shield = b.maxShield; spawnWave(ph.adds); say(ph.say); fx.explode(v1.set(b.pos.x, 1.5, b.pos.z), 3, 0xffc040); shake = 1.2; log('boss phase', st.phase); }
        if (!b.alive) { el.boss.style.display = 'none'; nextStage(); } break; }
    }
    if (stage) { objText = esc(stage.text) + (extra ? ` — <em>${extra}</em>` : ''); el.timer.style.display = stage.timer && stage.t === 'reach' ? 'block' : 'none'; if (stage.timer) el.timer.textContent = Math.max(0, st.timer).toFixed(1); }
  }
  function interact() {
    if (nearCon) return useConsole(nearCon);
    if (nearPad) { const i = world.pads.indexOf(nearPad), t = def.pads[i]; nearPad.read = true; nearPad.mesh.material.color.set(0x3a7080); reading = true; sfx('use');
      el.padv.innerHTML = `<h3>${esc(t[0])}</h3><p>${esc(t[1])}</p><small>E — CLOSE</small>`; el.padv.style.display = 'block'; }
  }
  function closePad() { reading = false; el.padv.style.display = 'none'; }
  function findNear() {
    nearCon = nearPad = null; if (!P.alive || skirmish) return;
    if (stage && stage.t === 'use') for (const c of world.consoles) if (!c.used && c.tag === stage.tag && Math.hypot(c.wx - P.pos.x, c.wz - P.pos.z) < 3.2) nearCon = c;
    let msg = '';
    if (nearCon) { const vip = stage.vip && actors.find(a => a.kind === 'vip'); if (vip && dist(vip, P) > 9) { nearCon = null; msg = 'Wait for Dr. Thessaly'; } else msg = `<b>E</b> — ${esc(nearCon.label)}`; }
    else for (const p of world.pads) if (Math.hypot(p.wx - P.pos.x, p.wz - P.pos.z) < 2.2) { nearPad = p; msg = '<b>E</b> — Read datapad'; }
    el.prompt.innerHTML = msg; el.prompt.style.display = msg ? 'block' : 'none';
    if (auto && nearCon) useConsole(nearCon);
  }

  // ------------------------------------------------------------ setup actors
  if (skirmish) {
    const na = clamp(opts.allies | 0, 0, 8), ne = clamp(opts.enemies | 0 || 1, 1, 12);
    for (let i = 0; i < na; i++) { const s = L.spawns[0][(i + 1) % L.spawns[0].length], a = mkActor(i === 0 ? 'torv' : 'officer', 0, cx(s.x) + Math.random() * .6, cx(s.y) + Math.random() * .6, SKIRMISH_NAMES[0][i], 'hunt'); if (i % 3 === 2) { a.weapons[0] = { key: 'scatter', def: WEAPONS.scatter, mag: 6, reserve: 0 }; } }
    for (let i = 0; i < ne; i++) { const s = L.spawns[1][i % L.spawns[1].length]; mkActor(i % 5 === 3 ? 'drone' : i % 6 === 5 ? 'brute' : i % 7 === 6 ? 'warden' : 'trooper', 1, cx(s.x) + Math.random() * .6, cx(s.y) + Math.random() * .6, SKIRMISH_NAMES[1][i], 'hunt'); }
  } else {
    def.allies.forEach(([name, kind], i) => { const s = L.spawns[0][i % L.spawns[0].length]; mkActor(kind, 0, cx(s.x), cx(s.y), name, 'follow'); });
    for (const e of L.ents) { if (e.kind === 'vip') mkActor('vip', 0, cx(e.x), cx(e.y), 'Dr. Thessaly', 'follow'); else { const a = mkActor(e.kind, 1, cx(e.x), cx(e.y), null, 'guard'); a.yaw = Math.random() * 6.28; } }
    for (const p of L.props) { const m = models.actor('warden', 1, 1.14); m.group.position.set(cx(p.x), 0, cx(p.y)); m.group.rotation.y = Math.PI / 2; scene.add(m.group); }
    say(def.intro);
  }
  for (const p of L.pickups) addPickup(p.type, cx(p.x), cx(p.y));
  P.yaw = (() => { const g = findPath(P.pos.x, P.pos.z, cx(W / 2), cx(H / 2), false); const w = g && g[Math.min(2, g.length - 1)]; return w ? Math.atan2(-(w.x - P.pos.x), -(w.z - P.pos.z)) : 0; })();
  const mapImg = (() => { const k = 5, c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = L.t[x + y * W]; if (t === VOID) continue; g.fillStyle = t === FLOOR ? 'rgba(255,255,255,.14)' : t === DOOR ? 'rgba(255,255,255,.3)' : t === CRATE || t === CONSOLE ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.5)'; g.fillRect(x * k, y * k, k, k); }
    return c; })();

  // ------------------------------------------------------------ per-frame sim
  function updatePlayer(dt) {
    const a = P;
    if (!a.alive) { a.deadT += dt; a.eye += (.35 - a.eye) * Math.min(1, 4 * dt); if (skirmish && (a.respawnT -= dt) <= 0) { respawn(a); a.eye = 1.62; } return; }
    if (auto) { if (!opts.idle) botUpdate(a, dt); a.crouch = false; } // opts.idle: debug, leaves the player standing (screenshots)
    else {
      let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); const l = Math.hypot(f, s) || 1; f /= l; s /= l;
      a.crouch = !!(keys.KeyC || keys.ControlLeft);
      const sprint = !!keys.ShiftLeft && f > 0 && !a.crouch && !aiming, sp = a.crouch ? 2.6 : sprint ? 7.6 : aiming ? 3.4 : 5, sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
      const k = Math.min(1, (onGround ? 12 : 2.5) * dt); a.vel.x += ((-sy * f + cy * s) * sp - a.vel.x) * k; a.vel.z += ((-cy * f - sy * s) * sp - a.vel.z) * k;
      if (onGround && keys.Space) { a.vel.y = 6.4; onGround = false; sfx('jump'); }
      a.vel.y -= 20 * dt; a.pos.y += a.vel.y * dt;
      if (a.pos.y <= 0) { if (!onGround) { if (a.vel.y < -5) shake += .3; sfx('step', null, .8); } a.pos.y = 0; a.vel.y = 0; onGround = true; }
      a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; collide(a.pos, a.r, false);
      updateWeapon(a, dt, mouse0 && !sprint, pressed && !sprint); pressed = false;
      const sp2 = Math.hypot(a.vel.x, a.vel.z); if (onGround) { bob += sp2 * dt * 1.9; stepD += sp2 * dt; if (stepD > 2.3) { stepD = 0; sfx('step', null, a.crouch ? .25 : .55); } }
    }
    const eT = a.crouch ? 1.05 : 1.62; a.eye += (eT - a.eye) * Math.min(1, 12 * dt); a.headY = a.eye + .08; a.bodyHi = a.eye - .1; a.aimY = a.eye - .45;
    if (lowerT > 0) { lowerT -= dt; if (lowerT <= 0 && pendingW >= 0) { a.cur = pendingW; pendingW = -1; } }
    for (const p of pickups) { if (!p.on || Math.hypot(p.x - a.pos.x, p.z - a.pos.z) > 1.3) continue;
      if (p.type === 'health') { if (a.hp >= a.maxHp) continue; a.hp = Math.min(a.maxHp, a.hp + 45); }
      else { let any = false; for (const w of a.weapons) { const cap = w.def.reserve * 1.5; if (w.key !== 'sidearm' && w.reserve < cap) { w.reserve = Math.min(cap, w.reserve + Math.ceil(w.def.mag * 1.5)); any = true; } } if (!any) continue; }
      p.on = false; p.mesh.visible = false; p.t = skirmish ? 20 : 1e9; sfx('pickup'); }
  }
  function animate(a, dt) {
    const m = a.model; if (!m) return; const ease = (o, t, r = 7) => { o.rotation.x += (t - o.rotation.x) * Math.min(1, r * dt); };
    if (!a.alive) { a.deadT += dt;
      if (a.fly) { a.vel.y -= 12 * dt; a.pos.y = Math.max(.3, a.pos.y + a.vel.y * dt); m.group.rotation.z += dt * 5; m.group.position.copy(a.pos); if (m.blob) m.blob.visible = false; }
      else if (m.upper) { // crumple: knees buckle, torso folds, body tips over backwards with a slight twist
        const f = Math.min(1, a.deadT / .6), e = f * f, side = a.id % 2 ? 1 : -1; m.group.rotation.x = e * 1.42; m.group.rotation.z = e * .3 * side;
        m.group.position.set(a.pos.x, .16 * e * a.sc - Math.max(0, a.deadT - 5) * .3, a.pos.z);
        ease(m.legL, -.55); ease(m.legR, .25); ease(m.shinL, -1.1); ease(m.shinR, -.45); ease(m.upper, -.3); ease(m.head, .4); m.upper.rotation.y += (side * .35 - m.upper.rotation.y) * Math.min(1, 5 * dt); }
      if (a.deadT > 7 && !skirmish) m.group.visible = false;
      if (m.flash) m.flash.visible = false; return; }
    m.group.position.copy(a.pos); m.group.rotation.set(0, a.yaw, 0);
    if (m.legL) {
      const sp = Math.hypot(a.vel.x, a.vel.z), k = Math.min(1, sp / 3), fx_ = -Math.sin(a.yaw), fz_ = -Math.cos(a.yaw);
      const fwd = sp > .2 ? (a.vel.x * fx_ + a.vel.z * fz_) / sp : 1, side = sp > .2 ? (a.vel.x * -fz_ + a.vel.z * fx_) / sp : 0, dir = fwd < -.3 ? -1 : 1, st = Math.max(.45, Math.abs(fwd));
      a.walk += sp * dt * 2.5 / a.sc; const w = a.walk, br = Math.sin(time * 1.7 + a.id) * .012;
      m.legL.rotation.x = Math.sin(w) * k * .78 * dir * st; m.legR.rotation.x = -Math.sin(w) * k * .78 * dir * st; m.legL.rotation.z = m.legR.rotation.z = -side * k * .16;
      m.shinL.rotation.x = -Math.max(0, Math.sin(w + 1.25 * dir)) * k * 1.05 - .04; m.shinR.rotation.x = -Math.max(0, Math.sin(w + Math.PI + 1.25 * dir)) * k * 1.05 - .04;
      m.group.rotation.z = side * k * .05;
      m.upper.rotation.set(a.pitch * .72 - a.flinch * .3 + k * .07 * dir + br, Math.sin(w) * .07 * k + a.flinch * .22 * (a.id % 2 ? 1 : -1), 0); m.upper.position.y = .95 + Math.abs(Math.cos(w)) * .04 * k + br;
      m.head.rotation.set(a.pitch * .28 - br * 2, -Math.sin(w) * .05 * k, 0);
    } else if (m.upper) { m.upper.rotation.x = a.pitch + Math.hypot(a.vel.x, a.vel.z) * -.035; m.upper.rotation.z = -a.flinch * .5 + Math.sin(time * 1.7 + a.id) * .08; if (m.blob) m.blob.position.y = .03 - a.pos.y; }
    if (m.glowMat) m.glowMat.color.setHSL(.8, 1, .5 + .2 * Math.sin(time * 5 + a.id) + (1 - a.hp / a.maxHp) * .25).multiplyScalar(2.2);
    a.flinch = Math.max(0, a.flinch - dt * 5);
    if (m.flash) { a.flashT -= dt; m.flash.visible = a.flashT > 0; if (a.flashT > 0) m.flash.rotation.z = Math.random() * 6; }
  }
  function step(dt) {
    time += dt;
    for (const d of world.doors) d.near = false;
    for (const a of actors) { if (!a.alive || a.static) continue; for (const d of world.doors) if (!d.near && Math.abs(d.wx - a.pos.x) < 3.4 && Math.abs(d.wz - a.pos.z) < 3.4) d.near = true; }
    for (const d of world.doors) { const o = d.open; d.open = clamp(o + (d.near ? 4 : -2.5) * dt, 0, 1); if (d.open !== o) { d.mesh.position.y = WALL_H / 2 + d.open * (WALL_H - .25); if ((o === 0 || o === 1) && d.wx) sfx('door', v1.set(d.wx, 1, d.wz), .6); } }
    updatePlayer(dt);
    for (const a of actors) {
      if (a.alive) { if (!a.isPlayer) botUpdate(a, dt); if (a.maxShield && (a.shieldT -= dt) <= 0 && a.shield < a.maxShield) { if (a.isPlayer && a.shield === 0) sfx('recharge'); a.shield = Math.min(a.maxShield, a.shield + 28 * dt); } }
      else if (skirmish && !a.isPlayer && (a.respawnT -= dt) <= 0) respawn(a);
      animate(a, dt);
    }
    for (let i = 0; i < actors.length; i++) { const a = actors[i]; if (!a.alive) continue; // separation
      for (let j = i + 1; j < actors.length; j++) { const b = actors[j]; if (!b.alive || a.fly !== b.fly) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = a.r + b.r; if (d >= m || d < 1e-4) continue;
        const p = (m - d) / d * .5, wa = a.static ? 0 : b.static ? 2 : 1, wb = b.static ? 0 : a.static ? 2 : 1; a.pos.x -= dx * p * wa; a.pos.z -= dz * p * wa; b.pos.x += dx * p * wb; b.pos.z += dz * p * wb; } }
    updateProjs(dt);
    if (tscale < 3 && (ventT -= dt) <= 0) { ventT = .09; for (const v of world.vents) if (Math.random() < .5 && Math.abs(v.x - P.pos.x) + Math.abs(v.z - P.pos.z) < 26) fx.smoke(v.x, .12, v.z, v.nx * .5 + (Math.random() - .5) * .2, .7 + Math.random() * .4, v.nz * .5 + (Math.random() - .5) * .2, 1.5 + Math.random(), .55, .11, 0xb4bcc4); }
    for (const p of pickups) { if (p.on) { p.mesh.rotation.y += dt * 1.5; p.mesh.position.y = .9 + Math.sin(time * 2 + p.x) * .08; } else if ((p.t -= dt) <= 0 && !p.temp) { p.on = true; p.mesh.visible = true; } }
    missionTick(dt);
    if (radioQ.length && (radioT -= dt) <= 0) { const [who, text] = radioQ.shift(), d = document.createElement('div'); if (/VRAX|SOOL/.test(who)) d.className = 'foe'; d.innerHTML = `<b>${esc(who)}</b>${esc(text)}`; el.radio.append(d); radioEls.push({ d, t: time + 7 }); radioT = 3; sfx('radio'); if (radioEls.length > 3) radioEls.shift().d.remove(); }
    recoil *= Math.exp(-9 * dt); vmKick *= Math.exp(-13 * dt); shake *= Math.exp(-7 * dt); dmgFlash *= Math.exp(-2.5 * dt);
    if (auto && time > (opts.maxTime || 900)) { log('autoplay timeout', objText, 'near', nearCon && nearCon.label, 'path', P.ai.path && P.ai.path.length, 'target', P.ai.target && P.ai.target.name); finish(false, 'autoplay timeout'); }
    if (auto && time - lastLog > 10) { lastLog = time; let a0 = 0, a1 = 0; for (const a of actors) if (a.alive) a.team ? a1++ : a0++;
      log(`t=${time | 0}s pos=${P.pos.x.toFixed(1)},${P.pos.z.toFixed(1)} hp=${P.hp | 0} shots=${shots} hits=${hits} kills=${P.kills} alive ${a0}v${a1} stage=${stageI} score=${score}`); }
  }
  function hud() {
    const w = P.weapons[P.cur];
    el.sh.style.width = P.shield / P.maxShield * 100 + '%'; el.hp.style.width = Math.max(0, P.hp) / P.maxHp * 100 + '%'; el.hpB.classList.toggle('lo', P.hp < 35);
    el.shn.textContent = P.shield | 0; el.hpn.textContent = Math.max(0, P.hp) | 0; el.am.style.width = w.mag / w.def.mag * 100 + '%';
    el.ammoN.innerHTML = P.reloadT > 0 ? '<small>RELOAD</small>' : `${w.mag}<small> / ${w.key === 'sidearm' ? '∞' : w.reserve}</small>`; el.ammoW.textContent = w.def.name;
    el.slots.innerHTML = P.weapons.map((x, i) => `<i class="${i === P.cur ? 'on' : ''}${x.mag + x.reserve === 0 ? ' mt' : ''}">${i + 1}</i>`).join('');
    el.obj.innerHTML = objText;
    if (skirmish) el.score.innerHTML = `<span class="a">${score[0]} <small>CONCORD</small></span><span class="b"><small>DOMINION</small> ${score[1]}</span>`;
    while (radioEls.length && radioEls[0].t < time) radioEls.shift().d.remove(); while (feedEls.length && feedEls[0].t < time) feedEls.shift().d.remove();
    if (el.sb.style.display === 'block') fillSB();
    findNear();
  }
  function fillSB() {
    const row = a => `<tr class="${a === P ? 'me' : ''}"><td class="c${a.team}">${esc(a.name)}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.alive ? '' : '✕'}</td></tr>`;
    const tm = t => actors.filter(a => a.team === t && !a.static).sort((a, b) => b.kills - a.kills).map(row).join('');
    el.sb.innerHTML = `<table><tr><th>${skirmish ? `CONCORD — ${score[0]}` : 'CONCORD'}</th><th>KILLS</th><th>DEATHS</th><th></th></tr>${tm(0)}<tr><th>${skirmish ? `DOMINION — ${score[1]}` : 'DOMINION'}</th><th></th><th></th><th></th></tr>${tm(1)}</table>`;
  }
  function drawMap() {
    const g = mapCtx, k = 5 / CELL; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 180, 180); g.fillStyle = 'rgba(8,8,8,.6)'; g.fillRect(0, 0, 180, 180);
    g.translate(90, 90); g.rotate(P.yaw); g.translate(-P.pos.x * k, -P.pos.z * k); g.drawImage(mapImg, 0, 0);
    const dot = (x, z, c, r = 3) => { g.fillStyle = c; g.beginPath(); g.arc(x * k, z * k, r, 0, 7); g.fill(); };
    if (stage && stage.t === 'use') for (const c of world.consoles) if (!c.used && c.tag === stage.tag) dot(c.wx, c.wz, '#ff5a1f', 4.5);
    if (reachAt) dot(reachAt.x, reachAt.z, '#ff5a1f', 5);
    for (const p of world.pads) if (!p.read) dot(p.wx, p.wz, '#8a8a8a', 2);
    for (const a of actors) { if (!a.alive || a === P) continue; if (a.team === 0) dot(a.pos.x, a.pos.z, '#ffffff'); else if (a.kind === 'core') dot(a.pos.x, a.pos.z, '#ff5a1f', 4.5); else if (dist(a, P) < 26) dot(a.pos.x, a.pos.z, '#ff3b30'); }
    g.setTransform(1, 0, 0, 1, 90, 90); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.fill();
  }
  function render(dt) {
    const sh = shake * .035, w = P.weapons[P.cur], bobK = Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5) * (onGround ? 1 : 0);
    camera.position.set(P.pos.x + (Math.random() - .5) * sh, P.pos.y + P.eye + Math.sin(bob * 2) * .035 * bobK + (Math.random() - .5) * sh, P.pos.z + (Math.random() - .5) * sh);
    camera.rotation.set(P.pitch + recoil * .012 + (Math.random() - .5) * sh * .4, P.yaw, P.alive ? Math.sin(bob) * .004 * bobK : Math.min(.9, P.deadT * 1.5));
    const zoom = aiming && P.alive ? (w.key === 'lance' ? 26 : 52) : 75 + (keys.ShiftLeft && bobK > .9 ? 5 : 0); if (Math.abs(camera.fov - zoom) > .1) { camera.fov += (zoom - camera.fov) * Math.min(1, 14 * dt); camera.updateProjectionMatrix(); fx.setScale(renderer.domElement.height, camera.fov); }
    world.sky.mesh.position.copy(camera.position);
    fxLight.intensity *= Math.exp(-22 * dt); vmFlash.intensity *= Math.exp(-30 * dt);
    // viewmodel
    swayX *= Math.exp(-10 * dt); swayY *= Math.exp(-10 * dt);
    for (const k of ARSENAL) vms[k].group.visible = false;
    const vm = vms[w.key], rp = P.reloadT > 0 ? Math.sin((1 - P.reloadT / w.def.reload) * Math.PI) : 0, low = Math.max(lowerT > 0 || pendingW >= 0 ? 1 : Math.max(0, P.switchT / .23 - .0), rp * .8), ads = aiming ? 1 : 0;
    vm.group.visible = P.alive && !(aiming && w.key === 'lance');
    vm.group.position.set(.23 - ads * .14 + swayX + Math.cos(bob) * .012 * bobK, -.23 + ads * .05 + swayY - Math.abs(Math.sin(bob)) * .014 * bobK - Math.min(1, low) * .3 + (P.vel.y * -.004), -.6 + vmKick * .05 + (P.charge > 0 ? (Math.random() - .5) * .006 : 0));
    vm.group.rotation.set(vmKick * .09 - Math.min(1, low) * .7 - swayY * 2, swayX * -3 + ads * .0, rp * .45 + swayX * -2);
    if (P.flashT > 0) P.flashT -= dt; else vm.flash.visible = false;
    vm.glowMat.color.setHex(0x58e0ff).multiplyScalar(w.key === 'lance' ? 1.5 + P.charge / w.def.charge * 7 : w.mag ? 2 : .25);
    updateLights();
    if (post && q.post) post.render(dt, time); else { renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(vmScene, vmCam); }
    // crosshair / overlays
    const spread = w.def.spread + P.heat + Math.hypot(P.vel.x, P.vel.z) * .22 + (onGround ? 0 : 2);
    el.x.style.setProperty('--g', (4 + spread * (aiming ? 2 : 4.5)) + 'px'); el.x.style.opacity = P.alive && !(aiming && w.key !== 'lance') ? 1 : 0;
    el.vig.style.opacity = Math.min(1, dmgFlash + (P.hp < 35 && P.alive ? .35 + .15 * Math.sin(time * 6) : 0));
    el.chg.style.display = P.charge > 0 ? 'block' : 'none'; if (P.charge > 0) el.chgI.style.width = P.charge / w.def.charge * 100 + '%';
  }
  // headless test runs (virtual time) starve rAF, so the fast-forward debug mode ticks on a timer instead
  const nextFrame = auto && tscale > 1 ? fn => setTimeout(() => fn(performance.now()), 16) : fn => requestAnimationFrame(fn);
  function frame(now) {
    raf = nextFrame(frame);
    const raw = (now - last) / 1000 || .016, dt = Math.min(.05, raw); last = now;
    if (state === 'play' && !paused && !raf2 && !opts.noAuto) { if (fpsWarm > 0) { fpsWarm -= raw; fpsT = fpsN = 0; } else { fpsT += raw; fpsN++; if (fpsT > 2.5) { if (fpsN / fpsT < 50) stepDown(); fpsT = fpsN = 0; } } }
    if (state === 'play' && !paused && !reading) { if (tscale > 1) for (let i = 0; i < tscale && state === 'play'; i++) step(1 / 60); else step(dt); }
    if (ended && !raf) return;
    fx.update(dt);
    if ((hudT -= dt) <= 0) { hudT = .1; hud(); } if ((mapT -= dt) <= 0) { mapT = .07; drawMap(); }
    if (!raf2) render(dt);
  }

  // ------------------------------------------------------------ flow / input
  const listeners = [], timers = []; let finished = false, raf2 = 0;
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); };
  const locked = () => document.pointerLockElement === canvas;
  function lock() { if (auto) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* unsupported */ } }
  function showOv(html, cls = '') { ov.className = 'ov ' + cls; ov.innerHTML = html; ov.style.display = 'flex'; }
  function setPaused(p) {
    if (state !== 'play') return; paused = p; mouse0 = false; for (const k in keys) keys[k] = false;
    if (p) { showOv(`<div class="card"><h5>PAUSED</h5><h1>${esc(def.name)}</h1><p class="k">WASD move · SHIFT sprint · SPACE jump · C crouch · LMB fire · RMB aim · R reload · 1-5 / wheel weapons · E interact · TAB roster</p><button data-a="resume">RESUME</button><button data-a="quit">QUIT</button><p class="k" style="border:0;margin:14px 0 0;padding:0">GRAPHICS QUALITY</p><div class="qrow">${['low', 'medium', 'high'].map(n => `<button data-q="${n}" class="${n === qName ? 'on' : ''}">${n}</button>`).join('')}</div></div>`); ov.style.cursor = 'default'; }
    else ov.style.display = 'none';
  }
  function finish(won, why) {
    if (ended) return; ended = true; state = 'end'; stage = null; if (locked()) document.exitPointerLock(); closePad();
    audio.play(won ? 'win' : 'lose', .8); const acc = shots ? Math.round(Math.min(1, hits / shots) * 100) : 0;
    log('END won=' + won, why || '', `time=${time | 0}s kills=${P.kills} shots=${shots} hits=${hits} score=${score}`);
    const body = skirmish ? `<p>${won ? 'The Concord holds the field.' : 'The Dominion takes the field.'}</p><p>CONCORD ${score[0]} — ${score[1]} DOMINION</p>` : `<p>${esc(won ? def.debrief : why || 'Mission failed.')}</p>`;
    showOv(`<div class="card"><h5>${skirmish ? 'SKIRMISH' : esc(ACTS[def.act])}</h5><h1>${won ? (skirmish ? 'VICTORY' : 'MISSION COMPLETE') : (skirmish ? 'DEFEAT' : 'MISSION FAILED')}</h1><h2>${esc(def.name)}</h2>${body}
<p class="k">KILLS ${P.kills} · DEATHS ${P.deaths} · ACCURACY ${acc}% · TIME ${Math.floor(time / 60)}:${String(time % 60 | 0).padStart(2, '0')}</p><div class="go" style="visibility:hidden">CLICK TO CONTINUE</div></div>`, won ? '' : 'bad');
    timers.push(setTimeout(() => { if (auto) return done({ won }); const g = ov.querySelector('.go'); if (g) g.style.visibility = 'visible'; ov.dataset.ready = '1'; }, auto ? 200 : 900));
  }
  function done(result) {
    if (finished) return; finished = true; ended = true; state = 'end';
    cancelAnimationFrame(raf); clearTimeout(raf); raf = 0; cancelAnimationFrame(raf2); timers.forEach(clearTimeout);
    for (const [t, ev, fn, o] of listeners) t.removeEventListener(ev, fn, o);
    if (locked()) document.exitPointerLock();
    disposeAll(scene, vmScene); if (post) post.dispose(); envRT.dispose(); key.dispose(); if (torch.dispose) torch.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* context already gone */ }
    audio.close(); root.replaceChildren(); if (window.__fps === dbg) delete window.__fps;
    log('cleanup done'); resolve(result);
  }
  function begin() { audio.resume(); state = 'play'; ov.style.display = 'none'; ov.dataset.ready = ''; lock(); if (!skirmish) nextStage(); log('begin', def.name, 'actors=' + actors.length); }

  on(ov, 'click', e => {
    const a = e.target.dataset && e.target.dataset.a;
    if (state === 'brief') return begin();
    if (state === 'end') { if (ov.dataset.ready) done({ won: ov.className.indexOf('bad') < 0 }); return; }
    if (a === 'quit') return done({ won: false, quit: true });
    const nq = e.target.dataset && e.target.dataset.q;
    if (nq && QUAL[nq]) { qName = nq; try { localStorage.setItem('sfcQuality', nq); } catch (err) { /* storage blocked */ } q = { ...QUAL[nq], res: 1 }; applyQuality(); fpsWarm = 2; return setPaused(true); }
    if (a === 'resume') { audio.resume(); if (auto) setPaused(false); else lock(); }
  });
  on(document, 'pointerlockchange', () => { if (state !== 'play' || auto) return; setPaused(!locked()); });
  on(document, 'pointerlockerror', () => { if (state === 'play' && !auto) setPaused(true); });
  on(window, 'keydown', e => {
    if (state !== 'play') return;
    if (e.code === 'Tab') { e.preventDefault(); el.sb.style.display = 'block'; fillSB(); }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') { if (reading) closePad(); else if (!locked()) { if (paused && auto) setPaused(false); else if (paused) lock(); else setPaused(true); } return; }
    if (paused) return;
    if (reading) { if (e.code === 'KeyE') closePad(); return; }
    keys[e.code] = true;
    if (/^Digit[1-5]$/.test(e.code)) switchTo(+e.code[5] - 1);
    else if (e.code === 'KeyR') reload(P); else if (e.code === 'KeyE') interact();
  });
  on(window, 'keyup', e => { keys[e.code] = false; if (e.code === 'Tab') el.sb.style.display = 'none'; });
  on(window, 'blur', () => { for (const k in keys) keys[k] = false; mouse0 = false; aiming = false; });
  on(document, 'mousemove', e => { if (!locked() || state !== 'play' || paused || reading || !P.alive) return;
    const s = .0022 * (opts.sensitivity || 1) * camera.fov / 75; P.yaw -= e.movementX * s; P.pitch = clamp(P.pitch - e.movementY * s, -1.5, 1.5);
    swayX = clamp(swayX - e.movementX * .00012, -.03, .03); swayY = clamp(swayY + e.movementY * .00012, -.03, .03); });
  on(wrap, 'mousedown', e => { if (state !== 'play' || paused) return; if (reading) return closePad(); if (!locked() && !auto) return lock();
    if (e.button === 0) { mouse0 = true; pressed = true; } else if (e.button === 2) aiming = true; });
  on(window, 'mouseup', e => { if (e.button === 0) mouse0 = false; else if (e.button === 2) aiming = false; });
  on(wrap, 'contextmenu', e => e.preventDefault());
  on(wrap, 'wheel', e => { e.preventDefault(); if (state === 'play' && !paused) { const n = P.weapons.length, cur = pendingW >= 0 ? pendingW : P.cur; switchTo((cur + (e.deltaY > 0 ? 1 : n - 1)) % n); } }, { passive: false });
  on(window, 'resize', resize);

  const dbg = { actors, P, get time() { return time; }, get stage() { return stageI; }, score, finish }; window.__fps = dbg;
  if (opts.pose) { P.pos.set(cx(opts.pose[0]), 0, cx(opts.pose[1])); P.yaw = opts.pose[2] || 0; P.pitch = opts.pose[3] || 0; } // debug: place the camera (cell x, cell y, yaw, pitch)
  applyQuality(); hud(); drawMap(); camera.position.set(P.pos.x, 1.62, P.pos.z); camera.rotation.set(0, P.yaw, 0);
  if (skirmish) showOv(`<div class="card"><h5>SKIRMISH — TEAM DEATHMATCH</h5><h1>${esc(def.name)}</h1><p>First side to ${scoreLimit} kills holds the field.</p><p class="k">WASD move · SHIFT sprint · SPACE jump · C crouch · LMB fire · RMB aim · R reload · 1-5 / wheel weapons · TAB scores · ESC pause</p><div class="go">CLICK TO DEPLOY</div></div>`);
  else { const prevW = def.index ? CAMPAIGN_DEFS[def.index - 1].weapons : 2, nw = def.weapons > prevW ? `<p class="acc">NEW ISSUE — ${esc(WEAPONS[ARSENAL[def.weapons - 1]].name)}</p>` : '';
    showOv(`<div class="card"><h5>${esc(ACTS[def.act])} · MISSION ${def.index + 1} OF ${CAMPAIGN_DEFS.length}</h5><h1>${esc(def.name)}</h1><h2>${esc(def.place)}</h2><p>${esc(def.brief)}</p>${nw}
<p class="k">WASD move · SHIFT sprint · SPACE jump · C crouch · LMB fire · RMB aim · R reload · 1-5 / wheel weapons · E interact / read · TAB roster · ESC pause</p><div class="go">CLICK TO DEPLOY</div></div>`); }
  raf = nextFrame(frame);
  if (auto && tscale > 1) { const rr = () => { if (!finished) { render(.016); raf2 = requestAnimationFrame(rr); } }; raf2 = requestAnimationFrame(rr); } // lets a headless screenshot see the timer-driven sim
  if (auto) begin();
}
