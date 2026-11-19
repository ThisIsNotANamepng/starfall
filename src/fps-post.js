// Post-processing chain for the FPS module (MEDIUM/HIGH quality):
//   jitter -> scene -> [DoF + TAA resolve] -> GTAO -> viewmodel -> bloom -> eye adaptation (measure) -> exposure -> AgX/sRGB output -> [SMAA] -> lens finish.
// HIGH = TAA (+ DoF while aiming), MEDIUM = SMAA. All of it is GPU only (no readPixels): the eye adaptation is a 64x36 -> 8x6 -> 1x1 log-luminance reduction.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Exposure multiplier + contrast about mid-grey (applied to luminance, hue kept) that make each tone mapper reproduce the old ACES look at the theme's `expo`
// (least-squares fit on the luminance percentiles of the level-0 baseline shot, 2026-11-18). AgX alone lifts shadows and is flat, hence the contrast.
const TM_EXPO = { agx: .945, neutral: 1.41, aces: 1 }, TM_CON = { agx: 1.3, neutral: 1, aces: 1 };
export const TM_TYPE = { agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping };

// FXAA (medium fallback only) + slight chromatic aberration + vignette + film grain, applied on the display-referred image
const Finish = {
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, uTime: { value: 0 }, uCA: { value: .0016 }, uGrain: { value: .035 }, uVig: { value: .42 }, uFx: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 uPx;uniform float uTime,uCA,uGrain,uVig,uFx;varying vec2 vUv;
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 fxaa(vec2 uv){vec3 m=texture2D(tDiffuse,uv).rgb;if(uFx<.5)return m;
 float lNW=luma(texture2D(tDiffuse,uv+vec2(-1.,-1.)*uPx).rgb),lNE=luma(texture2D(tDiffuse,uv+vec2(1.,-1.)*uPx).rgb),lSW=luma(texture2D(tDiffuse,uv+vec2(-1.,1.)*uPx).rgb),lSE=luma(texture2D(tDiffuse,uv+vec2(1.,1.)*uPx).rgb),lM=luma(m);
 float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))),lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
 vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),(lNW+lSW)-(lNE+lSE));float red=max((lNW+lNE+lSW+lSE)*.03125,.0078125);
 dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+red),-8.,8.)*uPx;
 vec3 a=.5*(texture2D(tDiffuse,uv+dir*(1./3.-.5)).rgb+texture2D(tDiffuse,uv+dir*(2./3.-.5)).rgb);
 vec3 b=a*.5+.25*(texture2D(tDiffuse,uv-dir*.5).rgb+texture2D(tDiffuse,uv+dir*.5).rgb);float lB=luma(b);return (lB<lMin||lB>lMax)?a:b;}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 c=vUv-.5;float r2=dot(c,c);vec3 col=fxaa(vUv);
 col.r=mix(col.r,texture2D(tDiffuse,vUv+c*uCA*(1.+r2*6.)).r,.85);col.b=mix(col.b,texture2D(tDiffuse,vUv-c*uCA*(1.+r2*6.)).b,.85);
 col*=1.-uVig*smoothstep(.12,.62,r2);
 col+=(hash(vUv*vec2(1913.,1087.)+fract(uTime)*71.)-.5)*uGrain*(1.-luma(col)*.6);
 gl_FragColor=vec4(col,1.);}`,
};

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const mat = (fs, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
const rtOf = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// Sub-pixel projection jitter for TAA (set before the scene pass, cleared by the TAA resolve so GTAO and the viewmodel see a clean camera).
class JitterPass extends Pass {
  constructor(camera) { super(); this.camera = camera; this.needsSwap = false; this.i = 0; this.w = 4; this.h = 4; this.vp = new THREE.Matrix4(); this.on = false; }
  render() {
    const c = this.camera; c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); /* unjittered view-projection of this frame */
    const k = (this.i++ % 8) + 1; c.setViewOffset(this.w, this.h, halton(k, 2) - .5, halton(k, 3) - .5, this.w, this.h);
    this.on = true; c.matrixWorldInverse.copy(c.matrixWorld).invert();
  }
  setSize(w, h) { this.w = w; this.h = h; }
}

// DoF (optional, only while aiming) + temporal anti-aliasing resolve. Works in private render targets, so the depth texture of the scene
// target is only ever sampled (never a draw target = no feedback loop). Output is blitted to the composer's write buffer.
class TaaPass extends Pass {
  constructor(camera, jit, depthOf) {
    super(); this.camera = camera; this.jit = jit; this.depthOf = depthOf; this.needsSwap = true; this.dof = 0; this.focus = 8; this.valid = 0; this.w = 4; this.h = 4;
    this.rtD = rtOf(4, 4); this.hist = [rtOf(4, 4), rtOf(4, 4)]; this.k = 0; this.prevVP = new THREE.Matrix4(); this.inv = new THREE.Matrix4();
    const U = { tCur: { value: null }, tDepth: { value: null } };
    this.mD = mat(`uniform sampler2D tCur,tDepth;uniform vec2 uPx;uniform float uNear,uFar,uFocus,uAmt;varying vec2 vUv;
      float lin(float d){float z=d*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
      void main(){float dz=lin(texture2D(tDepth,vUv).r),coc=clamp(abs(1./uFocus-1./dz)*uFocus*uAmt,0.,1.);
       vec3 s=texture2D(tCur,vUv).rgb;float ws=1.;float ga=2.399963;
       for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),a=float(i)*ga;vec2 o=vec2(cos(a),sin(a))*r*coc*3.5*uPx;
        float tc=clamp(abs(1./uFocus-1./lin(texture2D(tDepth,vUv+o).r))*uFocus*uAmt,0.,1.);float w=min(tc,coc)+.02;s+=texture2D(tCur,vUv+o).rgb*w;ws+=w;}
       gl_FragColor=vec4(s/ws,1.);}`, { ...U, uPx: { value: new THREE.Vector2() }, uNear: { value: .08 }, uFar: { value: 400 }, uFocus: { value: 8 }, uAmt: { value: .6 } });
    this.mT = mat(`uniform sampler2D tCur,tHist,tDepth;uniform mat4 uInvVP,uPrevVP;uniform vec2 uPx;uniform float uAlpha,uValid;varying vec2 vUv;
      vec3 sn(vec3 c){float t=c.r+c.g+c.b;return (isnan(t)||isinf(t)||!(t<1e30))?vec3(0.):min(c,vec3(64.));}vec3 cmp(vec3 c){return c/(1.+max(max(c.r,c.g),c.b));}vec3 icmp(vec3 c){return c/(1.-max(max(c.r,c.g),c.b));}
      void main(){vec3 m1=vec3(0.),m2=vec3(0.),cc=vec3(0.);float dm=1.;
       for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j))*uPx;vec3 s=cmp(sn(texture2D(tCur,vUv+o).rgb));m1+=s;m2+=s*s;if(i==0&&j==0)cc=s;dm=min(dm,texture2D(tDepth,vUv+o).r);}
       vec3 mu=m1/9.,sg=sqrt(max(m2/9.-mu*mu,0.));
       vec4 w=uInvVP*vec4(vUv*2.-1.,dm*2.-1.,1.);w/=w.w;vec4 pc=uPrevVP*w;vec2 puv=pc.xy/pc.w*.5+.5;
       vec3 h=clamp(cmp(sn(texture2D(tHist,puv).rgb)),mu-1.2*sg,mu+1.2*sg);
       float ok=uValid*step(0.,puv.x)*step(puv.x,1.)*step(0.,puv.y)*step(puv.y,1.);
       vec2 mv=(puv-vUv)/uPx;float a=mix(1.,max(uAlpha,clamp(length(mv)*.03,0.,.4)),ok);
       gl_FragColor=vec4(icmp(mix(h,cc,a)),1.);}`, { tCur: { value: null }, tHist: { value: null }, tDepth: { value: null }, uInvVP: { value: this.inv }, uPrevVP: { value: this.prevVP }, uPx: { value: new THREE.Vector2() }, uAlpha: { value: .1 }, uValid: { value: 0 } });
    this.mC = mat('uniform sampler2D tDiffuse;varying vec2 vUv;void main(){gl_FragColor=texture2D(tDiffuse,vUv);}', { tDiffuse: { value: null } });
    this.q = new FullScreenQuad(null);
  }
  pass(m, target, renderer) { this.q.material = m; renderer.setRenderTarget(target); this.q.render(renderer); }
  render(renderer, writeBuffer, readBuffer) {
    const depth = this.depthOf() || readBuffer.depthTexture, c = this.camera, px = this.mT.uniforms.uPx.value.set(1 / this.w, 1 / this.h); let src = readBuffer.texture;
    if (this.dof > .01) { const u = this.mD.uniforms; u.tCur.value = src; u.tDepth.value = depth; u.uPx.value.copy(px); u.uNear.value = c.near; u.uFar.value = c.far; u.uFocus.value = this.focus; u.uAmt.value = .5 * this.dof; this.pass(this.mD, this.rtD, renderer); src = this.rtD.texture; }
    const u = this.mT.uniforms, cur = this.hist[this.k], old = this.hist[1 - this.k];
    this.inv.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert(); /* jittered inverse view-projection of this frame */
    u.tCur.value = src; u.tHist.value = old.texture; u.tDepth.value = depth; u.uValid.value = this.valid; this.pass(this.mT, cur, renderer);
    this.prevVP.copy(this.jit.vp); this.valid = 1; this.k = 1 - this.k;
    this.mC.uniforms.tDiffuse.value = cur.texture; this.pass(this.mC, this.renderToScreen ? null : writeBuffer, renderer);
    c.clearViewOffset(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.jit.on = false;
  }
  setSize(w, h) { this.w = w; this.h = h; this.rtD.setSize(w, h); for (const r of this.hist) r.setSize(w, h); this.valid = 0; }
  dispose() { for (const r of [this.rtD, ...this.hist]) r.dispose(); for (const m of [this.mD, this.mT, this.mC]) m.dispose(); this.q.dispose(); }
}

// Eye adaptation: log-average luminance of the HDR image (before exposure) -> smoothed exposure factor in a 1x1 target.
// factor = clamp(2^((ref - lum) * strength), 1/2, 2) where ref = the luminance seen when adaptation (re)started, so the theme's own exposure (and its designed
// darkness) is the baseline and the eye only moves it by at most one stop either way. Time constant ~1.3 s.
class AdaptPass extends Pass {
  constructor() {
    super(); this.needsSwap = false; this.reset = 1; this.s = 0; this.tau = 1.3; this.strength = .5; this.dt = 1 / 60;
    this.a = rtOf(64, 36, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.b = rtOf(8, 6, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.st = [rtOf(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), rtOf(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })];
    this.m1 = mat(`uniform sampler2D tDiffuse;uniform vec2 uPx;varying vec2 vUv;
      void main(){float s=0.;vec2 t=vec2(1./64.,1./36.);for(int j=0;j<3;j++)for(int i=0;i<3;i++){vec2 o=(vec2(float(i),float(j))/3.-.333)*t;
       vec3 c=texture2D(tDiffuse,vUv+o).rgb;float l=dot(c,vec3(.2126,.7152,.0722));s+=(isnan(l)||isinf(l))?0.:log2(clamp(l,1e-3,1e4));}gl_FragColor=vec4(s/9.,0.,0.,1.);}`, { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.m2 = mat(`uniform sampler2D tDiffuse;varying vec2 vUv;
      void main(){ivec2 p=ivec2(gl_FragCoord.xy)*ivec2(8,6);float s=0.;for(int j=0;j<6;j++)for(int i=0;i<8;i++)s+=texelFetch(tDiffuse,p+ivec2(i,j),0).r;gl_FragColor=vec4(s/48.,0.,0.,1.);}`, { tDiffuse: { value: null } });
    this.m3 = mat(`uniform sampler2D tDiffuse,tPrev;uniform float uK,uStr,uReset;varying vec2 vUv;
      void main(){float s=0.;for(int j=0;j<6;j++)for(int i=0;i<8;i++)s+=texelFetch(tDiffuse,ivec2(i,j),0).r;s/=48.;
       vec4 p=texelFetch(tPrev,ivec2(0),0);float init=(p.a<.5||uReset>.5||isnan(p.r)||isnan(p.b))?1.:0.;float ref=init>.5?s:p.b;
       float tg=clamp(exp2((ref-s)*uStr),.5,2.);float f=init>.5?1.:mix(p.r,tg,uK);gl_FragColor=vec4(f,s,ref,1.);}`, { tDiffuse: { value: null }, tPrev: { value: null }, uK: { value: .05 }, uStr: { value: .5 }, uReset: { value: 1 } });
    this.q = new FullScreenQuad(null);
  }
  get tex() { return this.st[this.s].texture; }
  pass(m, t, r) { this.q.material = m; r.setRenderTarget(t); this.q.render(r); }
  render(renderer, writeBuffer, readBuffer) {
    this.m1.uniforms.tDiffuse.value = readBuffer.texture; this.pass(this.m1, this.a, renderer);
    this.m2.uniforms.tDiffuse.value = this.a.texture; this.pass(this.m2, this.b, renderer);
    const u = this.m3.uniforms, prev = this.st[this.s]; this.s = 1 - this.s; u.tDiffuse.value = this.b.texture; u.tPrev.value = prev.texture; u.uK.value = 1 - Math.exp(-this.dt / this.tau); u.uStr.value = this.strength; u.uReset.value = this.reset;
    this.reset = 0; this.pass(this.m3, this.st[this.s], renderer);
  }
  dispose() { for (const r of [this.a, this.b, ...this.st]) r.dispose(); for (const m of [this.m1, this.m2, this.m3]) m.dispose(); this.q.dispose(); }
}

// scene-referred exposure: theme exposure (uBase) x eye adaptation factor (uAd = 0 turns the eye off); the tone mapper itself then runs at exposure 1
const Expose = { uniforms: { tDiffuse: { value: null }, tAd: { value: null }, uBase: { value: 1 }, uAd: { value: 1 }, uK: { value: 1 } }, vertexShader: VS,
  fragmentShader: 'uniform sampler2D tDiffuse,tAd;uniform float uBase,uAd,uK;varying vec2 vUv;void main(){float a=texelFetch(tAd,ivec2(0),0).r;float f=mix(1.,(a>0.&&!isnan(a))?a:1.,uAd);vec3 c=texture2D(tDiffuse,vUv).rgb;float l=max(dot(c,vec3(.2126,.7152,.0722)),1e-4);c*=pow(l/.18,uK-1.);gl_FragColor=vec4(c*uBase*f,1.);}' };

// opt: { tm: 'agx'|'neutral'|'aces' (the renderer's tone mapper is set by the caller from post.tm) }
// Sanitize: one bad pixel (NaN/Inf from a degenerate normal or 0/0 on some GPUs) would be smeared over the whole frame by bloom (and kept by TAA history) = black flicker. Zero it, cap fireflies.
const Sanitize = { uniforms: { tDiffuse: { value: null } }, vertexShader: VS,
  fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float s=c.r+c.g+c.b;bool bad=isnan(s)||isinf(s)||!(s<1e30);gl_FragColor=bad?vec4(0.,0.,0.,1.):vec4(min(c.rgb,vec3(64.)),c.a);}' };
export function makePost(renderer, scene, camera, vmScene, vmCam, opt = {}) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); rt.depthTexture = new THREE.DepthTexture(4, 4); // scene depth, sampled by TAA/DoF
  const composer = new EffectComposer(renderer, rt);
  const jit = new JitterPass(camera);
  const main = new RenderPass(scene, camera); let sceneDepth = null; const mr = main.render.bind(main); main.render = (r, wb, rb, ...a) => { mr(r, wb, rb, ...a); sceneDepth = rb.depthTexture; };
  const taa = new TaaPass(camera, jit, () => sceneDepth);
  const gtao = new GTAOPass(scene, camera, 4, 4);
  gtao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.3, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 2, rings: 2, samples: 12 });
  gtao.blendIntensity = .9;
  // AO only looks at solid geometry: layer 1 holds sprites, beams, glass, sky, light cones
  const gr = gtao.render.bind(gtao); gtao.render = (...a) => { camera.layers.disable(1); try { gr(...a); } finally { camera.layers.enable(1); } };
  const vm = new RenderPass(vmScene, vmCam); vm.clear = false; vm.clearDepth = true;
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .5, 1.6);
  const adapt = new AdaptPass(), expo = new ShaderPass(Expose), out = new OutputPass(), fin = new ShaderPass(Finish);
  let smaa = null; try { smaa = new SMAAPass(); } catch (e) { console.warn('[fps] WARN SMAA unavailable:', e.message); }
  const san = new ShaderPass(Sanitize); // after the gun, before bloom (the TAA resolve cleans its own inputs with sn(), so its history never keeps a bad pixel)
  const passes = [jit, main, taa, gtao, vm, san, bloom, adapt, expo, out, ...(smaa ? [smaa] : []), fin];
  for (const p of passes) composer.addPass(p);
  let aoScale = .5, aa = 'smaa', base = 1, tm = opt.tm || 'agx'; jit.enabled = taa.enabled = false; if (smaa) smaa.enabled = false;
  const api = {
    gtao, bloom, composer, adapt, taa, tm: () => tm,
    // tier flags from fps.js `q`: ao, bloom, aa ('taa'|'smaa'|'fxaa'), adapt (0|1), dof (0..1 weight while aiming)
    set(q) {
      gtao.enabled = !!q.ao; bloom.enabled = !!q.bloom; adapt.enabled = !!q.adapt; expo.uniforms.uAd.value = q.adapt ? 1 : 0;
      aa = q.aa === 'taa' ? 'taa' : q.aa === 'smaa' && smaa ? 'smaa' : 'fxaa'; jit.enabled = taa.enabled = aa === 'taa'; if (smaa) smaa.enabled = aa === 'smaa'; fin.uniforms.uFx.value = aa === 'fxaa' ? 1 : 0;
      taa.valid = 0; if (aa !== 'taa') camera.clearViewOffset();
    },
    aa: () => aa,
    setExposure(e) { base = e * TM_EXPO[tm]; expo.uniforms.uBase.value = base; expo.uniforms.uK.value = TM_CON[tm]; },
    resetAdapt() { adapt.reset = 1; },
    adaptValue() { /* debug only (stalls the GPU): [factor, log2 luminance, reference] */ const b = new Uint16Array(4); renderer.readRenderTargetPixels(adapt.st[adapt.s], 0, 0, 1, 1, b); return [0, 1, 2].map(i => +THREE.DataUtils.fromHalfFloat(b[i]).toFixed(2)); },
    setDof(w, focus) { taa.dof = aa === 'taa' ? w : 0; taa.focus = Math.max(.4, focus); },
    setSize(w, h) { composer.setSize(w, h); gtao.setSize(Math.max(2, w * aoScale | 0), Math.max(2, h * aoScale | 0)); fin.uniforms.uPx.value.set(1 / w, 1 / h); },
    render(dt, time) { fin.uniforms.uTime.value = time; adapt.dt = Math.min(.1, dt || 1 / 60); expo.uniforms.tAd.value = adapt.tex; composer.render(dt); },
    dispose() { composer.dispose(); rt.dispose(); if (rt.depthTexture) rt.depthTexture.dispose(); for (const p of passes) if (p.dispose) p.dispose(); camera.clearViewOffset(); },
  };
  return api;
}
