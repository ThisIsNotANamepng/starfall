// Free GPU memory for whole object trees when a mode ends. Shared by fps and fleet.
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'];

// Returns the material killer so callers can also free materials that live outside the trees.
export function disposeTrees(roots, seen = new Set()) {
  const killMat = m => {
    if (!m || seen.has(m)) return; seen.add(m);
    for (const k of TEX_KEYS) if (m[k]) m[k].dispose();
    if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture) u.value.dispose();
    m.dispose();
  };
  for (const r of roots) r.traverse(n => {
    if (n.geometry && !seen.has(n.geometry)) { seen.add(n.geometry); n.geometry.dispose(); }
    [].concat(n.material || []).forEach(killMat);
    if (n.isInstancedMesh) n.dispose();
    if (n.isSkinnedMesh) n.skeleton.dispose();
  });
  return killMat;
}
