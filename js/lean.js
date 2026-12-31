// Fewer draw calls for the same picture (the processor of a phone chokes on calls, not on triangles):
// one shadow shape for a whole fighter, one for the map, equal things in one instanced call, pieces of a track with one material glued together.
// The originals stay in the scene, unseen; as soon as one of them moves, hides or changes, it is drawn by itself again.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, camera, renderer, sun, Q } from './gfx.js';
import { P } from './phys.js';
import { add } from './build.js';

let odd=0; const SH=3, depth=()=>new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}), dSkin=depth(),dInst=depth(), dull={}, dullOf=s=>dull[s]??=new THREE.MeshBasicMaterial({side:s});
// layer 3 is seen by the sun only
export function rehook(){ const sm=renderer.shadowMap,r=sm.render; sm.render=function(l,s,c){const m=c.layers.mask;c.layers.enable(SH);try{if(!Q.thrift||Q.fast||!sun.shadow.map||(odd^=1))r.call(sm,l,s,c);}finally{c.layers.mask=m;}}; }
rehook();
const plain=m=>!m.alphaTest&&!m.alphaMap&&!m.transparent&&!m.customDepthMaterial&&m.visible!==false;
const m1=new THREE.Matrix4(),v1=new THREE.Vector3();

// ---- fighters
const skins=new Map();
export function shadowOf(f,B,key){ const sk=B.mesh.skeleton;if(!sk)return;const L=[];B.rig.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||!m.castShadow||Array.isArray(m.material)||!plain(m.material)||m.isSkinnedMesh&&m.skeleton!==sk||m.customDepthMaterial||m.morphTargetInfluences)return;for(let q=m;q&&q!==B.rig;q=q.parent)if(!q.visible)return;L.push(m);});if(L.length<2)return;
  let g=skins.get(key);if(!g){ const inv=B.rig.matrixWorld.clone().invert();let n=0,ni=0;for(const m of L){n+=m.geometry.attributes.position.count;ni+=m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count;}
    const Pp=new Float32Array(n*3),I=new Uint8Array(n*4),Wt=new Float32Array(n*4),X=n>65535?new Uint32Array(ni):new Uint16Array(ni);let o=0,x=0;
    for(const m of L){const a=m.geometry.attributes,p=a.position,sI=a.skinIndex,sW=a.skinWeight;let b=-1;if(m.isSkinnedMesh)m1.copy(m.bindMatrix);else{for(let q=m;q&&b<0;q=q.parent)b=sk.bones.indexOf(q);m1.multiplyMatrices(inv,m.matrixWorld);if(b<0)return;}
      for(let i=0;i<p.count;i++){v1.fromBufferAttribute(p,i).applyMatrix4(m1).toArray(Pp,(o+i)*3);const k=(o+i)*4;if(b<0)for(let j=0;j<4;j++){I[k+j]=sI.getComponent(i,j);Wt[k+j]=sW.getComponent(i,j);}else{I[k]=b;Wt[k]=1;}}
      const G=m.geometry.index,c=G?G.count:p.count;for(let i=0;i<c;i++)X[x+i]=o+(G?G.getX(i):i);x+=c;o+=p.count;}
    g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(Pp,3));g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(Wt,4));g.setIndex(new THREE.BufferAttribute(X,1));skins.set(key,g); }
  for(const m of L)m.castShadow=false;const s=new THREE.SkinnedMesh(g,dullOf(THREE.FrontSide));s.customDepthMaterial=dSkin;s.frustumCulled=false;s.castShadow=true;s.userData.flat=1;s.layers.set(SH);B.rig.add(s);s.updateMatrixWorld(true);s.bind(sk,new THREE.Matrix4());return s; }

// ---- the map
let S=[],B=[]; // sources that are watched; instanced batches
const E16=m=>Float32Array.from(m.elements), moved=(a,b)=>{for(let i=12;i<15;i++)if(Math.abs(a[i]-b[i])>1e-4)return true;for(let i=0;i<11;i++)if(Math.abs(a[i]-b[i])>1e-4)return true;return false;};
const shown=m=>{for(let q=m;q;q=q.parent){if(!q.visible)return false;if(q===scene)return true;}return false;};
function off(s){ s.dead=1;const x=s.big.geometry.index;x.array.fill(0,s.i0,s.i0+s.n);x.needsUpdate=true;if(s.sh)s.m.castShadow=true;else{s.m.layers.mask=s.mask;little(s.m);} }
const geoKey=g=>Object.keys(g.attributes).sort().map(k=>{const a=g.attributes[k];return k+a.itemSize+a.array.constructor.name[0]+(a.normalized?1:0)+(a.isInterleavedBufferAttribute?'i':'');}).join();
const indexed=g=>{if(!g.index){const n=g.attributes.position.count,x=new Uint32Array(n);for(let i=0;i<n;i++)x[i]=i;g.setIndex(new THREE.BufferAttribute(x,1));}return g;};
function glue(L,make,sh,budget){ // L: meshes of one kind; near ones go together
  L.forEach(m=>{const b=(m.geometry.boundingSphere||(m.geometry.computeBoundingSphere(),m.geometry.boundingSphere));v1.copy(b.center).applyMatrix4(m.matrixWorld);m.userData.ang=Math.atan2(v1.z,v1.x);});L.sort((a,b)=>a.userData.ang-b.userData.ang);
  let part=[],n=0;const flush=()=>{if(part.length>1){const gs=part.map(m=>{let g=new THREE.BufferGeometry();const a=m.geometry.attributes;for(const k in a)if(!sh||k==='position')g.setAttribute(k,a[k].clone());if(m.geometry.index)g.setIndex(m.geometry.index.clone());indexed(g).applyMatrix4(m.matrixWorld);if(m.matrixWorld.determinant()<0){const x=g.index.array;for(let i=0;i<x.length;i+=3){const t=x[i];x[i]=x[i+1];x[i+1]=t;}}return g;}),big=mergeGeometries(gs);if(big){const M=make(big,part[0]);add(M);M.updateMatrixWorld(true);let i0=0;part.forEach((m,i)=>{const c=gs[i].index.count;S.push({m,big:M,i0,n:c,e:E16(m.matrixWorld),mat:m.material,g:m.geometry,mask:m.layers.mask,sh});i0+=c;if(sh)m.castShadow=false;else m.layers.mask=0;});}}part=[];n=0;};
  for(const m of L){const c=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3;if(n+c>budget)flush();part.push(m);n+=c;}flush(); }
// own: things that move for sure (fighters, cars)
export function slim(root,own=[]){ S=[];B=[];scene.updateMatrixWorld(true);const no=new Set();for(const r of own)r?.traverse(q=>no.add(q));for(const p of P.props)p.mesh.traverse(q=>no.add(q));
  const A=new Map(),C=new Map(),put=(M,k,m)=>M.has(k)?M.get(k).push(m):M.set(k,[m]);
  root.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||m.isBatchedMesh||no.has(m)||Array.isArray(m.material)||m.material.isShaderMaterial&&!m.material.lights||!shown(m)||m.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender||m.geometry.morphAttributes.position||m.geometry.drawRange.count!==Infinity||m.geometry.attributes.position.isInterleavedBufferAttribute||m.renderOrder)return;const t=m.material;
    if(m.castShadow&&plain(t)&&!m.customDepthMaterial)put(C,t.shadowSide??t.side,m);
    // a shader that paints by the position in the object itself would paint a glued piece differently
    const w=t.userData.rec?.x;if(!t.transparent&&(t.onBeforeCompile===THREE.Material.prototype.onBeforeCompile||w?.world&&!w.vert||m.matrixWorld.equals(ID)))put(A,t.uuid+m.receiveShadow+m.layers.mask+geoKey(m.geometry),m);});
  for(const [side,L] of C)if(L.length>2)glue(L,g=>{const s=new THREE.Mesh(g,dullOf(+side));s.castShadow=true;s.layers.set(SH);return s;},true,24000);
  for(const L of A.values())if(L.length>1)glue(L,(g,m)=>{const s=new THREE.Mesh(g,m.material);s.receiveShadow=m.receiveShadow;s.layers.mask=m.layers.mask;return s;},false,16000);
  // one shadow shader for each kind of thing: a shared one would be looked up again at every change
  // a see-through thing with two sides is drawn twice and its shader is looked up twice: once is enough
  scene.traverse(m=>{for(const t of m.isMesh?[].concat(m.material):[])if(t.transparent&&t.side===THREE.DoubleSide)t.forceSinglePass=true;if(m.isMesh&&m.castShadow&&!m.customDepthMaterial&&!Array.isArray(m.material)&&plain(m.material)&&(m.isSkinnedMesh||m.isInstancedMesh)&&!(m.isSkinnedMesh&&m.isInstancedMesh)&&!m.geometry.morphAttributes.position)m.customDepthMaterial=m.isSkinnedMesh?dSkin:dInst;});
  // loose things: chairs, bottles, tyres
  const K=new Map();for(const o of P.props)o.mesh.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&!m.isSkinnedMesh&&!Array.isArray(m.material)&&!m.material.transparent&&shown(m))put(K,m.geometry.uuid+m.material.uuid+m.castShadow+m.receiveShadow+m.layers.mask,m);});
  for(const L of K.values()){if(L.length<3)continue;const f=L[0],I=new THREE.InstancedMesh(f.geometry,twin(f.material),L.length);I.castShadow=f.castShadow;I.receiveShadow=f.receiveShadow;I.layers.mask=f.layers.mask;I.frustumCulled=false;I.instanceMatrix.setUsage(THREE.DynamicDrawUsage);if(plain(f.material))I.customDepthMaterial=dInst;L.forEach((m,i)=>I.setMatrixAt(i,m.matrixWorld));add(I);B.push({I,L:L.map((m,i)=>({m,i,e:E16(m.matrixWorld),mask:m.layers.mask,mat:m.material}))});for(const m of L)m.layers.mask=0;}
  small(root,no); }
// the same material for the instanced call: sharing one would switch its shader back and forth
const twins=new WeakMap(),twin=m=>{if(m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile)return m;let c=twins.get(m);if(!c)twins.set(m,c=m.clone());return c;};
const ID=new THREE.Matrix4(),NO=new THREE.Matrix4().makeScale(0,0,0);
// little things of the map far away: the same rule. Each one is looked at every tenth frame
let T=[],tk=0; const minPx=()=>Q.thrift?3.2:Q.level==='low'?2.2:1;
function small(root,no){ T=[];root.traverse(m=>{if(!no.has(m))little(m);}); }
function little(m){ if(!m.isMesh||m.userData.flat||!(m.layers.mask&1)||!m.frustumCulled)return;let s;if(m.isInstancedMesh){m.computeBoundingSphere();s=m.boundingSphere;}else{const g=m.geometry;g.boundingSphere||g.computeBoundingSphere();s=g.boundingSphere;}m.getWorldScale(v1);const r=s.radius*Math.max(v1.x,v1.y,v1.z);if(r<7)T.push({m,r,c:s.center.clone(),mir:!!(m.layers.mask&4)}); }
function thinMap(){ const k=renderer.domElement.height/2/Math.tan(camera.fov*Math.PI/360)/camera.zoom,min=minPx(),n=Math.ceil(T.length/10);for(let i=0;i<n;i++){const s=T[tk++%T.length],m=s.m;if(m.layers.mask===0||m.layers.mask===1<<SH)continue;const px=s.r*k/Math.max(.5,v1.copy(s.c).applyMatrix4(m.matrixWorld).distanceTo(camera.position)-s.r);if(px<min)m.layers.disable(0);else m.layers.enable(0);if(s.mir){if(px<min*3)m.layers.disable(2);else m.layers.enable(2);}} }
// after the matrices of the frame are ready, before anything is drawn
let k=0; scene.onBeforeRender=(r,s,cam)=>{ if(cam!==camera)return;
  for(const s of S)if(!s.dead&&(moved(s.m.matrixWorld.elements,s.e)||s.m.material!==s.mat||s.m.geometry!==s.g||!s.m.visible||s.m.parent&&!s.m.parent.visible||!s.m.parent))off(s);
  // hidden high up in the tree: looked at now and then
  if(S.length)for(let i=0;i<6;i++){const s=S[k++%S.length];if(!s.dead&&!shown(s.m))off(s);}
  if(T.length)thinMap();
  for(const b of B){let ch=false;for(const o of b.L){if(o.dead)continue;const w=o.m.matrixWorld;if(!shown(o.m)||o.m.material!==o.mat){o.dead=1;o.m.layers.mask=o.mask;b.I.setMatrixAt(o.i,NO);ch=true;}else if(moved(w.elements,o.e)){o.e.set(w.elements);b.I.setMatrixAt(o.i,w);ch=true;}}if(ch)b.I.instanceMatrix.needsUpdate=true;} };
export const leanInfo=()=>({glued:S.length,back:S.filter(s=>s.dead).length,batches:B.length,loose:B.reduce((a,b)=>a+b.L.length,0),why:S.filter(s=>s.dead).slice(0,12).map(s=>(s.sh?'sh ':'')+(s.m.name||s.m.parent?.name||'')+s.m.matrixWorld.elements.slice(12,15).map(x=>x.toFixed(1))+' was '+[...s.e.slice(12,15)].map(x=>x.toFixed(1))+' v'+s.m.visible+(s.m.material!==s.mat?' mat':'')+(s.m.geometry!==s.g?' geo':'')+(s.m.parent?'':' gone'))});
export const leanOff=()=>{S=[];B=[];T=[];};
// parts of a far fighter that are smaller than a couple of real pixels are not drawn (its shadow stays whole)
let tn=0; const v2=new THREE.Vector3();
export function thin(f){ if((++tn+f.id*3)%5)return;const L=f.parts,h=renderer.domElement.height;if(!L)return;if(!f.pr){f.pr=L.map(m=>{const g=m.geometry;g.boundingSphere||g.computeBoundingSphere();m.getWorldScale(v2);return m.isMesh&&!m.isInstancedMesh?g.boundingSphere.radius*Math.max(v2.x,v2.y,v2.z):9;});}
  if(f.far)f.far.visible=f.cp.distanceTo(camera.position)<60;
  const px=h/2/Math.tan(camera.fov*Math.PI/360)/camera.zoom/Math.max(.3,f.cp.distanceTo(camera.position)),min=minPx();for(let i=0;i<L.length;i++){const m=L[i];if(m.layers.mask&8)continue;if(f.pr[i]*px<min)m.layers.disable(0);else m.layers.enable(0);} }
