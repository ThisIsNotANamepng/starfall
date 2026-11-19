// Surface detail for enemy bodies, all procedural and shared: one material per class, no textures, no per-actor assets.
//   alienMat(): MeshPhysicalMaterial. Detail is evaluated in OBJECT space (mesh-local position), so it needs no UVs and merged geometry is fine.
//     vertex roughness/metalness (the `pbr` attribute written by merge()) pick the layer: metal >= .1 = dark-iron armour (scratches, edge wear, grime),
//     rough >= .8 = cloth/undersuit (weave bump), else skin (scale cells, pores, veins, scars, wet roughness patches, wrapped red-tinted subsurface light).
//   machineMat(): MeshStandardMaterial for robots/drones/walkers: panel seams, rivets, paint chips on bare steel, edge wear (from normal derivatives), grime, stencil marks.
//   Both: per-mesh seed (`skinSeed(mesh, n)`) shifts the pattern and tint per actor; distance LOD through a uniform (full, cheap, flat), set in onBeforeRender.
// Both keep the `vertexColors` + `pbr` convention of fps-world.js pbrMat(), so merge() output works unchanged. fps-gi.js patches them like any other material.
import * as THREE from 'three';

const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){return vn(p)*.5+vn(p*2.03+7.1)*.3+vn(p*4.1+3.7)*.2;}
// cheap cellular noise: nearest of 8 jittered points around p -> (F1, cell id)
vec2 cells(vec3 p){vec3 b=floor(p);float best=9.,id=0.;
 for(int k=0;k<27;k++){vec3 o=vec3(float(k%3),float((k/3)%3),float(k/9))-1.,c=b+o;vec3 j=vec3(h31(c),h31(c+19.7),h31(c+41.3));float d=distance(p,c+.2+.6*j);if(d<best){best=d;id=h31(c+3.3);}}
 return vec2(best,id);}
// bump from a height field: perturb the shading normal with screen-space derivatives (same maths as three's bumpmap chunk)
vec3 bumpN(vec3 n,float h,float k,vec3 vv,float fd){vec3 sx=dFdx(-vv),sy=dFdy(-vv),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*fd;
 vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*n-k*g);}
`;

// seed + LOD live in one shared uniform pair per material; meshes write them right before their draw call
function hook(m, vsrc, fsrc, extra = '') {
  const U = { uSeed: { value: 0 }, uLod: { value: 0 } };
  m.userData.sk = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vOP;varying vec3 vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;vON=normal;');
    sh.fragmentShader = `uniform float uSeed,uLod;varying vec3 vOP;varying vec3 vON;varying vec2 vPbr;\n${NOISE}\nfloat gSkin=0.;\n` + extra + '\n' + sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\n\tvec3 irradiance = dotNL * directLight.color;', 'float dotNL0 = dot( geometryNormal, directLight.direction ); float dotNL = saturate( ( dotNL0 + gSkin * .45 ) / ( 1. + gSkin * .45 ) ); vec3 irradiance = dotNL * directLight.color * mix( vec3( 1. ), mix( vec3( 1., .5, .42 ), vec3( 1. ), saturate( dotNL0 * 2.5 ) ), gSkin );'))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fsrc.color)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=vPbr.x;\n' + (fsrc.rough || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (fsrc.normal || ''))
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nmaterial.sheenColor*=gSkin;\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (fsrc.emis || ''));
    sh.vertexShader = 'attribute vec2 pbr;varying vec2 vPbr;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr=pbr;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=vPbr.y;');
  };
  m.customProgramCacheKey = () => 'skin' + vsrc;
  return m;
}

// Put the per-actor seed (0..1 float) and LOD on a body mesh's draw. lodA/lodB = distances (m) where detail drops a level.
export function skinSeed(mesh, mat, n, lodA = 7, lodB = 20) {
  const U = mat.userData.sk, p = new THREE.Vector3(); mesh.userData.seed = n;
  const prev = mesh.onBeforeRender;
  mesh.onBeforeRender = function (r, s, cam, g, m, gr) {
    if (m === mat) { p.setFromMatrixPosition(this.matrixWorld); const d = cam.position.distanceTo(p); U.uSeed.value = n; U.uLod.value = d > lodB ? 2 : d > lodA ? 1 : 0; mat.uniformsNeedUpdate = true; }
    prev.call(this, r, s, cam, g, m, gr);
  };
  return mesh;
}

export function alienMat() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: .6, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color(0x35140f) });
  return hook(m, 'alien', {
    color: `
    float mt=vPbr.y,rg=vPbr.x; float isSk=(1.-step(.1,mt))*(1.-step(.8,rg)); float isCl=(1.-step(.1,mt))*step(.8,rg); gSkin=isSk;
    vec3 sp=vOP+uSeed*17.3; float aH=0.,aRg=0.;
    float lowN=fbm3(sp*5.),curv=length(fwidth(vON))/(length(fwidth(vOP))+1e-5);
    // tint per actor: slight hue drift of the base colour
    diffuseColor.rgb*=1.+(vec3(h31(vec3(uSeed*7.1)),h31(vec3(uSeed*3.3+1.)),h31(vec3(uSeed*5.9+2.)))-.5)*.28;
    if(isSk>.5){
      vec2 ce=uLod<.5?cells(sp*36.):vec2(.5,.5);
      float scale=smoothstep(.1,.55,ce.x);                    /* 0 = centre of a scale, 1 = the groove between scales */ scale=1.-scale;
      float vein=0.,pore=0.,scar=0.,blot=0.; if(uLod<1.5){ /* far LOD skips the noise-heavy layers */
      vein=pow(1.-abs(fbm3(sp*vec3(9.,9.,9.)+4.)*2.-1.),9.);
      pore=vn(sp*64.);
      scar=step(.965,vn(sp*vec3(2.,26.,2.)+11.))*step(.5,vn(sp*3.+5.));
      blot=smoothstep(.35,.8,fbm3(sp*3.+9.)); }
      diffuseColor.rgb*=mix(.62,1.12,lowN)*(.92+.16*ce.y)*(.8+.2*scale);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.5,.46)+vec3(.012,.0,.0),vein*.55*(1.-uLod*.4));   /* dark red-brown veins */
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35,.2,.2)*diffuseColor.rgb*3.,scar*.7);                                     /* pale-red scar tissue */
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.15,.85,.8),blot*.18);                                       /* flushed patches */
      aH=scale*.6+pore*.12+vein*.25-scar*.4; aRg=mix(.62,.34,smoothstep(.3,.75,fbm3(sp*7.+2.)));
    } else if(isCl>.5){
      diffuseColor.rgb*=.7+.5*lowN; aH=fbm3(sp*24.)*.4;
    } else {
      /* armour: dark iron, edge scuffs where the normal bends fast, scratches, grime low on the body */
      float edge=smoothstep(14.,40.,curv);
      float scr=pow(vn(sp*vec3(40.,2.,40.))*vn(sp*vec3(2.,40.,30.)+3.),1.4)*3.;
      float chip=smoothstep(.68,.8,fbm3(sp*24.));
      float grime=smoothstep(.2,-.3,vOP.y)*.5+(1.-lowN)*.35;
      diffuseColor.rgb*=mix(1.,.45,grime*.8)*mix(.8,1.3,lowN);
      float rust=smoothstep(.6,.8,fbm3(sp*vec3(7.,5.,7.)+3.))*(1.-uLod*.5), streak=smoothstep(.45,.8,fbm3(sp*vec3(26.,2.5,26.)+8.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.09,.05),rust*.42);                                             /* rusty red-brown patches */
      diffuseColor.rgb*=1.-streak*.35*(1.-uLod*.5);                                                                  /* vertical grime streaks */
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.19,.18),clamp(edge*.75+chip*.6+scr*.14,0.,1.)*step(.2,mt)*(1.-uLod*.5));
      aH=-chip*.4-scr*.2+fbm3(sp*20.)*.2; aRg=mix(.35,.8,grime)-edge*.1;
    }
    vAh=aH;vAr=aRg; if(isSk+isCl<.5)diffuseColor.rgb*=.85;`,
    rough: 'if(vAr>0.)roughnessFactor=mix(roughnessFactor,vAr,.85);',
    normal: 'normal=bumpN(normal,vAh,gSkin*.0026+.0015,-vViewPosition,faceDirection);',
    emis: 'metalnessFactor*=.7;',
  }, `float vAh=0.,vAr=0.;`);
}

export function machineMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.1 });
  return hook(m, 'mach', {
    color: `
    vec3 sp=vOP+uSeed*9.1; vec3 an=abs(normalize(vON)); float lowN=fbm3(sp*4.);
    vec3 pq=sp*vec3(4.2,4.2,4.2)+vec3(h31(floor(sp*4.2)*0.)+0.); vec3 g=abs(fract(pq+.5)-.5);
    /* seam lines on the two axes in the face plane, broken at random cells */
    vec3 cid=floor(pq); float brk=step(.35,h31(cid+uSeed));
    float sx=an.x>.7?min(g.y,g.z):an.y>.7?min(g.x,g.z):min(g.x,g.y);
    float seam=(1.-smoothstep(.0,.028,sx))*brk;
    vec2 rv=an.x>.7?g.yz:an.y>.7?g.xz:g.xy; float rivet=1.-smoothstep(.04,.08,length(rv));
    float edge=smoothstep(14.,40.,length(fwidth(vON))/(length(fwidth(vOP))+1e-5));
    float chip=smoothstep(.67,.78,fbm3(sp*22.+3.))*(uLod<1.5?1.:0.);
    float scr=pow(vn(sp*vec3(40.,2.,40.))*vn(sp*vec3(2.,50.,30.)+3.),1.3)*3.;
    float grime=smoothstep(.3,-.4,vOP.y)*.5+(1.-lowN)*.4;
    float stenc=step(.9,h31(cid+7.))*step(.5,fract(sp.y*30.))*step(.2,abs(g.x-.25))*(an.z>.6?1.:0.);
    diffuseColor.rgb*=mix(1.,.5,grime*.7)*(.85+.3*lowN);
    diffuseColor.rgb*=1.-seam*.55;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+.03,stenc*.5);
    float bare=clamp(edge*.7+chip*.7+scr*.1,0.,1.)*(1.-uLod*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.19,.18),bare);
    vAh=-seam*.6+rivet*.25*brk*(1.-uLod*.5)-chip*.3-scr*.15; vAr=mix(.45,.8,grime)-bare*.2; vBare=bare;`,
    rough: 'roughnessFactor=mix(roughnessFactor,vAr,.7);',
    normal: 'normal=bumpN(normal,vAh,.004,-vViewPosition,faceDirection);',
    emis: '',
  }, `float vAh=0.,vAr=.5,vBare=0.;`);
}
