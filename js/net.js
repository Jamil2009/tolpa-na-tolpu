// Playing together. One player opens a room and gets a code, the others type it in.
// Every computer moves its own fighter, so the controls never lag; enemies, health and rounds belong to whoever opened the room.
import { stride } from './people.js';
import * as THREE from 'three';
import { RAPIER, P, GR, castN, G } from './phys.js';
import { W, byId } from './world.js';
import { Fighter, dropItem, dropFood, removeItem, poke } from './fighter.js';
import { WEAPONS, FIGHTERS, DEFENSE } from './data.js';
import { ATK } from './poses.js';
import { V, clamp, lerp, damp, smooth, rnd } from './util.js';
import { FX, wave, say, flashLight } from './fx.js';
import { play } from './audio.js';
import { tracer, castFx, blow } from './abilities.js';
import { coverState } from './cover.js';
import { liveNade, dropAmmo } from './guns.js';
import { strike, gust, shatter } from './hazards.js';
import { barrel, thing } from './build.js';

const WID=[null,...Object.keys(WEAPONS)],AID=[null,...Object.keys(ATK)],num=(v,a,b,d=0)=>{v=+v;return Number.isFinite(v)?clamp(v,a,b):d;},txt=(s,n=18)=>String(s??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g,'').trim().slice(0,n);
const vec=(a,m=60)=>V(num(a?.[0],-m,m),num(a?.[1],-m,m),num(a?.[2],-m,m)),r2=v=>Math.round(v*100)/100,arr=p=>[r2(p.x),r2(p.y),r2(p.z)],id0=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>'abcdefghjkmnpqrstuvwxyz23456789'[b%31]).join('');
export const N={ on:false,host:false,me:'',code:'',nick:'',hero:'king',peers:new Map(),hostId:'',info:{},st:'',cb:{},left:0,lag:0 };
export const isHero=h=>FIGHTERS.some(f=>f.id===h);
let T=null,timer=0,seq=0,out=[],fxOut=[],pktN=0,pend=[],last=-1,fxSeen=0,fxSeq=0,known=new Set(),kProps=new Set(),lastPkt=0,rr=0,t0=0,fxQ=[],joining=0;
const now=()=>performance.now();

// ---- three ways to reach each other: the room of the claude.ai page, a direct link between browsers, two tabs of one browser
async function viaRoom(code,got,gone){ const room=await Promise.race([window.claude?.use?.('room')??null,new Promise(r=>setTimeout(()=>r(null),20000))]);if(!room)return null;const R=await room.join('b-'+code.toLowerCase());
  R.onPeers(c=>{for(const p of c.peers)if(!p.sameTab&&p.presence?.p)got(p.presence.p);for(const p of c.left)if(p.presence?.p?.i)gone(p.presence.p.i);},()=>N.cb.lost?.('Связь с комнатой оборвалась'));
  return {max:3900,send:o=>{R.presence({p:JSON.parse(JSON.stringify(o))}).catch(e=>{if(!viaRoom.said){viaRoom.said=1;console.warn('room',e?.code,e?.message);}});},close:()=>{R.leave().catch(()=>{});}}; }
function viaTabs(code,got){ const c=new BroadcastChannel('brawl-'+code),lagT=+new URLSearchParams(location.search).get('lag')||0;c.onmessage=e=>lagT?setTimeout(()=>got(e.data),lagT+Math.random()*lagT*.5):got(e.data);return {max:3900,send:o=>{const j=JSON.stringify(o);N.big=Math.max(N.big||0,new TextEncoder().encode(j).length);N.sent=(N.sent||0)+j.length;c.postMessage(JSON.parse(j));},close:()=>c.close()}; }
async function viaPeer(code,got,gone,host){ if(!window.Peer)await new Promise((r,j)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';s.onload=r;s.onerror=()=>j(new Error('Нет связи с интернетом'));document.head.append(s);});
  const pid='tolpa-na-tolpu-'+code.toLowerCase(),cfg={config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}},p=host?new window.Peer(pid,cfg):new window.Peer(cfg),C=new Set();const wire=c=>{c.on('open',()=>C.add(c));c.on('data',d=>{c.pid=d?.i;got(d);});const x=()=>{C.delete(c);};c.on('close',x);c.on('error',x);};
  await new Promise((r,j)=>{const t=setTimeout(()=>j(new Error('Не получилось соединиться')),15000);p.on('open',()=>{clearTimeout(t);r();});p.on('error',e=>{clearTimeout(t);j(new Error(e.type==='unavailable-id'?'Такой код уже занят':e.type==='peer-unavailable'?'Комната не найдена':'Не получилось соединиться'));});});
  // a phone that went to the messenger to send the link drops off for a moment: the owner comes back by himself, the guest knocks again
  let left=0,ended=false,last=null;const dial=()=>{if(!ended&&!C.size)wire(last=p.connect(pid,{reliable:false,serialization:'json'}));},back=()=>{if(!ended&&p.disconnected&&!p.destroyed)try{p.reconnect();}catch{}},wake=()=>{if(!document.hidden)back();};
  if(host)p.on('connection',wire);else{dial();setTimeout(()=>{if(!ended&&!C.size&&last?.peerConnection?.remoteDescription)N.cb.lost?.('Комната есть, но этот интернет не даёт соединиться. Попробуйте оба через Wi-Fi.');},13500);}p.on('disconnected',()=>setTimeout(back,1500));document.addEventListener('visibilitychange',wake);p.on('error',e=>{if(e.type==='peer-unavailable'&&!C.size&&!N.hostId){if(left-->0)setTimeout(dial,800);else N.cb.lost?.('Комната не найдена. Проверь код.');}});// silence for a few seconds (Wi-Fi changed to mobile, the owner was away): knock again on the same door
  const again=()=>{if(ended||host)return;back();if(p.disconnected)return;for(const c of [...C]){C.delete(c);try{c.close();}catch{}}dial();};window.addEventListener('online',wake);return {max:12000,again,send:o=>{for(const c of C)if(c.open&&(c.dataChannel?.bufferedAmount||0)<6e4)c.send(o);},close:()=>{ended=true;document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);p.destroy();}}; }
// a guest whose page was closed by the phone (little memory, a call) finds the way back by himself
export const roomBack=()=>{try{const r=JSON.parse(sessionStorage.getItem('brawl-room')||'null');return r&&/^[A-Z]{4}$/.test(r.c)&&Date.now()-r.t<240000?r:null;}catch{return null;}};
export const roomNote=(r=N.on&&!N.host&&N.hostId?{c:N.code,i:N.me,t:Date.now(),n:N.tries||0}:null)=>{try{if(r)sessionStorage.setItem('brawl-room',JSON.stringify(r));}catch{}};
export const roomForget=()=>{try{sessionStorage.removeItem('brawl-room');}catch{}};
export async function openRoom(code,host,nick,hero,ups){ leaveRoom();const was=host?null:roomBack();const got=o=>{try{recv(o);}catch(e){console.warn('net',e);}},gone=i=>bye(i);Object.assign(N,{host,code,nick:txt(nick)||'Друг',hero,ups,me:id0(),re:was&&was.c===code?was.i:'',peers:new Map(),hostId:'',info:{},st:'lobby',lag:0,q:-1,hst:'',lk:'',list:null,clock:null,ready:false,loading:false,go:null,round:null,left:0});joining=now();
  const dev=/[?&]net=bc/.test(location.search);T=dev?viaTabs(code,got):window.claude?.use?await viaRoom(code,got,gone):await viaPeer(code,got,gone,host);if(!T)throw new Error('Здесь нельзя соединиться. Войди в аккаунт Claude и открой игру по ссылке друга.');
  N.on=true;seq=pktN=0;out=[];pend=[];last=-1;fxOut=[];fxQ=[];fxSeen=0;t0=now();timer=setInterval(pump,50);pump();return true; }
export function leaveRoom(){ if(T){try{T.send({k:N.host?'h':'c',i:N.me,bye:1});}catch{}const t=T;setTimeout(()=>t.close(),250);}clearInterval(timer);T=null;N.on=false;N.host=false;N.peers.clear();N.st='';endNet(); }
export const CODE=()=>Array.from(crypto.getRandomValues(new Uint8Array(4)),b=>'ABCDEFGHJKMNPQRSTUVWXYZ'[b%23]).join('');
function bye(i){ if(N.host){const p=N.peers.get(i);if(!p)return;N.peers.delete(i);N.cb.left?.(p);N.cb.lobby?.();}else if(i===N.hostId){roomForget();N.cb.lost?.('Хозяин комнаты вышел');} }

// ---- the clock of another computer: play its positions a little late, but evenly
class Clock{ constructor(){this.off=null;this.j=30;this.d=110;} add(T){const o=now()-T;if(this.off===null||o<this.off)this.off=o;else this.off+=(o-this.off)*.004;this.j=lerp(this.j,Math.abs(o-this.off),.06);this.d=lerp(this.d,clamp(70+this.j*1.7,85,330),.05);} t(){return now()-this.off-this.d;} }

// ---- small binary pieces
const FL=['gr','dead','down','stun','slowT','ghost','safe','prot','sprint','dive','charge','climb','rel','thr','held','grd'];
function putF(D,o,f){ D.setUint8(o,f.id);const p=f.cp;D.setInt16(o+1,clamp(p.x,-320,320)*100,true);D.setInt16(o+3,clamp(p.y,-320,320)*100,true);D.setInt16(o+5,clamp(p.z,-320,320)*100,true);const q=f.cq;D.setInt8(o+7,q.x*127);D.setInt8(o+8,q.y*127);D.setInt8(o+9,q.z*127);D.setInt8(o+10,q.w*127);D.setUint8(o+11,((f.yaw/(Math.PI*2))%1+1)%1*256);
  const b=[f.gr,f.dead,f.down>0,f.stun>0,f.slowT>0,f.ghost>0,f.safe>0,f.prot>.05,f.sprint,f.dive,f.charge>=0,f.climbA>0,f.rel>0,f.atkThrow>0,!!f.held||f.hf,f.guard];let m=0;b.forEach((x,i)=>{if(x)m|=1<<i;});D.setUint16(o+12,m&65535,true);D.setUint16(o+14,clamp(Math.ceil(f.hp),0,65000),true);D.setUint8(o+16,Math.max(0,WID.indexOf(f.wid)));D.setUint8(o+17,f.atk?Math.max(0,AID.indexOf(f.atk.n)):0);D.setUint8(o+18,(f.atkN||0)&255);D.setInt8(o+19,clamp(f.isPlayer?W.lookY||0:f.aimY||0,-1,1)*120);D.setUint8(o+20,f.heldBy?.id||0);return o+21; }
function getF(D,o,t){ const m=D.getUint16(o+12,true),s={t,id:D.getUint8(o),p:V(D.getInt16(o+1,true)/100,D.getInt16(o+3,true)/100,D.getInt16(o+5,true)/100),q:new THREE.Quaternion(D.getInt8(o+7),D.getInt8(o+8),D.getInt8(o+9),D.getInt8(o+10)),yaw:D.getUint8(o+11)/256*Math.PI*2,hp:D.getUint16(o+14,true),w:WID[D.getUint8(o+16)]||null,a:AID[D.getUint8(o+17)]||null,an:D.getUint8(o+18),ly:D.getInt8(o+19)/120,hb:D.getUint8(o+20)};if(s.q.lengthSq()<1)s.q.set(0,0,0,1);s.q.normalize();FL.forEach((k,i)=>s[k]=!!(m&1<<i));return s; }
const putP=(D,o,q)=>{D.setUint16(o,q.nid,true);const p=q.cp,v=q.body.linvel(),w=q.body.angvel();D.setInt16(o+2,clamp(p.x,-320,320)*100,true);D.setInt16(o+4,clamp(p.y,-320,320)*100,true);D.setInt16(o+6,clamp(p.z,-320,320)*100,true);[q.cq.x,q.cq.y,q.cq.z,q.cq.w].forEach((c,i)=>D.setInt8(o+8+i,c*127));[v.x,v.y,v.z].forEach((c,i)=>D.setInt8(o+12+i,clamp(c*4,-127,127)));[w.x,w.y,w.z].forEach((c,i)=>D.setInt8(o+15+i,clamp(c*6,-127,127)));return o+18;};
const b64=u=>{let s='';for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s);},un64=s=>{const a=atob(s),u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return new DataView(u.buffer);};
const size=o=>{const s=JSON.stringify(o);let n=0;for(let i=0;i<s.length;i++)n+=s.charCodeAt(i)>127?2:1;return n;};

// ---- things that must arrive: numbered, repeated until everybody has them
const tell=(...e)=>{out.push([++seq,...e]);if(out.length>400)out.splice(0,100);};
const some=(L,max)=>{const o=[];let n=0;for(const e of L){const s=size(e)+1;if(n+s>max)break;o.push(e);n+=s;}return o;};
// ---- effects: sent three times, never waited for
const SKIP=new Set(['step','land','jump','whoosh','ui']);const cap={};
function rec(op,...a){ if(W.vis||W.mute||!T||N.st!=='play')return;if(op==='d'||op==='p'&&(!a[1]||SKIP.has(a[0])))return;if(op==='t'&&(cap.t=(cap.t||0)+1)>3)return;if(!N.host&&(op==='z'||op==='g'||op==='k'))return;
  const src=N.host?W.recSrc||0:W.pl?.id||0;a=a.map(x=>x?.isVector3?arr(x):typeof x==='number'?r2(x):Array.isArray(x)?x.map(y=>y?.isVector3?arr(y):y):x);if(op==='w'&&a[1]){const {r,c,life,hot,dark,up,w}=a[1];a[1]={r:r&&r2(r),c,life,hot,dark,w,up:up?.isVector3?arr(up):undefined};}fxOut.push({n:0,e:[++fxSeq,op,src,...a]});if(fxOut.length>70)fxOut.shift(); }
function playFx(op,src,a){ const v=x=>vec(x,320),k=(x,m=9)=>num(x,-m,m,1),col=c=>typeof c==='string'?c.slice(0,24):'#fff';const f=byId(src);
  if(op==='w'){const o=a[1]||{};wave(v(a[0]),{r:num(o.r,.1,12,2),c:col(o.c),life:num(o.life,.05,3,.5),hot:num(o.hot,0,6,1.6),dark:o.dark,w:o.w?num(o.w,0,3):undefined,up:o.up?vec(o.up,2):undefined});}
  else if(op==='y')say(txt(a[0],24),v(a[1]),col(a[2]),num(a[3],.3,2.5,1));else if(op==='l')flashLight(v(a[0]),col(a[1]),num(a[2],0,250),num(a[3],.02,2),num(a[4],1,40));else if(op==='h'){const p=v(a[0]),d=a[1]?vec(a[1],3):null;FX.hit(p,d,k(a[2],4),col(a[3]));if(d&&W.client){let b=null,bs=.9;for(const x of W.fighters){if(x.gone||x.dead||x.down>0||x.guard)continue;const q=Math.hypot(x.cp.x-p.x,x.cp.z-p.z)+Math.abs(x.cp.y-p.y)*.3;if(q<bs){bs=q;b=x;}}b?.react(p,d,k(a[2],4)*.7);}}else if(op==='o')FX.poof(v(a[0]),col(a[1]));else if(op==='p')play(String(a[0]).slice(0,24),v(a[1]),num(a[2],.1,3,1));else if(op==='t')tracer(v(a[0]),v(a[1]),a[2]===2?2:!!a[2],num(a[3],.2,8,1));
  else if(op==='z'){if(!N.host)strike(String(a[0]),num(a[1],-99,99),num(a[2],-99,99),num(a[3],-99,99),num(a[4],.3,5,1),num(a[5],.1,4,1),num(a[6],0,30)|0,num(a[7],-9,9));}else if(op==='g'){if(!N.host)gust(num(a[0],-9,9),num(a[1],0,9),num(a[2],0,4),num(a[3],0,6));}
  else if(op==='b'){const g=byId(+a[0]);if(g?.rem&&g.w?.gun&&Array.isArray(a[1])){const L=a[1].slice(0,8).map(d=>vec(d,2).normalize());if(!L.length)return;const v0=W.vis;W.vis=1;g.blast(L,L[0]);W.vis=v0;}}
  else if(op==='a'){const g=byId(+a[0]);if(g?.rem){const c=a[2]||{};castFx(g,num(a[1],.3,4,1),{d:Array.isArray(c.d)?[num(c.d[0],-1,1),num(c.d[1],-1,1)]:null,ids:Array.isArray(c.ids)?c.ids.slice(0,3).map(Number):null});}} }

// ---- what the fighters and the match call
const wire={ call(f,m,a){ if(!N.on)return;const L=JSON.parse(JSON.stringify(a,(k,v)=>typeof v==='number'?r2(v):v));if(N.host){if(f.net)tell('m',f.id,m,L);}else tell('m',f.id,m,L); },
  hit(f,o,self){ tell('H',f.id,{g:r2(o.dmg||0),d:arr(o.dir),f:r2(o.f||0),u:o.up===undefined?undefined:r2(o.up),k:typeof o.kd==='number'?r2(o.kd):o.kd?1:0,s:o.stun?r2(o.stun):undefined,w:o.slow?r2(o.slow):undefined,q:o.poise,o:o.down,x:o.friendly?1:undefined,b:o.m?(o.b||0)+1:undefined,p:o.p&&arr(o.p),me:self}); },
  // the friend's own computer says whether he blocked, parried or stepped aside; without an answer in a second the blow lands
  ask(f,src,o){ const i=qi=qi%9999+1;asks.set(i,{f,src,o,t:now()});tell('q',i,f.net.peer,src.id,r2(o.dmg||0),arr(o.dir),o.b||0,o.m?1:0,o.p?arr(o.p):0,r2(o.f||0)); },
  claim:(...a)=>tell(...a.map(x=>x?.isVector3?arr(x):Array.isArray(x)?x.map(r2):typeof x==='number'?r2(x):x)) };
export function startNet(){ W.net=wire;W.rec=rec;W.client=!N.host;W.quiet=f=>{const m=W.mute;W.mute=1;f();W.mute=m;};known=new Set();kProps=new Set();fxOut=[];fxQ=[];if(N.host)W.on.tile=i=>tell('T',i);else W.on.tile=null; }
export function endNet(){ W.net=null;W.rec=null;W.client=false;W.quiet=null;W.on.tile=null;W.my=0;W.pvp=false; }
let qi=0;const asks=new Map();
function settleAsk(i,r){ const q=asks.get(i);if(!q)return;asks.delete(i);if(q.f.gone||q.f.dead||q.src?.gone)return;q.f.hit(q.src,{...q.o,r}); }
export const announce=(...e)=>tell(...e);

// ---- a fighter who lives on another computer
Fighter.prototype.setRem=function(r){ if(this.rem===r||!this.b)return;this.rem=r;this.b.setBodyType(r?RAPIER.RigidBodyType.KinematicPositionBased:RAPIER.RigidBodyType.Dynamic,true);this.nb.length=0;this.atk=null;this.hf=false;if(!r){this.down=0;this.stun=0;this.ghost=0;this.dive=0;this.charge=-1;this.b.setLinvel({x:0,y:0,z:0},true);this.c.setCollisionGroups(GR.fighter);} };
Fighter.prototype.nstep=function(dt){ const b=this.nb,C=this.net?.clock||N.clock;this.pv.copy(this.v);for(const k of ['abCd','combatT','barT','splT'])this[k]-=dt;if(this.atkThrow>0)this.atkThrow-=dt;this.flash=Math.max(0,this.flash-dt*7);if(this.poise<this.maxPoise)this.poise+=dt*7;this.flyT-=dt;
  const t=C?C.t():0;while(b.length>2&&b[1].t<=t)b.shift();const A=b[0],B=b[1];let S=A;if(A){let p=t1.copy(A.p),q=q1.copy(A.q),y=A.yaw;if(B){const k=clamp((t-A.t)/Math.max(1,B.t-A.t),0,1.6);if(A.p.distanceToSquared(B.p)>16){if(k>.5){p.copy(B.p);q.copy(B.q);y=B.yaw;}}else{p.lerp(B.p,k);q.slerp(B.q,Math.min(1,k));let d=(B.yaw-A.yaw)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;y=A.yaw+d*Math.min(1,k);}if(k>=.5)S=B;}
    const hb=S.hb?byId(S.hb):null;this.heldBy=hb&&!hb.gone&&!hb.dead?hb:null;if(this.heldBy){const o=this.heldBy;p.set(o.cp.x,o.cp.y+.98*o.size+.12*this.size,o.cp.z);q.setFromAxisAngle(t2.set(0,1,0),o.yaw+Math.PI/2).multiply(q2.setFromAxisAngle(t2.set(0,0,1),Math.PI/2));}
    const far=p.distanceToSquared(this.cp)>9;if(far){this.b.setTranslation(p,true);this.pp.copy(p);this.cp.copy(p);if(this.limb)for(const l of this.limb){l.p.copy(p);l.o.copy(p);}}else{this.v.copy(p).sub(this.cp).divideScalar(dt);if(this.v.lengthSq()>1600)this.v.setLength(40);}this.b.setNextKinematicTranslation(p);this.b.setNextKinematicRotation(q);
    this.lyaw=this.yaw;this.yaw=y;const g0=this.gr;this.gr=S.gr;this.sprint=S.sprint;this.dive=S.dive?1:0;this.aimY=S.ly;this.hf=S.held;if(S.grd&&!this.guard)this.gT=0;this.guard=S.grd;this.gT+=dt;this.gH=Math.max(0,this.gH-dt*5);if(this.open>0)this.open-=dt;if(this.dodT>0)this.dodT-=dt;this.prot=S.prot?.2:0;this.slowT=S.slowT?Math.max(this.slowT,.1):0;this.stun=S.stun?.1:0;this.safe=S.safe?Math.max(this.safe,.1):0;
    if(!this.dead)this.down=S.down?Math.max(.1,this.down-dt):0;if(S.ghost!==this.ghost>0){this.c.setCollisionGroups(S.ghost?GR.ghost:GR.fighter);if(!S.ghost&&this.ghost>0)play('pop',this.cp,.7);}this.ghost=S.ghost?.1:0;if(S.charge)this.charge=Math.min(.75,Math.max(0,this.charge)+dt);else this.charge=-1;if(S.climb&&!(this.climbA>0))this.climbA=.42;if(S.thr&&!(this.atkThrow>0))this.atkThrow=.28;this.rel=S.rel?.1:0;
    if(S.w!==this.wid&&!this.dead&&(!N.host||this.net))this.setWeapon(S.w);if(!N.host){this.hp=S.hp;if(S.dead&&!this.dead){this.dead=true;this.deadT=0;}}
    if(S.an!==this.anS){if(this.anS!==undefined&&S.a&&!this.dead){const a=ATK[S.a];this.atk={n:S.a,a,t:0,hit:true,next:a.multi||0,sp:(this.w&&a.w?this.w.spd:1)*(!this.net&&this.team!==0?.8:1)};this.combatT=4;play('whoosh',this.cp,a.big?.75:1.05);}this.anS=S.an;}
    if(this.gr){if(!g0){const k=clamp(-this.pv.y/13,0,1.4);if(k>.25){this.sqv-=k*9;FX.dust(t2.set(p.x,this.gy+.05,p.z),k,W.dust);play('land',this.cp,k);}this.onLand?.(k);}this.airT=0;}else{if(g0&&this.v.y>4){this.sqv+=7;play('jump',this.cp);}this.airT+=dt;}
    if((this.id+(rr0++))%5===0||this.gy===undefined){const h=castN(p,DN,(W.holes||W.killY!==undefined?8:4)*this.size,G.STATIC|G.PROP,this.c);this.gy=h?p.y-h.timeOfImpact:-50;}else if(this.gr)this.gy=p.y-.6*this.size;
  }
  const A2=this.atk;if(A2){A2.t+=dt*A2.sp;const a=A2.a,k=A2.t/a.t;if(a.spin)this.spinA=0;if(a.quake&&!A2.q&&(a.air?this.gr&&A2.t>.12:k>.56)){A2.q=true;const m=W.mute;W.mute=1;this.quake(a.quake);W.mute=m;}if(k>=1||a.air&&this.gr&&A2.t>.16)this.atk=null;}
  const hs=Math.hypot(this.v.x,this.v.z);if(this.gr&&hs>.6&&!this.down&&!this.ride){const o=this.phase;this.phase+=hs*dt*(this.J.hd?6.283/stride(hs/this.size):2.55)/this.size;if(Math.floor(o/Math.PI)!==Math.floor(this.phase/Math.PI)&&hs>2){play('step',this.cp);if(this.sprint&&hs>6)FX.dust(t2.set(this.cp.x,this.gy+.05,this.cp.z),.28,W.dust);}}
  if(this.held&&!(this.held instanceof Fighter)){const o=this.held;if(!o.body)this.held=null;else if(N.host){o.body.setTranslation({x:this.cp.x,y:this.cp.y+.78*this.size+o.r*.8,z:this.cp.z},true);o.body.setLinvel({x:this.v.x,y:0,z:this.v.z},true);o.body.setAngvel({x:0,y:0,z:0},true);o.live=2;}}
  if(this.dead){this.deadT=(this.deadT||0)+dt;if(N.host&&this.deadT>(this.hold?7.8:2.6))this.remove(true);} };
let rr0=0;const t1=V(),t2=V(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),DN={x:0,y:-1,z:0};

// ---- host: describe what appeared and disappeared since the last packet
const RT=1000;
export function mapReady(){ P.nid=RT;kProps=new Set(P.props.map(o=>o.nid)); }
const desc=f=>['F',f.id,f.def.species==='human'&&FIGHTERS.some(x=>x.id===f.def.id)&&!f.def.special?1:0,f.def.id,f.v0,f.team,f.name,(f.boss?1:0)|(f.tag?2:0)|(f.human?4:0),r2(f.size),Math.round(f.maxHp),f.net?f.net.peer:f.isPlayer?N.me:'',Math.max(0,WID.indexOf(f.wid)),r2(f.cp.x),r2(f.cp.y-.6*f.size),r2(f.cp.z),r2(f.yaw),r2(f.power),r2(f.speed),r2(f.cdK||1),r2(f.abK||1),(f.def.head||'')+'|'+(f.def.wear||'')+'.'+(f.def.emo||'')];
const pdesc=o=>{const p=arr(o.cp);if(o.weapon)return ['P',o.nid,'w',p,o.weapon];if(o.food)return ['P',o.nid,'f',p];if(o.nade)return ['P',o.nid,'n',p];if(o.ammo)return ['P',o.nid,'a',p];if(o.boom)return ['P',o.nid,'b',p,o.at];if(o.wood)return ['P',o.nid,'c',p,o.wood];return null;};
export const redo=f=>known.delete(f.id);
function diff(){ if(W.race)return;if(N.st!=='play'&&N.st!=='load')return;const ids=new Set();for(const f of W.fighters){if(f.gone)continue;ids.add(f.id);if(!known.has(f.id)){known.add(f.id);tell(...desc(f));}}for(const i of known)if(!ids.has(i)){known.delete(i);tell('X',i);}
  const ps=new Set();for(const o of P.props){ps.add(o.nid);if(!kProps.has(o.nid)){kProps.add(o.nid);const d=pdesc(o);if(d)tell(...d);}}for(const i of kProps)if(!ps.has(i)){kProps.delete(i);tell('R',i,gone[i]||0);delete gone[i];} }
const gone={};export const propGone=o=>{if(o.rm)gone[o.nid]=o.rm;};
// a newcomer in the middle of a match gets everything again
export function welcome(p){ tell('go',{...N.go,to:p.id});known=new Set();const miss=[];const have=new Set(P.props.map(o=>o.nid));for(let i=1;i<=(N.mapN||0);i++)if(!have.has(i))miss.push(i);tell('sy',p.id,miss);for(const o of P.props)if(o.nid>RT){const d=pdesc(o);if(d)tell(...d);}tell('r',...(N.round||[1,1,0,0]),1);for(const [i,h] of coverState())tell('cv',i,h,1); }

// ---- twenty times a second
// a call, a locked screen: the clock stood still here, so nobody has been silent for that long
let beat=0;const nap=t=>{const g=t-beat;beat=t;if(g<2500||g>1e9)return;lastPkt+=g;joining+=g;for(const p of N.peers.values())p.seen+=g;};
document.addEventListener('visibilitychange',()=>{if(T){if(document.hidden&&N.host)try{hostSend(now());}catch{}else pump();}});
let knock=0;
function pump(){ if(!T)return;const t=now();nap(t);cap.t=0;try{N.host?hostSend(t):clientSend(t);}catch(e){console.warn('send',e);}
  if(N.host){for(const [i,q] of asks)if(t-q.t>1000)settleAsk(i,0);for(const p of [...N.peers.values()])if(t-p.seen>(N.st==='load'||!p.ready?60000:20000))bye(p.id);}
  else{if(!N.hostId&&t-joining>18000){joining=1e15;N.cb.lost?.('Комната не найдена. Проверь код.');}if(N.hostId){N.lag=t-lastPkt;if(N.lag>4500&&!N.loading&&t-knock>3000){knock=t;T.again?.();}if(N.lag>(N.hid?120000:30000)&&N.st!=='load')N.cb.lost?.('Связь с хозяином пропала');}}
  if(W.net&&!N.loading)drain(); }
function hostSend(t){ pktN++;const lobby=N.st==='lobby'||N.st==='end';if(lobby&&pktN%6)return;if(!lobby)diff();let min=seq;for(const p of N.peers.values())min=Math.min(min,p.ack);out=out.filter(e=>e[0]>min);
  const o={k:'h',i:N.me,q:pktN,T:Math.round(t),st:N.st,z:document.hidden?1:0,L:[[N.me,N.nick,N.hero,1],...[...N.peers.values()].map(p=>[p.id,p.nick,p.hero,p.ready?1:0])],a:Object.fromEntries([...N.peers.values()].map(p=>[p.id,[p.last,p.from]]))};if(lobby||N.st==='load'){o.info=N.info;}if(N.st==='play'&&W.race){o.t=r2(W.t);o.rs=W.race.pack();}else if(N.st==='play'){o.t=r2(W.t);o.n=N.left;const F=W.fighters.filter(f=>!f.gone),n=F.length*21,m=[];
      if(P.props.length){const L=P.props.filter(q=>q.body);for(const q of L){const mv=!q.body.isSleeping();q.sn=mv?4:(q.sn||0)-1;}const mv=L.filter(q=>q.sn>0);for(let i=0;i<Math.min(30,mv.length);i++)m.push(mv[(rr+i)%mv.length]);rr+=30;const s=L[pktN%L.length];if(s&&!m.includes(s))m.push(s);}
      const D=new DataView(new ArrayBuffer(1+n+m.length*18));D.setUint8(0,F.length);let k=1;for(const f of F)k=putF(D,k,f);for(const q of m)k=putP(D,k,q);o.s=b64(new Uint8Array(D.buffer));}
  let left=T.max-size(o)-40;o.e=some(out,Math.max(300,left*.8));left-=size(o.e);const fx=[];for(let i=fxOut.length-1;i>=0;i--){const s=size(fxOut[i].e)+1;if(s>left)break;left-=s;fx.unshift(fxOut[i].e);fxOut[i].n++;}o.x=fx;fxOut=fxOut.filter(f=>f.n<3);T.send(o); }
function clientSend(t){ pktN++;const lobby=N.st!=='play'&&N.st!=='load';if(lobby&&pktN%6&&!out.length)return;const o={k:'c',i:N.me,q:pktN,T:Math.round(t),n:N.nick,h:N.hero,u:N.ups,a:last,re:N.re||undefined,rd:N.ready?1:0,c:N.car};if(W.race&&N.st==='play')o.rs=W.race.pack();const f=W.pl;if(N.st==='play'&&f&&!f.gone&&!f.rem&&W.net){const D=new DataView(new ArrayBuffer(21));putF(D,0,f);o.s=b64(new Uint8Array(D.buffer));}
  o.e=some(out,Math.min(2600,T.max-700));const fx=[];let left=900;for(let i=fxOut.length-1;i>=0;i--){const s=size(fxOut[i].e)+1;if(s>left)break;left-=s;fx.unshift(fxOut[i].e);fxOut[i].n++;}o.x=fx;fxOut=fxOut.filter(f=>f.n<3);T.send(o); }

// ---- packets that came in
function recv(o){ if(!o||typeof o!=='object'||typeof o.i!=='string'||o.i===N.me)return;const id=o.i.slice(0,12);
  if(N.host){if(o.k!=='c')return;if(o.bye){bye(id);return;}let p=N.peers.get(id);if(!p){if(typeof o.re==='string'&&o.re!==id&&N.peers.has(o.re))bye(o.re);if(N.peers.size>=7)return;p={id,peer:id,q:-1,last:0,from:seq,ack:seq,fx:0,clock:new Clock(),nick:txt(o.n)||'Друг',hero:'king',ready:false};N.peers.set(id,p);p.seen=now();p.hero=isHero(o.h)?o.h:'king';N.cb.joined?.(p);}
    if(!(o.q>p.q))return;p.q=o.q;p.seen=now();p.clock.add(num(o.T,0,1e12));const h=isHero(o.h)?o.h:p.hero,n=txt(o.n)||'Друг',rd=!!o.rd;if(h!==p.hero||n!==p.nick||rd!==p.ready){p.hero=h;p.nick=n;p.ready=rd;N.cb.lobby?.();}if(o.u&&typeof o.u==='object')p.ups={pow:num(o.u.pow,0,5),hp:num(o.u.hp,0,5),spd:num(o.u.spd,0,5),ab:num(o.u.ab,0,5),w:/^[a-z]{0,12}\.[a-z]{0,12}$/.test(o.u.w)?o.u.w:''};
    if(Array.isArray(o.c)&&String(o.c)!==String(p.car)){p.car=[String(o.c[0]).slice(0,16),String(o.c[1]).slice(0,9)];N.cb.lobby?.();}if(W.race&&typeof o.rs==='string'){W.race.unpack(o.rs,num(o.T,0,1e12),p);p.live=1;}if(Number.isFinite(o.a))p.ack=Math.max(p.ack,Math.min(seq,o.a));if(typeof o.s==='string'&&o.s.length<40){const s=getF(un64(o.s),0,num(o.T,0,1e12)),f=byId(s.id);if(f&&f.net?.peer===id){f.nb.push(s);if(f.nb.length>14)f.nb.shift();p.live=1;}}
    for(const e of Array.isArray(o.e)?o.e:[])if(e[0]>p.last){p.last=e[0];if(W.net&&(N.st==='play'||N.st==='end'&&e[1]==='em'))claim(p,e.slice(1));}
    for(const e of Array.isArray(o.x)?o.x:[])if(e[0]>p.fx){p.fx=e[0];const f=W.pl&&byId(+e[2]);if(W.net&&N.st==='play'&&f?.net?.peer===id){W.recSrc=f.id;if(e[1]==='b'||e[1]==='a')rec(e[1],...e.slice(3));playFx(e[1],e[2],e.slice(3));W.recSrc=0;}}return;}
  if(o.k!=='h'||N.hostId&&N.hostId!==id)return;if(o.bye){bye(id);return;}if(!N.hostId){N.hostId=id;N.clock=new Clock();}if(!(o.q>(N.q??-1)))return;N.q=o.q;N.hid=!!o.z;lastPkt=now();N.clock.add(num(o.T,0,1e12));const t=num(o.T,0,1e12);
  const st=String(o.st),L=JSON.stringify(o.L)+st+JSON.stringify(o.info||0);const was=N.hst;N.hst=st;if(L!==N.lk){N.lk=L;N.list=(Array.isArray(o.L)?o.L:[]).slice(0,8).map(x=>({id:String(x[0]),nick:txt(x[1])||'Друг',hero:isHero(x[2])?x[2]:'king',ready:!!x[3]}));if(o.info)N.info=o.info;N.cb.lobby?.();}
  const a=o.a?.[N.me];if(!a)return;if(last<0)last=num(a[1],0,1e9);out=out.filter(e=>e[0]>a[0]);for(const e of Array.isArray(o.e)?o.e:[])if(e[0]>last){last=e[0];const v=e.slice(1);if(v[0]==='go'){if(!v[1]?.to||v[1].to===N.me){pend=[];N.st='load';N.loading=true;N.ready=false;N.cb.go?.(v[1]);}}else pend.push(v);}
  if(st==='lobby'&&was&&was!=='lobby'&&was!=='end')N.cb.stop?.();
  if(!W.net||N.loading)return;N.left=num(o.n,0,999);if(Number.isFinite(o.t)){if(Math.abs(o.t-W.t)>.4)W.t=o.t;else W.t+=(o.t-W.t)*.05;}
  if(W.race&&typeof o.rs==='string'){W.race.unpack(o.rs,t);return;}if(typeof o.s==='string'){const D=un64(o.s),n=D.getUint8(0);let k=1;for(let i=0;i<n&&k+21<=D.byteLength;i++,k+=21){const s=getF(D,k,t),f=byId(s.id);if(!f)continue;if(f===W.pl&&!f.rem){own(f,s);continue;}f.nb.push(s);if(f.nb.length>14)f.nb.shift();}for(;k+18<=D.byteLength;k+=18)propIn(D,k);}
  for(const e of Array.isArray(o.x)?o.x:[])if(e[0]>fxSeen){fxSeen=e[0];if(W.pl&&+e[2]===W.pl.id)continue;fxQ.push([t,e]);} }
// my own fighter: health and "somebody carries me" come from the host
function own(f,s){ f.hp=s.hp;const hb=s.hb?byId(s.hb):null;if(hb!==f.heldBy&&(hb||f.heldBy)){f.heldBy=hb;f.c.setCollisionGroups(hb?GR.held:GR.fighter);if(hb){f.ctrl=0;f.down=Math.max(f.down,.4);f.atk=null;}}if(s.dead&&!f.dead){f.dead=true;f.deadT=0;f.down=1;f.atk=null;f.c.setFriction(.62);N.cb.died?.();}
  const h=f.held;if(h&&W.t-(f.heldAt||0)>.9&&(h instanceof Fighter?h.nb.at(-1)?.hb!==f.id:!h.body)){f.drop(1);} }
function propIn(D,k){ const nid=D.getUint16(k,true),o=P.props.find(q=>q.nid===nid);if(!o?.body||o===W.pl?.held)return;const p=t1.set(D.getInt16(k+2,true)/100,D.getInt16(k+4,true)/100,D.getInt16(k+6,true)/100),q=q1.set(D.getInt8(k+8),D.getInt8(k+9),D.getInt8(k+10),D.getInt8(k+11));if(q.lengthSq()<1)return;q.normalize();const v=[0,1,2].map(i=>D.getInt8(k+12+i)/4),w=[0,1,2].map(i=>D.getInt8(k+15+i)/6),d=p.distanceTo(o.cp),still=!v.some(Boolean)&&!w.some(Boolean);
  if(d>1.6){o.body.setTranslation(p,true);o.body.setRotation(q,true);o.cp.copy(p);o.pp.copy(p);o.live=2;}else if(still){if(d>.02||o.cq.angleTo(q)>.05){o.body.setTranslation(o.cp.clone().lerp(p,.5),true);o.body.setRotation(o.cq.clone().slerp(q,.5),true);o.live=3;}}else o.body.setRotation(o.cq.clone().slerp(q,.4),true);
  if(!still||d>.02){o.body.setLinvel({x:v[0]+(p.x-o.cp.x)*5,y:v[1]+(p.y-o.cp.y)*5,z:v[2]+(p.z-o.cp.z)*5},true);o.body.setAngvel({x:w[0],y:w[1],z:w[2]},true);} }
// effects wait until the fighters on the screen reach the same moment
export function netFrame(){ if(!N.clock||N.host||!W.net)return;const t=N.clock.t();while(fxQ.length&&(fxQ[0][0]<=t||fxQ.length>90)){const [,e]=fxQ.shift();const m=W.mute;W.mute=1;try{playFx(e[1],e[2],e.slice(3));}finally{W.mute=m;}} }

// ---- client: what the host said
function drain(){ if(N.host)return;while(pend.length&&!N.loading){const e=pend.shift();try{heard(e);}catch(x){console.warn('event',e[0],x);}} }
function heard(e){ const [k,...a]=e;const f=k==='m'||k==='X'?byId(+a[0]):null;W.sync=true;try{
  if(k==='F')N.cb.fighter?.({id:+a[0],hero:!!a[1],key:String(a[2]),v:num(a[3],0,9)|0,team:a[4]?1:0,name:txt(a[5],26),boss:!!(a[6]&1),tag:!!(a[6]&2),human:!!(a[6]&4),size:num(a[7],.5,2.5,1),maxHp:num(a[8],1,5000,100),owner:String(a[9]||''),w:WID[a[10]]||null,p:V(num(a[11],-99,99),num(a[12],-99,99),num(a[13],-99,99)),yaw:num(a[14],-99,99),power:num(a[15],.1,20,1),speed:num(a[16],1,20,6),cdK:num(a[17],.05,2,1),abK:num(a[18],.3,5,1),head:String(a[19]||'')});
  else if(k==='X'){if(f){if(f===W.pl)f.dead=true;f.remove(true);}}
  else if(k==='P'){const nid=num(a[0],RT,65000);if(P.props.some(o=>o.nid===nid))return;const p=vec(a[2],99),n0=P.nid;P.nid=nid-1;let o=null;if(a[1]==='w'&&WEAPONS[a[3]])o=dropItem(a[3],p);else if(a[1]==='f')o=dropFood(p);else if(a[1]==='n')o=liveNade(p);else if(a[1]==='a')o=dropAmmo(p);else if(a[1]==='b')o=barrel(p.x,p.z,p.y);else if(a[1]==='c'&&typeof a[3]?.[0]==='string')o=thing(a[3][0],p.x,p.z,{...a[3][3],y:p.y,wood:1});P.nid=n0;}
  else if(k==='R'){const o=P.props.find(q=>q.nid===+a[0]);if(!o)return;const p=o.cp.clone();for(const x of W.fighters)if(x.held===o)x.held=null;const i=W.items.indexOf(o);if(i>=0)W.items.splice(i,1);N.cb.dropProp?.(o);if(a[1]===1)blow(p);else if(a[1]===2)N.cb.crack?.(p);else if(a[1]===3)play('ready',p);}
  else if(k==='m'){if(f&&!f.rem){const x=a[2]||[];if(a[1]==='knock'){f.prot=0;f.knock(vec(x[0],3),num(x[1],0,40),num(x[2],-9,30),f.cp,num(x[3],0,9));}else if(a[1]==='push')f.push(num(x[0],-40,40),num(x[1],-40,40),num(x[2],-40,40));else if(a[1]==='launch')f.launch(num(x[0],-40,40),num(x[1],-40,40),num(x[2],-40,40),num(x[3],0,5));else if(a[1]==='mod')f.mod(mods(x[0]));else if(a[1]==='ouch')f.ouch(num(x[0],0,200));else if(a[1]==='ammo')f.addAmmo();}}
  else if(k==='q'){const g=W.pl;if(a[1]!==N.me||!g||g.dead)return;const o={dmg:num(a[3],0,400),dir:vec(a[4],2),b:num(a[5],0,4),m:a[6]?1:0,p:a[7]?vec(a[7],320):g.cp.clone(),f:num(a[8],0,60)},src=byId(+a[2]);let r=g.ghost>0||g.safe>0||g.prot>0?3:g.defend(src,o);const m=W.mute;W.mute=1;if(r&&!(g.prot>0))g.defFx(r,src,o);W.mute=m;if(r===4)g.mod({stun:DEFENSE.breakStun,atk:0});else if(!r)g.flash=1;tell('qa',+a[0],r);}
  else if(k==='T')W.tileWarn?.(num(a[0],0,2000)|0);
  else if(k==='sy'){if(a[0]===N.me)for(const i of a[1]||[]){const o=P.props.find(q=>q.nid===i);if(o)N.cb.dropProp?.(o);}}
  else if(k==='rc')N.cb.rc?.(a);else if(k==='em'){if(a[0]!==N.me)N.cb.emote?.(String(a[0]),num(a[1],0,4)|0);}
  else N.cb.event?.(k,a);
  }finally{W.sync=false;} }
const mods=o=>{const r={};for(const k of ['stun','safe','slowT','ctrl','cd','open'])if(o&&k in o)r[k]=num(o[k],0,12);if(o&&'atk' in o)r.atk=0;return r;};

// ---- host: what a friend's computer reports about his fighter
function claim(p,e){ const [k,...a]=e,f=W.fighters.find(x=>x.net?.peer===p.id&&!x.gone);if(k==='rc'){N.cb.rc?.(a,p);return;}if(k==='em'){const i=num(a[0],0,4)|0;announce('em',p.id,i);N.cb.emote?.(p.id,i);return;}if(k==='pp'){N.cb.perk?.(p,String(a[0]));return;}if(!f)return;
  if(k==='H'){const v=byId(+a[0]),o=a[1]||{};if(!v||o.me&&v!==f||!o.me&&(v.team===f.team||f.dead))return;const dir=vec(o.d,2);const h={dmg:num(o.g,0,160),dir,f:num(o.f,0,45),up:o.u===undefined?undefined:num(o.u,-5,30),kd:num(o.k,0,1),stun:num(o.s,0,8),slow:num(o.w,0,14),poise:o.q===undefined?undefined:num(o.q,0,5),down:o.o===undefined?undefined:num(o.o,0,6),friendly:o.x||o.me?1:undefined,m:o.b?1:undefined,b:o.b?num(o.b,1,5)-1:undefined,self:o.me?1:undefined,p:o.p?vec(o.p,99):v.cp};v.hit(o.me?null:f,h);}
  else if(k==='m'){const v=byId(+a[0]),x=a[2]||[];if(!v||v===f||v.dead)return;if(a[1]==='knock')v.knock(vec(x[0],3),num(x[1],0,40),num(x[2],-9,30),v.cp,num(x[3],0,9));else if(a[1]==='push')v.push(num(x[0],-30,30),num(x[1],-30,30),num(x[2],-30,30));else if(a[1]==='mod')v.mod(mods(x[0]));}
  else if(k==='qa'){if(asks.get(+a[0])?.f===f)settleAsk(+a[0],num(a[1],0,4)|0);}
  else if(f.dead)return;
  else if(k==='hs')f.splat(num(a[0],0,40));else if(k==='fell'){f.hp-=f.maxHp*.25;W.on.fell?.(f);if(f.hp<=0){f.dead=true;W.on.ko?.(f,f.lastBy||null,true);f.remove(false);}}
  else if(k==='gw'){const o=P.props.find(q=>q.nid===+a[0]&&q.weapon);if(o){const w=o.weapon;removeItem(o);f.setWeapon(w);}}
  else if(k==='dw'){if(WEAPONS[a[0]]&&P.props.length<160){const hot=num(a[3],0,2);dropItem(a[0],vec(a[1],99),vec(a[2],30),hot?{by:f,hot,dmg:num(a[4],0,60)}:null);}}
  else if(k==='nd'){if((f.ndT||0)>W.t||P.props.length>160)return;f.ndT=W.t+.35;const p=vec(a[0],99);if(p.distanceTo(f.cp)<4)W.nade(p,vec(a[1],30),f);}
  else if(k==='g'){if(f.held)f.drop();const h=a[0]?byId(+a[1]):P.props.find(q=>q.nid===+a[1]);if(!h||a[0]&&(h.dead||h.heldBy||h.team===f.team||h.boss)||h.cp.distanceTo(f.cp)>5)return;f.held=h;if(a[0]){if(h.rem)W.net.call(h,'mod',[{ctrl:0,atk:0}]);h.heldBy=f;h.ctrl=0;h.down=Math.max(h.down,.5);h.atk=null;h.c.setCollisionGroups(GR.held);play('yelp',h.cp,1.3);}else if(h.body){h.col.setCollisionGroups(GR.held);h.by=f;}}
  else if(k==='gd'){if(f.held)f.drop();}
  else if(k==='gs'){const h=f.held;if(!(h instanceof Fighter)||h.id!==+a[0])return;f.slam(h,V(num(a[1],-1,1),0,num(a[2],-1,1)).normalize());}
  else if(k==='gt'){const h=f.held;if(!h||(h.id||h.nid)!==+a[1])return;f.drop();if(!(h instanceof Fighter)&&!h.body)return;f.toss(h,V(num(a[2],-1,1),0,num(a[3],-1,1)).normalize(),num(a[4],0,20),num(a[5],0,9));}
  else if(k==='pk'){const o=P.props.find(q=>q.nid===+a[0]);if(!o?.body)return;const i=(a[1]||[]).map(x=>num(x,-900,900)),at=a[2]?(a[2]).map(x=>num(x,-99,99)):null;if(i.length<3)return;poke(f,o,i,at,num(a[3],0,90),num(a[4],0,2),!!a[5]);}
}
if(/[?&]dev/.test(location.search))window.NET=N;
