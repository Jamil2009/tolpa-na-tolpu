// Shaders ahead of time: assets/heat.json holds a short description of every material of every map (tools/heat.cjs writes it).
// While somebody reads the menu, the video card builds the shaders of the chosen map, so the first fight opens at once.
import * as THREE from 'three';
import { renderer, camera, scene, post, proc } from './gfx.js';
import { grab } from './util.js';
import { early, texNames } from './models.js';
export { texNames };
let D=null,load=null; const done=new Set(),kept=[];
const TX=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','bumpMap'],PR=['side','transparent','alphaTest','vertexColors','flatShading','clearcoat','sheen','transmission','iridescence','anisotropy','premultipliedAlpha','fog','blending','depthWrite','toneMapped','dithering'];
const DEF={side:0,transparent:false,alphaTest:0,vertexColors:false,flatShading:false,clearcoat:0,sheen:0,transmission:0,iridescence:0,anisotropy:0,premultipliedAlpha:false,fog:true,blending:1,depthWrite:true,toneMapped:true,dithering:false};
const px={}; const tex=(cs,ch)=>px[cs+ch]??=(()=>{const t=new THREE.DataTexture(new Uint8Array(4),1,1);t.colorSpace=cs;t.channel=ch;t.needsUpdate=true;return t;})();
// what to remember about one object
export function recipe(o,m){ const g=o.geometry,r=m.userData.rec; if(!r&&Object.hasOwn(m,'onBeforeCompile'))return null;
  if(!/^Mesh(Standard|Physical|Basic|Lambert)Material$/.test(m.type))return null;
  const x={t:m.type,p:{},x:{},o:[o.isInstancedMesh?1:0,o.instanceColor?1:0,o.isSkinnedMesh?1:0,o.receiveShadow?1:0,o.isBatchedMesh?1:0],a:Object.entries(g.attributes).filter(([k])=>/^(uv\d?|color|tangent|normal)$/.test(k)).map(([k,a])=>[k,a.itemSize])};
  if(x.o[4])return null;for(const k of PR)if(m[k]!==undefined&&m[k]!==DEF[k])x.p[k]=m[k];for(const k of TX)if(m[k])x.x[k]=[m[k].colorSpace,m[k].channel];
  if(r){x.r={k:r.key,b:r.body,x:r.x,u:{}};for(const k in m.userData.u){const v=m.userData.u[k].value;x.r.u[k]=v.isTexture?'t':v.isMatrix4?'m':v.isColor?'c':v.isVector4?4:v.isVector3?3:v.isVector2?2:0;}}
  return x; }
const VAL={t:()=>tex('',0),m:()=>new THREE.Matrix4(),c:()=>new THREE.Color(),4:()=>new THREE.Vector4(),3:()=>new THREE.Vector3(),2:()=>new THREE.Vector2(),0:()=>0};
function make(x){ const p={...x.p}; for(const k in x.x)p[k]=tex(...x.x[k]); let m;
  if(x.r)m=proc(x.r.k,x.r.b,{...x.r.x,...p},Object.fromEntries(Object.entries(x.r.u).map(([k,v])=>[k,{value:VAL[v]()}]))); else m=new THREE[x.t](p);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3)); for(const [k,n] of x.a)g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(3*n),n));
  const [ins,ic,sk,rs]=x.o; let o; if(ins){o=new THREE.InstancedMesh(g,m,1);if(ic)o.setColorAt(0,new THREE.Color());}
  else if(sk){g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(12),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Float32Array(12),4));o=new THREE.SkinnedMesh(g,m);const b=new THREE.Bone();o.add(b);o.bind(new THREE.Skeleton([b]));}
  else o=new THREE.Mesh(g,m); o.receiveShadow=!!rs; o.frustumCulled=false; return o; }
export const heatData=()=>load??=grab('assets/heat.json').then(r=>r.json()).then(j=>D=j).catch(()=>{D={all:[]};});
// the next few shaders of the map; false when nothing is left
export function heat(id,n=2){ const L=D?.[id]; if(!L)return false; const S=[]; for(const i of L){if(done.has(i))continue;done.add(i);S.push(i);if(S.length>=n)break;} if(!S.length)return false;
  const g=new THREE.Group(),rt=renderer.getRenderTarget(); for(const i of S)try{g.add(make(D.all[i]));}catch{} renderer.setRenderTarget(post.main); try{renderer.compile(g,camera,scene);}catch{} renderer.setRenderTarget(rt); kept.push(g); return true; }
// pictures: one or two a time go to the video card, those of the map and those of the fighters already built
let want=null,wid='';
export function heatPics(id,root){ if(!D)return true; if(wid!==id){wid=id;want=null;} want??=(D?.tx?.[id]||[]).map(x=>early(id,x)); let left=false; const go=t=>{ if(!t?.isTexture||t.isRenderTargetTexture||t.isDataTexture)return 0; if(!t.image){left=true;return 0;} if(renderer.properties.get(t).__webglTexture)return 0; try{renderer.initTexture(t);}catch{} return 1; };
  for(const t of want)if(go(t))return true; const X=new Set(); root?.traverse(o=>{for(const m of [].concat(o.material||[]))for(const t of [...TX.map(k=>m[k]),...Object.values(m.userData?.u||{}).map(u=>u?.value)])if(t?.isTexture)X.add(t);}); for(const t of X)if(go(t))return true; return left; }
// the real map holds its shaders now, the samples may go
export function cool(){ for(const g of kept)g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}}); kept.length=0; done.clear(); want=null; }
