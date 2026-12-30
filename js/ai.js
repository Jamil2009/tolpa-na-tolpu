// Crowd brain: picks targets, takes turns to attack, circles, dodges walls and edges, uses special moves.
import { W, foes, UP } from './world.js';
import { cast, G } from './phys.js';
import { V, rnd, pick, clamp, damp, angDiff } from './util.js';
import { ENEMIES, ABILITIES } from './data.js';
import { useAbility, tracer, rayHit } from './abilities.js';
import { emit, FX, wave, say, shake, flashLight } from './fx.js';
import { play } from './audio.js';
const d=V(),m=V(),t=V(),hp=V();
// ---- the way to another floor: the shortest chain of way-points
const near=(p,gy)=>{let b=-1,bs=1e9;W.nav.forEach((n,i)=>{const dy=Math.abs(n.p.y-gy);if(dy>1.3)return;const s=Math.hypot(n.p.x-p.x,n.p.z-p.z)+dy*2;if(s<bs){bs=s;b=i;}});return b;};
function route(f,o){ if(!W.nav)return null;const a=near(f.cp,f.gy),b=near(o.cp,o.gy>-40?o.gy:o.cp.y-.6);if(a<0||b<0||a===b)return null;const N=W.nav,D=N.map(()=>1e9),pr=[],Q=new Set([a]);D[a]=0;while(Q.size){let i=-1;for(const q of Q)if(i<0||D[q]<D[i])i=q;Q.delete(i);if(i===b)break;for(const j of N[i].l){const c=D[i]+N[i].p.distanceTo(N[j].p)+Math.abs(N[i].p.y-N[j].p.y);if(c<D[j]){D[j]=c;pr[j]=i;Q.add(j);}}}if(D[b]>1e8)return null;const w=[b];while(w[0]!==a)w.unshift(pr[w[0]]);
  if(w.length>1){const A=N[w[0]].p,B=N[w[1]].p,ab=t.copy(B).sub(A),k=((f.cp.x-A.x)*ab.x+(f.cp.z-A.z)*ab.z)/(ab.x*ab.x+ab.z*ab.z||1);if(k>.15||Math.hypot(f.cp.x-A.x,f.cp.z-A.z)<1.2)w.shift();}return w.map(i=>N[i].p); }
function floors(f,a,o,L,dt){ const dy=o.gy>-40&&o.gr?o.gy-f.gy:a.dy||0;a.dy=dy;a.rt=(a.rt||0)-dt;const deadly=W.holes||W.killY!==undefined;
  if(!a.way){if(a.rt>0)return false;let need=Math.abs(dy)>1.25&&f.gr&&!(dy<0&&!deadly);if(!need&&L>4){const h=cast(t.copy(f.cp),m.copy(o.cp).sub(f.cp).normalize(),L*.96,G.STATIC);need=!!h&&f.gr;}a.rt=need?.9:.5;if(!need)return false;const w=route(f,o);if(!w||!w.length)return false;a.way=w;a.wi=0;a.wt=0;a.goal=o.gy;}
  a.wt+=dt;const p=a.way[a.wi];if(!p||a.wt>4||Math.abs(o.gy-a.goal)>2.2&&o.gr||L<2.2&&Math.abs(dy)<1){a.way=null;a.rt=a.wt>4?1.5:.2;return false;}
  t.copy(p).sub(f.cp).setY(0);const q=t.length();if(q<.9){a.wi++;a.wt=0;return true;}f.move.copy(t.divideScalar(q));f.sprint=q>3;steer(f,a,dt,p);return true; }
export function mind(f){ f.ai={t:rnd(.3),tg:null,tok:null,cool:rnd(.3,1.4),combo:0,side:pick([-1,1]),spec:rnd(3,7),sideT:0,avoid:0,look:rnd(1,4),grabT:rnd(1,5),burst:0,ab:rnd(3,8)}; }
export function think(f,dt){
  const a=f.ai;if(!a||!f.alive)return;a.t-=dt;a.cool-=dt;a.spec-=dt;a.sideT-=dt;a.avoid-=dt;a.grabT-=dt;a.ab-=dt;if(!f.can){a.tok=null;f.move.set(0,0,0);return;}
  if(a.busy){a.busy(dt);return;}
  if(a.t<=0||!a.tg||!a.tg.alive||a.tg.ghost>0||a.tg.safe>0){a.t=rnd(.5,1.1);let b=null,bs=1e9;for(const o of foes(f)){if(o.ghost>0||o.safe>0)continue;const n=W.fighters.reduce((s,x)=>s+(x!==f&&x.ai?.tg===o),0);const s=o.cp.distanceTo(f.cp)+n*(f.team===0?2.2:.9)+(o.down>0?1.5:0)+rnd(1.2)-(o.human?.8:0);if(s<bs){bs=s;b=o;}}if(b!==a.tg)a.tok=null;a.tg=b;}
  const o=a.tg;f.sprint=false; if(!o){if(W.pl&&W.pl!==f&&f.team===W.pl.team){d.copy(W.pl.cp).sub(f.cp).setY(0);const L=d.length();f.move.copy(L>3?d.divideScalar(L):d.set(0,0,0));steer(f,a,dt);}else f.move.set(0,0,0);return;}
  d.copy(o.cp).sub(f.cp);const dy=d.y;d.y=0;const L=d.length();d.divideScalar(L||1);
  // friends use their special move when it makes sense
  if(f.def.ability&&f.abCd<=0&&a.ab<=0){const near=foes(f).filter(x=>x.cp.distanceTo(f.cp)<4.4).length,k=f.def.ability;const ok=k==='ram'?1:k==='ghost'?f.hp<f.maxHp*.45:k==='slime'?L<9&&L>2.5:k==='fringe'?L<6.5&&L>2:k==='dash'?L<7&&L>2.5:near>=(foes(f).length>4?2:1);if(ok){f.yaw=Math.atan2(d.x,d.z);if(useAbility(f))a.ab=rnd(2,6);}}
  if(f.ghost>0){f.move.copy(d).multiplyScalar(-1);steer(f,a,dt);return;}
  // king of the hill: first of all into the circle, then fight there
  if(W.hill&&!f.atk){const h=W.hill,q=Math.hypot(h.p.x-f.cp.x,h.p.z-f.cp.z),lvl=Math.abs(h.p.y-f.gy)<1.3;a.hx??=rnd(-1.9,1.9);a.hz??=rnd(-1.9,1.9);const there=o.cp.distanceTo(h.p)<h.r+2.5;
    if((q>h.r*.8||!lvl)&&(L>2.6||!there&&L>1.7)){a.tok=null;a.item&&(a.item.claim=null,a.item=null);if(W.nav&&floors(f,a,{cp:hp.copy(h.p).setY(h.p.y+.6),gy:h.p.y,gr:true},q,dt))return;t.set(h.p.x+a.hx-f.cp.x,0,h.p.z+a.hz-f.cp.z);const s=t.length();f.move.copy(t.divideScalar(s||1));f.sprint=s>4;steer(f,a,dt);return;}
    if(!there&&L>4&&lvl){f.move.set(0,0,0);if(L<9)f.yaw+=angDiff(f.yaw,Math.atan2(d.x,d.z))*damp(6,dt);if(!f.w?.gun)return;}}
  if(W.nav&&!f.atk&&floors(f,a,o,L,dt)){a.tok=null;return;}
  // go for a weapon lying close by
  if(!f.w&&a.grabT<=0&&f.def.species!=='dino'&&!a.item){a.grabT=rnd(2,5);let b=null,bd=5.5;for(const i of W.items){const q=i.cp.distanceTo(f.cp)+Math.abs(i.cp.y-f.cp.y)*3;if(q<bd&&!i.claim){bd=q;b=i;}}if(b&&Math.random()<(f.team===0?.75:.5)){a.item=b;b.claim=f;a.itemT=2.6;}}
  if(a.item){a.itemT-=dt;const i=a.item;if(!i.body||a.itemT<0||L<1.3){i.claim=null;a.item=null;}else{t.copy(i.cp).sub(f.cp).setY(0);const q=t.length();if(q<1.15){f.grab();i.claim=null;a.item=null;}else{f.move.copy(t.divideScalar(q));steer(f,a,dt);return;}}}
  if(f.w?.gun){gun(f,a,o,L,dy,dt);return;}
  // specials
  if(a.spec<=0&&f.def.special&&f.gr&&!f.atk){const s=f.def.special;if((s==='tackle'&&L>2.6&&L<5.2)||(s==='lunge'&&L>1.6&&L<3.6)||(s==='leap'&&L>2.8&&L<7.5)||(s==='laser'&&L>3&&L<13)){a.spec=rnd(5,10)/(f.def.aggr||1)/(a.fast||1);SPEC[s](f,a,o);return;}a.spec=.6;}
  const lim=o.human?2+(W.hard||0):2,n=W.fighters.reduce((s,x)=>s+(x!==f&&x.ai?.tok===o),0);if(!a.tok&&a.cool<=0&&n<lim)a.tok=o;
  const reach=(f.w?.95+f.w.len*.5:1.12)*(.6+.4*f.size)+(o.size-1)*.35;
  if(a.tok){f.sprint=L>5;if(L>reach){f.move.copy(d);}else{f.move.set(0,0,0);if(!f.atk&&f.cd<=0&&!f.buf&&o.prot<=.05){if(a.wind===undefined){a.wind=rnd(.05,.22)/(f.def.aggr||1)/(a.fast||1);f.yaw=Math.atan2(d.x,d.z);}a.wind-=dt;if(a.wind<=0){a.wind=undefined;f.attack(choose(f,a,o));a.combo++;if(a.combo>=(f.boss?4:a.max||(a.max=pick([1,2,2,3])))){a.combo=0;a.max=0;a.tok=null;a.cool=rnd(.7,2)/(f.def.aggr||1)/(a.fast||1)*(f.team===0?.45:1);}}}}
    if(L>7)a.tok=null;}
  else{if(a.sideT<=0){a.sideT=rnd(1,2.6);a.side*=Math.random()<.5?-1:1;}const R=f.boss?2:2.75;f.move.copy(d).multiplyScalar(clamp((L-R)*.9,-.75,1));if(L<R+2.2)f.move.add(t.set(d.z,0,-d.x).multiplyScalar(a.side*.42));const q=f.move.length();if(q>1)f.move.divideScalar(q);if(L<R+1.5&&!f.atk)f.yaw+=angDiff(f.yaw,Math.atan2(d.x,d.z))*damp(9,dt);}
  steer(f,a,dt);
}
function choose(f,a,o){ const n=f.def.species;if(n==='dino')return Math.random()<.32?'tailw':'bite';if(f.def.suit==='zombie'&&!f.w&&Math.random()<.4)return 'bite';if(f.boss&&Math.random()<.4)return f.w?'whirl':pick(['mega','round','kick']);if(f.team===0&&Math.random()<.18)return 'heavy';return Math.random()<.2?'kick':'light'; }
function gun(f,a,o,L,dy,dt){ const w=f.w;f.yaw+=angDiff(f.yaw,Math.atan2(d.x,d.z))*damp(9,dt);const want=w.pellets>1?3.5:6.5;if(a.sideT<=0){a.sideT=rnd(.8,2);a.side=pick([-1,1]);}f.move.copy(d).multiplyScalar(L>want+2?1:L<want-2.5?-.9:0).add(t.set(d.z,0,-d.x).multiplyScalar(a.side*.5));const q=f.move.length();if(q>1)f.move.divideScalar(q);steer(f,a,dt);f.aimY=clamp(dy/(L||1),-.6,.6);if(L<1.15&&a.cool<=0){a.cool=1.3;f.attack('bash');return;}a.burst-=dt;if(a.burst<-rnd(.5,1.5))a.burst=w.auto?rnd(.4,1):.3;if(a.burst>0&&L<w.mag*0+(w.pellets>1?6:15)){const h=cast(f.cp,t.copy(o.cp).sub(f.cp).normalize(),L,G.STATIC);if(!h)f.shoot(t.copy(o.cp).sub(f.muzzle()).normalize());} }
// walls ahead, props to hop over, edges of the roof
const hole=(f,x,z,lo)=>{const h=cast(t.set(x,f.cp.y+.2,z),DN,lo,G.STATIC);return !h;},DN={x:0,y:-1,z:0};
const turn=(v,a)=>{const c=Math.cos(a),s=Math.sin(a),x=v.x*c+v.z*s,z=-v.x*s+v.z*c;v.x=x;v.z=z;return v;};
function steer(f,a,dt,goal){ if(W.strikes?.length&&(f.team===0||(a.wary??=Math.random()<.55)))for(const s of W.strikes){if(s.done)continue;t.copy(f.cp).sub(s.p);if(Math.abs(t.y)>2)continue;t.y=0;const q=t.length();if(q<s.r+.5){f.move.copy(q>.1?t.divideScalar(q):t.set(1,0,0));f.sprint=true;break;}}
  if(f.move.lengthSq()<.01)return;m.copy(f.move).normalize();if(a.avoid>0){f.move.lerp(t.set(m.z*a.side,0,-m.x*a.side),.8);m.copy(f.move).normalize();}
  else if(Math.random()<.35){const p=t.copy(f.cp).setY(f.gy+.62*f.size);const h=cast(p,m,1.25,G.STATIC);if(h){if(a.way&&f.gr&&Math.random()<.5)f.jump();else{a.side=pick([-1,1]);a.avoid=.45;}}else if(f.gr&&cast(p.setY(f.gy+.35*f.size),m,.8,G.PROP)&&Math.random()<.12)f.jump();}
  // a tile that is about to drop: leave it
  if(W.tileAt){const c=W.tileAt(f.cp);if(c&&c.s===1&&c.t<.9){const n=W.tileNear(f.cp,f.move);if(n){f.move.set(n.x-f.cp.x,0,n.z-f.cp.z).normalize();f.sprint=true;m.copy(f.move);if(c.t<.25&&f.gr)f.jump();}}}
  // never run over an edge: look for the nearest direction with ground under it
  if((W.killY!==undefined)&&f.gr){const lo=W.holes&&a.dy<-2?9:2.6,R=1.25+.10*Math.hypot(f.v.x,f.v.z);if(hole(f,f.cp.x+m.x*R,f.cp.z+m.z*R,lo)){const L=Math.max(.6,f.move.length());let ok=false;for(const k of [.55,-.55,1.1,-1.1,1.8,-1.8,2.6]){const q=turn(m.clone(),k*a.side);if(!hole(f,f.cp.x+q.x*R,f.cp.z+q.z*R,lo)){f.move.copy(q).multiplyScalar(L);ok=true;break;}}if(!ok)f.move.multiplyScalar(-.4);f.sprint=false;}} }
const face=(f,o)=>{t.copy(o.cp).sub(f.cp).setY(0).normalize();f.yaw=Math.atan2(t.x,t.z);return t.clone();};
const SPEC={
  tackle(f,a,o){let T=.42;say('!',f.head().add(UP),'#ff4d5e',.8);f.sqv-=5;a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}face(f,o);if(T<=0){a.busy=null;f.push(0,4.2,0);const q=face(f,o);f.move.copy(q);f.airT=.2;f.startDive();}};},
  lunge(f,a,o){let T=.5;play('roar',f.cp,1.5);f.sqv-=5;a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}const q=face(f,o);if(T<=0){a.busy=null;f.push(q.x*6,2.6,q.z*6);f.attack('bite');}};},
  leap(f,a,o){let T=.55,ph=0;play('roar',f.cp,1.1);say('!',f.head().add(UP),'#ff4d5e',.9);f.sqv-=9;a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}if(!ph){const q=face(f,o);if(T<=0){ph=1;T=1.4;const L=o.cp.distanceTo(f.cp);f.b.setLinvel({x:q.x*L*1.35,y:9.4,z:q.z*L*1.35},true);f.gr=false;}}else if(f.gr&&T<1.15||T<0){a.busy=null;const p=f.cp.clone().setY(f.gy+.05);wave(p,{r:2.6*f.size,c:'#ffcf8a',life:.4});FX.dust(p,1.4,W.dust);shake.add(.35);play('heavy',p,.8);for(const x of foes(f)){const q=x.cp.clone().sub(f.cp).setY(0),L=q.length();if(L<2*f.size)x.hit(f,{dmg:15*f.power,dir:q.normalize(),f:8,up:6,kd:1,p:x.cp});}}};},
  laser(f,a,o){let T=.75,ph=0;const dir=V();play('charge',f.cp);a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}const e=f.head().addScaledVector(f.fwd(),.32);if(!ph){if(T>.22){face(f,o);dir.copy(o.cp).sub(e).normalize();}emit({p:e,k:'spark',c:'#ff3a5e',hot:3,s:.5*(1-T),life:.08,add:1});tracer(e,e.clone().addScaledVector(dir,14),false,.4);if(T<=0){ph=1;T=.30;play('laser',f.cp);flashLight(e,'#5ff',20,.3,9);}}else{const h=cast(e,dir,16,G.STATIC),[x,L]=rayHit(e,dir,h?h.timeOfImpact:16,foes(f));const q=e.clone().addScaledVector(dir,L);tracer(e,q,true,4);emit({p:q,n:2,k:'spark',c:'#7ff',hot:3,v:4,s:.2,life:.2,add:1,g:6});if(x&&!ph2.has(f)){ph2.add(f);x.hit(f,{dmg:16*f.power,dir:V(dir.x,0,dir.z).normalize(),f:8,up:3.5,kd:.6,p:q});}if(T<=0){ph2.delete(f);a.busy=null;}}};},
};
const ph2=new Set();
