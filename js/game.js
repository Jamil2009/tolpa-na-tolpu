// The match: fixed-step physics loop, camera, rounds, player control and everything that ties the systems together.
import * as THREE from 'three';
import { scene, camera, render, time, Q, governor, followSun, warm, prepare, setSky, proc, post, trash, sweep } from './gfx.js';
import { RAPIER, groups, P, G, GR, resetWorld, cast, castN, snapshotProps, drawProps, prop, cyl } from './phys.js';
import { W, foes, mates, slowmo, hitstop, UP } from './world.js';
import { Fighter, dropItem, removeItem, dropFood } from './fighter.js';
import { FIGHTERS, ENEMIES, MODES, WEAPONS, ABILITIES, BOSS_SAY } from './data.js';
import { V, rnd, pick, clamp, lerp, damp, angDiff, smooth } from './util.js';
import { I, poll, took, steering, reset as resetInput } from './input.js';
import { emit, FX, wave, say, puddle, Ribbon, shake, screen, updateFx, clearFx, primeLights } from './fx.js';
import { play, listen, music, mood, crowd, cheerN } from './audio.js';
import { mind, think } from './ai.js';
import { useAbility, endGhost, updateActs, clearActs, updateTracers, hideTracers, sampleSet, explode, rayHit } from './abilities.js';
import { EVENTS, eventReset, eventRound, eventStart, eventTick, eventOn } from './event.js';
import { heat, heatData, heatPics, cool } from './heat.js';
import { loadMap, tickMap, unloadMap, refillBarrels } from './maps.js';
import { did, wornBy, emoOf, readLook } from './goals.js';
import { slim, leanOff } from './lean.js';
import { mapRoot } from './build.js';
import { at, uCheer } from './build.js';
import { updateGuns, clearGuns, liveNade, nadeTick, dropAmmo, buildNades } from './guns.js';
import { tex, enemyFace, buildBody, buildWeapon, buildFood, texturesReady } from './models.js';
import { mirror, mirrored, wxOff } from './wx.js';
import { hazards, tickHaz, resetHaz, shatter } from './hazards.js';
import { buildCovers, clearCovers, setCover, mendCovers, tickCovers } from './cover.js';
import { closeShow, stopEmote, tickEmote, loadEmotes, netEmote } from './win.js';
import { rec, replayReset } from './replay.js';
import { N, startNet, endNet, mapReady, welcome, announce, redo, propGone, netFrame } from './net.js';
import { PERKS, applyLevel, gain, store, save } from './perks.js';

Fighter.prototype.end_ghost=function(){endGhost(this);};
Fighter.prototype.end_safe=function(){this.stun=0;};
export const M={ state:'menu',mode:null,size:null,map:null,round:0,rounds:[],queue:[],t:0,ko:0,lost:0,perks:[],ui:{},endT:0,switchT:0,sens:1 };
const cam={yaw:0,pitch:.26,dist:5.2,want:5.2,p:V(0,3,-8),look:V(),kick:0,fov:58,orbit:0,menu:false},t1=V(),t2=V(),t3=V(),t4=V(),t5=V();
export { cam }; W.look=V(0,0,1);W.lookY=0;W.kick=0;
const LOOKS={gopnik:[['#0e0e11','#e0303a'],['#1a1512','#2f6fe0'],['#15181a','#37a05a']],zombie:[['#34506a','#3a3a30'],['#5a2f2a','#3a3a30'],['#3f5a38','#33302a']],dino:[['#4d7a35','#1f3a1c'],['#8a4a26','#2a1a14'],['#35707a','#142c33']],robot:[['#59647a','#2ff3ff'],['#c9cdd6','#ff3a5e'],['#3b3f4a','#ffc02e']],bandit:[['#e9e6dd','#1a2338'],['#c9d3dd','#3a1a22'],['#e9e6dd','#232323']]};
const BOSS={gopnik:'Главный гопник Толян',zombie:'Дед из склепа',dino:'Ти-Рекс Рустам',robot:'Терминатор 3000',bandit:'Босс района'};
export const heroDef=id=>{const f=FIGHTERS.find(f=>f.id===id),o=store.face?.[id];return {...f,name:o?.name||f.name,species:'human',wear:wornBy(id),emo:emoOf(id),...(o?.img?{faceKey:o.img}:{head:o?.from||id})};};
// a friend's fighter as he looks for everybody (own photos stay on the own computer)
export const plainDef=(id,name,head)=>{const [h,l]=String(head||'').split('|');return {...FIGHTERS.find(f=>f.id===id),...(name?{name}:{}),species:'human',...readLook(l),head:FIGHTERS.some(f=>f.id===h)?h:id};};
export const foeDef=(k,v)=>{const [c1,c2]=LOOKS[k][v%3];return {...ENEMIES[k],id:k,c1,c2,v:v%3,face:k==='dino'?null:enemyFace(k,v)};};

// ---- building a match
const GUNS=['smg','pistol','shotgun','revolver','mg','sniper'];
// a rule changes the match a little: what lies on the ground, how many rounds
const ruled=(m,r)=>r==='guns'?{...m,weapons:['smg','revolver','grenade','shotgun','sniper','pistol','mg'],start:'smg'}:m;
const gunny=()=>M.rule==='guns'||!!(M.mode?.start&&WEAPONS[M.mode.start]?.gun);
const crate=()=>{if(!gunny())return;const [x,z,y]=pick(M.map.items);dropAmmo(V(x+rnd(-1.2,1.2),(y??at(x,z))+3,z+rnd(-1.2,1.2)));};
const BIG=[['bandit',1.75,8],['robot',1.9,11],['zombie',2.05,13],['dino',1.9,15],['gopnik',2.2,16]];
export function planRounds(size,rule){ const [a,b]=size; if(rule==='duel')return Array(M.net?3:5).fill(M.net?a:1);if(rule==='hill')return [1];if(rule==='boss')return [3,4,6]; if(b===Infinity)return null; if(b<=3)return [b,b,b]; if(b===7)return [3,4]; if(b===14)return [4,5,5]; return [6,7,8,9]; }
const list=n=>{const k=M.mode.enemy,o=[];for(let i=0;i<n;i++)o.push({k,v:Math.random()*3|0});return o;};
export function clearWorld(){ leanOff();Q.fast=0;M.boss=null;cam.cine=null;W.cine=false;clearGuns();clearCovers();M.replay=null;document.getElementById('rep')?.remove();M.show=null;closeShow();stopEmote();replayReset();M.fallen=[];M.lastKo=M.lastF=null;M.drop?.();wxOff();trash(scene);M.race?.dispose();M.race=null;clearActs();resetHaz();hideTracers();clearFx();for(const f of [...W.fighters])f.dispose();W.fighters.length=0;for(const p of P.props)p.mesh.removeFromParent();P.props.length=0;W.items.length=0;W.hill=null;unloadMap();resetWorld();W.pl=null;W.t=0;W.freeze=W.slow=0;W.fixedTicks=[];W.stats={ko:0,combo:0,best:0,comboT:0,dmg:0,falls:0};W.playing=false;sweep(); }
export async function startMatch(heroId,modeId,size,prog=()=>{},opt={}){
  M.state='loading';clearWorld();endNet();M.net=N.on&&N.host;M.seats=null;M.rule=opt.rule||'crowd';/* a duel in a room is friend against friend, without anybody else */const duo=M.rule==='duel'&&N.peers.size>0;M.pvp=!!(M.net&&(opt.pvp||duo));M.mode=ruled(MODES.find(m=>m.id===modeId),M.rule);M.size=size;M.level=W.level=opt.level||1;M.hero=heroId;M.round=0;if(M.net&&M.rule==='duel')M.size=size=[M.pvp?1:N.peers.size+1,5];M.rounds=M.pvp&&duo?[1]:M.pvp&&M.rule!=='hill'?[Math.max(size[0],Math.ceil((N.peers.size+1)/2))]:planRounds(size,M.rule);M.queue=[];M.perks=[];M.ko=0;M.lost=0;M.t=0;M.endT=0;M.perkN={};
  if(M.net){startNet();W.pvp=M.pvp;M.seats=[{me:1,id:N.me,hero:heroId,team:0,t:0},...[...N.peers.values()].map((p,i)=>({p,id:p.id,hero:p.hero,team:M.pvp?(i+1)%2:0,t:0}))];N.st='load';for(const p of N.peers.values()){p.ready=false;p.live=0;}N.go={map:modeId,size:[size[0],size[1]===Infinity?0:size[1]],level:M.level,pvp:M.pvp,rule:M.rule,tm:Object.fromEntries(M.seats.map(s=>[s.id,s.team]))};N.round=null;announce('go',N.go);}
  loadEmotes().catch(()=>{});await prog(.15,'Строим карту…');W.rule=M.rule;M.map=await loadMap(modeId);if(M.rule==='guns')buildCovers(M.map,modeId);W.hill=M.rule==='hill'?hillAt():null;if(M.net){N.mapN=P.nid;mapReady();}primeLights();prepare();await prog(.4,'Зовём друзей…');W.mode=M.mode;W.haz=M.map.haz;
  const others=FIGHTERS.filter(f=>f.id!==heroId).sort(()=>Math.random()-.5),A=M.map.ally;M.enemyFriends=[];
  const seats=M.seats?M.seats.slice(1):[],free=M.net?others.filter(f=>!seats.some(s=>s.hero===f.id)):others,team=[heroId];for(let i=1+seats.filter(s=>!s.team).length;i<size[0];i++)team.push((free.length?free:others)[(i-1)%(free.length||others.length)].id);if(M.net){M.seats[0].f=null;for(const [i,s] of seats.entries())seatFighter(s,i+1);}if(M.mode.enemy==='friends')M.enemyFriends=others.slice(size[0]-1).concat(others).map(f=>f.id);
  for(let i=0;i<team.length;i++){const [x,z,y]=A[i%A.length];const f=new Fighter(heroDef(team[i]),0,V(x,(y??at(x,z))+.5+i*.12,z),{variant:i,yaw:Math.PI,weapon:M.mode.start});f.yaw=Math.PI;applyLevel(f);f.abCd=i?rnd(3):0;if(i)mind(f);else{f.isPlayer=true;W.pl=f;if(M.seats){M.seats[0].f=f;f.name=f.def.name=N.nick;}}await prog(.5+.2*i/team.length);}
  for(const [i,[x,z,y]] of M.map.items.entries())if(!M.mode.start||i%2)dropItem(M.mode.weapons[i%M.mode.weapons.length],V(x,(y??at(x,z))+1.2,z));crate();crate();
  await prog(.72,'Готовим врагов…');nextRound(true);prepare();
  primeLights();cam.yaw=Math.PI;cam.pitch=.26;cam.menu=false;W.look.set(0,0,-1);cam.p.copy(W.pl.cp).add(V(0,7,11));cam.look.copy(W.pl.cp);
  // let everything settle and compile before the curtain opens
  for(let i=0;i<20;i++)step(1/60);slim(mapRoot(),still());await prog(.8,'Включаем свет…');draw(1,.016);await prewarm();await prog(.97);
  for(let ok=0,t0=performance.now(),t=t0;ok<6&&t-t0<2500;){draw(1,.016);render();await new Promise(r=>{requestAnimationFrame(r);setTimeout(r,250);});const n=performance.now();ok=n-t<45?ok+1:0;t=n;}
  if(M.net){const t0=performance.now();for(;;){const L=[...N.peers.values()],r=L.filter(p=>p.ready).length;if(r>=L.length||performance.now()-t0>50000)break;await prog(.98,`Ждём друзей: готовы ${r} из ${L.length}`);await new Promise(r=>setTimeout(r,200));}N.st='play';}
  M.state='play';W.playing=true;resetInput();M.intro=2.2;music(modeId);eventReset((a,b)=>M.ui.event?.(a,b));M.streak=M.streakT=0;if(M.boss)bossIn(M.boss);
}
// ---- online: places of the people in this match
const PLACE=(team,i)=>{const S=team?M.map.foe:M.map.ally,[x,z,y]=S[i%S.length];return V(x,(y??at(x,z))+.5+i*.05,z);};
function seatFighter(s,i,high){ const p=PLACE(s.team,i);if(high)p.y+=3;const f=new Fighter(s.me?heroDef(s.hero):plainDef(s.hero,s.p.nick,'|'+(s.p.ups?.w||'')),s.team,p,{variant:i,yaw:s.team?0:Math.PI,weapon:M.mode.start,tag:true});if(s.me)f.name=f.def.name=N.nick;f.yaw=s.team?Math.atan2(-p.x,-p.z):Math.PI;applyLevel(f,s.me?undefined:s.p.ups||{pow:0,hp:0,spd:0,ab:0});give(s,f);return f; }
function give(s,f){ s.f=f;s.t=0;s.out=false;f.ai=null;f.move.set(0,0,0);if(s.me){f.net=null;f.setRem(false);f.isPlayer=true;W.pl=f;}else{f.net=s.p;f.isPlayer=false;f.setRem(true);}redo(f); }
function seatsTick(dt){if(!M.seats)return; for(const s of M.seats){const f=s.f;if(f?.alive){if(s.p&&!s.p.live)f.prot=Math.max(f.prot,.3);continue;}s.t+=dt;if(s.t<1.4||s.out)continue;let n=mates(s.team).filter(o=>o.ai).sort((a,b)=>b.hp-a.hp)[0];if(!n&&W.hill)n=s.team?spawn({f:pick(FIGHTERS).id}):W.on.reinforce();if(!n){s.out=true;if(s.me)M.ui.toast?.('Ты выбыл до следующего раунда. Смотрим за друзьями');continue;}give(s,n);n.abCd=Math.min(n.abCd,1);n.prot=1.5;wave(n.cp.clone().setY(n.gy+.05),{r:2.2,c:'#ffd21e',life:.6});if(s.me){M.ui.takeover?.(n);play('ready');M.ui.weapon?.();}M.ui.team?.();}
  if(!mates(0).length&&!mates(0).some(f=>f.alive)){M.deadT=(M.deadT||0)+dt;if(M.deadT>1.6)finish(false);}else M.deadT=0; }
N.cb.joined=p=>{M.ui.lobby?.();M.ui.toast?.(`${p.nick} теперь с нами`);if(!M.net||!M.seats||!(M.state==='play'||M.state==='perk'||M.state==='loading'))return;const team=M.pvp&&M.seats.filter(s=>s.team).length<M.seats.filter(s=>!s.team).length?1:0;M.seats.push({p,id:p.id,hero:p.hero,team,t:0,out:false});N.go.tm[p.id]=team;welcome(p);};
N.cb.left=p=>{M.ui.toast?.(`${p.nick} вышел из игры`);const i=M.seats?.findIndex(s=>s.p===p)??-1;if(i<0)return;const f=M.seats[i].f;M.seats.splice(i,1);if(f?.alive){f.net=null;f.setRem(false);mind(f);redo(f);}};
N.cb.perk=(p,id)=>{const s=M.seats?.find(s=>s.p===p),k=PERKS.find(k=>k.id===id);if(!s||!k||s.perk||M.state!=='perk')return;s.perk=1;if(s.f?.alive){k.f(s.f,W);redo(s.f);}};
// ---- online: the match on a friend's computer
export async function joinMatch(go,hero,prog=()=>{}){
  M.state='loading';clearWorld();endNet();M.rule=String(go.rule||'crowd');const m=ruled(MODES.find(m=>m.id===go.map)||MODES[0],M.rule);M.net=true;M.seats=null;M.mode=m;M.size=[+go.size?.[0]||2,+go.size?.[1]||Infinity];M.level=W.level=clamp(go.level|0,1,5);M.hero=hero;M.round=0;M.rounds=null;M.queue=[];M.perks=[];M.ko=M.lost=M.t=M.endT=0;M.perkN={};M.boss=null;startNet();W.pvp=M.pvp=!!go.pvp;W.my=go.tm?.[N.me]?1:0;
  await prog(.15,'Строим карту…');W.rule=M.rule;M.map=await loadMap(m.id);if(M.rule==='guns')buildCovers(M.map,m.id);W.hill=M.rule==='hill'?hillAt():null;mapReady();primeLights();prepare();W.mode=m;W.haz=M.map.haz;await prog(.55,'Собираем друзей…');N.loading=false;
  for(let t0=performance.now();!W.pl;){if(performance.now()-t0>110000||!N.on||N.hst==='lobby')throw new Error('Хозяин комнаты не отвечает');await new Promise(r=>setTimeout(r,120));}
  prepare();primeLights();aimCam();for(let i=0;i<10;i++)step(1/60);slim(mapRoot(),still());await prog(.8,'Включаем свет…');draw(1,.016);await prewarm();N.ready=true;
  for(let t0=performance.now();N.hst!=='play';){if(performance.now()-t0>110000||!N.on||N.hst==='lobby')throw new Error('Хозяин комнаты не отвечает');await prog(.98,'Ждём остальных…');await new Promise(r=>setTimeout(r,150));}
  N.st='play';M.state='play';W.playing=true;resetInput();M.intro=2.2;music(m.id);eventReset((a,b)=>M.ui.event?.(a,b));M.streak=M.streakT=0;if(M.boss)bossIn(M.boss);
}
// what moves by itself is not glued to the map
const still=()=>[...W.fighters.map(f=>f.root),...[...(W.haz?.values?.()||[])].map(h=>h.mesh||h.g||h.o)].filter(o=>o?.isObject3D);
const aimCam=()=>{const f=W.pl;cam.yaw=f.yaw;cam.pitch=.26;cam.menu=false;cam.orbit=0;W.look.set(Math.sin(f.yaw),0,Math.cos(f.yaw));cam.p.copy(f.cp).add(V(0,7,11));cam.look.copy(f.cp);};
N.cb.fighter=d=>{ let f=W.fighters.find(o=>o.id===d.id);const me=d.owner===N.me;if(!f){const def=d.hero?(me&&d.key===M.hero?{...heroDef(d.key),name:d.name}:plainDef(FIGHTERS.some(x=>x.id===d.key)?d.key:'king',d.name,d.head)):{...foeDef(LOOKS[d.key]?d.key:'gopnik',d.v),name:d.name};f=new Fighter(def,d.team,d.p,{id:d.id,rem:true,variant:d.v,size:d.size,boss:d.boss,hp:d.maxHp/def.hp,tag:d.tag,weapon:d.w});f.yaw=d.yaw;if(d.boss){M.boss=f;if(W.playing){M.ui.boss?.(f);bossIn(f);}}}
  f.maxHp=d.maxHp;f.owner=d.owner;f.net=d.human&&!me?{}:null;if(f.isPlayer!==me||f.cdK===undefined){f.power=d.power;f.speed=d.speed;f.cdK=d.cdK;f.abK=d.abK;}
  if(me){if(W.pl!==f){const old=W.pl;if(old&&!old.gone){old.isPlayer=false;old.setRem(true);}f.setRem(false);f.isPlayer=true;W.pl=f;f.ctrl=1;f.prot=1.5;f.abCd=Math.min(f.abCd,1);f.move.set(0,0,0);if(W.playing){M.ui.takeover?.(f);play('ready');M.ui.weapon?.();}}}else if(W.pl===f){f.isPlayer=false;f.setRem(true);}
  if(W.playing)M.ui.team?.(); };
N.cb.emote=netEmote;
N.cb.event=(k,a)=>{ const id=i=>W.fighters.find(f=>f.id===+a[i]);
  if(k==='r'){M.round=+a[0]||1;M.rounds=a[1]?Array(clamp(+a[1]|0,1,12)).fill(0):null;M.total=+a[3]||0;M.ui.closePerks?.();if(!a[4]&&(W.playing||M.round===1)){M.ui.round?.(M.round,M.rounds?.length,!!a[2]);if(M.round>1)play('wave');}}
  else if(k==='q'){if(W.pl?.alive&&W.playing){const c=PERKS.filter(p=>!(p.id==='rocket'&&W.pl.rocket)).sort(()=>Math.random()-.5).slice(0,3);M.perks=c;M.ui.perks?.(c);}}
  else if(k==='k'){const f=id(1),s=id(0);if(!f)return;M.lastKo={t:W.t,id:f.id,by:s?.id||0,team:f.team};if((f.team===W.my||M.pvp)&&!f.boss)M.fallen.push(f);M.ui.feed?.(s,f,!!a[2]);if(f.team!==W.my&&s===W.pl&&s)streak(f);if(f===M.boss){M.boss=null;M.ui.boss?.(null);}if(f.team!==W.my&&s===W.pl&&s)W.stats.ko++;setTimeout(()=>M.ui.team?.(),60);}
  else if(k==='h'&&W.hill)hillNet(a);
  else if(k==='ev')eventStart(EVENTS[a[0]]?a[0]:'');
  else if(k==='cv')setCover(+a[0]|0,+a[1]||0,!!a[2]);
  else if(k==='e'){M.best=a[1]?{id:+a[1],kk:+a[2]|0,dd:+a[3]|0}:null;finish(!!a[0]===!!W.my);} };
N.cb.died=()=>{cam.dead=W.pl.cp.clone();cam.deadAt=performance.now();};N.cb.dropProp=o=>drop1(o);N.cb.crack=p=>crack(p);
// whom the camera follows: me, or a friend while I am out
const seen=()=>{const f=W.pl;if(f?.alive||!M.net||!W.playing)return f;if(M.outF!==f){M.outF=f;M.outT=performance.now();}if(performance.now()-M.outT<1500)return f;return mates(W.my).sort((a,b)=>(b.human?1:0)-(a.human?1:0))[0]||f;};
const kept={}; let keep=null; function sample(k,make){ if(kept[k])return;if(!keep){keep=new THREE.Group();scene.add(keep);}const o=make();kept[k]=o;o.traverse(m=>{m.frustumCulled=false;});o.scale.multiplyScalar(.25);o.position.set(rnd(-1,1),rnd(-.2,.6),rnd(-.5,.5));keep.add(o); }
const samples=mode=>[['ab',sampleSet],['fd',buildFood],['nd',buildNades],...FIGHTERS.map((f,i)=>['h'+f.id,()=>buildBody(heroDef(f.id),i).root]),...(mode?[...mode.weapons.map(w=>['w'+w,()=>buildWeapon(w)]),...(mode.enemy!=='friends'?[0,1,2].map(v=>[mode.enemy+v,()=>buildBody(foeDef(mode.enemy,v),v).root]):[])]:[])];
// while somebody reads the menu, the fighters and weapons of the chosen map get ready one by one
let idleT,busy=0;for(const e of ['pointerdown','pointermove','keydown','wheel'])addEventListener(e,()=>{busy=performance.now();},{passive:true});export const idleStop=()=>clearTimeout(idleT);
export function idle(mode){ clearTimeout(idleT);heatData();const L=samples(mode).filter(([k])=>!kept[k]);const go=()=>{if(M.state!=='menu')return;if(performance.now()-busy<260){idleT=setTimeout(go,120);return;}if(heat(mode.id,2)){idleT=setTimeout(go,170);return;}if(heatPics(mode.id,keep)){idleT=setTimeout(go,140);return;}if(!L.length)return;if(performance.now()-busy<700){idleT=setTimeout(go,400);return;}const [k,f]=L.shift();sample(k,f);keep.visible=false;prepare(kept[k]);idleT=setTimeout(go,260);};idleT=setTimeout(go,900); }
// who is not in this fight gets ready in the pause between the rounds
let late=[];const lateTick=()=>{const x=late.shift();if(!x)return;if(!kept[x[0]]){sample(...x);keep.visible=false;kept[x[0]].visible=true;prepare(kept[x[0]]);}if(late.length)setTimeout(()=>{if(M.state==='perk')lateTick();},130);};
async function prewarm(){ clearTimeout(idleT);late=[];const few=!M.net&&M.size[0]<6&&!W.hill&&M.mode.enemy!=='friends'&&M.rule!=='duel',on=new Set(W.fighters.map(f=>'h'+f.def.id));for(const [k,f] of samples(M.mode))if(few&&k[0]==='h'&&!kept[k]&&!on.has(k))late.push([k,f]);else sample(k,f);
  const p=W.pl.cp.clone();keep.position.copy(p);keep.visible=true;for(const k of ['smoke','spark'])emit({p,k,add:k==='spark',life:3});wave(p,{});wave(p,{dark:1});puddle(p,1,3,0);say('БАМ!',p);const rb=new Ribbon('#fff',6);for(let i=0;i<4;i++)rb.push(p.clone().setX(p.x+i*.2),p.clone().setX(p.x+i*.2).setY(p.y+.4));rb.update(.001);updateFx(.01);
  await texturesReady();draw(1,.016);for(const f of W.fighters){f.bar.visible=true;f.bar.frustumCulled=false;}await warm();for(let i=0;i<5;i++){camera.rotation.set(-.25,i*Math.PI*.4,0,'YXZ');camera.updateMatrixWorld();render();await new Promise(r=>setTimeout(r));}camera.rotation.order='XYZ';keep.visible=false;rb.dispose();clearFx();cool(); }
function nextRound(first){ M.round++;if(M.seats&&!first)for(const [i,s] of M.seats.entries())if(!s.f?.alive){seatFighter(s,i,true);if(s.me){M.ui.takeover?.(s.f,true);M.ui.weapon?.();}}const inf=!M.rounds,duel=M.rule==='duel'&&!M.pvp,n=W.hill?Math.max(M.size[1],M.pvp?mates(1).length:0):inf?Math.min(24,2+Math.ceil(M.round*1.35)):M.rounds[M.round-1];const last=!inf&&M.round===M.rounds.length,bossy=!W.hill&&(last&&M.rounds.length>1||inf&&M.round%4===0||M.rule==='boss');M.lv=(inf?M.round*.09:(M.round-1)*.13)+(M.level-1)*.24;
  if(duel){if(first)M.enemyFriends=FIGHTERS.map(f=>f.id).filter(i=>i!==M.hero&&!M.seats?.some(s=>s.hero===i)).sort(()=>Math.random()-.5);M.queue=Array.from({length:n},(_,i)=>({f:M.enemyFriends[(i+(M.round-1)*n)%M.enemyFriends.length],duel:1,boss:last&&i===0}));}else if(M.rule==='boss'&&!M.pvp){const o=BIG.findIndex(b=>b[0]===M.mode.enemy),L=BIG.filter((b,i)=>i!==o),[k,sz,hp]=last&&o>=0?BIG[o]:L[(M.level+M.round*2)%L.length];M.queue=M.mode.enemy==='friends'?Array.from({length:n-1},(_,i)=>({f:M.enemyFriends[(i+M.round*n)%M.enemyFriends.length]})):list(n-1);M.queue.unshift({k,v:M.round%3,boss:true,sz,hp:hp*(last?1.25:1)*(.55+.45*M.size[0]/4)});}
  else if(M.mode.enemy==='friends'||M.pvp){if(!M.enemyFriends.length)M.enemyFriends=FIGHTERS.map(f=>f.id).filter(i=>!M.seats?.some(s=>s.hero===i));M.queue=Array.from({length:M.pvp?Math.max(0,n-mates(1).length):n},(_,i)=>({f:M.enemyFriends[(i+(M.round-1)*n)%M.enemyFriends.length],boss:bossy&&i===0}));}else{M.queue=list(n);if(bossy)M.queue[0].boss=true;}
  M.total=n;W.hard=clamp((M.round/3|0)+((M.level-1)/2|0),0,3);M.spawnT=first?0:.6;if(!first&&W.covers)mendCovers(M.net);const now=Math.min(M.queue.length,first?Math.min(4,cap()):0);for(let i=0;i<now;i++)spawn(M.queue.shift(),true);if(M.net){N.round=[M.round,M.rounds?.length||0,bossy?1:0,n];announce('r',...N.round);}M.ui.round?.(M.round,M.rounds?.length,bossy);if(!first){play('wave');eventRound(M.round);}
  if(!first){refillBarrels();for(const [i,[x,z,y]] of M.map.items.entries())if(W.items.length<9&&i%2===M.round%2)dropItem(pick(M.mode.weapons),V(x,(y??at(x,z))+5+i*.4,z));crate();crate();} }
const cap=()=>Math.max(4,Q.crowd-mates(0).length);
let sp=0; function spawn(q,quiet){ const S=M.map.foe,[x,z,y1]=S[sp++%S.length],y0=y1??at(x,z),b=q.boss,hard=1+(M.lv||0);const def=q.f?{...heroDef(q.f),hp:FIGHTERS.find(f=>f.id===q.f).hp*(q.duel?1:.72)}:foeDef(q.k,q.v);if(b&&!q.f)def.name=BOSS[q.k];const big=!b&&!q.f&&M.level>2&&Math.random()<.06*M.level;
  const f=new Fighter(def,1,V(x+rnd(-.8,.8),y0+(quiet?.6:M.map.rise?.25:4.5),z+rnd(-.8,.8)),{boss:b,size:q.sz||(q.duel?(b?1.22:1):b?(q.k==='dino'?1.7:1.5):big?1.24:rnd(.95,1.06)),hp:(q.hp||(q.duel?(b?2:1.25):b?5:big?2.2:1.15))*hard,power:(b?1.3:.82)*Math.sqrt(hard),variant:q.v||0,tag:!!q.f,weapon:!b&&M.mode.start&&WEAPONS[M.mode.start].gun&&q.k!=='dino'&&Math.random()<(M.rule==='guns'?.6:.4)?(M.rule==='guns'?pick(GUNS):M.mode.start):!q.f&&q.k!=='dino'&&Math.random()<.18+.06*M.level?pick(M.mode.weapons.filter(w=>!WEAPONS[w].gun)):null});
  mind(f);f.speed*=1+.035*(M.level-1);f.ai.fast=1+.16*(M.level-1);f.yaw=Math.atan2(-x,-z);f.abCd=rnd(4,8);f.prot=.6;f.ai.cool=rnd(1,2.2);if(M.map.rise&&!quiet){const p=f.cp.clone().setY(y0+.05);FX.dust(p,2,'#5a5044');emit({p,n:14,k:'puff',c:['#4a3b2c','#6b5a42'],v0:2,v:5,up:4,g:14,s:.16,grow:.7,life:.9,floor:1});f.push(0,8,0);}else if(!quiet)FX.poof(f.cp,'#ffd9e6');if(b){M.boss=f;M.ui.boss?.(f);if(W.playing&&!quiet)bossIn(f);else play('roar',null,.8);}return f; }
// the boss comes in: the camera goes to him, his name on the whole screen, his own music. Online the game does not stop, only the name
function bossIn(f){ const T=2.5;play('roar',null,.7);shake.add(.5);M.ui.bossIn?.(f,BOSS_SAY[f.def.id]||BOSS_SAY.friend,T);crowd(1);if(M.net)return;cam.cine={f,t:0,T,p0:cam.p.clone()};W.cine=true;f.yaw=Math.atan2(cam.p.x-f.cp.x,cam.p.z-f.cp.z);if(f.ai)f.ai.busy=()=>{f.move.set(0,0,0);const c=cam.cine;f.charge=c&&c.t>.7&&c.t<c.T-.35?Math.min(1,(c.t-.7)*1.6):-1;if(!c)f.ai.busy=null;};slowmo(T,.22);for(const m of mates(0))m.prot=Math.max(m.prot,.9);I.hit.light=I.hit.heavy=false; }
function cineCam(){ const c=cam.cine,f=c.f;c.t+=cam.raw||.016;if(I.hit.light||I.hit.jump){I.hit.light=I.hit.jump=false;c.t=Math.max(c.t,c.T-.3);}if(c.t>=c.T||f.gone||f.dead||M.state!=='play'){cam.cine=null;W.cine=false;W.slow=0;M.ui.bossOut?.();return false;}
  const s=f.size,k=clamp(c.t/.34),e=1-(1-k)**3,o=clamp((c.T-c.t)/.3),a=f.yaw+.50-.32*c.t/c.T,R=(2.0-.28*c.t/c.T)*s+.4;t1.set(f.cp.x+Math.sin(a)*R,f.cp.y-.30*s,f.cp.z+Math.cos(a)*R);const h=cast(f.cp,t2.copy(t1).sub(f.cp).normalize(),R,G.STATIC);if(h)t1.copy(f.cp).addScaledVector(t2,Math.max(1.1*s,h.timeOfImpact-.25));t1.y=Math.max(t1.y,f.gy+.35);t2.copy(f.cp);t2.y+=.20*s;t2.x-=Math.cos(a)*.42*s;t2.z+=Math.sin(a)*.42*s;
  camera.position.lerpVectors(c.p0,t1,e*(.02+.98*Math.min(1,o*1.6)));camera.lookAt(t2);camera.rotateZ(.04);const fv=lerp(46,58,1-e*o);if(Math.abs(camera.fov-fv)>.05){camera.fov=fv;camera.updateProjectionMatrix();}return true; }

// ---- events coming from the fighters
const f1=()=>!M.net&&W.pl?.alive;
Object.assign(W.on,{
  head(){M.ui.head?.();did('head');},did(k,n){did(k,n);},
  gunhit(h,d){M.ui.hitm?.(h,d);},dry(){M.ui.dry?.();},
  // the barrel climbs with every shot and comes back when the finger rests
  recoil(w){const k=(w.rk||0)*(W.pl?.aimW===1?.62:1);cam.pitch=Math.max(-.42,cam.pitch-k);cam.rc=Math.min(.22,(cam.rc||0)+k*.72);cam.yaw+=rnd(-.4,.4)*k;},
  hit(src,o,dmg,dying){ W.dy=dying;if(src)src.dd=(src.dd||0)+dmg;if(src===W.pl){const s=W.stats;if(!dying&&dmg>22)crowd(.35);if(dying&&dmg>13&&f1()&&!cam.cine)slowmo(.24,.32);if(s.combo&&(s.combo+1)%12===0)crowd(.8);if(dmg>14)did('big');if(s.combo>=8)did('combo',s.combo+1);s.dmg+=dmg;s.combo++;s.comboT=2.4;s.best=Math.max(s.best,s.combo);M.ui.combo?.(s.combo);M.ui.mark?.(dying);} o.lastBy=src;o.lastT=W.t; },
  ko(f,src,fell){ if(!src&&f.lastBy&&W.t-f.lastT<4)src=f.lastBy;if(src)src.kk=(src.kk||0)+1;if(M.lastF)M.lastF.hold=0;M.lastF=f;f.hold=1;M.lastKo={t:W.t,id:f.id,by:src?.id||0,team:f.team};if((f.team===W.my||M.pvp)&&!f.boss)M.fallen.push(f);if(M.net)announce('k',src?.id||0,f.id,fell?1:0); if(f.team===1){M.ko++;if(src===W.pl){W.stats.ko++;streak(f);}if(src?.vamp&&src.alive){src.hp=Math.min(src.maxHp,src.hp+src.vamp);emit({p:src.cp,n:8,k:'star',c:'#7dff9a',s:.14,v:2,up:2,life:.7,g:3});}M.ui.feed?.(src,f,fell);if(fell)say('ПОЛЕТЕЛ!',f.cp.clone().setY(1.2),'#4fd8ff',1.3);if(!fell&&(f===M.boss||Math.random()<.3))dropFood(f.cp.clone().setY(f.cp.y+.4));if(f===M.boss){M.boss=null;M.ui.boss?.(null);slowmo(1.1,.22);shake.add(.8);}else if(src===W.pl&&!foes(W.pl).length&&!M.queue.length)slowmo(.9,.25);}
    else{M.lost++;M.ui.feed?.(src,f,fell);if(f===W.pl){if(!M.net)M.switchT=1.25;slowmo(.9,.3);cam.dead=f.cp.clone();}} M.ui.team?.(); },
  cover(i,hp){if(M.net&&!W.client)announce('cv',i,hp);},
  phase(f,n){M.ui.phase?.(f,n);},
  // a boss calls for help: the newcomers are added to the round
  summon(f,n){if(W.client||W.hill||M.pvp||foes({team:0}).length>cap()-1)return false;const k=f.def.species!=='human'||ENEMIES[f.def.id]?f.def.id:null;for(let i=0;i<n;i++)M.queue.unshift(k?{k,v:Math.random()*3|0}:{f:pick(M.enemyFriends.length?M.enemyFriends:FIGHTERS.map(x=>x.id))});M.total+=n;M.spawnT=.2;return true;},
  hurt(){M.ui.hurt?.();}, weapon(){M.ui.weapon?.();}, fell(f){if(f===W.pl){W.stats.falls++;M.ui.toast?.('Упал! Минус 25% здоровья');}}, ability(f){if(f===W.pl){M.ui.ability?.();if(!cam.menu)did('abil');}},
  reinforce(){const have=new Set(mates(0).map(f=>f.def.id));const id=(FIGHTERS.filter(f=>!have.has(f.id)&&f.id!==M.hero).sort(()=>Math.random()-.5)[0]||pick(FIGHTERS)).id;const [x,z,y]=pick(M.map.ally);const f=new Fighter(heroDef(id),0,V(x,(y??at(x,z))+5,z),{weapon:M.mode.start});applyLevel(f);mind(f);M.ui.team?.();return f;},
});
export function choosePerk(p){ if(M.net){play('ready');if(W.client){announce('pp',p.id);if(W.pl)p.f(W.pl,{fighters:[],on:{}});}else{const s=M.seats[0];if(!s.perk&&s.f?.alive)p.f(s.f,W);s.perk=1;}return;}p.f(W.pl,W);M.perkN[p.id]=(M.perkN[p.id]||0)+1;play('ready');M.state='play';nextRound(); }
// ---- king of the hill: a circle on the ground; the side that stands in it alone earns points
const HILL=3.3,HW=100;
function hillAt(){ const h={p:V(),r:HILL,a:0,b:0,t:28,who:0,nt:0,g:new THREE.Group()};h.m=new THREE.MeshBasicMaterial({color:'#ffd21e',transparent:true,opacity:.85,depthWrite:false,side:THREE.DoubleSide,fog:false});
  const wall=new THREE.CylinderGeometry(HILL,HILL,1.5,48,1,true).translate(0,.75,0),n=wall.attributes.position,c=new Float32Array(n.count*4);for(let i=0;i<n.count;i++)c.set([1,1,1,n.getY(i)>.7?0:.6],i*4);wall.setAttribute('color',new THREE.BufferAttribute(c,4));h.w=h.m.clone();h.w.vertexColors=true;
  h.g.add(new THREE.Mesh(new THREE.RingGeometry(HILL-.26,HILL,56).rotateX(-Math.PI/2),h.m),new THREE.Mesh(wall,h.w));h.fill=new THREE.Mesh(new THREE.CircleGeometry(HILL-.16,48).rotateX(-Math.PI/2),h.m.clone());h.fill.material.opacity=.14;h.g.add(h.fill);{const b=new THREE.CylinderGeometry(.5,.5,16,20,1,true).translate(0,8,0),y=b.attributes.position,c=new Float32Array(y.count*4);for(let i=0;i<y.count;i++)c.set([1,1,1,y.getY(i)>8?0:.34],i*4);b.setAttribute('color',new THREE.BufferAttribute(c,4));h.g.add(new THREE.Mesh(b,h.w));}h.g.children.forEach(o=>{o.renderOrder=4;});scene.add(h.g);h.i=-1;if(!W.client)hillMove(h);return h; }
const hillY=(x,z,y)=>{const h=cast({x,y:(y??at(x,z))+1.4,z},{x:0,y:-1,z:0},3.5,G.STATIC);return h?(y??at(x,z))+1.4-h.timeOfImpact:null;};
function hillMove(h){ const L=[[0,0],...M.map.items];for(let k=0;k<14;k++){const i=Math.random()*L.length|0;if(i===h.i)continue;const [x,z,y0]=L[i],y=hillY(x,z,y0);if(y===null)continue;let ok=0;for(let a=0;a<8;a++){const q=hillY(x+Math.cos(a*.785)*HILL*.75,z+Math.sin(a*.785)*HILL*.75,y);if(q!==null&&Math.abs(q-y)<.55)ok++;}if(ok<(k<9?7:4))continue;h.i=i;h.p.set(x,y,z);h.t=28;h.g.position.copy(h.p).y+=.05;return;} h.t=4; }
const inHill=(h,f)=>Math.abs(f.gy-h.p.y)<1.3&&Math.hypot(f.cp.x-h.p.x,f.cp.z-h.p.z)<h.r+.2;
function hillTick(dt){ const h=W.hill;if(!h||W.client)return;h.t-=dt;if(h.t<=0||hillY(h.p.x,h.p.z,h.p.y)===null){const o=h.i;hillMove(h);if(h.i!==o){M.ui.toast?.('Круг переехал');play('wave');}}
  let a=0,b=0;for(const f of W.fighters)if(f.alive&&!f.gone&&f.ghost<=0&&inHill(h,f))f.team?b++:a++;h.who=a&&b?2:a?1:b?-1:0;if(h.who===1)h.a=Math.min(HW,h.a+dt*(1.7+.25*Math.min(3,a-1)));if(h.who===-1)h.b=Math.min(HW,h.b+dt*(1.3+.15*Math.min(3,b-1)+.12*(M.level-1)));
  // both sides always have somebody to send
  h.rs=(h.rs||0)-dt;if(h.rs<=0){h.rs=1.5;if(mates(1).length+M.queue.length<Math.min(M.size[1],cap()))M.queue.push(M.pvp||M.mode.enemy==='friends'?{f:pick(FIGHTERS).id}:list(1)[0]);if(mates(0).length<M.size[0])W.on.reinforce();}
  if(M.net&&(h.nt-=dt)<=0){h.nt=.4;announce('h',+h.p.x.toFixed(1),+h.p.y.toFixed(2),+h.p.z.toFixed(1),Math.floor(h.a),Math.floor(h.b),h.who);}
  if(h.a>=HW||h.b>=HW)finish(h.a>=HW); }
function hillNet(a){ const h=W.hill,x=+a[0]||0,z=+a[2]||0;if(Math.hypot(x-h.p.x,z-h.p.z)>.5){if(h.a+h.b>0)M.ui.toast?.('Круг переехал');h.p.set(x,+a[1]||0,z);h.g.position.copy(h.p).y+=.05;}h.a=clamp(+a[3]||0,0,HW);h.b=clamp(+a[4]||0,0,HW);h.who=a[5]|0; }
function hillDraw(){ const h=W.hill;if(!h)return;const mine=W.my?-h.who:h.who,c=h.who===2?'#ff9a2e':mine===1?'#5dffa0':mine===-1?'#ff5a4a':'#ffd21e';h.m.color.set(c).multiplyScalar(1.7);h.w.color.set(c).multiplyScalar(1.4);h.fill.material.color.set(c);h.fill.material.opacity=.20+.05*Math.sin(W.t*4);h.g.visible=!cam.menu; }
function roundOver(){ // friends who were knocked out come back for the next round
  if(M.rounds&&M.round>=M.rounds.length){finish(true);return;} const alive=new Set(mates(0).map(f=>f.def.id));M.state='perk';M.back=true;setTimeout(lateTick,900);
  for(const f of mates(0))f.hp=Math.min(f.maxHp,f.hp+f.maxHp*(M.rule==='duel'?1:M.rule==='boss'?.6:.35)); if(mates(0).length<M.size[0]&&(!M.seats||M.seats.every(s=>s.f?.alive))){W.on.reinforce();}if(M.net){M.perkT=15;for(const s of M.seats)s.perk=0;announce('q');}
  const c=PERKS.filter(p=>!(p.id==='rocket'&&W.pl.rocket)&&!(p.id==='help'&&mates(0).length>=8)).sort(()=>Math.random()-.5).slice(0,3);M.perks=c;slowmo(.2);if(!M.net||W.pl?.alive)M.ui.perks?.(c); }
// everybody of one side who took part, the fallen too; the best one has the most knock-outs
const cast1=t=>{const L=[];for(const f of [...mates(t),...M.fallen.filter(f=>f.team===t)])if(!L.some(o=>o===f||o.def.id===f.def.id&&o.name===f.name))L.push(f);return L;};
const top=t=>cast1(t).sort((a,b)=>(b.kk||0)*60+(b.dd||0)-(a.kk||0)*60-(a.dd||0))[0];
export function castOf(win){ const t=W.my,L=cast1(t),me=!M.net&&(L.find(f=>f.def.id===M.hero&&!f.boss)||W.fighters.find(f=>f.team===t&&f.def.id===M.hero))||W.pl,P=f=>f===me||M.net&&f.isPlayer?N.me:f.net?.id||f.net?.peer||f.owner||'';if(me&&me.team===t&&!L.includes(me)){const i=L.findIndex(f=>f.def.id===me.def.id&&f.name===me.name);i<0?L.push(me):L[i]=me;}const b=M.best?L.find(f=>f.id===M.best.id):top(t),S=[...L].sort((x,y)=>(y===b)-(x===b)||(y===me)-(x===me)||!!P(y)-!!P(x)||(y.kk||0)-(x.kk||0)).slice(0,Q.level==='low'?5:7);
  /* friend against friend: the people of the other side stand on the stage too, with their own emotions */const E=M.pvp?cast1(1-t).filter(f=>P(f)).slice(0,7-S.length):[];const foe=[];if(M.pvp||M.mode.enemy==='friends')for(const f of W.fighters.filter(f=>f.team!==t&&!E.includes(f)))foe.push({def:f.def});else if(M.mode.enemy!=='dino'&&M.mode.enemy!=='robot')for(let i=0;i<2;i++)foe.push({def:foeDef(M.mode.enemy,i),v:i});
  const n=f=>f===b?(M.best?.kk??f.kk)||0:f.kk||0,w=k=>`${k} ${k%10===1&&k%100!==11?'нокаут':k%10>1&&k%10<5&&(k%100<11||k%100>14)?'нокаута':'нокаутов'}`;return {list:[...S,...E].map(f=>({def:f.def,sad:win&&E.includes(f),glad:!win&&E.includes(f),name:f===me||f.isPlayer?(M.net?N.nick:f.name):f.name,me:f===me,id:P(f),best:win&&f===b&&S.length>1,note:win&&f===b&&S.length>1?`Лучший боец${n(f)?', '+w(n(f)):''}`:n(f)&&!W.client?w(n(f)):''})),foes:foe.slice(0,2)}; }
function finish(win){ if(M.state==='end')return;M.state='end';if(M.net&&!W.client){{const b=top(win?0:1);M.best=null;announce('e',win?0:1,b?.id||0,b?.kk||0,Math.round(b?.dd||0));}setTimeout(()=>{if(M.state==='end'&&N.st==='play')N.st='end';},4500);}W.playing=false;const s=W.stats,inf=!M.rounds;let xp=s.ko*9+s.best*2+Math.min(120,s.dmg/12)+(win?60+(M.size[1]*3|0):15)+(inf?M.round*8:0);xp=Math.round(xp*(1+.3*(M.level-1)));const nx=win&&!inf&&M.level<5&&!M.pvp&&(M.net?M.level===(store.lv?.[M.mode.id]||1):M.level>=(store.lv?.[M.mode.id]||1));if(nx)(store.lv??={})[M.mode.id]=M.level+1;const up=gain(M.hero,xp);store.ko=(store.ko||0)+s.ko;if(win){store.wins=(store.wins||0)+1;did('win');(store.mapw??={})[M.mode.id]=1;did('maps',Object.keys(store.mapw).length);if(M.level>=5)did('hell');if(M.rule==='hill')did('hill');}if(inf)did('wave',M.round-1);if(M.net)did('net');let rec=false;if(inf){store.best??={};const k=M.mode.id;if(M.round-1>(store.best[k]||0)){store.best[k]=M.round-1;rec=true;}}save();play(win||rec?'win':'lose');music(null);
  if(win){for(const f of mates(W.my)){f.ai=null;f.move.set(0,0,0);f.isPlayer=false;f.pose=(o,T)=>{const a=Math.sin(T*9+f.breath);o.hr.set(-.36,1.18+.12*a,.10);o.hl.set(.36,1.18-.12*a,.10);o.st=1.25;};f.party=1;}cam.orbit=1;}
  setTimeout(()=>M.ui.result?.({win,xp,up,rec,nx,hill:W.hill&&[W.hill.a,W.hill.b],...s,round:M.round,t:M.t}),win?1300:900); }

// ---- the player
function control(dt){ const f=W.pl; const s=.0024*M.sens*(1-(f?.w?.scope?.80:.5)*(cam.aim||0));cam.yaw-=I.dx*s;cam.pitch=clamp(cam.pitch+I.dy*s*.8,-.42,1.05);I.dx=I.dy=0;if(cam.rc>0&&!(f?.rate>.04&&f.w?.auto&&I.hold.light)){const q=Math.min(cam.rc,cam.rc*6*dt+.004*dt);cam.pitch+=q;cam.rc-=q;}
  // on a phone the camera slowly turns after the stick by itself, so one thumb is enough to run around
  if(steering()&&store.set?.turn!==false&&I.y>-.35&&performance.now()-(I.lookT||0)>450)cam.yaw-=I.x*Math.abs(I.x)*dt*1.5;if(I.zoom){cam.want=clamp(cam.want+I.zoom*.5,3.2,8.5);I.zoom=0;}
  const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);W.look.set(sy,0,cy);W.lookY=-Math.sin(cam.pitch-.20);if(!f?.alive){cam.aimW=0;return;}f.move.set(sy*I.y-cy*I.x,0,cy*I.y+sy*I.x);f.sprint=I.sprint&&I.y>-.3;
  f.wantG=!!I.hold.guard;if(took('dodge')||I.hold.guard&&took('jump')){I.hit.jump=false;f.dodge(f.move);}I.hit.guard=false;if(took('jump'))f.jump(); if(took('ability')){if(!useAbility(f)&&f.abCd>0)M.ui.notReady?.();} if(took('grab')&&f.ghost<=0)f.grab(); aiming(f,dt);
  if(took('reload'))f.reload(); if(f.ghost>0){I.hit.light=I.hit.heavy=I.hit.heavy_up=I.hit.kick=false;f.charge=-1;cam.aimW=f.aimW=0;return;}
  if(took('kick'))f.held?f.slamHeld():f.attack('kick');
  const gun=f.w?.gun; if(f.w?.nade&&!f.held&&took('light')){nade(f);}else if(took('light')){if(f.held){f.throwHeld(f.aimW===2);I.aimT=false;}else if(!gun||f.dry){if(gun){play('empty',f.cp);M.ui.dry?.();}f.attack('light');}else fire(f);}else if(gun&&I.hold.light&&(f.w.auto||I.touch&&(I.rep=(I.rep||0)-dt)<=0)){I.rep=.32;fire(f);}else if(I.touch&&I.hold.light&&!gun&&!f.held&&f.can&&!f.atk&&f.cd<=0)f.attack('light');
  if(took('heavy')&&!f.held&&!gun&&!f.w?.nade&&f.can)f.charge=0; if(I.hit.heavy_up){I.hit.heavy_up=false;if(f.charge>=0)f.attack('heavy');}
  if(f.charge>=0&&!I.hold.heavy)f.charge=-1; }
// Looking down the barrel (right button with a gun) and showing where a thing will land (right button with something in the hands, or a held throw key).
const TH=17; let dropT=-1,heldT=0,arc=null;
const throwV=(f,v,thing)=>{const e=clamp(W.lookY+.06,-.75,.8),c=Math.sqrt(1-e*e);if(thing){const pw=12.5*Math.min(1.15,f.power);return v.set(W.look.x*pw,clamp(4.6+e*13,0,9),W.look.z*pw);}return v.set(W.look.x*TH*c,2.6+e*TH,W.look.z*TH*c);};
function hurl(f,aimed){ const id=f.wid,p=f.cp.clone().addScaledVector(W.look,.6).setY(f.cp.y+.3),v=V();if(aimed){f.yaw=Math.atan2(W.look.x,W.look.z);throwV(f,v);}else{f.aimThrow();const q=f.fwd();v.set(q.x*TH,3.2,q.z*TH);}f.setWeapon(null);dropItem(id,p,v,{by:f,hot:1.3,dmg:(WEAPONS[id].gun?14:WEAPONS[id].dmg*1.1)*(aimed?1.2:1)});f.atkThrow=.28;play('whoosh',f.cp,.8); }
// a grenade flies along the look, a little up; with the right button held the way is drawn
function nade(f){ const v=V();f.yaw=Math.atan2(W.look.x,W.look.z);throwV(f,v);f.lob(v); }
W.nade=(p,v,by)=>{liveNade(p,v,by);};
function aiming(f,dt){ const gun=f.w?.gun,nd=f.w?.nade;if(I.touch){if((gun||nd||f.held)&&took('heavy'))I.aimT=!I.aimT;if(!gun&&!nd&&!f.held)I.aimT=false;}const key=I.touch?I.aimT:I.hold.heavy;
  if(took('drop')){if(f.held)f.throwHeld(f.aimW===2);else if(f.wid&&f.can){dropT=0;I.hit.drop_up=false;}} if(dropT>=0){dropT+=dt;if(!f.wid||!f.can||f.held)dropT=-1;else if(I.hit.drop_up||!I.hold.drop){hurl(f,dropT>.2);dropT=-1;}}I.hit.drop_up=false;
  if(f.held){if(!I.touch&&I.hold.heavy)heldT+=dt;else{if(I.hit.heavy_up&&heldT>0&&heldT<.2)f.throwHeld();heldT=0;}}else heldT=0;
  f.aimW=f.can&&!f.dive&&f.ghost<=0?(gun&&key&&dropT<0?1:nd&&key&&!f.held||f.held&&key&&(I.touch||heldT>.2)||dropT>.2?2:0):0;cam.aimW=f.aimW; }
// dots along the way of the thing in the air and a ring where it comes down
function drawArc(f){ const on=f?.alive&&f.aimW===2&&!cam.menu;if(!arc){if(!on)return;arc=new THREE.Group();arc.d=Array.from({length:26},()=>{const m=new THREE.Mesh(arcG,arcM);m.renderOrder=6;arc.add(m);return m;});arc.r=new THREE.Mesh(new THREE.RingGeometry(.30,.40,32).rotateX(-Math.PI/2),arcM);arc.add(arc.r);}
  if(!on){arc.removeFromParent();return;}if(arc.parent!==scene)scene.add(arc);const thing=!!f.held,p=t1.copy(f.cp),v=throwV(f,t2,thing);if(thing)p.y+=.9;else p.addScaledVector(W.look,.6).setY(f.cp.y+.3);let end=null;const h=1/60,off=(W.t*14%4|0);let k=0;arc.r.visible=false;
  for(let i=0;i<104&&!end;i++){const a=t3.copy(p);v.y-=26*h;v.multiplyScalar(1/(1+.25*h));p.addScaledVector(v,h);const st=t4.copy(p).sub(a),L=st.length();const c=castN(a,st.divideScalar(L),L+.05,G.STATIC);let foe=null;for(const o of foes(f))if(o.ghost<=0&&Math.hypot(p.x-o.cp.x,p.z-o.cp.z)<.5*o.size&&Math.abs(p.y-o.cp.y)<.75*o.size){foe=o;break;}
    if(c||foe){end=1;arc.r.visible=true;if(foe){arc.r.position.set(foe.cp.x,foe.gy+.05,foe.cp.z);arc.r.quaternion.identity();}else{arc.r.position.copy(a).addScaledVector(st,c.timeOfImpact).addScaledVector(t5.copy(c.normal),.04);arc.r.quaternion.setFromUnitVectors(UP,t5.normalize());}arcM.color.set(foe?'#ff5a4a':'#ffd21e').multiplyScalar(1.6);}
    if(i%4===off&&k<26){const m=arc.d[k++];m.visible=true;m.position.copy(p);m.scale.setScalar(.048+.016*i/50);}}
  for(;k<26;k++)arc.d[k].visible=false; }
const arcG=new THREE.SphereGeometry(1,10,8),arcM=new THREE.MeshBasicMaterial({color:'#ffd21e',transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide});
function fire(f){ // aim from the camera, with a little help; through the sight the bullet goes exactly to the cross
  if(f.aimW===1&&(!I.touch||f.w.scope)){camera.getWorldDirection(t1);const h=cast(camera.position,t1,60,G.STATIC|G.PROP),L=foes(f).filter(o=>o.ghost<=0&&t2.copy(o.cp).sub(f.cp).dot(W.look)>-.3),[,t]=rayHit(camera.position,t1,h?h.timeOfImpact:60,L),d=camera.position.clone().addScaledVector(t1,Math.max(t,cam.d+.8)).sub(f.muzzle()).normalize();f.shoot(d);return;}
  camera.getWorldDirection(t1);let best=null,bs=I.touch?(f.aimW?.16:.40):.085;for(const o of foes(f)){if(o.ghost>0||o.safe>0)continue;t2.copy(o.cp).sub(camera.position);const L=t2.length(),a=t2.angleTo(t1);if(L>30)continue;if(a-.35/L<bs){bs=a-.35/L;best=o;}} const mz=f.muzzle();if(best)t2.copy(best.cp).setY(best.cp.y+.1*best.size);else{const h=cast(camera.position,t1,60,G.STATIC);t2.copy(camera.position).addScaledVector(t1,h?Math.max(h.timeOfImpact,5):40);} t2.sub(mz).normalize();if(t2.dot(W.look)<.1)t2.copy(W.look);f.shoot(t2.clone()); }
function takeOver(){ let n=mates(0).sort((a,b)=>b.hp-a.hp)[0];if(!n&&W.hill)n=W.on.reinforce();if(!n){finish(false);return;}n.ai=null;n.isPlayer=true;W.pl=n;n.abCd=Math.min(n.abCd,1);n.prot=1.5;n.move.set(0,0,0);M.ui.takeover?.(n);wave(n.cp.clone().setY(n.gy+.05),{r:2.2,c:'#ffd21e',life:.6});play('ready');M.ui.weapon?.();M.ui.team?.(); }

// ---- one tick of the world
const drop1=o=>{propGone(o);for(const f of W.fighters)if(f.held===o)f.held=null;const i=P.props.indexOf(o);if(i>=0)P.props.splice(i,1);if(o.body){P.world.removeRigidBody(o.body);o.body=null;}o.mesh.removeFromParent();};
W.boom=o=>{if(o.at)W.lostBarrels.push(o.at);drop1(o);};
// a wooden crate gives in and shows what was inside
W.crush=(o,d)=>{ if(o.dead||!o.body||W.client)return;o.dead=true;o.rm=2;W.lostWood.push(o.wood);const p=o.cp.clone();W.rec?.('k',p,d);crack(p,d);drop1(o);const r=Math.random();if(r<.30)dropFood(p);else if(r<.48&&W.items.length<10)dropItem(pick(M.mode.weapons),p,V(0,5,0)); };
export function crack(p,d){ shatter(p,{n:12,c:['#b98a56','#a07044','#8a5e38','#d0a06a'],s:[.62,.05,.13],v:4.5,d});play('wood',p,.7);play('heavy',p,1.3);FX.dust(p,1.1,'#c9ab86'); }
function step(dt){ W.t+=dt;P.world.timestep=dt;const F=[...W.fighters];
  for(const f of F){f.pp.copy(f.cp);f.pq.copy(f.cq);}
  for(const f of F){if(f.gone)continue;if(f.ai&&(M.state==='play'||M.state==='perk'))think(f,dt);if(f.party&&f.gr&&Math.random()<dt*1.5)f.jump();if(f.rem)f.nstep(dt);else f.step(dt);}
  for(const t of W.fixedTicks)t(dt);if(W.covers)tickCovers();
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
    if(o.nade){nadeTick(o,dt,explode);continue;}
    if(o.ammo){if(W.t-o.born>40){FX.dust(o.cp,.4);drop1(o);continue;}if(W.t-o.born>.4)for(const f of W.fighters)if(f.limited&&f.alive&&f.down<=0&&(f.w?.gun||f.w?.nade)&&f.cp.distanceTo(o.cp)<1.3){if(f.rem)W.net?.call(f,'ammo',[]);else f.addAmmo();o.rm=3;drop1(o);break;}continue;}
    if(o.wood&&!o.dead&&o.hot>0){const v=o.body.linvel(),dv=o.lv?Math.hypot(v.x-o.lv.x,v.y-o.lv.y,v.z-o.lv.z):0;o.lv={x:v.x,y:v.y,z:v.z};if(dv>9){W.crush(o);continue;}}
    if(o.food){if(W.t-o.born>22){FX.dust(o.cp,.4);drop1(o);continue;}if(W.t-o.born>.5)for(const f of W.fighters)if((f.team===0||M.pvp)&&f.alive&&f.down<=0&&f.hp<f.maxHp-1&&f.cp.distanceTo(o.cp)<.95){f.hp=Math.min(f.maxHp,f.hp+32);f.sqv+=4;play('ready',f.cp);say('НЯМ!',f.head().add(V(0,.7,0)),'#7dff9a',.9);emit({p:f.cp,n:9,k:'star',c:['#7dff9a','#fff'],s:.14,v:2.4,up:2,life:.7,g:3});o.rm=3;drop1(o);break;}} }
}
function rules(dt){ if(M.net&&W.client){if(M.state==='play')M.t+=dt;return;}if(M.net){N.left=W.hill?0:M.queue.length;if(M.state==='play'||M.state==='perk')seatsTick(dt);if(M.state==='perk'){M.perkT-=dt;if(M.perkT<=0||M.seats.every(s=>s.perk||!s.f?.alive)){M.ui.closePerks?.();M.state='play';nextRound();}return;}}if(M.state!=='play')return;M.t+=dt; if(M.intro>0)M.intro-=dt;
  if(M.queue.length){M.spawnT-=dt;if(M.spawnT<=0&&foes({team:0}).length<cap()){spawn(M.queue.shift());M.spawnT=M.queue.length>6?.55:.85;M.ui.team?.();}}
  hillTick(dt);if(M.state!=='play')return;if(M.switchT>0){M.switchT-=dt;if(M.switchT<=0&&!W.pl?.alive)takeOver();} else if(!W.hill&&!M.queue.length&&!foes({team:0}).length){M.endT+=dt;if(M.endT>1.15){M.endT=0;roundOver();}} else M.endT=0;
  if(gunny()){M.ammoT=(M.ammoT??9)-dt;if(M.ammoT<=0){M.ammoT=rnd(8,13);crate();}}
  M.dropT=(M.dropT??14)-dt;if(M.dropT<=0){M.dropT=rnd(11,17);if(W.items.length<7){const [x,z,y]=pick(M.map.items);dropItem(pick(M.mode.weapons),V(x+rnd(-1,1),(y??at(x,z))+7,z+rnd(-1,1)));}} }

// ---- camera: follows, avoids walls, kicks and shakes
// a ball instead of a ray: thin posts do not get between the camera and the fighter
let ball0;const NOROT={x:0,y:0,z:0,w:1};const sweep1=(o,d,m)=>P.world.castShape(o,NOROT,d,ball0??=new RAPIER.Ball(.22),0,m,false,undefined,groups(0xffff,G.STATIC));
function moveCamera(dt){ if(cam.menu){menuCam(dt);return;}if(cam.cine&&cineCam())return;const f=seen();const c=f?.alive?t1.copy(f.pp).lerp(f.cp,1):cam.dead?t1.copy(cam.dead):t1.set(0,1,0);if(cam.orbit){cam.yaw+=dt*.5;cam.pitch=lerp(cam.pitch,.22,damp(2,dt));}
  const gun=f?.w?.gun&&f.alive,aw=f===W.pl&&f?.alive&&!cam.orbit?f.aimW||0:0;cam.aim=lerp(cam.aim||0,aw?1:0,damp(13,dt));Q.hold=cam.aim>.05;cam.dist=lerp(cam.dist,aw===1?1.75*(f.size||1):aw?Math.min(cam.want*.72,3.4):(gun?cam.want*.82:cam.want)*(f?.boss?1.4:1)+(f?.held?.5:0),damp(aw?12:7,dt));const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),cp=Math.cos(cam.pitch),sp2=Math.sin(cam.pitch);
  const y=c.y+(f?.alive?.62:.8);cam.look.x=lerp(cam.look.x,c.x,damp(22,dt));cam.look.z=lerp(cam.look.z,c.z,damp(22,dt));cam.look.y=lerp(cam.look.y,y,damp(f?.gr?10:6,dt));if(cam.look.distanceToSquared(t2.set(c.x,y,c.z))>25)cam.look.set(c.x,y,c.z);
  cam.side=lerp(cam.side||0,aw===1?.50:aw?.55:gun?.62:.0,damp(aw?12:8,dt));t2.set(-cy*cam.side,0,sy*cam.side).add(cam.look);t3.set(-sy*cp,sp2,-cy*cp);const h=aw===1?cast(t2,t3,cam.dist+.25,G.STATIC):sweep1(t2,t3,cam.dist+.1);let d=h?Math.max(.9,h.timeOfImpact??h.time_of_impact)-(aw===1?.28:.06):cam.dist;cam.d=d<(cam.d||d)?lerp(cam.d,d,damp(26,dt)):lerp(cam.d||d,d,damp(5,dt));
  camera.position.copy(t2).addScaledVector(t3,cam.d);if(camera.position.y<.22&&W.killY===undefined)camera.position.y=.22;const sc=aw===1&&!!f.w?.scope&&cam.aim>.55;if(sc){camera.position.copy(f.head()).addScaledVector(t3,-.42);t2.copy(camera.position).addScaledVector(t3,-1);}if(cam.sc!==sc){cam.sc=sc;M.ui.scope?.(sc);const o=cam.p,e=cast(o,t4.copy(t3).negate(),70,G.STATIC),q=t5.copy(o).addScaledVector(t4,e?Math.max(e.timeOfImpact,6):45);if(sc){let b=null,bs=I.touch?.42:.13;for(const x of foes(f)){if(x.ghost>0)continue;t4.copy(x.cp).setY(x.cp.y+.32*x.size).sub(camera.position);const a=Math.abs(angDiff(cam.yaw,Math.atan2(t4.x,t4.z)));if(a<bs&&t4.length()<45&&!cast(camera.position,t4.clone().normalize(),t4.length()-.5,G.STATIC)){bs=a;b=x;}}if(b)q.copy(b.cp).setY(b.cp.y+.32*b.size);else if(q.distanceTo(o)<20)q.set(camera.position.x+Math.sin(cam.yaw)*20,camera.position.y-.4,camera.position.z+Math.cos(cam.yaw)*20);q.sub(camera.position).normalize();cam.yaw=Math.atan2(q.x,q.z);cam.pitch=-Math.asin(clamp(q.y,-1,1));t3.copy(q).negate();cam.scP=cam.pitch;}else cam.pitch=clamp(cam.pitch+.10,-.42,1.05);t2.copy(camera.position).addScaledVector(t3,-1);}if(f?.root&&f===W.pl)f.root.visible=!sc;cam.p.copy(camera.position);
  cam.kick=Math.max(cam.kick*Math.exp(-dt*9),W.kick||0);W.kick=0;const s=shake.v*shake.v*.16+shake.v*.02,T=performance.now()*.001;camera.lookAt(t2.addScaledVector(t3,-3));camera.rotateX(Math.sin(T*61)*s*.5+cam.kick*.012);camera.rotateY(Math.sin(T*53+1)*s*.5);camera.rotateZ(Math.sin(T*47+2)*s*.6);camera.position.x+=Math.sin(T*71)*s*.6;camera.position.y+=Math.sin(T*67+4)*s*.6;
  const run=f?.alive&&f.sprint?clamp(Math.hypot(f.v.x,f.v.z)/8):0;const fv=(innerWidth<innerHeight?72:58)+run*7+(screen.rad>.05?screen.rad*14:0)-cam.kick*3-(f?.charge>0?f.charge*7:0)-(aw===1?f.w?.scope?44:18:aw?5:0);if(Math.abs(fv-camera.fov)>.02){camera.fov=lerp(camera.fov,fv,damp(aw?14:9,dt));camera.updateProjectionMatrix();} drawArc(W.pl); if(gun&&f===W.pl)M.ui.spread?.(f.spreadNow()/Math.tan(camera.fov*Math.PI/360)*innerHeight/2,aw===1); }
function menuCam(dt){ const a=(cam.mYaw||0)+Math.sin(W.t*.25)*.06;const B=cam.box?.()||cam.lastBox||{l:0,r:innerWidth,t:0,b:innerHeight};cam.lastBox=B;const fv=36,T=Math.tan(fv*Math.PI/360),H2=innerHeight/2,ppu=Math.max(40,Math.min(innerHeight*.36,(B.b-B.t)*.9/1.5,(B.r-B.l)*.96/1.25)*(B.k||1)),D=H2/T/ppu*(cam.mZoom||1);if(Math.abs(camera.fov-fv)>.1){camera.fov=fv;camera.updateProjectionMatrix();}t1.set(Math.sin(a)*D,1.25,Math.cos(a)*D);camera.position.lerp(t1,damp(4.5,dt));cam.mx=lerp(cam.mx||0,cam.mZoom>1?.35:0,damp(4,dt));camera.lookAt(cam.mx,.64,0);camera.rotateY(Math.atan(((B.l+B.r)/2-innerWidth/2)/H2*T));camera.rotateX(-Math.atan((H2-(B.t+B.b)/2)/H2*T));camera.updateMatrixWorld();camera.position.y+=Math.sin(performance.now()*.03)*shake.v*.03;}
function draw(al,dt){ netFrame();hillDraw();for(const f of [...W.fighters])f.draw(al,dt);drawProps(al);moveCamera(dt);followSun(cam.menu?t1.set(0,0,0):W.pl?W.pl.cp:t1.set(0,0,0)); }

// ---- the crowd and the music follow the fight
let feelT=0;function feel(dt){ cheerN.v=Math.max(0,cheerN.v-dt*.42);uCheer.value=lerp(uCheer.value,cheerN.v,damp(8,dt));if(M.streakT>0&&(M.streakT-=dt)<=0)M.streak=0;feelT-=dt;if(feelT>0||M.state==='menu')return;feelT=.3;if(M.state==='perk'){mood(.05);return;}if(M.state!=='play')return;
  const f=W.pl,near=f?.alive?foes(f).filter(o=>o.cp.distanceToSquared(f.cp)<60).length:0,b=M.boss&&!M.boss.dead;mood(clamp((M.intro>0?.25:.26)+.13*Math.min(4,near)+(f?.combatT>0?.16:0)+(W.stats.combo>7?.14:0)+(f&&f.hp<f.maxHp*.3?.2:0)+(eventOn()?.18:0)+(b?.34:0)),b); }
const STREAK=['','','ДВОЙНОЙ!','ТРОЙНОЙ!','ПАЧКАМИ!','МЯСОРУБКА!'];
function streak(f){ M.streak=(M.streak||0)+1;M.streakT=4;const n=M.streak;did('ko');if(n>1)did('streak',n);if(f===M.boss)did('boss');crowd(clamp(.38+.16*n));if(n>1){M.ui.streak?.(STREAK[Math.min(n,5)],n);play('ready',null,.8+n*.12);} }

// ---- frame
let acc=0,last=0,H=1/60; export let paused=false; export const setPaused=v=>{paused=v;};
export function frame(now){ requestAnimationFrame(frame); const raw=Math.min(.1,(now-last)/1000||.016);last=now; if(M.state==='loading'||document.hidden)return; tickFrame(raw); }
export function tickFrame(raw,vis=true){ let dt=raw;cam.raw=raw; if(paused&&!M.net){render();return;}
  if(M.show){M.show(raw,vis);return;}if(M.race){M.race.frame(raw,vis);return;}if(M.replay){if(M.net)netFrame();M.replay?.(raw,vis);return;}
  poll(raw);if(M.state==='play'||M.state==='perk'&&M.net)control(raw);else{I.dx=I.dy=0;if(W.pl)W.pl.move.set(0,0,0);}
  if(W.slow>0){W.slow-=raw;dt*=W.slowK;} if(M.state==='perk'&&!M.net)dt*=.12; if(W.freeze>0){W.freeze-=raw;dt=0;}
  H=Q.half&&!M.net?1/30:1/60;time.value+=dt;acc=Math.min(acc+dt,1/15);let n=0;while(acc>=H&&n<4){step(H);acc-=H;n++;} rules(dt);tickMap(dt);eventTick(dt,M.mode?.id,!!W.hill||M.rounds?.length===1);feel(raw);draw(acc/H,Math.max(dt,1e-4));if(!cam.menu&&(M.state==='play'||M.state==='end'&&W.t<(M.lastKo?.t||0)+.9))rec();else if(M.state==='menu')tickEmote(dt);updateGuns(dt);updateFx(Math.max(dt,raw*.3));updateTracers(raw);listen(camera.position);M.ui.frame?.(raw);if(vis){if(M.state==='menu')mirror(FLOOR,UP);governor(raw);render();} }
const FLOOR=V(0,0,0);

// ---- the podium: a tiny world where the chosen fighter shows what he can do
export async function openStage(id){ M.state='loading';clearWorld();endNet();M.net=false;M.seats=null;if(N.on)N.st='lobby';music('menu');M.mode=null;M.map=null;cam.menu=true;cam.orbit=0;W.dust='#fff';
  await loadMap('stage');showHero(id,true);W.pl?.pp&&step(H);camera.position.set(0,1.25,4.3);draw(1,.016);primeLights();await warm();M.state='menu'; }
export function showHero(id,first,look){ stopEmote();for(const f of [...W.fighters])f.remove(!first);clearActs();const f=new Fighter(look===undefined?heroDef(id):{...heroDef(id),wear:look},0,V(0,first?.1:2.2,0),{tag:false});mirrored(f.root);f.yaw=0;f.isPlayer=false;f.move.set(0,0,0);applyLevel(f);W.pl=f;cam.mZoom=1;clearTimeout(demo.t);W.look.set(0,0,1);cam.mYaw=0;f.look=0;return f; }
export function demo(){ stopEmote();const f=W.pl;if(!f?.can)return;cam.mZoom=1.62;for(const o of [...W.fighters])if(o!==f)o.remove(false);const n=f.def.ability;const spots=n==='flash'||n==='fartjump'?[[-1.5,.2],[1.5,.2],[0,-1.9]]:[[-1.9,.35],[1.9,.35]];const yaw=n==='flash'||n==='fartjump'?0:Math.PI/2;
  const S=n==='flash'||n==='fartjump'?spots:[[1.0,.15],[1.75,-.55]];if(n!=='flash'&&n!=='fartjump')f.b.setTranslation({x:-1.35,y:.62,z:0},true);S.forEach(([x,z],i)=>{const o=new Fighter(foeDef('gopnik',i),1,V(x,.05,z),{});o.yaw=Math.atan2(-x-1.5,-z);o.move.set(0,0,0);});f.yaw=yaw;W.look.set(Math.sin(yaw),0,Math.cos(yaw));f.abCd=0;setTimeout(()=>{if(W.pl!==f||M.state!=='menu')return;useAbility(f);if(n==='ghost'){f.move.set(1,0,0);setTimeout(()=>{f.move.set(0,0,0);f.ghost=.02;},900);}},n==='flash'?500:650);clearTimeout(demo.t);demo.t=setTimeout(()=>{cam.mZoom=1;if(M.state==='menu'&&W.pl===f){for(const o of [...W.fighters])if(o!==f)o.remove(true);if(!f.gone){f.b.setTranslation({x:0,y:1.6,z:0},true);f.b.setLinvel({x:0,y:0,z:0},true);f.yaw=0;f.abCd=0;f.down=0;f.stun=0;}}},3400); }
