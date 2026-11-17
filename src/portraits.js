// Procedural SVG portrait busts for the story interludes. portrait(key, cast) -> SVG string; cast entries come from story/interludes.js CAST.
const SKIN = ['#f1d3bd', '#dcb093', '#c08b65', '#9a6744', '#6e4a31', '#4a3122'];
const VHAREK = ['#a7aca9', '#959b98', '#858a88', '#747a78', '#646a68', '#555a59'];
const HAIR = ['#1d1712', '#3a2a1c', '#5b4027', '#2a2220', '#7a5a34', '#151515'];
const CLOTH = { concord: ['#2b2d2f', '#ff5a1f'], fleet: ['#1f2224', '#d8d8d8'], assembly: ['#26241f', '#f2f2f2'], vharek: ['#2a2422', '#ff3b30'] };
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

export function portrait(key, cast) {
  const c = cast[key] || { faction: 'ai' }, id = 'p' + hash(key).toString(36);
  if (c.faction === 'ai' || !c.look) {
    const bars = Array.from({ length: 13 }, (_, i) => { const h = 6 + (hash(key + i) % 34); return `<rect x="${21 + i * 6}" y="${80 - h / 2}" width="3" height="${h}" fill="#ff5a1f" opacity=".85"/>`; }).join('');
    return `<svg viewBox="0 0 120 150" class="por ai"><rect width="120" height="150" fill="#070707"/><circle cx="60" cy="80" r="44" fill="none" stroke="rgba(255,255,255,.18)"/><circle cx="60" cy="80" r="30" fill="none" stroke="rgba(255,255,255,.1)"/>${bars}</svg>`;
  }
  const L = c.look, vh = c.faction === 'vharek', skin = (vh ? VHAREK : SKIN)[Math.max(0, Math.min(5, L.tone | 0))];
  const hair = L.grey ? '#9c9a96' : HAIR[hash(key) % HAIR.length], [cloth, trim] = CLOTH[c.faction] || CLOTH.concord;
  const w = L.build === 'broad' ? 54 : 44, hw = vh ? 25 : 22; // shoulder half-width, head half-width
  let s = `<defs><radialGradient id="${id}s" cx=".38" cy=".35" r=".8"><stop offset="0" stop-color="${skin}"/><stop offset="1" stop-color="${skin}" stop-opacity=".55"/></radialGradient>
<linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cloth}"/><stop offset="1" stop-color="#050505"/></linearGradient></defs>
<rect width="120" height="150" fill="#0b0b0b"/><rect width="120" height="150" fill="url(#${id}s)" opacity=".05"/>`;
  // shoulders + collar
  s += vh ? `<path d="M${60 - w - 6} 150 L${60 - w} 118 L${60 - w + 14} 106 L60 112 L${60 + w - 14} 106 L${60 + w} 118 L${60 + w + 6} 150Z" fill="url(#${id}c)" stroke="${trim}" stroke-opacity=".5"/>`
    : `<path d="M${60 - w} 150 Q${60 - w} 116 ${60 - 16} 110 L60 118 L${60 + 16} 110 Q${60 + w} 116 ${60 + w} 150Z" fill="url(#${id}c)"/><path d="M44 110 L60 124 L76 110" fill="none" stroke="${trim}" stroke-width="2.5"/>`;
  if (c.faction === 'assembly') s += `<path d="M52 112 L60 126 L68 112Z" fill="#d8d8d8"/>`;
  s += `<rect x="52" y="92" width="16" height="22" fill="${skin}"/><rect x="52" y="104" width="16" height="10" fill="#000" opacity=".25"/>`;
  // head
  const hy = 66, hh = vh ? 32 : 30;
  if (L.hair === 'long' || L.hair === 'braid') s += `<path d="M${60 - hw - 4} ${hy - 6} Q60 ${hy - hh - 10} ${60 + hw + 4} ${hy - 6} L${60 + hw + 2} ${hy + 34} L${60 - hw - 2} ${hy + 34}Z" fill="${hair}"/>`;
  s += `<ellipse cx="60" cy="${hy}" rx="${hw}" ry="${hh}" fill="url(#${id}s)"/>`;
  if (vh) s += `<path d="M${60 - hw + 3} ${hy - 6} Q60 ${hy - 14} ${60 + hw - 3} ${hy - 6}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="3"/><path d="M60 ${hy - hh + 2} L60 ${hy - 12}" stroke="#000" stroke-opacity=".25" stroke-width="2"/><path d="M${60 - hw + 4} ${hy - 22} Q60 ${hy - 28} ${60 + hw - 4} ${hy - 22}" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="2"/>`;
  // face
  s += `<path d="M${60 - 13} ${hy - 7} l9 -1.5 M${60 + 4} ${hy - 8.5} l9 1.5" stroke="${L.grey ? '#888' : '#222'}" stroke-width="2" stroke-linecap="round"/>
<ellipse cx="51" cy="${hy - 1}" rx="3" ry="${vh ? 1.6 : 2}" fill="${vh ? '#c43b2a' : '#141414'}"/><ellipse cx="69" cy="${hy - 1}" rx="3" ry="${vh ? 1.6 : 2}" fill="${vh ? '#c43b2a' : '#141414'}"/>
<path d="M60 ${hy} l-3 11 h5" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.5"/><path d="M53 ${hy + 18} q7 2 14 0" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1.6"/>`;
  if (L.beard) s += `<path d="M${60 - hw + 2} ${hy + 8} Q${60 - hw + 4} ${hy + hh + 4} 60 ${hy + hh + 6} Q${60 + hw - 4} ${hy + hh + 4} ${60 + hw - 2} ${hy + 8} Q60 ${hy + 13} ${60 - hw + 2} ${hy + 8}Z" fill="${hair}" opacity=".92"/><path d="M53 ${hy + 18} q7 2 14 0" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.6"/>`;
  if (L.scar) s += `<path d="M70 ${hy - 14} l6 20" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>`;
  if (L.glasses) s += `<g fill="none" stroke="#d8d8d8" stroke-opacity=".8" stroke-width="1.4"><rect x="44" y="${hy - 6}" width="13" height="9" rx="2"/><rect x="63" y="${hy - 6}" width="13" height="9" rx="2"/><path d="M57 ${hy - 2} h6"/></g>`;
  // hair / helm on top
  const top = { crop: `<path d="M${60 - hw} ${hy - 8} Q${60 - hw} ${hy - hh - 6} 60 ${hy - hh - 5} Q${60 + hw} ${hy - hh - 6} ${60 + hw} ${hy - 8} Q60 ${hy - hh + 6} ${60 - hw} ${hy - 8}Z" fill="${hair}"/>`,
    bun: `<circle cx="60" cy="${hy - hh - 6}" r="9" fill="${hair}"/><path d="M${60 - hw} ${hy - 4} Q${60 - hw} ${hy - hh - 4} 60 ${hy - hh - 3} Q${60 + hw} ${hy - hh - 4} ${60 + hw} ${hy - 4} Q60 ${hy - hh + 8} ${60 - hw} ${hy - 4}Z" fill="${hair}"/>`,
    long: `<path d="M${60 - hw - 1} ${hy + 4} Q${60 - hw} ${hy - hh - 6} 60 ${hy - hh - 5} Q${60 + hw} ${hy - hh - 6} ${60 + hw + 1} ${hy + 4} Q${60 + 8} ${hy - hh + 4} ${60 - hw - 1} ${hy + 4}Z" fill="${hair}"/>`,
    braid: `<path d="M${60 - hw} ${hy - 4} Q${60 - hw} ${hy - hh - 5} 60 ${hy - hh - 4} Q${60 + hw} ${hy - hh - 5} ${60 + hw} ${hy - 4} Q60 ${hy - hh + 8} ${60 - hw} ${hy - 4}Z" fill="${hair}"/>`,
    shaved: `<path d="M${60 - hw + 1} ${hy - 10} Q60 ${hy - hh - 3} ${60 + hw - 1} ${hy - 10}" fill="none" stroke="${hair}" stroke-opacity=".45" stroke-width="5"/>`,
    bald: '',
    helm: `<path d="M${60 - hw - 5} ${hy + 10} L${60 - hw - 5} ${hy - 14} Q60 ${hy - hh - 16} ${60 + hw + 5} ${hy - 14} L${60 + hw + 5} ${hy + 10} L${60 + hw - 3} ${hy + 2} L${60 - hw + 3} ${hy + 2}Z" fill="#3a3533" stroke="${trim}" stroke-opacity=".6"/><path d="M${60 - hw + 2} ${hy - 4} H${60 + hw - 2}" stroke="#000" stroke-width="5"/><path d="M${60 - hw + 4} ${hy - 4} H${60 + hw - 4}" stroke="${trim}" stroke-opacity=".7" stroke-width="1"/>` };
  s += top[L.hair] ?? top.crop;
  s += `<rect width="120" height="150" fill="none" stroke="rgba(255,255,255,.16)"/>`;
  return `<svg viewBox="0 0 120 150" class="por">${s}</svg>`;
}
