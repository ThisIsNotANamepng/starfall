// Starfall — first-person module. Contract: CAMPAIGN, MAPS, start(root, opts).
// Debug hook: opts.autoplay (or ?bot in the URL) lets an AI drive the player; opts.timeScale runs N sim steps per frame; opts.god = invulnerable.
import { touchWanted, touchControls } from './fps-touch.js';
import * as THREE from 'three';
import { ACTS } from './lore.js';
import { CELL, WALL_H, CRATE_H, VOID, FLOOR, CRATE, DOOR, CONSOLE, CAMPAIGN_DEFS, MAP_DEFS, RANGE_DEF, buildLevel } from './fps-levels.js';
import { buildWorld, makeEnv, disposeAll } from './fps-world.js';
import { skyShow } from './fps-sky.js';
import { makeModels, TEAM_COL } from './fps-models.js';
import { makeFx } from './fps-fx.js';
import { makeVmRig } from './fps-vmrig.js';
import { makePost, TM_TYPE } from './fps-post.js';
import { createAudio } from './fps-audio.js';
import { showLoading, paint } from './loading.js';
import { uiSlider, bindUiSlider, uiScale } from './text-scale.js';
import { net } from './net.js';
import { hostNet, clientNet } from './fps-net.js';
import { splitAssign, grenadeTopUp } from './fps-squad.js';
import { SHIELD, SHIELD_STAGES, SHIELD_SKIRMISH, SHIELD_RESPAWN, mkShield, shieldHit, behindShield } from './fps-shield.js';
import { WEAPONS, ARSENAL, GRENADES, KINDS, UNLOCK, unlockedAt, damageParts, isRobot, headMult, stunFor, repairRate, ROBOT } from './fps-arsenal.js';

export const CAMPAIGN = CAMPAIGN_DEFS.map(m => ({ name: m.name, brief: m.brief, act: m.act, place: m.place }));
export const MAPS = MAP_DEFS.map(m => ({ id: m.id, name: m.name }));
export function start(root, opts = {}) {
  return new Promise((resolve, reject) => { const res = {}; run(root, { ...opts }, resolve, res).catch(e => { try { res.free?.(); } catch (e2) { /* best effort */ } root.replaceChildren(); reject(e); }); }); // res.free = what run() has built so far (renderer, audio, listeners), freed when run() throws
}

// skirmish Vharek mix: troopers, drones/mites, brutes, wardens, plus the newer kinds at low frequency
const SK_FOES = ['trooper', 'trooper', 'drone', 'trooper', 'brute', 'trooper', 'trooper', 'sniper', 'warden', 'breacher', 'bulwark', 'walker'];
export const SK_KINDS = [...new Set(SK_FOES)].map(id => ({ id, name: KINDS[id].label, robot: !!KINDS[id].machine })); // skirmish menu: enemy types to pick from
const SKIRMISH_NAMES = [['Sgt. Torv', 'Ens. Ilyan', 'Cpl. Hadd', 'Crew. Oran', 'Crew. Sethe', 'Ens. Mirov', 'PO Quill', 'Cpl. Denholm'], ['Krath', 'Vorzag', 'Dhurn', 'Sketh', 'Morvak', 'Ghazr', 'Ulvek', 'Tharn', 'Brokk', 'Zhev', 'Ragan', 'Yurth']];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
import { esc } from './util.js';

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
.sfc .x.ads i{opacity:0}.sfc .x.ads b{left:-2px;top:-2px;width:5px;height:5px;border-radius:50%;background:#ff5a1f;box-shadow:0 0 0 1px rgba(0,0,0,.7)}
.sfc .hm{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px;opacity:0;--c:#fff;background:linear-gradient(45deg,transparent 47%,var(--c) 47%,var(--c) 53%,transparent 53%),linear-gradient(-45deg,transparent 47%,var(--c) 47%,var(--c) 53%,transparent 53%);-webkit-mask:radial-gradient(circle,transparent 5px,#000 6px);mask:radial-gradient(circle,transparent 5px,#000 6px)}
.sfc .hm.on{animation:sfchm .25s ease-out}.sfc .hm.hd{--c:#ff5a1f;width:30px;height:30px;margin:-15px;transform:rotate(45deg)}.sfc .hm.ar{--c:#8a8a8a;width:16px;height:16px;margin:-8px}.sfc .pk{position:absolute;left:50%;top:70%;transform:translateX(-50%);font-size:13px;letter-spacing:.18em;text-transform:uppercase;opacity:0;pointer-events:none}.sfc .pk.on{animation:sfcpk 1.4s ease-out}@keyframes sfcpk{0%{opacity:1;top:70%}70%{opacity:1}100%{opacity:0;top:66%}}.sfc .hm.kl{--c:#ff3b30;width:30px;height:30px;margin:-15px}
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
.sfc .map{position:absolute;right:20px;top:20px;width:180px;height:180px;border:1px solid rgba(255,255,255,.16);overflow:hidden}.sfc .map canvas{display:block;width:100%;height:100%}
.sfc .map.big{right:50%;top:50%;transform:translate(50%,-50%);width:min(80vh,80vw);height:min(80vh,80vw);background:rgba(8,8,8,.9);z-index:30}
.sfc .feed{position:absolute;right:20px;top:212px;text-align:right;font-size:12px;display:flex;flex-direction:column;gap:3px;align-items:flex-end}
.sfc .feed div{background:rgba(8,8,8,.6);padding:3px 10px;color:#8a8a8a}.sfc .c0{color:#f2f2f2}.sfc .c1{color:#ff3b30}
.sfc .coop{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);padding:6px 14px;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#8a8a8a}.sfc .coop:empty{display:none}
.sfc .vit{position:absolute;left:20px;bottom:20px;width:260px;padding:10px 14px}
.sfc .vit .r{display:flex;justify-content:space-between;align-items:baseline;margin-top:6px}.sfc .vit .r:first-child{margin-top:0}.sfc .vit .r b{font-weight:400;font-size:15px}
.sfc .bar{height:2px;background:rgba(255,255,255,.16);margin-top:4px}.sfc .bar i{display:block;height:100%;background:#f2f2f2;transition:width .12s}.sfc .hp.lo i{background:#ff3b30}.sfc .vit .shr,.sfc .shb{display:none}.sfc .vit.cov .shr{display:flex}.sfc .vit.cov .shb{display:block}.sfc .shb i{background:#ff5a1f}.sfc .sh i{background:#8a8a8a}
.sfc .ammo{position:absolute;right:20px;bottom:20px;text-align:right;padding:12px 16px;width:270px}.sfc .slots{flex-wrap:nowrap}.sfc .ammo .n{font-size:56px;line-height:1.05;margin:2px 0 8px}.sfc .ammo .n small{font-size:18px;color:#8a8a8a}
.sfc .ammo .mag{display:flex;gap:2px;height:8px}.sfc .ammo .mag i{flex:1;background:rgba(255,255,255,.16)}.sfc .ammo .mag i.on{background:#f2f2f2}.sfc .ammo .bar{margin:6px 0 0}.sfc .ammo .bar i{background:#8a8a8a}
.sfc .ammo.lo .n{color:#ff5a1f}.sfc .ammo.lo .mag i.on,.sfc .ammo.lo .bar i{background:#ff5a1f}.sfc .ammo.mt .n{color:#ff3b30}.sfc .ammo.mt .mag i,.sfc .ammo.mt .bar i{background:#ff3b30;opacity:.45}.sfc .slots{display:flex;gap:4px;justify-content:flex-end;margin-top:10px}.sfc .gear{font-size:10px;letter-spacing:.16em;line-height:1.6;text-transform:uppercase;color:#8a8a8a;margin-top:8px}.sfc .gear:empty{display:none}
.sfc .slots i{font-style:normal;font-size:11px;padding:1px 0;flex:0 1 23px;min-width:0;text-align:center;border:1px solid rgba(255,255,255,.16);color:#8a8a8a}.sfc .slots i.on{border-color:#ff5a1f;color:#f2f2f2}.sfc .slots i.mt{color:#ff3b30}
.sfc .sqm{position:absolute;transform:translate(-50%,-100%);min-width:16px;text-align:center;font-size:11px;line-height:16px;color:#f2f2f2;background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.3);pointer-events:none}.sfc .sqm.on{color:#ff5a1f;border-color:#ff5a1f}.sfc .sqm.sel{color:#080808;background:#ff5a1f;border-color:#ff5a1f}.sfc .dmgc{position:absolute;transform:translate(-50%,-100%);font-size:26px;line-height:30px;color:#f2f2f2;background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.16);padding:2px 12px 4px;text-align:center;pointer-events:none}.sfc .dmgc small{display:block;font-size:11px;line-height:14px;letter-spacing:.14em;color:#ff5a1f}
.sfc .prompt{position:absolute;left:50%;top:62%;transform:translateX(-50%);font-size:12px;letter-spacing:.18em;text-transform:uppercase;background:rgba(8,8,8,.6);padding:7px 16px;border:1px solid rgba(255,255,255,.16);display:none}.sfc .prompt b{color:#ff5a1f;font-weight:500}
.sfc .timer{position:absolute;left:50%;top:96px;transform:translateX(-50%);font-size:28px;color:#ff5a1f;display:none}
.sfc .sb{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:16px 22px;display:none;min-width:520px;z-index:5}
.sfc .sb table{width:100%;border-collapse:collapse;font-size:13px}.sfc .sbw{display:flex;gap:26px}.sfc .sbt h6{margin:0 0 6px;font-size:11px;font-weight:500;letter-spacing:.18em;display:flex;justify-content:space-between;gap:12px}.sfc .sbt h6 span{color:#8a8a8a}.sfc .sbg{display:grid;grid-auto-flow:column;grid-auto-columns:170px;column-gap:18px}.sfc .sbg .r{display:grid;grid-template-columns:1fr 24px 24px 10px;gap:4px;align-items:center;border-bottom:1px solid rgba(255,255,255,.06);white-space:nowrap}.sfc .sbg .r b{font-weight:400;overflow:hidden;text-overflow:ellipsis}.sfc .sbg .r i{font-style:normal;text-align:right;font-family:ui-monospace,Menlo,monospace}.sfc .sbg .r.me b{color:#ff5a1f}.sfc .sb td,.sfc .sb th{padding:4px 12px;text-align:left;border-bottom:1px solid rgba(255,255,255,.08)}.sfc .sb .me td{color:#ff5a1f}
.sfc .padv{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,80%);padding:22px 26px;display:none;background:rgba(8,8,8,.85)}
.sfc .padv h3{margin:0 0 12px;font-weight:500;letter-spacing:.24em;color:#ff5a1f;font-size:11px;text-transform:uppercase}.sfc .padv p{margin:0 0 14px;font-size:15px;line-height:1.6}.sfc .padv small{color:#8a8a8a;letter-spacing:.24em;font-size:11px}
.sfc .ov{position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(0,0,0,.72);text-align:left;cursor:pointer}
.sfc .ov .card{width:min(680px,86%);padding:32px 38px;border:1px solid rgba(255,255,255,.16);background:rgba(8,8,8,.6);backdrop-filter:blur(8px)}
.sfc .ov h5{color:#ff5a1f}.sfc .ov h1{margin:14px 0 6px;font-size:40px;font-weight:300;letter-spacing:.08em;text-transform:uppercase;color:#f2f2f2}
.sfc .ov h2{margin:0 0 18px;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#8a8a8a;font-weight:500}.sfc .ov p{font-size:15px;line-height:1.55;margin:10px 0}
.sfc .ov .k{font-size:11px;color:#8a8a8a;letter-spacing:.14em;text-transform:uppercase;border-top:1px solid rgba(255,255,255,.16);padding-top:14px;margin-top:18px;font-family:ui-monospace,Menlo,Consolas,monospace}
.sfc .ov .go{margin-top:18px;font-size:11px;letter-spacing:.3em;color:#ff5a1f;animation:sfcbl 1s infinite alternate}@keyframes sfcbl{to{opacity:.35}}
.sfc .ov table.stat{width:100%;border-collapse:collapse;font-size:12px;margin-top:12px}.sfc .ov .stat th,.sfc .ov .stat td{padding:4px 10px;text-align:right;border-bottom:1px solid rgba(255,255,255,.08);font-weight:400;font-family:ui-monospace,Menlo,Consolas,monospace}.sfc .ov .stat th{font-family:inherit;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#8a8a8a;text-align:left;font-weight:500}.sfc .ov .stat tr:first-child th:not(:first-child){text-align:right}.sfc .ov .stat .me td,.sfc .ov .stat .me th{color:#ff5a1f}.sfc .ov .stat th.c1{color:#ff3b30}
.sfc .ov .acc{color:#ff5a1f;font-size:11px;letter-spacing:.24em;text-transform:uppercase}
.sfc .ov button{display:block;width:100%;font:inherit;font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:#f2f2f2;background:transparent;border:1px solid rgba(255,255,255,.16);padding:13px 18px;margin:8px 0 0;cursor:pointer;text-align:left}.sfc .ov button:hover{border-color:#ff5a1f;color:#ff5a1f}
.sfc .ov.bad h1{color:#ff3b30}
.sfc .ov .clog{max-height:30vh;overflow:auto;font-size:13px;line-height:1.45;color:#c8c8c8;border-top:1px solid rgba(255,255,255,.16);margin-top:6px}.sfc .ov .clog div{padding:5px 0;border-bottom:1px solid rgba(255,255,255,.08)}.sfc .ov .clog b{color:#8a8a8a;font-size:10px;letter-spacing:.2em;font-weight:500;margin-right:6px}
.sfc .ov .qrow{display:flex;gap:8px}.sfc .ov .qrow button{text-align:center}.sfc .ov .qrow button.on{border-color:#ff5a1f;color:#ff5a1f}`;

async function run(root, opts, resolve, res = {}) {
  const skirmish = opts.mode === 'skirmish';
  const skFoes = SK_FOES.filter(k => !Array.isArray(opts.foes) || opts.foes.includes(k)), foes = skFoes.length ? skFoes : SK_FOES; // opts.foes = chosen enemy kinds; the trooper weighting of SK_FOES is kept
  const base = opts.testDef || (opts.range ? RANGE_DEF : skirmish ? (MAP_DEFS.find(m => m.id === opts.map) || MAP_DEFS[0]) : CAMPAIGN_DEFS[clamp(opts.level | 0, 0, CAMPAIGN_DEFS.length - 1)]);
  const vr = !skirmish && opts.variant && base.variants && base.variants[opts.variant]; // finale choice: same layout and stage mechanics, new words
  const def = vr ? { ...base, ...vr, stages: base.stages.map((s, j) => ({ ...s, ...(vr.stages && vr.stages[j]) })) } : base;
  const auto = !!opts.autoplay || /[?&]bot\b/.test(location.search), tscale = Math.max(1, opts.timeScale | 0);
  // co-op (src/fps-net.js): the host runs the whole sim and streams snapshots; a client only renders them and reports its own player. Offline = both null.
  const peer = opts.peer ?? net.peer, peers = (opts.peers ?? (opts.peer ? [opts.peer] : net.peers)).filter(p => p.role !== 'join'), isClient = !!opts.client, fast = (auto && tscale > 1) || !!opts.timerLoop;
  if (isClient && !peer) throw new Error('Not connected to a host.');
  let hostN = null, clientN = null;
  const L = opts.testLevel || buildLevel(def, skirmish), W = L.w, H = L.h;
  const dlev = skirmish ? [0, .5, 1][clamp(opts.difficulty ?? 1, 0, 2)] : clamp((def.index || 0) / Math.max(1, CAMPAIGN_DEFS.length - 1), 0, 1);
  const foeDmg = skirmish ? .45 + .55 * dlev : .3 + .3 * dlev, foeErr = skirmish ? 5 - 3.2 * dlev : 5 - 2 * dlev, foeReact = skirmish ? .7 - .45 * dlev : .6 - .25 * dlev;
  const scoreLimit = opts.scoreLimit === Infinity ? Infinity : Math.max(1, opts.scoreLimit | 0 || 20), score = [0, 0]; // Infinity = endless skirmish (quit from the pause menu)
  const log = (...a) => { if (auto || opts.debug) console.log('[fps]', ...a); };
  const QUAL = { low: { px: 1600 * 900, post: 0, ao: 0, bloom: 0, shadow: 0, lights: 0 }, medium: { px: 1600 * 900, post: 1, ao: 0, bloom: 1, shadow: 1024, lights: 2, aa: 'smaa', adapt: 1 }, high: { px: 2560 * 1440, post: 1, ao: 1, bloom: 1, shadow: 2048, lights: 3, pom: 1, aa: 'taa', adapt: 1, dof: 1 } };
  const touchOn = touchWanted(opts); // phones: stick/buttons overlay (fps-touch.js), no pointer lock, low quality by default
  let qName = opts.quality; if (!QUAL[qName]) { try { qName = localStorage.getItem('sfcQuality'); } catch (e) { /* storage blocked */ } } if (!QUAL[qName]) qName = touchOn ? 'low' : 'high';
  // loading screen: glTF humans and the photo-scan set for this theme load in parallel before anything is built (no texture pop-in)
  const setLoad = showLoading(root, def.name || (skirmish ? 'Skirmish' : 'Mission')); let nLoad = 0; const stepLoad = v => { setLoad(++nLoad / 4); return v; };
  const noMats = /[?&]mats=/.test(location.search); // test hook ?mats=… is handled inside buildWorld
  const hdriP = qName !== 'low' && !/[?&]hdri=0/.test(location.search) ? import('./fps-hdri.js').then(m => m.loadHdri(L.theme)).catch(() => null) : null; // planet themes only; resolves null for the others
  const [humans, mats] = await Promise.all([
    import('./fps-humans.js').then(m => m.loadHumans()).catch(e => { console.warn('[fps] humans unavailable:', e.message); return null; }).then(stepLoad), // any failure → procedural figures
    /[?&]scanprops=0/.test(location.search) ? stepLoad() : import('./fps-props.js').then(m => m.loadScanProps()).catch(() => null).then(stepLoad), // scanned props before buildWorld, so they get the GI patch (no late swap)
    noMats ? stepLoad() : import('./fps-materials.js').then(m => m.loadThemeMaterials(L.theme, { maxAniso: 8, disp: qName === 'high' })).catch(e => { console.warn('[fps] WARN materials:', e.message); return null; }).then(stepLoad)]); // null = procedural surfaces
  opts.humans = humans; const hdri = await hdriP; setLoad(1); await paint(+(/[?&]hold=(\d+)/.exec(location.search) || [])[1]);
  if (!/[?&]sculpt=0/.test(location.search)) { try { const S = await import('./fps-sculpt.js'); for (const k of [1, 1.2, .88]) for (const l of [0, 1]) S.bakeAlien(k, l); } catch (e) { console.warn('[fps] WARN sculpt prewarm:', e.message); } } // bake the Vharek bodies behind the loading panel (cached per page), not at the first spawn mid-fight // ?hold=<ms> keeps the panel up (screenshot hook)

  // ------------------------------------------------------------ DOM
  root.innerHTML = `<div class="sfc"><style>${CSS}</style><canvas class="v"></canvas><div class="hud"><div class="vig"></div>
<div class="x"><i></i><i></i><i></i><i></i><b></b></div><div class="hm"></div><div class="chg"><i></i></div><div class="di"><i></i></div><div class="di"><i></i></div><div class="di"><i></i></div>
<div class="obj pan"><h4>OBJECTIVE</h4><p></p></div><div class="radio"></div><div class="score"></div><div class="boss"><span></span><div><i></i></div></div><div class="timer num"></div>
<div class="map"><canvas width="180" height="180"></canvas></div><div class="feed"></div>
<div class="vit pan"><div class="r"><span class="lbl">Shield</span><b class="num shn"></b></div><div class="bar sh"><i></i></div><div class="r"><span class="lbl">Health</span><b class="num hpn"></b></div><div class="bar hp"><i></i></div><div class="r shr"><span class="lbl">Turret shield</span><b class="num shdn"></b></div><div class="bar shb"><i></i></div></div>
<div class="ammo pan"><div class="lbl w"></div><div class="n num"></div><div class="mag"></div><div class="bar am"><i></i></div><div class="slots num"></div><div class="gear num"></div></div><div class="prompt"></div><div class="pk num"></div><div class="coop pan"></div><div class="sb pan"></div><div class="padv pan"></div></div><div class="ov"></div></div>`;
  const $ = s => root.querySelector(s), wrap = $('.sfc'), canvas = $('canvas.v'), ov = $('.ov');
  const el = { x: $('.x'), hm: $('.hm'), chg: $('.chg'), chgI: $('.chg i'), vig: $('.vig'), obj: $('.obj p'), radio: $('.radio'), score: $('.score'), boss: $('.boss'), bossI: $('.boss i'), bossN: $('.boss span'), timer: $('.timer'),
    feed: $('.feed'), sh: $('.sh i'), hp: $('.hp i'), hpB: $('.hp'), vit: $('.vit'), shdn: $('.shdn'), shb: $('.shb i'), shn: $('.shn'), hpn: $('.hpn'), am: $('.am i'), mag: $('.ammo .mag'), ammoN: $('.ammo .n'), ammoW: $('.ammo .w'), slots: $('.slots'), gear: $('.gear'), prompt: $('.prompt'), pk: $('.pk'), coop: $('.coop'), sb: $('.sb'), padv: $('.padv'), di: [...root.querySelectorAll('.di')] };
  const wrapAmmo = $('.ammo'), mapCtx = $('.map canvas').getContext('2d'); let bigMap = false;
  const toggleMap = () => { bigMap = !bigMap; $('.map').classList.toggle('big', bigMap); mapCtx.canvas.width = mapCtx.canvas.height = bigMap ? 720 : 180; mapT = 0; if (bigMap) { const { S, z } = mapScale(); mcx = (S - mapImg.width * z) / 2 + P.pos.x * 5 / CELL * z; mcy = (S - mapImg.height * z) / 2 + P.pos.z * 5 / CELL * z; } };

  // ------------------------------------------------------------ renderer / scenes / quality
  // LOW = forward render only (no shadows/post). MEDIUM adds shadows + bloom + lens finish. HIGH adds GTAO, bigger shadow map, up to ~1440p.
  let q = { ...QUAL[qName], res: 1 }, post = null, expoV = 1, dofW = 0; const infoOn = /[?&]info\b/.test(location.search); const tmName = (/[?&]tm=(agx|neutral|aces)/.exec(location.search) || [])[1] || 'agx'; // tmName: tone mapper behind the post chain (test hook ?tm=) // q is the live setting; the frame-time watchdog only ever lowers this copy
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); if (infoOn) renderer.info.autoReset = false; // ?info: per-frame draw calls/triangles in the t= log line
  res.free = () => { renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* gone */ } };
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.autoClear = false; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), vmScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, .08, 400), vmCam = new THREE.PerspectiveCamera(52, 1, .01, 6);
  camera.rotation.order = 'YXZ'; camera.layers.enable(1); scene.add(camera);
  const giT0 = performance.now(), world = buildWorld(L, { aniso: Math.min(8, renderer.capabilities.getMaxAnisotropy()), quality: qName, gi: qName !== 'low' && !/[?&]gi=0/.test(location.search), ...(noMats ? {} : { mats }) }), th = world.th; scene.add(world.group); if (world.gi) log(`GIBAKE ${world.gi.ms.toFixed(1)}ms bake, ${(performance.now() - giT0).toFixed(0)}ms with world build, ${world.gi.lamps} emitters, ${L.w}x${L.h}`); // scans are preloaded above (world.ready is already resolved)
  expoV = th.expo; const sky = skyShow(scene, L, th, { low: qName === 'low' }); // ambient traffic + story set-pieces outside
  scene.fog = new THREE.FogExp2(th.fog, th.fogD);
  let hdriTex = null; if (hdri && world.sky.sun && q.post) { try { hdriTex = (await import('./fps-hdri.js')).hdriTexture(hdri, world.sky.sun); } catch (e) { console.warn('[fps] WARN hdri:', e.message); } } // medium/high only; null = procedural probe
  const envRT = makeEnv(renderer, world, hdriTex); scene.environment = vmScene.environment = envRT.texture; scene.environmentIntensity = th.env; vmScene.environmentIntensity = Math.max(.45, th.env);
  const lightCol = new THREE.Color(th.light[0], th.light[1], th.light[2]); { const m = Math.max(lightCol.r, lightCol.g, lightCol.b); lightCol.multiplyScalar(1 / m); }
  const hemi = new THREE.HemisphereLight(th.hemiSky ?? (th.sky ? 0xbfd4ff : 0xffffff), th.hemiGnd ?? (th.sky ? 0x9a6a48 : 0xa8a8b4), th.hemi); scene.add(hemi);
  // key light: the only shadow caster. Sun outdoors; indoors a steep overhead light whose shadow box follows the player.
  const key = new THREE.DirectionalLight(th.keyCol ?? (th.sky ? 0xffd9b0 : lightCol), th.key), keyDir = th.sky ? world.sky.sun.clone() : new THREE.Vector3(.3, 1, .2).normalize(), keyR = th.sky ? 30 : 20;
  Object.assign(key.shadow.camera, { left: -keyR, right: keyR, top: keyR, bottom: -keyR, near: 1, far: 110 }); key.shadow.bias = -.0006; key.shadow.normalBias = .05; key.shadow.radius = 2.5; scene.add(key, key.target);
  let torch;
  if (th.torch) { torch = new THREE.SpotLight(0xdfeeff, L.theme === 'dark' ? 120 : 190, 36, .5, .6, 1.5); torch.position.set(.2, -.1, 0); camera.add(torch); torch.target.position.set(0, 0, -1); camera.add(torch.target); }
  else { torch = new THREE.PointLight(0xffffff, 3, 12, 1.8); camera.add(torch); }
  const fxLight = new THREE.PointLight(0xffffff, 0, 22, 1.6); scene.add(fxLight);
  // a small pool of real point lights that hop between the ceiling fixtures nearest the player
  const fillY = WALL_H - (th.fillDrop ?? .55); // fill light height: a lower one stops the ceiling around the fixture blowing out (luna, hull)
  let fillI = 24 * th.key * (fillY / (WALL_H - .55)) ** 1.6; const fill0 = fillI, fill = [0, 1, 2].map(() => { const l = new THREE.PointLight(lightCol, 0, 14, 1.6); l.userData.f = null; scene.add(l); return l; });
  vmScene.add(new THREE.HemisphereLight(0xffffff, 0x334050, th.torch ? .35 : .7)); const vmSun = new THREE.DirectionalLight(th.sky ? 0xffd9b0 : lightCol, th.torch ? .7 : 1.5); vmSun.position.set(-.4, 1, .6); vmScene.add(vmSun);
  const vmFlash = new THREE.PointLight(TEAM_COL[0], 0, 3, 1.5); vmFlash.position.set(.2, -.1, -1); vmScene.add(vmFlash);
  const models = makeModels(opts.humans), fx = makeFx(scene), surfKind = th.style === 'sand' || th.noCeil ? 'stone' : 'metal', giTree = o => { if (world.gi) world.gi.patchTree(o.group || o); return o; }; /* actors, pickups, shields get the baked light too; what a wall hit throws up: dust and chips on stone, sparks on ship plating */
  { const ac = new THREE.Color(lightCol), am = Math.max(ac.r, ac.g, ac.b) || 1, ak = clamp(.55 + th.hemi * .35, .55, 1); fx.setAmbient(ak * (.5 + .5 * ac.r / am), ak * (.5 + .5 * ac.g / am), ak * (.5 + .5 * ac.b / am)); } /* lit smoke / dust takes the scene's light colour */
  const vmr = makeVmRig(), vms = {}; for (const k of ARSENAL) { try { vms[k] = models.viewmodel(k); } catch (e) { console.warn('[fps] WARN no viewmodel for', k, '- using rifle'); vms[k] = models.viewmodel('rifle'); } vms[k].group.visible = false; vms[k].group.scale.setScalar(.85); vmScene.add(vms[k].group); }
  const exitRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, .07, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x60ff90).multiplyScalar(2) })); exitRing.visible = false; exitRing.layers.set(1); scene.add(exitRing);
  /* the AO pass's depth texture must not be sampled before the pass has allocated it at its final size (the stale-size storage would stay attached to the resized target), so it is switched on after the first post frame and off during every resize */
  let softWant = false, softIs = false; const softOn = on => { if (on === softIs) return; softIs = on; fx.setDepth(on ? post.gtao.depthTexture : null, camera.near, camera.far); };
  function resize() {
    softOn(false);
    const w = wrap.clientWidth || innerWidth, h = wrap.clientHeight || innerHeight, s = Math.min(devicePixelRatio || 1, Math.sqrt(q.px * q.res / (w * h)));
    const pw = Math.max(2, Math.round(w * s)), ph = Math.max(2, Math.round(h * s));
    renderer.setPixelRatio(1); renderer.setSize(pw, ph, false); if (post) post.setSize(pw, ph); fx.setScale(ph, camera.fov, pw);
    camera.aspect = vmCam.aspect = w / h; camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
  }
  function applyQuality() {
    world.setQuality(q.pom ? 'high' : 'medium'); // scan parallax only while q.pom (high tier, first thing the watchdog drops)
    renderer.shadowMap.enabled = key.castShadow = q.shadow > 0;
    if (q.shadow && key.shadow.mapSize.x !== q.shadow) { key.shadow.mapSize.set(q.shadow, q.shadow); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    fill.forEach((l, i) => { l.visible = i < q.lights; });
    world.cones.visible = q.post > 0;
    if (q.post && !post) post = makePost(renderer, scene, camera, vmScene, vmCam, { tm: tmName });
    if (post) post.set(q); /* ao, bloom, aa, adapt */
    renderer.toneMapping = post && q.post ? TM_TYPE[tmName] : THREE.ACESFilmicToneMapping; setExpo(expoV); /* the post chain applies exposure itself (AgX); the low tier keeps ACES */
    fx.setQuality(q.ao ? 'high' : q.post ? 'medium' : 'low'); softWant = !!(post && q.post && q.ao); if (!softWant) softOn(false); /* soft particles (high tier) read last frame's solid depth from the AO pass */
    resize();
  }
  // watchdog: under ~50 fps drop resolution first, then AO, shadows, bloom, and finally the whole post chain
  let fpsT = 0, fpsN = 0, fpsWarm = 2;
  function setExpo(v) { expoV = v; if (post && q.post) { renderer.toneMappingExposure = 1; post.setExposure(v); } else renderer.toneMappingExposure = v; }
  function stepDown() {
    if (q.pom) q.pom = 0; else if (q.dof) q.dof = 0; else if (q.aa === 'taa') q.aa = 'smaa'; else if (q.res > .7) q.res *= .8; else if (q.ao) q.ao = 0; else if (q.shadow) q.shadow = 0; else if (q.bloom) q.bloom = 0; else if (q.post) { q.post = 0; q.lights = 0; } else return;
    log('quality step down', JSON.stringify(q)); applyQuality(); fpsWarm = 1.5;
  }
  // stage.power (0..1): ease the level's lighting toward th.lit (dark -> lit) over ~2.5 s
  let powerGoal = 0, powerV = 0;
  function stepPower(dt) {
    if (powerV === powerGoal || !th.lit) return; powerV += clamp(powerGoal - powerV, -dt / 2.5, dt / 2.5); const t = powerV, m = (a, b) => a + (b - a) * t;
    world.setPower(t); hemi.intensity = m(th.hemi, th.lit.hemi); key.intensity = m(th.key, th.lit.key); fillI = fill0 * m(1, th.lit.key / th.key); scene.environmentIntensity = m(th.env, th.lit.env); setExpo(m(th.expo, th.lit.expo)); if (post) post.resetAdapt();
  }
  function updateLights() {
    key.target.position.set(Math.round(P.pos.x), 0, Math.round(P.pos.z)); key.position.copy(key.target.position).addScaledVector(keyDir, 50);
    for (let i = 0; i < q.lights; i++) { const l = fill[i]; let f = l.userData.f, d = f ? Math.hypot(f.x - P.pos.x, f.z - P.pos.z) : 99;
      if (!f || d > 15) { let best = null, bd = 13; for (const c of world.fixtures) { if (c.used) continue; const dd = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (dd < bd) { bd = dd; best = c; } }
        if (f) f.used = false; l.userData.f = f = best; d = bd; if (f) { f.used = true; l.position.set(f.x, fillY, f.z); } }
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
    if (!fly) for (const s of shields) { // turret shields are solid (a thin oriented box): push out along the nearest face
      const dx = p.x - s.x, dz = p.z - s.z, u = dx * s.rx + dz * s.rz, f = dx * s.fx + dz * s.fz, du = u - clamp(u, -SHIELD.half, SHIELD.half), df = f - clamp(f, -SHIELD.th, SHIELD.th), d2 = du * du + df * df;
      if (d2 >= r * r) continue; let pu = 0, pf; if (d2 > 1e-8) { const d = Math.sqrt(d2); pu = du / d * (r - d); pf = df / d * (r - d); } else pf = f >= 0 ? SHIELD.th - f + r : -SHIELD.th - f - r;
      p.x += pu * s.rx + pf * s.fx; p.z += pu * s.rz + pf * s.fz; }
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
  const losO = new THREE.Vector3(), losD = new THREE.Vector3();
  const losGrid = (a, b) => losRay(a, b, false);
  function los(a, b) { return losRay(a, b, true); }
  function shieldBetween(a, b) { // an enemy turret shield's front face between a's eye and b's centre
    if (!shields.length) return null; const ox = a.pos.x, oy = a.pos.y + a.eye, oz = a.pos.z, dx = b.pos.x - ox, dy = b.pos.y + b.aimY - oy, dz = b.pos.z - oz, d = Math.hypot(dx, dy, dz) || 1;
    for (const s of shields) if (shieldHit(s, a.team, ox, oy, oz, dx / d, dy / d, dz / d, d) >= 0) return s; return null; }
  function losRay(a, b, sh) {
    if (sh && shieldBetween(a, b)) return false;
    const ox = a.pos.x, oy = a.pos.y + a.eye, oz = a.pos.z, dx = b.pos.x - ox, dy = b.pos.y + b.aimY - oy, dz = b.pos.z - oz, d = Math.hypot(dx, dy, dz);
    if(d<.01)return true;const dir=losD.set(dx/d,dy/d,dz/d);
    return (isRobot(a)||!smoke.length||smokeHit(losO.set(ox,oy,oz),dir,d)>=d-.02) && rayGrid(ox,oy,oz,dir.x,dir.y,dir.z,d)>=d-.02;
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
  const audio = createAudio(), actors = [], projs = [], pickups = [], smoke = [], keys = {}, shields = []; let shId = 1; // shields: deployable turret shields (item 21, see fps-shield.js)
  { const f = res.free; res.free = () => { f(); audio.close(); }; }
  audio.world(L, th.style); /* room acoustics: grid + wall style (src/fps-audio.js) */
  const issued = skirmish || opts.allWeapons ? [...ARSENAL, ...GRENADES] : unlockedAt(def.index || 0);
  const gInit = () => Object.fromEntries(GRENADES.map(k => [k, issued.includes(k) ? WEAPONS[k].mag : 0])), grenades = gInit();
  let grenadeI = Math.max(0, GRENADES.findIndex(k => grenades[k])), grenadeHeld = null, grenadeCook = 0, grenadeCd = 0, oxygen = 90, airMax = 90, netAir = -1 /* joiner: own air in s from the host, -1 = none */, nearAir = null, alarm = false;
  let animLod = false, stepN = 0; // big skirmish (> 60 actors, set per step): LOS cap, path budget, animation LOD, spread spawns (see CLAUDE.md)
  let state = 'brief', paused = false, reading = false, time = 0, raf = 0, last = 0, nid = 1, ended = false;
  let dummy = null, dmgEl = null; // firing range (opts.range): the target dummy and its damage counter
  let swingT = 0, mouse0 = false, pressed = false, aiming = /[?&]ads\b/.test(location.search), /* ?ads = start aiming (DoF screenshots) */ recoil = 0, vmKick = 0, shake = 0, bob = 0, swayX = 0, swayY = 0, stepD = 0, lowerT = 0, pendingW = -1, dmgFlash = 0, hudT = 0, mapT = 0, shots = 0, hits = 0, tst = [{ k: 0, hs: 0, dd: 0, dt: 0, sf: 0, ht: 0, d: 0 }, { k: 0, hs: 0, dd: 0, dt: 0, sf: 0, ht: 0, d: 0 }], lastLog = 0, failT = 0, failWhy = '', ventT = 0, cp = null; // cp = campaign checkpoint (item 20): where/with what the player respawns after dying
  let nearLimpet = null, stageI = -1, stage = null, st = {}, reachAt = null, objText = '', nearCon = null, nearPad = null;
  const radioQ = [], comms = []; let radioT = 0; const radioEls = [], feedEls = [];
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), vO = new THREE.Vector3(), vD = new THREE.Vector3(), vM = new THREE.Vector3(), vE = new THREE.Vector3();

  function sfx(name, pos, vol = 1) {
    if (pos && hostN) hostN.ev('s', name, pos.x, pos.y, pos.z, vol);
    if (tscale > 1) return;
    if (!pos) return audio.play(name, vol);
    audio.play(name, vol, null, pos); /* distance, occlusion, reverb and culling are decided in fps-audio.js */
  }
  function say(list) { if (list) for (const l of list) if (l) { radioQ.push([l[0], l[1], time]); hostN?.ev('say', l); } }
  const feedKill = (st_, sn, head, tt, tn) => feed(`<span class="c${st_}">${esc(sn)}</span> ${head ? '◎' : '▸'} <span class="c${tt}">${esc(tn)}</span>`);
  function feed(html) { const d = document.createElement('div'); d.innerHTML = html; el.feed.prepend(d); feedEls.push({ d, t: time + 6 }); if (feedEls.length > 6) feedEls.shift().d.remove(); }

  function mkActor(kind, team, x, z, name, role) {
    if (!KINDS[kind]) { console.warn('[fps] WARN unknown enemy kind', kind); kind = 'trooper'; }
    const K = KINDS[kind], sc = K.scale || 1;
    const a = { id: nid++, kind, K, team, name: name || K.label || kind, pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
      slab: K.slab || 0, slabT: 0, stunT: 0, mineT: 2, chirpT: -1, chargeRun: 0, runCd: 0, runDir: new THREE.Vector3(), hp: K.hp, maxHp: K.hp, shield: K.shield || 0, maxShield: K.shield || 0, shieldT: 0, alive: true, deadT: 0, r: K.r || .4, hitR: (K.r || .4) + .08,
      headY: 1.71 * sc, headR: .24 * sc, bodyLo: 0, bodyHi: 1.55 * sc, eye: 1.6 * sc, aimY: 1.15 * sc, sc, fly: !!K.fly, static: !!K.static,
      weapons: K.w.map(k => ({ key: k, def: WEAPONS[k], mag: WEAPONS[k].mag, reserve: WEAPONS[k].reserve || 0 })), cur: 0, fireCd: 0, reloadT: 0, switchT: 0, charge: 0, heat: 0,
      kills: 0, deaths: 0, flinch: 0, walk: 0, flashT: 0, isPlayer: false, respawnT: 0, rage: 0, crouch: false, onGround: true, aim: false, shotN: 0, st: { hs: 0, dd: 0, dt: 0, sf: 0, ht: 0 }, model: null,
      ai: { role, target: null, react: 0, path: null, pi: 0, goalCell: -1, repath: 0, strafe: 1, strafeT: 0, burstT: 0, firing: true, coverT: 0, coverCd: 0, cover: null, alert: role !== 'guard', thinkT: Math.random() * .25, stuckT: 0, sx: x, sz: z, settle: 0, hint: null } };
    if (a.fly) { a.pos.y = kind === 'mite' ? .65 : 2.1; a.headR = 0; a.bodyLo = -.42; a.bodyHi = .42; a.eye = 0; a.aimY = 0; a.hitR = kind === 'mite' ? .28 : .5; }
    if (K.static) { a.headR = 0; a.bodyHi = 2.3; a.aimY = 1.2; a.hitR = .75; a.eye = 1.2; }
    if (kind === 'walker') { a.headR = 0; a.bodyHi = 2.5; a.eye = 2; a.aimY = 1.6; }
    if (kind === 'limpet') { a.headR = 0; a.bodyHi = .35; a.aimY = a.eye = .2; a.hitR = .25; }
    if (kind === 'saboteur') sfx('cloak', a.pos, .5);
    if (kind !== 'player') { a.model = giTree(models.actor(kind, team, sc, team === 0 ? a.name : null)); a.model.group.rotation.order = 'YXZ'; a.model.group.position.copy(a.pos); scene.add(a.model.group); }
    actors.push(a); return a;
  }
  const P = mkActor('player', 0, cx(L.player.x), cx(L.player.y), 'Lt. Vale', 'auto'); P.isPlayer = true; P.eye = 1.62;
  if (isClient) { P.team = opts.team === 1 ? 1 : 0; P.name = opts.name || 'Friend'; }
  P.weapons = ARSENAL.filter(k => issued.includes(k)).map(k => ({ key: k, def: WEAPONS[k], mag: WEAPONS[k].mag, reserve: WEAPONS[k].pool === 'vharek' ? 0 : WEAPONS[k].reserve })); P.cur = Math.min(1, P.weapons.length - 1);

  function spawnFoe(kind, role = 'hunt', far = true) {
    let best = null, bs = -1e9;
    const spawnPoints = stage && stage.spawnAt ? stage.spawnAt.map(([x,y]) => ({x,y})) : L.spawns[1];
    for (const s of spawnPoints) { const d = Math.hypot(cx(s.x) - P.pos.x, cx(s.y) - P.pos.z); const sc = (far ? Math.min(d, 30) : 0) + Math.random() * 14; if (sc > bs) { bs = sc; best = s; } }
    best ||= L.exit || L.player;
    const a = mkActor(kind, 1, cx(best.x) + Math.random() - .5, cx(best.y) + Math.random() - .5, null, role);
    fx.burst(v1.set(a.pos.x, 1.2, a.pos.z), 24, 0xff5030, 5, .5); sfx('door', a.pos, .8); return a;
  }
  function pickSpawn(team) { let best = L.spawns[team][0], bs = -1;
    for (const s of L.spawns[team]) { let m = 60; for (const o of actors) if (o.alive && o.team !== team) m = Math.min(m, Math.hypot(cx(s.x) - o.pos.x, cx(s.y) - o.pos.z)); m += Math.random() * 8; if (m > bs) { bs = m; best = s; } }
    return best; }
  // big skirmishes (> 60 actors): bodies spread over reachable cells within a few metres of a spawn point instead of stacking on it
  function spreadAt(s, k) {
    for (let t = 0; t < 24 && k > 0; t++) { const r = 1 + Math.min(5, Math.sqrt(k)), x = s.x + Math.round((Math.random() * 2 - 1) * r), y = s.y + Math.round((Math.random() * 2 - 1) * r);
      if (!walkable(x, y, false)) continue; const pth = findPath(cx(s.x), cx(s.y), cx(x), cx(y), false); if (pth && pth.length <= r + 3) return { x: cx(x) + Math.random() * .6 - .3, z: cx(y) + Math.random() * .6 - .3 }; }
    return { x: cx(s.x) + Math.random() * .6, z: cx(s.y) + Math.random() * .6 };
  }
  function respawn(a) {
    const s = pickSpawn(a.team), big = animLod && !a.remote && !a.isPlayer, sp = big ? spreadAt(s, 1 + Math.random() * 12) : { x: cx(s.x), z: cx(s.y) }; a.pos.set(sp.x, a.fly ? 2.1 : 0, sp.z); a.vel.set(0, 0, 0);
    if (a.remote && a.team === 0 && P.alive) { a.pos.set(P.pos.x + Math.cos(P.yaw) * 1.4, 0, P.pos.z - Math.sin(P.yaw) * 1.4); collide(a.pos, a.r, false); } /* a friendly respawns beside the host */ a.hp = a.maxHp; a.shield = a.maxShield; a.alive = true; a.deadT = 0; a.reloadT = a.charge = a.heat = 0; if (skirmish) a.kit = 0; // a skirmish death drops the carried shield; a campaign checkpoint keeps it
    for (const [i, w] of a.weapons.entries()) { const c0 = a.remote && !skirmish && a.cp?.ammo[i]; w.mag = c0 ? c0[0] : w.def.mag; w.reserve = c0 ? c0[1] : w.def.reserve || 0; }
    a.air = airMax;
    a.slab=a.K.slab||0;a.slabT=a.stunT=0;a.chirpT=-1;a.ai.spinAt=0; a.ai.target = null; a.ai.path = null; a.ai.goalCell = -1;
    resetModel(a); a.onGround = true; if (a.isPlayer) P.pitch = 0;
    if (a.isPlayer && skirmish) Object.assign(grenades, gInit()); // skirmish: back with a full grenade belt (campaign: the checkpoint's count)
    if (a.remote) { a.net.gren = !skirmish && a.cp ? { ...a.cp.gren } : gInit(); hostN?.teleport(a); }
  }
  function resetModel(a) { a.deadT = 0; if (a.model) { const m = a.model; m.group.visible = true; m.group.rotation.set(0, a.yaw, 0); if (m.tag) m.tag.visible = true; if (m.blob) m.blob.visible = true; if (m.legL) for (const o of [m.legL, m.legR, m.shinL, m.shinR, m.upper, m.head]) o.rotation.set(0, 0, 0); } }
  // co-op: the friend's body. Same actor/weapon code as everyone else; remoteUpdate (below) feeds it the input they report. UEN weapons for both teams, real host-authoritative ammo (sent to the friend as `am`).
  let uenFriends = 0; // UEN friends in the party: campaign foes hit harder per extra one (dmgScale)
  function mkRemote(team, name) {
    const a = mkActor(team ? 'trooper' : 'officer', team, 0, 0, name || (team ? 'Dominion Friend' : 'Ens. Friend'), 'remote');
    Object.assign(a, { K: KINDS.player, remote: true, hp: 100, maxHp: 100, shield: 100, maxShield: 100, eye: 1.62, yaw: P.yaw,
      weapons: ARSENAL.filter(k => issued.includes(k)).map(k => ({ key: k, def: WEAPONS[k], mag: WEAPONS[k].mag, reserve: WEAPONS[k].reserve })) }); a.cur = Math.min(1, a.weapons.length - 1);
    a.net = { n: 0, rs: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: P.yaw, pitch: 0, crouch: false, aim: false, fire: false, pc: 0, rc: 0, gc: 0, gi: 0, uc: 0, fc: 0, fc0: 0, slot: a.cur, pressT: 0, gren: gInit(), rc0: 0, gc0: 0, uc0: 0 };
    respawn(a); a.net.x = a.pos.x; a.net.y = a.pos.y; a.net.z = a.pos.z;
    if (!team) uenFriends++; if (skirmish) { const b = actors.findLast(o => o.team === team && !o.isPlayer && !o.remote); a.tookBot = !!b; a.tookKind = b?.kind; if (b) dropRemote(b); } // skirmish: a friend takes a CPU slot of their side
    return a;
  }
  function freeModel(a) { const g = a.model.group; g.visible = false; scene.remove(g); const t = a.model.tag; if (t) { t.material.map?.dispose(); t.material.dispose(); } g.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); } // frees only what this body owns (name tag, per-actor skeleton); geometry/materials are shared
  function dropRemote(a) { if (a.kit) { addPickup('shield', a.pos.x, a.pos.z, true).hp = a.kit; a.kit = 0; log('shield dropped', a.name); } /* a friend who leaves carrying a shield drops it, like a death */ const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); a.alive = false; if (a.model) { freeModel(a); }
    if (a.remote) { if (!a.team) uenFriends--; if (skirmish && a.tookBot) { const s = L.spawns[a.team][nid % L.spawns[a.team].length]; mkActor(a.tookKind || (a.team ? foes[nid % foes.length] : 'officer'), a.team, cx(s.x), cx(s.y), SKIRMISH_NAMES[a.team][nid % SKIRMISH_NAMES[a.team].length], 'hunt'); } } } // ...and the CPU slot comes back when they leave
  function remoteUpdate(a, dt) {
    const n = a.net, k = Math.min(1, 20 * dt); a.pos.x += (n.x - a.pos.x) * k; a.pos.y += (n.y - a.pos.y) * k; a.pos.z += (n.z - a.pos.z) * k; a.vel.set(n.vx, 0, n.vz); a.yaw = n.yaw; a.pitch = n.pitch; a.crouch = n.crouch; a.aim = n.aim; if (a.alive) collide(a.pos, a.r, false); // walls stop a friend whatever they report
    const eT = a.crouch ? 1.05 : 1.62; a.eye += (eT - a.eye) * Math.min(1, 12 * dt); a.headY = a.eye + .08; a.bodyHi = a.eye - .1; a.aimY = a.eye - .45;
    if (n.slot !== a.cur && n.slot >= 0 && n.slot < a.weapons.length && a.switchT <= 0) { a.cur = n.slot; a.reloadT = 0; a.charge = 0; a.switchT = .3; }
    if (n.rc > n.rc0) { n.rc0 = n.rc; reload(a); }
    if (n.fc > n.fc0) { n.fc0 = n.fc; placeShield(a); }
    if (n.gc > n.gc0) { n.gc0 = n.gc; const k = GRENADES[n.gi]; if (k && n.gren[k] > 0 && issued.includes(k)) { n.gren[k]--; const g = WEAPONS[k], p = a.pitch;
      launch(a, { ...g }, vO.set(a.pos.x, a.pos.y + a.eye, a.pos.z), vD.set(-Math.sin(a.yaw) * Math.cos(p), Math.sin(p) + .18, -Math.cos(a.yaw) * Math.cos(p)).normalize()); } }
    if (n.uc > n.uc0) { n.uc0 = n.uc; if (stage?.air && a.alive && L.props.some(p => p.kind === 'air' && Math.hypot(cx(p.x) - a.pos.x, cx(p.y) - a.pos.z) < 3.5)) { a.air = airMax; sfx('air', a.pos); } // E at an air station, like the host
      if (stage?.t === 'use' && a.team === 0) for (const c of world.consoles) if (!c.used && c.tag === stage.tag && Math.hypot(c.wx - a.pos.x, c.wz - a.pos.z) < 3.4) { useConsole(c); break; } }
    if (a.alive) collect(a); const w = a.weapons[a.cur], mag0 = w?.mag; if (w) updateWeapon(a, dt, n.fire, n.pressT > 0); if (w && w.mag < mag0) n.pressT = 0; n.pressT -= dt;
  }
  function addPickup(type, x, z, temp) { const m = giTree(models.pickup(type)); m.position.set(x, .9, z); scene.add(m); const p = { type, x, z, mesh: m, on: true, t: 0, temp }; pickups.push(p); return p; }

  // ------------------------------------------------------------ combat
  function spreadDir(d, deg) {
    if (deg <= 0) return d; const a = deg * .01745 * Math.sqrt(Math.random()), ph = Math.random() * 6.283;
    v1.set(0, 1, 0); if (Math.abs(d.y) > .95) v1.set(1, 0, 0); v2.crossVectors(d, v1).normalize(); v3.crossVectors(d, v2);
    const s = Math.sin(a); return d.multiplyScalar(Math.cos(a)).addScaledVector(v2, Math.cos(ph) * s).addScaledVector(v3, Math.sin(ph) * s).normalize();
  }
  const human = a => (a.isPlayer && !auto) || a.remote;
  function dmgScale(src, t) { if (src.isPlayer || src.remote) return 1; if (src.team === 1) return (t.isPlayer || t.remote ? foeDmg : skirmish ? .9 + .5 * dlev : foeDmg * 1.1) * (skirmish ? 1 : 1 + .15 * uenFriends); return skirmish ? .65 : .55; }
  function shoot(a, w) {
    const def = w.def; if (!def.melee) w.mag--;
    if ((a === P || a.remote) && stage && stage.alarm && !def.melee && actors.some(b => b.team === 1 && b.alive && dist(a,b) < 30)) triggerAlarm('weapon fire');
    if (a.kind === 'sniper') { a.ai.sniperShots = (a.ai.sniperShots || 0) + 1; if (a.ai.sniperShots >= 2) { a.ai.sniperShots = 0; a.ai.relocate = time + 4; a.ai.repath = 0; } }
    if (a === P && def.melee) { swingT = .55; log('hookaxe swing'); }
    if (!def.melee) { a.st.sf++; tst[a.team].sf++; }
    a.shotN++; if (actors.length <= 60) log('fire', a.kind, w.key); /* per-shot logs flood the console in 100v100 */ a.fireCd = 60 / def.rpm * (a.isPlayer || a.remote || def.auto ? 1 : 1.5) / (1 + .35 * a.rage);
    vO.set(a.pos.x, a.pos.y + a.eye, a.pos.z); let spread = def.spread + a.heat;
    if (human(a)) {
      const mine = a === P, ads = mine ? aiming : a.aim, p = a.pitch + (mine ? recoil * .012 : 0); vD.set(-Math.sin(a.yaw) * Math.cos(p), Math.sin(p), -Math.cos(a.yaw) * Math.cos(p));
      spread += Math.hypot(a.vel.x, a.vel.z) * .22 + (a.onGround ? 0 : 2); if (ads) spread *= .45; if (a.crouch) spread *= .7;
      if (w.key === 'lmg' && (ads || a.crouch)) spread *= .5;
      if (mine) { const vm = vms[w.key]; /* shot starts where the gun's muzzle is drawn: viewmodel flash -> screen point (vmCam) -> world ray (camera) */
        vm.flash.getWorldPosition(vM).project(vmCam); vM.z = .5; vM.unproject(camera).sub(camera.position).setLength(.8).add(camera.position);
        const rk = def.kick * .6; /* felt recoil -40 % (user, 2026-11-19) */ recoil += rk; vmKick += rk; shake = Math.min(1.2, shake + rk * .12); shots++; vmr.kick(vms[w.key], .6 * Math.min(1.6, .6 + def.kick * .35));
        vm.flash.visible = true; vm.flash.rotation.z = Math.random() * 6; models.flashFrame(vm); a.flashT = .05; vmFlash.color.setHex(FLCOL[vm.flashStyle] || 0xffc070); vmFlash.intensity = 6; ejectCase(a, w, vm); }
      else { vM.copy(vO).addScaledVector(vD, 1.05); vM.y -= .26; a.flashT = .06; models.flashFrame(false); ejectCase(a, w, null); }
    } else {
      const t = a.ai.target;
      if (t) { let lead = 0; if (def.proj) lead = dist(a, t) / def.proj.speed;
        vD.set(t.pos.x + t.vel.x * lead - vO.x, t.pos.y + t.aimY - vO.y + (def.proj && def.proj.grav ? .5 * def.proj.grav * lead * lead : 0), t.pos.z + t.vel.z * lead - vO.z).normalize();
        spread += (a.team === 1 ? foeErr : 2.6) * (1 + a.ai.settle) / (a.K.accuracy || 1) * (a.ai.shaken>time?1.43:1) * (def.beam ? .35 : 1); }
      else vD.set(-Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), -Math.cos(a.yaw) * Math.cos(a.pitch));
      vM.copy(vO).addScaledVector(vD, 1.05 * a.sc); if (!a.fly) vM.y -= .26 * a.sc; a.flashT = .06; models.flashFrame(false);
      if (a.isPlayer) shots++;
    }
    fxLight.position.copy(vM); fxLight.color.set(TEAM_COL[a.team]); fxLight.intensity = Math.max(fxLight.intensity, 5);
    sfx(w.key, a.isPlayer ? null : a.pos, a.isPlayer ? .9 : 1);
    if (!def.beam) fx.smoke(vM.x + vD.x * .15, vM.y, vM.z + vD.z * .15, vD.x * 1.2, .25, vD.z * 1.2, .5 + Math.random() * .3, def.pellets || def.proj ? .5 : .28, .1);
    for (let i = 0; i < (def.pellets || 1); i++) {
      const d = spreadDir(vE.copy(vD), spread);
      if (isClient) continue; // a client only shows the shot; the host decides hits
      if (def.proj) launch(a, def, vO, d); else hitscan(a, def, d);
    }
    a.heat = Math.min(def.max, a.heat + def.add);
    for (const o of actors) if (o.team !== a.team && o.alive && !o.ai.alert && dist(a, o) < 26) o.ai.alert = true;
  }
  // ejected casings: the player's gun spits them from its port, bots within 14 m of the camera too (kinds: 0 heat cell, 1 shotshell, 2 brass)
  const EJ = { sidearm: 0, rifle: 0, carbine: 0, lmg: 0, scatter: 1, marksman: 2 }, FLCOL = { ball: 0xffc070, pulse: 0xa8d8ff, arc: 0xc0a8ff, heavy: 0xff9040 }, ecP = new THREE.Vector3(), ecV = new THREE.Vector3();
  function ejectCase(a, w, vm) { const k = EJ[w.key]; if (k === undefined) return;
    if (vm && vm.eject) { ecP.set(vm.eject[0], vm.eject[1], vm.eject[2]); vm.group.localToWorld(ecP); ecP.applyMatrix4(camera.matrixWorld); ecV.set(1.6 + Math.random() * 1.2, 1.2 + Math.random() * 1.1, .3 + Math.random() * .8).applyQuaternion(camera.quaternion); ecV.x += P.vel.x * .5; ecV.z += P.vel.z * .5; fx.casing(ecP, ecV, k); audio.casing(null, .35); } // own brass hitting the floor (play() delays it)
    else if (!vm && dist(P, a) < 14) { const c = Math.cos(a.yaw), sn = Math.sin(a.yaw), sp = 1.4 + Math.random(); ecP.set(a.pos.x - sn * .4 + c * .25, a.pos.y + a.eye * .8, a.pos.z - c * .4 - sn * .25); ecV.set(c * sp, 1.3 + Math.random(), -sn * sp); fx.casing(ecP, ecV, k); } }
  function smokeHit(o, d, max) {
    let out = max;
    for (const c of smoke) { const px=c.pos.x-o.x, py=c.pos.y-o.y, pz=c.pos.z-o.z, t=px*d.x+py*d.y+pz*d.z, rr=px*px+py*py+pz*pz-t*t;
      if (rr < c.radius*c.radius) { const q=t-Math.sqrt(c.radius*c.radius-rr); if(t+c.radius>0) out=Math.min(out,Math.max(0,q)); } }
    return out;
  }
  const arcPts = [];
  function arcBeam(a, b) {
    if (fx.arcChain) { if (!arcPts.length) arcPts.push(vM.clone()); arcPts.push(new THREE.Vector3(b.pos.x, b.pos.y + b.aimY, b.pos.z)); return; }
    const start = a.pos.clone().add(new THREE.Vector3(0,a.aimY || 0,0)), end=b.pos.clone().add(new THREE.Vector3(0,b.aimY,0));
    const mid=start.clone().lerp(end,.5); mid.x+=(Math.random()-.5)*.4; mid.y+=(Math.random()-.5)*.4;
    fx.tracer(start,mid,2,.055,.12); fx.tracer(mid,end,2,.055,.12);
  }
  function hitscan(a, def, d) {
    let wallT=rayGrid(vO.x,vO.y,vO.z,d.x,d.y,d.z,def.range); const nx=hnx,ny=hny,nz=hnz;
    if (def.smokeBlocks) wallT=smokeHit(vO,d,wallT);
    let shHit = null; for (const sh of shields) { const t = shieldHit(sh, a.team, vO.x, vO.y, vO.z, d.x, d.y, d.z, wallT); if (t >= 0) { wallT = t; shHit = sh; } } // an enemy turret shield stops the shot (and takes it)
    if (def.chain) { let best=null, bd=def.range;
      for(const b of actors) { if(!b.alive || b.team===a.team) continue; const dir=b.pos.clone().add(new THREE.Vector3(0,b.aimY,0)).sub(vO), len=dir.length();
        if(len<bd && dir.normalize().dot(d)>Math.cos(Math.PI/18) && los(a,b)){best=b;bd=len;} }
      if(!best) return; arcPts.length=0; const hit=new Set([best]); arcBeam(a,best); damage(best,def.dmg*dmgScale(a,best),a,false,def);
      let from=best;
      for(let i=0;i<def.chain;i++){let next=null,nd=def.chainRadius;for(const b of actors) if(b.alive&&b.team!==a.team&&!hit.has(b)&&dist(from,b)<nd&&los(from,b)){next=b;nd=dist(from,b);}
        if(!next)break;hit.add(next);arcBeam(from,next);damage(next,def.dmg*def.chainMult*dmgScale(a,next),a,false,def);from=next;}
      if(arcPts.length>1&&fx.arcChain)fx.arcChain(arcPts,.12);arcPts.length=0;
      return;
    }
    const targets=[];
    for(const b of actors){if(!b.alive||b===a)continue; if(b.team===a.team && !(b.slab>0 && b.slabT<=0))continue;
      const r=rayActor(vO.x,vO.y,vO.z,d.x,d.y,d.z,b,wallT);if(r>=0) targets.push({b,t:r,head:rHead});}
    targets.sort((a,b)=>a.t-b.t);let end=wallT,remaining=def.pierce;
    for(const h of targets){const b=h.b, blocked=slabFront(b,a,def); if(b.team===a.team&&!blocked)continue;end=h.t;
      let dm=def.dmg*dmgScale(a,b);if(def.fall&&h.t>def.fall[0])dm*=1-(1-def.fall[2])*Math.min(1,(h.t-def.fall[0])/(def.fall[1]-def.fall[0]));
      if(h.head)dm*=headMult(def,b);
      v1.copy(vO).addScaledVector(d,h.t);if(b!==P)fx.hit(v1,d.x,d.y,d.z,b.shield>0?'shield':b.K.machine?'metal':'flesh');
      if(b.team!==a.team || blocked)damage(b,dm,a,h.head&&!isRobot(b),def,h.head&&isRobot(b)); if(blocked||remaining--<=0)break;end=wallT;
    }
    v1.copy(vO).addScaledVector(d,end);fx.tracer(vM,v1,def.slug?3:def.beam?2:a.team,def.slug?.014:def.beam?.09:.028,def.slug?.045:def.beam?.28:.07);
    if(shHit&&end===wallT){hurtShield(shHit,def.dmg*dmgScale(a,P),v1);return;}
    if(end===wallT&&wallT<def.range){fx.impact(v1,nx,ny,nz,def.beam?'plasma':surfKind,TEAM_COL[a.team],def.beam?1.4:def.slug?1.3:1);}
  }
  const coneG = (() => { const v = [0, 0, 0], ix = []; for (let i = 0; i <= 12; i++) { const an = -.824 + 1.648 * i / 12; v.push(Math.sin(an) * 16, 0, -Math.cos(an) * 16); if (i) ix.push(0, i, i + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g; })();
  const coneM = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const projG = new THREE.SphereGeometry(1, 10, 8), projM = [0, 1].map(t => new THREE.MeshBasicMaterial({ color: new THREE.Color(t ? 0xff5a30 : 0xe0b43a).multiplyScalar(2), fog: false }));
  function launch(a, def, o, d) {
    let p = projs.find(q => !q.on); if (!p) { if (projs.length >= Math.max(40, actors.length)) return; p = { on: false, mesh: new THREE.Mesh(projG, projM[0]), pos: new THREE.Vector3(), vel: new THREE.Vector3() }; scene.add(p.mesh); projs.push(p); }
    p.on = true; p.def = def; p.owner = a; p.life = def.fuse || Math.max(4, def.range / Math.max(1, def.proj.speed)); p.bounce = !!def.fuse; p.pos.copy(o).addScaledVector(d, .7); p.vel.copy(d).multiplyScalar(def.proj.speed);
    p.mesh.material = projM[a.team]; p.mesh.scale.setScalar(def.proj.radius ? .17 : .07); p.mesh.visible = true;
    if (p.gm) p.gm.visible = false; p.gm = null;
    if (def.fuse && def.key) { p.gms ||= {}; p.gm = p.gms[def.key] ||= (() => { const g = models.grenade(def.key); scene.add(g); return g; })(); p.gm.visible = true; p.mesh.visible = false; } p.mesh.position.copy(p.pos);
  }
  function boom(pos, def, owner) {
    const R = def.proj.radius;
    if (def.effect === 'smoke') { sfx('smokeburst', pos, 1); smoke.push({pos:pos.clone().setY(1.4),radius:R,life:def.duration}); if(fx.smokeCloud)fx.smokeCloud(pos.clone().setY(1.2),R,def.duration); log('smoke deployed',R); return; }
    fx.explode(pos, R * .55, owner.team ? 0xff6a30 : 0xe0b43a); sfx(def.effect === 'stun' ? 'arcburst' : def.key === 'mite_charge' ? 'mite_charge' : 'explode', pos, 1.3); if (def.effect === 'stun') sfx('stun', pos, .8);
    fxLight.position.copy(pos); fxLight.color.set(owner.team ? 0xff7a40 : 0xe0b43a); fxLight.intensity = 45;
    const dp = pos.distanceTo(camera.position); if (dp < 18) shake = Math.min(2, shake + 1.6 * (1 - dp / 18));
    for (const b of actors) { if (!b.alive || (b.team === owner.team && b !== owner)) continue;
      const dx = b.pos.x - pos.x, dy = b.pos.y + b.aimY - pos.y, dz = b.pos.z - pos.z, d = Math.hypot(dx, dy, dz); if (d > R) continue;
      if (d > .6 && (rayGrid(pos.x, Math.max(.1, pos.y), pos.z, dx / d, dy / d, dz / d, d) < d - .3 || shields.some(sh => shieldHit(sh, owner.team, pos.x, Math.max(.1, pos.y), pos.z, dx / d, dy / d, dz / d, d) >= 0))) continue;
      if(def.effect==='stun'){if(isRobot(b))b.stunT=Math.max(b.stunT,stunFor(def,b));if(b.slab){b.slabT=4;log('slab disabled');}if(b.kind==='limpet'){kill(b,owner,false);continue;}}
      damage(b, def.dmg * dmgScale(owner, b) * Math.max(.15, 1 - d / R) * (b === owner ? .5 : 1), owner, false, def); }
  }
  function updateProjs(dt) {
    for (const p of projs) { if (!p.on) continue; const def = p.def, sp = p.vel.length(), step = sp * dt, d = v2.copy(p.vel).divideScalar(sp || 1);
      let t = rayGrid(p.pos.x, p.pos.y, p.pos.z, d.x, d.y, d.z, step), hit = t < step, hitA = null, hitS = null; const nx=hnx,ny=hny,nz=hnz;
      if (!p.bounce) for (const sh of shields) { const r = shieldHit(sh, p.owner.team, p.pos.x, p.pos.y, p.pos.z, d.x, d.y, d.z, t); if (r >= 0) { t = r; hitS = sh; hit = true; } } // grenades (bounce) fly over/through shields
      for (const b of actors) { if (!b.alive || b.team === p.owner.team) continue; const r = rayActor(p.pos.x, p.pos.y, p.pos.z, d.x, d.y, d.z, b, t); if (r >= 0) { t = r; hitA = b; hitS = null; hit = true; } }
      p.pos.addScaledVector(d, t); p.vel.y -= def.proj.grav * dt; p.life -= dt; p.mesh.position.copy(p.pos); if (p.gm) { p.gm.position.copy(p.pos); p.gm.rotation.x += dt * 9; }
      fx.p(p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, def.proj.radius ? .25 : .1, p.owner.team ? 0xff5a30 : 0xe0b43a, 0);
      if(p.bounce && hit && p.life>0){p.pos.addScaledVector(d,-.04); const dot=p.vel.x*nx+p.vel.y*ny+p.vel.z*nz;p.vel.x-=1.6*dot*nx;p.vel.y-=1.6*dot*ny;p.vel.z-=1.6*dot*nz;p.vel.multiplyScalar(.7);continue;}
      if ((!p.bounce && hit) || p.life <= 0) { p.on = false; p.mesh.visible = false; if (p.gm) p.gm.visible = false;
        if (hitS) hurtShield(hitS, def.dmg * dmgScale(p.owner, P), p.pos);
        if (def.proj.radius) boom(p.pos, def, p.owner); else { if (hitA) { fx.hit(p.pos, d.x, d.y, d.z, hitA.K.machine ? 'metal' : 'flesh'); damage(hitA, def.dmg * dmgScale(p.owner, hitA), p.owner, false, def); } else if (!hitS && hit) fx.impact(p.pos, nx, ny, nz, surfKind, 0xff6a40, .8); /* a timed-out shot hit nothing: no sparks/decal in mid-air */ else fx.burst(p.pos, 5, 0xff6a40, 3, .25); } } }
  }
  function slabFront(t, src, w = {}) { if (!src || !t.slab || t.slabT>0 || w.pierce) return false; const d=dist(t,src)||1; return (-(src.pos.x-t.pos.x)*Math.sin(t.yaw)-(src.pos.z-t.pos.z)*Math.cos(t.yaw))/d>Math.SQRT1_2; }
  function damage(t, amt, src, head, weapon = {}, armor = false) {
    if (t.done && t.alive) { log('retired guard hit', t.name); return; } if (!t.alive || ended) return; if ((t.isPlayer || t.kind === 'guard' || t.isVip) && opts.god) amt = 0; if (t.isVip) amt *= .5; // god also shields defend targets (the autoplay bot does not defend)
    if(slabFront(t,src,weapon)){const was=t.slab;t.slab=Math.max(0,t.slab-amt*(weapon.shieldMult||1));t.model?.shieldHit?.();t.model?.setShield?.(t.slab/t.K.slab);sfx(was>0&&!t.slab?'slabbreak':'slabhit',t.pos);log('slab hit',t.slab|0);return;}
    const rear=t.kind==='walker'&&src&& !slabFacing(t,src);
    if(weapon.melee&&src&& !slabFacing(t,src)) amt*=weapon.backstab||1;
    if(t.kind==='guard'&&amt>0){sfx('guardhit',t.pos,.6);}
    const parts=damageParts(amt,t,weapon,rear), sh0=t.shield, hp0=t.hp; t.shield-=parts.shield; const rem=parts.hp;
    if (t.dummy) { const d = parts.shield + parts.hp; t.dmg = (time < t.dmgT ? t.dmg : 0) + d; t.last = d; t.dmgT = time + 3; t.shield = sh0; t.hp = t.maxHp + rem; log('dummy hit', d.toFixed(1), 'total', t.dmg.toFixed(1), weapon.key || weapon.id || '', head ? 'head' : ''); } // range dummy: full damage counted, health always back to full
    if (src && src.team !== t.team && !t.static && t.kind !== 'guard' && t.kind !== 'core') { const dealt = Math.max(0, Math.min(sh0, parts.shield) + Math.min(hp0, rem)); src.st.dd += dealt; t.st.dt += dealt; tst[src.team].dd += dealt; tst[t.team].dt += dealt; src.st.ht++; tst[src.team].ht++; if (head && !isRobot(t)) { src.st.hs++; tst[src.team].hs++; } }
    t.shieldT = 4; t.hp -= rem; if(t.kind==='guard'&&t.model?.setDamage){t.model.setDamage(clamp(1-t.hp/t.maxHp,0,1));log('guard damage',(1-t.hp/t.maxHp).toFixed(2));} t.flinch = isRobot(t) ? 0 : 1; t.hitT = time; if(stunFor(weapon,t)>t.stunT)t.stunT=stunFor(weapon,t); t.ai.alert = true; if (src && src.team !== t.team) t.ai.hint = src;
    if (t.isPlayer && amt > 0) { dmgFlash = Math.min(1, dmgFlash + amt / 40); shake = Math.min(1.5, shake + amt / 60); sfx(t.shield > 0 ? 'shield' : 'hurt', null, .8);
      if (src && src !== t) { const dx = src.pos.x - t.pos.x, dz = src.pos.z - t.pos.z, ang = Math.atan2(dx * Math.cos(t.yaw) - dz * Math.sin(t.yaw), -dx * Math.sin(t.yaw) - dz * Math.cos(t.yaw));
        const e = el.di.shift(); el.di.push(e); e.style.transform = `rotate(${ang}rad)`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); } }
    if (src === P && t !== P) { hits++; const k = t.hp <= 0; el.hm.className = 'hm'; void el.hm.offsetWidth; hitMark(k, head ? 1 : armor ? 2 : 0); }
    if (src?.remote && t !== src) hostN?.ev('hm', t.hp <= 0 ? 1 : 0, head ? 1 : armor ? 2 : 0, src.id);
    if (t.hp <= 0) kill(t, src, head);
  }
  function hitMark(k, hd) { el.hm.className = 'hm'; void el.hm.offsetWidth; el.hm.className = 'hm on' + (k ? ' kl' : hd === 2 ? ' ar' : hd ? ' hd' : ''); sfx(k ? 'kill' : hd === 2 ? 'armor' : hd ? 'head' : 'hit', null, .7); } // hd: 0 body, 1 head, 2 armour (robots have no weak head)
  function kill(t, src, head) {
    t.alive = false; t.deadT = 0; t.deaths++; tst[t.team].d++; t.vel.set(0, 0, 0); t.ai.target = null; t.charge = 0;
    if (src && src.team !== t.team) { src.kills++; tst[src.team].k++; if (skirmish) score[src.team]++; }
    if (t.kind !== 'core') { feedKill(src ? src.team : 1, src ? src.name : '—', head, t.team, t.name); hostN?.ev('k', src ? src.team : 1, src ? src.name : '—', head ? 1 : 0, t.team, t.name); }
    if (t.model && t.model.tag) t.model.tag.visible = false;
    if (t.kit) { addPickup('shield', t.pos.x, t.pos.z, true).hp = t.kit; t.kit = 0; log('shield dropped', t.name); } // a carried turret shield falls where its carrier died, for anyone to take (one-time pickup)
    if (t.fly || t.kind === 'core') { fx.explode(v1.set(t.pos.x, t.pos.y + t.aimY, t.pos.z), t.fly ? 1 : 2.4, 0xff8a40); sfx('explode', t.pos, t.fly ? .6 : 1.2); if (t.kind === 'core') t.model.group.visible = false; }
    if (!skirmish && t.team === 1 && !t.static && !t.remote) { const r = Math.random(); if (r < .25) addPickup(r < .09 ? 'health' : 'vharek', t.pos.x, t.pos.z, true); }
    if (skirmish || t.remote) t.respawnT = t.isPlayer ? 3 : 4 + (animLod && !t.remote ? Math.random() * 3 : 0); // big battles: staggered respawns
    if (t.isPlayer) { sfx('lose', null, .5); if (!skirmish) t.respawnT = 3; } // campaign: back to the last checkpoint instead of failing
    if (st.vip === t || (stage && stage.vip && t.kind==='vip')) { failT = 1.5; failWhy = t.name + ' was lost.'; }
    if(ROBOT.explodes.includes(t.kind)) { if(!t.fly) fx.explode(v1.set(t.pos.x,t.pos.y+t.aimY,t.pos.z),1.2,0xffa040); boom(t.pos.clone().setY(.8),ROBOT.blast,t); }
    if(t.kind==='mite') { t.chirpT=.5; sfx('mite',t.pos); }
    if(t.kind==='limpet'&&!(src&&src.team===0)) boom(t.pos.clone().setY(.2),WEAPONS.limpet,t.mineOwner||t);
    if(t.kind==='warden') for(const b of actors)if(b.team===t.team&&dist(t,b)<20)b.ai.shaken=time+10;
    log('kill', src ? src.name : '?', '->', t.name);
  }
  function updateWeapon(a, dt, held, press) {
    const w = a.weapons[a.cur]; if(!w)return; const def = w.def;
    a.fireCd -= dt; if (a.fireCd < -.08) a.heat = Math.max(0, a.heat - dt * (def.max || 1) * 2.2);
    if (a.switchT > 0) { a.switchT -= dt; return; }
    if (a.reloadT > 0) { a.reloadT -= dt; if (a.reloadT <= 0) { const need = def.mag - w.mag, inf = !(a.isPlayer || a.remote) || w.key === 'sidearm', take = inf ? need : Math.min(need, w.reserve); w.mag += take; if (!inf) w.reserve -= take; } return; }
    if (!def.melee && w.mag <= 0) { a.charge = 0; if (!(a.isPlayer || a.remote) || w.reserve > 0 || w.key === 'sidearm') reload(a);
      else if (a.isPlayer && !auto) { if (press) sfx('empty'); } // the player may hold a dry gun: clicking only clicks
      else if (pendingW < 0 && !a.remote) { let n = a.weapons.findIndex(x => x.mag + x.reserve > 0); if (n < 0) n = 0; if (press) sfx('empty'); if (auto) a.cur = n; else switchTo(n); } // dry: fall back to a weapon that still has ammo
      return; }
    if (def.charge) {
      if (held || (a.charge > 0 && !human(a))) { if (a.fireCd <= 0) { if (a.charge === 0) { sfx(a.kind === 'sniper' ? 'snipecharge' : 'charge', a.isPlayer ? null : a.pos, .8); if (a.kind === 'sniper') log('sniper aim line (snipecharge)'); } a.charge += dt; if(a.kind==='sniper'&&a.ai.target) fx.aimLine(v1.set(a.pos.x,a.pos.y+a.eye,a.pos.z),v2.set(a.ai.target.pos.x,a.ai.target.pos.y+a.ai.target.aimY,a.ai.target.pos.z),Math.min(1,a.charge/(def.charge*(a.K.chargeMul||1)))); if (a.charge >= def.charge * (a.K.chargeMul||1)) { a.charge = 0; shoot(a, w); } } } else a.charge = 0;
      return;
    }
    if ((def.auto ? held : press) && a.fireCd <= 0) shoot(a, w);
  }
  function slabFacing(t,src){return (-(src.pos.x-t.pos.x)*Math.sin(t.yaw)-(src.pos.z-t.pos.z)*Math.cos(t.yaw))>0;}
  function reload(a) { const w = a.weapons[a.cur]; if (w.def.melee || a.reloadT > 0 || w.mag >= w.def.mag || ((a.isPlayer || a.remote) && w.reserve <= 0 && w.key !== 'sidearm')) return; a.reloadT = w.def.reload; a.charge = 0; sfx('reload', a.isPlayer ? null : a.pos, .7); }
  function switchTo(i) { if ((stage && stage.carry && P.weapons[i]?.key !== 'sidearm') || i < 0 || i >= P.weapons.length || i === P.cur || !P.alive) return; pendingW = i; lowerT = .22; P.reloadT = 0; P.charge = 0; P.switchT = P.weapons[i].key === 'carbine' ? .3 : .45; sfx('swap'); }

  function prepareGrenade(){const k=GRENADES[grenadeI];if(!P.alive||grenadeHeld||grenadeCd>0||!grenades[k]||stage?.carry)return;grenades[k]--;grenadeHeld=k;grenadeCook=0;sfx('grenade');}
  function throwGrenade(){if(!grenadeHeld)return;const def=WEAPONS[grenadeHeld],d=new THREE.Vector3(-Math.sin(P.yaw)*Math.cos(P.pitch),Math.sin(P.pitch)+.18,-Math.cos(P.yaw)*Math.cos(P.pitch)).normalize();
    const fuse=Math.max(.02,def.fuse-grenadeCook);launch(P,{...def,fuse},P.pos.clone().add(new THREE.Vector3(0,P.eye,0)),d);log('grenade',grenadeHeld,'fuse',fuse.toFixed(2));grenadeHeld=null;grenadeCook=0;grenadeCd=.6;}

  // ------------------------------------------------------------ AI
  function nearestFoe(b) { let best = null, bd = 1e9; for (const o of actors) { if (!o.alive || o.team === b.team) continue; const d = dist(b, o) + (o.static ? 6 : 0); if (d < bd) { bd = d; best = o; } } return best; }
  function autoGoal() {
    if (!stage) return null;
    if(stage.air && oxygen<Math.min(30,airMax*.4)){let best=null,bd=1e9;for(const p of L.props)if(p.kind==='air'){const d=Math.hypot(cx(p.x)-P.pos.x,cx(p.y)-P.pos.z);if(d<bd){bd=d;best=p;}}if(best)return {x:cx(best.x),z:cx(best.y)};}
    if(st.vip?.alive&&dist(P,st.vip)>14)return st.vip.pos;
    if(stage.area&&!st.arrived)return {x:cx(stage.area[0]),z:cx(stage.area[1])};
    if (stage.t === 'use') { let best = null, bd = 1e9; for (const c of world.consoles) if (!c.used && c.tag === stage.tag) { const d = Math.hypot(c.wx - P.pos.x, c.wz - P.pos.z); if (d < bd) { bd = d; best = c; } } return best && { x: best.wx, z: best.wz }; }
    if (stage.t === 'reach') return reachAt;
    if(stage.t==='hold'||stage.t==='defend')return stage.area?{x:cx(stage.area[0]),z:cx(stage.area[1])}:null;
    return null;
  }
  function goalFor(b) {
    const ai = b.ai;
    if (ai.role === 'auto') { const g = autoGoal(); if (g) return g; }
    if (ai.role === 'follow' && P.alive) return dist(b, P) > 4.5 ? P.pos : null;
    if (ai.role === 'guard' && !ai.alert) return null;
    if(stage?.alarm&&!alarm&&b.team===1&&!ai.alert)return ai.patrol || null;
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

  // ---- squad orders (host/solo only). ai.order = {k:'hold'|'go'|'patrol', l:marker letter, x,z, ax,az}; null = default behaviour (follow / hunt).
  const squadOK = a => a.team === 0 && !a.isPlayer && !a.remote && !a.isVip && !a.static && a.kind !== 'vip' && a.kind !== 'guard' && (a.ai.role === 'follow' || a.ai.role === 'hunt');
  const squad = () => actors.filter(a => a.alive && squadOK(a));
  const sel = new Set(); // Y-selected allies: while any is selected, orders go to them only
  const orderTargets = () => { for (const a of sel) if (!actors.includes(a) || !squadOK(a) || !a.alive && !skirmish) sel.delete(a); return sel.size ? [...sel] : addDead(squad()); };
  function selectAlly(clear) { if (clientN) return; // Y: toggle the ally you face (<= 10 m, within ~12 deg, in view); facing nobody (or Shift+Y) clears the selection
    let best = null, bc = Math.cos(.21); const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    if (!clear) for (const a of squad()) { const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 10 || d < .3) continue; const c = (dx * fx + dz * fz) / d; if (c > bc && los(P, a)) { bc = c; best = a; } }
    if (!best) { if (sel.size) { sel.clear(); toast('SELECTION CLEARED · ORDERS GO TO THE WHOLE SQUAD'); } return; }
    if (sel.has(best)) sel.delete(best); else { sel.add(best); best.ai.order = null; best.ai.role = 'follow'; } /* selecting someone = they follow you (like Z) until another order */ toast(`${best.name} ${sel.has(best) ? 'SELECTED · FOLLOWING YOU' : 'DESELECTED'} · ${sel.size} SELECTED`); log('select', best.name, sel.has(best), sel.size, best.ai.role, best.ai.order ? best.ai.order.k : 'none'); }
  const SQ_SAY = { follow: 'FOLLOWING', hold: 'HOLDING', cover: 'TAKING COVER', go: 'MOVING OUT', patrol: 'PATROLLING' };
  function snapWalk(x, z) { const c = cellOf(x), r = cellOf(z); for (let R = 0; R < 5; R++) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.max(Math.abs(i), Math.abs(j)) === R && walkable(c + i, r + j, false)) return { x: cx(c + i), z: cx(r + j) }; return null; }
  function lookPoint() { const dx = -Math.sin(P.yaw), dz = -Math.cos(P.yaw), d = Math.min(rayGrid(P.pos.x, 1.2, P.pos.z, dx, 0, dz, 40), 40) - 1; return snapWalk(P.pos.x + dx * d, P.pos.z + dz * d); }
  let mcx = 0, mcy = 0; // T-map cursor (canvas px): the mouse is locked, so it is driven by movementX/Y
  const mapScale = () => { const S = mapCtx.canvas.width; return { S, z: Math.min(S / mapImg.width, S / mapImg.height) }; };
  function mapPoint(x = mcx, y = mcy) { const { S, z } = mapScale(), k = 5 / CELL; return snapWalk(((x - (S - mapImg.width * z) / 2) / z) / k, ((y - (S - mapImg.height * z) / 2) / z) / k); }
  const mapPx = p => { const { S, z } = mapScale(), k = 5 / CELL; return [(S - mapImg.width * z) / 2 + p.x * k * z, (S - mapImg.height * z) / 2 + p.z * k * z]; };
  function coverCell(p, taken) { let best = null, bd = 1e9, bk = 0; const bx = cellOf(p.x), bz = cellOf(p.z); // nearest walkable cell with a solid neighbour within 6 cells of p, not already given to another ally
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const key = (bx + i) * 4096 + bz + j; if (taken.has(key) || !walkable(bx + i, bz + j, false) || !(solidAt(bx + i + 1, bz + j) || solidAt(bx + i - 1, bz + j) || solidAt(bx + i, bz + j + 1) || solidAt(bx + i, bz + j - 1))) continue; const d = i * i + j * j; if (d < bd) { bd = d; bk = key; best = { x: cx(bx + i), z: cx(bz + j) }; } }
    if (best) taken.add(bk); return best; }
  function orderSquad(k, pt) {
    if (clientN || state !== 'play') return; const s = orderTargets(), n = s.length; if (!n || (k === 'go' || k === 'patrol') && !pt) return; const taken = new Set();
    for (const b of s) { const ai = b.ai; ai.goalCell = -1;
      if (k === 'follow') { ai.order = null; if (skirmish) ai.role = 'follow'; }
      else if (k === 'go') ai.order = { k, l: 'G', x: pt.x, z: pt.z };
      else if (k === 'patrol') ai.order = { k, l: 'P', x: pt.x, z: pt.z, ax: P.pos.x, az: P.pos.z };
      else { const c = k === 'cover' && coverCell(pt || b.pos, taken) || (!b.alive ? pt || P.pos : b.pos); /* cover: a free covered cell near the chosen spot; the dead hold where the player stood */ ai.order = { k: 'hold', l: k === 'cover' ? 'C' : 'H', x: c.x, z: c.z }; } }
    radioQ.push(['SQUAD', SQ_SAY[k], time]); log('squad order', k, n, sel.size ? 'selected' : 'squad');
  }
  function addDead(s) { if (skirmish) for (const a of actors) if (!a.alive && squadOK(a)) s.push(a); return s; } // skirmish dead respawn: they get the order too (it survives respawn)
  // split orders: each point in turn takes the nearest ally still free, so the squad divides evenly and nobody crosses the map
  function orderSplit(pts) { pts = pts.filter(Boolean); if (clientN || state !== 'play' || !pts.length) return; if (pts.length === 1) return orderSquad('go', pts[0]);
    const s = orderTargets(), n = s.length, per = pts.map(() => 0); if (!n) return;
    splitAssign(pts, s.map(b => b.pos)).forEach((j, i) => { const b = s[i], p = pts[j]; b.ai.goalCell = -1; b.ai.order = { k: 'go', l: 'G', x: p.x, z: p.z }; per[j]++; });
    radioQ.push(['SQUAD', `SPLITTING UP · ${pts.length} POINTS`, time]); log('squad split', n, 'per point', per.join(',')); }
  function orderLine(a, b) { if (!a || !b) return; const n = orderTargets().length, pts = []; // one spot per ally, evenly along the line a->b
    for (let i = 0; i < n; i++) { const t = n < 2 ? .5 : i / (n - 1); pts.push(snapWalk(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)); } orderSplit(pts); }
  const multi = []; let drag = null; // shift-marked points (world) waiting for Shift release; T-map drag start (map cursor px)
  function markPoint(p) { if (!p || clientN) return; multi.push(p); toast(`POINT ${multi.length} MARKED · RELEASE SHIFT TO SEND`); }
  function orderGoal(b) { const o = b.ai.order, d = Math.hypot(o.x - b.pos.x, o.z - b.pos.z);
    if (o.k === 'patrol' && d < 1.5) { [o.x, o.ax] = [o.ax, o.x]; [o.z, o.az] = [o.az, o.z]; }
    else if (o.k === 'go' && d < 1.5) { o.k = 'hold'; o.l = 'H'; }
    return d > (o.k === 'hold' ? 2.5 : 1) ? o : null; }
  function dummyMark() { if (!dummy) return; // damage counter over the dummy's head: running total + last hit, gone 3 s after the last hit
    if (!dmgEl) { dmgEl = document.createElement('div'); dmgEl.className = 'dmgc num'; wrap.append(dmgEl); }
    const v = dummy.pos.clone(); v.y += 2.4 * dummy.sc; v.project(camera); const on = time < dummy.dmgT && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && !bigMap;
    dmgEl.style.display = on ? '' : 'none'; if (!on) return; const f = x => String(Math.round(x * 10) / 10);
    dmgEl.innerHTML = `${f(dummy.dmg)}<small>LAST HIT ${f(dummy.last)}</small>`; dmgEl.style.left = (v.x * .5 + .5) * 100 + '%'; dmgEl.style.top = (.5 - v.y * .5) * 100 + '%'; }
  const sqEls = []; // pooled HUD markers above allies: letter = current order (F = following)
  function squadMarks() {
    const s = clientN || bigMap || !P.alive ? [] : squad(); let n = 0;
    for (const a of s) { if (n >= 16 || dist(a, P) > 35) continue; const v = a.pos.clone(); v.y += 2.5 * a.sc; v.project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
      let d = sqEls[n]; if (!d) { d = sqEls[n] = document.createElement('div'); d.className = 'sqm num'; wrap.append(d); }
      const l = a.ai.order?.l || 'F'; d.textContent = l; d.className = 'sqm num' + (l === 'F' ? '' : ' on') + (sel.has(a) ? ' sel' : ''); d.style.cssText = `left:${(v.x * .5 + .5) * 100}%;top:${(.5 - v.y * .5) * 100}%`; n++; }
    for (let i = 0; i < sqEls.length; i++) sqEls[i].style.display = i < n ? '' : 'none'; }
  // Big battles (animLod): only the TAG_N nearest in-front ally name tags show (none past 26 m, fading from 14 m), so 100 tags don't cover the view; small fights keep every tag.
  const TAG_N = 6, tagBest = new Float64Array(TAG_N); let tagsFaded = false;
  function fadeTags() {
    if (!animLod || opts.allTags) { if (tagsFaded) { tagsFaded = false; for (const a of actors) { const t = a.model?.tag; if (t) { t.material.opacity = 1; t.visible = a.alive; } } } return; }
    tagsFaded = true; const cp = camera.position, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw); tagBest.fill(1e9);
    for (const a of actors) { const t = a.model?.tag; if (!t || !a.alive) continue; const dx = a.pos.x - cp.x, dz = a.pos.z - cp.z; let d2 = dx * dx + dz * dz; d2 = a.tagD = dx * sy + dz * cy > 0 || d2 < 4 ? 1e9 : d2; // behind the camera (or on top of it) never takes a slot
      for (let i = 0; i < TAG_N && d2 < 1e9; i++) if (d2 < tagBest[i]) { const o = tagBest[i]; tagBest[i] = d2; d2 = o; } }
    const cut = tagBest[TAG_N - 1];
    for (const a of actors) { const t = a.model?.tag; if (!t || !a.alive) continue; const k = a.tagD > cut ? 0 : Math.min(1, Math.max(0, (26 - Math.sqrt(a.tagD)) / 12)); t.visible = k > 0; t.material.opacity = k; } }
  const cand = [] /* pooled {s,o} */, ord = [], LOS_CAP = 6;
  function think(b) {
    const ai = b.ai; let best = null, bs = 1e9;
    const unaware = stage?.alarm && !alarm && b.team === 1 && !ai.alert, blind = stage?.alarm && !alarm && b.team === 0 && !b.isPlayer; // stealth: foes see in a cone, allies hold fire
    if ((b.weapons.length || b.kind === 'mite') && !blind) { ord.length = 0;
      for (const o of actors) { if (!o.alive || o.team === b.team || o.done) continue; const d = dist(b, o); if (d > (ai.alert ? (b.K.sight||90) : unaware ? 16 : 24)) continue;
        if(unaware){const dot=(-(o.pos.x-b.pos.x)*Math.sin(b.yaw)-(o.pos.z-b.pos.z)*Math.cos(b.yaw))/(d||1);if(dot<.68)continue;}
        { const c = cand[ord.length] ||= { s: 0, o: null }; ord.push(c); c.o = o; c.s = d + (o.static ? stage?.t==='defend' ? -25 : 14 : 0) + (o.isVip ? 25 : 0) - (o === ai.target ? 4 : 0); } }
      // same pick as before (lowest score with line of sight), but rays are cast best-first; big battles stop after LOS_CAP misses
      ord.sort((x, y) => x.s - y.s); const cap = animLod ? LOS_CAP : Infinity;
      for (let i = 0; i < ord.length && i < cap; i++) if (los(b, ord[i].o) || ((b.id & 1) && losGrid(b, ord[i].o))) { bs = ord[i].s; best = ord[i].o; break; } } // odd-numbered bots keep shooting at a target behind a turret shield, even ones lose it and flank
    if(best&&unaware){st.seenLast=time;st.seenSince=st.seenSince||time;best=null;}
    if (best && !ai.target) { ai.react = (b.team === 1 ? foeReact : .35) * (.6 + Math.random() * .8) * (isRobot(b) ? ROBOT.reactMult : 1); ai.settle = 1; }
    if (best && !ai.alert) { ai.alert = true; for (const o of actors) if (o.team === b.team && dist(o, b) < 14) o.ai.alert = true; }
    ai.target = best; if (b.static) return;
    let goal = null;
    if(unaware){if(!ai.patrol||Math.hypot(b.pos.x-ai.patrol.x,b.pos.z-ai.patrol.z)<1){for(let i=0;i<8;i++){const x=cellOf(ai.sx)+Math.round((Math.random()-.5)*5),z=cellOf(ai.sz)+Math.round((Math.random()-.5)*5);if(walkable(x,z,b.fly)){ai.patrol={x:cx(x),z:cx(z)};break;}}}goal=ai.patrol;}
    if (best && !b.isVip && b.kind !== 'vip') {
      const d = dist(b, best);
      if (b.weapons.length > 1 && !b.isPlayer) { const c = d > 15 ? 0 : 1; if (c !== b.cur && b.charge === 0) { b.cur = c; b.reloadT = 0; } }
      const pref = b.weapons[b.cur]?.def.pref ?? 0;
      if (b.hp < b.maxHp * .35 && !isRobot(b) && ai.coverCd <= 0 && !b.fly && b.kind !== 'archon') { ai.cover = findCover(b, best); ai.coverCd = 7; ai.coverT = ai.cover ? 2.5 : 0; }
      if (ai.coverT > 0 && ai.cover) goal = ai.cover;
      else if (ai.role === 'follow' && P.alive && dist(b, P) > 12) goal = P.pos;
      else if (ai.role === 'auto' && stage && stage.t === 'reach' && stage.timer) goal = reachAt;
      else if (d > pref * 1.3) goal = best.pos;
      if(b.kind==='sniper'&&d>12&&(d<30||ai.relocate>time)){let bd=-1;for(let i=0;i<24;i++){const x=cellOf(b.pos.x)+Math.round((Math.random()-.5)*16),z=cellOf(b.pos.z)+Math.round((Math.random()-.5)*16);if(!walkable(x,z,false))continue;const p={pos:new THREE.Vector3(cx(x),0,cx(z)),eye:b.eye};const nd=Math.hypot(p.pos.x-best.pos.x,p.pos.z-best.pos.z);if(nd>=25&&nd<=50&&nd>bd&&los(p,best)){goal=p.pos;bd=nd;}}}
      if(b.kind==='bulwark'){const buddy=actors.find(o=>o!==b&&o.team===b.team&&o.alive&&!o.static&&dist(o,b)<12);if(buddy){const v=best.pos.clone().sub(buddy.pos).setY(0).normalize().multiplyScalar(2).add(buddy.pos);if(dist(b,{pos:v})>1)goal=v;}}
      if(b.kind==='saboteur'){const target=actors.find(o=>o.kind==='guard'&&o.alive&&!o.done)||world.consoles.find(c=>!c.used);if(target)goal=target.pos||{x:target.wx,z:target.wz};if(d<9)goal=findCover(b,best)||{x:b.pos.x+(b.pos.x-best.pos.x),z:b.pos.z+(b.pos.z-best.pos.z)};}
      if(b.kind==='mite')goal=best.pos;
    } else { goal = goalFor(b);
      if (b.isVip && best) { if (ai.coverCd <= 0) { ai.cover = findCover(b, best); ai.coverCd = 3; ai.coverT = 2.5; } if (ai.coverT > 0 && ai.cover) goal = ai.cover; } }
    if(b.isPlayer&&auto&&stage&&((st.vip?.alive&&dist(b,st.vip)>14)||!st.arrived||stage.t==='reach'||stage.air&&oxygen<30))goal=autoGoal();
    if (ai.order) goal = orderGoal(b);
    if (goal) { const gc = cellOf(goal.x) + cellOf(goal.z) * W;
      if ((gc !== ai.goalCell || time > ai.repath || !ai.path) && (b.isPlayer || pathBudget-- > 0)) { ai.path = findPath(b.pos.x, b.pos.z, goal.x, goal.z, b.fly); ai.pi = 0; ai.goalCell = gc; ai.repath = time + .8 + Math.random() * .6; }
      if (ai.path) while (ai.pi + 1 < ai.path.length && walkClear(b, ai.path[ai.pi + 1])) ai.pi++;
    } else { ai.path = null; ai.goalCell = -1; }
  }
  function botUpdate(b, dt) {
    const ai = b.ai; if (b.dummy) { b.vel.set(0, 0, 0); return; } // firing-range dummy: never moves, never shoots
    if(b.kind==='limpet'){b.mineT-=dt;if(b.model?.glowMat)b.model.glowMat.color.setHex(Math.sin(time*(b.mineT>0?14:5))>0?0xff3020:0x220400);if(b.mineT<=0&&actors.some(o=>o.alive&&o.team!==b.team&&dist(b,o)<3)){kill(b,b.mineOwner||b,false);}return;}
    if(b.stunT>0){b.vel.multiplyScalar(.7);b.charge=0;return;}
    ai.thinkT -= dt; ai.react -= dt; ai.coverT -= dt; ai.coverCd -= dt; ai.settle = Math.max(0, ai.settle - dt * 1.5);
    if (ai.thinkT <= 0) { ai.thinkT = .2 + Math.random() * .08; think(b); }
    const t = ai.target && ai.target.alive ? ai.target : null; let mx = 0, mz = 0;
    if (!b.static) {
      if (ai.path && ai.pi < ai.path.length) { const wp = ai.path[ai.pi], dx = wp.x - b.pos.x, dz = wp.z - b.pos.z, d = Math.hypot(dx, dz); if (d < .5) ai.pi++; else { mx = dx / d; mz = dz / d; } }
      else if (t && !ai.order && !b.isVip && b.kind !== 'vip') { const dx = t.pos.x - b.pos.x, dz = t.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1, tx = dx / d, tz = dz / d;
        ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = .7 + Math.random() * 1.4; ai.strafe = Math.random() < .2 ? 0 : Math.random() < .5 ? -1 : 1; }
        mx = -tz * ai.strafe * .7; mz = tx * ai.strafe * .7; if (d < (b.weapons[b.cur]?.def.pref ?? 0) * .5) { mx -= tx * .7; mz -= tz * .7; }
        if (solidAt(cellOf(b.pos.x + mx * 1.4), cellOf(b.pos.z + mz * 1.4), b.fly)) { ai.strafe = -ai.strafe; mx = mz = 0; } }
      if(b.kind==='mite'&&t){const d=dist(b,t)||1;mx=(t.pos.x-b.pos.x)/d;mz=(t.pos.z-b.pos.z)/d;if(d<1.5){if(b.chirpT<0){b.chirpT=.5;sfx('mite',b.pos);}else if((b.chirpT-=dt)<=0){kill(b,b,false);}mx=mz=0;}}
      if(b.kind==='breacher'&&t){b.runCd-=dt;if(b.chargeRun<=0&&b.runCd<=0&&dist(b,t)>3){b.runDir.copy(t.pos).sub(b.pos).setY(0).normalize();b.chargeRun=3;b.runCd=6;sfx('breacher',b.pos);}
        if(b.chargeRun>0){b.chargeRun-=dt;mx=b.runDir.x*1.6;mz=b.runDir.z*1.6;if(solidAt(cellOf(b.pos.x+mx*b.r*2),cellOf(b.pos.z+mz*b.r*2),false)){b.stunT=1;b.chargeRun=0;mx=mz=0;log('breacher wall stun');sfx('impact',b.pos);}}
        if(dist(b,t)<2.2&&b.fireCd<=0){damage(t,45*dmgScale(b,t),b,false,WEAPONS.hookaxe);b.fireCd=1.2;}}
      if(b.kind==='walker'&&t){if(dist(b,t)<16)mx=mz=0;if(!ai.spinAt){ai.spinAt=time+1;sfx('walker',b.pos);}}
      const ally = b.team === 0 && b !== P && !b.remote, sp = (ally ? (ai.role === 'follow' && P.alive && dist(b, P) > 8 ? 7.6 : Math.max(b.K.speed, 5)) : b.K.speed) * (b.weapons[b.cur]?.def.moveMult || 1) * (b===P && stage?.carry?.length ? .7 : 1) * (1 + .2 * b.rage), k = Math.min(1, 8 * dt);
      b.vel.x += (mx * sp - b.vel.x) * k; b.vel.z += (mz * sp - b.vel.z) * k; b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; collide(b.pos, b.r, b.fly);
      if (mx || mz) { ai.stuckT += dt; if (ai.stuckT > 1) { if (Math.hypot(b.pos.x - ai.sx, b.pos.z - ai.sz) < .4) { ai.goalCell = -1; ai.repath = 0; b.pos.x += Math.random() - .5; b.pos.z += Math.random() - .5; collide(b.pos, b.r, b.fly); } ai.sx = b.pos.x; ai.sz = b.pos.z; ai.stuckT = 0; } }
      if (b.fly) b.pos.y = (b.kind==='mite'?.65:2.1) + Math.sin(time * 2.3 + b.id) * .22;
    }
    let wy = b.yaw, wp = 0;
    if (t) { const dx = t.pos.x - b.pos.x, dz = t.pos.z - b.pos.z; wy = Math.atan2(-dx, -dz); wp = Math.atan2(t.pos.y + t.aimY - b.pos.y - b.eye, Math.hypot(dx, dz)); }
    else if (ai.hint && ai.hint.alive && !ai.path && !b.static) wy = Math.atan2(-(ai.hint.pos.x - b.pos.x), -(ai.hint.pos.z - b.pos.z));
    else if (Math.abs(b.vel.x) + Math.abs(b.vel.z) > .5) wy = Math.atan2(-b.vel.x, -b.vel.z);
    let dy = wy - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const turn=b.kind==='walker'?1.1:7;if(b.kind!=='breacher'||b.chargeRun<=0)b.yaw += clamp(dy, -turn * dt, turn * dt); b.pitch += (wp - b.pitch) * Math.min(1, 10 * dt);
    if(b.kind==='saboteur'&&(b.mineT-=dt)<=0&&actors.filter(o=>o.alive&&o.kind==='limpet').length<3){const nearObjective=actors.some(o=>o.kind==='guard'&&o.alive&&!o.done&&dist(b,o)<5)||world.doors.some(o=>Math.hypot(o.wx-b.pos.x,o.wz-b.pos.z)<4)||world.consoles.some(o=>Math.hypot(o.wx-b.pos.x,o.wz-b.pos.z)<5);if(nearObjective){const mine=mkActor('limpet',b.team,b.pos.x,b.pos.z,null,'guard');mine.mineOwner=b;mine.mineT=4;b.mineT=14;log('limpet planted');sfx('limpet',b.pos);}else b.mineT=1;}
    if (!b.weapons.length) return;
    let held = false;
    if (t && (b.kind!=='walker'||time>=ai.spinAt) && ai.react <= 0 && Math.abs(dy) < .3) { ai.burstT -= dt; if (ai.burstT <= 0) { ai.firing = !ai.firing; ai.burstT = ai.firing ? .35 + Math.random() * .7 : .2 + Math.random() * (b.team === 1 ? 1 - .5 * dlev : .5); } held = ai.firing; }
    updateWeapon(b, dt, held, held);
  }

  // ------------------------------------------------------------ mission script
  function spawnWave(kinds = []) { for (const k of kinds) spawnFoe(k); }
  function joinAlly(name, kind = 'officer', at = L.player) {
    const existing=actors.find(a=>a.team===0&&a.name===name&&a.alive); if(existing)return existing;
    return mkActor(kind,0,cx(at.x),cx(at.y),name,'follow');
  }
  function spawnEntity(e) {
    if(e._spawned)return; e._spawned=true;
    const a=mkActor(e.kind,e.kind==='vip'?0:1,cx(e.x),cx(e.y),e.name || (e.kind==='vip'?'Dr. Thessaly':null),e.kind==='vip'?'follow':'guard');
    a.tag=e.tag; a.stage=e.stage; a.yaw=Math.random()*6.28; return a;
  }
  function spawnProp(p) {
    if(p._spawned)return; p._spawned=true;
    const a=mkActor(p.kind,p.kind==='guard'||p.kind==='vip'?0:1,cx(p.x),cx(p.y),p.name,p.kind==='vip'?'follow':'guard');a.tag=p.tag;a.stage=p.stage;return a;
  }
  function triggerAlarm(reason) {
    if(alarm || !stage?.alarm)return; alarm=true;
    for(const a of actors)if(a.team===1)a.ai.alert=true;
    spawnWave(stage.reinforce);log('ALARM',reason);sfx('alarm');
  }
  function stageEach(n) { while(st.each<n){ const bark=stage.each&&stage.each[st.each];st.each++;if(bark)say([bark]); } }
  const scn = s => typeof s === 'string' ? { k: s } : s;
  // Set-pieces play where the player can see them (sky.pick: window / sky in the view cone, aimed along the line of sight). Not seeable yet: wait, polled every .3 s,
  // at most SKY_WAIT s, then play at the story anchor anyway. A newer set-piece flushes a waiting one. Co-op joiners get the host's final anchor in the `sky` event.
  const SKY_WAIT = 25; let skyWait = null;
  const skyAt = s => sky.pick(P.pos.x, P.pos.z, P.yaw, s.area ? cx(s.area[0]) : null, s.area ? cx(s.area[1]) : null, scn(s.scene).k);
  function skyGo(s, p) { const k = scn(s.scene).k, a = sky.play(k, p.a); if (a) hostN?.ev('sky', k, a.x, a.z, a.ox, a.oz); log('sky', k, 'anchor', a && a.x | 0, a && a.z | 0, 'inView', p.seen ? 1 : 0, skyWait ? 'deferred, played after ' + (time - skyWait.t0).toFixed(1) + 's' : 'at once'); }
  function skyPlay(s) { if (skyWait) { const w = skyWait; skyGo(w.s, skyAt(w.s)); skyWait = null; } const p = skyAt(s); if (p.seen) skyGo(s, p); else skyWait = { s, t0: time, next: time + .3 }; }
  function skyPoll() { const w = skyWait; w.next = time + .3; const p = skyAt(w.s); if (p.seen || time - w.t0 >= SKY_WAIT) { skyGo(w.s, p); skyWait = null; } }
  function nextStage() {
    const prevStage=stage;
    if(stage?.scene&&scn(stage.scene).at==='done')skyPlay(stage);
    if(stage?.power!=null)powerGoal=stage.power;
    for(const n of stage?.lost||[]){const a=actors.find(a=>a.team===0&&a.name===n&&a.alive);if(a)kill(a);} // story deaths (e.g. Ilyan at Orrin) happen as the stage closes
    if(prevStage?.t==='defend')for(const a of st.targets||[]){a.done=true;log('guard retired',a.name);} // a finished defend stage's props are no longer targets (nor damaged)
    for(const a of actors)if(a.held){a.held=false;a.ai.role='follow';log('freed',a.name);} // a held party is freed when the stage that spawned it is cleared
    // Unfired mid-stage barks are dropped (they used to flood the queue); lines still waiting after 4 s are stale, and the new stage's first line must not wait behind them.
    for(let i=radioQ.length-1;i>=0;i--)if(time-radioQ[i][2]>4)radioQ.splice(i,1);
    if (stage) say(stage.done);
    radioT=0; opts.audit?.({e:'done',i:stageI,time});
    stage = def.stages[++stageI]; exitRing.visible = false; reachAt = null; el.boss.style.display='none';
    if (!stage) { log('followers', squad().map(a => a.name).join(',') || '-'); return finish(true); }
    if(!['kill','waves','hold','defend','use','destroy','reach','boss'].includes(stage.t)){console.warn('[fps] WARN unknown stage type',stage.t);stage={...stage,t:'kill'};}
    st = { wave: 0, timer: stage.timer || stage.time || 0, spawnT: 2.5, phase: 0, n: 0, pi: 0, each:0, arrived:!stage.area||stage.t==='hold', elapsed:0 };
    if (P.alive && !isClient) { cp = { x: P.pos.x, z: P.pos.z, yaw: P.yaw, ammo: P.weapons.map(w => [w.mag, w.reserve]), gren: { ...grenades } }; if (stageI) toast('Checkpoint'); } // every stage boundary is a checkpoint
    if (!skirmish && !isClient) for (const a of actors) if (a.remote && a.alive) a.cp = { ammo: a.weapons.map(w => [w.mag, w.reserve]), gren: { ...a.net.gren } }; // a friend respawns with what they had at stage start, like the host
    for(const e of L.ents)if(e.stage===stageI)spawnEntity(e);
    for(const p of L.props)if(p.stage===stageI&&['core','guard'].includes(p.kind))spawnProp(p);
    for(const p of L.props)if(p.stage===stageI&&p.kind==='held'){const a=mkActor(p.ak||'officer',0,cx(p.x),cx(p.y),p.name,'guard');a.held=true;a.maxHp=a.hp=300;a.maxShield=a.shield=100;}
    for(const ally of stage.allies||[])joinAlly(Array.isArray(ally)?ally[0]:ally,Array.isArray(ally)?ally[1]:'officer');
    for(const n of stage.stay||[]){const a=actors.find(a=>a.team===0&&a.name===n&&a.alive);if(a){a.held=false;a.ai.role='guard';a.ai.alert=true;a.ai.goalCell=-1;a.ai.order={k:'hold',l:'H',x:a.pos.x,z:a.pos.z};log('stay',n);}} // stays behind: holds where it stands and keeps fighting; leaves squad()
    const escortName=stage.escort || (stage.vip?'Dr. Thessaly':null);
    if(escortName){const p=L.props.find(p=>p.kind==='vip'&&p.name===escortName);st.vip=joinAlly(escortName,'vip',p||L.player);const v=st.vip;v.isVip=true;if(v.maxHp<400){v.maxHp=v.hp=400;v.maxShield=v.shield=150;}}
    if(stage.carry){P.cur=P.weapons.findIndex(w=>w.key==='sidearm');P.charge=P.reloadT=0;pendingW=-1;log('carry',stage.carry);}
    if(stage.air){airMax=typeof stage.air==='number'?stage.air:90;if(!prevStage?.air)oxygen=airMax;else oxygen=Math.min(oxygen,airMax);for(const a of actors)if(a.remote)a.air=prevStage?.air?Math.min(a.air??airMax,airMax):airMax;}
    if(stage.alarm){alarm=false;for(const a of actors)if(a.team===1){a.ai.alert=false;a.ai.target=null;a.ai.path=null;}}
    if (stage.t === 'reach') { const pr = stage.at && L.props.find(p => p.name === stage.at || p.kind === stage.at), e = pr || L.exit;
      if(stage.at&&!pr)console.warn('[fps] WARN missing reach prop',stage.at,'using exit');
      reachAt = { x: cx(e.x), z: cx(e.y) }; exitRing.position.set(reachAt.x, .1, reachAt.z); exitRing.visible = true; }
    if(stage.t==='destroy'){
      st.targets=actors.filter(a=>a.kind==='core'&&(a.stage===undefined||a.stage===stageI)&&(!stage.tag||a.tag===stage.tag));
      st.targets=st.targets.filter(a=>a.alive).slice(0,stage.count||Infinity); // each destroy beat counts its own surviving targets
    }
    if(stage.t==='defend'){
      st.targets=actors.filter(a=>a.kind==='guard'&&a.alive&&(a.stage===undefined||a.stage===stageI)&&(!stage.tag||a.tag===stage.tag)).slice(0,stage.count||Infinity);
      for(const a of st.targets)a.done=false;
      if(!st.targets.length){console.warn('[fps] WARN missing defend props, using exit');const p={kind:'guard',...L.exit};st.targets=[spawnProp(p)];}
    }
    if (stage.t === 'boss') { const kind=stage.kind||'archon';st.boss=actors.find(a=>a.team===1&&a.kind===kind&&a.alive&&(a.stage===stageI||a.stage===undefined)); // team 1 only: ally Warden Vrax is also a 'warden'
      if(!st.boss){const p=stage.bossAt||stage.area;st.boss=p?mkActor(kind,1,cx(p[0]),cx(p[1]),stage.bossName,'hunt'):spawnFoe(kind);}
      if(stage.bossName)st.boss.name=stage.bossName;
      el.boss.style.display = 'block'; el.bossN.textContent = st.boss.name;
    }
    if(stage.reinforce&&!stage.alarm&&stage.t!=='use')spawnWave(stage.reinforce);
    if(stage.scene&&scn(stage.scene).at!=='done')skyPlay(stage);
    say(stage.start);opts.audit?.({e:'start',i:stageI,t:stage.t,time,area:stage.area&&Math.hypot(P.pos.x-cx(stage.area[0]),P.pos.z-cx(stage.area[1])),q:radioQ.length});log('stage', stageI, stage.t, stage.text);
  }
  function useConsole(c) {
    if(c.used || stage?.t!=='use')return;
    c.used = true; c.mat.color.set(0x40ffc0); sfx('use'); const n = world.consoles.filter(o => o.used && o.tag === stage.tag).length;
    stageEach(n);
    if (stage.reinforce && !stage.alarm) spawnWave(stage.reinforce);
    // free whoever sits in the cell this console opens (barks still follow the count)
    if (stage.free) { const near=L.props.filter(p=>p.kind==='prisoner'&&p.tag===stage.tag&&!p._freed).sort((a,b)=>Math.hypot(cx(a.x)-c.wx,cx(a.y)-c.wz)-Math.hypot(cx(b.x)-c.wx,cx(b.y)-c.wz))[0],name=near?near.name:stage.free[n-1];if(name){const p=near||L.props.find(p=>p.kind==='prisoner'&&p.name===name);if(p)p._freed=true;const a=joinAlly(name,'officer',p||{x:cellOf(c.wx),y:cellOf(c.wz)});collide(a.pos,a.r+.3,false);log('freed',name);} }
    log('console used', c.label, n);
  }
  function missionTick(dt) {
    if (failT > 0) { failT -= dt; if (failT <= 0) finish(false, failWhy); return; }
    if (skirmish) { objText = opts.range ? 'Shoot the dummy: damage shows over its head' : scoreLimit === Infinity ? 'Team deathmatch — <em>no score limit</em>' : `Team deathmatch — first to <em>${scoreLimit}</em>`; if (score[0] >= scoreLimit || score[1] >= scoreLimit) finish(score[0] >= scoreLimit); return; }
    if (!stage) return;
    const active=stage;
    if(st.vip&&!st.vip.alive)return finish(false,st.vip.name+' was lost.');
    if(stage.air){const tile=cellOf(P.pos.x)+cellOf(P.pos.z)*W;if(L.pressure?.[tile])oxygen=Math.min(airMax,oxygen+dt*15);else oxygen-=dt;
      if(oxygen<20&&time-(st.lowAir||-9)>4){st.lowAir=time;sfx('airlow');log('low oxygen warning');}
      if(oxygen<=0&&P.alive){oxygen=0;P.hp=P.shield=0;kill(P);log('suit oxygen exhausted');}
      if(!isClient)for(const a of actors)if(a.remote&&a.alive){const t=cellOf(a.pos.x)+cellOf(a.pos.z)*W; a.air??=airMax;if(L.pressure?.[t])a.air=Math.min(airMax,a.air+dt*15);else a.air-=dt;if(a.air<=0){a.air=0;a.hp=a.shield=0;kill(a);log('suit oxygen exhausted',a.name);}}}
    let foes = 0; for (const a of actors) if (a.alive && a.team === 1 && !a.static && !a.remote) foes++;
    let extra = '';
    if(!st.arrived){const d=Math.hypot(P.pos.x-cx(stage.area[0]),P.pos.z-cx(stage.area[1]));if(d<7){st.arrived=true;opts.audit?.({e:'arrive',time});log('stage area reached',stageI);}else{objText=esc(stage.text)+` — <em>${Math.ceil(d)}m</em>`;return;}}
    st.elapsed+=dt;
    if(stage.alarm&&!alarm&&st.seenSince){if(time-st.seenLast>.6)st.seenSince=0;else if(time-st.seenSince>=1.5)triggerAlarm('seen for 1.5s');}
    if(!['waves','use','destroy','hold','defend'].includes(stage.t)&&stage.each)stageEach(Math.floor(st.elapsed/4));
    switch (stage.t) {
      case 'kill': extra = `${foes} hostiles`; if (!foes) nextStage(); break;
      case 'waves': extra = `wave ${Math.max(1, st.wave)}/${stage.waves.length} · ${foes} hostiles`;
        if (!foes) { if (st.wave >= stage.waves.length) nextStage(); else if ((st.spawnT -= dt) <= 0) { spawnWave(stage.waves[st.wave]);stageEach(++st.wave);st.spawnT = 3; } } break;
      case 'hold': case 'defend': {
        if(stage.t==='defend'&&!st.targets.some(a=>a.alive))return finish(false,'All protected objectives were destroyed.');
        st.timer -= dt; extra = `${Math.max(0, Math.ceil(st.timer))}s`;
        if(stage.t==='defend'){const lm=actors.filter(a=>a.kind==='limpet'&&a.alive);if(lm.length)extra+=` · LIMPETS ${lm.length}`;}
        if(stage.t==='defend')extra+=' · '+st.targets.filter(a=>a.alive).map(a=>`${a.name} ${Math.max(0,a.hp|0)}`).join(' / ');
        if(stage.each)stageEach(Math.floor((1-Math.max(0,st.timer)/(stage.time||1))*stage.each.length));
        const pool=stage.pool||['trooper'];if ((st.spawnT -= dt) <= 0 && foes < (stage.cap||6)) { for (let i = 0; i < Math.min(3,(stage.cap||6)-foes); i++) spawnFoe(pool[st.pi++ % pool.length]); st.spawnT = 7; }
        if (st.timer <= 0) nextStage(); break; }
      case 'use': { const all = world.consoles.filter(c => c.tag === stage.tag), n = all.filter(c => c.used).length,total=stage.count||all.length;extra=`${n}/${total}`;if(n>=total)nextStage();break; }
      case 'destroy': {const n=st.targets.filter(a=>!a.alive).length,tot=st.targets.length;extra=`${n}/${tot}`;stageEach(n);if(n===tot)nextStage();break;}
      case 'reach': if (stage.timer) { st.timer -= dt; extra = `${Math.max(0, Math.ceil(st.timer))}s`; if (st.timer <= 0) return finish(false, 'You did not make it out in time.'); }
        if (P.alive && Math.hypot(P.pos.x - reachAt.x, P.pos.z - reachAt.z) < 2.4 && (!st.vip || dist(st.vip,P)<9)) nextStage(); break;
      case 'boss': { const b=st.boss;el.bossI.style.width=Math.max(0,b.hp/b.maxHp*100)+'%';const ph=stage.phases?.[st.phase];
        if(ph&&b.alive&&b.hp/b.maxHp<=ph.at){st.phase++;b.rage=st.phase;b.shield=b.maxShield;spawnWave(ph.adds);say(ph.say);fx.explode(b.pos.clone().setY(1.5),3,0xffc040);shake=1.2;log('boss phase',st.phase,b.kind);}
        if(!b.alive)nextStage();break;}
    }
    if(stage && stage===active){objText=esc(stage.text)+(extra?` — <em>${extra}</em>`:'');el.timer.style.display=stage.timer?'block':'none';if(stage.timer)el.timer.textContent=Math.max(0,st.timer).toFixed(1);}
  }
  function defuse(o) { o.alive = false; o.hp = 0; if (o.model) o.model.group.visible = false; sfx('use'); log('limpet defused'); }
  function interact() {
    if(nearLimpet)return defuse(nearLimpet);
    if(nearAir){oxygen=airMax;sfx('air');log('oxygen refilled');return;}
    if (nearCon) return useConsole(nearCon);
    if (nearPad) { const i = world.pads.indexOf(nearPad), t = def.pads[i]; nearPad.read = true; nearPad.mesh.material.color.set(0x3a7080); reading = true; sfx('use');
      el.padv.innerHTML = `<h3>${esc(t[0])}</h3><p>${esc(t[1])}</p><small>E — CLOSE</small>`; el.padv.style.display = 'block'; }
  }
  function closePad() { reading = false; el.padv.style.display = 'none'; }
  function findNear() {
    nearCon = nearPad = nearAir = nearLimpet = null; if (!P.alive || skirmish) return;
    const useTag = stage ? (stage.t === 'use' ? stage.tag ?? '' : null) : clientN ? clientN.ct : null; // a client learns the active console tag from the host
    if (useTag !== null) for (const c of world.consoles) if (!c.used && (c.tag ?? '') === useTag && Math.hypot(c.wx - P.pos.x, c.wz - P.pos.z) < 3.2) nearCon = c;
    let msg = '';
    if(stage?.air||netAir>=0)for(const p of L.props)if(p.kind==='air'&&Math.hypot(cx(p.x)-P.pos.x,cx(p.y)-P.pos.z)<3.5){nearAir=p;msg='<b>E</b> — Refill suit oxygen';if(auto){oxygen=airMax;}}
    for(const o of actors)if(o.kind==='limpet'&&o.alive&&Math.hypot(o.pos.x-P.pos.x,o.pos.z-P.pos.z)<2.6){nearLimpet=o;msg='<b>E</b> — Defuse limpet charge'+(o.mineT>0?` (arms in ${Math.ceil(o.mineT)}s)`:' (ARMED)');}
    if(nearLimpet&&auto)defuse(nearLimpet);
    if (nearCon) { const vip = st.vip; if (vip && dist(vip, P) > 9) { nearCon = null; msg = 'Wait for '+esc(vip.name); } else msg = `<b>E</b> — ${esc(nearCon.label)}`; }
    else for (const p of world.pads) if (Math.hypot(p.wx - P.pos.x, p.wz - P.pos.z) < 2.2) { nearPad = p; msg = '<b>E</b> — Read datapad'; }
    el.prompt.innerHTML = msg; el.prompt.style.display = msg ? 'block' : 'none';
    if (auto && nearCon) useConsole(nearCon);
  }

  // ------------------------------------------------------------ setup actors
  function staticProp(p) {
    if(p.kind==='air'){const m=giTree(models.station('air'));m.position.set(cx(p.x),0,cx(p.y));scene.add(m);}
    else if(p.kind==='vrax'){const m=giTree(models.actor('warden',1,1.14));m.group.position.set(cx(p.x),0,cx(p.y));scene.add(m.group);}
  }
  if (isClient) { for (const p of L.props) staticProp(p); } // everything alive comes from the host's snapshots
  else if (skirmish) {
    const na = opts.range ? 0 : clamp(opts.allies | 0, 0, 100), ne = clamp(opts.enemies | 0 || 1, 1, 100), big = na + ne > 60, N0 = L.spawns[0].length, N1 = L.spawns[1].length, nm = (t, i) => SKIRMISH_NAMES[t][i % SKIRMISH_NAMES[t].length] + (i >= SKIRMISH_NAMES[t].length ? ' ' + (1 + i / SKIRMISH_NAMES[t].length | 0) : '');
    const nr = opts.robots == null ? -1 : clamp(opts.robots | 0, 0, na), isFrame = i => nr < 0 ? i % 4 === 3 : Math.floor((i + 1) * nr / na) > Math.floor(i * nr / na); // opts.robots = how many allies are Atlas Frames (spread evenly)
    for (let i = 0; i < na; i++) { const s = L.spawns[0][(i + 1) % N0], at = spreadAt(s, big ? (i + 1) / N0 | 0 : 0), a = mkActor(isFrame(i) ? 'frame' : i === 0 ? 'torv' : 'officer', 0, at.x, at.z, isFrame(i) ? 'Frame H' + (i >> 2) + '-' + (10 + i) : nm(0, i), 'hunt'); if (i % 3 === 2 && a.kind === 'officer') { a.weapons[0] = { key: 'scatter', def: WEAPONS.scatter, mag: 6, reserve: 0 }; } }
    if (opts.range) { const s = L.spawns[1][0]; dummy = mkActor('trooper', 1, cx(s.x), cx(s.y), 'Target Dummy', 'hunt'); dummy.dummy = true; dummy.yaw = Math.PI; dummy.dmg = dummy.last = 0; dummy.dmgT = -1; } // TEST mode: one unkillable, motionless target
    else for (let i = 0; i < ne; i++) { const s = L.spawns[1][i % N1], at = spreadAt(s, big ? i / N1 | 0 : 0); mkActor(foes[i % foes.length], 1, at.x, at.z, nm(1, i), 'hunt'); }
  } else {
    (def.allies||[]).forEach((entry,i)=>{const [name,kind]=Array.isArray(entry)?entry:[entry,/Torv/.test(entry)?'torv':'officer'];const s=L.spawns[0][i%L.spawns[0].length];joinAlly(name,kind,s);});
    for (const e of L.ents) if(e.stage===undefined)spawnEntity(e);
    for (const p of L.props) { if(['core','guard'].includes(p.kind)&&p.stage===undefined)spawnProp(p); else staticProp(p); }
    say(def.intro);
  }
  if (!isClient) { for (const p of L.pickups) addPickup(p.type, cx(p.x), cx(p.y)); for (const [x, z] of shieldSpots()) addPickup('shield', x, z); }
  P.yaw = (() => { const g = findPath(P.pos.x, P.pos.z, cx(W / 2), cx(H / 2), false); const w = g && g[Math.min(2, g.length - 1)]; return w ? Math.atan2(-(w.x - P.pos.x), -(w.z - P.pos.z)) : 0; })();
  const mapImg = (() => { const k = 5, c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = L.t[x + y * W]; if (t === VOID) continue; g.fillStyle = t === FLOOR ? 'rgba(255,255,255,.14)' : t === DOOR ? 'rgba(255,255,255,.3)' : t === CRATE || t === CONSOLE ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.5)'; g.fillRect(x * k, y * k, k, k); }
    return c; })();

  // ------------------------------------------------------------ per-frame sim
  function toCheckpoint() { // after respawn(): the stage-start spot, ammo/grenades as they were then (weapons found since keep the full refill), air topped up; the world stays as it is
    P.pos.set(cp.x, 0, cp.z); P.yaw = cp.yaw; P.weapons.forEach((w, i) => { if (cp.ammo[i]) [w.mag, w.reserve] = cp.ammo[i]; }); Object.assign(grenades, cp.gren); oxygen = airMax;
    toast('Back at checkpoint'); log('checkpoint respawn', stageI, P.pos.x.toFixed(1), P.pos.z.toFixed(1));
  }
  function updatePlayer(dt) {
    const a = P;
    if (!a.alive) { a.deadT += dt; a.eye += (.35 - a.eye) * Math.min(1, 4 * dt); if ((skirmish || cp) && !isClient && (a.respawnT -= dt) <= 0) { respawn(a); a.eye = 1.62; if (!skirmish) toCheckpoint(); } return; }
    if (auto) { if (!opts.idle) botUpdate(a, dt); a.crouch = !!inCover(a); } // opts.idle: debug, leaves the player standing (screenshots)
    else {
      let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); const l = Math.hypot(f, s) || 1; f /= l; s /= l;
      a.crouch = !!(keys.KeyC || keys.ControlLeft || inCover(a)); // behind your own turret shield you crouch by yourself
      const sprint = !!keys.ShiftLeft && f > 0 && !a.crouch && !aiming && !stage?.carry && !mouse0, // firing cancels the sprint
         sp = a.crouch ? 2.6 : sprint ? 7.6 : aiming ? 3.4 : 5, speedMult=(a.weapons[a.cur].def.moveMult||1)*(stage?.carry ? .7 : 1), sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
      const k = Math.min(1, (a.onGround ? 12 : 2.5) * dt); a.vel.x += ((-sy * f + cy * s) * sp * speedMult - a.vel.x) * k; a.vel.z += ((-cy * f - sy * s) * sp * speedMult - a.vel.z) * k;
      if (a.onGround && keys.Space) { a.vel.y = 6.4; a.onGround = false; sfx('jump'); }
      a.vel.y -= 20 * dt; a.pos.y += a.vel.y * dt;
      if (a.pos.y <= 0) { if (!a.onGround) { if (a.vel.y < -5) shake += .3; sfx('step', null, .8); } a.pos.y = 0; a.vel.y = 0; a.onGround = true; }
      a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; collide(a.pos, a.r, false);
      updateWeapon(a, dt, mouse0, pressed); pressed = false;
      const sp2 = Math.hypot(a.vel.x, a.vel.z); if (a.onGround) { bob += sp2 * dt * 1.9; stepD += sp2 * dt; if (stepD > 2.3) { stepD = 0; sfx('step', null, a.crouch ? .25 : .55); } }
    }
    const eT = a.crouch ? 1.05 : 1.62; a.eye += (eT - a.eye) * Math.min(1, 12 * dt); a.headY = a.eye + .08; a.bodyHi = a.eye - .1; a.aimY = a.eye - .45;
    if (lowerT > 0) { lowerT -= dt; if (lowerT <= 0 && pendingW >= 0) { a.cur = pendingW; pendingW = -1; } }
    if (!isClient) collect(a);
  }
  let toastT = 0; function toast(t) { if (t === 'AMMO FULL' || t === 'HEALTH FULL') { if (time < toastT) return; toastT = time + 1.5; } else toastT = 0; el.pk.textContent = t; el.pk.className = 'pk num'; void el.pk.offsetWidth; el.pk.className = 'pk num on'; }
  function collect(a) { // pickups within reach of a human actor (the host player, or a co-op friend's body)
    for (const p of pickups) { if (!p.on || Math.hypot(p.x - a.pos.x, p.z - a.pos.z) > 1.3 ) continue;
      if (p.type === 'shield') { if (a.kit) { if (a.isPlayer) toast('SHIELD CARRIED'); continue; } a.kit = p.hp || SHIELD.hp; log('shield taken', a.name, a.kit | 0); if (a.isPlayer) toast('TURRET SHIELD · F TO DEPLOY'); }
      else if (p.type === 'health') { if (a.hp >= a.maxHp) { if (a.isPlayer) toast('HEALTH FULL'); continue; } a.hp = Math.min(a.maxHp, a.hp + 45); if (a.isPlayer) toast('+45 HEALTH'); }
      else { let any = false; const got = []; // Vharek drops also feed UEN guns (so kill drops always help); UEN crates skip Vharek-pool guns. Current weapon first, empty guns included.
        for (const w of [a.weapons[a.cur], ...a.weapons.filter((_, i) => i !== a.cur)]) { const cap = w.def.reserve * 1.5; if (w.def.melee || w.key === 'sidearm' || (w.def.pool === 'vharek' && p.type !== 'vharek') || w.reserve >= cap) continue;
          const n = Math.min(cap, w.reserve + Math.ceil(w.def.mag * 1.5)) - w.reserve; w.reserve += n; any = true; got.push('+' + n + ' ' + w.def.name.toUpperCase()); }
        const G = a.remote ? a.net.gren : grenades, gk = grenadeTopUp(G, issued, GRENADES[a.remote ? a.net.gi : grenadeI], GRENADES); // any ammo box: +1 grenade (selected type) while under 3 in total
        if (gk) { G[gk]++; any = true; got.push('+1 ' + WEAPONS[gk].name.toUpperCase()); }
        if (!any) { if (a.isPlayer) toast('AMMO FULL'); continue; } if (a.isPlayer) toast(got.slice(0, 2).join(' · ') + (got.length > 2 ? ' · +' + (got.length - 2) + ' MORE' : '')); }
      p.on = false; p.mesh.visible = false; p.t = opts.range ? .3 : skirmish ? (p.type === 'shield' ? SHIELD_RESPAWN : 20) : 1e9; /* range: the ammo box is back at once */ sfx('pickup', a.isPlayer ? null : a.pos); }
  }
  // ------------------------------------------------------------ turret shield (item 21): pickup -> F places it ahead of you -> solid, absorbs enemy fire from the front, never regenerates
  function addShield(team, x, z, yaw, hp, id) { const s = mkShield(id ?? shId++, team, x, z, yaw, hp); s.m = models.shield(team); giTree(s.m.group); s.m.group.position.set(x, 0, z); s.m.group.rotation.y = yaw; scene.add(s.m.group); shields.push(s); return s; }
  function removeShield(s) { const i = shields.indexOf(s); if (i >= 0) shields.splice(i, 1); scene.remove(s.m.group); s.m.pane.material.dispose(); }
  function hurtShield(s, amt, at) {
    if (s.hp <= 0 || isClient) return; s.hp = Math.max(0, s.hp - amt); s.fl = .2; fx.burst(at, 5, TEAM_COL[s.team], 3, .3); const sp = { x: s.x, y: 1, z: s.z };
    if (s.hp > 0) { sfx('slabhit', sp, .7); log('shield hit', s.id, s.hp | 0); return; }
    fx.explode(v1.set(s.x, .8, s.z), 1.3, TEAM_COL[s.team]); sfx('slabbreak', sp, 1); log('shield broken', s.id); removeShield(s);
  }
  function placeShield(a) { // host/solo only (a co-op friend's F arrives as a counter and calls this for their body)
    if (!a.alive || isClient) return false;
    if (!a.kit) { let s = null, bd = 2.5; for (const o of shields) { const d = Math.hypot(o.x - a.pos.x, o.z - a.pos.z); if (o.team === a.team && d < bd) { bd = d; s = o; } } // F next to your side's shield picks it up, damage and all (a.kit = its hp)
      if (!s) return false; removeShield(s); a.kit = s.hp; sfx('pickup', a.isPlayer ? null : a.pos); log('shield picked up', a.name, s.id, s.hp | 0); if (a.isPlayer) toast(`SHIELD PICKED UP · ${Math.ceil(s.hp)} HP · F TO DEPLOY`); return true; }
    const fx_ = -Math.sin(a.yaw), fz_ = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
    for (const d of [SHIELD.reach, 1.1]) { const x = a.pos.x + fx_ * d, z = a.pos.z + fz_ * d;
      if (![-1.2, -.6, 0, .6, 1.2].every(u => L.get(cellOf(x + rx * u), cellOf(z + rz * u)) === FLOOR) || shields.some(o => Math.hypot(o.x - x, o.z - z) < 1.2)) continue; // only on open floor (not a doorway), never on top of another shield
      const s = addShield(a.team, x, z, a.yaw, a.kit); a.kit = 0; sfx('door', { x, y: 1, z }, .8); log('shield placed', a.name, s.id, x.toFixed(1), z.toFixed(1)); if (a.isPlayer) toast('SHIELD DEPLOYED'); return true; }
    if (a.isPlayer) toast('NO ROOM FOR SHIELD'); return false;
  }
  function stepShields(dt) { for (const s of shields) { s.fl = Math.max(0, s.fl - dt); s.m.pane.material.opacity = .03 + .09 * s.hp / s.max + s.fl * 1.2; } }
  const inCover = a => shields.length ? shields.find(s => s.team === a.team && behindShield(s, a.pos.x, a.pos.z, a.yaw)) : null;
  function shieldSpots() { // pickup positions, host/solo: campaign = a table by mission (SHIELD_STAGES), skirmish = seeded random floor cells; deterministic, every one reachable from the start
    const out = [];
    if (skirmish) { let sd = [...String(def.id || def.name)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261); const rnd = () => ((sd = Math.imul(sd ^ sd >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
      for (let t = 0; t < 600 && out.length < SHIELD_SKIRMISH; t++) { const x = rnd() * W | 0, y = rnd() * H | 0; if (!walkable(x, y, false)) continue; const px = cx(x), pz = cx(y);
        if (Math.hypot(px - P.pos.x, pz - P.pos.z) < 8 || out.some(o => Math.hypot(o[0] - px, o[1] - pz) < 14) || !findPath(P.pos.x, P.pos.z, px, pz, false)) continue; out.push([px, pz]); } }
    else for (const j of SHIELD_STAGES[def.index] || []) { const ar = def.stages[j]?.area, pth = ar && findPath(cx(ar[0]), cx(ar[1]), P.pos.x, P.pos.z, false), w = pth?.length && pth[Math.min(3, pth.length - 1)]; if (w) out.push([w.x, w.z]); }
    return out;
  }
  function animate(a, dt) {
    const m = a.model; if (!m) return;
    if (animLod && a.alive && !a.remote) { const dx = a.pos.x - camera.position.x, dz = a.pos.z - camera.position.z, d2 = dx * dx + dz * dz, behind = dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw) > 0, n = d2 > 2000 ? 8 : d2 > 600 || (behind && d2 > 36) ? 4 : d2 > 150 ? 2 : 1;
      a.animDt = (a.animDt || 0) + dt; if ((stepN + a.id) % n) { m.group.position.copy(a.pos); m.group.rotation.y = a.yaw; return; } dt = a.animDt; a.animDt = 0; }
    if (m.update) { // skinned glTF human (fps-humans.js) animates itself from this state
      if (a.alive) { m.group.position.copy(a.pos); m.group.rotation.set(0, a.yaw, 0); } else a.deadT += dt;
      const sp = Math.hypot(a.vel.x, a.vel.z), fx_ = -Math.sin(a.yaw), fz_ = -Math.cos(a.yaw);
      if (a.alive || a.deadT <= 7 || skirmish) m.update(dt, { alive: a.alive, deadT: a.deadT, speed: sp, fwd: sp > .2 ? (a.vel.x * fx_ + a.vel.z * fz_) / sp : 1, pitch: a.pitch, flinch: a.flinch, firing: a.flashT > 0, crouch: !!a.crouch, time, cam: camera.position });
      if (!a.alive && a.deadT > 7 && !skirmish) m.group.visible = false;
      a.flinch = Math.max(0, a.flinch - dt * 5); if (m.flash) { a.flashT -= dt; m.flash.visible = a.alive && a.flashT > 0; }
      return;
    }
    const ease = (o, t, r = 7) => { o.rotation.x += (t - o.rotation.x) * Math.min(1, r * dt); };
    if (!a.alive) { a.deadT += dt;
      if (a.fly) { a.vel.y -= 12 * dt; a.pos.y = Math.max(.3, a.pos.y + a.vel.y * dt); m.group.rotation.z += dt * 5; m.group.position.copy(a.pos); if (m.blob) m.blob.visible = false; }
      else if (m.upper) { // crumple: knees buckle, torso folds, body tips over backwards with a slight twist
        const f = Math.min(1, a.deadT / .6), e = f * f, side = a.id % 2 ? 1 : -1; m.group.rotation.x = e * 1.42; m.group.rotation.z = e * .3 * side;
        m.group.position.set(a.pos.x, .16 * e * a.sc - Math.max(0, a.deadT - 5) * .3, a.pos.z);
        ease(m.legL, -.55); ease(m.legR, .25); ease(m.shinL, -1.1); ease(m.shinR, -.45); ease(m.upper, -.3); ease(m.head, .4); m.upper.rotation.y += (side * .35 - m.upper.rotation.y) * Math.min(1, 5 * dt); }
      if (a.deadT > 7 && !skirmish) m.group.visible = false;
      if (m.anim) m.anim(a, time, dt);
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
    if (m.anim) m.anim(a, time, dt);
    a.flinch = Math.max(0, a.flinch - dt * 5);
    if (m.flash) { a.flashT -= dt; m.flash.visible = a.flashT > 0; if (a.flashT > 0) m.flash.rotation.z = Math.random() * 6; }
  }
  function stepDoors(dt) {
    for (const d of world.doors) d.near = false;
    for (const a of actors) { if (!a.alive || a.static) continue; for (const d of world.doors) if (!d.near && Math.abs(d.wx - a.pos.x) < 3.4 && Math.abs(d.wz - a.pos.z) < 3.4) d.near = true; }
    for (const d of world.doors) { const o = d.open; d.open = clamp(o + (d.near ? 4 : -2.5) * dt, 0, 1); if (d.open !== o) { d.mesh.position.y = WALL_H / 2 + d.open * (WALL_H - .25); if ((o === 0 || o === 1) && d.wx) sfx('door', v1.set(d.wx, 1, d.wz), .6); } }
  }
  function pumpRadio(dt) {
    if (radioQ.length && (radioT -= dt) <= 0) { const [who, text, tq] = radioQ.shift(), d = document.createElement('div'); if (/VRAX|SOOL/.test(who)) d.className = 'foe'; d.innerHTML = `<b>${esc(who)}</b>${esc(text)}`; el.radio.append(d); radioEls.push({ d, t: time + 4 + text.length * .045 }); radioT = 1.5 + text.length * .02; comms.push([who, text]); opts.audit?.({e:'bark',time,lag:time-tq,who}); sfx('radio'); if (radioEls.length > 3) radioEls.shift().d.remove(); }
  }
  const decayFx = dt => { recoil *= Math.exp(-9 * dt); vmKick *= Math.exp(-13 * dt); shake *= Math.exp(-7 * dt); dmgFlash *= Math.exp(-2.5 * dt); };
  // client tick: no AI, no stages. Mirror actors glide along the host's snapshots, the local player moves by prediction, and its state goes back to the host.
  function clientStep(dt) {
    time += dt; clientN.interp(dt); stepDoors(dt); updatePlayer(dt); stepShields(dt); for (const a of actors) animate(a, dt); clientN.update(dt);
    for (const p of pickups) if (p.on) { p.mesh.rotation.y += dt * 1.5; p.mesh.position.y = .9 + Math.sin(time * 2 + p.x) * .08; }
    pumpRadio(dt); decayFx(dt);
  }
  // sim cost per step (logged every 10 s in autoplay: `sim avg/peak ms`; headless only means anything with budget `real`)
  let simT = 0, simN = 0, simPk = 0, pathBudget = Infinity;
  function timedStep(dt) { const t0 = performance.now(); step(dt); const d = performance.now() - t0; simT += d; simN++; if (d > simPk) simPk = d; }
  function step(dt) {
    stepN++; animLod = skirmish && actors.length > 60; pathBudget = animLod ? 6 : Infinity; // BFS searches per step in big battles; bots over budget keep their old path and retry next think
    time += dt; if (skyWait && time >= skyWait.next) skyPoll(); grenadeCd-=dt; if(grenadeHeld){grenadeCook+=dt;if(grenadeCook>=WEAPONS[grenadeHeld].fuse)throwGrenade();}
    for(let i=smoke.length-1;i>=0;i--){const c=smoke[i];c.life-=dt;if(c.life<=0){smoke.splice(i,1);continue;}if(tscale<3&&!fx.smokeCloud)for(let j=0;j<3;j++)fx.smoke(c.pos.x+(Math.random()-.5)*c.radius,c.pos.y+(Math.random()-.5)*2,c.pos.z+(Math.random()-.5)*c.radius,0,.12,0,2,c.radius*.9,.25,0x737780);}
    for(const a of actors){if(a.team===1&&a.model&&a.alive&&!a.static&&!a.fly){const on=!!stage?.alarm&&!alarm&&!a.ai.alert;if(on&&!a.cone){a.cone=new THREE.Mesh(coneG,coneM);a.cone.position.y=.06;a.cone.layers.set(1);a.model.group.add(a.cone);}if(a.cone)a.cone.visible=on;}
      if(a.kind==='bulwark'&&a.model?.setShield&&a.alive){const f=a.slabT>0?0:a.slab/a.K.slab;if(f!==a._shv){a._shv=f;a.model.setShield(f);}}
      a.stunT=Math.max(0,a.stunT-dt);a.slabT=Math.max(0,a.slabT-dt);if(a.kind==='mite'&&!a.alive&&a.chirpT>=0){a.chirpT-=dt;if(a.chirpT<=0){a.chirpT=-1;boom(a.pos.clone(),WEAPONS.mite_charge,a);}}}
    stepDoors(dt); updatePlayer(dt); stepShields(dt); if (auto && P.kit && P.ai.target && P.alive) placeShield(P); // the autoplay bot deploys it when it has a target
    for (const a of actors) {
      if (a.alive) { const rr=repairRate(a,time-(a.hitT??-99)); if(rr&&a.hp<a.maxHp)a.hp=Math.min(a.maxHp,a.hp+rr*dt); if (a.remote) remoteUpdate(a, dt); else if (!a.isPlayer) botUpdate(a, dt); if (a.maxShield && (a.shieldT -= dt) <= 0 && a.shield < a.maxShield) { if (a.isPlayer && a.shield === 0) sfx('recharge'); a.shield = Math.min(a.maxShield, a.shield + 28 * dt); } }
      else if ((skirmish || a.remote) && !a.isPlayer && (a.respawnT -= dt) <= 0) respawn(a);
      animate(a, dt);
    }
    for (let i = 0; i < actors.length; i++) { const a = actors[i]; if (!a.alive) continue; // separation
      for (let j = i + 1; j < actors.length; j++) { const b = actors[j]; if (!b.alive || a.fly !== b.fly) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, m = a.r + b.r; if (dx * dx + dz * dz >= m * m) continue; const d = Math.hypot(dx, dz); if (d < 1e-4) continue;
        const p = (m - d) / d * .5, wa = a.static ? 0 : b.static ? 2 : 1, wb = b.static ? 0 : a.static ? 2 : 1; a.pos.x -= dx * p * wa; a.pos.z -= dz * p * wa; b.pos.x += dx * p * wb; b.pos.z += dz * p * wb; } }
    updateProjs(dt);
    if (tscale < 3 && (ventT -= dt) <= 0) { ventT = .09; for (const v of world.vents) if (Math.random() < .5 && Math.abs(v.x - P.pos.x) + Math.abs(v.z - P.pos.z) < 26) fx.smoke(v.x, .12, v.z, v.nx * .5 + (Math.random() - .5) * .2, .7 + Math.random() * .4, v.nz * .5 + (Math.random() - .5) * .2, 1.5 + Math.random(), .55, .11, 0xb4bcc4); }
    for (const p of pickups) { if (p.on) { p.mesh.rotation.y += dt * 1.5; p.mesh.position.y = .9 + Math.sin(time * 2 + p.x) * .08; } else if ((p.t -= dt) <= 0 && !p.temp) { p.on = true; p.mesh.visible = true; } }
    for (let i = pickups.length; i--;) if (pickups[i].temp && !pickups[i].on) { scene.remove(pickups[i].mesh); pickups.splice(i, 1); } // collected drops are gone for good (the co-op snap lists only p.on)
    if (!skirmish && !isClient) for (let i = actors.length; i--;) { const a = actors[i]; if (!a.alive && a.deadT > 7 && a.model && !a.isPlayer && !a.remote && !a.static && a !== st?.vip && a !== st?.boss) { freeModel(a); actors.splice(i, 1); } } // campaign corpses: hidden after 7 s, now gone (keeps loops and co-op snaps short)
    missionTick(dt);
    pumpRadio(dt); decayFx(dt);
    if (auto && time > (opts.maxTime || 1800)) { log('autoplay timeout', objText, 'near', nearCon && nearCon.label, 'path', P.ai.path && P.ai.path.length, 'target', P.ai.target && P.ai.target.name); finish(false, 'autoplay timeout'); }
    if (auto && time - lastLog > 10) { lastLog = time; let a0 = 0, a1 = 0; for (const a of actors) if (a.alive) a.team ? a1++ : a0++;
      log(`t=${time | 0}s pos=${P.pos.x.toFixed(1)},${P.pos.z.toFixed(1)} hp=${P.hp | 0} shots=${shots} hits=${hits} kills=${P.kills} alive ${a0}v${a1} stage=${stageI} score=${score} sim=${(simT / Math.max(1, simN)).toFixed(2)}/${simPk.toFixed(1)}ms actors=${actors.length}${infoOn ? ` gl=${renderer.info.render.calls}calls/${renderer.info.render.triangles}tris tex=${renderer.info.memory.textures} geo=${renderer.info.memory.geometries} adapt=${post && q.post && q.adapt ? post.adaptValue() : '-'}` : ''}`); simT = simN = simPk = 0; }
  }
  function hud() {
    const w = P.weapons[P.cur];
    el.sh.style.width = P.shield / P.maxShield * 100 + '%'; el.hp.style.width = Math.max(0, P.hp) / P.maxHp * 100 + '%'; el.hpB.classList.toggle('lo', P.hp < 35);
    el.shn.textContent = P.shield | 0; el.hpn.textContent = Math.max(0, P.hp) | 0; const mx = w.def.mag || 1, nS = w.def.melee ? 1 : Math.min(mx, 30), reloading = P.reloadT > 0 && !w.def.melee;
    if (el.mag.dataset.k !== w.key) { el.mag.dataset.k = w.key; el.mag.innerHTML = '<i></i>'.repeat(nS); }
    const fillN = w.def.melee ? nS : Math.ceil((reloading ? 1 - P.reloadT / w.def.reload : w.mag / mx) * nS - 1e-6); [...el.mag.children].forEach((e, i) => e.classList.toggle('on', i < fillN));
    const dry = !w.def.melee && w.mag + w.reserve === 0 && w.key !== 'sidearm'; wrapAmmo.classList.toggle('mt', dry || (!w.def.melee && !reloading && w.mag === 0)); wrapAmmo.classList.toggle('lo', !w.def.melee && w.mag > 0 && w.mag <= Math.max(1, mx * .25));
    el.am.style.width = (w.def.melee || w.key === 'sidearm' ? 100 : Math.min(100, w.reserve / ((w.def.reserve || w.def.mag) * 1.5) * 100)) + '%';
    el.ammoN.innerHTML = w.def.melee ? '<small>MELEE</small>' : P.reloadT > 0 ? '<small>RELOAD</small>' : `${w.mag}<small> / ${w.key === 'sidearm' ? '∞' : w.reserve}</small>`; el.ammoW.textContent = w.def.name;
    el.slots.innerHTML = P.weapons.map((x, i) => `<i class="${i === P.cur ? 'on' : ''}${x.mag + x.reserve === 0 ? ' mt' : ''}">${'1234567890-='[ARSENAL.indexOf(x.key)]}</i>`).join('');
    const cov = inCover(P); el.vit.classList.toggle('cov', !!cov); if (cov) { el.shdn.textContent = cov.hp | 0; el.shb.style.width = cov.hp / cov.max * 100 + '%'; }
    el.obj.innerHTML = objText;
    el.gear.textContent=(stage?.alarm?(alarm?'ALARM':'UNDETECTED')+' · ':'')+(stage?.air||netAir>=0?'O₂ '+Math.max(0,Math.ceil(stage?.air?oxygen:netAir))+'s · ':'')+(stage?.carry?'CARRY: '+stage.carry+' · ':'')+(P.kit?'SHIELD · F · ':'')+ (issued.some(k=>GRENADES.includes(k))?WEAPONS[GRENADES[grenadeI]].name+'\u00a0×'+grenades[GRENADES[grenadeI]]+' ·\u00a0G\u00a0/\u00a0H':'');
    if (skirmish && !opts.range) el.score.innerHTML = `<span class="a">${score[0]} <small>UEN</small></span><span class="b"><small>DOMINION</small> ${score[1]}</span>`;
    while (radioEls.length && radioEls[0].t < time) radioEls.shift().d.remove(); while (feedEls.length && feedEls[0].t < time) feedEls.shift().d.remove();
    if (el.sb.style.display === 'block') fillSB();
    findNear();
  }
  function fillSB() {
    const row = a => `<tr class="${a === P ? 'me' : ''}"><td class="c${a.team}">${esc(a.name)}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.alive ? '' : '✕'}</td></tr>`;
    const team = t => actors.filter(a => a.team === t && !a.static).sort((a, b) => b.kills - a.kills), tm = t => team(t).map(row).join('');
    const A = team(0), B = team(1), ui = uiScale() || 1, avH = innerHeight / ui * .9 - 90, avW = innerWidth / ui * .94 - 60, maxCols = Math.max(2, Math.floor(avW / 190));
    let per = Math.max(6, Math.floor(avH / 20)); const cols = p => Math.ceil(A.length / p) + Math.ceil(B.length / p);
    if (A.length + B.length + 2 > per) { // big battles: each team flows into as many compact columns as the screen needs (Tab cannot scroll)
      while (cols(per) > maxCols && per < 400) per++; const rh = Math.max(11, Math.min(20, avH / per)), fs = Math.min(12, rh * .78);
      const blk = (t, list, title) => `<div class="sbt"><h6 class="c${t}">${title} <span>K / D</span></h6><div class="sbg" style="grid-template-rows:repeat(${Math.min(per, list.length)},${rh}px);font-size:${fs}px">${list.map(a => `<div class="r${a === P ? ' me' : ''}"><b class="c${a.team}">${esc(a.name)}</b><i>${a.kills}</i><i>${a.deaths}</i><i>${a.alive ? '' : '✕'}</i></div>`).join('')}</div></div>`;
      el.sb.innerHTML = `<div class="sbw">${blk(0, A, skirmish ? `UEN — ${score[0]}` : 'UEN')}${blk(1, B, skirmish ? `DOMINION — ${score[1]}` : 'DOMINION')}</div>`; return; }
    el.sb.innerHTML = `<table><tr><th>${skirmish ? `UEN — ${score[0]}` : 'UEN'}</th><th>KILLS</th><th>DEATHS</th><th></th></tr>${tm(0)}<tr><th>${skirmish ? `DOMINION — ${score[1]}` : 'DOMINION'}</th><th></th><th></th><th></th></tr>${tm(1)}</table>`;
  }
  // Every current destination in world metres (item 9). Clients have no stage machine, so they show none.
  let netTargets = []; // a joiner has no stage machine: the host's targets arrive in the snapshot (`ot`)
  function objTargets() {
    if (clientN) return netTargets;
    const out = [], add = (x, z) => out.push({ x, z }); if (!stage) return out;
    if (stage.t === 'use') { for (const c of world.consoles) if (!c.used && c.tag === stage.tag) add(c.wx, c.wz); }
    else if (reachAt) add(reachAt.x, reachAt.z);
    else if (stage.t === 'hold' && stage.area) add(cx(stage.area[0]), cx(stage.area[1]));
    if (stage.t === 'destroy' || stage.t === 'defend') for (const a of actors) if (a.alive && (a.kind === 'core' || a.kind === 'guard') && (a.stage === undefined || a.stage === stageI)) add(a.pos.x, a.pos.z);
    if (stage.t === 'boss' && st.boss?.alive) add(st.boss.pos.x, st.boss.pos.z);
    if (st.vip?.alive) add(st.vip.pos.x, st.vip.pos.z);
    return out;
  }
  function drawMap() {
    const g = mapCtx, k = 5 / CELL, S = g.canvas.width, z = bigMap ? Math.min(S / mapImg.width, S / mapImg.height) : 1, tg = objTargets();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.fillStyle = 'rgba(8,8,8,.6)'; g.fillRect(0, 0, S, S);
    if (bigMap) g.setTransform(z, 0, 0, z, (S - mapImg.width * z) / 2, (S - mapImg.height * z) / 2);
    else { g.translate(S / 2, S / 2); g.rotate(P.yaw); g.translate(-P.pos.x * k, -P.pos.z * k); }
    g.drawImage(mapImg, 0, 0);
    const dot = (x, z2, c, r = 3) => { g.fillStyle = c; g.beginPath(); g.arc(x * k, z2 * k, r * (bigMap ? 1.3 / z : 1), 0, 7); g.fill(); };
    if (bigMap) { // room names, north-up, in the story's words
      g.font = `500 ${12 / z}px Inter, Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3 / z; g.lineJoin = 'round';
      const done = [], lh = 14 / z; // labels of rooms whose centres are close (a corridor next to its clamp) step a line up/down instead of overprinting
      for (const l of L.labels) { const t = l.name.toUpperCase(), hw = g.measureText(t).width / 2 + 2 / z, x = clamp((l.x + .5) * 5, hw, Math.max(hw, mapImg.width - hw)); /* kept inside the map's edges */ let y = (l.y + .5) * 5;
        const free = yy => !done.some(d => Math.abs(d[0] - x) < d[2] + hw && Math.abs(d[1] - yy) < lh); y += [0, lh, -lh, 2 * lh, -2 * lh].find(o => free(y + o)) ?? 0; done.push([x, y, hw]); g.strokeStyle = 'rgba(8,8,8,.85)'; g.strokeText(t, x, y); g.fillStyle = 'rgba(242,242,242,.7)'; g.fillText(t, x, y); }
    }
    for (const p of world.pads) if (!p.read) dot(p.wx, p.wz, '#8a8a8a', 2);
    for (const a of actors) { if (!a.alive || a === P) continue; if (a.team === 0) dot(a.pos.x, a.pos.z, sel.has(a) ? '#ff5a1f' : '#ffffff'); else if (a.kind === 'core') dot(a.pos.x, a.pos.z, '#ff5a1f', 4.5); else if (dist(a, P) < 26) dot(a.pos.x, a.pos.z, '#ff3b30'); }
    const ring = (x, y, r) => { g.strokeStyle = '#ff5a1f'; g.fillStyle = '#ff5a1f'; g.lineWidth = 1.5 * (bigMap ? 1.3 / z : 1); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, r * .35, 0, 7); g.fill(); };
    const sq = clientN ? [] : squad().filter(a => a.ai.order && a.ai.order.k !== 'hold'), pin = (x, y, r, l) => { g.strokeStyle = '#fff'; g.lineWidth = 1.5 * (bigMap ? 1.3 / z : 1); g.strokeRect(x - r, y - r, r * 2, r * 2); g.fillStyle = '#fff'; g.font = `600 ${r * 1.5}px ui-monospace, Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l, x, y); };
    if (bigMap) { for (const t of tg) ring(t.x * k, t.z * k, 7 * 1.3 / z); for (const a of sq) pin(a.ai.order.x * k, a.ai.order.z * k, 6 * 1.3 / z, a.ai.order.l); g.translate(P.pos.x * k, P.pos.z * k); g.rotate(-P.yaw); g.scale(1.6 / z, 1.6 / z); }
    else { // minimap: markers in screen space; off-map targets become an edge arrow with the distance
      g.setTransform(1, 0, 0, 1, S / 2, S / 2); const c = Math.cos(P.yaw), s = Math.sin(P.yaw), lim = S / 2 - 14;
      g.font = '500 10px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const t of tg) { const dx = (t.x - P.pos.x) * k, dz = (t.z - P.pos.z) * k, sx = c * dx - s * dz, sy = s * dx + c * dz, m = Math.max(Math.abs(sx), Math.abs(sy));
        if (m <= lim) { ring(sx, sy, 6); continue; }
        const f = lim / m, ax = sx * f, ay = sy * f, ang = Math.atan2(sy, sx); g.save(); g.translate(ax, ay); g.rotate(ang); g.fillStyle = '#ff5a1f'; g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -5); g.lineTo(-5, 5); g.fill(); g.restore();
        g.fillStyle = '#ff5a1f'; g.fillText(Math.round(Math.hypot(t.x - P.pos.x, t.z - P.pos.z)) + 'm', ax - Math.cos(ang) * 26, ay - Math.sin(ang) * 18); }
      for (const a of sq) { const o = a.ai.order, dx = (o.x - P.pos.x) * k, dz = (o.z - P.pos.z) * k, sx = c * dx - s * dz, sy = s * dx + c * dz; if (Math.abs(sx) < lim && Math.abs(sy) < lim) pin(sx, sy, 5, o.l); }
      const here = L.labels.filter(l => Math.abs(P.pos.x / CELL - .5 - l.x) <= l.w / 2 && Math.abs(P.pos.z / CELL - .5 - l.y) <= l.h / 2).sort((a, b) => a.w * a.h - b.w * b.h)[0];
      if (here) { g.textAlign = 'left'; g.font = '500 9px Inter, Helvetica, Arial, sans-serif'; g.fillStyle = 'rgba(242,242,242,.75)'; g.fillText(here.name.toUpperCase(), 6 - S / 2, S / 2 - 8); }
    }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.fill();
    if (bigMap && !clientN) { g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#ff5a1f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(mcx - 10, mcy); g.lineTo(mcx + 10, mcy); g.moveTo(mcx, mcy - 10); g.lineTo(mcx, mcy + 10); g.stroke(); g.fillStyle = '#ff5a1f'; g.font = '500 11px ui-monospace, Menlo, monospace'; g.textAlign = 'left'; g.fillText('CLICK / N: GO · DRAG: SPREAD ON A LINE · SHIFT+CLICK: SPLIT · B: COVER HERE · M: PATROL', 10, S - 10);
      g.lineWidth = 1.5; multi.forEach((p, i) => { const [x, y] = mapPx(p); g.strokeRect(x - 7, y - 7, 14, 14); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, x, y + 1); }); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      if (drag) { g.setLineDash([6, 4]); g.beginPath(); g.moveTo(drag.x, drag.y); g.lineTo(mcx, mcy); g.stroke(); g.setLineDash([]); } }
  }
  let drawN = 0;
  function render(dt) {
    const sh = shake * .035, w = P.weapons[P.cur], bobK = Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5) * (P.onGround ? 1 : 0);
    camera.position.set(P.pos.x + (Math.random() - .5) * sh, P.pos.y + P.eye + Math.sin(bob * 2) * .035 * bobK + (Math.random() - .5) * sh, P.pos.z + (Math.random() - .5) * sh);
    camera.rotation.set(P.pitch + recoil * .012 + (Math.random() - .5) * sh * .4, P.yaw, P.alive ? Math.sin(bob) * .004 * bobK : Math.min(.9, P.deadT * 1.5));
    audio.listen(camera.position.x, camera.position.z, P.yaw);
    const zoom = aiming && P.alive ? w.def.zoomFov : 75 + (keys.ShiftLeft && bobK > .9 ? 5 : 0); if (Math.abs(camera.fov - zoom) > .1) { camera.fov += (zoom - camera.fov) * Math.min(1, 14 * dt); camera.updateProjectionMatrix(); fx.setScale(renderer.domElement.height, camera.fov, renderer.domElement.width); }
    world.sky.mesh.position.copy(camera.position); sky.tick(dt, camera); squadMarks(); fadeTags(); dummyMark();
    fxLight.intensity *= Math.exp(-22 * dt); vmFlash.intensity *= Math.exp(-30 * dt);
    // viewmodel
    for (const k of ARSENAL) vms[k].group.visible = false;
    swingT = Math.max(0, swingT - dt); const vm = vms[swingT > 0 ? 'hookaxe' : w.key], low = lowerT > 0 || pendingW >= 0 ? 1 : Math.max(0, P.switchT / .23 - .0);
    vm.group.visible = P.alive && !(aiming && ['lance','marksman','coil'].includes(w.key) && swingT <= 0); if (vm.swing) vm.swing(swingT > 0 ? 1 - swingT / .55 : 0);
    vmr.step(dt, { vm, ads: aiming && swingT <= 0 && P.alive, sprint: !!keys.ShiftLeft && bobK > .9 && !mouse0, low, bob, bobK, onGround: P.onGround, vy: P.vel.y, reloadP: P.reloadT > 0 ? 1 - P.reloadT / w.def.reload : 0, charge: P.charge, empty: w.mag <= 0, time });
    if (P.flashT > 0) P.flashT -= dt; else vm.flash.visible = false;
    vm.glowMat.color.setHex(w.key==='rivet'?0xff6a20:w.key==='arc'?0xb580ff:0xe0b43a).multiplyScalar(w.key === 'lance' ? 1.5 + P.charge / w.def.charge * 7 : w.mag ? 2 : .25);
    stepPower(dt); updateLights();
    if (opts.drawEvery !== undefined && (!opts.drawEvery || drawN++ % opts.drawEvery)) { /* test: skip the GPU draw */ } else if (post && q.post) { if (infoOn) renderer.info.reset(); dofW += ((aiming && P.alive && q.dof ? 1 : 0) - dofW) * Math.min(1, 8 * dt); if (dofW > .01) { camera.getWorldDirection(vD); post.setDof(dofW, rayGrid(camera.position.x, camera.position.y, camera.position.z, vD.x, vD.y, vD.z, 60)); } else post.setDof(0, 8); post.render(dt, time); if (softWant) softOn(true); } else { renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(vmScene, vmCam); }
    // crosshair / overlays
    const spread = w.def.spread + P.heat + Math.hypot(P.vel.x, P.vel.z) * .22 + (P.onGround ? 0 : 2);
    el.x.style.setProperty('--g', (4 + spread * (aiming ? 2 : 4.5)) + 'px'); el.x.style.opacity = P.alive ? 1 : 0; el.x.classList.toggle('ads', aiming && w.key !== 'lance');
    el.vig.style.opacity = Math.min(1, dmgFlash + (P.hp < 35 && P.alive ? .35 + .15 * Math.sin(time * 6) : 0));
    el.chg.style.display = P.charge > 0 ? 'block' : 'none'; if (P.charge > 0) el.chgI.style.width = P.charge / w.def.charge * 100 + '%';
  }
  // headless test runs (virtual time) starve rAF, so the fast-forward debug mode ticks on a timer instead
  const nextFrame = fast ? fn => setTimeout(() => fn(performance.now()), 16) : fn => requestAnimationFrame(fn);
  function frame(now) {
    raf = nextFrame(frame);
    const raw = (now - last) / 1000 || .016, dt = Math.min(.05, raw); last = now;
    if (state === 'play' && !paused && !raf2 && !opts.noAuto) { if (fpsWarm > 0) { fpsWarm -= raw; fpsT = fpsN = 0; } else { fpsT += raw; fpsN++; if (fpsT > 2.5) { if (fpsN / fpsT < 50) stepDown(); fpsT = fpsN = 0; } } }
    if (clientN) { if (state === 'play') clientStep(dt); }
    else if (state === 'play' && !paused && !reading) { if (tscale > 1) for (let i = 0; i < tscale && state === 'play'; i++) timedStep(1 / 60); else timedStep(dt); }
    if (ended && !raf) return;
    hostN?.tick(dt); fx.update(dt);
    if ((hudT -= dt) <= 0) { hudT = .1; hud(); } if ((mapT -= dt) <= 0) { mapT = .07; drawMap(); }
    if (!raf2) render(dt);
  }

  // ------------------------------------------------------------ flow / input
  const listeners = [], timers = []; let finished = false, raf2 = 0;
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); };
  { const f = res.free; res.free = () => { f(); finished = true; cancelAnimationFrame(raf); clearTimeout(raf); cancelAnimationFrame(raf2); timers.forEach(clearTimeout); for (const [t, ev, fn, o] of listeners) t.removeEventListener(ev, fn, o); if (locked()) document.exitPointerLock(); }; }
  const locked = () => touchOn || document.pointerLockElement === canvas;
  function lock() { if (touchOn) { if (paused && state === 'play') setPaused(false); return; } if (auto || opts.noLock) return; // noLock: headless co-op test (no gesture, so the lock error would pause the joiner)
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* unsupported */ } }
  function showOv(html, cls = '') { if (bigMap) toggleMap(); /* pause (Esc) and end cards: the big T map would cover them and eat the clicks */ ov.className = 'ov ' + cls; ov.innerHTML = html; ov.style.display = 'flex'; }
  function setPaused(p) {
    if (state !== 'play') return; paused = p; mouse0 = false; for (const k in keys) keys[k] = false;
    if (p) {
      showOv(`<div class="card"><h5>PAUSED</h5><h1>${esc(def.name)}</h1><p class="k">WASD move · SHIFT sprint · SPACE jump · C crouch · LMB fire · RMB aim · R reload · 1–9 / 0 / − / = / wheel weapons · G throw grenade (hold to cook) · H grenade type · V melee · F deploy turret shield · Y select the ally you face (again = deselect, Shift+Y = clear; orders then go to the selected only) · Z/X/B/N/M squad: follow/hold/cover/go/patrol (B/N/M: the spot you aim at, or the T-map cursor; T map: drag = spread on a line, Shift+click or Shift+N = split between points) · E interact · T map · TAB roster</p><button data-a="resume">RESUME</button><button data-a="quit">${clientN ? 'LEAVE' : 'QUIT'}</button>${comms.length ? `<p class="k" style="border:0;margin:14px 0 0;padding:0">COMMS LOG</p><div class="clog">${comms.slice(-8).map(([w, t]) => `<div><b>${esc(w)}</b> ${esc(t)}</div>`).join('')}</div>` : ''}<p class="k" style="border:0;margin:14px 0 0;padding:0">GRAPHICS QUALITY</p><div class="qrow">${['low', 'medium', 'high'].map(n => `<button data-q="${n}" class="${n === qName ? 'on' : ''}">${n}</button>`).join('')}</div><label class="ui-scale">UI size ${uiSlider()}</label></div>`);
      bindUiSlider(ov.querySelector('input[type=range]'));
      ov.style.cursor = 'default';
    }
    else ov.style.display = 'none';
  }
  // End-card stats (item 11). Rows = every human (host + friends): [id, name, team, kills, deaths, headshots, dmg dealt, dmg taken, shots, hits]; t = per-team totals [kills, hs, dealt, taken, shots, hits, deaths].
  const statData = () => ({ rows: actors.filter(a => a === P || a.remote).map(a => [a.id, a.name, a.team, a.kills, a.deaths, a.st.hs, Math.round(a.st.dd), Math.round(a.st.dt), a.st.sf, a.st.ht]),
    t: tst.map(o => [o.k, o.hs, Math.round(o.dd), Math.round(o.dt), o.sf, o.ht, o.d]), tm: Math.round(time) });
  function statsHtml(sd, me) {
    const r = sd.rows.find(x => x[0] === me) || sd.rows[0]; if (!r) return '';
    const mt = r[2], A = sd.t[mt], B = sd.t[1 - mt], pc = (h, n) => n ? Math.round(Math.min(1, h / n) * 100) + '%' : '—', n = v => v.toLocaleString('en');
    const line = (l, a, b, c) => `<tr><th>${l}</th><td>${a}</td><td>${b}</td><td>${c}</td></tr>`;
    const tbl = `<table class="stat"><tr><th></th><th>YOU</th><th>${mt ? 'DOMINION' : 'UEN'} TEAM</th><th>${mt ? 'UEN' : 'DOMINION'}</th></tr>${line('Kills', r[3], A[0], B[0])}${line('Headshots', r[5], A[1], B[1])}${line('Damage dealt', n(r[6]), n(A[2]), n(B[2]))}${line('Damage taken', n(r[7]), n(A[3]), n(B[3]))}${line('Shots fired', n(r[8]), n(A[4]), n(B[4]))}${line('Accuracy', pc(r[9], r[8]), pc(A[5], A[4]), pc(B[5], B[4]))}${line('Deaths', r[4], A[6], B[6])}</table>`;
    const roster = sd.rows.length > 1 ? `<table class="stat"><tr><th>PLAYER</th><th>K</th><th>D</th><th>HS</th><th>DMG</th><th>TAKEN</th><th>SHOTS</th><th>ACC</th></tr>${sd.rows.slice().sort((a, b) => b[3] - a[3]).map(x => `<tr class="${x[0] === r[0] ? 'me' : ''}"><th class="c${x[2]}">${esc(x[1])}</th><td>${x[3]}</td><td>${x[4]}</td><td>${x[5]}</td><td>${n(x[6])}</td><td>${n(x[7])}</td><td>${n(x[8])}</td><td>${pc(x[9], x[8])}</td></tr>`).join('')}</table>` : '';
    return `<p class="k">TIME ${Math.floor(sd.tm / 60)}:${String(sd.tm % 60).padStart(2, '0')}</p>${tbl}${roster}`;
  }
  function finish(won, why, sd) {
    if (ended) return; ended = true; state = 'end'; stage = null; if (locked()) document.exitPointerLock(); closePad();
    const me = sd ? sd.me : P.id; sd = sd || statData(); hostN?.end(won, why, sd); audio.play(won ? 'win' : 'lose', .8);
    log('END won=' + won, why || '', `time=${time | 0}s kills=${P.kills} shots=${shots} hits=${hits} score=${score}`);
    const body = skirmish ? `<p>${won ? 'The UEN holds the field.' : 'The Dominion takes the field.'}</p><p class="num">UEN ${score[0]} — ${score[1]} DOMINION</p>` : `<p>${esc(won ? def.debrief : why || 'Mission failed.')}</p>`;
    showOv(`<div class="card"><h5>${skirmish ? 'SKIRMISH' : esc(ACTS[def.act])}</h5><h1>${won ? (skirmish ? 'VICTORY' : 'MISSION COMPLETE') : (skirmish ? 'DEFEAT' : 'MISSION FAILED')}</h1><h2>${esc(def.name)}</h2>${body}
${statsHtml(sd, me)}<div class="go" style="visibility:hidden">CLICK TO CONTINUE</div></div>`, won ? '' : 'bad');
    timers.push(setTimeout(() => { if (auto && !opts.keepEnd) return done({ won }); const g = ov.querySelector('.go'); if (g) g.style.visibility = 'visible'; ov.dataset.ready = '1'; }, auto ? 200 : 900));
  }
  function hostLeft(text) {
    if (ended) return; ended = true; state = 'end'; if (locked()) document.exitPointerLock(); closePad();
    showOv(`<div class="card"><h5>CO-OP</h5><h1>${esc(text)}</h1><h2>${esc(def.name)}</h2><div class="go">CLICK TO RETURN TO THE MENU</div></div>`, 'bad'); ov.dataset.ready = '1';
  }
  function done(result) {
    if (finished) return; finished = true; ended = true; state = 'end'; hostN?.close(); clientN?.close();
    cancelAnimationFrame(raf); clearTimeout(raf); raf = 0; cancelAnimationFrame(raf2); timers.forEach(clearTimeout);
    for (const [t, ev, fn, o] of listeners) t.removeEventListener(ev, fn, o);
    if (locked()) document.exitPointerLock();
    disposeAll(scene, vmScene); if (post) post.dispose(); if (world.gi) world.gi.dispose(); envRT.dispose(); key.dispose(); if (torch.dispose) torch.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* context already gone */ }
    audio.close(); root.replaceChildren(); if (window.__fps === dbg) delete window.__fps;
    log('cleanup done'); resolve(result);
  }
  function begin() { audio.resume(); state = 'play'; ov.style.display = 'none'; ov.dataset.ready = ''; lock(); if (clientN) clientN.join(); else if (!skirmish) { if (opts.startStage) stageI = opts.startStage - 1; nextStage(); } log('begin', def.name, 'actors=' + actors.length); }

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
    if (paused && e.code !== 'Escape') return;
    if (e.code === 'Tab') { e.preventDefault(); el.sb.style.display = 'block'; fillSB(); }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') { if (reading) closePad(); else if (!locked()) { if (paused && auto) setPaused(false); else if (paused) lock(); else setPaused(true); } return; }
    if (paused) return;
    if (reading) { if (e.code === 'KeyE') closePad(); return; }
    keys[e.code] = true;
    if (/^Digit[0-9]$/.test(e.code)) switchTo(P.weapons.findIndex(w=>w.key===ARSENAL[(+e.code[5]+9)%10]));
    else if(e.code==='Minus'||e.code==='Equal')switchTo(P.weapons.findIndex(w=>w.key===ARSENAL[e.code==='Minus'?10:11]));
    else if(e.code==='KeyG'){ if (clientN) clientN.grenade(); else prepareGrenade(); }
    else if(e.code==='KeyH'){for(let i=1;i<=GRENADES.length;i++){const n=(grenadeI+i)%GRENADES.length;if(issued.includes(GRENADES[n])){grenadeI=n;break;}}}
    else if(e.code==='KeyV'&&issued.includes('hookaxe')&&P.fireCd<=0)shoot(P,{key:'hookaxe',def:WEAPONS.hookaxe});
    else if (e.code === 'KeyT') toggleMap();
    else if (e.code === 'KeyZ') orderSquad('follow'); else if (e.code === 'KeyX') orderSquad('hold'); else if (e.code === 'KeyB') orderSquad('cover', bigMap ? mapPoint() : lookPoint()); else if (e.code === 'KeyY') selectAlly(e.shiftKey);
    else if (e.code === 'KeyN') { const pt = bigMap ? mapPoint() : lookPoint(); if (e.shiftKey) markPoint(pt); else orderSquad('go', pt); } else if (e.code === 'KeyM') orderSquad('patrol', bigMap ? mapPoint() : lookPoint());
    else if (e.code === 'KeyF') { if (clientN) clientN.cnt.fc++; else placeShield(P); } // the host decides: deploy the carried shield or pick one up
    else if (e.code === 'KeyR') { reload(P); if (clientN) clientN.cnt.rc++; } else if (e.code === 'KeyE') { interact(); if (clientN) clientN.cnt.uc++; }
  });
  on(window, 'keyup', e => { keys[e.code] = false; if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && multi.length) { orderSplit(multi.slice()); multi.length = 0; } if(e.code==='KeyG'&&grenadeHeld)throwGrenade(); if (e.code === 'Tab') el.sb.style.display = 'none'; });
  on(window, 'blur', () => { for (const k in keys) keys[k] = false; mouse0 = false; aiming = false; multi.length = 0; drag = null; }); // Alt+Tab loses the Shift release: drop marked points and a half-made drag
  on(document, 'mousemove', e => { if (bigMap && state === 'play' && !paused) { const { S } = mapScale(), r = mapCtx.canvas.getBoundingClientRect(); mcx = clamp(mcx + e.movementX * S / r.width, 0, S); mcy = clamp(mcy + e.movementY * S / r.height, 0, S); return; }
    if (!locked() || state !== 'play' || paused || reading || !P.alive) return;
    const s = .0022 * (opts.sensitivity || 1) * camera.fov / 75; P.yaw -= e.movementX * s; P.pitch = clamp(P.pitch - e.movementY * s, -1.5, 1.5);
    });
  on(wrap, 'mousedown', e => { if (state !== 'play' || paused) return; if (reading) return closePad(); if (!locked() && !auto) return lock();
    if (bigMap && e.button === 0) { drag = { x: mcx, y: mcy }; return; }
    if (e.button === 0) { mouse0 = true; pressed = true; if (clientN) clientN.cnt.pc++; } else if (e.button === 2) aiming = true; });
  on(window, 'mouseup', e => { if (e.button === 0 && drag) { const d0 = drag; drag = null; if (bigMap && state === 'play' && !paused) {
      if (Math.hypot(mcx - d0.x, mcy - d0.y) > 12) orderLine(mapPoint(d0.x, d0.y), mapPoint()); else if (e.shiftKey) markPoint(mapPoint()); else orderSquad('go', mapPoint()); } }
    if (e.button === 0) mouse0 = false; else if (e.button === 2) aiming = false; });
  on(wrap, 'contextmenu', e => e.preventDefault());
  on(wrap, 'wheel', e => { if (state !== 'play' || paused) return; e.preventDefault(); const n = P.weapons.length, cur = pendingW >= 0 ? pendingW : P.cur; switchTo((cur + (e.deltaY > 0 ? 1 : n - 1)) % n); }, { passive: false });
  on(window, 'resize', resize);
  if (touchOn) touchControls({ wrap, pause: () => { if (state === 'play' && !paused) setPaused(true); }, sens: opts.touchSens });

  const dbg = { fx, renderer, scene, vmScene, camera, vmCam, setAim: v => { aiming = v; }, reload, sky, shields, addShield, placeShield, hurtShield, inCover, setPower: (v, now) => { powerGoal = v; if (now) powerV = v - Math.sign(v - powerV) * 1e-3; }, orderSquad, orderSplit, orderLine, selectAlly, sel, squad, lookPoint, addPickup, pickups, mkActor, spawnFoe, joinAlly, actors, P, L, smoke, grenades, WEAPONS, get oxygen(){return oxygen;}, get alarm(){return alarm;}, get stageState(){return st;}, get cp(){return cp;}, kill, shoot, damage, boom, launch, nextStage, triggerAlarm, throwGrenade, get quality(){return q;}, get post(){return post;}, get time() { return time; }, get stage() { return stageI; }, score, finish, keys, setMouse: v => { mouse0 = v; }, get hostN() { return hostN; }, get clientN() { return clientN; }, get state() { return state; }, quit: () => done({ won: false, quit: true }) }; window.__fps = dbg; opts.onReady?.(dbg);
  if(opts.weapon){const i=P.weapons.findIndex(w=>w.key===opts.weapon);if(i>=0)P.cur=i;}
  if (opts.shield) { P.kit = SHIELD.hp; if (opts.shield !== 'carry') placeShield(P); if (opts.shield === 'front' && shields[0]) { const s = shields[0]; P.pos.set(s.x + s.fx * 3.5, 0, s.z + s.fz * 3.5); P.yaw += Math.PI; } } // debug: ?shield=place deploys one ahead of the player, =front then views it from the other side
  if (opts.pose) { P.pos.set(cx(opts.pose[0]), 0, cx(opts.pose[1])); P.yaw = opts.pose[2] || 0; P.pitch = opts.pose[3] || 0; } // debug: place the camera (cell x, cell y, yaw, pitch)
  if (opts.noVm) vmScene.visible = false; // test: no first-person weapon (menu preview renders)
  const nc = { shields, addShield, removeShield, sky, peer, peers, opts, grenades, def, skirmish, actors, projs, pickups, world, fx, models, scene, P, score, el, KINDS, WEAPONS, mkRemote, dropRemote, freeModel, mkActor, resetModel, addPickup, sfx, say, feedKill, finish, leave: hostLeft, projG, projM,
    get objText() { return objText; }, set objText(v) { objText = v; }, objTargets, set netTargets(v) { netTargets = v; }, get netAir() { return netAir; }, set netAir(v) { netAir = v; }, get alarm() { return alarm; }, set alarm(v) { alarm = v; }, get stage() { return stage; }, get st() { return st; },
    hurt: amt => { dmgFlash = Math.min(1, dmgFlash + amt / 40); shake = Math.min(1.5, shake + amt / 60); sfx('hurt', null, .8); }, hitMark,
    input: () => ({ fire: mouse0, aim: aiming }), get gren() { return grenadeI; }, spend: () => { const k = GRENADES[grenadeI]; if (!issued.includes(k) || !grenades[k]) return false; grenades[k]--; return true; } };
  if (isClient) clientN = clientNet(nc); else if (peers.length && !opts.range) hostN = hostNet(nc); // the firing range is solo (friends have no range level)
  applyQuality(); hud(); drawMap(); camera.position.set(P.pos.x, 1.62, P.pos.z); camera.rotation.set(0, P.yaw, 0);
  if (clientN) showOv(`<div class="card"><h5>CO-OP · JOINING YOUR FRIEND'S MISSION</h5><h1>${esc(def.name)}</h1><h2>${P.team ? 'DOMINION ENEMY' : 'UEN SQUADMATE'}</h2><p>${skirmish ? 'You join a skirmish already under way.' : esc(def.brief)}</p><p class="k">WASD move · SHIFT sprint · SPACE jump · C crouch · LMB fire · RMB aim · R reload · 1–9 / 0 / − / = / wheel weapons · G grenade · F deploy turret shield · E interact · TAB roster · ESC leave</p><div class="go">CLICK TO JOIN</div></div>`);
  else if (skirmish) showOv(`<div class="card"><h5>${opts.range ? 'TEST MODE' : 'SKIRMISH — TEAM DEATHMATCH'}</h5><h1>${esc(def.name)}</h1><p>${opts.range ? 'Every skirmish weapon is issued. The dummy cannot move, shoot or die: its counter shows the damage you deal and resets 3 s after the last hit. The ammo box refills at once. Quit from the pause menu (Esc).' : ''}${opts.range ? '' : scoreLimit === Infinity ? 'No score limit: fight as long as you like, then quit from the pause menu (Esc).' : `First side to ${scoreLimit} kills holds the field.`}</p><p class="k">WASD move · SHIFT sprint · SPACE jump · C crouch · LMB fire · RMB aim · R reload · 1–9 / 0 / − / = / wheel weapons · G throw grenade (hold to cook) · H grenade type · V melee · F deploy turret shield (pick one up first) · Y select the ally you face (again = deselect, Shift+Y = clear; orders then go to the selected only) · Z/X/B/N/M squad: follow/hold/cover/go/patrol (B/N/M: the spot you aim at, or the T-map cursor; T map: drag = spread on a line, Shift+click or Shift+N = split between points) · TAB scores · ESC pause</p><div class="go">CLICK TO DEPLOY</div></div>`);
  else { const nw = Object.keys(UNLOCK).filter(k=>UNLOCK[k]===def.index).map(k=>`<p class="acc">NEW ISSUE — ${esc(WEAPONS[k].name)}</p>`).join('');
    showOv(`<div class="card"><h5>${esc(ACTS[def.act])} · MISSION ${def.index + 1} OF ${CAMPAIGN_DEFS.length}</h5><h1>${esc(def.name)}</h1><h2>${esc(def.place)}</h2><p>${esc(def.brief)}</p>${nw}
<p class="k">WASD move · SHIFT sprint · SPACE jump · C crouch · LMB fire · RMB aim · R reload · 1–9 / 0 / − / = / wheel weapons · G throw grenade (hold to cook) · H grenade type · V melee · F deploy turret shield · Y select the ally you face (again = deselect, Shift+Y = clear; orders then go to the selected only) · Z/X/B/N/M squad: follow/hold/cover/go/patrol (B/N/M: the spot you aim at, or the T-map cursor; T map: drag = spread on a line, Shift+click or Shift+N = split between points) · E interact / read · TAB roster · ESC pause</p><div class="go">CLICK TO DEPLOY</div></div>`); }
  raf = nextFrame(frame);
  if (fast) { const rr = () => { if (!finished) { try { render(.016); } catch (e) { console.warn('[fps] RENDER ERROR', P.weapons[P.cur].key, e.message); } raf2 = requestAnimationFrame(rr); } }; raf2 = requestAnimationFrame(rr); } // lets a headless screenshot see the timer-driven sim
  if (auto) begin();
}
