// One big event in the middle of a fight, its own on every map. The host decides when; strikes and wind reach the guests by themselves, 'ev' brings the title and the light.
import { W } from './world.js';
import { V, rnd, pick, clamp, lerp } from './util.js';
import { cast, G } from './phys.js';
import { strike, gust } from './hazards.js';
import { sun, hemi, scene, renderer } from './gfx.js';
import { emit, FX, shake, screen, flashLight } from './fx.js';
import { play, crowd } from './audio.js';
import { announce, N } from './net.js';
const DN={x:0,y:-1,z:0}; let E=null,t=0,wait=0,did=0,on=()=>{},L0=null,dk=0,dkT=0;
const live=()=>W.fighters.filter(f=>!f.gone&&!f.dead),who=()=>{const F=live(),h=F.filter(f=>f.human||f.isPlayer);return h.length&&Math.random()<.5?pick(h):pick(F);};
const floor=(x,y,z)=>{if(W.inside&&!W.inside(x,z,.6))return null;const h=cast({x,y:y+1.4,z},DN,7,G.STATIC);return h?y+1.4-h.timeOfImpact:null;};
const drop=(k,r,T,sp=2)=>{const f=who();if(!f)return;const x=f.cp.x+f.v.x*.6+rnd(-sp,sp),z=f.cp.z+f.v.z*.6+rnd(-sp,sp),y=floor(x,f.cp.y,z);if(y!==null)strike(k,x,y,z,r,T);};
// something heavy crosses the whole arena along a marked lane
function lane(kind,len,r,speed,T){ const f=who();if(!f)return;const a=rnd(6.28),sx=Math.sin(a),sz=Math.cos(a),y=floor(f.cp.x,f.cp.y,f.cp.z);if(y===null)return;for(let i=0;i<7;i++){const k=(i-3)*len/8,x=f.cp.x+sx*k,z=f.cp.z+sz*k;if(floor(x,y,z)!==null)strike('lane',x,y,z,r,T+(i-3+4)*len/8/speed*.8);}strike(kind,f.cp.x-sx*len/2,y,f.cp.z-sz*len/2,r,T,speed,a); }
export const EVENTS={
  yard:{n:'Тачка без тормозов!',s:'Беги с полосы: Толян забыл ручник',T:9,at:[.2,3,5.8],go(){lane('car',34,1.5,21,1.5);}},
  grave:{n:'Полночь!',s:'Земля шевелится. Не стой на месте',T:13,dark:.30,c:'#7dff9a',every:.62,go(){drop('hands',1.35,1.15,2.6);},once(){for(let i=0;i<3;i++)setTimeout(()=>play('bell',null,1),i*900);play('roar',null,.6);}},
  jungle:{n:'Метеоритный дождь!',s:'Динозавры это уже видели',T:11,dark:.55,c:'#ff8a4a',every:.55,go(){drop('meteor',2.1,1.45,3.4);},once(){play('roar',null,.5);shake.add(.5);}},
  neon:{n:'Блэкаут!',s:'Город вырубило. Пол бьёт током',T:12,dark:.12,c:'#3a6aff',every:.85,go(){drop('zap',2.4,1.25,2.6);},once(){play('off');},over(){play('ready');screen.white=.55;}},
  roof:{n:'Шторм!',s:'Держись подальше от края',T:13,dark:.42,c:'#9aa8ff',every:1.15,go(i){if(i%4===0&&!W.gust)gust(rnd(6.28),4.6,1.1,2.3);else drop('bolt',1.8,1.25,3);},once(){play('heavy',null,.4);}},
  show:{n:'Мяч-гигант!',s:'Он не тормозит. Прыгай в сторону',T:12,at:[.2,3.4,6.6],go(){lane('ball',30,1.7,12,1.5);}},
};
export const eventOn=()=>!!E;
export function eventReset(ui){ E=null;t=0;did=0;wait=rnd(13,20);dk=dkT=0;on=ui||(()=>{});light(0,true); }
export const eventRound=n=>{if(!did)wait=n>1?rnd(6,11):Math.max(wait,16);};
export function eventStart(k){ const e=EVENTS[k];if(!e||E)return;E=e;t=0;e.i=0;e.nx=0;did++;dkT=e.dark?1:0;on(e.n,e.s);play('siren');crowd(.7);shake.add(.3);e.once?.();if(W.net&&N.host)announce('ev',k); }
// the light goes down for a while and comes back
function light(k,now){ if(now){if(L0){sun.intensity=L0.s;hemi.intensity=L0.h;scene.environmentIntensity=L0.e;scene.backgroundIntensity=L0.b;scene.fog?.color.copy(L0.f);L0=null;}return;}
  if(!L0){if(k<=0)return;L0={s:sun.intensity,h:hemi.intensity,e:scene.environmentIntensity,b:scene.backgroundIntensity,f:scene.fog?.color.clone()};}
  const d=lerp(1,LD,k);sun.intensity=L0.s*d;hemi.intensity=L0.h*lerp(1,.5+LD*.5,k);scene.environmentIntensity=L0.e*lerp(1,.35+LD*.65,k);scene.backgroundIntensity=L0.b*d;if(scene.fog&&L0.f)scene.fog.color.copy(L0.f).multiplyScalar(lerp(1,Math.max(.12,LD),k));if(k<=0)L0=null; }
let LD=1;
export function eventTick(dt,k,single){ // k: the map; single: a match of one round
  if(E||dk>0){if(E?.dark)LD=E.dark;const q=dkT;dk=lerp(dk,q,1-Math.exp(-dt*(q?3.5:2.4)));if(!q&&dk<.02)dk=0;light(E===EVENTS.neon&&t<.7&&Math.random()<.4?dk*.2:dk);}
  if(!E){if(W.client||!W.playing||did>=(single?3:1))return;wait-=dt;if(wait<=0&&live().some(f=>f.team)){eventStart(k);wait=rnd(38,50);}return;}
  t+=dt;const T=E.T;if(!W.client&&W.playing){if(E.at){while(E.i<E.at.length&&t>E.at[E.i]){E.go(E.i);E.i++;}}else if(t>1&&t<T-1.5&&(E.nx-=dt)<=0){E.nx=E.every*(1.15-.07*(W.level||1));E.go(E.i++);}}
  if(E===EVENTS.roof&&W.pl&&Math.random()<dt*50)emit({p:V(W.pl.cp.x+rnd(-8,8),W.pl.cp.y+rnd(2,6),W.pl.cp.z+rnd(-8,8)),k:'streak',c:'#b8c8ff',d:V(2,-20,1),s:.9,grow:1,al:.5,life:.35,drag:0,spin:0,st:.06});
  if(t>T){E.over?.();E=null;dkT=0;} }
