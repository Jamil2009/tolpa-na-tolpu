// Small things that make a shot feel real: shells and magazines that fall, marks of bullets, hand grenades, ammo boxes, hands at work while reloading.
import * as THREE from 'three';
import { scene, Q } from './gfx.js';
import { W } from './world.js';
import { V, rnd, clamp, lerp, smooth } from './util.js';
import { P, G, cast, castN, prop } from './phys.js';
import { buildWeapon, buildAmmo } from './models.js';
import { play } from './audio.js';
import { emit, wave } from './fx.js';

// ---- shells: a fixed number of pieces, the oldest one is taken again
const N=72,KIND={brass:[.011,.046,'#d9a441'],big:[.013,.062,'#d9a441'],red:[.020,.066,'#c43526'],mag:[.034,.17,'#1c1f25']},pool=[],O=new THREE.Object3D(),c1=new THREE.Color();let shells=null,next=0,live=0,tink=0;
export function casing(p,side,kind='brass',up=2.6){ if(!shells){shells=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,8),new THREE.MeshStandardMaterial({roughness:.3,metalness:.75}),N);shells.frustumCulled=false;for(let i=0;i<N;i++){pool.push({t:0,p:V(),v:V(),r:V(),w:V(),s:V()});shells.setColorAt(i,c1.set('#fff'));}O.scale.setScalar(0);O.updateMatrix();for(let i=0;i<N;i++)shells.setMatrixAt(i,O.matrix);}
  if(shells.parent!==scene)scene.add(shells);const i=next;next=(next+1)%N;const k=KIND[kind],o=pool[i];o.t=kind==='mag'?7:4.5;o.kind=kind;o.hit=0;o.p.copy(p);o.v.copy(side).multiplyScalar(rnd(1.4,2.5)).add(t.set(rnd(-.4,.4),rnd(up*.8,up*1.2),rnd(-.4,.4)));o.r.set(rnd(6),rnd(6),rnd(6));o.w.set(rnd(-16,16),rnd(-9,9),rnd(-16,16));o.s.set(k[0],k[1],k[0]);if(kind==='mag'){o.s.set(.028,.17,.045);o.v.multiplyScalar(.35);o.w.multiplyScalar(.3);}
  const h=cast({x:p.x,y:p.y,z:p.z},{x:0,y:-1,z:0},4,G.STATIC);o.fl=h?p.y-h.timeOfImpact:-99;shells.setColorAt(i,c1.set(k[2]));shells.instanceColor.needsUpdate=true;live=5; }
const t=V();
export function updateGuns(dt){ if(shells&&live>0){let any=0;tink-=dt;for(let i=0;i<N;i++){const o=pool[i];if(o.t<=0)continue;any=1;o.t-=dt;if(o.t<=0){O.scale.setScalar(0);O.updateMatrix();shells.setMatrixAt(i,O.matrix);continue;}
      if(!o.rest){}const lie=o.p.y<=o.fl+o.s.x+.002&&Math.abs(o.v.y)<.7;if(!lie){o.v.y-=15*dt;o.p.addScaledVector(o.v,dt);o.r.addScaledVector(o.w,dt);if(o.p.y<o.fl+o.s.x&&o.v.y<0){o.p.y=o.fl+o.s.x;o.v.y*=-.36;o.v.x*=.55;o.v.z*=.55;o.w.multiplyScalar(.5);o.r.x=Math.PI/2;o.r.z=0;o.w.x=o.w.z=0;if(!o.hit++&&tink<=0){tink=.05;play(o.kind==='mag'?'metal':'tink',o.p,o.kind==='mag'?1.6:o.kind==='red'?.7:1);}}}
      O.position.copy(o.p);O.rotation.set(o.r.x,o.r.y,o.r.z);O.scale.copy(o.s).multiplyScalar(Math.min(1,o.t*2));O.updateMatrix();shells.setMatrixAt(i,O.matrix);}live=any?5:0;shells.instanceMatrix.needsUpdate=true;}
  if(marks&&mk.dirty){marks.instanceMatrix.needsUpdate=true;mk.dirty=0;} }

// ---- marks of bullets on walls and floors
const MN=90,mk={i:0,dirty:0};let marks=null;const up=V(0,0,1),q=new THREE.Quaternion();
function markTex(){ const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(8,7,6,1)');g.addColorStop(.22,'rgba(14,12,10,.95)');g.addColorStop(.32,'rgba(150,140,126,.75)');g.addColorStop(.55,'rgba(110,100,90,.35)');g.addColorStop(1,'rgba(90,80,70,0)');x.fillStyle=g;x.fillRect(0,0,64,64);x.strokeStyle='rgba(20,16,12,.7)';for(let i=0;i<7;i++){const a=i*.9+Math.random()*.5,r=14+Math.random()*13;x.lineWidth=1+Math.random();x.beginPath();x.moveTo(32+Math.cos(a)*7,32+Math.sin(a)*7);x.lineTo(32+Math.cos(a+.2)*r,32+Math.sin(a+.2)*r);x.stroke();}return new THREE.CanvasTexture(c); }
export function bulletMark(p,n,s=.13){ if(!marks){marks=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:markTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),MN);marks.frustumCulled=false;marks.count=0;marks.renderOrder=2;}
  if(marks.parent!==scene)scene.add(marks);O.position.copy(p).addScaledVector(n,.012);q.setFromUnitVectors(up,t.copy(n));O.quaternion.copy(q);O.rotateZ(rnd(6.28));O.scale.setScalar(s*rnd(.8,1.25));O.updateMatrix();marks.setMatrixAt(mk.i,O.matrix);mk.i=(mk.i+1)%MN;marks.count=Math.min(MN,Math.max(marks.count,mk.i||MN));mk.dirty=1; }
export function clearGuns(){ marks?.removeFromParent();shells?.removeFromParent();if(marks){marks.count=0;mk.i=0;}for(const o of pool)o.t=0;if(shells){O.scale.setScalar(0);O.updateMatrix();for(let i=0;i<N;i++)shells.setMatrixAt(i,O.matrix);shells.instanceMatrix.needsUpdate=true;}live=0; }

// ---- a hand grenade on its way: a prop with a fuse; the owner of the room counts the seconds
export function liveNade(p,v,by){ const o=new THREE.Group(),g=buildWeapon('grenade');g.position.y=-.02;o.add(g);const L=new THREE.Mesh(new THREE.SphereGeometry(.026,8,6),new THREE.MeshBasicMaterial({color:new THREE.Color(4,.5,.3)}));L.position.y=.13;o.add(L);o.position.copy(p);scene.add(o);
  const it=prop(o,{t:'cyl',h:.09,r:.08},3,{ccd:true,bounce:.35,data:{nade:1,fuse:NADE.fuse,lamp:L,by,snd:'metal'}});if(v){it.body.setLinvel(v,true);it.body.setAngvel({x:rnd(-9,9),y:rnd(-9,9),z:rnd(-9,9)},true);}it.col.setFriction(.9);return it; }
export const buildNades=()=>{const g=new THREE.Group();g.add(buildWeapon('grenade'),buildAmmo());return g;};
export const NADE={fuse:1.7,speed:15};
export function nadeTick(o,dt,explode){ o.fuse-=dt;const b=Math.sin(o.fuse*(o.fuse<.7?46:22))>0;if(b!==o.bl){o.bl=b;o.lamp.visible=b;if(b){play('beep',o.cp,o.fuse<.7?1.5:1.1);if(explode){const fl=cast(o.cp,{x:0,y:-1,z:0},3,G.STATIC);if(fl)wave(o.cp.clone().setY(o.cp.y-fl.timeOfImpact+.06),{r:o.fuse<.7?4.2:2.2,c:'#ff3a2a',life:.34,w:.10});}}}if(Math.random()<dt*24)emit({p:o.cp,k:'smoke',c:'#cfcfcf',v:.3,s:.10,grow:2,life:.45,al:.35});if(explode&&o.fuse<=0)explode(o); }
export function dropAmmo(p){ if(!W.sync&&(W.client||P.props.filter(o=>o.ammo).length>4))return;const o=buildAmmo();o.position.copy(p);scene.add(o);const it=prop(o,{t:'box',h:[.17,.11,.12]},4,{bounce:.2,data:{ammo:1,born:W.t,snd:'metal'}});it.body.setLinvel({x:rnd(-1,1),y:3,z:rnd(-1,1)},true);it.body.setAngvel({x:0,y:rnd(-4,4),z:0},true);return it; }

// ---- the left hand while reloading. p 0..1 of the whole thing, or of one shell
export function reloadPose(o,f,T){ const w=f.w,id=f.wid,tot=w.one||w.reload,p=clamp(1-f.rel/tot);
  if(id==='shotgun'){ // shell after shell from the belt into the gun
    o.wd.set(-.18,.42,.88).normalize();const a=smooth(0,.35,p),b=smooth(.45,.8,p);o.hl.set(lerp(.10,.20,a*(1-b)),lerp(.60,.34,a*(1-b)),lerp(.42,.10,a*(1-b)));o.hr.z-=.03*Math.sin(p*3.14);return;}
  if(id==='revolver'){ // the drum out, the shells down, new ones in, closed with a jerk of the wrist
    const up=smooth(0,.12,p)*(1-smooth(.18,.30,p)),dn=smooth(.22,.34,p)*(1-smooth(.84,.94,p));o.hr.set(-.11,.70+.05*up,.32);o.wd.set(-.25-.5*dn,.15+1.4*up-.25*dn,1).normalize();const k=(p*7.5)%1,ins=smooth(.34,.4,p)*(1-smooth(.80,.86,p));o.hl.set(.05+.12*ins*Math.sin(k*3.14),.66-.26*ins*Math.sin(k*3.14),.40-.22*ins*Math.sin(k*3.14));if(p>.88)o.wd.x-=.9*Math.sin((p-.88)/.12*3.14);return;}
  // the magazine: down, the new one from the belt, in, and the bolt
  const long=id!=='pistol',a=smooth(.05,.25,p),b=smooth(.42,.62,p),c=smooth(.72,.80,p)*(1-smooth(.88,.97,p)),hit=smooth(.60,.64,p)*(1-smooth(.64,.74,p));o.wd.set(-.22*(1-c),.35*(1-c)+.10,.9).normalize();o.hr.y+=.035*hit;const dn=a*(1-b);
  o.hl.set(lerp(.04,.20,dn),lerp(.60,.28,dn)+.05*hit,lerp(long?.44:.34,.04,dn));if(c>0){o.hl.lerp(t.set(.04,.76,.22),c);o.hl.z-=.10*smooth(.80,.88,p);} }
// the bolt after every shot of the sniper rifle, the pump of the shotgun
export function boltPose(o,f){ const w=f.w;if(!w.bolt||!(f.rate>0)||f.rel>0)return;const p=1-f.rate/(w.rate*(f.ai?1.9:1)),a=smooth(.30,.42,p)*(1-smooth(.74,.86,p)),b=smooth(.44,.54,p)*(1-smooth(.60,.70,p));
  if(f.wid==='shotgun'){o.hl.z-=.15*b;return;}o.hl.lerp(t.set(.05,.80,.16-.12*b),a);o.wd.x+=.12*a;o.wd.normalize(); }
