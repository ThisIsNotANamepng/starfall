// Poly Haven CC0 HDRIs (1k .hdr, assets/hdri/) used ONLY as environment reflection / image-based light on the planet-surface themes; the visible sky stays procedural.
// loadHdri(theme) -> raw | null (never throws); hdriTexture(raw, sunDir) -> equirect HalfFloat DataTexture for makeEnv, its sun rotated to the procedural sun's azimuth.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const THEME_HDRI = { kessar: 'kessar', ice: 'ice', earth: 'earth', skyhook: 'earth', ashfall: 'ashfall' };
const MEAN = .55; // target mean luminance after normalising (scene units; th.env then scales it like the procedural env)

export async function loadHdri(theme) {
  const f = THEME_HDRI[theme]; if (!f) return null;
  try {
    const t = await new RGBELoader().setDataType(THREE.FloatType).loadAsync(new URL('../assets/hdri/' + f + '.hdr', import.meta.url).href), { width: W, height: H, data: src } = t.image;
    const w = W >> 1, h = H >> 1, d = new Float32Array(w * h * 4); /* 2x2 box downsample: IBL needs no more, and it quarters the work below */
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) s += src[((y * 2 + j) * W + x * 2 + i) * 4 + k]; d[(y * w + x) * 4 + k] = s / 4; }
    let m = 0; for (let i = 0; i < w * h; i++) m += d[i * 4] * .2126 + d[i * 4 + 1] * .7152 + d[i * 4 + 2] * .0722; m /= w * h;
    const cap = m * 20, k = MEAN / Math.min(m, cap); let bi = 0, bl = 0; /* the sun disk is clamped (PMREM fireflies) after we located it */
    for (let i = 0; i < w * h; i++) { const l = d[i * 4] * .2126 + d[i * 4 + 1] * .7152 + d[i * 4 + 2] * .0722; if (l > bl) { bl = l; bi = i; } const c = l > cap ? cap / l : 1; for (let q = 0; q < 3; q++) d[i * 4 + q] *= c * k; d[i * 4 + 3] = 1; }
    t.dispose(); return { w, h, d, su: ((bi % w) + .5) / w };
  } catch (e) { console.warn('[fps] WARN hdri:', e.message); return null; }
}

export function hdriTexture(raw, sun) {
  const { w, h, d } = raw, su = Math.atan2(sun.z, sun.x) / (Math.PI * 2) + .5, shift = Math.round((su - raw.su) * w), out = new Uint16Array(w * h * 4), toH = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + ((x - shift) % w + w) % w) * 4, o = (y * w + x) * 4; out[o] = toH(d[s]); out[o + 1] = toH(d[s + 1]); out[o + 2] = toH(d[s + 2]); out[o + 3] = toH(1); }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.flipY = true; t.generateMipmaps = false; t.needsUpdate = true; return t; /* flipY like RGBELoader: rows are top-first */
}
