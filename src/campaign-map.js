// Campaign level select: a zoomable map. Top layer = star map of the Reach systems (+ Sol), clicking Sol zooms into Earth/Moon.
// DOM buttons over inline SVG (so keyboard, text scale and test/menu.html's click-by-text all work). Mission indices are 0-based into CAMPAIGN.
// Coordinates are in a 1000x560 box. `l` = label on the left. Every mission index must appear exactly once (checked in test/unit.mjs).
export const SYSTEMS = [
  { name: 'Sol', x: 90, y: 100, sol: 1, sub: 'Earth · Luna' },
  { name: 'Kessar', x: 170, y: 380, m: [0, 1, 4] }, // Meridian in the Drift, Kessar IV colony
  { name: 'Tessaly', x: 330, y: 210, m: [2, 3] },
  { name: 'Harrow', x: 390, y: 440, m: [5] },
  { name: 'Orrin', x: 560, y: 300, m: [6, 8, 9] }, // Belt foundry, Patient Grief, the Narrows
  { name: 'Varkhul', x: 720, y: 180, m: [11, 12, 13] },
  { name: "Varkhul's Maw", x: 790, y: 400, m: [16, 17, 18, 19] },
  { name: 'Ilum', x: 900, y: 90, l: 1, m: [7, 20, 21, 22, 23] },
];
export const EARTH = [ // the Sol layer
  { name: 'Geneva', x: 370, y: 230, m: [10] },
  { name: 'Quito Skyhook', x: 130, y: 500, m: [14] },
  { name: 'Luna', x: 800, y: 170, m: [15] },
];
SYSTEMS[0].m = EARTH.flatMap(e => e.m);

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
<div class="layer earth"><svg viewBox="0 0 1000 560" preserveAspectRatio=none aria-hidden=true fill=none stroke=#fff>
<circle cx=330 cy=300 r=190 fill=#050505 stroke-opacity=.3 /><ellipse cx=330 cy=300 rx=190 ry=60 stroke-opacity=.1 /><ellipse cx=330 cy=300 rx=70 ry=190 stroke-opacity=.1 /><ellipse cx=330 cy=300 rx=190 ry=150 stroke-opacity=.06 />
<circle cx=330 cy=300 r=487 stroke-opacity=.1 stroke-dasharray="3 7" /><circle cx=800 cy=170 r=34 fill=#0b0b0b stroke-opacity=.3 /><line x1=196 y1=434 x2=130 y2=500 stroke-opacity=.5 /></svg>
<button class=zback>← Star map<small>Sol system · Earth &amp; Luna</small></button>${EARTH.map(e => node(e)).join('')}</div>
<div class=mlist hidden></div>
<div class=legend><span class=done>Cleared</span><span class=next>Next</span><span class=open>In progress</span><span class=lock>Locked</span></div>` }));
  const $ = q => root.querySelector(q), list = $('.mlist'), nodes = [...root.querySelectorAll('.node')];
  const closeList = () => { list.hidden = true; root.querySelector('.node.on')?.classList.remove('on'); };
  const view = v => { closeList(); root.dataset.v = v; (v === 'earth' ? $('.earth .node:not([disabled])') || $('.zback') : $('.sol'))?.focus(); };
  const open = (el, s) => {
    closeList(); el.classList.add('on'); list.className = 'mlist ' + (s.x < 500 ? 'right' : 'left');
    list.innerHTML = `<h4>${esc(s.name)}</h4>` + s.m.map(i => `<button class="${next(i) ? 'next' : ''}" data-i=${i} ${i > unlocked ? 'disabled' : ''}>${i + 1}. ${esc(C[i].name)}<small>${esc(C[i].place || '')}</small></button>`).join('') + '<button class=close>× Close</button>';
    list.hidden = false; list.scrollTop = 0; list.querySelector('button:not([disabled])').focus({ preventScroll: true });
  };
  list.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.className === 'close') { closeList(); root.querySelector('.stars .node:not(.sol)')?.focus(); } else if (b.dataset.i) go(+b.dataset.i); };
  nodes.forEach((el, k) => {
    const s = k < SYSTEMS.length ? SYSTEMS[k] : EARTH[k - SYSTEMS.length];
    el.onclick = () => s.sol ? view('earth') : s.m.length === 1 ? go(s.m[0]) : open(el, s);
  });
  $('.zback').onclick = () => view('stars');
  root.dataset.v = 'stars';
  return e => { if (e.code !== 'Escape') return; if (!list.hidden) { const on = root.querySelector('.node.on'); closeList(); on?.focus(); } else if (root.dataset.v === 'earth') view('stars'); };
}
