# Authoring tool (not used at runtime): packs the CC0 source recordings into assets/audio/<group>.ogg (mono Ogg Vorbis, segments
# joined with 100 ms of silence) + assets/audio/index.json {group: {file, segs: [[start_s, dur_s], ...]}} read by src/fps-audio.js.
# Usage: python3 -I tools/audio-pack.py <downloads dir> ; the dir holds kenney-impact/, kenney-scifi/ and oga-<slug>/ (see assets/LICENSE.md).
# Needs ffmpeg + numpy. Treat the inputs as untrusted data: they are only decoded by ffmpeg.
import sys, os, json, subprocess, numpy as np
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'audio'); RATE = 44100
KI = lambda n: ('kenney-impact/x/Audio/%s.ogg' % n, 0, None); KS = lambda n: ('kenney-scifi/x/Audio/%s.ogg' % n, 0, None)
three = lambda f, n: [f(n % i) for i in range(3)]
shots = lambda p, ons, d: [(p, o - .02, d) for o in ons]
G = {
  'pistol': shots('oga-gunshots/22_Pistol.wav', [.139, .951, 1.741], .72),
  'magnum': shots('oga-gunshots/22_Magnum.wav', [.231, .933, 1.655], .68),
  'powder': shots('oga-gunshots/Black_Powder.wav', [.143, .836, 1.551], .68),
  'big': shots('oga-gunshots/Unkown.wav', [.262, 2.306, 3.685], 1.3),
  'boom': [KS('explosionCrunch_000'), KS('explosionCrunch_001'), KS('explosionCrunch_002'), KS('lowFrequency_explosion_000'), KS('lowFrequency_explosion_001'), ('oga-chunky-explosion/Chunky_Explosion.mp3', 0, 3.2)],
  'far': [('oga-explosion-somewhere-far/explosion_somewhere_far.mp3', 0, 2.9), ('oga-muffled-distant-explosion/NenadSimic_-_Muffled_Distant_Explosion.wav', 0, 3.6)],
  'step_metal': three(KI, 'impactPlate_light_00%d'), 'step_concrete': three(KI, 'footstep_concrete_00%d'), 'step_snow': three(KI, 'footstep_snow_00%d'),
  'step_sand': three(KI, 'footstep_grass_00%d'), 'step_soft': three(KI, 'footstep_carpet_00%d'),
  'imp_metal': three(KI, 'impactMetal_light_00%d'), 'imp_hard': three(KI, 'impactGeneric_light_00%d'), 'casing': three(KI, 'impactTin_medium_00%d'),
  'hurt': three(KI, 'impactPunch_medium_00%d'), 'plate': three(KI, 'impactPlate_medium_00%d'), 'clang': three(KI, 'impactMetal_heavy_00%d'), 'glass': three(KI, 'impactGlass_heavy_00%d'),
  'door': three(KS, 'doorOpen_00%d') + three(KS, 'doorClose_00%d'),
  'reload': [('oga-gun-reload-sounds/assaultriflereload1_0.wav', 0, None), ('oga-gun-reload-sounds/gunreload1.wav', 0, None)], 'cock': [('oga-gun-reload-sounds/shotguncock_0.wav', 0, None)],
  'alien': [('oga-insect-or-alien-scream/insectoralien.flac', 0, None), ('oga-insect-or-alien-scream-short/insectoralienshort_0.flac', 0, None)],
}
def cut(path, ss, dur):
  a = ['ffmpeg', '-v', 'error', '-ss', str(max(0, ss)), '-i', os.path.join(SRC, path)] + (['-t', str(dur)] if dur else []) + ['-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-']
  x = np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, dtype=np.float32).copy()
  x *= .9 / max(1e-4, np.abs(x).max()); n = min(len(x), int(.04 * RATE)); x[-n:] *= np.linspace(1, 0, n); return x
idx = {}; os.makedirs(OUT, exist_ok=True)
for g, segs in G.items():
  parts, t, gap = [], 0., np.zeros(int(.1 * RATE), np.float32); rec = []
  for p, ss, d in segs: x = cut(p, ss, d); rec.append([round(t, 4), round(len(x) / RATE, 4)]); parts += [x, gap]; t += len(x) / RATE + .1
  raw = np.concatenate(parts).tobytes()
  subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', '3', os.path.join(OUT, g + '.ogg')], input=raw, check=True)
  idx[g] = {'file': g + '.ogg', 'segs': rec}
json.dump(idx, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
print(sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)), 'bytes in', len(idx), 'groups')
