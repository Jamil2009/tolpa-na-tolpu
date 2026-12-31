// Renderer, HDR sky light, ambient occlusion, bloom, quality levels and shared materials.
import * as THREE from 'three';
import { createPost } from './post.js';
import { V, unpack } from './util.js';

// ---- lighter shaders: the sky light comes from spherical harmonics and one mip-mapped panorama instead of the big cube look-ups,
// shadows are filtered with vector compares. The picture stays the same, the shaders are built twice as fast.
{ const C=THREE.ShaderChunk;
  C.cube_uv_reflection_fragment='#ifdef ENVMAP_TYPE_CUBE_UV\nvec3 envAt(sampler2D e,vec3 d,float r){return textureLod(e,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),max(0.,6.+2.*log2(r+.001))).rgb;}\nvec3 envSH(vec3 n);\n#endif\n';
  C.envmap_physical_pars_fragment=`#ifdef USE_ENVMAP
vec3 getIBLIrradiance(const in vec3 normal){return vec3(0.);}
vec3 getIBLRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness){
#ifdef ENVMAP_TYPE_CUBE_UV
vec3 r=reflect(-viewDir,normal);r=inverseTransformDirection(normalize(mix(r,normal,roughness*roughness)),viewMatrix);return mix(envAt(envMap,r,roughness),envSH(r),smoothstep(.42,.80,roughness))*envMapIntensity;
#else
return vec3(0.);
#endif
}
#endif
`;
  C.lights_pars_begin+='\n#if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_CUBE_UV)\nvec3 envSH(vec3 n){\n#ifdef USE_LIGHT_PROBES\nreturn max(vec3(0.),shGetIrradianceAt(n,lightProbe)*.31830989);\n#else\nreturn vec3(0.);\n#endif\n}\n#endif\n';
  let s=C.shadowmap_pars_fragment;const a=s.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'),b=s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  const q=(x,y)=>`unpackRGBAToDepth(texture2D(shadowMap,uv+t*vec2(${x}.,${y}.)))`,row=y=>`vec4(${[-1,0,1,2].map(x=>q(x,y))})`;
  if(a>0&&b>a){ const head='vec2 t=1./shadowMapSize,uv=shadowCoord.xy,f=fract(uv*shadowMapSize+.5);uv-=f*t;float z=shadowCoord.z;';
    const r3=y=>`dot(step(vec3(z),vec3(${[-1,0,1].map(x=>q(x,y))})),vec3(1.-f.x,1.,f.x))`,r4=y=>`dot(step(vec4(z),${row(y)}),vec4(1.-f.x,1.,1.,f.x))`;
    C.shadowmap_pars_fragment=s.slice(0,a)+`#if defined( SHADOWMAP_TYPE_PCF )\nvec2 t=1./shadowMapSize,uv=shadowCoord.xy*shadowMapSize,f=fract(uv);uv=(floor(uv)+.5)*t;float z=shadowCoord.z;shadow=(${r3(-1)}*(1.-f.y)+${r3(0)}+${r3(1)}*f.y)*.25;\n#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\n${head}shadow=(${r4(-1)}*(1.-f.y)+${r4(0)}+${r4(1)}+${r4(2)}*f.y)/9.;\n`+s.slice(b); } }
export const time={value:0}; export const wx={rain:0};
// what every road surface shares: the mirror picture, wetness, the headlights of the player
export const road=(()=>{const t=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);t.needsUpdate=true;return {none:t,uMir:{value:t},uMm:{value:new THREE.Matrix4()},uMk:{value:0},uRain:{value:0},uHp:{value:new THREE.Vector3()},uHd:{value:new THREE.Vector3(0,0,1)},uHk:{value:0}};})();
 export const sunDir=V(.5,.7,.4).normalize();
export const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance',stencil:false});
renderer.toneMapping=THREE.NoToneMapping; renderer.info.autoReset=false; renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
export const scene=new THREE.Scene(); export const camera=new THREE.PerspectiveCamera(58,1,.08,420);
export const sun=new THREE.DirectionalLight(0xffffff,3); sun.castShadow=true; scene.add(sun,sun.target);
export const hemi=new THREE.HemisphereLight(0xffffff,0x443322,.0); scene.add(hemi); const probe=new THREE.LightProbe(); scene.add(probe);

export const LEVELS={
  low:   {name:'Низкое',  pr:.85,shadow:1024,aoN:6, fxaa:1,msaa:0,crowd:9, dens:.4, cell:.042},
  medium:{name:'Среднее', pr:1,  shadow:1536,aoN:9, fxaa:1,msaa:0,crowd:12,dens:.7, cell:.036},
  high:  {name:'Высокое', pr:1.25,shadow:2048,aoN:14,fxaa:0,msaa:4,crowd:15,dens:1,  cell:.03},
  ultra: {name:'Ультра',  pr:2,  shadow:4096,aoN:20,fxaa:0,msaa:4,crowd:18,dens:1,  cell:.026},
};
function guess(){ const gl=renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info'),n=(e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'').toLowerCase();
  if(/swiftshader|llvmpipe|basic render/.test(n))return 'low'; if(/rtx|radeon rx|geforce gtx 1[06]|arc a|apple m[1-9]|apple gpu/.test(n))return matchMedia('(pointer:coarse)').matches?'medium':'high'; if(/vega 3|hd graphics|uhd|mali|adreno|intel/.test(n))return 'low'; return 'medium'; }
const mem={}; try{Object.assign(mem,JSON.parse(localStorage.getItem('friends-brawl-gs')||'{}'));}catch{}
export const Q={level:guess(),auto:true,scale:1,...LEVELS.medium};
export let post; let W=1,H=1;
export function setQuality(l){ Q.level=l;Q.thrift=Q.turbo?1:0; renderer.shadowMap.type=l==='low'?THREE.PCFShadowMap:THREE.PCFSoftShadowMap; Object.assign(Q,LEVELS[l]); Q.scale=Math.max(.75,mem[l]||(l==='low'?.84:1)); /* «Быстрое»: low with a smaller picture and lighter shadows */ if(Q.turbo){Q.scale=.7;Q.crowd=7;Q.shadow=768;} sun.shadow.mapSize.set(Q.shadow,Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map=null; sun.shadow.radius=l==='low'?2:3.5; build(); resize(); look(lookNow); }
function build(){ post?.dispose(); post=createPost(renderer,scene,camera,Q); }
export function resize(){ W=innerWidth;H=innerHeight; const pr=Math.min(Q.pr,Math.max(devicePixelRatio||1,Q.pr<1?Q.pr:1))*Q.scale; renderer.setPixelRatio(pr); renderer.setSize(W,H); post?.size(W*pr,H*pr); camera.aspect=W/H; camera.updateProjectionMatrix(); }
addEventListener('resize',resize);addEventListener('orientationchange',()=>{for(const t of [120,600])setTimeout(resize,t);});
export function render(){ renderer.info.reset(); post.render(renderer.toneMappingExposure); }
export const look=o=>{ const f=post.fin; f.bloom.value=o.bloom??.45; post.bloomTh=o.threshold??1.15; f.sat.value=o.sat??1.12; f.tint.value.set(...(o.tint??[1,1,1])); f.lift.value.set(...(o.lift??[-.004,0,.010])); f.gain.value.set(...(o.gain??[1.03,1.005,.965])); const sk=o.scatK??0; f.sc.value.set(...(o.scat??[0,0,0])).multiplyScalar(sk); post.sun=sunDir; lookNow=o; }; let lookNow={};

// keeps the frame rate playable: first lowers the resolution, then (in auto) the quality level
let acc=0,n=0,slow=0; export const fps={v:60};
let lo=0,hi=0,drops=0;
// one-off spikes are ignored: resizing the buffers costs a spike of its own
let from=0; export const settle=(s=5)=>{from=performance.now()+s*1000;acc=n=lo=hi=slow=0;};
// a lone long frame is a hiccup, many in a row are a weak phone
let long=0;
export function governor(dt){ if(Q.hold||performance.now()<from)return; if(dt>.075){if(++long<6)return;}else long=Math.max(0,long-.5); acc+=dt;n++; if(acc<1.5)return; fps.v=n/acc; acc=n=0; const old=Q.scale;
  lo=fps.v<44?lo+1:0;hi=fps.v>58?hi+1:0;
  const least=Q.thrift?.62:.75;if(lo>=2&&Q.scale>least){Q.scale=Math.max(least,Q.scale-(fps.v<36?.25:.09));lo=0;drops++;} else if(!Q.turbo&&hi>=8&&drops<2&&Q.scale<1){Q.scale=Math.min(1,Q.scale+.08);hi=0;}
  if(Q.auto&&fps.v<34&&Q.scale<=.76){ if(++slow>=2){ slow=0; const o=['ultra','high','medium','low'],i=o.indexOf(Q.level); if(i<3){setQuality(o[i+1]);return;}
    // the weakest phones: shadows and the mirror are refreshed less often, fewer fighters at once
    if(!Q.thrift){Q.thrift=1;Q.crowd=7;from=performance.now()+1500;} } } else slow=0;
  if(fps.v>50)Q.half=0;else if(fps.v<31)Q.half=1;
  if(old!==Q.scale){from=performance.now()+1500;resize();if(!Q.turbo)mem[Q.level]=Q.scale;try{localStorage.setItem('friends-brawl-gs',JSON.stringify(mem));}catch{}} }

// ---- sky: a real HDR photo lights the scene, a sharper copy is the backdrop
let env,bg;
export async function setSky(k,o){
  const [buf,tex]=await Promise.all([unpack(`assets/sky/${k}.json`),new THREE.TextureLoader().loadAsync(`assets/sky/${k}.webp`)]);
  const b=new Uint8Array(buf),f=new Float32Array(256*128*4); let best=0,bi=0; for(let i=0;i<256*128;i++){ const e=b[i*4+3]?2**(b[i*4+3]-136):0; for(let c=0;c<3;c++)f[i*4+c]=Math.min(26,b[i*4+c]*e*(o.env??1)); f[i*4+3]=1; const m=b[i*4+1]*e; if(m>best){best=m;bi=i;} }
  // the panorama, bottom row first, and its spherical harmonics (9 colours that describe the soft light from every side)
  const h=new Uint16Array(256*128*4),sh=Array.from({length:9},()=>[0,0,0]),hf=THREE.DataUtils.toHalfFloat; for(let y=0;y<128;y++){ const th=(.5-(y+.5)/128)*Math.PI,Y=Math.sin(th),c=Math.cos(th),w=c*(Math.PI/128)*(2*Math.PI/256); for(let x=0;x<256;x++){ const i=(y*256+x)*4,q=((127-y)*256+x)*4,a=((x+.5)/256-.5)*Math.PI*2,X=Math.cos(a)*c,Z=Math.sin(a)*c,B=[.282095,.488603*Y,.488603*Z,.488603*X,1.092548*X*Y,1.092548*Y*Z,.315392*(3*Z*Z-1),1.092548*X*Z,.546274*(X*X-Y*Y)]; for(let k=0;k<3;k++){ const v=f[i+k]; h[q+k]=hf(v); for(let n=0;n<9;n++)sh[n][k]+=v*B[n]*w; } h[q+3]=hf(1); } }
  probe.sh.coefficients.forEach((v,n)=>v.set(...sh[n])); probe.intensity=o.envI??1;
  const d=new THREE.DataTexture(h,256,128,THREE.RGBAFormat,THREE.HalfFloatType); d.mapping=THREE.CubeUVReflectionMapping; d.wrapS=THREE.RepeatWrapping; d.magFilter=THREE.LinearFilter; d.minFilter=THREE.LinearMipmapLinearFilter; d.generateMipmaps=true; d.needsUpdate=true; env?.dispose(); env=d; scene.environment=d; scene.environmentIntensity=o.envI??1;
  if(o.paint)tex.image=o.paint();
  if(wx.rain){ /* clouds instead of the sun */ const i=tex.image,c=document.createElement('canvas');c.width=Math.min(2048,i.width);c.height=c.width*i.height/i.width;const x=c.getContext('2d');const night=(o.bg??1)<.5;x.filter=night?'none':'grayscale(.72) contrast(.72) blur(5px)';x.drawImage(i,0,0,c.width,c.height);tex.image=c; if(night){o={...o,near:o.near*.55,far:o.far*.8,envI:(o.envI??1)*.95,bg:o.bg*1.25,scatK:(o.scatK??0)*.35,shadowI:.7,bloom:(o.bloom??.45)*1.12};}else o={...o,sunI:o.sunI*.34,sun:'#cfdcf0',bg:(o.bg??1.1)*.52,envI:(o.envI??1)*.74,near:o.near*.5,far:o.far*.62,fog:'#'+new THREE.Color(o.fog).lerp(new THREE.Color('#5d6b7c'),.62).getHexString(),sat:(o.sat??1.12)*.90,scatK:(o.scatK??0)*.4,tint:[.95,1,1.07],shadowI:.55,bloom:(o.bloom??.45)*1.35,lift:[-.004,.004,.022],gain:[1.02,1,.97]}; scene.environmentIntensity=o.envI;probe.intensity=o.envI; }
  bg?.dispose(); tex.mapping=THREE.EquirectangularReflectionMapping; tex.colorSpace=THREE.SRGBColorSpace; bg=tex; scene.background=tex; scene.backgroundIntensity=o.bg??1.1;
  const ph=((bi%256+.5)/256-.5)*Math.PI*2, el=Math.max(o.minSun??.62,Math.PI/2-((bi/256|0)+.5)/128*Math.PI); sunDir.set(Math.cos(ph)*Math.cos(el),Math.sin(el),Math.sin(ph)*Math.cos(el));
  sun.color.set(o.sun); sun.intensity=o.sunI; hemi.color.set(o.sky??'#fff'); hemi.groundColor.set(o.gnd??'#432'); hemi.intensity=o.hemi??0; scene.fog=new THREE.Fog(o.fog,o.near,o.far); renderer.toneMappingExposure=o.exp??1; look(o);
  const s=o.shadowR??19,c=sun.shadow.camera; c.left=c.bottom=-s;c.right=c.top=s;c.near=1;c.far=90;c.updateProjectionMatrix(); sun.shadow.bias=-.0004; sun.shadow.normalBias=.035; sun.shadow.intensity=o.shadowI??1;
}
export function followSun(p){ const t=2*19/Q.shadow*4; sun.target.position.set(Math.round(p.x/t)*t,Math.round((p.y-.6)/2)*2,Math.round(p.z/t)*t); sun.position.copy(sun.target.position).addScaledVector(sunDir,48); }

// ---- shader noise shared by every procedural material
// one 64^3 texture: r = value noise (16 cells), g = fbm (8 cells), b,a = nearest / second cell distance (8 cells)
const noiseTex=(()=>{ const N=64,o=new Uint16Array(N*N*N*4),hf=THREE.DataUtils.toHalfFloat; let sd=7; const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const lat=n=>{const a=new Float32Array(n*n*n);for(let i=0;i<a.length;i++)a[i]=R();return(x,y,z)=>{const X=x|0,Y=y|0,Z=z|0;x-=X;y-=Y;z-=Z;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);const X1=(X+1)%n,Y1=((Y+1)%n)*n,Z1=((Z+1)%n)*n*n,Y0=Y*n,Z0=Z*n*n,m=(p,q,t)=>p+(q-p)*t;return m(m(m(a[X+Y0+Z0],a[X1+Y0+Z0],x),m(a[X+Y1+Z0],a[X1+Y1+Z0],x),y),m(m(a[X+Y0+Z1],a[X1+Y0+Z1],x),m(a[X+Y1+Z1],a[X1+Y1+Z1],x),y),z);};};
  const a=lat(16),f=[lat(8),lat(16),lat(32),lat(64)],C=8,pt=Array.from({length:C*C*C*3},()=>R()*.8+.1); let q=0;
  for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){ const px=x/8,py=y/8,pz=z/8,X=px|0,Y=py|0,Z=pz|0; let d1=9,d2=9; for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){ const c=(((X+i+C)%C)+((Y+j+C)%C)*C+((Z+k+C)%C)*C*C)*3,dx=X+i+pt[c]-px,dy=Y+j+pt[c+1]-py,dz=Z+k+pt[c+2]-pz,d=dx*dx+dy*dy+dz*dz; if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; }
    o[q++]=hf(a(x/4,y/4,z/4)); o[q++]=hf(f[0](x/8,y/8,z/8)*.5+f[1](x/4,y/4,z/4)*.27+f[2](x/2,y/2,z/2)*.15+f[3](x,y,z)*.08); o[q++]=hf(Math.sqrt(d1)); o[q++]=hf(Math.sqrt(d2)); }
  const t=new THREE.Data3DTexture(o,N,N,N); t.format=THREE.RGBAFormat;t.type=THREE.HalfFloatType;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=8;t.needsUpdate=true; return t; })();
export const N3={value:noiseTex};
export const NOISE=/*glsl*/`
uniform highp sampler3D N3;
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){return texture(N3,p*.0625).r;}
float fbm(vec3 p){return texture(N3,p*.125).g;}
vec2 cell(vec3 p){return texture(N3,p*.125).ba;}
float ln_(float d,float w){float f=fwidth(d)*.75+1e-5;return 1.-smoothstep(w-f,w+f,d);}
float lod(float freq,vec3 p){return clamp(1.3-length(fwidth(p))*freq*1.4,0.,1.);}
vec3 bumpN(vec3 N,vec3 P,float h){vec3 a=dFdx(P),b=dFdy(P);vec3 r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 o=abs(d)*N-sign(d)*(dFdx(h)*r1+dFdy(h)*r2);float l=dot(o,o);return l>1e-20?o/sqrt(l):N;}
`;
// A standard PBR material whose colour, roughness, metalness, relief and glow come from GLSL `body`.
// In `body`: p,n = rest position and normal; write col, rough, metal, bump (metres), glow
export function proc(key,body,params={},uniforms={}){
  const m=new THREE.MeshStandardMaterial((({world,vert,vdecl,fdecl,tail,nmask,...r})=>({roughness:.7,...r}))(params)); const u={uT:time,uFlash:{value:0},uGhost:{value:0},uTint:{value:new THREE.Color(0)},uTintA:{value:0},...uniforms}; m.userData.u=u; m.userData.rec={key,body,x:Object.fromEntries(['world','vert','vdecl','fdecl','tail','nmask'].filter(k=>params[k]).map(k=>[k,params[k]]))};
  const decl=Object.entries(u).map(([k,v])=>`uniform ${v.value.isTexture?'sampler2D':v.value.isMatrix4?'mat4':v.value.isColor||v.value.isVector3?'vec3':v.value.isVector4?'vec4':'float'} ${k};`).join('\n');
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,u,{N3});
    s.vertexShader='varying vec3 vR;varying vec3 vRN;\n'+(params.vdecl?params.vdecl+'\n':'')+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\n${params.world?'mat4 wm=modelMatrix;\n#ifdef USE_INSTANCING\nwm=modelMatrix*instanceMatrix;\n#endif\nvR=(wm*vec4(position,1.)).xyz;vRN=mat3(wm)*normal;':'vR=position;vRN=normal;'}${params.vert||''}`);
    s.fragmentShader='varying vec3 vR;varying vec3 vRN;\n'+(params.fdecl?params.fdecl+'\n':'')+decl+NOISE+s.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>\nvec3 col=diffuseColor.rgb,glow=vec3(0.),p=vR,n=normalize(vRN+1e-5),nw=vec3(0.);float rough=roughness,metal=metalness,bump=0.;{${body}}\ncol=mix(col,uTint,uTintA);diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(dot(nw,nw)>0.)normal=normalize((viewMatrix*vec4(nw,0.)).xyz)*faceDirection;normal=bumpN(normal,-vViewPosition,bump);')
      .replace('#include <normal_fragment_maps>',params.nmask?'{vec3 mN=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.);mN.z=sqrt(max(0.,1.-dot(mN.xy,mN.xy)));normal=normalize(tbn*mN);}':'#include <normal_fragment_maps>')
      .replace('#include <opaque_fragment>','outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(40.));\n#include <opaque_fragment>')
      .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=glow+vec3(1.,.93,.85)*uFlash*.30;\nfloat fr=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),2.2);diffuseColor.rgb=clamp(diffuseColor.rgb,0.,4.);if(uGhost>.01){totalEmissiveRadiance+=vec3(.2,.7,1.)*(fr*2.4+.15)*uGhost;if(h31(vec3(gl_FragCoord.xy,3.))>mix(1.05,.12+fr*.9,uGhost))discard;}${params.tail||''}`); };
  m.customProgramCacheKey=()=>'proc_'+key+(m.transparent?'t':''); return m;
}

// Compile every shader in the background, for the same target the game draws to
export async function warm(obj=scene){ renderer.setRenderTarget(post.main); const S=renderer.compile(obj,camera,scene),j=new Promise(ok=>{const q=()=>{for(const m of S){const p=renderer.properties.get(m).currentProgram;if(!p||!p.program||p.isReady())S.delete(m);}S.size?setTimeout(q,12):ok();};setTimeout(q,12);}); renderer.setRenderTarget(null); post.warm(); await Promise.race([j,new Promise(r=>setTimeout(r,12000))]); }
// a big thing appears without a stop: its pictures and shapes go to the video card a little every frame
const frame1=()=>new Promise(r=>requestAnimationFrame(r));
export async function reveal(root){ const L=[],X=new Set(); root.traverse(o=>{if(!o.isMesh||!o.visible)return;L.push(o);o.visible=false;for(const m of [].concat(o.material))for(const t of [...Object.values(m),...Object.values(m.userData?.u||{}).map(u=>u?.value)])if(t?.isTexture&&!t.isRenderTargetTexture&&t.image)X.add(t);});
  for(const t of X){try{renderer.initTexture(t);}catch{}await frame1();} root.visible=true; let n=0; for(const o of L){o.visible=true;n+=(o.geometry.attributes.position?.count||0);if(n>26000){n=0;await frame1();}} }
// the same without waiting: the driver works while we build the rest
export function prepare(obj=scene){ const rt=renderer.getRenderTarget(); renderer.setRenderTarget(post.main); renderer.compile(obj,camera,scene); renderer.setRenderTarget(rt); }
renderer.debug.checkShaderErrors=/localhost/.test(location.host)&&location.search.includes('gl');

// ---- freeing the video card: what leaves the scene is noted here and released when the scene changes (shared shapes simply load again)
const old=new Set(); export function trash(root){ root.traverse(o=>{if(o.geometry)old.add(o.geometry);for(const m of [].concat(o.material||[])){for(const k in m){const t=m[k];if(t?.isCanvasTexture)old.add(t);}const u=m.uniforms||m.userData?.u;for(const k in u||{}){const t=u[k]?.value;if(t?.isCanvasTexture)old.add(t);}}}); }
export function sweep(){ for(const x of old)x.dispose(); old.clear(); }
