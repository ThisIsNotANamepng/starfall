// FPS audio: WebAudio synth + CC0 recorded layers + room acoustics. Everything falls back to the synth; fails silent if audio is unavailable.
// API: createAudio(opts?) -> { play(name, vol, pan, src, delay), casing(pos, vol), world(L, style), listen(x, z, yaw), load(), resume(), close(), stats() }
//   play: `src` = {x, z} world position of the sound (omit for the player's own / UI sounds); `pan` null = derive from the listener yaw. Distance gain, air-absorption low-pass,
//   grid occlusion (low-pass + gain drop), wet reverb send, speed-of-sound delay for far explosions and the "distant" gunfire layer are all decided here.
//   world(L, style) once per level (style = theme style: clean|iron|lattice|sand|ice|hull|ring|ash|earth|skyhook|luna -> wall absorption + footstep surface);
//   listen() every frame (cheap; re-analyses the room only when the listener changes cell; the reverb IR crossfades between two ConvolverNodes).
//   casing(pos): brass tinkle on the floor (local only, never sent over the net). load(): fetch + decode assets/audio/* (resume() calls it once); any failure = one WARN, synth only.
//   opts: {ctx (e.g. an OfflineAudioContext: skips the 'running' check), base (URL of the audio folder; test only)}.
// Names (unknown names are ignored): sidearm rifle scatter lance launcher stinger ravager charge reload empty swap hit head armor kill hurt shield recharge explode impact
//   pickup door use radio step jump win lose casing  +NEW weapons: carbine marksman lmg coil arc rivet hookaxe(+axe) spike grinder strider_gun mite_charge
//   +NEW grenades: grenade (pin/lever), frag, arcgren, smoke (throw/burst), smokeburst, arcburst
//   +NEW enemy/world: snipecharge (rising sniper whine ~1.2 s, use instead of 'charge' for sniper), breacher (charging clank-roar), walker (footfall), mite (beep pair), limpet (clamp + beep),
//     alarm (two-tone siren, ~1.6 s), slabbreak (shield shatter), slabhit, cloak (saboteur shimmer), air (refill hiss), airlow (low-oxygen warning), guardhit (clang), stun
import { CELL, WALL_H } from './fps-levels.js';

// ---------------------------------------------------------------- pure helpers (unit-tested in test/unit.mjs)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ABS = { clean: .2, iron: .1, lattice: .12, sand: .3, ice: .06, hull: .08, ring: .12, ash: .35, earth: .3, skyhook: .15, luna: .18 }; // wall absorption by theme style
export const SURF = { clean: 'step_metal', iron: 'step_metal', lattice: 'step_metal', hull: 'step_metal', ring: 'step_concrete', earth: 'step_concrete', skyhook: 'step_concrete', luna: 'step_concrete', sand: 'step_sand', ash: 'step_soft', ice: 'step_snow' };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const BLOCK = [1, 0, 1, .3, .1, .3, .05, 1]; // sound blocked per tile id: VOID FLOOR WALL WINDOW CRATE DOOR CONSOLE LM (shortcut: a door counts as .3 open or shut)
// Room around cell (cx, cy): size (m) from the room label rect + 8 free-space rays, Sabine-ish rt60 from size and wall absorption; outdoors = short slap.
export function roomParams(L, cx, cy, style) {
  const out = cx >= 0 && cy >= 0 && cx < L.w && cy < L.h && !!L.out[cx + cy * L.w]; let s = 0;
  for (let k = 0; k < 8; k++) { const [dx, dy] = DIRS[k]; let n = 0; while (n < 24 && L.open(cx + dx * (n + 1), cy + dy * (n + 1))) n++; s += (n + .5) * (k > 3 ? 1.41 : 1); }
  let dim = s / 8 * CELL * 1.9; const lb = L.labels && L.labels.find(l => cx >= l.x - (l.w >> 1) && cx < l.x - (l.w >> 1) + l.w && cy >= l.y - (l.h >> 1) && cy < l.y - (l.h >> 1) + l.h);
  if (lb) dim = .6 * (Math.sqrt(lb.w * lb.h) + 2 * Math.min(lb.w, lb.h)) / 3 * CELL + .4 * dim; dim = clamp(dim, 3, 60);
  const H = Math.max(WALL_H, dim * .35), vs = dim * H / (2 * dim + 4 * H), a = ABS[style] ?? .15; let rt60 = clamp(.161 * vs / a * .6, .12, 2.6), wet = .5;
  if (out) { rt60 = clamp(rt60 * .25, .12, .5); wet = .22; }
  rt60 = 1.3 ** Math.round(Math.log(rt60) / Math.log(1.3)); // quantised: the IR cache key and the crossfade hysteresis
  return { out, dim, rt60, wet, pre: clamp(dim / 343 * .5, .004, .05), damp: clamp(.75 - a, .3, .8), sparse: out ? .9 : 0, key: (out ? 'o' : 'i') + (style || '') + Math.round(Math.log(rt60) / Math.log(1.3)) };
}
// Stereo impulse response: decorrelated exponential noise (-60 dB at rt60), a few early reflections, high frequencies dying faster, sparse echoes outdoors.
export function makeIR(rate, { rt60, pre = .01, damp = .5, sparse = 0, dim = 10, seed = 1 }) {
  let s = seed >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = Math.ceil(rate * (pre + rt60 * 1.15)), p0 = Math.floor(pre * rate), k = 6.9078 / (rt60 * 1.18), ch = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 2; c++) {
    const x = ch[c]; let y = 0;
    for (let i = p0; i < n; i++) { const t = (i - p0) / rate, co = 1 - (1 - (.15 + (1 - damp) * .3)) * (1 - Math.exp(-t / (rt60 * .3))); let v = rnd() * 2 - 1; if (sparse && rnd() < sparse) v = 0; y += co * (v - y); x[i] = y * Math.exp(-k * t); }
    for (let j = 0; j < 6; j++) { const i = p0 + Math.floor((dim / 343) * (.6 + .5 * j + c * .13) * rate); if (i < n) x[i] += (rnd() < .5 ? -1 : 1) * .5 * .7 ** j; }
  }
  return ch;
}
// Reverberation time read back from an IR (Schroeder backward integration, T20 x 3), seconds.
export function t60(ir, rate) {
  let e = 0; const edc = new Float64Array(ir.length); for (let i = ir.length - 1; i >= 0; i--) { e += ir[i] * ir[i]; edc[i] = e; }
  let a = -1, b = -1; for (let i = 0; i < ir.length; i++) { const db = 10 * Math.log10(edc[i] / edc[0] + 1e-30); if (a < 0 && db <= -5) a = i; if (b < 0 && db <= -25) { b = i; break; } }
  return b > a && a >= 0 ? (b - a) * 3 / rate : 0;
}
// 0..1 muffling between two world points (metres): walls on the 2-D cell line between them (the source's own cell and the listener's don't count).
export function occlusion(L, ax, az, bx, bz) {
  let x = Math.floor(ax / CELL), y = Math.floor(az / CELL); const ex = Math.floor(bx / CELL), ey = Math.floor(bz / CELL); if (x === ex && y === ey) return 0;
  const dx = bx - ax, dz = bz - az, sx = Math.sign(dx), sy = Math.sign(dz), tdx = dx ? Math.abs(CELL / dx) : Infinity, tdy = dz ? Math.abs(CELL / dz) : Infinity;
  let tx = dx ? ((sx > 0 ? x + 1 : x) * CELL - ax) / dx : Infinity, ty = dz ? ((sy > 0 ? y + 1 : y) * CELL - az) / dz : Infinity, sum = 0;
  for (let n = 0; n < 200; n++) { if (tx < ty) { x += sx; tx += tdx; } else { y += sy; ty += tdy; } if (x === ex && y === ey) break; sum += BLOCK[L.get(x, y)] ?? 0; }
  return 1 - Math.exp(-sum * .9);
}
export const occFilter = occ => ({ freq: 400 + 16000 * (1 - occ) ** 2.5, gain: 1 - .6 * occ }); // low-pass cutoff (Hz) + gain for an occlusion amount
export const airFreq = d => clamp(16000 / (1 + d / 18), 700, 16000); // air absorption: low-pass cutoff by distance (m)
const GUN = new Set('sidearm rifle scatter lance launcher carbine marksman lmg coil arc rivet hookaxe axe spike grinder strider_gun stinger ravager'.split(' '));
const BOOM = new Set(['explode', 'mite_charge', 'arcburst', 'smokeburst']), LOUD = new Set([...GUN, ...BOOM, 'breacher']);
const DRY = new Set('hit head armor kill pickup use radio recharge airlow empty win lose swap charge snipecharge'.split(' ')); // UI / feedback: no room reverb
// Recorded layers (group in assets/audio/index.json, gain, playback-rate centre); `REPL` names replace the synth when the recording is loaded.
const LAY = { sidearm: ['pistol', .55], carbine: ['pistol', .6, 1.05], rifle: ['magnum', .6], marksman: ['big', .55, .95], lmg: ['magnum', .5, 1.15], scatter: ['powder', .8, .85], launcher: ['big', .5, .7],
  lance: ['magnum', .3, .6], coil: ['big', .35, .8], spike: ['big', .35, .65], strider_gun: ['big', .4, .6], stinger: ['pistol', .25, 1.4], explode: ['boom', .9], mite_charge: ['boom', .6, 1.2],
  reload: ['reload', .35], swap: ['cock', .25], breacher: ['alien', .45, .6], ravager: ['alien', .3, .8], armor: ['plate', .5], guardhit: ['clang', .6], slabhit: ['plate', .4, 1.2], slabbreak: ['glass', .7],
  hurt: ['hurt', .6], door: ['door', .5], casing: ['casing', .55, 1.9], step: [null, .8], impact: [null, .5] }, REPL = new Set(['step', 'casing']), MAXV = 24;

// ---------------------------------------------------------------- the audio engine
export function createAudio(opts = {}) {
  let ctx = null, master, nbuf, hum = null, T0 = 0, cur = { end: 0 }; const forced = !!opts.ctx;
  try {
    ctx = opts.ctx || new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = .45; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ctx = null; }
  /* tone/noise start at currentTime + T0 (speed-of-sound delay) + their own delay and report the latest end time into `cur` (voice accounting) */
  function tone(dst, type, f0, f1, dur, vol, delay = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + T0 + delay; o.type = type; cur.end = Math.max(cur.end, t + dur + .02);
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(dst); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dst, dur, vol, type, f0, f1, delay = 0) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + T0 + delay; s.buffer = nbuf; s.loop = true; f.type = type; cur.end = Math.max(cur.end, t + dur + .02);
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const S = {
    sidearm(d) { tone(d, 'square', 1100, 200, .09, .3); noise(d, .07, .5, 'highpass', 2500, 900); tone(d, 'sine', 180, 60, .1, .5); },
    rifle(d) { tone(d, 'sawtooth', 700, 150, .08, .3); noise(d, .09, .55, 'bandpass', 1800, 500); tone(d, 'sine', 140, 50, .09, .6); },
    scatter(d) { noise(d, .28, .9, 'lowpass', 3000, 200); tone(d, 'square', 220, 40, .2, .5); tone(d, 'sine', 90, 30, .3, .8); },
    lance(d) { tone(d, 'sawtooth', 2400, 300, .35, .35); tone(d, 'sine', 3200, 800, .4, .3); noise(d, .3, .5, 'highpass', 4000, 1000); tone(d, 'sine', 100, 35, .4, .8); },
    launcher(d) { tone(d, 'sine', 160, 45, .35, .9); noise(d, .3, .6, 'lowpass', 900, 150); tone(d, 'triangle', 500, 120, .25, .3); },
    carbine(d) { tone(d, 'sawtooth', 950, 210, .06, .3); noise(d, .07, .5, 'bandpass', 2400, 700); tone(d, 'sine', 170, 60, .07, .5); },
    marksman(d) { noise(d, .06, .8, 'highpass', 2600, 1200); tone(d, 'sawtooth', 1100, 120, .09, .3); tone(d, 'sine', 95, 38, .25, .9); noise(d, .55, .3, 'lowpass', 900, 90, .06); tone(d, 'sine', 70, 35, .5, .35, .08); },
    lmg(d) { tone(d, 'square', 420, 85, .05, .32); noise(d, .06, .6, 'lowpass', 1500, 400); tone(d, 'sine', 100, 45, .07, .7); noise(d, .03, .2, 'highpass', 3500, 5000, .045); },
    coil(d) { tone(d, 'sine', 400, 3600, .11, .22); tone(d, 'sawtooth', 600, 4200, .1, .1); noise(d, .05, .8, 'highpass', 3000, 1500, .11); tone(d, 'sine', 120, 38, .35, 1, .11); noise(d, .35, .5, 'lowpass', 1600, 120, .11); tone(d, 'sine', 2800, 2600, .5, .06, .13); },
    arc(d) { tone(d, 'sawtooth', 110, 70, .3, .3); tone(d, 'square', 3200, 900, .22, .16); for (let i = 0; i < 6; i++) noise(d, .03, .45, 'highpass', 3000 + i * 700, 6000, i * .04); tone(d, 'sine', 60, 45, .3, .6); },
    rivet(d) { tone(d, 'square', 160, 45, .1, .55); noise(d, .12, .6, 'bandpass', 700, 250); tone(d, 'triangle', 640, 300, .16, .3, .025); noise(d, .05, .3, 'highpass', 4000, 2000, .09); },
    hookaxe(d) { noise(d, .2, .55, 'bandpass', 350, 2200); tone(d, 'sine', 1900, 1500, .3, .08, .11); noise(d, .08, .6, 'lowpass', 1200, 150, .12); tone(d, 'sine', 90, 40, .15, .6, .12); },
    axe(d) { S.hookaxe(d); },
    spike(d) { noise(d, .05, .9, 'highpass', 3500, 1500); tone(d, 'sawtooth', 1600, 200, .08, .35); tone(d, 'sine', 90, 35, .3, .8); noise(d, .7, .22, 'lowpass', 1300, 120, .05); },
    grinder(d) { tone(d, 'sawtooth', 220, 110, .16, .3); noise(d, .18, .6, 'bandpass', 1400, 700); tone(d, 'square', 55, 45, .18, .5); },
    strider_gun(d) { tone(d, 'sine', 75, 24, .55, 1); noise(d, .5, .9, 'lowpass', 2000, 80); tone(d, 'square', 180, 40, .25, .5); noise(d, .06, .8, 'highpass', 2500, 800); },
    mite_charge(d) { noise(d, .3, 1, 'lowpass', 2800, 120); tone(d, 'sine', 150, 40, .35, .9); tone(d, 'square', 900, 200, .12, .3); },
    grenade(d) { tone(d, 'square', 1800, 1200, .015, .18); noise(d, .04, .4, 'highpass', 4000, 3000, .08); tone(d, 'triangle', 700, 500, .05, .18, .12); },
    frag(d) { noise(d, .15, .4, 'bandpass', 500, 1500); tone(d, 'sine', 200, 120, .08, .2, .15); },
    arcgren(d) { noise(d, .15, .35, 'bandpass', 700, 1800); tone(d, 'sawtooth', 300, 800, .2, .15, .05); },
    smoke(d) { noise(d, .15, .35, 'bandpass', 500, 1500); tone(d, 'sine', 180, 110, .1, .2, .15); },
    smokeburst(d) { noise(d, .9, .7, 'bandpass', 3500, 700); noise(d, 1.6, .35, 'highpass', 1800, 600, .1); tone(d, 'sine', 120, 50, .25, .4); },
    arcburst(d) { for (let i = 0; i < 9; i++) noise(d, .04, .55, 'highpass', 2500 + i * 400, 7000, i * .035); tone(d, 'sawtooth', 130, 60, .4, .3); tone(d, 'sine', 70, 40, .3, .7); },
    snipecharge(d) { tone(d, 'sine', 500, 4200, 1.25, .12); tone(d, 'sine', 506, 4260, 1.25, .1); tone(d, 'triangle', 250, 2100, 1.25, .07); tone(d, 'square', 40, 40, .3, .0, 0); },
    breacher(d) { tone(d, 'sawtooth', 70, 45, .5, .4); noise(d, .5, .5, 'lowpass', 900, 200); tone(d, 'square', 110, 60, .1, .3, .12); tone(d, 'square', 110, 60, .1, .3, .3); noise(d, .06, .5, 'bandpass', 1800, 900, .02); },
    walker(d) { tone(d, 'sine', 62, 24, .3, 1); noise(d, .22, .6, 'lowpass', 400, 60); noise(d, .18, .3, 'bandpass', 2500, 1200, .1); tone(d, 'triangle', 300, 150, .08, .15, .03); },
    mite(d) { tone(d, 'square', 2300, 2300, .06, .14); tone(d, 'square', 2300, 2300, .06, .14, .11); },
    limpet(d) { noise(d, .05, .6, 'bandpass', 900, 400); tone(d, 'square', 140, 70, .09, .4); tone(d, 'sine', 1800, 1800, .05, .15, .2); },
    alarm(d) { for (let i = 0; i < 4; i++) { tone(d, 'sawtooth', 640, 600, .18, .22, i * .4); tone(d, 'sawtooth', 860, 800, .18, .22, i * .4 + .2); } },
    slabbreak(d) { noise(d, .35, .9, 'highpass', 2500, 600); tone(d, 'sine', 1800, 150, .4, .5); tone(d, 'sawtooth', 900, 60, .3, .3); tone(d, 'sine', 70, 30, .4, .8); },
    slabhit(d) { tone(d, 'sine', 1400, 600, .12, .3); noise(d, .08, .35, 'highpass', 4000, 1800); tone(d, 'triangle', 220, 110, .1, .3); },
    cloak(d) { tone(d, 'sine', 900, 2600, .35, .08); noise(d, .4, .12, 'bandpass', 3000, 6000); },
    air(d) { noise(d, 1.1, .35, 'bandpass', 3800, 1500); tone(d, 'sine', 90, 90, .5, .1); },
    airlow(d) { tone(d, 'sine', 880, 880, .12, .25); tone(d, 'sine', 880, 880, .12, .25, .25); },
    guardhit(d) { tone(d, 'triangle', 420, 200, .25, .4); noise(d, .08, .5, 'bandpass', 1500, 600); tone(d, 'sine', 80, 40, .2, .5); },
    stun(d) { tone(d, 'sawtooth', 2200, 300, .25, .25); noise(d, .2, .4, 'highpass', 3000, 800); },
    stinger(d) { tone(d, 'square', 1700, 600, .06, .2); noise(d, .04, .25, 'highpass', 3500, 2000); },
    ravager(d) { tone(d, 'sawtooth', 300, 60, .3, .6); noise(d, .3, .7, 'lowpass', 1500, 200); },
    charge(d) { tone(d, 'sine', 300, 2400, .8, .18); },
    reload(d) { noise(d, .05, .4, 'highpass', 3000, 1500); tone(d, 'square', 260, 180, .05, .15, .12); noise(d, .06, .5, 'highpass', 2000, 4000, .3); },
    empty(d) { tone(d, 'square', 900, 700, .03, .15); },
    swap(d) { noise(d, .08, .25, 'bandpass', 900, 2400); },
    hit(d) { tone(d, 'square', 1500, 1200, .04, .22); },
    head(d) { tone(d, 'square', 2300, 1700, .07, .3); tone(d, 'sine', 3100, 2500, .1, .25); tone(d, 'triangle', 1200, 3400, .16, .25, .05); },
    armor(d) { tone(d, 'triangle', 380, 240, .09, .3); noise(d, .05, .3, 'bandpass', 2600, 1800); },
    kill(d) { tone(d, 'triangle', 700, 1400, .12, .3); tone(d, 'triangle', 1050, 2100, .14, .25, .07); },
    hurt(d) { noise(d, .12, .6, 'lowpass', 700, 150); tone(d, 'sine', 120, 50, .15, .6); },
    shield(d) { tone(d, 'sine', 2000, 500, .1, .25); noise(d, .08, .3, 'highpass', 5000, 2000); },
    recharge(d) { tone(d, 'sine', 300, 900, .5, .12); },
    explode(d) { noise(d, .9, 1.2, 'lowpass', 2200, 60); tone(d, 'sine', 110, 25, .8, 1.2); },
    impact(d) { noise(d, .05, .3, 'highpass', 2000, 4500); },
    pickup(d) { tone(d, 'sine', 660, 990, .1, .25); tone(d, 'sine', 990, 1480, .14, .25, .08); },
    door(d) { noise(d, .35, .2, 'bandpass', 500, 1800); },
    use(d) { tone(d, 'square', 520, 520, .07, .15); tone(d, 'square', 780, 780, .12, .15, .09); },
    radio(d) { noise(d, .08, .12, 'bandpass', 1800, 1800); tone(d, 'sine', 1200, 1200, .05, .08, .05); },
    step(d) { noise(d, .06, .22, 'lowpass', 500, 120); },
    jump(d) { noise(d, .08, .15, 'lowpass', 300, 600); },
    win(d) { [523, 659, 784, 1046].forEach((f, i) => tone(d, 'triangle', f, f, .5, .25, i * .14)); },
    lose(d) { [392, 330, 262, 196].forEach((f, i) => tone(d, 'sawtooth', f, f * .97, .6, .18, i * .2)); },
  };
  S.casing = d => { const f = 3800 + Math.random() * 1400; tone(d, 'sine', f, f * .8, .05, .12); tone(d, 'sine', f * 1.5, f * 1.3, .03, .06, .045); noise(d, .02, .1, 'highpass', 6000, 5000, .002); };
  S.distant = (d, name) => { const big = name === 'scatter' || name === 'launcher' || name === 'strider_gun' || BOOM.has(name); tone(d, 'sine', 95, 38, big ? .7 : .45, .6); noise(d, big ? .9 : .5, .4, 'lowpass', 700, 90); noise(d, .05, .3, 'bandpass', 1200, 500); };

  // ---- room acoustics: two ConvolverNodes crossfaded when the listener enters a differently sized / surfaced room
  const W = { L: null, style: 'clean' }, lis = { x: 0, z: 0, yaw: 0, cx: -9e9, cy: -9e9 }, irCache = new Map(), occCache = new Map(), bufs = {}; let rvIn, rvOut, rv = null, rvOld = null, rvTimer = 0, room = null, vs = [], loadP = null, warned = false;
  if (ctx) { rvIn = ctx.createGain(); rvOut = ctx.createGain(); rvOut.gain.value = .8; rvOut.connect(master); }
  const dropRv = n => { try { n.conv.disconnect(); n.g.disconnect(); } catch (e) { /* gone */ } };
  function setRoom(p) {
    if (!ctx || (rv && rv.key === p.key)) { room = p; return; }
    let buf = irCache.get(p.key);
    if (!buf) { const ir = makeIR(ctx.sampleRate, p); buf = ctx.createBuffer(2, ir[0].length, ctx.sampleRate); buf.copyToChannel(ir[0], 0); buf.copyToChannel(ir[1], 1); irCache.set(p.key, buf); if (irCache.size > 12) irCache.delete(irCache.keys().next().value); }
    const conv = ctx.createConvolver(), g = ctx.createGain(), t = ctx.currentTime; conv.buffer = buf; g.gain.value = rv ? 0 : 1; if (rv) g.gain.setTargetAtTime(1, t, .25);
    rvIn.connect(conv); conv.connect(g); g.connect(rvOut);
    if (rvOld) dropRv(rvOld); if (rv) { rv.g.gain.setTargetAtTime(0, t, .25); rvOld = rv; clearTimeout(rvTimer); rvTimer = setTimeout(() => { if (rvOld) dropRv(rvOld); rvOld = null; }, 1800); }
    rv = { conv, g, key: p.key }; room = p;
  }
  function analyse() { if (ctx && W.L) setRoom(roomParams(W.L, lis.cx, lis.cy, W.style)); }
  function occAt(src) {
    const k = Math.floor(src.x / CELL) + Math.floor(src.z / CELL) * 4096; let o = occCache.get(k);
    if (o === undefined) { o = occlusion(W.L, lis.x, lis.z, src.x, src.z); if (occCache.size > 400) occCache.clear(); occCache.set(k, o); } return o;
  }

  // ---- recorded layers (assets/audio, CC0): decoded lazily, any failure leaves the synth in charge
  async function loadSamples() {
    const base = opts.base || new URL('../assets/audio/', import.meta.url).href, idx = await (await fetch(base + 'index.json')).json(); let bad = 0;
    await Promise.all(Object.entries(idx).map(async ([k, v]) => {
      try {
        const ab = await ctx.decodeAudioData(await (await fetch(base + v.file)).arrayBuffer()), sr = ab.sampleRate, ch = ab.getChannelData(0);
        bufs[k] = v.segs.map(([s, dur]) => { const n = Math.floor(dur * sr), b = ctx.createBuffer(1, n, sr); b.copyToChannel(ch.subarray(Math.floor(s * sr), Math.floor(s * sr) + n), 0); return b; });
      } catch (e) { bad++; }
    }));
    if (bad) throw new Error(bad + ' of ' + Object.keys(idx).length + ' audio files failed to decode');
  }
  function load() {
    if (!ctx) return Promise.resolve(false);
    return loadP || (loadP = loadSamples().then(() => true, e => { if (ctx && !warned) { warned = true; /* ctx null = closed mid-load (quit): not a failure */ console.warn('[fps] WARN audio samples:', e.message); } return false; }));
  }
  const samp = (dst, group, g, rate, delay = 0, i) => { /* plays a recorded segment into `dst`; false when the group is not loaded */
    const bs = bufs[group]; if (!bs || !ctx) return false; const b = bs[i ?? Math.floor(Math.random() * bs.length)], s = ctx.createBufferSource(), gg = ctx.createGain(), t = ctx.currentTime + T0 + delay;
    s.buffer = b; s.playbackRate.value = rate; gg.gain.value = g; s.connect(gg); gg.connect(dst); s.start(t); cur.end = Math.max(cur.end, t + b.duration / rate); return true;
  };
  const metalish = () => SURF[W.style] === 'step_metal';

  function play(name, vol = 1, pan = 0, src, extra = 0) {
    if (!ctx || (!forced && ctx.state !== 'running') || !S[name]) return;
    const now = ctx.currentTime; let d = 0, g = vol, occ = 0, delay = extra, far = false;
    if (src) {
      const dx = src.x - lis.x, dz = src.z - lis.z; d = Math.hypot(dx, dz); if (pan == null) pan = d > .5 ? (dx * Math.cos(lis.yaw) - dz * Math.sin(lis.yaw)) / d : 0;
      g = LOUD.has(name) ? vol / (1 + d / 9) ** 1.25 : vol / (1 + d * d / 90); if (g < .012) return;
      if (d > 1.5 && W.L) { occ = occAt(src); g *= occFilter(occ).gain; }
      far = d > 38 && (GUN.has(name) || BOOM.has(name)); if (BOOM.has(name) && d > 25) delay += Math.min(1.2, d / 343); /* speed of sound */
    } else if (pan == null) pan = 0;
    vs = vs.filter(v => v.end > now);
    if (src) { const r = rec[name] || (rec[name] = { t: -1, n: 0 }); if (now - r.t < .05) { if (++r.n > 3) return; } else { r.t = now; r.n = 1; } } /* gunfire chatter: at most 4 same-name voices per 50 ms */
    if (vs.length >= MAXV) { let lo = 0; for (let i = 1; i < vs.length; i++) if (vs[i].g < vs[lo].g) lo = i; if (vs[lo].g >= g) return; const v = vs.splice(lo, 1)[0]; v.dry.gain.setTargetAtTime(0, now, .01); setTimeout(() => { try { v.vin.disconnect(); v.dry.disconnect(); } catch (e) { /* gone */ } }, 80); }
    const vin = ctx.createGain(), dry = ctx.createGain(); dry.gain.value = g; vin.connect(dry); let node = dry;
    if (src && (d > 6 || occ)) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(airFreq(d), occFilter(occ).freq); dry.connect(lp); node = lp; }
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); p.connect(master); } else node.connect(master);
    if (room && !DRY.has(name)) { const wg = ctx.createGain(); wg.gain.value = vol * room.wet * (.25 + .75 * Math.min(1, d / 40)) * (far ? 1.6 : 1) * (1 - .35 * occ) / (1 + d / 80); vin.connect(wg); wg.connect(rvIn); }
    const v = { end: now + delay, g, vin, dry }; vs.push(v); cur = v; T0 = delay;
    try {
      const L = LAY[name]; let done = false;
      if (L) {
        let grp = L[0], rate = (L[2] || 1) * (.94 + Math.random() * .12), gl = L[1];
        if (name === 'step') grp = SURF[W.style] || 'step_concrete'; else if (name === 'impact') grp = metalish() ? 'imp_metal' : 'imp_hard'; else if (name === 'casing' && !metalish()) grp = 'imp_hard';
        if (name === 'explode' && d > 60) { grp = 'far'; rate = 1; } else if (far && !BOOM.has(name)) gl *= 1.3;
        if (grp) done = samp(vin, grp, gl, rate) && REPL.has(name);
      }
      if (far) S.distant(vin, name); else if (!done) S[name](vin, name);
    } finally { T0 = 0; }
  }
  const rec = {};
  return {
    play,
    casing(pos, vol = .6) { play('casing', vol, null, pos, .1 + Math.random() * .3); },
    world(L, style) { W.L = L; W.style = style || 'clean'; lis.cx = lis.cy = -9e9; occCache.clear(); if (L && lis.x) { lis.cx = Math.floor(lis.x / CELL); lis.cy = Math.floor(lis.z / CELL); analyse(); } },
    listen(x, z, yaw) {
      lis.x = x; lis.z = z; lis.yaw = yaw; const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
      if (cx !== lis.cx || cy !== lis.cy) { lis.cx = cx; lis.cy = cy; occCache.clear(); analyse(); }
    },
    load,
    stats() { return { voices: vs.length, room: room && room.key, rt60: room && room.rt60, convolvers: (rv ? 1 : 0) + (rvOld ? 1 : 0), samples: Object.keys(bufs).length }; },
    resume() {
      if (!ctx) return; const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); load();
      if (!hum) { hum = ctx.createGain(); hum.gain.value = .035; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; f.connect(hum); hum.connect(master);
        for (const fr of [55, 55.7, 82.4]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); } }
    },
    close() { clearTimeout(rvTimer); if (ctx) { try { const r = ctx.close(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* already closed */ } ctx = null; } },
  };
}
