// Small shared helpers (no three.js, no DOM): import these instead of re-declaring them per file.
// esc: text -> HTML-safe text (also safe inside a "double-quoted" attribute).
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// mulberry(seed) -> rng() in [0, 1): small seeded generator (integer seeds), used wherever co-op peers must get the same random numbers.
export const mulberry = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
