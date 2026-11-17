// WebAudio synth for the FPS module. Everything is generated; fails silent if audio is unavailable.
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
    stinger(d) { tone(d, 'square', 1700, 600, .06, .2); noise(d, .04, .25, 'highpass', 3500, 2000); },
    ravager(d) { tone(d, 'sawtooth', 300, 60, .3, .6); noise(d, .3, .7, 'lowpass', 1500, 200); },
    charge(d) { tone(d, 'sine', 300, 2400, .8, .18); },
    reload(d) { noise(d, .05, .4, 'highpass', 3000, 1500); tone(d, 'square', 260, 180, .05, .15, .12); noise(d, .06, .5, 'highpass', 2000, 4000, .3); },
    empty(d) { tone(d, 'square', 900, 700, .03, .15); },
    swap(d) { noise(d, .08, .25, 'bandpass', 900, 2400); },
    hit(d) { tone(d, 'square', 1500, 1200, .04, .22); },
    head(d) { tone(d, 'square', 2300, 1700, .07, .28); tone(d, 'sine', 3100, 2500, .08, .2); },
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
