// Touch controls for the FPS modes. No game logic here: every control replays the keyboard/mouse events fps.js already handles
// (keydown/keyup on window, mousedown on the .sfc wrap, mousemove deltas, wheel), so the sim is untouched.
// Left half = floating move stick (push past the ring = sprint), right half = look, buttons on top. Tracked per pointerId (multi-touch).
export const touchWanted = opts => !!opts.touch || /[?&]touch\b/.test(location.search) || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0;

const CSS = `.tc{position:absolute;inset:0;z-index:3;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;--b:clamp(44px,11.5vmin,76px);font:600 10px/1 "Inter",Helvetica,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#f2f2f2}
.tc *{touch-action:none;box-sizing:border-box}
.tc .tb{position:absolute;width:calc(var(--b)*var(--s,1));height:calc(var(--b)*var(--s,1));border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(8,8,8,.6);display:flex;align-items:center;justify-content:center;text-align:center}
.tc .tb.on{background:rgba(255,90,31,.35);border-color:#ff5a1f}
.tc .st{position:absolute;left:calc(var(--b)*2.4);top:68%;width:calc(var(--b)*2.2);height:calc(var(--b)*2.2);margin:calc(var(--b)*-1.1) 0 0 calc(var(--b)*-1.1);border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(8,8,8,.3);pointer-events:none;opacity:.5}
.tc .st i{position:absolute;left:50%;top:50%;width:calc(var(--b)*.9);height:calc(var(--b)*.9);margin:calc(var(--b)*-.45) 0 0 calc(var(--b)*-.45);border-radius:50%;background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.3)}
.tc .sq{display:none}.tc .sq.open{display:block}
.sfc .ov{z-index:40}.sfc .map{width:110px;height:110px;right:8px;top:8px}.sfc .ammo{right:auto;left:50%;bottom:4px;transform:translateX(-50%) scale(.5);transform-origin:center bottom}`;
// [id, label, right, bottom, size] in button units (--b)
const BTN = [['fire', 'FIRE', .3, .3, 1.6], ['jump', 'JUMP', .4, 2.1], ['ads', 'AIM', 2.1, .5], ['rel', 'RELOAD', 2.2, 1.8], ['gren', 'GREN', 3.5, .5], ['crouch', 'CROUCH', 3.6, 1.8], ['use', 'USE', .4, 3.6], ['wpn', 'WPN', .4, 4.8]];
const TOP = [['pause', 'II'], ['map', 'MAP'], ['squad', 'SQD'], ['shield', 'SHLD']];
const SQ = [['sqf', 'FOLLOW'], ['sqh', 'HOLD'], ['sqc', 'COVER'], ['sqg', 'GO']];

export function touchControls({ wrap, pause, sens }) {
  sens = sens || 1.6;
  const L = document.createElement('div'); L.className = 'tc';
  const btn = (id, label, css, s) => `<div class="tb" data-b="${id}" style="${css};--s:${s || 1}">${label}</div>`;
  const topRow = i => `right:calc(126px + var(--b)*.8*${i} + ${i * 6}px)`;
  L.innerHTML = `<style>${CSS}</style><div class="st"><i></i></div>`
    + BTN.map(([id, t, r, b, s]) => btn(id, t, `right:calc(var(--b)*${r});bottom:calc(var(--b)*${b})`, s)).join('')
    + TOP.map(([id, t], i) => btn(id, t, `top:8px;${topRow(i)}`, .8)).join('')
    + `<div class="sq">${SQ.map(([id, t], i) => btn(id, t, `top:calc(14px + var(--b)*.8*${i + 1} + ${i * 6}px);${topRow(2)}`, .8)).join('')}</div>`;
  wrap.appendChild(L);
  const stick = L.querySelector('.st'), knob = stick.firstChild, sq = L.querySelector('.sq'), ptr = new Map(), held = {};
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  const mouse = (b, down) => (down ? wrap : window).dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', { button: b, bubbles: true }));
  let rx = 0, ry = 0;
  const look = (dx, dy) => { rx += dx * sens; ry += dy * sens; const x = Math.trunc(rx), y = Math.trunc(ry); rx -= x; ry -= y; if (x || y) document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y })); };
  const TAP = { rel: 'KeyR', gren: 'KeyG', use: 'KeyE', shield: 'KeyF', map: 'KeyT', sqf: 'KeyZ', sqh: 'KeyX', sqc: 'KeyB', sqg: 'KeyN' };
  const flag = (b, v) => { held[b] = v; L.querySelector(`[data-b=${b}]`).classList.toggle('on', v); };
  const press = (b, down) => {
    if (b === 'fire') return mouse(0, down);
    if (b === 'jump') return key('Space', down);
    if (!down) return;
    if (TAP[b]) { key(TAP[b], true); key(TAP[b], false); } // G: tap = throw at once (no cook)
    else if (b === 'ads') { flag(b, !held[b]); mouse(2, held[b]); }
    else if (b === 'crouch') { flag(b, !held[b]); key('KeyC', held[b]); }
    else if (b === 'wpn') wrap.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, bubbles: true, cancelable: true }));
    else if (b === 'pause') pause();
    else if (b === 'squad') sq.classList.toggle('open');
    if (b !== 'squad' && b.startsWith('sq')) sq.classList.remove('open');
  };
  const bu = () => parseFloat(getComputedStyle(L).getPropertyValue('--b')) || 50;
  const drive = p => { // stick vector -> WASD, Shift when pushed past the ring
    const dx = p.x - p.x0, dy = p.y - p.y0, r = bu() * 1.1, len = Math.hypot(dx, dy), k = len > r ? r / len : 1, t = r * .3;
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    key('KeyA', dx < -t); key('KeyD', dx > t); key('KeyW', dy < -t); key('KeyS', dy > t); key('ShiftLeft', len > r * 1.25 && dy < -t);
  };
  const down = e => {
    e.preventDefault(); if (ptr.has(e.pointerId)) return;
    const bt = e.target.closest && e.target.closest('[data-b]'), b = bt && bt.dataset.b, r = L.getBoundingClientRect();
    const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b, k: b ? (b === 'fire' ? 'look' : 'btn') : e.clientX < r.left + r.width / 2 ? 'stick' : 'look' };
    ptr.set(e.pointerId, p); try { L.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer id in tests */ }
    if (b) { press(b, true); if (b === 'fire' || b === 'jump') bt.classList.add('on'); }
    if (p.k === 'stick') { stick.style.opacity = 1; stick.style.left = e.clientX - r.left + 'px'; stick.style.top = e.clientY - r.top + 'px'; knob.style.transform = ''; }
  };
  const move = e => {
    const p = ptr.get(e.pointerId); if (!p) return; e.preventDefault();
    if (p.k === 'look') look(e.clientX - p.x, e.clientY - p.y);
    p.x = e.clientX; p.y = e.clientY; if (p.k === 'stick') drive(p);
  };
  const up = e => {
    const p = ptr.get(e.pointerId); if (!p) return; e.preventDefault(); ptr.delete(e.pointerId);
    if (p.b) { press(p.b, false); if (p.b === 'fire' || p.b === 'jump') L.querySelector(`[data-b=${p.b}]`).classList.remove('on'); }
    if (p.k === 'stick') { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) key(c, false); stick.style.opacity = .5; knob.style.transform = ''; }
  };
  L.addEventListener('pointerdown', down); L.addEventListener('pointermove', move); L.addEventListener('pointerup', up); L.addEventListener('pointercancel', up);
  L.addEventListener('contextmenu', e => e.preventDefault());
  return { el: L };
}
