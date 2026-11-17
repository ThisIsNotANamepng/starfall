// Post-processing chain for the FPS module (MEDIUM/HIGH quality): scene -> GTAO -> viewmodel -> bloom -> ACES/sRGB output -> FXAA + lens finish.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// FXAA + slight chromatic aberration + vignette + film grain, applied on the display-referred image
const Finish = {
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, uTime: { value: 0 }, uCA: { value: .0016 }, uGrain: { value: .035 }, uVig: { value: .42 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 uPx;uniform float uTime,uCA,uGrain,uVig;varying vec2 vUv;
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 fxaa(vec2 uv){vec3 m=texture2D(tDiffuse,uv).rgb;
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

export function makePost(renderer, scene, camera, vmScene, vmCam) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
  const composer = new EffectComposer(renderer, rt);
  const main = new RenderPass(scene, camera);
  const gtao = new GTAOPass(scene, camera, 4, 4);
  gtao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.3, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 2, rings: 2, samples: 12 });
  gtao.blendIntensity = .9;
  // AO only looks at solid geometry: layer 1 holds sprites, beams, glass, sky, light cones
  const gr = gtao.render.bind(gtao); gtao.render = (...a) => { camera.layers.disable(1); try { gr(...a); } finally { camera.layers.enable(1); } };
  const vm = new RenderPass(vmScene, vmCam); vm.clear = false; vm.clearDepth = true;
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .5, 1.6);
  const out = new OutputPass(), fin = new ShaderPass(Finish);
  for (const p of [main, gtao, vm, bloom, out, fin]) composer.addPass(p);
  let aoScale = .5;
  return {
    gtao, bloom,
    setSize(w, h) { composer.setSize(w, h); gtao.setSize(Math.max(2, w * aoScale | 0), Math.max(2, h * aoScale | 0)); fin.uniforms.uPx.value.set(1 / w, 1 / h); },
    render(dt, time) { fin.uniforms.uTime.value = time; composer.render(dt); },
    dispose() { composer.dispose(); rt.dispose(); for (const p of [main, gtao, vm, bloom, out, fin]) if (p.dispose) p.dispose(); },
  };
}
