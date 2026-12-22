// Join external servers: the SERVERS screen (list + any address) and the full-screen view a server runs in.
// A server sends its own game page, so its maps, modes and rules always fit it, whatever version it runs. That page lives in a sandboxed frame on its own origin:
// it cannot read this game's saves or steer this window. Leaving: the server's own LEAVE button (postMessage), the browser's Back button, or Esc/back when this window has the focus.
// Protocol for servers (all optional): GET <address>/net/info with `Access-Control-Allow-Origin: *` -> {name, players|friends+hosted, max, about}; the page may read #name=<callsign>
// and send parent.postMessage({t: 'starfall-leave'}, '*').
import { esc } from './util.js';
export const PUBLIC = [{ name: 'FOURTHRIDGE', url: 'https://fourthridge.silaseacret.com/' }]; // always listed; players add their own
const KEY = 'sfcServers', MAX = 30;

const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[(::1|f[cd]|fe80))/i;
/** 'play.example.com', '1.2.3.4:8137', 'https://host/path/' -> normalised address, or '' if it is none. Without http(s)://: a port or a home-network address means http, everything else https. */
export function address(text) {
  let s = String(text ?? '').trim(); if (!s || s.length > 200 || /\s/.test(s)) return ''; const typed = /^([a-z][a-z0-9+.-]*):\/\//i.exec(s);
  if (typed && !/^https?$/i.test(typed[1])) return ''; if (!typed) { const port = /^(?:\[[^\]]*\]|[^:/]+):(\d+)/.exec(s)?.[1]; s = ((port && port !== '443') || PRIVATE.test(s) ? 'http://' : 'https://') + s }
  let u; try { u = new URL(s) } catch { return '' } if (u.username || u.password || !(u.hostname.includes('.') || u.hostname === 'localhost' || u.hostname[0] === '[')) return '';
  return u.origin + u.pathname.replace(/[^/]*\.html?$/i, '').replace(/\/*$/, '/');
}
const mine = () => { try { const l = JSON.parse(localStorage[KEY] || '[]'); return (Array.isArray(l) ? l : []).map(address).filter(Boolean).slice(0, MAX) } catch { return [] } };
const keep = l => { try { localStorage[KEY] = JSON.stringify([...new Set(l)].slice(0, MAX)) } catch { /* storage blocked */ } };
const short = url => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Status line for the list. Servers that do not publish theirs can still be joined. */
export async function status(url) {
  try {
    const r = await fetch(url + 'net/info', { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(6000) }); if (!r.ok) throw 0; const j = await r.json(), n = v => Math.max(0, Math.min(9999, v | 0));
    const cut = (v, l) => typeof v === 'string' ? v.slice(0, l) : ''; if (j.players !== undefined) return { up: true, name: cut(j.name, 40), text: `${n(j.players)} of ${n(j.max)} players${j.about ? ', ' + cut(j.about, 80) : ''}` };
    return { up: true, name: cut(j.name, 40), text: j.hosted ? `Co-op game running, ${n(j.friends) + 1} of ${n(j.max) + 1} players` : 'Nobody is hosting' };
  } catch { try { await fetch(url, { mode: 'no-cors', credentials: 'omit', signal: AbortSignal.timeout(6000) }); return { up: true, text: 'Online, no status published' } } catch { return { up: false, text: 'No answer' } } }
}

let view = null;
export function leave(fromHistory) { if (!view) return; const v = view; view = null; removeEventListener('message', v.msg); removeEventListener('popstate', v.pop); removeEventListener('keydown', v.key, true); v.el.remove(); if (!fromHistory && history.state?.server) history.back(); v.back() }
/** Runs the server at `url` full screen; `back` is called when the player leaves it. */
export function join(url, callsign, back) {
  const to = url + (callsign ? '#name=' + encodeURIComponent(callsign) : '');
  if (location.protocol === 'https:' && url.startsWith('http:')) { location.href = to; return } // browsers refuse an http page inside an https one: go there instead (Back returns)
  leave(); if (document.fullscreenElement == null) { /* keep whatever the player chose */ }
  const el = document.createElement('div'); el.id = 'server'; el.innerHTML = `<p>CONNECTING TO ${esc(short(url))}</p>`; const f = document.createElement('iframe'); f.title = 'Game server';
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock allow-forms'); f.allow = 'autoplay; fullscreen; gamepad'; f.referrerPolicy = 'no-referrer'; f.onload = () => { el.classList.add('on'); f.focus() }; f.src = to; el.append(f);
  view = { el, back, msg: e => { if (e.source === f.contentWindow && e.data?.t === 'starfall-leave') leave() }, pop: () => leave(true), key: e => { if (e.code === 'Escape') { e.stopPropagation(); leave() } } };
  addEventListener('message', view.msg); addEventListener('keydown', view.key, true); history.pushState({ server: 1 }, ''); addEventListener('popstate', view.pop); document.body.append(el);
}

/** The menu screen. ui = {screen, btn, h, home} from main.js, name = {get, set} the player's callsign. */
export function servers({ screen, btn, h }, name) {
  const show = () => servers({ screen, btn, h }, name);
  screen('SERVERS', p => {
    const cs = h(`<label>Your callsign <input id=cs maxlength=16 placeholder="Player" value="${esc(name.get())}"></label>`); p.append(cs); const call = () => { const v = cs.firstElementChild.value.replace(/[^\w .'-]/g, '').trim(); name.set(v); return v };
    const own = mine(), go = url => { if (new URL(url).origin === location.origin) { note.textContent = 'That is the server you are on now.'; return } join(url, call(), show) };
    for (const s of [...PUBLIC, ...own.filter(u => !PUBLIC.some(o => o.url === u)).map(url => ({ url }))]) {
      const b = btn(p, esc(s.name || short(s.url)), 'Checking', () => go(s.url)), sub = b.querySelector('small'); status(s.url).then(r => { if (r.name && !s.name) b.firstChild.textContent = r.name; sub.textContent = r.text + (s.name && !r.name ? '' : ', ' + short(s.url)) });
      if (!s.name) { const x = h('<button class=rm>Remove from list</button>'); x.onclick = () => { keep(own.filter(u => u !== s.url)); show() }; p.append(x) }
    }
    const box = h('<label>Server address <input id=addr maxlength=200 autocapitalize=off autocomplete=off spellcheck=false placeholder="play.example.com"></label>'), inp = box.firstElementChild; p.append(box);
    const add = () => { const u = address(inp.value); if (!u) { note.textContent = 'That is not an address. Example: play.example.com or 203.0.113.5:8137'; inp.focus(); return } if (!PUBLIC.some(o => o.url === u)) keep([...own, u]); go(u) };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add() } }; btn(p, 'JOIN ADDRESS', 'Also adds it to this list', add);
    const note = h('<label class=note role=status>To come back, choose Leave in the server\'s menu or use your browser\'s Back button.</label>'); p.append(note);
  });
}
