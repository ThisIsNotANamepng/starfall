// WebAudio synth for the FPS module. Everything is generated; fails silent if audio is unavailable.
// play(name, vol, pan). Names (unknown names are ignored): sidearm rifle scatter lance launcher stinger ravager charge reload empty swap hit head armor kill hurt shield recharge explode impact
//   pickup door use radio step jump win lose  +NEW weapons: carbine marksman lmg coil arc rivet hookaxe(+axe) spike grinder strider_gun mite_charge
//   +NEW grenades: grenade (pin/lever), frag, arcgren, smoke (throw/burst), smokeburst, arcburst
//   +NEW enemy/world: snipecharge (rising sniper whine ~1.2 s, use instead of 'charge' for sniper), breacher (charging clank-roar), walker (footfall), mite (beep pair), limpet (clamp + beep),
//     alarm (two-tone siren, ~1.6 s), slabbreak (shield shatter), slabhit, cloak (saboteur shimmer), air (refill hiss), airlow (low-oxygen warning), guardhit (clang), stun
export function createAudio() {
  let ctx = null, master, nbuf, hum = null;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = .45; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ctx = null; }
  function tone(dst, type, f0, f1, dur, vol, delay = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay; o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(dst); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dst, dur, vol, type, f0, f1, delay = 0) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + delay; s.buffer = nbuf; s.loop = true; f.type = type;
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
  return {
    play(name, vol = 1, pan = 0) {
      if (!ctx || ctx.state !== 'running' || !S[name]) return;
      const g = ctx.createGain(); g.gain.value = vol;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); } else g.connect(master);
      S[name](g);
    },
    resume() {
      if (!ctx) return; const r = ctx.resume(); if (r && r.catch) r.catch(() => {});
      if (!hum) { hum = ctx.createGain(); hum.gain.value = .035; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; f.connect(hum); hum.connect(master);
        for (const fr of [55, 55.7, 82.4]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); } }
    },
    close() { if (ctx) { try { const r = ctx.close(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* already closed */ } ctx = null; } },
  };
}
