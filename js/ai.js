// Crowd brain: picks targets, takes turns to attack, circles, dodges walls and edges, uses special moves.
import { W, foes, UP } from './world.js';
import { cast, G, P } from './phys.js';
import { V, rnd, pick, clamp, damp, angDiff } from './util.js';
import { BOTS } from './data.js';
import { solidCover, behind, coverAt, around } from './cover.js';
import { bossMind, lobAt } from './boss.js';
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
  const a=f.ai;if(!a||!f.alive)return;a.t-=dt;a.cool-=dt;a.spec-=dt;a.sideT-=dt;a.avoid-=dt;a.grabT-=dt;a.ab-=dt;if(!f.can){a.tok=null;f.move.set(0,0,0);if(f.stun>0||f.down>0){f.wantG=false;a.gd=0;}return;}
  if(a.busy){a.busy(dt);return;}
  if(a.t<=0||!a.tg||!a.tg.alive||a.tg.ghost>0||a.tg.safe>0){a.t=rnd(.5,1.1);let b=null,bs=1e9;for(const o of foes(f)){if(o.ghost>0||o.safe>0)continue;const n=W.fighters.reduce((s,x)=>s+(x!==f&&x.ai?.tg===o),0);const s=o.cp.distanceTo(f.cp)+n*(f.team===0?2.2:.9)+(o.down>0?1.5:0)+rnd(1.2)-(o.human?.8:0);if(s<bs){bs=s;b=o;}}if(b!==a.tg)a.tok=null;a.tg=b;}
  const o=a.tg;f.sprint=false; if(!o){if(W.pl&&W.pl!==f&&f.team===W.pl.team){d.copy(W.pl.cp).sub(f.cp).setY(0);const L=d.length();f.move.copy(L>3?d.divideScalar(L):d.set(0,0,0));steer(f,a,dt);}else f.move.set(0,0,0);return;}
  d.copy(o.cp).sub(f.cp);const dy=d.y;d.y=0;const L=d.length();d.divideScalar(L||1);
  if(f.boss&&f.team!==0&&bossMind(f,a,o,L,dt))return;
  if(defend(f,a,dt))return;
  // friends use their special move when it makes sense
  if(f.def.ability&&f.abCd<=0&&a.ab<=0){const near=foes(f).filter(x=>x.cp.distanceTo(f.cp)<4.4).length,k=f.def.ability;const ok=k==='ram'?1:k==='ghost'?f.hp<f.maxHp*.45:k==='slime'?L<9&&L>2.5:k==='fringe'?L<6.5&&L>2:k==='dash'?L<7&&L>2.5:k==='scooter'?L<11&&L>3&&Math.abs(dy)<1:k==='stag'?L<11&&L>2.5:near>=(foes(f).length>4?2:1);if(ok){f.yaw=Math.atan2(d.x,d.z);if(useAbility(f))a.ab=rnd(2,6);}}
  if(f.ghost>0){f.move.copy(d).multiplyScalar(-1);steer(f,a,dt);return;}
  // king of the hill: first of all into the circle, then fight there
  if(W.hill&&!f.atk){const h=W.hill,q=Math.hypot(h.p.x-f.cp.x,h.p.z-f.cp.z),lvl=Math.abs(h.p.y-f.gy)<1.3;a.hx??=rnd(-1.9,1.9);a.hz??=rnd(-1.9,1.9);const there=o.cp.distanceTo(h.p)<h.r+2.5;
    if((q>h.r*.8||!lvl)&&(L>2.6||!there&&L>1.7)){a.tok=null;a.item&&(a.item.claim=null,a.item=null);if(W.nav&&floors(f,a,{cp:hp.copy(h.p).setY(h.p.y+.6),gy:h.p.y,gr:true},q,dt))return;t.set(h.p.x+a.hx-f.cp.x,0,h.p.z+a.hz-f.cp.z);const s=t.length();f.move.copy(t.divideScalar(s||1));f.sprint=s>4;steer(f,a,dt);return;}
    if(!there&&L>4&&lvl){f.move.set(0,0,0);if(L<9)f.yaw+=angDiff(f.yaw,Math.atan2(d.x,d.z))*damp(6,dt);if(!f.w?.gun)return;}}
  if(W.nav&&!f.atk&&floors(f,a,o,L,dt)){a.tok=null;return;}
  // go for a weapon lying close by
  if(!f.w&&a.grabT<=0&&f.def.species!=='dino'&&!a.item){a.grabT=rnd(2,5);let b=null,bd=5.5;for(const i of W.items){if(i.weapon==='grenade')continue;const q=i.cp.distanceTo(f.cp)+Math.abs(i.cp.y-f.cp.y)*3;if(q<bd&&!i.claim){bd=q;b=i;}}if(b&&Math.random()<(f.team===0?.75:.5)){a.item=b;b.claim=f;a.itemT=2.6;}}
  if(a.item){a.itemT-=dt;const i=a.item;if(!i.body||a.itemT<0||L<1.3){i.claim=null;a.item=null;}else{t.copy(i.cp).sub(f.cp).setY(0);const q=t.length();if(q<1.15){f.grab();i.claim=null;a.item=null;}else{f.move.copy(t.divideScalar(q));steer(f,a,dt);return;}}}
  if(f.w?.gun){gun(f,a,o,L,dy,dt);return;}
  // specials
  if(a.spec<=0&&f.def.special&&f.gr&&!f.atk){const s=f.def.special;if((s==='tackle'&&L>2.6&&L<5.2)||(s==='lunge'&&L>1.6&&L<3.6)||(s==='leap'&&L>2.8&&L<7.5)||(s==='laser'&&L>3&&L<13)){a.spec=rnd(5,10)/(f.def.aggr||1)/(a.fast||1);SPEC[s](f,a,o);return;}a.spec=.6;}
  const lim=o.human?2+(W.hard||0):2,n=W.fighters.reduce((s,x)=>s+(x!==f&&x.ai?.tok===o),0);if(!a.tok&&a.cool<=0&&n<lim)a.tok=o;
  const reach=(f.w?.95+f.w.len*.5:1.12)*(.6+.4*f.size)+(o.size-1)*.35;
  if(a.tok){f.sprint=L>5;if(L>reach){f.move.copy(d);}else{f.move.set(0,0,0);if(!f.atk&&f.cd<=0&&!f.buf&&o.prot<=.05){if(a.wind===undefined){a.wind=rnd(.05,.22)/(f.def.aggr||1)/(a.fast||1);f.yaw=Math.atan2(d.x,d.z);}a.wind-=dt;if(a.wind<=0){a.wind=undefined;const k=choose(f,a,o);if(f.team!==0&&RISK.has(k))warned(f,a,o,k);else f.attack(k);a.combo++;if(a.combo>=(f.boss?4:a.max||(a.max=pick([1,2,2,3])))){a.combo=0;a.max=0;a.tok=null;a.cool=rnd(.7,2)/(f.def.aggr||1)/(a.fast||1)*(f.team===0?.45:1);}}}}
    if(L>7)a.tok=null;}
  else{if(a.sideT<=0){a.sideT=rnd(1,2.6);a.side*=Math.random()<.5?-1:1;}const R=f.boss?2:2.75;f.move.copy(d).multiplyScalar(clamp((L-R)*.9,-.75,1));if(L<R+2.2)f.move.add(t.set(d.z,0,-d.x).multiplyScalar(a.side*.42));const q=f.move.length();if(q>1)f.move.divideScalar(q);if(L<R+1.5&&!f.atk)f.yaw+=angDiff(f.yaw,Math.atan2(d.x,d.z))*damp(9,dt);}
  steer(f,a,dt);
}
function choose(f,a,o){ const n=f.def.species;if(n==='dino')return Math.random()<.32?'tailw':'bite';if(f.def.suit==='zombie'&&!f.w&&Math.random()<.4)return 'bite';if(f.boss&&Math.random()<.4)return f.w?'whirl':pick(['mega','round','kick']);if(f.team===0&&Math.random()<.18)return 'heavy';return Math.random()<.2?'kick':'light'; }
// ---- shooting. cover: from wall to wall, looks out and hides; flank: runs around to the side; open: moves and shoots. The magazine is changed behind a wall
const lvl=()=>clamp((W.level||1)-1,0,4)|0,eye=V(),aim=V(),sp=V(),via=V();
// what can be seen of the target from the height of the gun: the body, or only the head above a low wall
function sees(f,o,p){ eye.copy(p||f.cp);eye.y+=.30*f.size;for(const h of [.08,.52]){aim.copy(o.cp);aim.y+=h*o.size*(o.duck>.5?-.2:1);const L=t.copy(aim).sub(eye).length();if(!cast(eye,t.divideScalar(L||1),Math.max(.05,L-.35),G.STATIC))return aim;}return null; }
function go(f,a,p,dt,run){ t.copy(p).sub(f.cp).setY(0);const q=t.length();if(q<.28){f.move.set(0,0,0);return q;}
  // a wall on the way: round its corner
  if(q>.7){eye.copy(f.cp).setY(f.gy+.35);const h=cast(eye,m.copy(t).divideScalar(q),Math.min(q,3.2),G.STATIC),c=h&&coverAt(h.collider.handle);if(c){around(c,f.cp,p,via);t.copy(via).sub(f.cp).setY(0);t.divideScalar(t.length()||1);f.move.copy(t);f.sprint=run&&q>2;a.avoid=0;return q;}}f.move.copy(t.divideScalar(q));if(q<.7)f.move.multiplyScalar(.6);f.sprint=run&&q>1.6;steer(f,a,dt);return q; }
function pickCover(f,a,o,want){ let b=null,bs=1e9;for(const c of W.covers||[]){if(!solidCover(c)||Math.abs(c.p.y-f.gy)>1.2)continue;const q=Math.hypot(c.p.x-f.cp.x,c.p.z-f.cp.z),e=Math.hypot(c.p.x-o.cp.x,c.p.z-o.cp.z);if(q>13||e<3||W.fighters.some(x=>x!==f&&x.ai?.cv===c&&x.alive))continue;const s=q+Math.abs(e-want)*.8+(e<L0(f,o)?0:2.5)+rnd(1.5)+(c===a.cv?1.5:0);if(s<bs){bs=s;b=c;}}return b; }
const L0=(f,o)=>Math.hypot(o.cp.x-f.cp.x,o.cp.z-f.cp.z);
function gun(f,a,o,L,dy,dt){ const w=f.w,lv=lvl(),want=w.want||(w.pellets>1?3.5:6.5);f.yaw+=angDiff(f.yaw,Math.atan2(d.x,d.z))*damp(9,dt);
  a.lk=(a.lk||0)-dt;if(a.lk<=0){a.lk=rnd(.10,.17);const v=sees(f,o);if(v&&!a.vis)a.re=BOTS.react[lv]*rnd(.75,1.3)*(f.team===0?.7:1);a.vis=!!v;if(v)a.hy=v.y-o.cp.y;}if(a.vis)a.re-=dt;a.un=a.vis?0:(a.un||0)+dt;
  // a new plan from time to time, at once when he is hit in the open
  a.gt=(a.gt||0)-dt;if(a.gt<=0||a.gs==='cover'&&!solidCover(a.cv)||a.go!==o){a.go=o;const c=pickCover(f,a,o,want),r=Math.random();a.gs=c&&r<.62?'cover':r<.62+.10+.05*lv||a.un>2.5?'flank':'open';a.cv=a.gs==='cover'?c:null;a.gt=a.gs==='cover'?rnd(5,9):a.gs==='flank'?rnd(2.4,3.6):rnd(2,4);a.pk=0;a.out=false;a.side=pick([-1,1]);a.fa=pick([-1,1])*rnd(1.2,2.3);}
  // an empty gun: behind a wall first, then the hands
  const need=f.mag<=0||f.rel>0||!a.vis&&a.un>.6&&f.mag<w.mag*.4;if(need){const c=a.cv&&solidCover(a.cv)?a.cv:a.rc&&solidCover(a.rc)?a.rc:(a.rc=pickCover(f,a,o,L));let q=9;if(c&&L0(f,{cp:c.p})<9)q=go(f,a,behind(c,o.cp,sp),dt,true);else{f.move.copy(d).multiplyScalar(L<want+3?-.8:0).add(t.set(d.z,0,-d.x).multiplyScalar(a.side*.6));const s=f.move.length();if(s>1)f.move.divideScalar(s);steer(f,a,dt);}
    a.nr=(a.nr||0)+dt;if(f.rel<=0&&f.mag<w.mag&&(q<.7||!c||a.nr>1.7||!a.vis&&q<2))f.reload();if(f.rel>0||f.mag<=0){bash(f,a,L);return;}}else a.nr=0;
  if(bash(f,a,L))return;let busy=false;
  if(a.gs==='cover'){const c=a.cv;a.pk-=dt;if(a.pk<=0){a.out=!a.out;a.pk=a.out?rnd(1.1,1.9):rnd(.6,1.3)*(1.1-.1*lv);if(a.out&&Math.random()<.3)a.side*=-1;}const q=go(f,a,behind(c,o.cp,sp,!c.low&&a.out||c.low&&a.un>1.2&&a.out?a.side:0),dt,true);busy=q>2.2;if(q<.5&&!a.vis&&a.un>3.5)a.gt=0;}
  else if(a.gs==='flank'){const y=o.yaw+a.fa;sp.set(o.cp.x+Math.sin(y)*want,f.cp.y,o.cp.z+Math.cos(y)*want);if(W.inside&&!W.inside(sp.x,sp.z,1)||go(f,a,sp,dt,true)<1){a.gs='open';a.gt=rnd(1.5,3);}busy=!a.vis||L>want+3;}
  else{if(a.sideT<=0){a.sideT=rnd(.8,2);a.side=pick([-1,1]);}f.move.copy(d).multiplyScalar(L>want+2||a.un>1?1:L<want-2.5?-.9:0).add(t.set(d.z,0,-d.x).multiplyScalar(a.side*.5));const q=f.move.length();if(q>1)f.move.divideScalar(q);steer(f,a,dt);}
  // a grenade for somebody who sits behind a wall
  if(BOTS.nade[lv]&&f.team!==0){a.nd=(a.nd??rnd(5,BOTS.nade[lv]))-dt;if(a.nd<=0&&(W.ndT||0)<W.t&&L>4.5&&L<14&&(a.un>1||Math.random()<dt*.5)&&f.gr){a.nd=BOTS.nade[lv]*rnd(.8,1.3);W.ndT=W.t+4;let T=.45,n=0;say('ГРАНАТА!',f.head().add(UP),'#ff4d5e',1.1);const p=o.cp.clone();a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can||T<=0){if(f.can)lobAt(f,p);f.atkThrow=.22;a.busy=null;}};return;}}
  f.aimY=clamp((dy+(a.hy||0)-.2)/(L||1),-.6,.6);const far=w.pellets>1?6.5:w.scope?40:17;if(!a.vis||a.re>0||L>far||busy&&!w.auto){a.lock=0;return;}
  const at=()=>t.copy(o.cp).setY(o.cp.y+(a.hy||.08)).sub(f.muzzle());
  // the rifle shows a red beam first; for the last moment it stays where it is, so there is time to step aside
  if(w.scope){if(f.rate>0)return;const T=BOTS.sniper[lv];if(!a.lock){a.lock=dt;play('charge',f.cp,1.5);}a.lock+=dt;f.move.multiplyScalar(.15);if(a.lock<T-.20||!a.ld)a.ld=at().normalize().clone();const m0=f.muzzle(),h=cast(m0,a.ld,40,G.STATIC);if((a.bt=(a.bt||0)-dt)<=0){a.bt=.05;tracer(m0,m0.clone().addScaledVector(a.ld,h?h.timeOfImpact:40),2,a.lock>T-.2?1.6:.55);emit({p:m0,k:'spark',c:'#ff5a4a',hot:3,s:.12+.25*a.lock/T,life:.08,add:1});}if(a.lock>=T){f.shoot(a.ld);a.lock=0;a.ld=null;if(a.gs==='cover'){a.out=false;a.pk=rnd(.8,1.4);}}return;}
  a.burst-=dt;if(a.burst<-rnd(.45,1.3)*(1.15-.08*lv))a.burst=w.auto?rnd(.4,1):.3;if(a.burst>0){const k=.012*BOTS.spread[lv]*(o.v.lengthSq()>12?1.6:1),v=at().normalize();v.x+=rnd(-k,k)*2;v.y+=rnd(-k,k);v.z+=rnd(-k,k)*2;f.shoot(v.normalize().clone());} }
const bash=(f,a,L)=>{if(L<1.15&&a.cool<=0&&!f.atk){a.cool=1.3;f.attack('bash');return true;}return false;};
// ---- defence: sees that a blow is coming and blocks or steps aside. The better the level the more often; a parry is rare
function defend(f,a,dt){ if(a.gd>0){a.gd-=dt;f.wantG=a.gd>0&&!f.atk;f.move.set(0,0,0);const o=a.dfr;if(o&&!o.gone){t.copy(o.cp).sub(f.cp);f.yaw=Math.atan2(t.x,t.z);}if(a.gd<=0){f.wantG=false;a.cool=Math.min(a.cool,rnd(0,.25));}return true;}
  f.wantG=false;a.gc=(a.gc||0)-dt;if(a.gc>0||f.w?.gun||f.atk||f.held||!f.gr||f.def.species==='dino')return false;const lv=lvl(),kb=(f.team===0?.30:BOTS.block[lv])*(DEF[f.def.suit]?.[0]??1)*(f.boss?.7:1),kd=(f.team===0?.10:BOTS.dodge[lv])*(DEF[f.def.suit]?.[1]??1);
  for(const o of foes(f)){const A=o.atk;if(!A||a.saw===A||A.t/A.a.t>A.a.hit[0]+.04||o.ghost>0)continue;t.copy(f.cp).sub(o.cp);if(Math.abs(t.y)>1.1)continue;t.y=0;const q=t.length();if(q>(A.a.reach||1.4)+1.1||t.dot(o.fwd())<q*.55)continue;a.saw=A;const r=Math.random();if(r<kd){a.gc=rnd(1.4,2.6);m.set(o.cp.z-f.cp.z,0,f.cp.x-o.cp.x).normalize().multiplyScalar(a.side);if(A.a.big)m.addScaledVector(t.normalize(),.8).normalize();f.dodge(m);a.cool=Math.min(a.cool,.2);return true;}
    if(r<kd+kb){a.dfr=o;a.gd=rnd(.40,.75);a.gc=a.gd+rnd(1.1,2.4)-.15*lv;f.gA0=Math.random()<BOTS.parry[lv]?0:W.t+1;f.wantG=true;a.tok=null;return true;}}return false; }
const DEF={zombie:[.35,.2],robot:[1.25,.4],bandit:[.8,1.6],leather:[1,1]};
// a dangerous blow is announced: a mark over the head, a flash on the fist, then the blow
const RISK=new Set(['heavy','mega','whirl','round','hammer','tailw']);
function warned(f,a,o,k){ let T=BOTS.warn*(f.boss?1.15:1)/(1+.06*lvl());say('!',f.head().add(UP),'#ff4d5e',f.boss?1.2:.95);play('empty',f.cp,.7);f.sqv-=5;a.busy=dt=>{T-=dt;f.move.set(0,0,0);if(!f.can){a.busy=null;return;}if(T>.14)face(f,o);f.charge=f.w?.gun?-1:.3;emit({p:f.limb[0].p,k:'spark',c:['#ff4d5e','#ffb04a'],hot:3,s:.30,life:.08,add:1});if(T<=0){f.charge=-1;a.busy=null;f.attack(k);}}; }
// walls ahead, props to hop over, edges of the roof
const hole=(f,x,z,lo)=>{const h=cast(t.set(x,f.cp.y+.2,z),DN,lo,G.STATIC);return !h;},DN={x:0,y:-1,z:0};
const turn=(v,a)=>{const c=Math.cos(a),s=Math.sin(a),x=v.x*c+v.z*s,z=-v.x*s+v.z*c;v.x=x;v.z=z;return v;};
function steer(f,a,dt,goal){ if(W.strikes?.length&&(f.team===0||(a.wary??=Math.random()<.55)))for(const s of W.strikes){if(s.done||s.by&&s.by.team===f.team)continue;t.copy(f.cp).sub(s.p);if(Math.abs(t.y)>2)continue;t.y=0;const q=t.length();if(q<s.r+.5){f.move.copy(q>.1?t.divideScalar(q):t.set(1,0,0));f.sprint=true;break;}}
  for(const n of P.props)if(n.nade&&n.fuse<1.45&&(f.team===0||(a.wary??=Math.random()<.55))){t.copy(f.cp).sub(n.cp);if(Math.abs(t.y)>2)continue;t.y=0;const q=t.length();if(q<4.8){f.move.copy(q>.1?t.divideScalar(q):t.set(1,0,0));f.sprint=true;break;}}
  if(f.move.lengthSq()<.01)return;m.copy(f.move).normalize();if(a.avoid>0){f.move.lerp(t.set(m.z*a.side,0,-m.x*a.side),.8);m.copy(f.move).normalize();}
  else if(Math.random()<.35){const p=t.copy(f.cp).setY(f.gy+.62*f.size);const h=cast(p,m,1.25,G.STATIC),cv=h&&W.covers&&coverAt(h.collider.handle);if(cv){around(cv,f.cp,a.tg?.cp||p,via);a.side=(via.x-f.cp.x)*m.z-(via.z-f.cp.z)*m.x>0?1:-1;a.avoid=.45;}else if(h){if(a.way&&f.gr&&Math.random()<.5)f.jump();else{a.side=pick([-1,1]);a.avoid=.45;}}else if(f.gr&&cast(p.setY(f.gy+.35*f.size),m,.8,G.PROP)&&Math.random()<.12)f.jump();}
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
