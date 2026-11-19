// Pure rules behind squad split orders and the ammo-box grenade top-up (fps.js calls them; test/unit.mjs asserts them).

// Split order: points take turns, each taking the nearest ally still free, so the squad divides evenly and nobody crosses the map.
// pts, pos: arrays of {x, z}. Returns, for each ally, the index of its point.
export function splitAssign(pts, pos) {
  const out = new Array(pos.length).fill(-1); let left = pos.length;
  for (let j = 0; left; j = (j + 1) % pts.length) { const p = pts[j]; let bi = -1, bd = Infinity;
    pos.forEach((b, i) => { if (out[i] >= 0) return; const d = (b.x - p.x) ** 2 + (b.z - p.z) ** 2; if (d < bd) { bd = d; bi = i; } });
    out[bi] = j; left--; }
  return out;
}

// Ammo box: +1 grenade while the issued total is under 3 — the selected type if it is issued, else the first issued type. Returns the key or null.
export function grenadeTopUp(counts, issued, selected, order) {
  const have = order.reduce((n, k) => n + (issued.includes(k) ? counts[k] || 0 : 0), 0);
  return have < 3 ? [selected, ...order].find(k => k && issued.includes(k)) || null : null;
}
