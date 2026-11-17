// Text size for the menu and both modes' pause menus: 80–160 %, CSS var --ui on <html> (index.html zooms the menu and DOM HUD panels by it),
// saved in localStorage.sfcTextScale. The slider's label follows the drag; the size applies on release (live zoom made the slider jump under the cursor).
const html = document.documentElement;
export const textScale = () => { let v = +html.style.getPropertyValue('--ui'); if (!v) try { v = +localStorage.sfcTextScale; } catch { /* storage blocked */ } return Math.min(1.6, Math.max(.8, v || 1)); };
export const setTextScale = v => { html.style.setProperty('--ui', v); try { localStorage.sfcTextScale = v; } catch { /* storage blocked */ } };
export const textSlider = (id = '') => { const v = Math.round(textScale() * 100); return `<span style="white-space:nowrap"><input ${id ? `id=${id} ` : ''}type=range min=80 max=160 step=5 value=${v} aria-label="Text size"> <output>${v}%</output></span>`; };
export const bindTextSlider = r => { r.oninput = () => { r.nextElementSibling.value = r.value + '%'; }; r.onchange = () => setTextScale(r.value / 100); };
