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
export const THEME_MATS = {};
export const MATERIALS = {};
export async function loadThemeMaterials() { return null; }
