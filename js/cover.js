// Covers for the shooting rule: walls to hide behind that fall apart piece by piece. The owner of the room counts the damage, the others are told.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { P, G, cast, box } from './phys.js';
import { scene, proc, Q } from './gfx.js';
import { wall, at } from './build.js';
import { W } from './world.js';
import { V, seeded, rnd, clamp } from './util.js';
import { COVER } from './data.js';
import { shatter } from './hazards.js';
import { FX } from './fx.js';
import { play } from './audio.js';

const DN={x:0,y:-1,z:0},O=new THREE.Object3D(),cc=new THREE.Color(),t=V(),t2=V();
let L=[],I={},H=new Map();
// ---- how the pieces of every kind lie: [x,y,z, width,height,depth, turn]
const rows=(nx,ny,sx,sy,d,o={})=>{const a=[];for(let y=0;y<ny;y++){const odd=o.shift&&y%2,n=nx-(odd?1:0);for(let x=0;x<n;x++)a.push([(x-(n-1)/2)*sx,(y+.5)*sy,0,sx*(o.gx||.97),sy*(o.gy||.99),d*(1-(o.thin||0)*y),0]);}return a;};
const LOOK={
  bag:   { geo:()=>new RoundedBoxGeometry(1,1,1,Q.dens<.5?1:2,.32), at:rows(4,3,.60,.28,.52,{shift:1,gx:1.02,gy:1.12,thin:.08}), c:['#a8946a','#9a8660','#b5a078','#8f7c58'], mat:()=>proc('sack','float w=sin(p.x*190.+p.y*40.)*sin(p.y*210.)*.5+.5;float f=fbm(p*3.);col=diffuseColor.rgb*(.62+.55*f)*(.86+.14*w);rough=.95;bump=.006*w+.02*f;',{world:true}), snd:'land', s:[.20,.12,.16] },
  crate: { geo:()=>new THREE.BoxGeometry(1,1,1), at:rows(2,2,.92,.86,.90), c:['#b08250','#9c7044','#c09058'], mat:()=>proc('crate2','vec2 u=abs(vU-.5);vec3 a=abs(vO);float fr=step(.40,max(u.x,u.y)),pl=smoothstep(.06,.0,abs(fract(vU.y*5.)-.5)-.44+.0),d=step(abs(vU.x-vU.y),.085)*(1.-fr);float g=fbm(vec3(vU.x*3.,vU.y*26.,floor(vU.y*5.)*3.+dot(vO,vec3(1.,2.,3.))));col=diffuseColor.rgb*(.55+.65*g);col*=mix(.80,1.12,max(fr,d));float gap=smoothstep(.47,.5,abs(fract(vU.y*5.)-.5))*(1.-max(fr,d));col*=1.-.75*gap;rough=.82;bump=.03*max(fr,d)-.02*gap;vec2 nl=abs(u-.455);if(max(nl.x,nl.y)<.012){col=vec3(.25);metal=.8;rough=.4;}',{world:true,vdecl:'varying vec2 vU;varying vec3 vO;',fdecl:'varying vec2 vU;varying vec3 vO;',vert:'vU=uv;vO=normal;'}), snd:'wood', s:[.55,.05,.12] },
  stone: { geo:()=>new RoundedBoxGeometry(1,1,1,2,.06), at:rows(3,2,.76,.42,.50,{shift:1,gx:.98}), c:['#c9c6bd','#b3b0a6','#dad6cc'], mat:()=>wall('rock_wall_08',.45,{key:'cv',extra:'col*=diffuseColor.rgb*1.15;'}), snd:'heavy', s:[.22,.16,.18] },
  slab:  { geo:()=>new RoundedBoxGeometry(1,1,1,2,.05), at:rows(3,4,.62,.44,.52,{shift:1,gx:.98}), c:['#c9c6bd','#b3b0a6','#d4d0c4'], mat:()=>wall('castle_brick_07',.40,{key:'cv',extra:'col*=diffuseColor.rgb*1.2;'}), snd:'heavy', s:[.24,.16,.2] },
  log:   { geo:()=>new THREE.CylinderGeometry(.5,.5,1,14).rotateZ(Math.PI/2), at:[[0,.16,-.17,2.4,.33,.33],[.05,.16,.17,2.3,.33,.33],[-.06,.44,0,2.35,.33,.33],[.08,.70,.03,2.1,.30,.30]], c:['#b99a78','#a58665','#c7a888'], mat:()=>wall('bark_brown_02',.7,{key:'cv',extra:'col*=diffuseColor.rgb*1.5;'}), snd:'wood', s:[.5,.09,.1] },
  plate: { geo:()=>new RoundedBoxGeometry(1,1,1,2,.05), at:rows(3,1,.78,.84,.34,{gx:.98}), c:['#8d97a8','#7c8698','#9aa4b4'], mat:()=>proc('barrier','float e=step(abs(vL.y-.22),.045)*step(.40,abs(vL.z)+.0);float s=step(.5,fract((p.x+p.z+p.y)*2.4));float low=step(vL.y,-.16)*step(-.34,vL.y);col=diffuseColor.rgb*(.42+.25*fbm(p*5.));col=mix(col,mix(vec3(.02),vec3(.95,.66,.05),s),low*.9);rough=.34;metal=.75;if(low>.5){metal=.1;rough=.5;}glow=vec3(.12,1.6,2.0)*e;',{world:true,vdecl:'varying vec3 vL;',fdecl:'varying vec3 vL;',vert:'vL=position;'}), snd:'metal', s:[.34,.04,.2] },
  metal: { geo:()=>new RoundedBoxGeometry(1,1,1,2,.04), at:rows(2,2,.94,.86,.86), c:['#c7ccd6','#aab1bf','#b9a27c'], mat:()=>wall('metal_plate',.55,{key:'cv',metal:.7,extra:'col*=diffuseColor.rgb*.9;'}), snd:'metal', s:[.4,.04,.3] },
  brick: { geo:()=>new RoundedBoxGeometry(1,1,1,1,.03), at:rows(3,5,.60,.34,.42,{shift:1,gx:.99}), c:['#ffffff','#e6d8d0','#f4e8e0'], mat:()=>wall('red_brick_03',.55,{key:'cv',extra:'col*=diffuseColor.rgb*1.1;'}), snd:'heavy', s:[.2,.12,.14] },
  choco: { geo:()=>new RoundedBoxGeometry(1,1,1,3,.12), at:rows(4,2,.56,.42,.50,{gx:.98}), c:['#6b3a1c','#7a4422','#5d3016'], mat:()=>proc('choc','float f=fbm(p*4.);col=diffuseColor.rgb*(.85+.3*f);rough=.22;bump=.01*f;',{world:true}), snd:'land', s:[.2,.14,.16] },
  wafer: { geo:()=>new RoundedBoxGeometry(1,1,1,2,.05), at:rows(2,4,.90,.43,.62,{gx:.98}), c:['#f0b765','#ff86b4','#f3c27a','#fff1dc'], mat:()=>proc('wafr','vec2 g=abs(fract(vec2(vL.x*7.+.5,vL.y*4.+.5))-.5);float w=smoothstep(.10,.0,min(g.x,g.y));col=diffuseColor.rgb*(1.-.22*w);rough=.6;bump=-.012*w;',{world:true,vdecl:'varying vec3 vL;',fdecl:'varying vec3 vL;',vert:'vL=position;'}), snd:'wood', s:[.3,.08,.2] },
};
for(const k in LOOK){const a=LOOK[k].at;LOOK[k].w=Math.max(...a.map(p=>Math.abs(p[0])+p[3]/2))*2;LOOK[k].d=Math.max(...a.map(p=>Math.abs(p[2])+p[5]/2))*2;a.sort((p,q)=>p[1]-q[1]||Math.abs(p[0])-Math.abs(q[0]));}
const topOf=(c,n)=>{let h=0;for(let i=0;i<n;i++)h=Math.max(h,c.k.at[i][1]+c.k.at[i][4]/2);return h;};
const count=c=>c.hp<=0?0:Math.max(1,Math.ceil(c.hp/c.max*c.k.at.length));

// ---- free places: flat ground, nothing near, not on the spots where people appear
const down=(x,y,z)=>{const h=cast({x,y:y+1.4,z},DN,3,G.STATIC|G.PROP);return h?y+1.4-h.timeOfImpact:null;};
function free(x,y,z,ry,w,d){ const c=Math.cos(ry),s=Math.sin(ry);for(const [a,b] of [[0,0],[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]]){const px=a*(w/2+.45),pz=b*(d/2+.55),X=x+px*c+pz*s,Z=z-px*s+pz*c;const q=down(X,y,Z);if(q===null||Math.abs(q-y)>.16)return false;if(W.inside&&!W.inside(X,Z,.8))return false;}
  for(const h of [.35,1.0,1.7])for(let i=0;i<12;i++){const a=i*Math.PI/6;if(cast({x,y:y+h,z},{x:Math.cos(a),y:0,z:Math.sin(a)},w/2+.95,G.STATIC|G.PROP))return false;}return true; }
export function buildCovers(map,id){ clearCovers();const [low,tall]=COVER.map[id]||COVER.map.yard,R=seeded(4711),all=[...map.foe,...map.ally,...map.items].filter(p=>p[2]===undefined||Math.abs(p[2])<.4);P.world.step();
  const X=all.map(p=>p[0]),Z=all.map(p=>p[1]),x0=Math.min(...X),x1=Math.max(...X),z0=Math.min(...Z)-1,z1=Math.max(...Z)-3,tl=W.tiles?W.tiles.filter(t=>t.y===0&&t.rg>0):null;let n=0;
  for(let i=0;i<900&&L.length<COVER.n;i++){let x=x0+(x1-x0)*R(),z=z0+(z1-z0)*R(),ry=(R()-.5)*.9+(R()<.22?Math.PI/2:0),tile=null;if(tl&&L.length>=8)break;const k=L.length%5<3?low:tall,K=LOOK[k];if(tl){tile=tl[R()*tl.length|0];x=tile.x+(R()-.5)*.8;z=tile.z+(R()-.5)*.8;ry=(R()-.5)*1.2+(R()<.3?1.57:0);}
    const y=tl?0:down(x,at(x,z),z);if(y===null||Math.abs(y-at(x,z))>.3)continue;const near=(a,r)=>a.some(p=>Math.hypot(p[0]-x,p[1]-z)<r);if(near(map.foe,tl?1.7:2.6)||near(map.ally,tl?1.7:2.6)||near(map.items,tl?1.1:1.7)||L.some(c=>c.tile&&c.tile===tile||Math.hypot(c.p.x-x,c.p.z-z)<(i<600?5:3.8))||!tl&&W.nav?.some(q=>Math.abs(q.p.y-y)<1&&Math.hypot(q.p.x-x,q.p.z-z)<1.3))continue;
    if(!tl&&!free(x,y,z,ry,K.w,K.d))continue;const hp=COVER.hp[k];L.push({i:n++,kind:k,k:K,p:V(x,y,z),ry,w:K.w,d:K.d,q:new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry),hp,max:hp,low:k===low,tile,shown:-1,sh:0}); }
  for(const k of [low,tall]){const m=L.filter(c=>c.kind===k);if(!m.length)continue;const K=LOOK[k],M=new THREE.InstancedMesh(K.geo(),K.mat(),m.length*K.at.length);M.castShadow=M.receiveShadow=true;M.frustumCulled=false;m.forEach((c,j)=>{c.o=j*K.at.length;c.M=M;K.at.forEach((p,i)=>M.setColorAt(c.o+i,cc.set(K.c[(i*7+j*3)%K.c.length])));});I[k]=M;scene.add(M);}
  for(const c of L)put(c);W.covers=L;P.world.step(); }
export function clearCovers(){ for(const k in I){I[k].removeFromParent();I[k].geometry.dispose();I[k].material.dispose();I[k].dispose();}I={};L=[];H.clear();W.covers=null; }
// the picture and the solid part follow the health
function put(c){ const n=c.off?0:count(c);if(n===c.shown)return;const K=c.k;K.at.forEach((p,i)=>{const j=c.o+i;if(i<n){const r=seeded(c.i*31+i);O.position.set(p[0]+(r()-.5)*.03,p[1],p[2]+(r()-.5)*.04).applyQuaternion(c.q).add(c.p);O.rotation.set(0,c.ry+(r()-.5)*.07,0);O.scale.set(p[3],p[4],p[5]);}else O.scale.setScalar(1e-5);O.updateMatrix();c.M.setMatrixAt(j,O.matrix);});c.M.instanceMatrix.needsUpdate=true;
  const h=n?topOf(c,n):0;if(h!==c.h){if(c.col){H.delete(c.col.handle);P.world.removeCollider(c.col,false);c.col=null;}if(h>.05){c.col=box(c.p.x,c.p.y+h/2,c.p.z,c.w/2,h/2,c.d/2,c.q);H.set(c.col.handle,c);}c.h=h;}c.shown=n; }
export function setCover(i,hp,quiet){ const c=L[i];if(!c)return;const a=c.shown;c.hp=clamp(hp,0,c.max);put(c);if(quiet||c.shown>=a)return;
  const K=c.k;for(let j=c.shown;j<a;j++){const p=K.at[j];t.set(p[0],p[1],p[2]).applyQuaternion(c.q).add(c.p);shatter(t,{n:c.shown?3:2,c:K.c,s:K.s,v:3.4});}play(K.snd,c.p,c.shown?1.1:.7);if(!c.shown){play('heavy',c.p,.8);FX.dust(c.p,1.8,W.dust);}else FX.dust(t,.5,W.dust); }
// a bullet, a blow or a blast. Returns the cover that was hit
export const coverAt=h=>H.get(h);
export function hurtCover(c,dmg){ if(!c||W.client||c.off||c.hp<=0)return;const n=c.shown;setCover(c.i,c.hp-dmg);if(c.shown!==n)W.net&&W.on.cover?.(c.i,Math.round(c.hp)); }
export function blastCovers(p){ for(const c of L){const q=t2.copy(c.p).setY(c.p.y+.4).distanceTo(p);if(q<4.4)hurtCover(c,COVER.blast*(1-q/6.5));} }
export function smashCovers(f,r,dmg){ for(const c of L){if(c.hp<=0||c.off||Math.abs(c.p.y-f.gy)>1)continue;const e=edge(c,f.cp,t2);const x=e.x-f.cp.x,z=e.z-f.cp.z,q=Math.hypot(x,z);if(q<r&&(x*Math.sin(f.yaw)+z*Math.cos(f.yaw))/(q||1)>.3){hurtCover(c,dmg);return c;}}return null; }
export function mendCovers(tell){ for(const c of L)if(c.hp<c.max){setCover(c.i,c.max,true);if(!c.off)FX.dust(c.p,1.2,W.dust);if(tell)W.on.cover?.(c.i,c.max);} }
export const coverState=()=>L.filter(c=>c.hp<c.max).map(c=>[c.i,Math.round(c.hp)]);
// covers on tiles go down with them and come back
export function tickCovers(){ for(const c of L)if(c.tile){const off=c.tile.s>=2;if(off!==!!c.off){c.off=off;c.shown=-1;if(!off)c.hp=c.max;put(c);}} }
// ---- questions of the bots
const loc=(c,p)=>{const x=p.x-c.p.x,z=p.z-c.p.z,s=Math.sin(c.ry),k=Math.cos(c.ry);return [x*k-z*s,x*s+z*k];},wor=(c,a,b,o)=>{const s=Math.sin(c.ry),k=Math.cos(c.ry);return o.set(c.p.x+a*k+b*s,c.p.y,c.p.z-a*s+b*k);};
function edge(c,p,o){ const [a,b]=loc(c,p);return wor(c,clamp(a,-c.w/2,c.w/2),clamp(b,-c.d/2,c.d/2),o); }
export const solidCover=c=>c.hp>0&&!c.off&&c.h>.6;
// the point behind the cover as seen from q; side moves it to the edge, to look out
export function behind(c,q,o,side=0){ const [a,b]=loc(c,q),s=b>0?-1:1;return Math.abs(b)*c.w<Math.abs(a)*c.d*.6?wor(c,(a>0?-1:1)*(c.w/2+.55),side*(c.d/2+.5),o):wor(c,side?side*(c.w/2+.42):clamp(-a*.10,-c.w*.25,c.w*.25),s*(c.d/2+.55),o); }
// the corner to go round on the way from a to b
export function around(c,a,b,o){ let bs=1e9;const w=c.w/2+.62,d=c.d/2+.62,[ax,az]=loc(c,a);for(const [i,j] of [[1,1],[1,-1],[-1,1],[-1,-1]]){wor(c,i*w,j*d,t);const near=Math.hypot(t.x-a.x,t.z-a.z),cross=(ax>0?1:-1)!==i&&(az>0?1:-1)!==j||Math.abs(ax)<c.w/2&&(az>0?1:-1)!==j||Math.abs(az)<c.d/2&&(ax>0?1:-1)!==i;const s=near+Math.hypot(t.x-b.x,t.z-b.z)+(cross?30:0)+(near<.35?40:0);if(s<bs){bs=s;o.copy(t);}}return o; }
// is somebody close behind a low cover (then he bends down while reloading)
export function lowNear(p,gy){ for(const c of L)if(c.hp>0&&!c.off&&c.h>.5&&c.h<1.2&&Math.abs(c.p.y-gy)<.5){const e=edge(c,p,t2);if(Math.hypot(e.x-p.x,e.z-p.z)<.95)return true;}return false; }
