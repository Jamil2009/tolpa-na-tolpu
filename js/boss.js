// Bosses fight in three phases: with every third of the health lost comes a roar, more speed and new moves. Every move shows where it will land.
import { W, foes, slowmo, UP } from './world.js';
import { cast, G } from './phys.js';
import { V, rnd, pick, clamp, angDiff } from './util.js';
import { BOSS } from './data.js';
import { strike } from './hazards.js';
import { tracer } from './abilities.js';
import { emit, FX, wave, say, shake, flashLight } from './fx.js';
import { play } from './audio.js';
const DN={x:0,y:-1,z:0},t=V(),d=V();
const face=(f,o)=>{d.copy(o.cp).sub(f.cp).setY(0).normalize();f.yaw=Math.atan2(d.x,d.z);return d.clone();};
const floorAt=(x,y,z)=>{if(W.inside&&!W.inside(x,z,.5))return null;const h=cast({x,y:y+1.6,z},DN,7,G.STATIC);return h?y+1.6-h.timeOfImpact:null;};
const spot=(f,k,x,z,r,T,o,v=0)=>{const y=floorAt(x,o.cp.y,z);if(y===null)return false;strike(k,x,y,z,r,T,v,rnd(6.28),f);return true;};
export const phaseOf=f=>{const k=f.hp/f.maxHp;return k>2/3?1:k>1/3?2:3;};
const warn=(f,s='!',c='#ff4d5e')=>say(s,f.head().add(UP),c,1.1);

const MOVE={
  // jumps high and comes down in the circle
  slam(f,a,o){ const B=BOSS.slam,p=o.cp.clone().addScaledVector(o.v,.35),y=floorAt(p.x,o.cp.y,p.z);if(y===null)return false;const L=Math.hypot(p.x-f.cp.x,p.z-f.cp.z);if(L>13)return false;let T=B.wind,ph=0;strike('slam',p.x,y,p.z,B.r,B.wind+B.fly,0,0,f);warn(f);f.sqv-=9;play('roar',f.cp,1.2);
    a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!ph&&!f.can){a.busy=null;return;}if(!ph){face(f,o);if(T<=0){ph=1;T=B.fly+.25;const v=1/B.fly;f.b.setLinvel({x:(p.x-f.cp.x)*v*1.12,y:(y+.6*f.size-f.cp.y)*v+13*B.fly,z:(p.z-f.cp.z)*v*1.12},true);f.gr=false;f.noSnap=.2;f.ctrl=0;play('whoosh',f.cp,.6);}}else if(T<=0||f.gr&&T<B.fly-.2)a.busy=null;};return true; },
  // runs straight through everybody who stays on the marked lane
  charge(f,a,o){ const B=BOSS.charge,q=face(f,o);let T=B.wind,ph=0;const L=Math.min(B.len,(cast(f.cp,q,B.len,G.STATIC)?.timeOfImpact??B.len)-.5);if(L<3)return false;for(let i=1;i<=5;i++){const x=f.cp.x+q.x*L*i/5,z=f.cp.z+q.z*L*i/5;spot(f,'lane',x,z,B.r,B.wind+.08*i,f);}warn(f,'!!');play('roar',f.cp,1.5);const hit=new Set(),s=f.cp.clone();
    a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}f.yaw=Math.atan2(q.x,q.z);if(!ph){if(Math.random()<dt*20)FX.dust(f.cp.clone().setY(f.gy+.05).addScaledVector(q,-.5),.6,W.dust);if(T<=0){ph=1;T=L/B.speed+.12;play('whoosh',f.cp,.5);}return;}
      const v=f.b.linvel();f.b.setLinvel({x:q.x*B.speed,y:v.y,z:q.z*B.speed},true);if(Math.random()<dt*40)FX.dust(f.cp.clone().setY(f.gy+.05),.7,W.dust);for(const x of foes(f)){if(hit.has(x)||x.ghost>0)continue;t.copy(x.cp).sub(f.cp);if(Math.abs(t.y)<1.2&&Math.hypot(t.x,t.z)<.62*f.size+.45){hit.add(x);const e=t.setY(0).normalize().clone().lerp(q,.6).normalize();x.hit(f,{m:1,b:2,dmg:B.dmg*f.power,dir:e,f:12,up:6,kd:1,p:x.cp});}}
      if(T<=0||f.cp.distanceTo(s)>L){a.busy=null;a.cool=.9;f.b.setLinvel({x:q.x*2,y:v.y,z:q.z*2},true);}};return true; },
  hands(f,a,o){ const B=BOSS.hands;warn(f);play('roar',f.cp,.8);for(let i=0;i<B.n;i++){const an=rnd(6.28),r=i?rnd(1.6,4):0;spot(f,'hands',o.cp.x+o.v.x*.3+Math.cos(an)*r,o.cp.z+o.v.z*.3+Math.sin(an)*r,B.r,B.wind+i*.16,o);}cry(f,a,.8);return true; },
  rain(f,a,o){ const B=BOSS.rain;warn(f);play('roar',f.cp,.6);shake.add(.4);for(let i=0;i<B.n;i++){const an=rnd(6.28),r=i?rnd(1.5,5.5):0;spot(f,'meteor',o.cp.x+Math.cos(an)*r,o.cp.z+Math.sin(an)*r,B.r,B.wind+i*.22,o);}cry(f,a,1);return true; },
  rockets(f,a,o){ const B=BOSS.rockets;warn(f);play('charge',f.cp,.8);const L=foes(f);for(let i=0;i<B.n;i++){const x=i%2?pick(L):o;spot(f,'rocket',x.cp.x+x.v.x*.4+rnd(-1.6,1.6)*(i?1:0),x.cp.z+x.v.z*.4+rnd(-1.6,1.6)*(i?1:0),B.r,B.wind+i*.24,x);}for(let i=0;i<4;i++)emit({p:f.head(),n:4,k:'smoke',c:'#fff',up:6+i*2,v:1,s:.4,grow:2,life:.7,al:.7,delay:i*.12});cry(f,a,.9);return true; },
  bombs(f,a,o){ const B=BOSS.bombs;let T=B.wind,n=0;warn(f);play('empty',f.cp,.8);a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}const q=face(f,o);if(T>0)return;const s=(n-(B.n-1)/2)*2.1;lobAt(f,V(o.cp.x+q.z*s,o.cp.y,o.cp.z-q.x*s));f.atkThrow=.25;play('whoosh',f.cp,1);if(++n>=B.n){a.busy=null;a.cool=.8;}T=.24;};return true; },
  // a low beam turns around: jump over it
  sweep(f,a,o){ const B=BOSS.sweep;let T=B.wind,ph=0,y0=0;const s=pick([-1,1]),hit=new Set(),e=V(),q=V();warn(f,'ПРЫГАЙ!','#5ff');play('charge',f.cp,.7);
    a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}if(!ph){face(f,o);y0=f.yaw-s*B.arc*.42;f.yaw=y0;}else f.yaw=y0+s*B.arc*(1-Math.max(0,T)/B.t);e.set(f.cp.x,f.gy+.42,f.cp.z);q.set(Math.sin(f.yaw),0,Math.cos(f.yaw));const h=cast(e,q,B.len,G.STATIC),L=h?h.timeOfImpact:B.len;
      if(!ph){tracer(e.clone(),e.clone().addScaledVector(q,L),2,.5);if(T<=0){ph=1;T=B.t;play('laser',f.cp,.7);}return;}
      tracer(e.clone(),e.clone().addScaledVector(q,L),true,4.5);emit({p:e.clone().addScaledVector(q,L),n:2,k:'spark',c:'#7ff',hot:3,v:4,s:.18,life:.25,add:1,g:6});if(Math.random()<dt*8)play('laser',f.cp,.9);
      for(const x of foes(f)){if(hit.has(x)||x.ghost>0||x.gy>f.gy+.38&&x.gr||x.cp.y-.6*x.size>f.gy+.34)continue;t.copy(x.cp).sub(e).setY(0);const k=t.dot(q);if(k<0||k>L+.3||t.addScaledVector(q,-k).length()>.42)continue;hit.add(x);x.hit(f,{dmg:B.dmg*f.power,dir:q.clone(),f:7,up:6,kd:1,p:x.cp});}
      if(T<=0){a.busy=null;a.cool=.8;}};return true; },
  summon(f,a){ if(!W.on.summon?.(f,BOSS.summon))return false;say('КО МНЕ!',f.head().add(UP),'#ffd21e',1.4);play('whistle',f.cp);cry(f,a,.9);return true; },
};
// stands and shouts, so that he can be punished for it
function cry(f,a,T){ a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can||T<=0)a.busy=null;};f.sqv-=6; }
// throws a grenade so that it comes down at p
export function lobAt(f,p,T=.95){ const s=f.cp.clone().setY(f.cp.y+.5*f.size),v=V((p.x-s.x)/T,(p.y-s.y)/T+13*T,(p.z-s.z)/T).multiplyScalar(1.09);W.nade?.(s,v,f); }

export function bossMind(f,a,o,L,dt){ const ph=phaseOf(f);if(a.ph===undefined)a.ph=1;
  if(ph>a.ph){a.ph=ph;const T0=1.15;let T=T0,b=0;f.prot=T0+.35;f.atk=null;f.stun=0;f.buf=null;f.sqv-=10;a.fast=(a.fast||1)*BOSS.fast;f.speed*=BOSS.speed;a.bm=.6;play('roar',null,.7);slowmo(.55,.35);W.on.phase?.(f,ph);
    a.busy=dt=>{T-=dt;f.move.set(0,0,0);f.prot=Math.max(f.prot,.2);if(!b&&T<T0-.4){b=1;const p=f.cp.clone().setY(f.gy+.05);say(ph===2?'РАЗОЗЛИЛСЯ!':'ЯРОСТЬ!',f.head().add(UP),ph===2?'#ff9b2f':'#ff3a4a',1.8);wave(p,{r:6.5,c:ph===2?'#ff9b2f':'#ff3a4a',life:.6,hot:3});wave(p,{r:3.5,c:'#fff',life:.35});flashLight(f.cp,ph===2?'#ff9b2f':'#ff3a4a',120,.5,14);FX.dust(p,2.4,W.dust);shake.add(.7);for(const x of foes(f)){t.copy(x.cp).sub(f.cp).setY(0);const q=t.length();if(q<5.5&&Math.abs(x.cp.y-f.cp.y)<2)x.hit(f,{dmg:4,dir:t.divideScalar(q||1).clone(),f:11,up:5,kd:.6,p:x.cp});}}if(T<=0)a.busy=null;};return true; }
  if(ph>1&&Math.random()<dt*(ph===3?16:7))emit({p:f.cp,k:'smoke',c:ph===3?['#ff3a2a','#ff8a2e']:['#ff9b2f','#ffd21e'],hot:1.8,add:1,r:.45*f.size,up:2.2,v:.4,s:.35,grow:.3,life:.6});
  a.bm=(a.bm??rnd(3,5))-dt;if(ph<2||a.bm>0||!f.gr||f.atk||f.down>0)return false;
  const S=BOSS.set[f.def.id]||BOSS.set.friend,M=ph===3?[...S[0],...S[1]]:S[0],k=pick(M.filter(m=>m!==a.lm))||M[0];if(MOVE[k](f,a,o)){a.lm=k;a.bm=rnd(...BOSS.pause[ph-2]);return true;}a.bm=.8;return false; }
