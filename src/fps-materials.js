// Photo-scanned CC0 surface materials for FPS level walls / floors / ceilings / crates (owned by the "materials" stream; see journal/realism.md).
// CONTRACT (fixed by the coordinator; fps-world.js codes against it)
//   export const THEME_MATS = { <themeKey>: { wall, floor, ceil, crate } }   // values are material ids (keys of MATERIALS); a missing slot = keep the procedural painter
//   export const MATERIALS = { <id>: { dir, tile, files: { map, normal, rough, ao?, disp?, metal? } } }
//       dir   = folder under assets/materials/ ; files = file names inside it (JPG, OpenGL-convention normal map) ; tile = metres covered by one texture repeat
//   export async function loadThemeMaterials(themeKey, { maxAniso = 8 } = {})
//       -> null (unknown theme, or any load failure: log one `[fps] WARN materials:` line) |
//          { wall, floor, ceil, crate } each = null | { map, normalMap, roughnessMap, aoMap?, displacementMap?, metalnessMap?, tile }
//       Textures: THREE.Texture, wrapS/T = RepeatWrapping, map in SRGBColorSpace (data maps stay linear), anisotropy = maxAniso, generateMipmaps on.
//       The caller owns them (fps-world.js disposes them with the level). Never throws; the game must run with the procedural look if assets are missing.
// Sources/licences: assets/LICENSE.md (all ambientCG, CC0 1.0). The scans are near-neutral; the theme's own wall/floor/ceil/crate colour is the intended tint
// (multiply the map by it), except lattice (violet) and the hazard/navy accents, which stay procedural overlays.
import * as THREE from 'three';

const F = { map: 'color.jpg', normal: 'normal.jpg', rough: 'rough.jpg', ao: 'ao.jpg', disp: 'disp.jpg' }; // no metalness: the scan layer ignores it so scanned metals never go black
// ids = lowercase ambientCG asset ids; `has` lists the optional maps present ('a' = ao)
const def = (id, tile, has = '') => [id, { dir: id, tile, files: Object.fromEntries(['map', 'normal', 'rough', ...(has.includes('a') ? ['ao'] : []), 'disp'].map(k => [k, F[k]])) }];
export const MATERIALS = Object.fromEntries([
  def('metal061b', 1.5, 'm'), def('metal041a', 1.5, 'm'), def('metal038', 1.5, 'm'), def('metal055a', 1.5, 'm'), def('metal063', 1.5, 'm'), def('metal027', 1.5, 'm'),
  def('diamondplate008c', 1, 'am'), def('metalplates013', 2, 'am'), def('metalplates011', 2, 'am'),
  def('plaster001', 2), def('plaster003', 2), def('plaster004', 2), def('snow013', 2, 'a'), def('ice001', 2),
  def('concrete031', 2, 'a'), def('concrete036', 2), def('concrete042a', 2, 'a'), def('concrete047a', 2, 'a'), def('concrete048', 2, 'a'),
  def('rock030', 2, 'a'), def('rock035', 2, 'a'), def('ground080', 2.5, 'a'),
  def('carpet012', 1, 'a'), def('wood049', 1.2), def('wood051', 1.2),
]);

const S = (wall, floor, ceil, crate) => ({ wall, floor, ceil, crate });
export const THEME_MATS = {
  concord: S('metal061b', 'diamondplate008c', 'metal041a', 'metal038'),
  dark: S('metal061b', 'diamondplate008c', 'metal041a', 'metal038'),
  tessa: S('plaster004', 'diamondplate008c', 'metal041a', 'metal038'),
  kessar: S('concrete048', 'ground080', 'concrete048', 'wood049'),
  foundry: S('metalplates013', 'metal063', 'metal063', 'metalplates011'),
  derelict: S('metal061b', 'diamondplate008c', 'metal063', 'metal038'),
  brig: S('metal063', 'concrete031', 'concrete031', 'metalplates011'),
  maw: S('rock035', 'metal063', 'rock035', 'metal027'),
  ice: S('snow013', 'diamondplate008c', 'plaster004', 'metal038'),
  hull: S('metal038', 'metal055a', 'metal041a', 'metal063'),
  ringhold: S('concrete047a', 'concrete031', 'metal063', 'wood049'),
  ashfall: S('rock030', 'concrete042a', 'concrete042a', 'metalplates011'),
  earth: S('plaster003', 'carpet012', 'plaster001', 'wood051'),
  skyhook: S('concrete036', 'concrete042a', 'metal041a', 'metal038'),
  luna: S('metal055a', 'concrete031', 'metal041a', 'metal063'),
  lattice: S('ice001', 'rock035', 'rock035', 'metal027'),
};

const KEY = { map: 'map', normal: 'normalMap', rough: 'roughnessMap', ao: 'aoMap', disp: 'displacementMap', metal: 'metalnessMap' };
const base = new URL('../assets/materials/', import.meta.url);

export async function loadThemeMaterials(themeKey, { maxAniso = 8, disp = true } = {}) { // disp:false skips height maps (only parallax on high uses them)
  const th = THEME_MATS[themeKey];
  if (!th) return null;
  try {
    const loader = new THREE.TextureLoader(), cache = {}; // one texture set per id, shared by slots that reuse it
    const load = (id) => cache[id] ||= (async () => {
      const m = MATERIALS[id], o = { tile: m.tile };
      await Promise.all(Object.entries(m.files).filter(([k]) => disp || k !== 'disp').map(async ([k, f]) => {
        const t = await loader.loadAsync(new URL(m.dir + '/' + f, base).href);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.generateMipmaps = true;
        if (k === 'map') t.colorSpace = THREE.SRGBColorSpace;
        o[KEY[k]] = t;
      }));
      return o;
    })();
    const out = {};
    for (const slot of ['wall', 'floor', 'ceil', 'crate']) out[slot] = th[slot] && MATERIALS[th[slot]] ? await load(th[slot]) : null;
    return out;
  } catch (e) { console.warn('[fps] WARN materials: ' + themeKey + ': ' + (e && e.message || e)); return null; }
}
