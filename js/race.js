// The race: how a car drives and flies, the rivals, bonuses, abilities of the friends, the camera and the online part.
import * as THREE from 'three';
import { scene, camera, render, time, post, wx, Q, governor, followSun, warm, prepare } from './gfx.js';
import { P, G, GR, RAPIER, castN, snapshotProps, drawProps } from './phys.js';
import { W } from './world.js';
import { FIGHTERS } from './data.js';
import { V, rnd, pick, clamp, lerp, damp, seeded } from './util.js';
import { I, poll, took, reset as resetInput } from './input.js';
import { emit, FX, wave, say, puddle, puddles, Ribbon, shake, screen, updateFx, clearFx, primeLights } from './fx.js';
import { play, listen, music, engine } from './audio.js';
import { kit, MAT, PRIM, texturesReady } from './models.js';
import { begin, finish, tickMap } from './build.js';
import { CARS, PAINTS, carOf, buildCar, carReady, hoodOf } from './cars.js';
import { buildTrack, trackDef } from './track.js';
import { TRACKS } from './tracks.js';
import { M, clearWorld, heroDef, plainDef } from './game.js';
import { N, startNet, endNet, announce } from './net.js';
import { slim, thin } from './lean.js';
import { mapRoot } from './build.js';
import { record, recOff, begin as beginRp, advance as rpGo, put as rpPut, back as rpBack, shoot } from './raceplay.js';
import { mirror, mirrorOn, rainOn, rainMove, headlights, racingLine, speedPlan, guideOn, guideMove, mark, marksOn, wxOff, beamsOn, beamsMove, linesOn, linesMove } from './wx.js';
const {S,T,Cy,RB,Co}=PRIM, PI=Math.PI, YU=V(0,1,0), DN={x:0,y:-1,z:0}, H=1/60, sgn=Math.sign;

export const RLV=['Новичок','Дворовый','Местный','Гонщик','Легенда'];
export const RMODES=[['race','Гонка','Восемь машин, три круга, один победитель'],['gp','Гран-при','Все трассы подряд, очки складываются'],['ko','На вылет','Кто последний, когда выйдет время, тот вылетает'],['time','На время','Только ты, трасса и твой призрак']];
export const ITEMS={ pepper:['Острый перец','#ff3b1f'], pepper3:['Три перца','#ff3b1f'], peel:['Арбузная корка','#38b058'], barrel:['Бочка','#ff7a1a'], pigeon:['Почтовый голубь','#9fb4d8'], bubble:['Пузырь','#4fd8ff'], flash:['Молния','#ffe14a'], star:['Золотой баран','#ffc21a'], sauce:['Соус на лобовое','#ff5a7a'] };
export const RAB={ fartjump:['Реактивный старт','Прыжок с ускорением, а позади остаётся облако. Кто въехал, тот тормозит.'], slime:['Скользкий след','Две секунды за машиной тянется слизь. Шины на ней не держат.'], stink:['Аура подмышек','Все, кто рядом, теряют скорость.'], ram:['Режим барана','Две секунды сносишь всех на пути.'], ghost:['Призрак','Проезжаешь сквозь машины, ловушки и обочину.'], dash:['Аниме-рывок','Мгновенный бросок вперёд по дороге.'], flash:['Блеск лысины','Все впереди слепнут на пару секунд.'], fringe:['Чёлка-лассо','Цепляешь того, кто впереди, и меняешься с ним скоростью.'] };
const ABCD={fartjump:15,slime:14,stink:13,ram:17,ghost:16,dash:14,flash:17,fringe:15};
export const PTS=[15,12,10,8,7,6,5,4];
export const R={ on:false,cars:[],me:null,o:null,cfg:null,state:'',t:0,T0:4.2,ui:{},drops:[],shots:[],oid:0,koT:0,look:0 };
const t1=V(),t2=V(),t3=V(),t4=V(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),m4=new THREE.Matrix4();
let rng=Math.random, eng=null, eng2=null, acc=0;
const setPl=(a,b)=>b?a:b;

// ---- one car with everything that happens to it
class Racer{
  constructor(i,g,o){ const def=g.human&&g.human!==N.me&&g.human!=='me'?plainDef(g.hero,g.name):{...heroDef(g.hero),...(g.name?{name:g.name}:{})},c=carOf(g.car),st=c.st;Object.assign(this,{i,g,def,c,name:def.name,human:g.human||null,bot:!g.human,mine:false,rem:false});
    this.car=buildCar(g.car,g.color,def);this.car.root.traverse(m=>{if(m.isMesh){m.castShadow=m===this.car.body||m.isSkinnedMesh;}});scene.add(this.car.root);
    this.top=24.6+st[0]*1.0;this.acc=9.5+st[1]*1.25;this.grip=29.5+st[2]*1.2;this.stop=26+st[2]*.7;this.mass=.55+st[3]*.13;this.offK=.40+st[4]*.055;
    /* which wheels pull, how the air presses the car down, how soft it sits */ this.awd=/^(r34|g63|veyron|cent|gemera)$/.test(c.id);this.aero=.00009+st[2]*.000011+(c.price>=900?.00005:0);this.soft={g63:2.1,vaz:1.7,chal:1.45,cls:1.2}[c.id]||1.3-st[2]*.065;this.yawK=15.2-c.kg/400;this.wsp=0;const gn=c.eng[2]===3?1:c.id==='vaz'?4:c.st[0]<7?6:7;this.gs=Array.from({length:gn},(_,i)=>this.top*(gn===1?1.05:.23+.80*Math.pow(i/(gn-1),.94)));this.gn=0;this.rpm=c.eng[0];this.shT=0;this.shD=c.id==='vaz'?.26:c.price<600?.17:.09;
    this.p=V();this.pp=V();this.f=V(0,0,1);this.up=V(0,1,0);this.vel=V();this.q=new THREE.Quaternion();this.pq=new THREE.Quaternion();this.near={i:-1};this.c0={st:0,gas:0,br:0,dr:false,ni:false};
    Object.assign(this,{st:0,gr:true,airT:0,over:0,use:0,cor:0,corN:0,wy:0,brk:0,pit:0,piv:0,rol:0,rov:0,boost:0,boostK:0,nitro:.25,spin:0,spinA:0,shrink:0,star:0,ram:0,ghost:0,bubble:0,blind:0,slow:0,ice:0,inv:0,dash:0,slip:0,coins:0,item:null,n:0,roll:0,abCd:g.human?4:rnd(9,17),abMax:ABCD[def.ability]||15,trick:0,trA:0,prog:0,s:0,fin:0,out:false,rank:i+1,stuck:0,ax:0,az:0,vf:0,sq:0,sqv:0,line:rnd(-.5,.5),lineT:0,useT:0,safe:0,nb:[],wrong:0,lk:0,skid:0,best:0,lapT:0,lap:0,dft:0,style:g.human?1:rnd(),dDir:0,dT:0,dOut:0,scr:0,sl:0});
    const L=o.L-6-i*4.2,lat=(i%2?1:-1)*o.w[0]*.42;o.pt(L,lat,0,this.p);this.s=L;this.safe=L;this.prog=L-o.L;this.f.copy(o.dir(L));this.up.copy(o.up[(L/o.st|0)%o.n]);this.basis();this.pp.copy(this.p);this.pq.copy(this.q);
    const d=RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.p.x,this.p.y+.5,this.p.z);this.body=P.world.createRigidBody(d);P.world.createCollider(RAPIER.ColliderDesc.cuboid(.72,.42,1.28).setFriction(.2).setCollisionGroups(GR.fighter),this.body); }
  basis(){ t3.copy(this.up).cross(this.f).normalize();t4.copy(this.f).cross(t3).normalize();m4.makeBasis(t3,t4,this.f);this.q.setFromRotationMatrix(m4); }
  get rt(){ return t1.copy(this.f).cross(this.up).normalize(); }
  get safeNow(){ return this.star>0||this.ram>0||this.ghost>0||this.inv>0||this.dash>0||this.fin>0; }
  give(t,k=.42){ if(t>this.boost||k>this.boostK){this.boost=Math.max(this.boost,t);this.boostK=Math.max(k,this.boost>0?this.boostK:0);}if(this===R.me){screen.rad=Math.max(screen.rad,.55);buzz(18);} }
  dispose(){ this.car.dispose();this.tag?.removeFromParent();this.shield?.removeFromParent();this.gone=true;if(this.body){P.world.removeRigidBody(this.body);this.body=null;} }
}
const buzz=t=>R.ui.buzz?.(t), mineCar=r=>!r.rem;
const near=(r)=>{const q=R.o.near(r.p,r.near.i,r.near);let d=q.s-r.s;const L=R.o.L;if(d>L/2)d-=L;if(d<-L/2)d+=L;if(Math.abs(d)<70)r.prog+=d;r.s=q.s;return q;};
export const distTo=(a,b)=>b.prog-a.prog;

// ---- driving
function drive(r,dt){ const o=R.o,c=r.c0;let q=near(r);r.pp.copy(r.p);r.pq.copy(r.q);const go=R.state==='go',me=r===R.me;
  for(const k of ['boost','spin','shrink','star','ram','ghost','bubble','blind','slow','ice','inv','dash','abCd'])if(r[k]>0)r[k]=Math.max(0,r[k]-dt);
  let st=clamp(c.st,-1,1),gas=c.gas,br=c.br,dr=c.dr;if(!go||r.spin>0){st=0;gas=0;dr=false;br=go?0:1;}
  r.st+=(st-r.st)*damp(me?11:8,dt);const rt=t2.copy(r.f).cross(r.up).normalize();let vf=r.vel.dot(r.f),vr=r.vel.dot(rt),vu=r.vel.dot(r.up);const v0=vf;
  const mag=q.fl.mag||q.fl.near,off=!mag&&r.gr&&Math.abs(q.lat)>q.hw+1.0;r.off=off;
  let top=r.top*(1+.012*Math.min(10,r.coins))*(r.k||1),ac=r.acc;if(off&&!(r.boost>0||r.star>0||r.ghost>0||r.ram>0))top*=r.offK;r.burn=c.ni&&r.nitro>0&&gas>0&&r.spin<=0&&go;
  if(r.burn){top*=1.24;ac=Math.max(ac,24);r.nitro=Math.max(0,r.nitro-dt*.42);}if(r.boost>0){top*=1+r.boostK;ac=46;}else r.boostK=0;if(r.star>0||r.ram>0){top*=1.2;ac=Math.max(ac,32);}if(r.shrink>0)top*=.62;if(r.slow>0)top*=.55;
  // the tyres: grip is shared between turning, braking and pulling away; rain and grass take a part of it, speed presses the car to the road
  const on=r.gr||mag,wetK=(wx.rain?.88:1)*(R.o.def.mu||1),mu=(r.ice>0?.28:off&&!(r.ghost>0||r.star>0)?.56+r.c.st[4]*.03:wetK)*(mag?1.7:1),G2=r.grip*mu*(1+Math.min(1600,vf*vf)*r.aero);
  // the gearbox: every gear pulls up to its own speed, a shift takes a moment
  { const e=r.c.eng,g=r.gs,x=Math.abs(vf)/g[r.gn];if(r.shT>0)r.shT-=dt;else if(x>.965&&r.gn<g.length-1&&gas>0){r.gn++;r.shT=r.shD;r.shN=1;}else if(r.gn>0&&Math.abs(vf)<g[r.gn-1]*.70){r.gn--;if(vf>5)r.shN=-1;}
    const y=clamp(Math.abs(vf)/g[r.gn]),spinUp=r.gn===0&&gas>.5&&vf<6?.45*(1-vf/6):0,free=go?0:c.gas*(.62+.10*Math.sin(W.t*17));r.rpm=lerp(r.rpm,lerp(e[0],e[1],Math.max(y*.98,spinUp,free)),damp(r.shT>0?9:22,dt));r.tq=r.shT>0?.18:(.80+.34*Math.sin(Math.PI*clamp(.15+y*.72)))*(1.18-.20*r.gn/Math.max(1,g.length-1)); }
  if(r.dash>0){const d=o.dir(r.s);r.f.lerp(d,.35).normalize();vf=Math.max(vf,72);vr*=.6;}
  else if(on){ if(gas>0||r.boost>0){/* only the driven wheels pull, and what the corner takes is not left for them */ const ask=ac*r.tq*Math.max(.05,1-(Math.max(0,vf)/top)**2)*(r.boost>0?1/r.tq:gas),hold=r.boost>0?99:G2*(r.awd?.68:.52)*(wx.rain?.86:1)*Math.sqrt(1-Math.min(.6,r.use*r.use*.55));r.wsp=lerp(r.wsp,clamp((ask/hold-1)*2.2),damp(8,dt));const push=ask>hold?hold*(1-.10*r.wsp):ask;if(vf<top)vf+=push*dt;}else r.wsp=0,vf*=Math.exp(-(.32+.10*(r.gn<2?1:0))*dt);if(vf>top)vf-=(vf-top)*(off?2.6:1.2)*dt;if(br>0&&!(r.boost>0)){if(vf>.6)vf=Math.max(0,vf-r.stop*Math.min(1,mu*1.04)*br*dt);else if(go)vf=Math.max(-8,vf-14*br*dt);else vf*=Math.exp(-6*dt);}if(r.spin>0)vf*=Math.exp(-1.6*dt);if(!mag)vf-=r.f.y*9*dt; }
  r.scr=sgn(r.scr)*Math.max(0,Math.abs(r.scr)-dt);r.brk=br>0&&vf>1?br:0;const press=dr&&!r.wasDr;r.wasDr=dr;
  // steering: a full turn of the wheel asks for a little more than the tyres have. More speed, wider arc
  const v2=Math.abs(vf)+.01,share=Math.sqrt(1-Math.min(.55,(r.brk*.62)**2+(gas>.9&&vf<9?.12:0))),/* weight: the nose bites under the brakes and goes light under power */ nose=1+.10*clamp(-r.az)*(r.brk>.95?.4:1)-.06*clamp(r.az),lim=G2*share*nose*(1-.06*clamp(r.over))/v2,want=r.st*vf*Math.min(.24,1.13*r.grip/(v2*v2+1));let w=on?clamp(want,-lim,lim):r.st*.5*(vf<0?-1:1);if(r.shrink>0)w*=1.1;if(on&&vf>7&&gas>0&&!r.awd)w*=1+.05*r.wsp*(wx.rain?2:1);
  // the slide: the handbrake lets the back of the car go, the wheel then holds the angle. Into the turn: deeper and tighter, against it: straighter and wider
  const can=go&&on&&!mag&&!off&&vf>10&&r.spin<=0&&r.dash<=0;
  if(!r.dDir&&can&&dr&&Math.abs(st)>.3&&vf>12){r.dDir=sgn(st);r.dT=0;r.dOut=0;r.sqv-=.6;if(me){play('whoosh',null,.75);buzz(15);}}
  if(r.dDir){const into=st*r.dDir;r.dT+=dt;r.dOut=into<(dr?-.5:.08)?r.dOut+dt*(into<-.35?2.2:1):Math.max(0,r.dOut-dt*2);if(!can||r.dOut>.34||vf<9){if(me&&r.dT>.6&&go&&on&&r.spin<=0)R.ui.slide?.(r.dT,r.dSum||0);r.dDir=0;r.dSum=0;}}
  r.dft=lerp(r.dft,r.dDir?1:0,damp(r.dDir?9:5.5,dt));
  if(r.dft>.02){ const d=r.dDir||r.dLast||1,into=clamp(st*d,-1,1),be=Math.atan2(-vr*d,Math.max(3,vf)),/* how far the nose is ahead of the way the car really goes */ tb=r.dDir?clamp(.40+.27*into+(dr?.12:0)-(gas>0?0:.08),.10,.78):0,turn=d*lim*(.66+.44*into),ws=turn+d*clamp((tb-be)*4.6,-2.2,1.9);if(r.dDir)r.dLast=r.dDir;w=lerp(w,ws,r.dft);r.sl=be;
    if(r.dDir){r.nitro=Math.min(1,r.nitro+dt*(.07+.30*clamp(be/.6)));r.dSum=(r.dSum||0)+Math.max(0,be)*vf*dt;} }else r.sl=0;
  r.over=on?clamp((Math.abs(want)/lim-.93)*4)*clamp((v2-7)/6):0;r.over=Math.max(r.over,r.dft*clamp(r.sl/.35));r.use=on?Math.abs(w)*v2/(r.grip*wetK):0;r.wy=lerp(r.wy,w,damp(on?r.yawK*(1-.35*r.dft):2.6,dt));w=r.wy;r.w=w;if(on&&r.use>.5)vf-=(r.use-.5)*(r.dft>.3?3.2:6.5)*dt*sgn(vf);
  // a clean fast corner fills the nitro
  if(go&&on&&!off&&r.use>.66&&vf>13){r.cor+=dt;r.nitro=Math.min(1,r.nitro+dt*.13);}else if(r.cor>0&&r.use<.42){if(r.cor>1.05&&!r.dirty&&r.spin<=0){r.corN++;r.nitro=Math.min(1,r.nitro+.05);if(me){R.stats.clean++;R.ui.clean?.(r.corN);}}r.cor=0;r.dirty=0;}if(off||r.spin>0){r.dirty=1;r.corN=0;}
  r.f.multiplyScalar(Math.cos(w*dt)).addScaledVector(rt,Math.sin(w*dt)).normalize();
  { const R2=t3.copy(r.f).cross(r.up).normalize(),sp=Math.hypot(vf,vr),a=vf*Math.cos(w*dt)+vr*Math.sin(w*dt),b=vr*Math.cos(w*dt)-vf*Math.sin(w*dt),gp=on?(r.ice>0?1.0:off?6:(11.5+r.c.st[2]*.4)*wetK):.5;{/* a sliding tyre pulls with all it has and not more */ const full=b*(1-Math.exp(-gp*dt)),cap=G2*(.82+.30*r.dft)*dt;vr=b-(r.dft>.02?lerp(full,clamp(full,-cap,cap),r.dft):full);}vf=a;if(sp>1&&on&&vf>0)vf=lerp(vf,Math.sqrt(Math.max(0,sp*sp-vr*vr)),.85+.11*r.dft);
    if(!on)vu-=29*dt;r.vel.copy(r.f).multiplyScalar(vf).addScaledVector(R2,vr);r.vel.addScaledVector(r.up,on?Math.max(0,vu):vu); }
  if(!on){ /* gravity pulls straight down whatever the tilt */ const e=29*dt;r.vel.addScaledVector(r.up,e);r.vel.y-=e; }
  r.p.addScaledVector(r.vel,dt);
  // the ground under the wheels
  q=near(r);const was=r.gr;let hit=0;
  if(mag){const j=(q.i+1)%o.n,k=clamp((q.s-q.i*o.st)/o.st),n=t3.copy(o.up[q.i]).lerp(o.up[k<0?(q.i+o.n-1)%o.n:j],Math.abs(k)).normalize();if(q.h<(r.gr?1.6:.05)){r.p.addScaledVector(n,-q.h);hit=1;const vn=r.vel.dot(n);r.vel.addScaledVector(n,-vn);r.up.lerp(n,damp(26,dt)).normalize();}else r.vel.addScaledVector(n,-29*dt);}
  else{ const h=castN({x:r.p.x,y:r.p.y+1.3,z:r.p.z},DN,1.3+(r.gr?.42:.03),G.STATIC);if(h&&h.normal.y>.45){const d=1.3-h.timeOfImpact,n=t3.set(h.normal.x,h.normal.y,h.normal.z),vn=r.vel.dot(n);if(d>-.42&&!(vn>6&&!r.gr)){r.p.y+=d;hit=1;if(vn<0){const im=-vn;r.vel.addScaledVector(n,im);if(!was&&im>3)land(r,im);}else if(r.gr&&vn>0&&vn<4)r.vel.addScaledVector(n,-vn);r.up.lerp(n,damp(14,dt)).normalize();}}
    if(!hit)r.up.lerp(YU,damp(2.4,dt)).normalize(); }
  r.gr=!!hit;if(hit){if(!was&&r.trick&&r.spin<=0){r.trick=0;r.give(.8,.36);r.nitro=Math.min(1,r.nitro+.14);if(me){play('ready');say('ТРЮК!',r.p.clone().addScaledVector(r.up,2.4),'#ffd21e',1);R.stats.tricks++;}}r.airT=0;r.trick=0;if(!q.fl.gap&&Math.abs(q.lat)<q.hw+1)r.safe=r.s;}
  else{r.airT+=dt;if(r.airT>.14&&press&&!r.trick&&r.spin<=0){r.trick=pick([-1,1]);r.trA=0;if(me)play('whoosh',null,1.2);}if(r.airT>.3)r.nitro=Math.min(1,r.nitro+dt*.10);}
  r.f.addScaledVector(r.up,-r.f.dot(r.up)).normalize();
  // the side of a ramp is a wall
  if(!mag&&o.jumps)for(const j of o.jumps){let d=r.s-j.s0;if(d<-o.L/2)d+=o.L;if(d<0||d>j.len)continue;const e=q.lat-j.lat,t=d/j.len,top=j.h*(t*t*.55+t*.45),m=j.w/2+.75;if(Math.abs(e)<m&&q.h<top-.45){const s=sgn(e),n=o.r[q.i],v=r.vel.dot(n)*s;r.p.addScaledVector(n,s*(m-Math.abs(e)));if(v<0){r.vel.addScaledVector(n,-s*v*1.2);if(me&&v<-3){play('land',null,.8);shake.add(.12);}}}}
  // barriers
  if(q.fl.rail||q.fl.near){ const lim=q.hw+.10,e=Math.abs(q.lat)-lim;if(e>0){const s=sgn(q.lat),n=o.r[q.i],soft=e>1.4&&!q.fl.mag;r.p.addScaledVector(n,-s*(soft?Math.min(e,11*dt):e));const vl=r.vel.dot(n)*s;if(vl>0){const sp=r.vel.length(),t=o.t[q.i],al=r.f.dot(t)>-.5&&vf>-1;r.vel.addScaledVector(n,-s*vl*(1+(vl>7?.16:.04)));r.vel.multiplyScalar(1-Math.min(.16,vl*.008));if(al){/* slide along the wall, nose back to the road */ const k=sp*.52-r.vel.dot(t);if(vl>5&&k>0)r.vel.addScaledVector(t,k);r.f.addScaledVector(t,Math.min(1.6,.035+vl*.05)).normalize();}if(sp>9)r.scr=s*.14;if(me&&vl>10&&!N.on)R.stop=Math.min(.075,vl*.005);if(vl>4.5){const p=r.p.clone().addScaledVector(n,s*.8).addScaledVector(r.up,.4);emit({p,n:6,k:'spark',c:['#fff','#ffc36a'],hot:2.2,s:.12,v0:2,v:7,life:.3,g:9,add:1});if(me){play(vl>11?'metal':'land',null,.8);shake.add(Math.min(.5,vl*.028));buzz(20);}r.dirty=1;r.corN=0;}}} }
  else if(Math.abs(q.lat)>q.hw+18)respawn(r);
  // trees, lamps, parked cars
  if(!mag&&r.ghost<=0&&Math.abs(q.lat)>q.hw-1)for(const b of o.obst){const x=r.p.x-b.x,z=r.p.z-b.z,m=b.r+.8,d2=x*x+z*z;if(d2<m*m&&r.p.y<b.y+b.h){const d=Math.sqrt(d2)||.01,nx=x/d,nz=z/d,vn=r.vel.x*nx+r.vel.z*nz;r.p.x=b.x+nx*m;r.p.z=b.z+nz*m;if(vn<0){r.vel.x-=nx*vn*1.5;r.vel.z-=nz*vn*1.5;r.vel.multiplyScalar(vn<-9?.55:.85);if(vn<-8){FX.hit(r.p.clone().setY(r.p.y+.8),V(nx,0,nz),1.2);if(me){play('heavy');shake.add(.5);buzz(60);}else play('heavy',r.p);}}}}
  // fell down
  if(!mag&&(q.h<-7&&(q.fl.air||q.fl.gap||r.p.y<(W.killY??-60)+2)||r.p.y<(W.killY??-90))){if(me){R.stats.falls++;play('splat',null,.8);}respawn(r);}
  r.vf=r.vel.dot(r.f);r.az=lerp(r.az,clamp((r.vf-v0)/dt/28,-1,1),damp(10,dt));r.ax=lerp(r.ax,clamp(w*r.vf/32,-1.2,1.2),damp(10,dt));
  if(go&&!r.fin&&Math.abs(r.vf)<2.5&&r.spin<=0&&(r.bot||gas>.5)){r.stuck+=dt;if(r.stuck>(r.bot?2:2.6))respawn(r);}else if(Math.abs(r.vf)>=2.5||!go)r.stuck=0;
  r.wrong=go&&r.vf>4&&r.f.dot(o.t[q.i])<-.35?r.wrong+dt:0;
  r.basis(); }
function land(r,im){ r.sqv-=Math.min(9,im*.8);FX.dust(r.p,clamp(im/9,.4,1.3),W.dust);if(r===R.me){play('land',null,clamp(im/12,.5,1.4));shake.add(Math.min(.45,im*.025));buzz(25);}else play('land',r.p,.7); }
export function respawn(r){ const o=R.o;let s=r.safe-3;{ /* too little road left for a run-up: carry the car over the gap */ let g=-1;for(let d=0;d<64;d+=o.st){const e=o.fl[(((s+d)/o.st|0)%o.n+o.n)%o.n].gap;if(e)g=d;else if(g>=0)break;}if(g>=0)s+=g+7; }const i=((s/o.st|0)%o.n+o.n)%o.n;o.pt(s,clamp(r.near.lat||0,-2,2),1.2,r.p);r.near.i=i;const L=o.L;let d=s-r.s;d-=Math.round(d/L)*L;r.prog+=d;r.s=((s%L)+L)%L;r.up.copy(o.up[i]);r.f.copy(o.t[i]);r.vel.copy(r.f).multiplyScalar(11);r.pp.copy(r.p);r.basis();r.pq.copy(r.q);Object.assign(r,{gr:false,airT:0,spin:0,dDir:0,dft:0,trick:0,inv:2,stuck:0,boost:0,nb:[],camCut:1,gn:1,corN:0});FX.poof(r.p.clone().setY(r.p.y+.6)); }

const twist=(r,k)=>{k=clamp(k,-.22,.22);const x=r.f.x,z=r.f.z,c=Math.cos(k),s=Math.sin(k);r.f.x=x*c+z*s;r.f.z=z*c-x*s;};
// ---- cars push each other
function bumps(){ const L=R.cars;for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const a=L[i],b=L[j];if(a.out||b.out||a.rem&&b.rem||a.ghost>0||b.ghost>0||Math.abs(a.p.y-b.p.y)>2.2)continue;const dx=a.p.x-b.p.x,dz=a.p.z-b.p.z;if(dx*dx+dz*dz>11)continue;let best=9,nx=0,nz=0,cu=0,cv=0;for(const u of [-.68,.68])for(const v of [-.68,.68]){const x=dx+a.f.x*u-b.f.x*v,z=dz+a.f.z*u-b.f.z*v,d=Math.hypot(x,z);if(d<best){best=d;cu=u;cv=v;nx=x/(d||1);nz=z/(d||1);}}const m=(a.shrink>0?.5:.80)+(b.shrink>0?.5:.80);if(best>=m)continue;
    const A=a.star>0||a.ram>0,B=b.star>0||b.ram>0;if(A!==B){const h=A?b:a,k=A?a:b;if(mineCar(h)&&!h.safeNow){hurt(h,'ram',k);const s=A?-1:1;h.vel.x+=nx*s*13;h.vel.z+=nz*s*13;}continue;}
    const e=m-best,ma=a.mass*(a.bubble>0?1.6:1),mb=b.mass*(b.bubble>0?1.6:1),wa=a.rem?0:b.rem?1:mb/(ma+mb),wb=b.rem?0:a.rem?1:ma/(ma+mb);a.p.x+=nx*e*wa;a.p.z+=nz*e*wa;b.p.x-=nx*e*wb;b.p.z-=nz*e*wb;const rv=(a.vel.x-b.vel.x)*nx+(a.vel.z-b.vel.z)*nz;if(rv<0){const J=-rv*1.35+1.2;a.vel.x+=nx*J*wa;a.vel.z+=nz*J*wa;b.vel.x-=nx*J*wb;b.vel.z-=nz*J*wb;/* a blow behind or in front of the middle turns the car */ if(!a.rem)twist(a,cu*(a.f.z*nx-a.f.x*nz)*J*wa*.050);if(!b.rem)twist(b,-cv*(b.f.z*nx-b.f.x*nz)*J*wb*.050);if(rv<-3.5&&(a===R.me||b===R.me)){play('metal',null,.9);shake.add(Math.min(.35,-rv*.03));buzz(25);FX.hit(a.p.clone().lerp(b.p,.5).setY(a.p.y+.6),null,.7);}}} }

// ---- trouble
export function hurt(r,how,by,id,net){ if(!net){if(r.safeNow&&how!=='water'||r.out)return false;if(r.bubble>0){r.bubble=0;r.inv=.9;tellAll('pop',r.i,id||0);pop(r);return true;}tellAll('hit',r.i,how,by?.i??-1,id||0);}
  const me=r===R.me,p=r.p.clone().addScaledVector(r.up,.8),fly=how==='barrel'||how==='pigeon'||how==='big'||how==='ram';
  if(!r.rem){if(how==='slow'||how==='gas'){r.slow=1.6;r.inv=1;}else if(how==='slime'){r.ice=1.1;r.slow=.7;r.inv=1;r.vel.addScaledVector(r.rt,rnd(-5,5));}else{r.spin=fly?1.25:.95;r.vel.multiplyScalar(fly?.25:.45);if(fly){r.vel.y+=8.5;r.gr=false;r.p.y+=.1;}r.inv=r.spin+1.4;r.coins=Math.max(0,r.coins-3);r.boost=0;}if(me){shake.add(.6);screen.hurt=.5;buzz(90);R.stats.hits++;}}
  if(r.car.driver)r.car.driver.panic=1.2;
  if(how==='gas'||how==='slow'){emit({p,n:8,k:'smoke',c:['#8fae3a','#6f8f2a'],s:.8,grow:2,life:.9,al:.6,v:2});play('fart',r.p,1.2);if(me)play('fart',null,1.2);}else if(how==='slime'){play('splat',r.p);}else{FX.hit(p,null,fly?1.8:1.2);play(fly?'heavy':'boing',me?null:r.p);play('yelp',me?null:r.p,rnd(.9,1.2));say(pick(fly?['БА-БАХ!','ПОЛЕТЕЛ!','ОЙ-ЁЙ!']:['КРУТИТ!','УПС!','СКОЛЬЗКО!']),p,'#ff7a3d',1);if(how==='tea')emit({p,n:18,k:'drop',c:['#b03a08','#d96a1a'],s:.22,v0:2,v:7,up:4,g:16,life:.8,floor:1});}
  if(by&&by!==r&&(by===R.me||me))R.ui.feed?.(by,r,how);if(by===R.me&&by!==r){R.stats.kos++;R.me.nitro=Math.min(1,R.me.nitro+.12);R.me.car.driver&&(R.me.car.driver.cheer=1);}return true; }
function pop(r){ play('pop',r===R.me?null:r.p,.8);emit({p:r.p.clone().addScaledVector(r.up,.8),n:16,k:'bubble',c:'#bfeaff',s:.3,v0:2,v:6,life:.6,grow:.4}); }

// ---- bonuses
const ODDS=[ // first place ... last place
  {peel:5,bubble:4,barrel:3,sauce:1,pepper:1},{peel:3,barrel:4,bubble:3,pepper:3,pigeon:3,sauce:2},{pepper:4,pigeon:4,barrel:3,sauce:2,pepper3:2,bubble:1,star:1},{pepper3:4,star:3,flash:2,pigeon:3,pepper:2,sauce:1}];
function roll(r){ const n=Math.max(1,R.cars.filter(c=>!c.out).length-1),k=clamp((r.rank-1)/n)*3,T2=ODDS[Math.round(clamp(k+rnd(-.4,.4),0,3))];let s=0;for(const x in T2)s+=T2[x];let a=Math.random()*s;for(const x in T2){a-=T2[x];if(a<0)return x;}return 'pepper'; }
const ahead=r=>R.cars.filter(c=>!c.out&&!c.fin&&c!==r&&c.prog>r.prog).sort((a,b)=>a.prog-b.prog)[0];
const behind=r=>R.cars.filter(c=>!c.out&&c!==r&&c.prog<r.prog).sort((a,b)=>b.prog-a.prog)[0];
const nid=()=>((N.on?[...N.me].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)&0xffff:1)*10000+(R.oid=(R.oid+1)%10000));
export function use(r){ const k=r.item;if(!k||r.spin>0||r.roll>0||r.fin||r.out)return;const s=r.s,lat=r.near.lat||0;
  if(k==='pepper3'&&--r.n>0){}else r.item=null;
  if(k==='pepper'||k==='pepper3'){r.give(1.35,.30);fx('pepper',r);tellAll('fx','pepper',r.i);}
  else if(k==='peel'){const p=r.p.clone().addScaledVector(r.f,-2.7);const a=[nid(),'peel',p.x,p.y,p.z,r.i];drop(...a);tellAll('dr',...a);}
  else if(k==='barrel'||k==='pigeon'){const t=k==='pigeon'?ahead(r):null,a=[nid(),k,s+3,lat,r.i,t?t.i:-1];shot(...a);tellAll('sh',...a);}
  else if(k==='bubble'){r.bubble=8;play('pop',r===R.me?null:r.p,.6);}
  else if(k==='star'){r.star=6;fx('star',r);tellAll('fx','star',r.i);}
  else if(k==='flash'||k==='sauce'){area(k,r);tellAll('ar',k,r.i);}
  if(r===R.me)R.stats.items++; }
// something that touches everybody in front
function area(k,by){ if(k==='flash')play('flash');else if(k==='sauce')play('splat');else if(k==='bald'){play('flash',by===R.me?null:by.p);wave(by.p.clone().setY(by.p.y+1.2),{r:9,c:'#fff',up:YU,hot:3});emit({p:by.p.clone().setY(by.p.y+1.6),n:14,k:'streak',c:'#fff',hot:3,s:1.2,v:3,life:.5,add:1});}
  for(const r of R.cars){if(r===by||r.out||r.fin||r.rem)continue;const d=r.prog-by.prog;if(k==='stink'?Math.hypot(r.p.x-by.p.x,r.p.z-by.p.z)>15:d<=0||k==='bald'&&d>70)continue;if(r.safeNow)continue;if(r.bubble>0){hurt(r,'x',by);continue;}
    if(k==='flash'){r.shrink=3.2;r.vel.multiplyScalar(.6);r.item=r.item&&Math.random()<.5?null:r.item;emit({p:r.p.clone().setY(r.p.y+1.5),n:12,k:'streak',c:['#ffe14a','#fff'],hot:3,s:.9,v:4,life:.4,add:1});if(r===R.me){screen.white=.6;shake.add(.4);buzz(70);}tellAll('fx','zap',r.i);}
    else if(k==='sauce'){r.blind=4.2;if(r===R.me)R.ui.splat?.();}else if(k==='bald'){r.blind=Math.max(r.blind,2);r.slow=.9;if(r===R.me)screen.white=.9;}else if(k==='stink')hurt(r,'gas',by);} }
export function ability(r){ if(r.abCd>0||r.spin>0||r.fin||r.out||R.state!=='go')return false;const a=r.def.ability;r.abCd=r.abMax;tellAll('ab',a,r.i);abFx(a,r);
  if(a==='fartjump'){r.give(1.1,.42);if(!r.near.fl.mag&&!r.near.fl.near){r.vel.y+=8;r.gr=false;r.p.y+=.15;}const p=r.p.clone().addScaledVector(r.f,-2);const d=[nid(),'gas',p.x,p.y,p.z,r.i];drop(...d);tellAll('dr',...d);}
  else if(a==='slime'){r.trail=2;r.trailT=0;r.give(.8,.25);}
  else if(a==='stink'){area('stink',r);tellAll('ar','stink',r.i);r.give(.6,.25);}
  else if(a==='ram')r.ram=2.4;
  else if(a==='ghost'){r.ghost=3.4;r.give(.9,.26);}
  else if(a==='dash'){r.dash=.42;}
  else if(a==='flash'){area('bald',r);tellAll('ar','bald',r.i);r.give(.6,.25);}
  else if(a==='fringe'){const t=ahead(r);if(t&&t.prog-r.prog<60){r.give(1.4,.5);if(t.rem)tellAll('pl',t.i,r.i);else pulled(t,r);}else r.give(1,.36);}
  if(r===R.me)R.stats.ab++;return true; }
function pulled(t,by){ if(t.safeNow||t.bubble>0){if(t.bubble>0)hurt(t,'x',by);return;}t.slow=1.4;t.vel.multiplyScalar(.6);if(t.car.driver)t.car.driver.panic=1;if(t===R.me){shake.add(.35);play('whip');R.ui.toast?.(`${by.name} зацепил тебя чёлкой`);} }
function abFx(a,r){ const me=r===R.me?null:r.p,p=r.p.clone().addScaledVector(r.up,.7);if(r.car.driver)r.car.driver.cheer=.9;say({fartjump:'ПРРР!',slime:'СЛИЗЬ!',stink:'ФУУУ!',ram:'БЕЕЕ!',ghost:'У-У-У!',dash:'РЫВОК!',flash:'БЛЕСК!',fringe:'ХВАТЬ!'}[a],p.clone().setY(p.y+1.6),'#ffd21e',1);
  if(a==='fartjump')play('fart',me);else if(a==='slime')play('spit',me);else if(a==='stink'){play('fart',me,1.3);wave(r.p.clone(),{r:14,c:'#a6d13a',y:r.p.y,life:.7});emit({p,n:26,k:'smoke',c:['#9fbf3a','#7f9f2a'],s:1.4,grow:2.4,life:1.3,al:.5,v0:3,v:9,flat:1});}else if(a==='ram'){play('baa',me);play('gallop',me);}else if(a==='ghost')play('ghost',me);else if(a==='dash'){play('dash',me);emit({p,n:14,k:'streak',c:['#ff4f6a','#fff'],hot:2.6,s:1.4,v:2,life:.4,add:1});if(r===R.me)screen.rad=1;}
  else if(a==='fringe'){play('whip',me);const t=ahead(r);if(t&&t.prog-r.prog<60){const b=new Ribbon('#d8c0ff',22,1.4);b.t=.4;b.a=r;b.b=t;R.ropes.push(b);}} }
function fx(k,r){ const me=r===R.me?null:r.p;if(k==='pepper')play('dash',me,.9);else if(k==='star'){play('win',me);say('ЗОЛОТОЙ БАРАН!',r.p.clone().setY(r.p.y+2.6),'#ffc21a',1.1);}else if(k==='zap')emit({p:r.p.clone().setY(r.p.y+1.2),n:10,k:'streak',c:['#ffe14a','#fff'],hot:3,s:.9,v:4,life:.4,add:1}); }

// ---- things on the road
let peelT,barT,pigT; const peelG=()=>{peelT??=kit([...[0,1,2].flatMap(i=>{const a=i/3*PI*2;return [[new THREE.SphereGeometry(.62,16,10,0,PI*.62,PI*.12,PI*.76),'#2f9a3e',0,.10,0,0,a,0,1,.62,1],[new THREE.SphereGeometry(.56,16,10,0,PI*.62,PI*.12,PI*.76),'#ff5a5f',0,.14,0,0,a,0,1,.62,1]];}),...Array.from({length:7},(_,i)=>[S(.045,6,5),'#1a1a1a',Math.cos(i*2.4)*.32,.34,Math.sin(i*2.4)*.32])],(()=>{const m=MAT.satin.clone();m.side=THREE.DoubleSide;return m;})());return peelT.clone();};
const barG=()=>(barT??=kit([[Cy(.62,.62,1.5,22),'#ff6a1a',0,0,0,0,0,PI/2],[Cy(.66,.66,.12,22),'#c9ced6',.5,0,0,0,0,PI/2],[Cy(.66,.66,.12,22),'#c9ced6',-.5,0,0,0,0,PI/2],[Cy(.5,.5,1.54,22),'#2a2d33',0,0,0,0,0,PI/2]],MAT.satin)).clone();
const pigG=()=>{pigT??=[kit([[S(.34,16,12),'#8f9bb5',0,0,0,0,0,0,.85,.85,1.5],[S(.20,14,10),'#6f8f8a',0,.30,.46],[Co(.06,.18,8),'#f0a03a',0,.28,.70,PI/2],[S(.05,8,6),'#ff5a1a',.12,.35,.56],[S(.05,8,6),'#ff5a1a',-.12,.35,.56],[RB(.36,.05,.5,.02),'#6b7690',0,.04,-.62],[RB(.34,.24,.05,.01),'#ffffff',0,-.34,.36]],MAT.matte),kit([[RB(.9,.05,.42,.02),'#a9b4cc',.45,0,0],[RB(.4,.05,.3,.02),'#6b7690',.95,0,-.03]],MAT.matte)];const g=new THREE.Group(),a=pigT[1].clone(),b=pigT[1].clone();a.position.set(.18,.12,0);b.position.set(-.18,.12,0);b.rotation.y=PI;g.add(pigT[0].clone(),a,b);g.w=[a,b];return g;};
function drop(id,k,x,y,z,by){ const p=V(x,y,z),d={id,k,p,by,t:0,r:k==='gas'?3.6:k==='slime'?1.9:1.1,life:k==='gas'?6:k==='slime'?7:45};if(k==='peel'){d.m=peelG();d.m.position.copy(p);d.m.rotation.y=rnd(6);scene.add(d.m);}else if(k==='slime')puddle(p,1.9,7,0);R.drops.push(d);if(R.drops.length>48)kill(R.drops,R.drops[0]); }
function shot(id,k,s,lat,by,tg){ const d={id,k,s,lat,by,tg,t:0,p:V(),pp:V(),life:k==='pigeon'?9:6.5,b:0};d.m=k==='pigeon'?pigG():barG();scene.add(d.m);place(d);d.pp.copy(d.p);R.shots.push(d);play(k==='pigeon'?'whoosh':'wood',d.p,.8);if(tg>=0&&R.cars[tg]===R.me)R.ui.toast?.('Сзади летит голубь! Ставь пузырь'); }
const place=d=>{const o=R.o;o.pt(d.s,d.lat,d.k==='pigeon'?1.7+Math.sin(d.t*5)*.2:.66,d.p);};
const kill=(L,d)=>{const i=L.indexOf(d);if(i>=0)L.splice(i,1);d.m?.removeFromParent();if(d.k==='barrel'&&d.p)FX.hit(d.p,null,1);};
const byObj=id=>{for(const L of [R.drops,R.shots]){const d=L.find(x=>x.id===id);if(d){kill(L,d);return;}}};
function things(dt){ const o=R.o;for(const l of [o.boxes,o.coins])for(let i=0;i<l.length;i++){const b=l[i];if(b.off>0&&b.off<1e6){b.off-=dt;if(b.off<0)b.off=0;}}
  if(R.drops.length)for(const d of [...R.drops]){d.t+=dt;if(d.t>d.life){kill(R.drops,d);continue;}if(d.k==='gas'&&Math.random()<dt*22)emit({p:t1.copy(d.p).add(t2.set(rnd(-2.4,2.4),.6,rnd(-2.4,2.4))),k:'smoke',c:['#9fbf3a','#7f9f2a'],s:1.5,grow:1.8,life:1.1,al:.45,v:.5});}
  if(R.shots.length)for(const d of [...R.shots]){d.t+=dt;d.pp.copy(d.p);const tg=d.tg>=0?R.cars[d.tg]:null;d.s+=(d.k==='pigeon'?44:47)*dt;if(tg&&!tg.out){let e=tg.s-(d.s%o.L);e-=Math.round(e/o.L)*o.L;d.lat=lerp(d.lat,tg.near.lat||0,damp(e<30?6:1.5,dt));if(e<0&&e>-30)d.s+=e*dt*4;}else{const w=o.w[((d.s/o.st|0)%o.n+o.n)%o.n]-.5;d.lat=clamp(d.lat,-w,w);}place(d);if(d.t>d.life){kill(R.shots,d);continue;}if(o.fl[((d.s/o.st|0)%o.n+o.n)%o.n].gap&&d.k==='barrel')kill(R.shots,d);}
  for(const r of R.cars){if(r.out||r.rem||r.fin)continue;const c=t3.copy(r.p).addScaledVector(r.up,.6),me=r===R.me;
    if(R.drops.length)for(const d of [...R.drops]){if(d.by===r.i&&(d.t<1.1||d.k!=='peel'))continue;if(d.p.distanceToSquared(c)<(d.r+.85)**2){if(r.star>0||r.ram>0){tellAll('rm',d.id);kill(R.drops,d);continue;}if(hurt(r,d.k==='peel'?'peel':d.k,R.cars[d.by],d.k==='peel'?d.id:0)&&d.k==='peel')kill(R.drops,d);}}
    if(R.shots.length)for(const d of [...R.shots]){if(d.by===r.i&&d.t<1.6||d.k==='pigeon'&&d.tg!==r.i)continue;if(d.p.distanceToSquared(c)<4.2){if(r.star>0||r.ram>0){tellAll('rm',d.id);kill(R.shots,d);continue;}if(hurt(r,d.k,R.cars[d.by],d.id))kill(R.shots,d);}}
    for(const h of o.haz){const d=h.p.distanceTo(c);if(d<h.r+.95&&r.ghost<=0){if(r.star>0||r.ram>0)continue;if(h.push){const n=t1.copy(c).sub(h.p).setY(0).normalize();r.vel.addScaledVector(n,9);r.vel.y+=3;r.gr=false;r.p.y+=.06;if(me){play('boing');shake.add(.3);}}else if(h.ghost){if(!(r.slow>0)&&!r.safeNow){r.slow=1.1;r.inv=1.2;play('ghost',me?null:r.p);if(me){screen.white=.35;shake.add(.3);}if(r.car.driver)r.car.driver.panic=1.4;}}else if(!r.safeNow){if(h.vr)r.vel.addScaledVector(h.vr,clamp(h.vx,-14,14));hurt(r,h.big?'big':h.tea?'tea':'spin',null);}}}
    if(!r.item&&!(r.roll>0))for(const [i,b] of o.boxes.entries())if(!b.off&&b.p.distanceToSquared(c)<3.4){b.off=4.5;tellAll('bx',i);r.roll=1.15;r.next=roll(r);emit({p:b.p,n:12,k:'puff',c:['#7fe0ff','#ff9bd8','#ffe98a'],s:.3,v0:2,v:6,life:.5});play('pick',me?null:b.p);break;}
    if(me)for(const b of o.coins)if(!b.off&&b.p.distanceToSquared(c)<3.6){b.off=9;r.coins++;R.stats.coins++;r.nitro=Math.min(1,r.nitro+.035);play('pick',null,1.3+.03*Math.min(10,r.coins));emit({p:b.p,n:6,k:'spark',c:'#ffd24a',hot:2,s:.2,v:4,life:.35,add:1});}
    if(r.roll>0){r.roll-=dt;if(r.roll<=0){r.item=r.next;r.n=r.item==='pepper3'?3:1;r.useT=rnd(1.2,4.2);if(me)play('ready');}}
    for(const b of o.boost){let e=r.s-b.s;e-=Math.round(e/o.L)*o.L;if(Math.abs(e)<b.l/2+1&&Math.abs((r.near.lat||0)-b.lat)<b.w/2+.6&&(r.near.h||0)<1){if(r.boost<.75){if(me)play('dash');}r.give(1.05,.44);}}
    if(me&&r.vf>16)for(const x of R.cars)if(x!==r&&!x.out){const dx=x.p.x-r.p.x,dy=x.p.y-r.p.y,dz=x.p.z-r.p.z,al=dx*r.f.x+dy*r.f.y+dz*r.f.z,sd=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-al*al));x.nm=Math.max(0,(x.nm||0)-dt);if(x.al>0&&al<=0&&sd<2.7&&x.nm<=0&&r.vf-x.vf>1.5){x.nm=4;r.nitro=Math.min(1,r.nitro+.08);R.stats.close++;R.ui.close?.();play('whoosh',null,1.3);}x.al=al;}
    if(r.trail>0){r.trail-=dt;r.trailT-=dt;if(r.trailT<=0&&r.gr){r.trailT=.26;const p=r.p.clone().addScaledVector(r.f,-2),d=[nid(),'slime',p.x,p.y,p.z,r.i];drop(...d);tellAll('dr',...d);}}
    // the wake of a car in front
    let sl=0;for(const x of R.cars)if(x!==r&&!x.out){const dx=x.p.x-r.p.x,dy=x.p.y-r.p.y,dz=x.p.z-r.p.z,al=dx*r.f.x+dy*r.f.y+dz*r.f.z;if(al>2.5&&al<14&&dx*dx+dy*dy+dz*dz-al*al<2.6)sl=1;}r.wake=sl;if(sl&&r.vf>17&&r.boost<=0){r.slip+=dt;if(r.slip>1.15){r.slip=0;r.give(.95,.34);if(me){play('whoosh',null,1.4);R.ui.toast?.('В хвост! Ускорение');}}}else r.slip=Math.max(0,r.slip-dt*2); } }

// ---- rivals
const SK=[.865,.925,.975,1.02,1.055];
function think(r,dt){ const o=R.o,q=r.near,c=r.c0,v=Math.max(4,r.vf),lv=R.cfg.lv,L=o.L;if(q.i<0)return;
  r.lineT-=dt;if(r.lineT<0){r.lineT=rnd(2,5);r.line=rnd(-.62,.62);}
  const ix=d=>(((q.i+d/o.st|0)%o.n)+o.n)%o.n,la=6+v*.40,w=q.hw-1.1;let kM=0;for(let d=2;d<v*1.1;d+=4)kM=Math.max(kM,o.lk[ix(d)]);
  let lat=clamp(o.line[ix(la)]+r.line*w*.55*(1-clamp(kM*22)),-w,w);
  if(!r.item)for(const b of o.boxes){let e=b.s-r.s;e-=Math.round(e/L)*L;if(!b.off&&e>5&&e<34&&Math.abs(b.lat-(q.lat||0))<4.5){lat=b.lat;break;}}
  for(const b of o.boost){let e=b.s-r.s;e-=Math.round(e/L)*L;if(e>4&&e<30&&(r.i+R.lapN(r))%3)lat=b.lat;}
  const dodge=(la2,s,rad)=>{let e=s-r.s;e-=Math.round(e/L)*L;if(e>1&&e<v*.95&&Math.abs(la2-lat)<rad){lat=la2+(lat>=la2?rad:-rad);if(Math.abs(lat)>w)lat=la2-sgn(lat)*rad;}};
  if(lv>0||Math.random()<.5){for(const d of R.drops)if(d.by!==r.i||d.t>1){d.s??=o.near(d.p,undefined,{}).s;d.lt??=o.near(d.p,undefined,{}).lat;dodge(d.lt,d.s,d.r+1.5);}for(const h of o.haz){const i=h.i;const a=h.p,b=o.p[i],n=o.r[i];dodge((a.x-b.x)*n.x+(a.y-b.y)*n.y+(a.z-b.z)*n.z,i*o.st,h.r+1.7);}}
  for(const x of R.cars)if(x!==r&&!x.out&&x.vf<r.vf-1.5)dodge(x.near.lat||0,x.s,2.1);
  // a duel: pull out behind the one in front, close the door on the one behind, and now and then get it wrong
  if(kM<.035&&R.t>4){let A=null,B=null,da=17,db=11;for(const x of R.cars){if(x===r||x.out||x.fin)continue;const e=x.prog-r.prog;if(e>3&&e<da){da=e;A=x;}else if(e<-2.5&&-e<db){db=-e;B=x;}}
    if(A&&Math.abs((A.near.lat||0)-(q.lat||0))<2.4){const al2=A.near.lat||0;if(r.sideT===undefined||r.sideT<W.t){r.side=al2>.4?-1:al2<-.4?1:Math.random()<.5?-1:1;r.sideT=W.t+2.5;}if(da<11||r.nitro>.35)lat=clamp(al2+r.side*2.7,-w,w);r.push=1;}else r.push=0;
    if(!A&&B&&B.vf>r.vf-1&&r.style>.45&&(r.blockT??=0)<W.t){lat=clamp(lerp(lat,B.near.lat||0,.75),-w,w);if(!r.blk){r.blk=W.t;}if(W.t-r.blk>2.2){r.blk=0;r.blockT=W.t+4;}}else r.blk=0;}
  r.oopT=(r.oopT??rnd(12,40))-dt;if(r.oopT<0){r.oopT=rnd(16,46)*(1+.25*lv);r.oops=rnd(1.1,2.0);}if(r.oops>0)r.oops-=dt;
  const T2=o.pt(r.s+la,clamp(lat,-w,w),0,t1),rt=t2.copy(r.f).cross(r.up).normalize();T2.sub(r.p);const ang=Math.atan2(T2.dot(rt),T2.dot(r.f)),want=clamp(ang*(1.5+v*.13),-1.3,1.3);
  const sk=(.90+.030*lv)*(wx.rain?.94:1)*(r.off?.9:1)*(Math.abs(r.line)>.4?.98:1)*(r.oops>0?1.13:1),al=r.plan[ix(v*.10)]*sk,ov=v-al;c.dr=false;c.st=clamp(want,-1,1);c.gas=ov>0?0:ov>-1?.35:1;c.br=ov>.8?clamp(.35+ov*.22):0;// a tight corner: some bots throw the car sideways, as people do
  { const k=o.lk[ix(v*.45)];if(r.dDir){const vd=Math.atan2(T2.dot(rt),T2.dot(r.f))+r.sl*r.dDir;c.st=clamp(vd*3.2,-1,1);if(k<.013&&r.dT>.4||Math.abs(q.lat)>q.hw-2.0&&q.lat*r.dDir<0)c.st=-r.dDir*.6;c.br=ov>1.5||q.lat*r.dDir<-(q.hw-2.6)&&ov>-2?.45:0;c.gas=c.br?0:1;}else if(r.style>.35&&k>.027-.012*r.style&&v>14&&v<al+2.5&&(o.def.mu||1)>.8&&Math.abs(q.lat)<q.hw-2.2&&!(q.fl.gap||q.fl.air)&&Math.abs(want)>.25&&r.i!==undefined&&lv>0){c.dr=true;c.st=sgn(want)*Math.max(.6,Math.abs(want));} }
  if(r.blind>0){c.st=clamp(c.st+Math.sin(W.t*4+r.i)*.35,-1,1);c.gas*=.7;}
  c.ni=(r.nitro>(r.push?.25:.45)||r.burn&&r.nitro>.05)&&al-v>7&&kM<.02;if(q.fl.gap||o.fl[(q.i+8)%o.n].gap){c.gas=1;c.br=0;c.ni=true;}
  // the closer the race, the more fun: nobody runs away for good
  const lead=R.cfg.mode==='time'?null:R.lead();const d=lead&&!lead.fin?lead.prog-r.prog:0;r.k=SK[lv]*(1+clamp(d/260,-.085,lv>2?.07:.10))*(1+.012*((r.i*7)%5-2));if(R.t<4)r.k=Math.max(r.k,1);
  if(r.item){r.useT-=dt;if(r.useT<=0){const k=r.item,a=ahead(r),b=behind(r);const ok=k==='peel'?b&&distTo(b,r)<18||r.useT<-8:k==='barrel'?a&&distTo(r,a)<34&&Math.abs((a.near.lat||0)-(q.lat||0))<2.2||r.useT<-6:k==='pigeon'||k==='flash'||k==='sauce'?!!a||r.useT<-5:k==='bubble'?true:kM<.03;if(ok){use(r);r.useT=rnd(.8,2);}}}
  if(r.abCd<=0&&Math.random()<dt*(.12+.10*lv)){const a=r.def.ability,b=ahead(r),z=behind(r);if(a==='slime'||a==='fartjump'?z&&distTo(z,r)<25:a==='stink'||a==='ram'?R.cars.some(x=>x!==r&&!x.out&&Math.abs(x.prog-r.prog)<12):a==='flash'||a==='fringe'?b&&distTo(r,b)<50:kM<.03)ability(r);} }
R.lapN=r=>Math.max(0,Math.floor(r.prog/R.o.L)); R.lead=()=>R.cars.filter(r=>r.human&&!r.out).sort((a,b)=>b.prog-a.prog)[0]||null;

// ---- the player
function control(r,dt){ const c=r.c0;let x=I.x;const touch=I.touch;c.gas=touch?(I.hold.brake?0:1):I.gas??Math.max(0,I.y);c.br=touch?(I.hold.brake?1:0):I.brk??Math.max(0,-I.y);c.st=x;if(!touch&&I.hold.jump)c.br=Math.max(c.br,Math.abs(x)>.3&&r.vf>12||r.dDir?.22:1);if(touch&&I.hold.brake&&(Math.abs(x)>.35&&r.vf>12||r.dDir)){c.br=.22;c.gas=1;}c.dr=!!I.hold.jump||touch&&!!I.hold.brake;c.ni=!!I.sprint||!!I.hold.nitro;R.back=!!I.hold.kick||!!I.hold.heavy;
  // a helping hand on the phone: the car straightens itself along the road
  if((touch||R.assist)&&r.gr&&r.near.i>=0){const o=R.o;{const al=r.plan[(((r.s+r.vf*.12)/o.st|0)%o.n+o.n)%o.n]*1.03,ov=r.vf-al;if(ov>0&&!(r.boost>0)&&!c.ni){c.gas=0;if(ov>1.5)c.br=Math.max(c.br,clamp(ov*.16));}}const d=t1.copy(o.pt(r.s+10+r.vf*.4,(r.near.lat||0)*.75,0,t3)).sub(r.p),rt=t2.copy(r.f).cross(r.up);const a=Math.atan2(d.dot(rt),d.dot(r.f));c.st=clamp(x+clamp(a*1.9,-.6,.6)*(1-Math.abs(x)*.8)*(1-.7*r.dft),-1,1);}
  if(took('cam')|took('drop')){R.cam=(R.cam+1)%CAMS.length;R.ui.cam?.(CAMS[R.cam]);play('ui');}if(took('horn')|took('heavy'))R.ui.horn?.(r);if(took('light')|took('grab'))use(r);if(took('ability')&&!ability(r)&&r.abCd>0)R.ui.notReady?.();if(took('reload')&&R.state==='go'&&!(r.inv>0))respawn(r);
  if(R.state==='count'){const l=R.T0-W.t;if(c.gas>.5&&!R.gasAt)R.gasAt=l;if(!(c.gas>.5))R.gasAt=0;} }

// ---- one step of the race
function step(dt){ W.t+=dt;const o=R.o;if(R.state==='go'&&!R.rp&&!R.shown&&R.cfg.mode!=='ko')record(R.cars,R.t,dt);if(R.state==='count'){const l=Math.ceil(R.T0-W.t);if(l!==R.cl&&l<=3){R.cl=l;R.ui.count?.(l);if(l>0)play('ready',null,.7);else play('win',null,1.4);}if(W.t>=R.T0){R.state='go';R.ui.count?.(0);const me=R.me;if(me&&!I.touch&&R.gasAt>.12&&R.gasAt<1.05){me.give(1.3,.45);say('СУПЕРСТАРТ!',me.p.clone().setY(me.p.y+2.6),'#ffd21e',1.2);play('dash');}else if(me&&I.touch)me.give(.6,.3);for(const r of R.cars)if(r.bot&&!r.rem&&Math.random()<.2+.15*R.cfg.lv)r.give(rnd(.4,1.1),.4);}}
  R.t=Math.max(0,W.t-R.T0);for(const f of W.fixedTicks)f(dt);
  for(const r of R.cars){if(r.out)continue;if(r.rem)remote(r,dt);else{if(r.bot||r.fin||R.auto)think(r,dt);drive(r,dt);}}
  if(R.state!=='count')bumps();things(dt);rules(dt);
  for(const r of R.cars)if(r.body&&!r.out){r.body.setNextKinematicTranslation({x:r.p.x+r.up.x*.55,y:r.p.y+r.up.y*.55,z:r.p.z+r.up.z*.55});r.body.setNextKinematicRotation(r.q);}
  P.world.timestep=dt;P.world.step();snapshotProps(); }
function rules(dt){ const L=R.o.L,cfg=R.cfg,all=R.cars;if(R.state==='count')return;
  for(const r of all){if(r.out)continue;const n=Math.floor(r.prog/L);if(n>r.lap&&r.prog>0){if(r.lap>0||n>1){const t=R.t-r.lapT;if(!r.best||t<r.best)r.best=t;if(r===R.me)R.ui.lapTime?.(t,r.best===t&&n>2);}r.lap=n;if(n>=1)r.lapT=n===1&&!r.lapT?R.t:R.t;if(r===R.me&&!r.fin&&n<cfg.laps&&n>0){R.ui.lap?.(n+1,cfg.laps);play('ready');}}
    if(cfg.mode!=='ko'&&!r.fin&&r.prog>=cfg.laps*L&&!r.rem)end(r,R.t);}
  const S2=[...all].sort((a,b)=>(a.out||0)-(b.out||0)||(a.out?b.outT-a.outT:0)||(a.fin||1e9)-(b.fin||1e9)||b.prog-a.prog);S2.forEach((r,i)=>{if(r===R.me&&r.rank!==i+1&&R.t>3&&!r.fin)R.ui.place?.(i+1,r.rank);r.rank=i+1;});R.order=S2;
  if(cfg.mode==='ko'&&!N.on||cfg.mode==='ko'&&N.host){R.koT-=dt;const live=all.filter(r=>!r.out);if(live.length>1&&R.koT<=0){const x=S2.filter(r=>!r.out).at(-1);tellAll('ko',x.i);knock(x);R.koT=live.length>5?16:18;}}else if(cfg.mode==='ko')R.koT=Math.max(0,R.koT-dt);
  if(R.me?.fin||R.me?.out){R.doneT+=dt;if(!R.shown&&!R.rp&&R.doneT>(R.me.out?1.8:R.rpD?.2:2.1)){if(!R.rpD&&R.me.fin&&cfg.mode!=='ko'&&(R.rp=beginRp(R,R.me.fin))){R.rpD=true;screen.white=.8;play('whoosh');clearFx();R.ui.replay?.(true);}else{R.shown=true;R.ui.result?.();}}}
  if(cfg.mode==='time'&&R.me&&!R.me.fin&&R.state==='go'){R.rec.t-=dt;if(R.rec.t<=0){R.rec.t+=.1;const p=R.me.p,q=R.me.q;R.rec.d.push(...[p.x,p.y,p.z].map(v=>Math.round(v*100)),...[q.x,q.y,q.z,q.w].map(v=>Math.round(v*1000)));}} }
export function end(r,t){ if(r.fin)return;r.fin=t||.01;tellAll('fin',r.i,Math.round(t*1000)/1000,r.best||0);finished(r); }
function finished(r){ const pl=R.cars.filter(x=>x.fin&&x.fin<=r.fin).length;if(r===R.me){R.doneT=0;r.item=null;play(pl<=3?'win':'lose');R.ui.finish?.(pl);if(r.car.driver)r.car.driver.cheer=pl<=3?6:0;for(let i=0;i<4;i++)emit({p:r.p.clone().setY(r.p.y+2),n:16,k:'star',c:['#ffd21e','#ff7ab8','#7fe0ff','#8dff7a'],s:.24,v0:3,v:9,up:6,g:10,life:1.6});} }
function knock(r){ if(r.out)return;r.out=true;r.outT=R.t;FX.poof(r.p.clone().setY(r.p.y+.8));FX.hit(r.p.clone().setY(r.p.y+.8),null,2);play('heavy',r===R.me?null:r.p);R.ui.out?.(r);r.car.root.visible=false;if(r.tag)r.tag.visible=false;if(r.shield)r.shield.visible=false;r.body?.setNextKinematicTranslation({x:0,y:-300,z:0});if(r===R.me){R.doneT=0;play('lose');}const live=R.cars.filter(x=>!x.out);if(live.length===1&&!live[0].fin){const w=live[0];w.fin=R.t;if(w===R.me){R.doneT=0;finished(w);}} }

// ---- online: every computer drives its own car, the owner of the room drives the bots
function tellAll(...a){ if(N.on&&M.net)announce('rc',N.me,...a.map(x=>typeof x==='number'?Math.round(x*1000)/1000:x)); }
const FLG=['gr','burn','ghost','star','ram','bubble','shrink','spin','boost','inv','blind','dash','out'];
const net={
  pack(){ const L=R.cars.filter(r=>(N.host||!r.rem)&&!r.out),D=new DataView(new ArrayBuffer(L.length*24));L.forEach((r,n)=>{const o=n*24;D.setUint8(o,r.i);[r.p.x,r.p.y,r.p.z].forEach((v,k)=>D.setInt16(o+1+k*2,clamp(v,-600,600)*50,true));[r.q.x,r.q.y,r.q.z,r.q.w].forEach((v,k)=>D.setInt16(o+7+k*2,v*32000,true));let m=0;FLG.forEach((k,i)=>{const v=r[k];if(v===true||v>0)m|=1<<i;});D.setUint16(o+15,m,true);D.setInt8(o+17,r.st*120);D.setInt8(o+18,r.brk*100);D.setInt8(o+19,clamp(r.vf*2,-120,127));D.setInt16(o+20,clamp(Math.round(r.prog),-32000,32000),true);D.setUint8(o+22,r.coins);});let s='';const u=new Uint8Array(D.buffer);for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s); },
  unpack(s,t,p){ const a=atob(String(s).slice(0,400)),u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);const D=new DataView(u.buffer);for(let o=0;o+24<=u.length;o+=24){const r=R.cars[D.getUint8(o)];if(!r||!r.rem||r.out||p&&r.human!==p.id)continue;const q=new THREE.Quaternion(...[0,1,2,3].map(k=>D.getInt16(o+7+k*2,true)/32000));if(q.lengthSq()<.5)continue;q.normalize();r.nb.push({t,p:V(D.getInt16(o+1,true)/50,D.getInt16(o+3,true)/50,D.getInt16(o+5,true)/50),q,m:D.getUint16(o+15,true),st:D.getInt8(o+17)/120,br:D.getInt8(o+18)/100,v:D.getInt8(o+19)/2,g:D.getInt16(o+20,true),c:D.getUint8(o+22)});if(r.nb.length>14)r.nb.shift();r.live=performance.now();} } };
function remote(r,dt){ r.pp.copy(r.p);r.pq.copy(r.q);const C=r.clock?.()||null,b=r.nb,t=C?C.t():0;while(b.length>2&&b[1].t<=t)b.shift();const A=b[0],B=b[1];if(!A){return;}const k=B?clamp((t-A.t)/Math.max(1,B.t-A.t),0,1.7):0,p=t1.copy(A.p),q=q1.copy(A.q);if(B){if(A.p.distanceToSquared(B.p)>120)k>.5&&p.copy(B.p);else p.lerp(B.p,k);q.slerp(B.q,Math.min(1,k));}const S1=B&&k>.5?B:A;
  t2.set(0,0,1).applyQuaternion(q);p.addScaledVector(t2,S1.v*.11);if(p.distanceToSquared(r.p)>140){r.p.copy(p);r.q.copy(q);r.pp.copy(p);r.pq.copy(q);r.near.i=-1;}else{r.p.lerp(p,damp(20,dt));r.q.slerp(q,damp(18,dt));}
  r.f.set(0,0,1).applyQuaternion(r.q);r.up.set(0,1,0).applyQuaternion(r.q);r.vel.copy(r.f).multiplyScalar(S1.v);r.vf=S1.v;r.st=lerp(r.st,S1.st,damp(12,dt));r.brk=clamp(S1.br||0);{const g=r.gs;while(r.gn<g.length-1&&r.vf>g[r.gn]*.965)r.gn++;while(r.gn>0&&r.vf<g[r.gn-1]*.7)r.gn--;r.rpm=lerp(r.rpm,lerp(r.c.eng[0],r.c.eng[1],clamp(r.vf/g[r.gn])),damp(14,dt));}r.over=Math.abs(r.st)>.9&&r.vf>16?.4:0;r.coins=S1.c;
  FLG.forEach((n,i)=>{const on=!!(S1.m&1<<i);if(n==='gr'||n==='burn')r[n]=on;else if(n!=='out')r[n]=on?.2:0;});const pg=r.prog;near(r);r.prog=S1.g+S1.v*.1;r.w=r.st;r.ax=lerp(r.ax,clamp(r.st*r.vf/30,-1,1),damp(8,dt));if(Math.abs(r.prog-pg)>200)r.near.i=-1; }
const num=(v,a,b,d=0)=>{v=+v;return Number.isFinite(v)?clamp(v,a,b):d;};
N.cb.rc=(a,p)=>{ if(!R.on||!Array.isArray(a))return;const [from,k,...x]=a;if(from===N.me||p&&p.id!==from)return;if(p)announce('rc',...a);const car=i=>R.cars[num(i,0,7)|0],own=r=>r&&(r.human?r.human===from:from===R.hostId);
  if(k==='dr'){if(['peel','gas','slime'].includes(x[1]))drop(+x[0],x[1],num(x[2],-600,600),num(x[3],-600,600),num(x[4],-600,600),num(x[5],0,7)|0);}
  else if(k==='sh'){if(x[1]==='barrel'||x[1]==='pigeon')shot(+x[0],x[1],num(x[2],-50,5000),num(x[3],-20,20),num(x[4],0,7)|0,num(x[5],-1,7)|0);}
  else if(k==='hit'){const r=car(x[0]);if(own(r)&&r.rem){hurt(r,String(x[1]),x[2]>=0?car(x[2]):null,0,true);if(x[3])byObj(+x[3]);}}
  else if(k==='pop'){const r=car(x[0]);if(own(r)){pop(r);if(x[1])byObj(+x[1]);}}else if(k==='rm')byObj(+x[0]);else if(k==='bx'){const b=R.o.boxes[num(x[0],0,99)|0];if(b)b.off=4.5;}
  else if(k==='ar'){const r=car(x[1]);if(own(r)&&['flash','sauce','stink','bald'].includes(x[0]))area(x[0],r);}else if(k==='ab'){const r=car(x[1]);if(own(r)&&RAB[x[0]])abFx(x[0],r);}else if(k==='fx'){const r=car(x[1]);if(own(r))fx(String(x[0]),r);}
  else if(k==='pl'){const r=car(x[0]);if(r&&!r.rem)pulled(r,car(x[1]));}else if(k==='fin'){const r=car(x[0]);if(own(r)&&!r.fin){r.fin=num(x[1],.01,5000,1);r.best=num(x[2],0,999);finished(r);R.ui.late?.();}}
  else if(k==='ko'&&from===R.hostId){const r=car(x[0]);if(r)knock(r);R.koT=17;}else if(k==='own'&&from===R.hostId){const r=car(x[0]);if(r&&r.human!==N.me)takeBot(r);}
  else if(k==='back'&&from===R.hostId){const r=car(x[0]);if(r)giveBack(r,String(x[1]),x.slice(2));} };
// somebody left: the owner of the room gives the wheel to a bot
function takeBot(r){ r.was=r.human;r.human=null;r.bot=true;r.g.human=null;if(N.host||!N.on){r.rem=false;r.nb=[];r.clock=null;r.vel.copy(r.f).multiplyScalar(r.vf);}else{r.clock=()=>N.clock;} }
// and gives it back when that player returns: he goes on from where the bot has brought the car
function giveBack(r,id,x){ r.human=id;r.bot=false;r.g.human=id;r.nb=[];if(id===N.me){const v=x.map(a=>num(a,-32000,32000));r.p.set(v[0],v[1],v[2]);r.q.set(v[3],v[4],v[5],v[6]).normalize();r.pp.copy(r.p);r.pq.copy(r.q);r.f.set(0,0,1).applyQuaternion(r.q);r.vf=v[7]||0;r.vel.copy(r.f).multiplyScalar(r.vf);r.near.i=-1;near(r);r.prog=v[8];}else r.clock=()=>N.host?N.peers.get(id)?.clock:N.clock;if(N.host)r.rem=true; }
const join0=N.cb.joined;N.cb.joined=p=>{join0?.(p);if(R.on&&N.host){const r=R.cars.find(r=>r.was===p.id&&!r.human);if(!r||r.out)return;const a=[r.p.x,r.p.y,r.p.z,r.q.x,r.q.y,r.q.z,r.q.w,r.vf,r.prog].map(v=>Math.round(v*1000)/1000);r.was=null;giveBack(r,p.id,[]);announce('rc',N.me,'back',r.i,p.id,...a);}};
const left0=N.cb.left;N.cb.left=p=>{left0?.(p);if(R.on&&N.host){const r=R.cars.find(r=>r.human===p.id);if(r){takeBot(r);announce('rc',N.me,'own',r.i);}}};

// ---- the picture
let tagC; const tagOf=(t,c)=>{const cv=document.createElement('canvas');cv.width=256;cv.height=64;const x=cv.getContext('2d');x.font='800 34px Rubik,system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=9;x.lineJoin='round';x.strokeStyle='rgba(20,12,45,.85)';const k=Math.min(1,236/x.measureText(t).width);x.translate(128,32);x.scale(k,k);x.strokeText(t,0,0);x.fillStyle=c;x.fillText(t,0,0);const m=new THREE.CanvasTexture(cv);m.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:m,transparent:true,depthWrite:false,toneMapped:false}));s.scale.set(3,.75,1);s.renderOrder=9;scene.add(s);return s;};
const qy=new THREE.Quaternion(),qx=new THREE.Quaternion(),EUL=new THREE.Euler();
// every wheel stands on the road under it: the car tilts with the plane of the four points, the springs take the rest
const sH=[0,0,0,0],sU=new THREE.Vector3(),sP=new THREE.Vector3(),sD=new THREE.Vector3(),sQ=new THREE.Quaternion(),sE=new THREE.Euler();
function stand(r,root,dt){ const W4=r.car.wheels,s=r.sc||1,g=r.sus??=[0,0,0,0],P3=r.pln??=[0,0,0];if(!W4.length)return g;const go=r.gr&&!r.trick;let n=0;sU.set(0,1,0).applyQuaternion(root.quaternion);sD.copy(sU).negate();const wb=(W4[0].z-W4[2].z)*s,tr=Math.abs(W4[0].x-W4[1].x)*s;
  if(go)for(let i=0;i<4;i++){const w=W4[i];sP.set(w.x*s,0,w.z*s).applyQuaternion(root.quaternion).add(root.position).addScaledVector(sU,.8);const h=castN(sP,sD,1.5,G.STATIC),d=h?.8-h.timeOfImpact:-9;if(Math.abs(d)<.5&&h.normal.x*sU.x+h.normal.y*sU.y+h.normal.z*sU.z>.5){sH[i]=d;n++;}else sH[i]=0;}
  const sL=i=>W4[i].x>0?1:-1;let m=0,p=0,q=0;if(n===4){m=(sH[0]+sH[1]+sH[2]+sH[3])/4;p=clamp((sH[0]+sH[1]-sH[2]-sH[3])/2/wb,-.3,.3);for(let i=0;i<4;i++)q+=sH[i]*sL(i)/2;q=clamp(q/tr,-.3,.3);}
  const k=r.airT>0||!go?damp(10,dt):damp(30,dt);P3[0]=lerp(P3[0],m,k);P3[1]=lerp(P3[1],p,k);P3[2]=lerp(P3[2],q,k);
  for(let i=0;i<4;i++){const w=W4[i],e=n===4?clamp((sH[i]-(P3[0]+P3[1]*(w.z*s-(W4[0].z+W4[2].z)*s/2)+P3[2]*w.x*s))/s,-.22,.22):go?0:-.07;g[w.f?(w.s<0?0:1):(w.s<0?2:3)]=n===4?e:lerp(g[w.f?(w.s<0?0:1):(w.s<0?2:3)],e,damp(9,dt));}
  root.position.addScaledVector(sU,P3[0]-P3[1]*(W4[0].z+W4[2].z)*s/2);root.quaternion.multiply(sQ.setFromEuler(sE.set(-Math.atan(P3[1]),0,Math.atan(P3[2]))));return g; }
function draw(al,dt){ const cp=camera.position;for(const r of R.cars){if(r.out)continue;const c=r.car,root=c.root;root.position.lerpVectors(r.pp,r.p,al);root.quaternion.slerpQuaternions(r.pq,r.q,al);const far=root.position.distanceTo(cp),D=far>75;
    if(r.spin>0)r.spinA+=dt*13;else r.spinA=lerp(r.spinA,Math.round(r.spinA/(PI*2))*PI*2,damp(14,dt));if(r.trick&&r.trA<1){r.trA=Math.min(1,r.trA+dt*2.3);}else if(!r.trick)r.trA=0;
    const e=r.trA*r.trA*(3-2*r.trA);r.vis=lerp(r.vis||0,r.bot&&!r.rem&&r.gr?-clamp(r.ax,-1,1)*.20*clamp((r.vf-12)/14):0,damp(4,dt));qy.setFromEuler(EUL.set(0,r.vis+r.spinA+(r.trick||0)*e*PI*2,0));root.quaternion.multiply(qy);r.sqv+=(-r.sq*190-r.sqv*11)*dt;r.sq=clamp(r.sq+r.sqv*dt,-.35,.35);
    const sc=r.shrink>0?.55:r.star>0?1.1:1;r.sc=lerp(r.sc||1,sc,damp(8,dt));const sus=D?null:stand(r,root,dt);root.scale.setScalar(r.sc);c.hull.scale.set(1-r.sq*.2,1+r.sq*.4,1-r.sq*.2);{ /* the body on its springs: nose down under the brakes, leaning out of the turn */ const h=Math.min(dt,.033),so=r.soft,ks=210/(.6+so*.6);r.piv+=((-r.az*.072*so-r.pit)*ks-r.piv*(10.5-so))*h;r.pit+=r.piv*h;r.rov+=((r.ax*.080*so-r.rol)*ks-r.rov*(10.5-so))*h;r.rol+=r.rov*h;const e=r.rpm/r.c.eng[1],tr=(r.off?.010:0)*clamp(r.vf/12);c.hull.position.set(0,Math.sin(time.value*(r.vf*1.9)+r.i)*.004*clamp(r.vf/20)+(r.vf<2?Math.sin(time.value*46)*.0022*e:0)+rnd(-tr,tr),0);c.hull.rotation.set(r.pit+(r.gr?0:clamp(-r.vel.y*.012,-.2,.2)),0,r.rol); }
    const v=r.vf;if(!D||(R.fr+r.i)%4===0)c.pose(D?dt*4:dt,{sus,dist:v*dt*(D?4:1),steer:lerp(r.st*(1-clamp(v/60)*.55),-clamp(r.sl*1.5,-.9,.9)*(r.dDir||r.dLast||1)+r.st*.3,r.dft),v,brake:r.brk,ax:r.ax*-1.2,az:-r.az,look:clamp((r.st*.5+(r.lk||0)),-1.1,1.1)*-1});
    const gh=r.ghost>0?.85:0,bl=r.inv>0&&!r.safeStar&&r.spin<=0&&!(r.star>0||r.ram>0||r.ghost>0)&&Math.sin(time.value*30)>.2?.9:0;const st=r.star>0||r.ram>0;c.fx(gh,st?.5+.5*Math.sin(time.value*18):bl);for(const m of c.mats){const u=m.userData.u;u.uTintA.value=st?.45:r.slow>0?.3:0;if(st)u.uTint.value.setHSL((time.value*1.4)%1,1,.5);else if(r.slow>0)u.uTint.value.set('#7fae2a');}
    if(c.driver){const d=c.driver,o=d.lean??=(()=>{const L=[];d.root.traverse(m=>{if(m.isMesh)L.push(m);});let b=0;L.forEach((m,i)=>{const n=m.geometry.attributes.position.count*(m.material.userData.rec?.key==='man'?9:1);if(n>L[b].geometry.attributes.position.count*(L[b].material.userData.rec?.key==='man'?9:1))b=i;});L.splice(b,1);return {id:r.i,parts:L,cp:root.position,far:d.root};})();thin(o);}
    c.detail(far>(Q.level==='low'?9:Q.level==='medium'?16:28)&&r!==R.me?1:0);
    if(r.bubble>0){if(!r.shield){r.shield=new THREE.Mesh(new THREE.SphereGeometry(2.0,26,18),new THREE.MeshPhysicalMaterial({color:'#8fe4ff',transparent:true,opacity:.24,roughness:.02,depthWrite:false,emissive:'#2f9bff',emissiveIntensity:.25}));scene.add(r.shield);}r.shield.visible=true;r.shield.position.copy(root.position).addScaledVector(r.up,.8);r.shield.scale.setScalar(1+Math.sin(time.value*6)*.03);}else if(r.shield)r.shield.visible=false;
    if(r!==R.me&&R.cfg.mode!=='time'){r.tag??=tagOf(r.name,r.human?'#ffe14a':'#ffffff');r.tag.visible=!R.rp&&far<46&&far>4;r.tag.position.copy(root.position).addScaledVector(r.up,(c.top||1.3)+1.75);const s=clamp(far*.055,.5,1.7);r.tag.scale.set(3*s,.75*s,1);}
    if(!D)trails(r,root,dt); }
  if(R.gh){const g=R.gh,t=clamp(R.t/.1,0,g.n-1.001),i=t|0,k=t-i,d=g.d,a=i*7,b=a+7;g.car.root.position.set(lerp(d[a],d[b],k)/100,lerp(d[a+1],d[b+1],k)/100,lerp(d[a+2],d[b+2],k)/100);q1.set(d[a+3],d[a+4],d[a+5],d[a+6]).normalize();q2.set(d[b+3],d[b+4],d[b+5],d[b+6]).normalize();g.car.root.quaternion.slerpQuaternions(q1,q2,k);g.car.fx(1,0);g.car.root.visible=t<g.n-2;}
  for(const d of R.shots){d.m.position.lerpVectors(d.pp,d.p,al);const i=((d.s/R.o.st|0)%R.o.n+R.o.n)%R.o.n;t1.copy(R.o.up[i]).cross(R.o.t[i]);m4.makeBasis(t1,R.o.up[i],R.o.t[i]);d.m.quaternion.setFromRotationMatrix(m4);if(d.k==='barrel')d.m.rotateX(d.t*24);else{const a=Math.sin(d.t*26)*.8;d.m.w[0].rotation.z=a;d.m.w[1].rotation.z=a;}}
  for(const b of [...R.ropes]){b.t-=dt;if(b.t<0){b.dispose();R.ropes.splice(R.ropes.indexOf(b),1);continue;}b.pts.length=0;const A=b.a.car.root.position,Z=b.b.car.root.position;for(let i=0;i<14;i++){const k=i/13;t1.lerpVectors(A,Z,k);t1.y+=1.3+Math.sin(k*PI)*1.4+Math.sin(k*20+time.value*30)*.12;b.push(t1,t2.copy(t1).setY(t1.y+.35));}b.update(0,.5);}
  drawProps(al);cameraMove(al,dt);R.fr++; }
// clouds are laid by the metre, not by the frame: a fast car leaves an even trail
const SPN=['#8f9ad0','#b48fd0','#8fb8d8'],SPD=['#c4d0dc','#d8e0ea'],pA=V();
function puffs(r,at,dt,step,hard,f){ const L=r.pf??=[null,null,V(1e6),V(1e6)];for(const i of [2,3]){const q=pA.copy(at(i)),l=L[i],d=l.distanceTo(q);if(d>6){l.copy(q);continue;}const n=Math.floor(d/step+Math.random());if(n<1)continue;for(let k=0;k<Math.min(n,5);k++)f(t3.lerpVectors(l,q,(k+Math.random())/n),clamp(hard));l.copy(q);} }
function trails(r,root,dt){ const lo=Q.level==='low',me=r===R.me;if(root.position.distanceTo(camera.position)>38)return;const W4=r.car.wheels,at=i=>{const w=W4[i];return t4.set(w?w.x:.4*(i%2?-1:1),.06,w?w.z:-1).applyQuaternion(root.quaternion).add(root.position);},back=()=>t4.set(rnd(-1,1)>0?.34:-.34,.24,-r.car.len*.5).applyQuaternion(root.quaternion).add(root.position);
  const mag=r.near.fl?.mag,on=r.gr||mag;if(on&&r.vf>5){const hard=Math.max(r.over,r.brk>.8&&r.vf>12?.8:0,r.wsp>.25?r.wsp:0);
    if(r.off){if(Math.random()<dt*(lo?26:52))emit({p:at(Math.random()<.5?2:3),k:'smoke',c:W.dust,s:.55,grow:2.6,life:.7,al:.5,v:1,up:1});}
    else if(wx.rain||R.o.def.snow){if(r.vf>9)puffs(r,at,dt,lo?1.5:.75,hard,(p,h)=>emit({p,k:'smoke',c:R.o.def.snow?'#f4f9ff':R.night>.3?SPN:SPD,s:.42,grow:4.6+h*2,life:.42+.35*h,al:.075*clamp(r.vf/22)+.11*h,v:.5,up:1.1+h,drag:2.6,d:t2.copy(r.f).multiplyScalar(r.vf*.34)}));}
    else if(hard>.40)puffs(r,at,dt,lo?.95:.5,hard,(p,h)=>emit({p,k:'smoke',c:'#e4e6ea',s:.62,grow:4.4,life:1.15,al:.17*h,v:.55,up:.75,drag:1.8,spin:1.4,d:t2.copy(r.f).multiplyScalar(r.vf*.10)}));
    if(r.scr&&r.vf>8){ /* metal along the wall */ const s=sgn(r.scr);for(const z of [.9,-.9])if(Math.random()<dt*(lo?26:60))emit({p:t4.copy(root.position).addScaledVector(t2.copy(r.f).cross(r.up),s*.82).addScaledVector(r.f,z).addScaledVector(r.up,.28),k:'spark',c:['#fff3c8','#ffb04a','#ff7a1a'],hot:2.8,s:.075,grow:.2,st:.5,life:.36,v0:1,v:4,up:2.4,g:12,add:1,floor:1,d:t2.copy(r.f).multiplyScalar(r.vf*.45)});r.scT=(r.scT||0)-dt;if(me&&r.scT<0){r.scT=.11;play('metal',null,.28);shake.add(.05);}}
    if(hard>.45&&!r.off&&!mag&&!wx.rain)for(const i of [2,3]){const q=at(i),l=(r.mk??=[])[i]??=V(1e6);const d=l.distanceTo(q);if(d<.38)continue;if(d<3.5){t2.copy(q).sub(l).divideScalar(d);mark(t3.copy(l).lerp(q,.5),t2,r.up,d+.05,.17);}l.copy(q);} }
  // the exhaust: a pop of flame at every shift of a strong engine, a long one under nitro
  if(r.shN&&r.rpm>r.c.eng[1]*.45){if(r.c.st[0]>5&&r.c.eng[2]>3&&!(r.boost>0||r.burn)){for(let i=0;i<(lo?2:4);i++)emit({p:back(),k:'spark',c:['#ff8a2a','#4f8cff','#ffd9a0'],hot:3,s:.24,grow:.4,life:.11,v:.5,add:1,d:t2.copy(r.f).multiplyScalar(r.vf*.86)});}if(me)eng?.shift(r.shN,r.c.st[0]>5);r.shN=0;}
  if((r.burn||r.boost>0)&&Math.random()<dt*(lo?55:110))emit({p:back(),k:'spark',c:r.burn&&!(r.boost>0)?['#4fc8ff','#9fe8ff']:['#ff9a2a','#ffd24a','#ff5a1a'],hot:2.6,s:.34,grow:.15,life:.2,v:.6,add:1,d:t2.copy(r.f).multiplyScalar(r.vf*.72)});
  if(r.dash>0)emit({p:root.position.clone().addScaledVector(r.up,.7),n:2,k:'streak',c:['#ff5a7a','#fff'],hot:2.4,s:1.2,life:.3,v:1,add:1}); }

// ---- the camera sits behind and leans with the road
export const CAMS=['Сзади','Дальняя','Капот','Бампер'];R.cam=0;
const cam={p:V(),up:V(0,1,0),d:V(0,0,1),fov:64,a:0};
function cameraMove(al,dt){ let r=R.me;if(!r||r.out)r=R.order?.find(x=>!x.out)||R.cars[0];if(!r)return;const po=innerHeight>innerWidth,c=t1.lerpVectors(r.pp,r.p,al),f=t2.set(0,0,1).applyQuaternion(q1.slerpQuaternions(r.pq,r.q,al));R.o.cam=camera.position;if(R.rp){if(shoot(R.rp,R,camera,dt)&&R.rp.t>R.rp.a+.2)screen.white=.35;cam.tv=0;cam.fov=camera.fov;followSun(t1.copy(c));return;}
  if(r.camCut){r.camCut=0;cam.d.copy(f);cam.up.copy(r.up);}cam.up.lerp(r.up,damp(r.near.fl?.mag?14:5,dt)).normalize();
  const orbit=R.state==='count'?clamp((R.T0-W.t-1.6)/2.6):0;if(R.shown||r.fin){cam.a+=dt*.55;}else cam.a=0;
  const v=t3.copy(r.vel);if(r.vf>5&&r.spin<=0&&v.lengthSq()>16)f.lerp(v.normalize(),.12+.50*r.dft).normalize();cam.d.lerp(f,damp(r.near.fl?.mag?16:9.5,dt)).normalize();cam.d.addScaledVector(cam.up,-cam.d.dot(cam.up)).normalize();
  const bo=(r.boost>0?1:r.burn?.7:0),L=r.car.len,H1=r.car.top,far=R.cam===1,view=r===R.me&&!orbit&&!r.fin&&!R.shown&&!R.back?R.cam:0,dist=(po?5.4:3.7)+L*.62+(far?2.3:0)+bo*.5+clamp(r.az,-1,1)*.35,hi=(po?2.3:1.35)+H1*.78+(far?.9:0),d=t4.copy(cam.d);if(R.back&&r===R.me&&!r.fin)d.negate();if(cam.a||orbit){d.applyAxisAngle(cam.up,cam.a+orbit*2.6);}
  if(r.fin&&!R.shown&&R.o.fl[r.near.i]&&!r.near.fl.mag&&tv(r,c)){ /* after the finish the television takes over */ }
  else if(view>1){ const u=t3.set(0,1,0).applyQuaternion(q1),z=t2.set(0,0,1).applyQuaternion(q1);const hd=hoodOf(r.c.id);camera.position.copy(c).addScaledVector(u,view===2?hd[0]:.42).addScaledVector(z,view===2?hd[1]:L*.5+.05);camera.up.copy(u);t3.copy(camera.position).addScaledVector(z,10).addScaledVector(u,view===2?-.55:.2);camera.lookAt(t3); }
  else { camera.position.copy(c).addScaledVector(d,-dist*(1+orbit*.35)).addScaledVector(cam.up,hi+orbit*.8);if(!r.near.fl?.mag&&R.o.at0&&!r.near.fl?.air){const y=R.o.at0(camera.position.x,camera.position.z)+.6;if(camera.position.y<y)camera.position.y=y;}
    camera.up.copy(cam.up);t3.copy(c).addScaledVector(d,3.6).addScaledVector(cam.up,1.0);camera.lookAt(t3); }
  const fast=clamp((r.vf-22)/16)*(view===3?1.6:1),s=shake.v*shake.v*.14+shake.v*.018+fast*.0035+(r.off?.010*clamp(r.vf/14):0),T2=performance.now()*.001;camera.rotateX(Math.sin(T2*61)*s*.5);camera.rotateY(Math.sin(T2*53+1)*s*.5);camera.rotateZ(Math.sin(T2*47+2)*s*.6-r.ax*(view>1?.012:.030));
  if(tvOn){tvOn=0;return followSun(t1.copy(c));}screen.rad=Math.max(screen.rad,clamp((r.vf-27)/14)*.30);const fv=(po?76:view>1?70:60)+clamp(r.vf/34)*11+bo*8;cam.fov=lerp(cam.fov,fv,damp(5,dt));if(Math.abs(camera.fov-cam.fov)>.02){camera.fov=cam.fov;camera.updateProjectionMatrix();}followSun(t1.copy(c).addScaledVector(d,6)); }

// cameras by the side of the road: each one waits for the car, follows it and hands over to the next
const tvp=V();let tvS=-1e9,tvOn=0;function tv(r,c){ const o=R.o;if(!cam.tv||r.prog>tvS+22||r.prog<tvS-90){cam.tv=1;tvS=r.prog+34;const i=((tvS/o.st|0)%o.n+o.n)%o.n,sd=o.k[i]>0?-1:1;o.pt(tvS,sd*(o.w[i]+2.6),rnd(1.1,4.2),tvp);if(o.at0){const y=o.at0(tvp.x,tvp.z)+.9;if(tvp.y<y)tvp.y=y;}}
  const d=tvp.distanceTo(c);camera.position.copy(tvp);camera.up.set(0,1,0);t3.copy(c).addScaledVector(r.up,.5);camera.lookAt(t3);const f=clamp(58-d*.72,24,58);if(Math.abs(camera.fov-f)>.02){camera.fov=cam.fov=f;camera.updateProjectionMatrix();}tvOn=1;return true; }

function frame(raw,vis=true){ poll(raw);const me=R.me;if(me&&!me.fin&&!me.out&&!R.auto)control(me,raw);else for(const k in I.hit)I.hit[k]=false;I.dx=I.dy=0;if(R.stop>0){R.stop-=raw;raw*=.12;}const dt=raw;time.value+=dt;acc=Math.min(acc+dt,H*5);let n=0;while(acc>=H&&n<5){step(H);acc-=H;n++;}tickMap(dt);let vd=dt;const rp=R.rp;if(rp){if(!rpGo(rp,dt)||R.rpS){R.rp=null;R.rpS=false;R.doneT=0;R.shown=true;R.ui.replay?.(false);R.ui.result?.();return;}vd=dt*rp.rate;rpPut(rp,R);}try{draw(rp?1:acc/H,Math.max(vd,1e-4));updateFx(vd);listen(camera.position);const r=me&&!me.out&&!R.mute?me:null;const pw=r&&!r.fin?r:null;eng?.set({rpm:r?r.rpm*(rp?.45+.55*rp.rate:1):0,load:r?(r.shT>0?0:r.c0.gas):0,v:r?clamp(Math.abs(r.vf)/36):0,boost:r?(r.boost>0||r.burn?1:0):0,sq:r&&(r.gr||r.near.fl?.mag)&&!r.off?Math.max(r.over,r.brk>.9&&r.vf>14?.6:0)*(wx.rain?.35:1):0,rain:R.o.def.snow?0:wx.rain,off:r?.off&&r.gr?1:0,near:R.cam>1?1:0});
    { let b=null,bd=26;for(const x of R.cars)if(x!==me&&!x.out){const d=x.p.distanceTo(camera.position);if(d<bd){bd=d;b=x;}}if(b)eng2?.as(b.c.eng);eng2?.set({rpm:b?b.rpm*(1+clamp(t1.copy(b.vel).sub(me?me.vel:b.vel).dot(t2.copy(camera.position).sub(b.p).normalize())/90,-.2,.2)):0,load:.8,v:0,boost:0,sq:0,vol:b&&!R.mute?(1-bd/26)**2*.75:0}); }
    if(vis&&r){const i=r.near;t1.copy(r.car.root.position);if(wx.mir&&i.fl&&!i.fl.mag&&(r.gr||r.airT<.5))mirror(t1.addScaledVector(r.up,.02),r.up);beamsMove(R.cars,.07+.08*R.night);linesMove(R.cam>1&&!r.fin?clamp((r.vf-20)/16)*.6:clamp((r.vf-24)/14)*.75+(r.boost>0||r.burn?.45:0),r.fin?0:r.vf,dt,r.burn||r.boost>0);headlights(t1.copy(r.car.root.position).addScaledVector(r.f,r.car.len*.45).addScaledVector(r.up,.45),r.f,R.night);rainMove(r.vel);guideMove(r.s,r.vf,R.guide&&!r.fin&&R.state==='go');post.fin.rain.value=wx.rain&&!R.o.def.snow?(R.cam>1?1:.55):0;post.fin.tt.value=time.value;}
    if(!rp)R.ui.frame?.(raw);else R.ui.white?.();if(vis){governor(raw);render();}}finally{if(rp)rpBack(rp,R);} }

// ---- start
export async function startRace(cfg,prog=async()=>{}){ M.state='loading';clearWorld();endNet();M.mode=null;M.seats=null;M.net=!!cfg.net;M.map=null;
  Object.assign(R,{on:true,cfg,cars:[],me:null,state:'count',t:0,cl:9,drops:[],shots:[],ropes:[],oid:0,koT:34,rp:null,rpD:false,rpS:false,doneT:0,shown:false,mute:false,gasAt:0,gh:null,fr:0,order:null,back:false,rec:{t:0,d:[]},hostId:cfg.hostId||N.me,stats:{coins:0,items:0,tricks:0,hits:0,kos:0,falls:0,ab:0,clean:0,close:0}});W.t=0;acc=0;
  if(M.net){startNet();W.rec=null;}W.race=net;M.race={frame,dispose};
  const cars=Promise.all([...cfg.grid,...(cfg.ghost?[cfg.ghost]:[])].map(g=>carReady(g.car)));await prog(.12,'Кладём асфальт…');wxOff();wx.rain=cfg.wx?1:0;begin();W.killY=undefined;W.inside=null;W.safeSpot=null;W.fixedTicks=[];const o=R.o=await buildTrack(cfg.track);racingLine(o);const dark=o.def.dark||0;if(dark||cfg.wx)rainOn(cfg.wx?1:0,dark,o.def.snow);marksOn();linesOn();R.night=Math.max(cfg.wx?.35:0,dark);if(R.night>.3)beamsOn(cfg.grid.length);cam.tv=0;finish();for(const h of o.haz)h.i=o.near(h.p,undefined,{}).i;primeLights();prepare();
  await prog(.42,'Выкатываем машины…');await cars;for(const [i,g] of cfg.grid.entries()){const r=new Racer(i,g,o);r.mine=g.human===N.me||g.human==='me';if(r.mine){R.me=r;r.bot=false;r.human=g.human;}else if(M.net){if(g.human){r.rem=true;const p=N.peers.get(g.human);r.clock=N.host?()=>p?.clock:()=>N.clock;}else if(!N.host){r.rem=true;r.clock=()=>N.clock;}}r.plan=speedPlan(o,r.grip*(wx.rain?.88:1)*(o.def.mu||1)*.93,r.stop*.62*(wx.rain?.88:1)*(o.def.mu||1));R.cars.push(r);await prog(.42+.3*(i+1)/cfg.grid.length);}
  if(cfg.ghost&&cfg.mode==='time'){const g=cfg.ghost;try{const c=buildCar(g.car,g.color,heroDef(g.hero));scene.add(c.root);c.root.traverse(m=>{if(m.isMesh)m.castShadow=false;});R.gh={car:c,d:g.d,n:g.d.length/7|0};}catch(e){console.warn(e);}}
  if(R.me)guideOn(o,R.me.plan);if(cfg.wx&&!o.def.snow||o.def.mir){mirrorOn(true);for(const r of R.cars){r.car.lv=-1;r.car.detail(1);}}
  Q.fast=1;slim(mapRoot(),[...R.cars.map(c=>c.car.root),...o.haz.map(h=>h.mesh),R.gh?.car.root].filter(q=>q?.isObject3D));
  R.order=[...R.cars];cam.d.copy(R.cars[0].f);cam.up.set(0,1,0);camera.up.set(0,1,0);await prog(.76,'Включаем свет…');draw(1,.016);
  { const p=R.cars[0].p.clone(),L=[peelG(),barG(),pigG()];for(const m of L){m.position.copy(p);scene.add(m);}for(const k of ['smoke','spark'])emit({p,k,add:k==='spark',life:3});wave(p,{});puddle(p,1,3,0);say('СТАРТ',p);const r=R.cars[0];r.bubble=1;draw(1,.016);r.bubble=0;const rb=new Ribbon('#fff',6);for(let i=0;i<4;i++)rb.push(p.clone().setX(p.x+i*.2),p.clone().setX(p.x+i*.2).setY(p.y+.4));rb.update(.001);updateFx(.01);await texturesReady();await warm();for(let i=0;i<5;i++){camera.rotation.set(-.2,i*PI*.4,0,'YXZ');camera.updateMatrixWorld();render();await new Promise(r=>setTimeout(r));}camera.rotation.order='XYZ';for(const m of L)m.removeFromParent();rb.dispose();clearFx();if(r.shield)r.shield.visible=false; }
  await prog(.96);for(let ok=0,t0=performance.now(),t=t0;ok<6&&t-t0<2500;){draw(1,.016);render();await new Promise(r=>{requestAnimationFrame(r);setTimeout(r,250);});const n=performance.now();ok=n-t<45?ok+1:0;t=n;} }
export function goRace(){ M.state='play';W.playing=true;W.t=0;R.state='count';resetInput();I.race=true;music(R.o.def.music);eng?.stop();eng2?.stop();eng=engine(R.me?.c.eng);eng2=engine(R.cars[0].c.eng); }
function dispose(){ if(R.rp){R.rp=null;R.ui.replay?.(false);}recOff();R.on=false;I.race=false;W.race=null;eng?.stop();eng2?.stop();eng=eng2=null;wxOff();post.fin.rain.value=0;for(const r of R.cars)r.dispose();R.gh?.car.dispose();for(const L of [R.drops,R.shots])for(const d of L)d.m?.removeFromParent();for(const b of R.ropes||[])b.dispose();R.cars=[];R.drops=[];R.shots=[];R.ropes=[];R.me=null;R.gh=null;R.o=null;camera.up.set(0,1,0); }
export const driveTest=(r,dt)=>drive(r,dt); // tools/feel.js
