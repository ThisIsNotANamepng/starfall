// Campaign level select: a star map of the Reach systems (+ Sol). Clicking a system swoops into its 3D planet view (src/campaign-planet.js, loaded on demand;
// the DOM list below is the fallback when WebGL is missing).
// DOM buttons over inline SVG (so keyboard, text scale and test/menu.html's click-by-text all work). Mission indices are 0-based into CAMPAIGN.
// Coordinates are in a 1000x560 box. `l` = label on the left. Every mission index must appear exactly once, and match the sites of VIEWS in campaign-planet.js (test/unit.mjs).
export const SYSTEMS = [
  { name: 'Sol', x: 90, y: 100, sol: 1, m: [10, 14, 15], sub: 'Earth · Luna' },
  { name: 'Kessar', x: 170, y: 380, m: [0, 1, 4] }, // Meridian in the Drift, Kessar IV colony
  { name: 'Tessaly', x: 330, y: 210, m: [2, 3] },
  { name: 'Harrow', x: 390, y: 440, m: [5] },
  { name: 'Orrin', x: 560, y: 300, m: [6, 8, 9] }, // Belt foundry, Patient Grief, the Narrows
  { name: 'Varkhul', x: 720, y: 180, m: [11, 12, 13] },
  { name: "Varkhul's Maw", x: 790, y: 400, m: [16, 17, 18, 19] },
  { name: 'Ilum', x: 900, y: 90, l: 1, m: [7, 20, 21, 22, 23] },
];
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const stars = n => Array.from({ length: n }, () => `<circle cx=${(rnd() * 1000) | 0} cy=${(rnd() * 560) | 0} r=${(.5 + rnd() * .9).toFixed(1)} fill=#fff opacity=${(.2 + rnd() * .6).toFixed(2)} />`).join('');
const pos = s => `left:${s.x / 10}%;top:${s.y / 5.6}%`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// p: the screen panel to fill. C: CAMPAIGN. unlocked: missions won (i <= unlocked is playable). go(i): launch. Returns the keydown handler (Esc closes the list / zooms out).
export function campaignMap(p, { C, unlocked, go }) {
  const next = i => i === unlocked, done = i => i < unlocked;
  const state = ms => ms.some(next) ? 'next' : ms.every(done) ? 'done' : ms.some(done) ? 'open' : 'lock';
  const top = new Map(); SYSTEMS.forEach(s => s.m.forEach(i => top.set(i, s)));
  const routes = new Map(); // faint line between the systems of consecutive missions; bright once the later one is reachable
  for (let i = 0; i + 1 < C.length; i++) { const a = top.get(i), b = top.get(i + 1); if (a !== b) { const k = a.name + '>' + b.name; routes.set(k, [a, b, (routes.get(k)?.[2]) || i + 1 <= unlocked]); } }
  const line = ([a, b, on]) => `<line x1=${a.x} y1=${a.y} x2=${b.x} y2=${b.y} stroke=#fff stroke-opacity=${on ? .38 : .1} ${on ? '' : 'stroke-dasharray="3 7"'} />`;
  const node = (s, cls = '') => {
    const st = state(s.m), n = s.m.filter(done).length;
    const sub = s.sub || (s.m.length > 1 ? `${n}/${s.m.length} cleared` : esc(C[s.m[0]].name));
    return `<button class="node ${st} ${s.l ? 'left' : ''} ${cls}" data-m="${s.m}" style="${pos(s)}" ${s.m.length === 1 && s.m[0] > unlocked ? 'disabled' : ''}><span>${esc(s.name)}<small>${sub}</small></span></button>`;
  };
  p.insertAdjacentHTML('beforeend', `<svg class=bg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" aria-hidden=true>${stars(240)}</svg>`);
  const root = p.appendChild(Object.assign(document.createElement('div'), { className: 'cmap', innerHTML: `
<div class="layer stars"><svg viewBox="0 0 1000 560" preserveAspectRatio=none aria-hidden=true>${[...routes.values()].map(line).join('')}</svg>${SYSTEMS.map(s => node(s, s.sol ? 'sol' : '')).join('')}</div>
<div class=mlist hidden></div>
<div class=legend><span class=done>Cleared</span><span class=next>Next</span><span class=open>In progress</span><span class=lock>Locked</span></div>` }));
  const list = root.querySelector('.mlist'), nodes = [...root.querySelectorAll('.node')];
  let pv = null, opening = false;
  const closeList = () => { list.hidden = true; root.querySelector('.node.on')?.classList.remove('on'); };
  const launch = i => { pv?.dispose(); go(i); }; // free the planet view's GPU context before a mission takes over
  const open = (el, s) => {
    closeList(); el.classList.add('on'); list.className = 'mlist ' + (s.x < 500 ? 'right' : 'left');
    list.innerHTML = `<h4>${esc(s.name)}</h4>` + s.m.map(i => `<button class="${next(i) ? 'next' : ''}" data-i=${i} ${i > unlocked ? 'disabled' : ''}>${i + 1}. ${esc(C[i].name)}<small>${esc(C[i].place || '')}</small></button>`).join('') + '<button class=close>× Close</button>';
    list.hidden = false; list.scrollTop = 0; list.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  };
  list.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.className === 'close') { closeList(); root.querySelector('.node:not(.sol)')?.focus(); } else if (b.dataset.i) launch(+b.dataset.i); };
  nodes.forEach((el, k) => {
    const s = SYSTEMS[k];
    el.onclick = async () => {
      if (pv || opening) return; opening = true;
      try { pv = (await import('./campaign-planet.js')).planetView(p, { sys: s, C, unlocked, go, onClose: () => { pv = null; el.focus(); } }); }
      catch (e) { console.warn('[menu] planet view unavailable:', e.message); for (const v of p.querySelectorAll('.pview')) { v.querySelector('canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); v.remove(); } } // a view that threw half-built must not stay as a black overlay holding a GPU context
      opening = false; if (!pv) open(el, s);
    };
  });
  root.dataset.v = 'stars';
  return e => { if (e.code !== 'Escape') return; if (pv) pv.close(); else if (!list.hidden) { const on = root.querySelector('.node.on'); closeList(); on?.focus(); } };
}
