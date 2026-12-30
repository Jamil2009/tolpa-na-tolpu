// The match: fixed-step physics loop, camera, rounds, player control and everything that ties the systems together.
import * as THREE from 'three';
import { scene, camera, render, time, Q, governor, followSun, warm, prepare, setSky, proc, post, trash, sweep } from './gfx.js';
import { P, G, GR, resetWorld, cast, snapshotProps, drawProps, prop, cyl } from './phys.js';
import { W, foes, mates, slowmo, hitstop, UP } from './world.js';
import { Fighter, dropItem, removeItem, dropFood } from './fighter.js';
import { FIGHTERS, ENEMIES, MODES, WEAPONS, ABILITIES } from './data.js';
import { V, rnd, pick, clamp, lerp, damp, angDiff, smooth } from './util.js';
import { I, poll, took, steering, reset as resetInput } from './input.js';
import { emit, FX, wave, say, puddle, Ribbon, shake, screen, updateFx, clearFx, primeLights } from './fx.js';
import { play, listen, music } from './audio.js';
import { mind, think } from './ai.js';
import { useAbility, endGhost, updateActs, clearActs, updateTracers, hideTracers, sampleSet, explode } from './abilities.js';
import { loadMap, tickMap, unloadMap, refillBarrels } from './maps.js';
import { at } from './build.js';
import { tex, enemyFace, buildBody, buildWeapon, buildFood, texturesReady } from './models.js';
import { mirror, mirrored, wxOff } from './wx.js';
import { hazards, tickHaz, resetHaz, shatter } from './hazards.js';
import { N, startNet, endNet, mapReady, welcome, announce, redo, propGone, netFrame } from './net.js';
import { PERKS, applyLevel, gain, store, save } from './perks.js';

Fighter.prototype.end_ghost=function(){endGhost(this);};
Fighter.prototype.end_safe=function(){this.stun=0;};
export const M={ state:'menu',mode:null,size:null,map:null,round:0,rounds:[],queue:[],t:0,ko:0,lost:0,perks:[],ui:{},endT:0,switchT:0,sens:1 };
const cam={yaw:0,pitch:.26,dist:5.2,want:5.2,p:V(0,3,-8),look:V(),kick:0,fov:58,orbit:0,menu:false},t1=V(),t2=V(),t3=V();
export { cam }; W.look=V(0,0,1);W.lookY=0;W.kick=0;
const LOOKS={gopnik:[['#0e0e11','#e0303a'],['#1a1512','#2f6fe0'],['#15181a','#37a05a']],zombie:[['#34506a','#3a3a30'],['#5a2f2a','#3a3a30'],['#3f5a38','#33302a']],dino:[['#4d7a35','#1f3a1c'],['#8a4a26','#2a1a14'],['#35707a','#142c33']],robot:[['#59647a','#2ff3ff'],['#c9cdd6','#ff3a5e'],['#3b3f4a','#ffc02e']],bandit:[['#e9e6dd','#1a2338'],['#c9d3dd','#3a1a22'],['#e9e6dd','#232323']]};
const BOSS={gopnik:'Главный гопник Толян',zombie:'Дед из склепа',dino:'Ти-Рекс Рустам',robot:'Терминатор 3000',bandit:'Босс района'};
export const heroDef=id=>{const f=FIGHTERS.find(f=>f.id===id),o=store.face?.[id];return {...f,name:o?.name||f.name,species:'human',...(o?.img?{faceKey:o.img}:{head:o?.from||id})};};
// a friend's fighter as he looks for everybody (own photos stay on the own computer)
export const plainDef=(id,name,head)=>({...FIGHTERS.find(f=>f.id===id),...(name?{name}:{}),species:'human',head:FIGHTERS.some(f=>f.id===head)?head:id});
export const foeDef=(k,v)=>{const [c1,c2]=LOOKS[k][v%3];return {...ENEMIES[k],id:k,c1,c2,v:v%3,face:k==='dino'?null:enemyFace(k,v)};};

// ---- building a match
export function planRounds(size){ const [a,b]=size; if(b===Infinity)return null; if(b<=3)return [b,b,b]; if(b===7)return [3,4]; if(b===14)return [4,5,5]; return [6,7,8,9]; }
const list=n=>{const k=M.mode.enemy,o=[];for(let i=0;i<n;i++)o.push({k,v:Math.random()*3|0});return o;};
export function clearWorld(){ M.drop?.();wxOff();trash(scene);M.race?.dispose();M.race=null;clearActs();resetHaz();hideTracers();clearFx();for(const f of [...W.fighters])f.dispose();W.fighters.length=0;for(const p of P.props)p.mesh.removeFromParent();P.props.length=0;W.items.length=0;unloadMap();resetWorld();W.pl=null;W.t=0;W.freeze=W.slow=0;W.fixedTicks=[];W.stats={ko:0,combo:0,best:0,comboT:0,dmg:0,falls:0};W.playing=false;sweep(); }
export async function startMatch(heroId,modeId,size,prog=()=>{},opt={}){
  M.state='loading';clearWorld();endNet();M.net=N.on&&N.host;M.seats=null;M.pvp=!!(M.net&&opt.pvp);M.mode=MODES.find(m=>m.id===modeId);M.size=size;M.level=W.level=opt.level||1;M.hero=heroId;M.round=0;M.rounds=M.pvp?[Math.max(size[0],Math.ceil((N.peers.size+1)/2))]:planRounds(size);M.queue=[];M.perks=[];M.ko=0;M.lost=0;M.t=0;M.endT=0;M.perkN={};
  if(M.net){startNet();W.pvp=M.pvp;M.seats=[{me:1,id:N.me,hero:heroId,team:0,t:0},...[...N.peers.values()].map((p,i)=>({p,id:p.id,hero:p.hero,team:M.pvp?(i+1)%2:0,t:0}))];N.st='load';for(const p of N.peers.values()){p.ready=false;p.live=0;}N.go={map:modeId,size:[size[0],size[1]===Infinity?0:size[1]],level:M.level,pvp:M.pvp,tm:Object.fromEntries(M.seats.map(s=>[s.id,s.team]))};N.round=null;announce('go',N.go);}
  await prog(.15,'Строим карту…');M.map=await loadMap(modeId);if(M.net){N.mapN=P.nid;mapReady();}primeLights();prepare();await prog(.4,'Зовём друзей…');W.mode=M.mode;W.haz=M.map.haz;
  const others=FIGHTERS.filter(f=>f.id!==heroId).sort(()=>Math.random()-.5),A=M.map.ally;M.enemyFriends=[];
  const seats=M.seats?M.seats.slice(1):[],free=M.net?others.filter(f=>!seats.some(s=>s.hero===f.id)):others,team=[heroId];for(let i=1+seats.filter(s=>!s.team).length;i<size[0];i++)team.push((free.length?free:others)[(i-1)%(free.length||others.length)].id);if(M.net){M.seats[0].f=null;for(const [i,s] of seats.entries())seatFighter(s,i+1);}if(M.mode.enemy==='friends')M.enemyFriends=others.slice(size[0]-1).concat(others).map(f=>f.id);
  for(let i=0;i<team.length;i++){const [x,z,y]=A[i%A.length];const f=new Fighter(heroDef(team[i]),0,V(x,(y??at(x,z))+.5+i*.12,z),{variant:i,yaw:Math.PI,weapon:M.mode.start});f.yaw=Math.PI;applyLevel(f);f.abCd=i?rnd(3):0;if(i)mind(f);else{f.isPlayer=true;W.pl=f;if(M.seats){M.seats[0].f=f;f.name=f.def.name=N.nick;}}await prog(.5+.2*i/team.length);}
  for(const [i,[x,z,y]] of M.map.items.entries())if(!M.mode.start||i%2)dropItem(M.mode.weapons[i%M.mode.weapons.length],V(x,(y??at(x,z))+1.2,z));
  await prog(.72,'Готовим врагов…');nextRound(true);prepare();
  primeLights();cam.yaw=Math.PI;cam.pitch=.26;cam.menu=false;W.look.set(0,0,-1);cam.p.copy(W.pl.cp).add(V(0,7,11));cam.look.copy(W.pl.cp);
  // let everything settle and compile before the curtain opens
  for(let i=0;i<20;i++)step(1/60);await prog(.8,'Включаем свет…');draw(1,.016);await prewarm();await prog(.97);
  for(let ok=0,t0=performance.now(),t=t0;ok<6&&t-t0<2500;){draw(1,.016);render();await new Promise(r=>{requestAnimationFrame(r);setTimeout(r,250);});const n=performance.now();ok=n-t<45?ok+1:0;t=n;}
  if(M.net){const t0=performance.now();for(;;){const L=[...N.peers.values()],r=L.filter(p=>p.ready).length;if(r>=L.length||performance.now()-t0>50000)break;await prog(.98,`Ждём друзей: готовы ${r} из ${L.length}`);await new Promise(r=>setTimeout(r,200));}N.st='play';}
  M.state='play';W.playing=true;resetInput();M.intro=2.2;music(modeId);
}
// ---- online: places of the people in this match
const PLACE=(team,i)=>{const S=team?M.map.foe:M.map.ally,[x,z,y]=S[i%S.length];return V(x,(y??at(x,z))+.5+i*.05,z);};
function seatFighter(s,i,high){ const p=PLACE(s.team,i);if(high)p.y+=3;const f=new Fighter(s.me?heroDef(s.hero):plainDef(s.hero,s.p.nick),s.team,p,{variant:i,yaw:s.team?0:Math.PI,weapon:M.mode.start,tag:true});if(s.me)f.name=f.def.name=N.nick;f.yaw=s.team?Math.atan2(-p.x,-p.z):Math.PI;applyLevel(f,s.me?undefined:s.p.ups||{pow:0,hp:0,spd:0,ab:0});give(s,f);return f; }
function give(s,f){ s.f=f;s.t=0;s.out=false;f.ai=null;f.move.set(0,0,0);if(s.me){f.net=null;f.setRem(false);f.isPlayer=true;W.pl=f;}else{f.net=s.p;f.isPlayer=false;f.setRem(true);}redo(f); }
function seatsTick(dt){if(!M.seats)return; for(const s of M.seats){const f=s.f;if(f?.alive){if(s.p&&!s.p.live)f.prot=Math.max(f.prot,.3);continue;}s.t+=dt;if(s.t<1.4||s.out)continue;const n=mates(s.team).filter(o=>o.ai).sort((a,b)=>b.hp-a.hp)[0];if(!n){s.out=true;if(s.me)M.ui.toast?.('Ты выбыл до следующего раунда. Смотрим за друзьями');continue;}give(s,n);n.abCd=Math.min(n.abCd,1);n.prot=1.5;wave(n.cp.clone().setY(n.gy+.05),{r:2.2,c:'#ffd21e',life:.6});if(s.me){M.ui.takeover?.(n);play('ready');M.ui.weapon?.();}M.ui.team?.();}
  if(!mates(0).length&&!mates(0).some(f=>f.alive)){M.deadT=(M.deadT||0)+dt;if(M.deadT>1.6)finish(false);}else M.deadT=0; }
N.cb.joined=p=>{M.ui.lobby?.();M.ui.toast?.(`${p.nick} теперь с нами`);if(!M.net||!M.seats||!(M.state==='play'||M.state==='perk'||M.state==='loading'))return;const team=M.pvp&&M.seats.filter(s=>s.team).length<M.seats.filter(s=>!s.team).length?1:0;M.seats.push({p,id:p.id,hero:p.hero,team,t:0,out:false});N.go.tm[p.id]=team;welcome(p);};
N.cb.left=p=>{M.ui.toast?.(`${p.nick} вышел из игры`);const i=M.seats?.findIndex(s=>s.p===p)??-1;if(i<0)return;const f=M.seats[i].f;M.seats.splice(i,1);if(f?.alive){f.net=null;f.setRem(false);mind(f);redo(f);}};
N.cb.perk=(p,id)=>{const s=M.seats?.find(s=>s.p===p),k=PERKS.find(k=>k.id===id);if(!s||!k||s.perk||M.state!=='perk')return;s.perk=1;if(s.f?.alive){k.f(s.f,W);redo(s.f);}};
// ---- online: the match on a friend's computer
export async function joinMatch(go,hero,prog=()=>{}){
  M.state='loading';clearWorld();endNet();const m=MODES.find(m=>m.id===go.map)||MODES[0];M.net=true;M.seats=null;M.mode=m;M.size=[+go.size?.[0]||2,+go.size?.[1]||Infinity];M.level=W.level=clamp(go.level|0,1,5);M.hero=hero;M.round=0;M.rounds=null;M.queue=[];M.perks=[];M.ko=M.lost=M.t=M.endT=0;M.perkN={};M.boss=null;startNet();W.pvp=M.pvp=!!go.pvp;W.my=go.tm?.[N.me]?1:0;
  await prog(.15,'Строим карту…');M.map=await loadMap(m.id);mapReady();primeLights();prepare();W.mode=m;W.haz=M.map.haz;await prog(.55,'Собираем друзей…');N.loading=false;
  for(let t0=performance.now();!W.pl;){if(performance.now()-t0>70000||!N.on||N.hst==='lobby')throw new Error('Хозяин комнаты не отвечает');await new Promise(r=>setTimeout(r,120));}
  prepare();primeLights();aimCam();for(let i=0;i<10;i++)step(1/60);await prog(.8,'Включаем свет…');draw(1,.016);await prewarm();N.ready=true;
  for(let t0=performance.now();N.hst!=='play';){if(performance.now()-t0>70000||!N.on||N.hst==='lobby')throw new Error('Хозяин комнаты не отвечает');await prog(.98,'Ждём остальных…');await new Promise(r=>setTimeout(r,150));}
  N.st='play';M.state='play';W.playing=true;resetInput();M.intro=2.2;music(m.id);
}
const aimCam=()=>{const f=W.pl;cam.yaw=f.yaw;cam.pitch=.26;cam.menu=false;cam.orbit=0;W.look.set(Math.sin(f.yaw),0,Math.cos(f.yaw));cam.p.copy(f.cp).add(V(0,7,11));cam.look.copy(f.cp);};
N.cb.fighter=d=>{ let f=W.fighters.find(o=>o.id===d.id);const me=d.owner===N.me;if(!f){const def=d.hero?(me&&d.key===M.hero?{...heroDef(d.key),name:d.name}:plainDef(FIGHTERS.some(x=>x.id===d.key)?d.key:'king',d.name,d.head)):{...foeDef(LOOKS[d.key]?d.key:'gopnik',d.v),name:d.name};f=new Fighter(def,d.team,d.p,{id:d.id,rem:true,variant:d.v,size:d.size,boss:d.boss,hp:d.maxHp/def.hp,tag:d.tag,weapon:d.w});f.yaw=d.yaw;if(d.boss&&W.playing){M.boss=f;play('roar',null,.8);M.ui.boss?.(f);}}
  f.maxHp=d.maxHp;f.net=d.human&&!me?{}:null;if(f.isPlayer!==me||f.cdK===undefined){f.power=d.power;f.speed=d.speed;f.cdK=d.cdK;f.abK=d.abK;}
  if(me){if(W.pl!==f){const old=W.pl;if(old&&!old.gone){old.isPlayer=false;old.setRem(true);}f.setRem(false);f.isPlayer=true;W.pl=f;f.ctrl=1;f.prot=1.5;f.abCd=Math.min(f.abCd,1);f.move.set(0,0,0);if(W.playing){M.ui.takeover?.(f);play('ready');M.ui.weapon?.();}}}else if(W.pl===f){f.isPlayer=false;f.setRem(true);}
  if(W.playing)M.ui.team?.(); };
N.cb.event=(k,a)=>{ const id=i=>W.fighters.find(f=>f.id===+a[i]);
  if(k==='r'){M.round=+a[0]||1;M.rounds=a[1]?Array(clamp(+a[1]|0,1,12)).fill(0):null;M.total=+a[3]||0;M.ui.closePerks?.();if(!a[4]&&(W.playing||M.round===1)){M.ui.round?.(M.round,M.rounds?.length,!!a[2]);if(M.round>1)play('wave');}}
  else if(k==='q'){if(W.pl?.alive&&W.playing){const c=PERKS.filter(p=>!(p.id==='rocket'&&W.pl.rocket)).sort(()=>Math.random()-.5).slice(0,3);M.perks=c;M.ui.perks?.(c);}}
  else if(k==='k'){const f=id(1),s=id(0);if(!f)return;M.ui.feed?.(s,f,!!a[2]);if(f===M.boss){M.boss=null;M.ui.boss?.(null);}if(f.team!==W.my&&s===W.pl&&s)W.stats.ko++;setTimeout(()=>M.ui.team?.(),60);}
  else if(k==='e')finish(!!a[0]===!!W.my); };
N.cb.died=()=>{cam.dead=W.pl.cp.clone();cam.deadAt=performance.now();};N.cb.dropProp=o=>drop1(o);N.cb.crack=p=>crack(p);
// whom the camera follows: me, or a friend while I am out
const seen=()=>{const f=W.pl;if(f?.alive||!M.net||!W.playing)return f;if(M.outF!==f){M.outF=f;M.outT=performance.now();}if(performance.now()-M.outT<1500)return f;return mates(W.my).sort((a,b)=>(b.human?1:0)-(a.human?1:0))[0]||f;};
const kept={}; let keep=null; function sample(k,make){ if(kept[k])return;if(!keep){keep=new THREE.Group();scene.add(keep);}const o=make();kept[k]=o;o.traverse(m=>{m.frustumCulled=false;});o.scale.multiplyScalar(.25);o.position.set(rnd(-1,1),rnd(-.2,.6),rnd(-.5,.5));keep.add(o); }
const samples=mode=>[['ab',sampleSet],['fd',buildFood],...FIGHTERS.map((f,i)=>['h'+f.id,()=>buildBody(heroDef(f.id),i).root]),...(mode?[...mode.weapons.map(w=>['w'+w,()=>buildWeapon(w)]),...(mode.enemy!=='friends'?[0,1,2].map(v=>[mode.enemy+v,()=>buildBody(foeDef(mode.enemy,v),v).root]):[])]:[])];
// while somebody reads the menu, the fighters and weapons of the chosen map get ready one by one
let idleT,busy=0;for(const e of ['pointerdown','pointermove','keydown','wheel'])addEventListener(e,()=>{busy=performance.now();},{passive:true});export const idleStop=()=>clearTimeout(idleT);
export function idle(mode){ clearTimeout(idleT);const L=samples(mode).filter(([k])=>!kept[k]);const go=()=>{if(M.state!=='menu'||!L.length)return;if(performance.now()-busy<700){idleT=setTimeout(go,300);return;}const [k,f]=L.shift();sample(k,f);keep.visible=false;prepare(kept[k]);idleT=setTimeout(go,260);};idleT=setTimeout(go,900); }
async function prewarm(){ clearTimeout(idleT);for(const [k,f] of samples(M.mode))sample(k,f);
  const p=W.pl.cp.clone();keep.position.copy(p);keep.visible=true;for(const k of ['smoke','spark'])emit({p,k,add:k==='spark',life:3});wave(p,{});wave(p,{dark:1});puddle(p,1,3,0);say('БАМ!',p);const rb=new Ribbon('#fff',6);for(let i=0;i<4;i++)rb.push(p.clone().setX(p.x+i*.2),p.clone().setX(p.x+i*.2).setY(p.y+.4));rb.update(.001);updateFx(.01);
  await texturesReady();draw(1,.016);for(const f of W.fighters){f.bar.visible=true;f.bar.frustumCulled=false;}await warm();for(let i=0;i<5;i++){camera.rotation.set(-.25,i*Math.PI*.4,0,'YXZ');camera.updateMatrixWorld();render();await new Promise(r=>setTimeout(r));}camera.rotation.order='XYZ';keep.visible=false;rb.dispose();clearFx(); }
function nextRound(first){ M.round++;if(M.seats&&!first)for(const [i,s] of M.seats.entries())if(!s.f?.alive){seatFighter(s,i,true);if(s.me){M.ui.takeover?.(s.f,true);M.ui.weapon?.();}}const inf=!M.rounds,n=inf?Math.min(24,2+Math.ceil(M.round*1.35)):M.rounds[M.round-1];const last=!inf&&M.round===M.rounds.length,bossy=last&&M.rounds.length>1||inf&&M.round%4===0;M.lv=(inf?M.round*.09:(M.round-1)*.13)+(M.level-1)*.24;
  if(M.mode.enemy==='friends'||M.pvp){if(!M.enemyFriends.length)M.enemyFriends=FIGHTERS.map(f=>f.id).filter(i=>!M.seats?.some(s=>s.hero===i));M.queue=Array.from({length:M.pvp?Math.max(0,n-mates(1).length):n},(_,i)=>({f:M.enemyFriends[(i+(M.round-1)*n)%M.enemyFriends.length],boss:bossy&&i===0}));}else{M.queue=list(n);if(bossy)M.queue[0].boss=true;}
  M.total=n;W.hard=clamp((M.round/3|0)+((M.level-1)/2|0),0,3);M.spawnT=first?0:.6;const now=Math.min(M.queue.length,first?Math.min(4,cap()):0);for(let i=0;i<now;i++)spawn(M.queue.shift(),true);if(M.net){N.round=[M.round,M.rounds?.length||0,bossy?1:0,n];announce('r',...N.round);}M.ui.round?.(M.round,M.rounds?.length,bossy);if(!first)play('wave');
  if(!first){refillBarrels();for(const [i,[x,z,y]] of M.map.items.entries())if(W.items.length<9&&i%2===M.round%2)dropItem(pick(M.mode.weapons),V(x,(y??at(x,z))+5+i*.4,z));} }
const cap=()=>Math.max(4,Q.crowd-mates(0).length);
let sp=0; function spawn(q,quiet){ const S=M.map.foe,[x,z,y1]=S[sp++%S.length],y0=y1??at(x,z),b=q.boss,hard=1+(M.lv||0);const def=q.f?{...heroDef(q.f),hp:FIGHTERS.find(f=>f.id===q.f).hp*.72}:foeDef(q.k,q.v);if(b&&!q.f)def.name=BOSS[q.k];const big=!b&&!q.f&&M.level>2&&Math.random()<.06*M.level;
  const f=new Fighter(def,1,V(x+rnd(-.8,.8),y0+(quiet?.6:M.map.rise?.25:4.5),z+rnd(-.8,.8)),{boss:b,size:b?(q.k==='dino'?1.7:1.5):big?1.24:rnd(.95,1.06),hp:(b?5:big?2.2:1.15)*hard,power:(b?1.3:.82)*Math.sqrt(hard),variant:q.v||0,tag:!!q.f,weapon:!b&&M.mode.start&&WEAPONS[M.mode.start].gun&&q.k!=='dino'&&Math.random()<.4?M.mode.start:!q.f&&q.k!=='dino'&&Math.random()<.18+.06*M.level?pick(M.mode.weapons.filter(w=>!WEAPONS[w].gun)):null});
  mind(f);f.speed*=1+.035*(M.level-1);f.ai.fast=1+.16*(M.level-1);f.yaw=Math.atan2(-x,-z);f.abCd=rnd(4,8);f.prot=.6;f.ai.cool=rnd(1,2.2);if(M.map.rise&&!quiet){const p=f.cp.clone().setY(y0+.05);FX.dust(p,2,'#5a5044');emit({p,n:14,k:'puff',c:['#4a3b2c','#6b5a42'],v0:2,v:5,up:4,g:14,s:.16,grow:.7,life:.9,floor:1});f.push(0,8,0);}else if(!quiet)FX.poof(f.cp,'#ffd9e6');if(b){M.boss=f;play('roar',null,.8);slowmo(.5,.4);M.ui.boss?.(f);}return f; }

// ---- events coming from the fighters
Object.assign(W.on,{
  hit(src,o,dmg,dying){ if(src===W.pl){const s=W.stats;s.dmg+=dmg;s.combo++;s.comboT=2.4;s.best=Math.max(s.best,s.combo);M.ui.combo?.(s.combo);M.ui.mark?.(dying);} o.lastBy=src;o.lastT=W.t; },
  ko(f,src,fell){ if(!src&&f.lastBy&&W.t-f.lastT<4)src=f.lastBy;if(M.net)announce('k',src?.id||0,f.id,fell?1:0); if(f.team===1){M.ko++;if(src===W.pl)W.stats.ko++;if(src?.vamp&&src.alive){src.hp=Math.min(src.maxHp,src.hp+src.vamp);emit({p:src.cp,n:8,k:'star',c:'#7dff9a',s:.14,v:2,up:2,life:.7,g:3});}M.ui.feed?.(src,f,fell);if(fell)say('ПОЛЕТЕЛ!',f.cp.clone().setY(1.2),'#4fd8ff',1.3);if(!fell&&(f===M.boss||Math.random()<.3))dropFood(f.cp.clone().setY(f.cp.y+.4));if(f===M.boss){M.boss=null;M.ui.boss?.(null);slowmo(1.1,.22);shake.add(.8);}else if(src===W.pl&&!foes(W.pl).length&&!M.queue.length)slowmo(.9,.25);}
    else{M.lost++;M.ui.feed?.(src,f,fell);if(f===W.pl){if(!M.net)M.switchT=1.25;slowmo(.9,.3);cam.dead=f.cp.clone();}} M.ui.team?.(); },
  hurt(){M.ui.hurt?.();}, weapon(){M.ui.weapon?.();}, fell(f){if(f===W.pl){W.stats.falls++;M.ui.toast?.('Упал! Минус 25% здоровья');}}, ability(f){if(f===W.pl)M.ui.ability?.();},
  reinforce(){const have=new Set(mates(0).map(f=>f.def.id));const id=(FIGHTERS.filter(f=>!have.has(f.id)&&f.id!==M.hero).sort(()=>Math.random()-.5)[0]||pick(FIGHTERS)).id;const [x,z,y]=pick(M.map.ally);const f=new Fighter(heroDef(id),0,V(x,(y??at(x,z))+5,z),{weapon:M.mode.start});applyLevel(f);mind(f);M.ui.team?.();},
});
export function choosePerk(p){ if(M.net){play('ready');if(W.client){announce('pp',p.id);if(W.pl)p.f(W.pl,{fighters:[],on:{}});}else{const s=M.seats[0];if(!s.perk&&s.f?.alive)p.f(s.f,W);s.perk=1;}return;}p.f(W.pl,W);M.perkN[p.id]=(M.perkN[p.id]||0)+1;play('ready');M.state='play';nextRound(); }
function roundOver(){ // friends who were knocked out come back for the next round
  if(M.rounds&&M.round>=M.rounds.length){finish(true);return;} const alive=new Set(mates(0).map(f=>f.def.id));M.state='perk';M.back=true;
  for(const f of mates(0))f.hp=Math.min(f.maxHp,f.hp+f.maxHp*.35); if(mates(0).length<M.size[0]&&(!M.seats||M.seats.every(s=>s.f?.alive))){W.on.reinforce();}if(M.net){M.perkT=15;for(const s of M.seats)s.perk=0;announce('q');}
  const c=PERKS.filter(p=>!(p.id==='rocket'&&W.pl.rocket)&&!(p.id==='help'&&mates(0).length>=8)).sort(()=>Math.random()-.5).slice(0,3);M.perks=c;slowmo(.2);if(!M.net||W.pl?.alive)M.ui.perks?.(c); }
function finish(win){ if(M.state==='end')return;M.state='end';if(M.net&&!W.client){announce('e',win?0:1);setTimeout(()=>{if(M.state==='end'&&N.st==='play')N.st='end';},4500);}W.playing=false;const s=W.stats,inf=!M.rounds;let xp=s.ko*9+s.best*2+Math.min(120,s.dmg/12)+(win?60+(M.size[1]*3|0):15)+(inf?M.round*8:0);xp=Math.round(xp*(1+.3*(M.level-1)));const nx=win&&!inf&&M.level<5&&!M.pvp&&(M.net?M.level===(store.lv?.[M.mode.id]||1):M.level>=(store.lv?.[M.mode.id]||1));if(nx)(store.lv??={})[M.mode.id]=M.level+1;const up=gain(M.hero,xp);store.ko=(store.ko||0)+s.ko;if(win)store.wins=(store.wins||0)+1;let rec=false;if(inf){store.best??={};const k=M.mode.id;if(M.round-1>(store.best[k]||0)){store.best[k]=M.round-1;rec=true;}}save();play(win||rec?'win':'lose');music(null);
  if(win){for(const f of mates(W.my)){f.ai=null;f.move.set(0,0,0);f.isPlayer=false;f.pose=(o,T)=>{const a=Math.sin(T*9+f.breath);o.hr.set(-.36,1.18+.12*a,.10);o.hl.set(.36,1.18-.12*a,.10);o.st=1.25;};f.party=1;}cam.orbit=1;}
  setTimeout(()=>M.ui.result?.({win,xp,up,rec,nx,...s,round:M.round,t:M.t}),win?1500:900); }

// ---- the player
function control(dt){ const f=W.pl; const s=.0024*M.sens;cam.yaw-=I.dx*s;cam.pitch=clamp(cam.pitch+I.dy*s*.8,-.42,1.05);I.dx=I.dy=0;
  // on a phone the camera slowly turns after the stick by itself, so one thumb is enough to run around
  if(steering()&&store.set?.turn!==false&&I.y>-.35&&performance.now()-(I.lookT||0)>450)cam.yaw-=I.x*Math.abs(I.x)*dt*1.5;if(I.zoom){cam.want=clamp(cam.want+I.zoom*.5,3.2,8.5);I.zoom=0;}
  const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);W.look.set(sy,0,cy);W.lookY=-Math.sin(cam.pitch-.20);if(!f?.alive)return;f.move.set(sy*I.y-cy*I.x,0,cy*I.y+sy*I.x);f.sprint=I.sprint&&I.y>-.3;
  if(took('jump'))f.jump(); if(took('ability')){if(!useAbility(f)&&f.abCd>0)M.ui.notReady?.();} if(took('grab')&&f.ghost<=0)f.grab(); if(took('drop')){if(f.held)f.throwHeld();else if(f.wid&&f.can){const id=f.wid,d=W.look,p=f.cp.clone().addScaledVector(d,.6).setY(f.cp.y+.3);f.aimThrow();const q=f.fwd();f.setWeapon(null);dropItem(id,p,V(q.x*17,3.2,q.z*17),{by:f,hot:1.3,dmg:WEAPONS[id].gun?14:WEAPONS[id].dmg*1.1});f.atkThrow=.28;play('whoosh',f.cp,.8);}}
  if(took('reload'))f.reload(); if(f.ghost>0){I.hit.light=I.hit.heavy=I.hit.heavy_up=I.hit.kick=false;f.charge=-1;return;}
  if(took('kick'))f.held?f.throwHeld():f.attack('kick');
  const gun=f.w?.gun; if(took('light')){if(f.held)f.throwHeld();else if(!gun)f.attack('light');else fire(f);}else if(gun&&I.hold.light&&f.w.auto)fire(f);
  if(took('heavy')){if(f.held)f.throwHeld();else if(gun)f.attack('light');else if(f.can){f.charge=0;}} if(I.hit.heavy_up){I.hit.heavy_up=false;if(f.charge>=0)f.attack('heavy');}
  if(f.charge>=0&&!I.hold.heavy)f.charge=-1; }
function fire(f){ // aim from the camera, with a little help
  camera.getWorldDirection(t1);let best=null,bs=I.touch?.40:.085;for(const o of foes(f)){if(o.ghost>0||o.safe>0)continue;t2.copy(o.cp).sub(camera.position);const L=t2.length(),a=t2.angleTo(t1);if(L>30)continue;if(a-.35/L<bs){bs=a-.35/L;best=o;}} const mz=f.muzzle();if(best)t2.copy(best.cp).setY(best.cp.y+.1*best.size);else{const h=cast(camera.position,t1,60,G.STATIC);t2.copy(camera.position).addScaledVector(t1,h?Math.max(h.timeOfImpact,5):40);} t2.sub(mz).normalize();if(t2.dot(W.look)<.1)t2.copy(W.look);f.shoot(t2.clone()); }
function takeOver(){ const n=mates(0).sort((a,b)=>b.hp-a.hp)[0];if(!n){finish(false);return;}n.ai=null;n.isPlayer=true;W.pl=n;n.abCd=Math.min(n.abCd,1);n.prot=1.5;n.move.set(0,0,0);M.ui.takeover?.(n);wave(n.cp.clone().setY(n.gy+.05),{r:2.2,c:'#ffd21e',life:.6});play('ready');M.ui.weapon?.();M.ui.team?.(); }

// ---- one tick of the world
const drop1=o=>{propGone(o);for(const f of W.fighters)if(f.held===o)f.held=null;const i=P.props.indexOf(o);if(i>=0)P.props.splice(i,1);if(o.body){P.world.removeRigidBody(o.body);o.body=null;}o.mesh.removeFromParent();};
W.boom=o=>{W.lostBarrels.push(o.at);drop1(o);};
// a wooden crate gives in and shows what was inside
W.crush=(o,d)=>{ if(o.dead||!o.body||W.client)return;o.dead=true;o.rm=2;W.lostWood.push(o.wood);const p=o.cp.clone();W.rec?.('k',p,d);crack(p,d);drop1(o);const r=Math.random();if(r<.30)dropFood(p);else if(r<.48&&W.items.length<10)dropItem(pick(M.mode.weapons),p,V(0,5,0)); };
export function crack(p,d){ shatter(p,{n:12,c:['#b98a56','#a07044','#8a5e38','#d0a06a'],s:[.62,.05,.13],v:4.5,d});play('wood',p,.7);play('heavy',p,1.3);FX.dust(p,1.1,'#c9ab86'); }
function step(dt){ W.t+=dt;P.world.timestep=dt;const F=[...W.fighters];
  for(const f of F){f.pp.copy(f.cp);f.pq.copy(f.cq);}
  for(const f of F){if(f.gone)continue;if(f.ai&&(M.state==='play'||M.state==='perk'))think(f,dt);if(f.party&&f.gr&&Math.random()<dt*1.5)f.jump();if(f.rem)f.nstep(dt);else f.step(dt);}
  for(const t of W.fixedTicks)t(dt);
  P.world.step();
  for(const f of W.fighters){if(!f.b)continue;const t=f.b.translation(),r=f.b.rotation();if(!isFinite(t.x+t.y+t.z)){f.revive(W.safeSpot?.()||V(),Math.max(1,f.hp));continue;}f.cp.set(t.x,t.y,t.z);f.cq.set(r.x,r.y,r.z,r.w);}
  snapshotProps();
  if(!W.client)rough(dt);
  if(M.state==='play'&&!W.client)hazards(dt);tickHaz(dt);updateActs(dt); for(const k of ['comboT'])if(W.stats[k]>0&&(W.stats[k]-=dt)<=0){W.stats.combo=0;M.ui.combo?.(0);}
}
function rough(dt){
  // people knocked away knock over whoever they hit
  for(const f of [...W.fighters]){if(f.gone||!(f.flyT>0)||!f.fh)continue;const sp=f.v.length();if(sp<6)continue;for(const o of [...W.fighters]){if(o===f||o.gone||o.dead||f.fh.has(o)||o.ghost>0||o.safe>0||o.heldBy)continue;if(o.cp.distanceTo(f.cp)>.72*(f.size+o.size)/1.7*1.25)continue;f.fh.add(o);if(o.team===0&&f.thrown?.team===0)continue;const d=t1.set(f.v.x,0,f.v.z).normalize().clone(),src=f.thrown||f.lastBy;if(src&&src.team===o.team)continue;if(o.hit(src||null,{dmg:clamp(sp*1.1,5,14),dir:d,f:sp*.55,up:sp*.28,kd:sp>8?1:.4,p:o.cp,friendly:o.team===0})){play('heavy',o.cp,1.1);FX.hit(o.cp,d,1.1);if(!f.rem)f.b?.setLinvel({x:f.v.x*.6,y:f.v.y,z:f.v.z*.6},true);if(W.pl&&src===W.pl){shake.add(.2);say('СТРАЙК!',o.cp.clone().setY(o.cp.y+1),'#ffd21e',.9);}}}}
  for(const o of [...P.props]){if(!(o.hot>0))continue;o.hot-=dt;const v=o.body.linvel(),sp=Math.hypot(v.x,v.y,v.z);if(sp<4.5)continue;for(const f of [...W.fighters]){if(f===o.by||f.gone||f.dead||f.ghost>0||f.safe>0||(o.by&&f.team===o.by.team)||o.hits.has(f))continue;t2.copy(f.cp).sub(o.cp);if(Math.hypot(t2.x,t2.z)>o.r*.8+.42*f.size||Math.abs(t2.y)>.75*f.size+o.r*.6)continue;o.hits.set(f,1);const d=t1.set(v.x,0,v.z).normalize().clone();const k=clamp(o.mass/7,.5,1.6);if(f.hit(o.by,{dmg:o.dmg||(8+sp*.7)*k,dir:d,f:clamp(sp*.75*k,4,13),up:3+sp*.14,kd:sp*k>7?1:.4,p:o.cp})){play(o.snd||'wood',o.cp);play('heavy',o.cp,1.1);FX.hit(o.cp,d,1.4);if(o.by===W.pl){hitstop(.05);shake.add(.3);}if(o.wood&&sp>7){W.crush(o,d);break;}o.body?.setLinvel({x:v.x*-.18,y:Math.abs(v.y)*.4+2.5,z:v.z*-.18},true);}}}
  for(const o of [...P.props])if(o.cp.y<(W.killY??-9)){if(o.weapon){removeItem(o);if(M.map?.items&&M.state==='play'){const [x,z,y]=pick(M.map.items);dropItem(pick(M.mode.weapons),V(x,(y??at(x,z))+6,z));}}else{if(o.boom)W.lostBarrels.push(o.at);drop1(o);}}
  for(const o of [...P.props]){if(!o.body)continue;
    if(o.boom){if(o.hot>0){o.ht=(o.ht||0)+dt;const v=o.body.linvel();const dv=o.lv?Math.hypot(v.x-o.lv.x,v.y-o.lv.y,v.z-o.lv.z):0;o.lv=v;if(Math.random()<dt*40)emit({p:o.cp,k:'spark',c:'#ffb04a',hot:2,v:3,s:.12,life:.25,add:1,g:6});if(o.ht>1.25||o.ht>.10&&dv>4.5)explode(o);}else{o.ht=0;o.lv=null;}}
    if(o.wood&&!o.dead&&o.hot>0){const v=o.body.linvel(),dv=o.lv?Math.hypot(v.x-o.lv.x,v.y-o.lv.y,v.z-o.lv.z):0;o.lv={x:v.x,y:v.y,z:v.z};if(dv>9){W.crush(o);continue;}}
    if(o.food){if(W.t-o.born>22){FX.dust(o.cp,.4);drop1(o);continue;}if(W.t-o.born>.5)for(const f of W.fighters)if((f.team===0||M.pvp)&&f.alive&&f.down<=0&&f.hp<f.maxHp-1&&f.cp.distanceTo(o.cp)<.95){f.hp=Math.min(f.maxHp,f.hp+32);f.sqv+=4;play('ready',f.cp);say('НЯМ!',f.head().add(V(0,.7,0)),'#7dff9a',.9);emit({p:f.cp,n:9,k:'star',c:['#7dff9a','#fff'],s:.14,v:2.4,up:2,life:.7,g:3});o.rm=3;drop1(o);break;}} }
}
function rules(dt){ if(M.net&&W.client){if(M.state==='play')M.t+=dt;return;}if(M.net){N.left=M.queue.length;if(M.state==='play'||M.state==='perk')seatsTick(dt);if(M.state==='perk'){M.perkT-=dt;if(M.perkT<=0||M.seats.every(s=>s.perk||!s.f?.alive)){M.ui.closePerks?.();M.state='play';nextRound();}return;}}if(M.state!=='play')return;M.t+=dt; if(M.intro>0)M.intro-=dt;
  if(M.queue.length){M.spawnT-=dt;if(M.spawnT<=0&&foes({team:0}).length<cap()){spawn(M.queue.shift());M.spawnT=M.queue.length>6?.55:.85;M.ui.team?.();}}
  if(M.switchT>0){M.switchT-=dt;if(M.switchT<=0&&!W.pl?.alive)takeOver();} else if(!M.queue.length&&!foes({team:0}).length){M.endT+=dt;if(M.endT>1.15){M.endT=0;roundOver();}} else M.endT=0;
  M.dropT=(M.dropT??14)-dt;if(M.dropT<=0){M.dropT=rnd(11,17);if(W.items.length<7){const [x,z,y]=pick(M.map.items);dropItem(pick(M.mode.weapons),V(x+rnd(-1,1),(y??at(x,z))+7,z+rnd(-1,1)));}} }

// ---- camera: follows, avoids walls, kicks and shakes
function moveCamera(dt){ if(cam.menu){menuCam(dt);return;}const f=seen();const c=f?.alive?t1.copy(f.pp).lerp(f.cp,1):cam.dead?t1.copy(cam.dead):t1.set(0,1,0);if(cam.orbit){cam.yaw+=dt*.5;cam.pitch=lerp(cam.pitch,.22,damp(2,dt));}
  const gun=f?.w?.gun&&f.alive;cam.dist=lerp(cam.dist,(gun?cam.want*.82:cam.want)*(f?.boss?1.4:1)+(f?.held?.5:0),damp(7,dt));const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),cp=Math.cos(cam.pitch),sp2=Math.sin(cam.pitch);
  const y=c.y+(f?.alive?.62:.8);cam.look.x=lerp(cam.look.x,c.x,damp(22,dt));cam.look.z=lerp(cam.look.z,c.z,damp(22,dt));cam.look.y=lerp(cam.look.y,y,damp(f?.gr?10:6,dt));if(cam.look.distanceToSquared(t2.set(c.x,y,c.z))>25)cam.look.set(c.x,y,c.z);
  cam.side=lerp(cam.side||0,gun?.62:.0,damp(8,dt));t2.set(-cy*cam.side,0,sy*cam.side).add(cam.look);t3.set(-sy*cp,sp2,-cy*cp);const h=cast(t2,t3,cam.dist+.25,G.STATIC);let d=h?Math.max(.9,h.timeOfImpact-.28):cam.dist;cam.d=d<(cam.d||d)?lerp(cam.d,d,damp(26,dt)):lerp(cam.d||d,d,damp(5,dt));
  camera.position.copy(t2).addScaledVector(t3,cam.d);if(camera.position.y<.22&&W.killY===undefined)camera.position.y=.22;cam.p.copy(camera.position);
  cam.kick=Math.max(cam.kick*Math.exp(-dt*9),W.kick||0);W.kick=0;const s=shake.v*shake.v*.16+shake.v*.02,T=performance.now()*.001;camera.lookAt(t2.addScaledVector(t3,-3));camera.rotateX(Math.sin(T*61)*s*.5+cam.kick*.012);camera.rotateY(Math.sin(T*53+1)*s*.5);camera.rotateZ(Math.sin(T*47+2)*s*.6);camera.position.x+=Math.sin(T*71)*s*.6;camera.position.y+=Math.sin(T*67+4)*s*.6;
  const run=f?.alive&&f.sprint?clamp(Math.hypot(f.v.x,f.v.z)/8):0;const fv=(innerWidth<innerHeight?72:58)+run*7+(screen.rad>.05?screen.rad*14:0)-cam.kick*3-(f?.charge>0?f.charge*7:0);if(Math.abs(fv-camera.fov)>.02){camera.fov=lerp(camera.fov,fv,damp(9,dt));camera.updateProjectionMatrix();} }
function menuCam(dt){ const a=(cam.mYaw||0)+Math.sin(W.t*.25)*.06;const B=cam.box?.()||cam.lastBox||{l:0,r:innerWidth,t:0,b:innerHeight};cam.lastBox=B;const fv=36,T=Math.tan(fv*Math.PI/360),H2=innerHeight/2,ppu=Math.max(40,Math.min(innerHeight*.36,(B.b-B.t)*.9/1.5,(B.r-B.l)*.96/1.25)*(B.k||1)),D=H2/T/ppu*(cam.mZoom||1);if(Math.abs(camera.fov-fv)>.1){camera.fov=fv;camera.updateProjectionMatrix();}t1.set(Math.sin(a)*D,1.25,Math.cos(a)*D);camera.position.lerp(t1,damp(4.5,dt));cam.mx=lerp(cam.mx||0,cam.mZoom>1?.35:0,damp(4,dt));camera.lookAt(cam.mx,.64,0);camera.rotateY(Math.atan(((B.l+B.r)/2-innerWidth/2)/H2*T));camera.rotateX(-Math.atan((H2-(B.t+B.b)/2)/H2*T));camera.updateMatrixWorld();camera.position.y+=Math.sin(performance.now()*.03)*shake.v*.03;}
function draw(al,dt){ netFrame();for(const f of [...W.fighters])f.draw(al,dt);drawProps(al);moveCamera(dt);followSun(cam.menu?t1.set(0,0,0):W.pl?W.pl.cp:t1.set(0,0,0)); }

// ---- frame
let acc=0,last=0; const H=1/60; export let paused=false; export const setPaused=v=>{paused=v;};
export function frame(now){ requestAnimationFrame(frame); const raw=Math.min(.1,(now-last)/1000||.016);last=now; if(M.state==='loading'||document.hidden)return; tickFrame(raw); }
export function tickFrame(raw,vis=true){ let dt=raw; if(paused&&!M.net){render();return;}
  if(M.race){M.race.frame(raw,vis);return;}
  poll(raw);if(M.state==='play'||M.state==='perk'&&M.net)control(raw);else{I.dx=I.dy=0;if(W.pl)W.pl.move.set(0,0,0);}
  if(W.slow>0){W.slow-=raw;dt*=W.slowK;} if(M.state==='perk'&&!M.net)dt*=.12; if(W.freeze>0){W.freeze-=raw;dt=0;}
  time.value+=dt;acc=Math.min(acc+dt,H*4);let n=0;while(acc>=H&&n<4){step(H);acc-=H;n++;} rules(dt);tickMap(dt);draw(acc/H,Math.max(dt,1e-4));updateFx(Math.max(dt,raw*.3));updateTracers(raw);listen(camera.position);M.ui.frame?.(raw);if(vis){if(M.state==='menu')mirror(FLOOR,UP);governor(raw);render();} }
const FLOOR=V(0,0,0);

// ---- the podium: a tiny world where the chosen fighter shows what he can do
export async function openStage(id){ M.state='loading';clearWorld();endNet();M.net=false;M.seats=null;if(N.on)N.st='lobby';music('menu');M.mode=null;M.map=null;cam.menu=true;cam.orbit=0;W.dust='#fff';
  await loadMap('stage');showHero(id,true);W.pl?.pp&&step(H);camera.position.set(0,1.25,4.3);draw(1,.016);primeLights();await warm();M.state='menu'; }
export function showHero(id,first){ for(const f of [...W.fighters])f.remove(!first);clearActs();const f=new Fighter(heroDef(id),0,V(0,first?.1:2.2,0),{tag:false});mirrored(f.root);f.yaw=0;f.isPlayer=false;f.move.set(0,0,0);applyLevel(f);W.pl=f;cam.mZoom=1;clearTimeout(demo.t);W.look.set(0,0,1);cam.mYaw=0;f.look=0;return f; }
export function demo(){ const f=W.pl;if(!f?.can)return;cam.mZoom=1.62;for(const o of [...W.fighters])if(o!==f)o.remove(false);const n=f.def.ability;const spots=n==='flash'||n==='fartjump'?[[-1.5,.2],[1.5,.2],[0,-1.9]]:[[-1.9,.35],[1.9,.35]];const yaw=n==='flash'||n==='fartjump'?0:Math.PI/2;
  const S=n==='flash'||n==='fartjump'?spots:[[1.0,.15],[1.75,-.55]];if(n!=='flash'&&n!=='fartjump')f.b.setTranslation({x:-1.35,y:.62,z:0},true);S.forEach(([x,z],i)=>{const o=new Fighter(foeDef('gopnik',i),1,V(x,.05,z),{});o.yaw=Math.atan2(-x-1.5,-z);o.move.set(0,0,0);});f.yaw=yaw;W.look.set(Math.sin(yaw),0,Math.cos(yaw));f.abCd=0;setTimeout(()=>{if(W.pl!==f||M.state!=='menu')return;useAbility(f);if(n==='ghost'){f.move.set(1,0,0);setTimeout(()=>{f.move.set(0,0,0);f.ghost=.02;},900);}},n==='flash'?500:650);clearTimeout(demo.t);demo.t=setTimeout(()=>{cam.mZoom=1;if(M.state==='menu'&&W.pl===f){for(const o of [...W.fighters])if(o!==f)o.remove(true);if(!f.gone){f.b.setTranslation({x:0,y:1.6,z:0},true);f.b.setLinvel({x:0,y:0,z:0},true);f.yaw=0;f.abCd=0;f.down=0;f.stun=0;}}},3400); }
