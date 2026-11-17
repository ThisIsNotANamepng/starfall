// Procedural visuals for the FPS module: textures, sky, level meshes, actor models, viewmodels, effects.
import * as THREE from 'three';
import { CELL, WALL_H, CRATE_H, FLOOR, WALL, WINDOW, CRATE, DOOR, CONSOLE } from './fps-levels.js';

export const THEMES = {
  concord: { wall: '#c3ced8', floor: '#56636f', ceil: '#9aa6b0', crate: '#5f7f96', accent: 0x39d0ff, light: [1, 1.05, 1.15], amb: .42, hemi: 1.5, fog: 0x0a1622, fogD: .011, neb1: [.1, .25, .6], neb2: [.5, .15, .5], planet: [.25, .5, .8] },
  dark: { wall: '#aab4be', floor: '#4a5560', ceil: '#7e8892', crate: '#5f7f96', accent: 0xffa030, light: [1.1, .55, .25], amb: .1, hemi: .55, fog: 0x050608, fogD: .03, torch: 1, neb1: [.1, .25, .6], neb2: [.5, .15, .5], planet: [.25, .5, .8] },
  tessa: { wall: '#d6cfc0', floor: '#4f5f60', ceil: '#b0b4a8', crate: '#3f8f86', accent: 0x35ffc0, light: [1.05, 1.05, .9], amb: .4, hemi: 1.4, fog: 0x0b1614, fogD: .012, neb1: [.05, .4, .35], neb2: [.6, .35, .1], planet: [.8, .6, .4] },
  kessar: { wall: '#b79b78', floor: '#a88158', ceil: '#6d5a48', crate: '#7a6a4e', accent: 0xffb060, light: [1.2, .9, .6], amb: .3, hemi: 1.7, fog: 0xc4875a, fogD: .009, sky: 1, sand: 1 },
  foundry: { wall: '#5a4a44', floor: '#33292a', ceil: '#2f2626', crate: '#6a3a22', accent: 0xff7a18, light: [1.3, .6, .25], amb: .22, hemi: .9, fog: 0x1a0a04, fogD: .022, neb1: [.6, .2, .05], neb2: [.3, .05, .05], planet: [.6, .3, .2] },
  derelict: { wall: '#8e9aa6', floor: '#3d4650', ceil: '#59626c', crate: '#4a5a66', accent: 0x4a7fa8, light: [.5, .7, 1], amb: .05, hemi: .3, fog: 0x020305, fogD: .045, torch: 1, neb1: [.05, .1, .3], neb2: [.2, .1, .3], planet: [.9, .85, .7] },
  brig: { wall: '#4e4648', floor: '#2b2627', ceil: '#2a2426', crate: '#4a2a2a', accent: 0xff3b20, light: [1.2, .5, .4], amb: .24, hemi: 1, fog: 0x140606, fogD: .02, neb1: [.5, .08, .08], neb2: [.2, .1, .4], planet: [.5, .25, .2] },
  maw: { wall: '#453d44', floor: '#262228', ceil: '#231f25', crate: '#3a2a3e', accent: 0xd040ff, light: [1.1, .45, .8], amb: .22, hemi: .95, fog: 0x10060f, fogD: .02, trim2: 0xff3b20, neb1: [.5, .08, .08], neb2: [.3, .05, .5], planet: [.95, .9, .75] },
  lattice: { wall: '#6a5a8a', floor: '#3a3050', ceil: '#3c3156', crate: '#8a6a2a', accent: 0xffc840, light: [1.2, .95, .55], amb: .3, hemi: 1.2, fog: 0x150c26, fogD: .014, trim2: 0xa060ff, neb1: [.45, .2, .8], neb2: [.8, .55, .1], planet: [1, .95, .8] },
};

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);

// colour canvas + height canvas drawn together; height becomes a normal map
function panelTex(w, h, base, fn, strength = 2.2) {
  const c = cv(w, h), g = c.getContext('2d'), hc = cv(w, h), hg = hc.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, w, h); hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 30; i++) { const v = Math.random() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 2); }
  const P = {
    r(x, y, ww, hh, col, ht) { if (col) { g.fillStyle = col; g.fillRect(x * w, y * h, ww * w, hh * h); } if (ht != null) { hg.fillStyle = `rgb(${ht},${ht},${ht})`; hg.fillRect(x * w, y * h, ww * w, hh * h); } },
    panel(x, y, ww, hh, shade = 0) { const m = 3 / w, n = 3 / h;
      P.r(x, y, ww, hh, shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`, 160);
      P.r(x, y, ww, n, 'rgba(0,0,0,.6)', 40); P.r(x, y + hh - n, ww, n, 'rgba(0,0,0,.6)', 40); P.r(x, y, m, hh, 'rgba(0,0,0,.6)', 40); P.r(x + ww - m, y, m, hh, 'rgba(0,0,0,.6)', 40);
      P.r(x + m, y + n, ww - 2 * m, n * .7, 'rgba(255,255,255,.14)'); },
    rivet(x, y) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x * w, y * h, 2.2, 0, 7); g.fill(); hg.fillStyle = '#d0d0d0'; hg.beginPath(); hg.arc(x * w, y * h, 2.2, 0, 7); hg.fill(); },
    g,
  };
  fn(P);
  const src = hg.getImageData(0, 0, w, h).data, nc = cv(w, h), ng = nc.getContext('2d'), out = ng.createImageData(w, h), o = out.data;
  const H = (x, y) => src[(((x + w) % w) + ((y + h) % h) * w) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (x + y * w) * 4;
    o[i] = (-dx * l * .5 + .5) * 255; o[i + 1] = (dy * l * .5 + .5) * 255; o[i + 2] = (l * .5 + .5) * 255; o[i + 3] = 255;
  }
  ng.putImageData(out, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const normalMap = new THREE.CanvasTexture(nc); normalMap.anisotropy = 4;
  map.wrapS = map.wrapT = normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap };
}
const hexCss = h => '#' + h.toString(16).padStart(6, '0');

function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,.35)') {
  const c = cv(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(.35, mid); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- sky
const SKY_FS = `
uniform float uMode; uniform vec3 uN1,uN2,uPD,uPC,uSun; varying vec3 vD;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
vec3 stars(vec3 d,float k){vec3 p=d*k;vec3 ip=floor(p);vec3 fp=fract(p)-.5;float h=hash(ip);
 float s=step(.99,h)*smoothstep(.3,.0,length(fp));return vec3(s)*(.6+1.4*fract(h*37.))*mix(vec3(.7,.8,1.),vec3(1.,.85,.65),fract(h*91.));}
vec3 body(vec3 d,vec3 pd,float cr,vec3 pc,vec3 base){
 float c=dot(d,pd);float sr=sqrt(1.-cr*cr);vec3 u=d-pd*c;float l=length(u)/sr;
 if(c>0.&&l<1.){vec3 n=normalize(u/sr-pd*sqrt(1.-l*l));float li=max(dot(n,uSun),0.);
  float bands=fbm(n*vec3(2.,7.,2.)+3.);vec3 surf=pc*(.55+.8*bands);
  return surf*(li*1.5+.02)+pc*pow(l,5.)*li*.8;}
 float halo=c>0.?smoothstep(1.35,1.,l):0.;return base+pc*halo*halo*.12;}
void main(){vec3 d=normalize(vD);vec3 col;
 if(uMode<.5){col=stars(d,110.)*1.8+stars(d.zxy,60.)*1.2;
  float n=fbm(d*2.5+3.);float n2=fbm(d*5.-n*2.);col+=uN1*pow(n,3.)*1.6+uN2*pow(n2,4.)*2.;
  col=body(d,uPD,.93,uPC,col);}
 else{float h=d.y;col=mix(vec3(1.25,.62,.3),vec3(.16,.26,.5),smoothstep(-.08,.55,h));
  col+=stars(d,110.)*smoothstep(.25,.7,h);float s=max(dot(d,uSun),0.);col+=vec3(1.,.7,.4)*(pow(s,600.)*30.+pow(s,12.)*.6);
  col=mix(col,vec3(.75,.48,.3),smoothstep(.02,-.12,h));col=body(d,uPD,.985,vec3(.8,.75,.7),col);
  float cl=fbm(d*vec3(3.,14.,3.)+7.);col+=vec3(1.,.6,.4)*smoothstep(.55,.8,cl)*.25*smoothstep(0.,.3,h);}
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function makeSky(th) {
  const sun = new THREE.Vector3(.5, th.sky ? .16 : .35, -.6).normalize();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uMode: { value: th.sky || 0 }, uN1: { value: new THREE.Vector3(...(th.neb1 || [0, 0, 0])) }, uN2: { value: new THREE.Vector3(...(th.neb2 || [0, 0, 0])) },
      uPD: { value: new THREE.Vector3(-.75, .32, -.55).normalize() }, uPC: { value: new THREE.Vector3(...(th.planet || [1, 1, 1])) }, uSun: { value: sun } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY_FS,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, sun };
}

// ---------------------------------------------------------------- level
export function buildWorld(L) {
  const th = THEMES[L.theme], g = new THREE.Group(), W = L.w, H = L.h, d = new THREE.Object3D(), col = new THREE.Color();
  const acc = hexCss(th.accent), solidish = (x, y) => { const t = L.get(x, y); return t === WALL || t === WINDOW; };
  // baked per-cell light
  const lc = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!L.open(x, y)) continue; const i = (x + y * W) * 3;
    if (L.out[x + y * W]) { lc[i] = 1.15; lc[i + 1] = .98; lc[i + 2] = .82; continue; }
    let s = 0; for (const l of L.lights) { const dd = (l.x - x) ** 2 + (l.y - y) ** 2; if (dd < 64) s += 1 / (1 + dd / 5); }
    s = Math.min(1.25, s); lc[i] = th.amb + th.light[0] * s; lc[i + 1] = th.amb + th.light[1] * s; lc[i + 2] = th.amb + th.light[2] * s;
  }
  const wallLight = (x, y) => { let r = 0, gg = 0, b = 0, n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (L.open(x + i, y + j)) { const k = (x + i + (y + j) * W) * 3, wgt = (i && j) ? .5 : 1; r += lc[k] * wgt; gg += lc[k + 1] * wgt; b += lc[k + 2] * wgt; n += wgt; }
    return n ? col.setRGB(r / n, gg / n, b / n) : col.setRGB(.3, .3, .3); };
  const cellLight = (x, y) => { const k = (x + y * W) * 3; return col.setRGB(lc[k], lc[k + 1], lc[k + 2]); };

  const wallT = th.sand ? panelTex(256, 512, th.wall, P => { for (let i = 0; i < 6; i++) P.panel(0, i / 6, 1, 1 / 6, (i % 2) * .05 - .04); P.r(0, .93, 1, .07, 'rgba(0,0,0,.3)', 100); })
    : panelTex(256, 512, th.wall, P => {
      P.panel(0, 0, 1, .16, -.12); for (let i = 0; i < 7; i++) P.r(.12, .03 + i * .016, .76, .008, 'rgba(0,0,0,.55)', 30);
      P.panel(0, .16, 1, .56, .04); P.panel(.1, .22, .8, .2, -.06); P.r(.14, .245, .06, .15, acc); P.r(.24, .3, .3, .012, 'rgba(0,0,0,.4)'); P.r(.24, .33, .2, .012, 'rgba(0,0,0,.4)');
      P.panel(.1, .46, .8, .22, .05); P.panel(0, .72, 1, .28, -.2); P.r(0, .74, 1, .012, acc); P.r(0, .955, 1, .045, 'rgba(0,0,0,.5)', 90);
      for (const x of [.05, .95]) for (const y of [.19, .69, .76, .93]) P.rivet(x, y); });
  const floorT = th.sand ? panelTex(256, 256, th.floor, P => { for (let i = 0; i < 90; i++) { const x = Math.random(), y = Math.random(), s = .01 + Math.random() * .05; P.r(x, y, s, s * .6, `rgba(${Math.random() < .5 ? '60,40,20' : '255,220,170'},.12)`, 100 + Math.random() * 80); } }, 3)
    : panelTex(256, 256, th.floor, P => { P.panel(0, 0, .5, .5, .03); P.panel(.5, 0, .5, .5, -.05); P.panel(0, .5, .5, .5, -.05); P.panel(.5, .5, .5, .5, .03);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i < 4) === (j < 4)) P.r(.04 + i * .12 + (i > 3 ? .02 : 0), .04 + j * .12 + (j > 3 ? .02 : 0), .05, .015, 'rgba(255,255,255,.07)', 190);
      P.r(.49, 0, .02, 1, acc + '55'); });
  const ceilT = panelTex(256, 256, th.ceil, P => { P.panel(0, 0, 1, 1, -.05); P.panel(.08, .08, .84, .84, .04); for (let i = 0; i < 6; i++) P.r(.2, .2 + i * .1, .6, .03, 'rgba(0,0,0,.35)', 60); });
  const crateT = panelTex(256, 256, th.crate, P => { P.panel(0, 0, 1, 1, -.25); P.panel(.08, .08, .84, .84, .06); P.panel(.16, .38, .68, .24, -.2); P.r(.2, .45, .3, .1, acc); P.r(.6, .44, .18, .03, 'rgba(255,255,255,.5)'); P.r(.6, .5, .12, .03, 'rgba(255,255,255,.5)');
    for (const x of [.04, .96]) for (const y of [.04, .96]) P.rivet(x, y); });
  const doorT = panelTex(256, 512, th.wall, P => { P.panel(0, 0, 1, 1, -.3); P.panel(.06, .04, .88, .4, .05); P.panel(.06, .5, .88, .46, .05); P.r(0, .455, 1, .03, acc);
    for (let i = 0; i < 5; i++) { P.g.fillStyle = 'rgba(0,0,0,.45)'; P.g.beginPath(); const y = 300 + i * 34; P.g.moveTo(60, y); P.g.lineTo(128, y + 26); P.g.lineTo(196, y); P.g.lineTo(196, y + 12); P.g.lineTo(128, y + 38); P.g.lineTo(60, y + 12); P.g.fill(); } });
  const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .6, metalness: .25, ...o });
  const wallM = std(wallT, th.sand ? { roughness: .9, metalness: 0 } : {}), floorM = std(floorT, th.sand ? { roughness: 1, metalness: 0 } : { roughness: .45, metalness: .4 }), ceilM = std(ceilT), crateM = std(crateT), doorM = std(doorT, { metalness: .5 });

  const cells = { wall: [], win: [], floor: [], ceil: [], crate: [] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = L.t[x + y * W];
    if (t === WALL) cells.wall.push([x, y]); else if (t === WINDOW) cells.win.push([x, y]);
    else if (t) { cells.floor.push([x, y]); if (!L.out[x + y * W]) cells.ceil.push([x, y]); if (t === CRATE) cells.crate.push([x, y]); } }
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.frustumCulled = false; g.add(m); return m; };
  const put = (m, x, y, z, c, sx = 1, sy = 1, sz = 1, ry = 0) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, ry, 0); d.updateMatrix(); m.setMatrixAt(m.count, d.matrix); if (c) m.setColorAt(m.count, c); m.count++; };
  const cx = x => (x + .5) * CELL;

  const walls = inst(B(CELL, WALL_H, CELL), wallM, cells.wall.length);
  for (const [x, y] of cells.wall) put(walls, cx(x), WALL_H / 2, cx(y), wallLight(x, y));
  const fl = inst(new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2), floorM, cells.floor.length);
  for (const [x, y] of cells.floor) put(fl, cx(x), 0, cx(y), cellLight(x, y), 1, 1, 1, th.sand ? 0 : ((x + y) & 1) * Math.PI / 2);
  const ce = inst(new THREE.PlaneGeometry(CELL, CELL).rotateX(Math.PI / 2), ceilM, cells.ceil.length);
  for (const [x, y] of cells.ceil) put(ce, cx(x), WALL_H, cx(y), cellLight(x, y).multiplyScalar(.8));
  const cr = inst(B(1.7, CRATE_H, 1.7), crateM, cells.crate.length);
  for (const [x, y] of cells.crate) { const s = .9 + Math.random() * .1; put(cr, cx(x), CRATE_H * s / 2, cx(y), cellLight(x, y).multiplyScalar(.9 + Math.random() * .3), 1, s, 1); }
  // window frames + glass
  const unit = B(1, 1, 1), frames = inst(unit, ceilM, cells.win.length * 2);
  const glass = inst(unit, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: .13, roughness: .05, metalness: .9, depthWrite: false }), cells.win.length);
  for (const [x, y] of cells.win) { const c = wallLight(x, y); put(frames, cx(x), .5, cx(y), c, CELL, 1, CELL); put(frames, cx(x), WALL_H - .45, cx(y), c, CELL, .9, CELL);
    const alongX = L.open(x, y - 1) || L.open(x, y + 1); put(glass, cx(x), 2.05, cx(y), null, alongX ? CELL : .12, 2.1, alongX ? .12 : CELL); }
  // emissive trim strips + ceiling light panels (unlit, HDR colours -> tone mapped glow)
  const trimM = new THREE.MeshBasicMaterial({ color: 0xffffff }), trims = inst(unit, trimM, cells.floor.length * 8 + 8);
  const tA = new THREE.Color(th.accent).multiplyScalar(2.2), tB = new THREE.Color(th.trim2 || th.accent).multiplyScalar(.9), dim = L.theme === 'derelict' ? .25 : 1;
  for (const [x, y] of cells.floor) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!solidish(x + i, y + j)) continue;
    const px = cx(x) + i * (CELL / 2 - .02), pz = cx(y) + j * (CELL / 2 - .02), sx = i ? .05 : CELL, sz = j ? .05 : CELL;
    put(trims, px, .08, pz, col.copy(tB).multiplyScalar(dim), sx, .05, sz);
    if (!L.out[x + y * W]) put(trims, px, WALL_H - .42, pz, col.copy(tA).multiplyScalar(dim), sx, .06, sz); }
  const lp = inst(B(1.2, .06, 1.2), new THREE.MeshBasicMaterial({ color: 0xffffff }), L.lights.length);
  for (const l of L.lights) put(lp, cx(l.x), WALL_H - .03, cx(l.y), col.setRGB(th.light[0], th.light[1], th.light[2]).multiplyScalar(L.theme === 'derelict' ? .5 : 2.6));
  for (const m of [walls, fl, ce, cr, frames, glass, trims, lp]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

  // doors (individual so they can slide)
  const doorG = B(CELL, WALL_H, .24), doors = [];
  for (const o of L.doors) { const m = new THREE.Mesh(doorG, doorM), alongX = !(L.get(o.x - 1, o.y) === FLOOR && L.get(o.x + 1, o.y) === FLOOR);
    m.position.set(cx(o.x), WALL_H / 2, cx(o.y)); m.rotation.y = alongX ? 0 : Math.PI / 2; g.add(m); doors.push({ x: o.x, y: o.y, wx: cx(o.x), wz: cx(o.y), mesh: m, open: 0, near: false }); }
  // consoles
  const conBase = B(1.5, 1, 1.5), conTop = B(1.2, .12, 1.2), consoles = [];
  const conM = new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: .4, metalness: .7 });
  for (const o of L.consoles) { const grp = new THREE.Group(); grp.position.set(cx(o.x), 0, cx(o.y));
    const b = new THREE.Mesh(conBase, conM); b.position.y = .5; const sm = new THREE.MeshBasicMaterial({ color: 0xff9a20 }), s = new THREE.Mesh(conTop, sm); s.position.y = 1.12; s.rotation.x = .12;
    grp.add(b, s); g.add(grp); consoles.push({ ...o, wx: cx(o.x), wz: cx(o.y), mat: sm, used: false }); }
  // datapads
  const padG = B(.34, .04, .24), pads = [];
  for (const o of L.pads) { const m = new THREE.Mesh(padG, new THREE.MeshBasicMaterial({ color: 0x9ff0ff })); m.position.set(cx(o.x), .9, cx(o.y)); m.rotation.x = .5; g.add(m); pads.push({ wx: cx(o.x), wz: cx(o.y), mesh: m, read: false }); }
  // exit ring
  let exit = null;
  if (L.exit) { exit = new THREE.Mesh(new THREE.TorusGeometry(1.1, .07, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x60ff90 })); exit.position.set(cx(L.exit.x), .1, cx(L.exit.y)); exit.visible = false; g.add(exit); }
  const sky = makeSky(th); g.add(sky.mesh);
  return { group: g, doors, consoles, pads, exit, sky, th };
}

// ---------------------------------------------------------------- models
function merge(parts) {
  const pos = [], nor = [], colr = [], m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), c = new THREE.Color(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), nm = new THREE.Matrix3();
  for (const [g0, x, y, z, color, rx = 0, ry = 0, rz = 0] of parts) {
    const gg = g0.index ? g0.toNonIndexed() : g0; m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one); nm.getNormalMatrix(m); c.set(color);
    const p = gg.attributes.position, n = gg.attributes.normal;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); colr.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return out;
}

const SKINS = {
  concord: { A: 0xd9e2ea, D: 0x2b3a4d, T: 0x2f7fe0, glow: 0x7fe8ff, skin: 0xd9e2ea },
  torv: { A: 0xc9d2da, D: 0x3a4048, T: 0x2f7fe0, glow: 0x7fe8ff, bulk: 1, skin: 0x7d7468 },
  vip: { A: 0xe8ecef, D: 0x2a5a58, T: 0x30c0a0, glow: 0xa0ffe0, skin: 0x4fa89a },
  vharek: { A: 0x3a3336, D: 0x151214, T: 0xa3221a, glow: 0xff4a22, crest: 1, skin: 0x3a3336 },
  brute: { A: 0x4a3a34, D: 0x1a1413, T: 0x7a1510, glow: 0xff7a22, crest: 1, bulk: 1, skin: 0x4a3a34 },
  warden: { A: 0x2e2a30, D: 0x121014, T: 0xc79a2a, glow: 0xffb040, crest: 1, skin: 0x2e2a30 },
  archon: { A: 0x241c22, D: 0x0d0a0c, T: 0xd8a830, glow: 0xffd060, crest: 1, bulk: 1, horns: 1, skin: 0x241c22 },
};
export const TEAM_COL = [0x66e0ff, 0xff5030];

export function makeModels() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4 });
  const flashT = glowTex('rgba(255,255,255,1)', 'rgba(255,220,150,.5)');
  const flashM = [0, 1].map(t => new THREE.MeshBasicMaterial({ map: flashT, color: TEAM_COL[t], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const flashG = new THREE.PlaneGeometry(.7, .7), cache = {};
  function skinGeo(name) {
    if (cache[name]) return cache[name];
    const s = SKINS[name], k = s.bulk ? 1.22 : 1, GUN = 0x16171b;
    const body = merge([
      [B(.54 * k, .5, .3 * k), 0, .42, 0, s.A], [B(.42 * k, .26, .26), 0, .08, 0, s.D], [B(.4 * k, .2, .05), 0, .5, -.16 * k, s.T], [B(.36, .38, .14), 0, .42, .2 * k, s.D],
      [B(.2 * k, .16 * k, .3), .37 * k, .62, 0, s.T], [B(.2 * k, .16 * k, .3), -.37 * k, .62, 0, s.T],
      [B(.13, .34, .14), .36 * k, .42, -.08, s.D, .6], [B(.11, .11, .36), .3 * k, .3, -.36, s.A],
      [B(.13, .34, .14), -.36 * k, .42, -.1, s.D, .8], [B(.11, .11, .44), -.2 * k, .29, -.42, s.A, 0, -.55 * k],
      [B(.08, .13, .5), .2 * k, .31, -.62, GUN], [B(.045, .045, .32), .2 * k, .33, -.98, GUN], [B(.06, .1, .2), .2 * k, .28, -.3, GUN], [B(.085, .03, .22), .2 * k, .34, -.6, s.T],
    ]);
    const head = merge([[Cy(.07, .08, .1, 8), 0, -.06, 0, s.D], [B(.26, .27, .28), 0, .1, 0, s.skin === s.A ? s.A : s.skin], [B(.2, .08, .1), 0, 0, -.12, s.D],
      ...(s.skin !== s.A ? [[B(.28, .1, .3), 0, .22, .0, s.A]] : []),
      ...(s.crest ? [[B(.05, .13, .32), 0, .29, 0, s.T]] : []), ...(s.horns ? [[Cy(0, .05, .3, 6), .17, .3, 0, s.T, 0, 0, -.5], [Cy(0, .05, .3, 6), -.17, .3, 0, s.T, 0, 0, .5]] : [])]);
    const leg = merge([[B(.18 * k, .46, .2 * k), 0, -.23, 0, s.D], [B(.16 * k, .44, .18 * k), 0, -.66, 0, s.A], [B(.17 * k, .1, .28), 0, -.86, -.04, s.D]]);
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(s.glow).multiplyScalar(1.8) });
    return cache[name] = { body, head, leg, glow, k };
  }
  const visorG = B(.21, .065, .04);
  function humanoid(name, scale, team) {
    const sg = skinGeo(name), g = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group();
    upper.position.y = .9; upper.add(new THREE.Mesh(sg.body, mat)); head.position.y = .71; head.add(new THREE.Mesh(sg.head, mat));
    const vis = new THREE.Mesh(visorG, sg.glow); vis.position.set(0, .12, -.135); head.add(vis); upper.add(head);
    const legL = new THREE.Mesh(sg.leg, mat), legR = new THREE.Mesh(sg.leg, mat); legL.position.set(-.13 * sg.k, .9, 0); legR.position.set(.13 * sg.k, .9, 0);
    const flash = new THREE.Mesh(flashG, flashM[team]); flash.position.set(.2 * sg.k, .33, -1.2); flash.visible = false; upper.add(flash);
    g.add(upper, legL, legR); g.scale.setScalar(scale);
    return { group: g, upper, head, legL, legR, flash };
  }
  let droneG, coreG;
  function drone() {
    droneG ||= { body: merge([[new THREE.SphereGeometry(.32, 10, 8), 0, 0, 0, 0x3a3336], [Cy(.46, .46, .05, 14), 0, 0, 0, 0x151214], [B(.12, .12, .42), .42, -.05, -.05, 0xa3221a], [B(.12, .12, .42), -.42, -.05, -.05, 0xa3221a], [B(.04, .04, .3), .42, -.05, -.36, 0x101012], [B(.04, .04, .3), -.42, -.05, -.36, 0x101012]]),
      eye: new THREE.SphereGeometry(.12, 8, 6), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a22).multiplyScalar(2) }) };
    const g = new THREE.Group(), upper = new THREE.Group(); upper.add(new THREE.Mesh(droneG.body, mat)); const e = new THREE.Mesh(droneG.eye, droneG.glow); e.position.z = -.27; upper.add(e);
    const flash = new THREE.Mesh(flashG, flashM[1]); flash.position.set(0, -.05, -.6); flash.visible = false; upper.add(flash); g.add(upper);
    return { group: g, upper, flash };
  }
  function core() {
    coreG ||= { body: merge([[Cy(.6, .7, .5, 10), 0, .25, 0, 0x2a2428], [Cy(.6, .5, .4, 10), 0, 2.1, 0, 0x2a2428], ...[0, 1, 2, 3].map(i => [B(.09, 1.5, .09), Math.cos(i * 1.57 + .78) * .5, 1.2, Math.sin(i * 1.57 + .78) * .5, 0x151214])]), in: Cy(.3, .3, 1.5, 10) };
    const g = new THREE.Group(); g.add(new THREE.Mesh(coreG.body, mat)); const gm = new THREE.MeshBasicMaterial({ color: 0xd040ff }), i = new THREE.Mesh(coreG.in, gm); i.position.y = 1.2; g.add(i);
    return { group: g, glowMat: gm };
  }
  function tag(name) {
    const c = cv(256, 64), x = c.getContext('2d'); x.font = '500 24px Inter,Helvetica,Arial,sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(8,8,8,.6)'; const w = x.measureText(name).width + 24; x.fillRect(128 - w / 2, 4, w, 36);
    x.fillStyle = '#f2f2f2'; x.fillText(name, 128, 31); x.beginPath(); x.moveTo(118, 44); x.lineTo(138, 44); x.lineTo(128, 60); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false })); s.scale.set(1.5, .375, 1); s.renderOrder = 5; return s;
  }
  function actor(kind, team, scale, name) {
    const m = kind === 'drone' ? drone() : kind === 'core' ? core() : humanoid({ officer: 'concord', torv: 'torv', vip: 'vip', trooper: team ? 'vharek' : 'concord', brute: 'brute', warden: 'warden', archon: 'archon' }[kind] || (team ? 'vharek' : 'concord'), scale, team);
    if (team === 0 && name) { m.tag = tag(name); m.tag.position.y = 2.25 / scale; m.group.add(m.tag); }
    return m;
  }

  // first-person weapons (barrel along -Z, origin near the grip)
  const Wc = 0xd5dde4, Dk = 0x23272e, Gl = 0x1c2733, vmGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58e0ff).multiplyScalar(1.6) });
  const arm = [[B(.085, .1, .1), 0, -.1, .03, Gl], [B(.09, .09, .42), .04, -.2, .26, 0x34506c, -.45, .12]];
  const VM = {
    sidearm: { p: [[B(.05, .07, .3), 0, .04, -.12, Wc], [B(.045, .045, .24), 0, -.01, -.1, Dk], [B(.045, .14, .07), 0, -.09, .0, Dk, .25], [B(.03, .03, .05), 0, .04, -.29, Dk]], g: [[B(.054, .014, .16), 0, .05, -.1]], mz: -.34 },
    rifle: { p: [[B(.07, .11, .5), 0, .02, -.2, Wc], [B(.04, .03, .36), 0, .09, -.2, Dk], [B(.04, .05, .32), 0, .03, -.6, Dk], [B(.05, .16, .08), 0, -.1, -.22, Dk, .15], [B(.06, .1, .26), 0, 0, .17, Dk], [B(.045, .12, .06), 0, -.09, .02, Dk, .3], [B(.02, .04, .03), 0, .12, -.08, Dk]], g: [[B(.074, .016, .3), 0, .045, -.25]], mz: -.78 },
    scatter: { p: [[B(.09, .12, .4), 0, .02, -.1, Dk], [B(.11, .065, .5), 0, .05, -.5, Wc], [B(.1, .06, .2), 0, -.03, -.45, 0x2f7fe0], [B(.07, .1, .26), 0, -.01, .2, Dk], [B(.045, .12, .06), 0, -.09, .04, Dk, .3]], g: [[B(.115, .014, .22), 0, .055, -.62]], mz: -.78 },
    lance: { p: [[B(.06, .1, .6), 0, .02, -.2, Wc], [B(.02, .07, .7), .035, .03, -.78, Dk], [B(.02, .07, .7), -.035, .03, -.78, Dk], [Cy(.03, .03, .24, 8), 0, .12, -.15, Dk, Math.PI / 2], [B(.06, .1, .26), 0, 0, .2, Dk], [B(.045, .12, .06), 0, -.09, .04, Dk, .3]], g: [[B(.03, .03, .7), 0, .03, -.78]], mz: -1.14 },
    launcher: { p: [[Cy(.075, .075, .7, 10), 0, .05, -.35, Wc, Math.PI / 2], [Cy(.09, .09, .08, 10), 0, .05, -.72, Dk, Math.PI / 2], [Cy(.1, .1, .14, 10), 0, -.02, -.15, Dk, Math.PI / 2], [B(.045, .12, .06), 0, -.1, .04, Dk, .3], [B(.07, .09, .2), 0, .03, .12, Dk]], g: [[Cy(.08, .08, .03, 10), 0, .05, -.6, 0, Math.PI / 2]], mz: -.8 },
  };
  function viewmodel(key) {
    const s = VM[key], g = new THREE.Group(); g.add(new THREE.Mesh(merge([...s.p, ...arm]), mat)); g.add(new THREE.Mesh(merge(s.g.map(p => [p[0], p[1], p[2], p[3], 0xffffff, p[5] || 0])), vmGlow));
    const flash = new THREE.Mesh(flashG, flashM[0]); flash.position.set(0, .04, s.mz - .05); flash.visible = false; g.add(flash);
    return { group: g, flash, mz: s.mz };
  }
  function pickup(type) {
    const c = type === 'health' ? 0x40ff80 : 0xffc040, g = new THREE.Group();
    g.add(new THREE.Mesh(merge(type === 'health' ? [[B(.34, .34, .12), 0, 0, 0, 0xe8eef2], [B(.24, .08, .14), 0, 0, 0, c], [B(.08, .24, .14), 0, 0, 0, c]] : [[B(.4, .22, .24), 0, 0, 0, 0x2a3440], [B(.42, .05, .26), 0, .05, 0, c], [B(.1, .06, .1), 0, .14, 0, 0x9aa6b0]]), mat));
    const h = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: flashT, color: c, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); h.position.y = -.42; g.add(h);
    return g;
  }
  return { actor, viewmodel, pickup, flashT };
}

// ---------------------------------------------------------------- effects (all pooled)
export function makeFx(scene, flashT) {
  const PN = 900, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pBase = new Float32Array(PN * 3), pLife = new Float32Array(PN), pMax = new Float32Array(PN), pGrav = new Float32Array(PN);
  let pi = 0; pPos.fill(-999);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: .16, map: flashT, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); points.frustumCulled = false; scene.add(points);
  const c = new THREE.Color();
  function p(x, y, z, vx, vy, vz, life, hex, grav = 9) { const i = pi; pi = (pi + 1) % PN; pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz; pLife[i] = pMax[i] = life; pGrav[i] = grav; c.set(hex); pBase[i * 3] = c.r * 1.6; pBase[i * 3 + 1] = c.g * 1.6; pBase[i * 3 + 2] = c.b * 1.6; }
  function burst(pos, n, hex, speed = 4, life = .4, nx = 0, ny = 0, nz = 0, grav = 9) { for (let i = 0; i < n; i++) p(pos.x, pos.y, pos.z, (Math.random() - .5) * speed + nx * speed * .6, (Math.random() - .5) * speed + ny * speed * .6, (Math.random() - .5) * speed + nz * speed * .6, life * (.5 + Math.random()), hex, grav); }
  // tracers
  const tg = B(1, 1, 1).translate(0, 0, -.5), tm = [0x8fe8ff, 0xff6040, 0xfff0b0].map(h => new THREE.MeshBasicMaterial({ color: new THREE.Color(h).multiplyScalar(1.5), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const tr = []; for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(tg, tm[0]); m.visible = false; m.frustumCulled = false; scene.add(m); tr.push({ m, life: 0, max: 1, w: 1 }); } let ti = 0;
  function tracer(a, b, kind, w = .03, life = .07) { const t = tr[ti]; ti = (ti + 1) % tr.length; t.m.material = tm[kind]; t.m.position.copy(a); t.m.lookAt(b); t.m.scale.set(w, w, a.distanceTo(b)); t.m.visible = true; t.life = t.max = life; t.w = w; }
  // decals
  const DN = 90, dm = new THREE.InstancedMesh(new THREE.PlaneGeometry(.4, .4), new THREE.MeshBasicMaterial({ map: (() => { const cc = cv(64, 64), g = cc.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.5, 'rgba(10,6,4,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cc); })(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), DN);
  dm.frustumCulled = false; dm.count = 0; scene.add(dm); let di = 0; const dd = new THREE.Object3D(), zv = new THREE.Vector3(0, 0, 1), nv = new THREE.Vector3();
  function decal(pos, nx, ny, nz) { dd.position.set(pos.x + nx * .015, pos.y + ny * .015, pos.z + nz * .015); dd.quaternion.setFromUnitVectors(zv, nv.set(nx, ny, nz)); dd.rotateZ(Math.random() * 6); dd.scale.setScalar(.6 + Math.random() * .8); dd.updateMatrix(); dm.setMatrixAt(di, dd.matrix); di = (di + 1) % DN; dm.count = Math.min(DN, dm.count + 1); dm.instanceMatrix.needsUpdate = true; }
  // explosion flashes
  const eg = new THREE.SphereGeometry(1, 12, 8), ex = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; scene.add(m); ex.push({ m, life: 0, r: 1 }); } let ei = 0;
  function explode(pos, r, hex) { const e = ex[ei]; ei = (ei + 1) % ex.length; e.m.position.copy(pos); e.m.material.color.set(hex).multiplyScalar(1.5); e.m.visible = true; e.life = .28; e.r = r; burst(pos, 36, hex, r * 3.5, .7, 0, .5, 0, 6); burst(pos, 14, 0xffffff, r * 2, .3); }
  function update(dt) {
    for (let i = 0; i < PN; i++) { if (pLife[i] <= 0) continue; const k = i * 3; pLife[i] -= dt;
      if (pLife[i] <= 0) { pPos[k + 1] = -999; continue; }
      pVel[k + 1] -= pGrav[i] * dt; pPos[k] += pVel[k] * dt; pPos[k + 1] += pVel[k + 1] * dt; pPos[k + 2] += pVel[k + 2] * dt; if (pPos[k + 1] < .02) { pPos[k + 1] = .02; pVel[k + 1] *= -.4; }
      const f = pLife[i] / pMax[i]; pCol[k] = pBase[k] * f; pCol[k + 1] = pBase[k + 1] * f; pCol[k + 2] = pBase[k + 2] * f; }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    for (const t of tr) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.m.visible = false; else { const f = t.life / t.max; t.m.scale.x = t.m.scale.y = t.w * f; } }
    for (const e of ex) if (e.life > 0) { e.life -= dt; if (e.life <= 0) e.m.visible = false; else { const f = 1 - e.life / .28; e.m.scale.setScalar(e.r * (.25 + f * .75)); e.m.material.opacity = (1 - f) * .8; } }
  }
  return { p, burst, tracer, decal, explode, update };
}

export function disposeAll(...roots) {
  for (const r of roots) r.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { for (const k of ['map', 'normalMap']) if (m[k]) m[k].dispose(); m.dispose(); } });
}
