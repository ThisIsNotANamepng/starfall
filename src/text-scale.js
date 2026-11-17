// UI size for the menu and both modes' pause menus: 75–250 %, CSS var --ui on <html> (index.html zooms the menu, the campaign map and the DOM HUD panels by it),
// saved in localStorage.sfcTextScale (old key name kept so existing saves work). The slider's label follows the drag; the size applies on release (live zoom made the slider jump under the cursor).
// No saved value: 150 % on viewports >= 2400 CSS px wide (4K panels), else 100 %.
const html = document.documentElement;
export const uiScale = () => { let v = +html.style.getPropertyValue('--ui'); if (!v) try { v = +localStorage.sfcTextScale; } catch { /* storage blocked */ } return Math.min(2.5, Math.max(.75, v || (innerWidth >= 2400 ? 1.5 : 1))); };
export const setUiScale = v => { html.style.setProperty('--ui', v); try { localStorage.sfcTextScale = v; } catch { /* storage blocked */ } };
export const uiSlider = (id = '') => { const v = Math.round(uiScale() * 100); return `<span style="white-space:nowrap"><input ${id ? `id=${id} ` : ''}type=range min=75 max=250 step=5 value=${v} aria-label="UI size"> <output>${v}%</output></span>`; };
export const bindUiSlider = r => { r.oninput = () => { r.nextElementSibling.value = r.value + '%'; }; r.onchange = () => setUiScale(r.value / 100); };
