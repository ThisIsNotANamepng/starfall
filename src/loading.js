// Mission-control loading panel shared by both modes: showLoading(root, name) fills `root` and returns set(frac 0..1).
// No cleanup needed: each mode's own DOM build (root.innerHTML / replaceChildren) replaces it.
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export function showLoading(root, name) {
  root.innerHTML = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#000;font:11px/1.35 'Inter','Helvetica Neue',Helvetica,Arial,sans-serif">
<div style="zoom:var(--ui);width:min(420px,calc(80vw / var(--ui)));padding:18px 22px;background:rgba(8,8,8,.6);border:1px solid rgba(255,255,255,.16)"><div style="letter-spacing:.24em;text-transform:uppercase;color:#8a8a8a">Loading · <span style="color:#f2f2f2">${esc(name)}</span></div>
<div style="height:2px;margin-top:14px;background:rgba(255,255,255,.16)"><i style="display:block;height:100%;width:0;background:#ff5a1f;transition:width .15s"></i></div></div></div>`;
  const bar = root.querySelector('i');
  return f => { bar.style.width = Math.round(f * 100) + '%'; };
}
export const paint = (ms = 40) => new Promise(r => setTimeout(r, ms || 40)); // let the browser draw the panel before a long synchronous build
