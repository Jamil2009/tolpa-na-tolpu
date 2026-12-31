// Why come back tomorrow: three tasks a day, achievements, costumes and emotions. Everything lives in the browser, coins are the same as in the garage.
import { store, save } from './perks.js';
import { WEAR } from './wear.js';
export const EMO=[['dance','Дискотека',300],['cool','Крутой шаг',300],['silly','Дурачок',400],['wild','Безумие',500],['angry','Злюка',400],['squat','Приседания',350],['clap','Браво',250],['laugh','Ржака',350]];
const g=store.g??={}; g.st??={};g.a??={};g.own??={};g.wear??={};g.emo??={};store.money??=300;
const POOL=[['ko',20,'Выруби 20 врагов',90],['ko',35,'Выруби 35 врагов',140],['abil',10,'Примени способность 10 раз',80],['throw',6,'Брось 6 врагов или вещей',90],['parry',5,'Отбей 5 ударов точным блоком',120],['dodge',8,'Увернись от 8 ударов',100],['win',2,'Победи в 2 драках',120],['boss',1,'Победи босса',110],['head',6,'Попади в голову 6 раз',110],['combo',15,'Собери серию из 15 ударов',100,1],['race',2,'Доедь до финиша в 2 гонках',110],['rtop',1,'Попади в тройку в гонке',120],['streak',3,'Выруби троих подряд',110,1],['big',12,'Попади 12 мощными ударами',90]];
export const ACH=[['win1','win',1,'Первая победа',100],['win25','win',25,'25 побед',300],['win100','win',100,'100 побед',1000],['ko100','ko',100,'100 нокаутов',250],['ko500','ko',500,'500 нокаутов',600],['ko2000','ko',2000,'2000 нокаутов',1500],['combo25','combo',25,'Серия из 25 ударов',200,1],['combo50','combo',50,'Серия из 50 ударов',500,1],['streak5','streak',5,'Мясорубка: пятеро подряд',300,1],['boss1','boss',1,'Первый босс',120],['boss5','boss',5,'5 боссов',300],['boss30','boss',30,'30 боссов',900],['parry25','parry',25,'25 точных блоков',250],['throw50','throw',50,'50 бросков',250],['head40','head',40,'40 попаданий в голову',300],['maps','maps',6,'Победа на каждой карте',500,1],['hell','hell',1,'Победа на уровне 5',700],['wave','wave',10,'10 раундов в выживании',400,1],['hill','hill',1,'Царь горы',150],['race1','race',1,'Первый финиш',100],['rwin10','rwin',10,'10 побед в гонках',500],['net','net',1,'Драка с друзьями',200]].map(([id,k,n,t,r,max])=>({id,k,n,t,r,max}));
const today=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();},yday=()=>{const d=new Date(Date.now()-864e5);return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();};
let say=()=>{}; export const onGoal=f=>{say=f;};
function roll(){ const t=today();if(g.day===t)return;let s=t%99991+7;const R=()=>(s=s*48271%2147483647)/2147483647,P=[...POOL],L=[];while(L.length<3){const x=P.splice(R()*P.length|0,1)[0];if(!L.some(i=>POOL[i][0]===x[0]))L.push(POOL.indexOf(x));}g.day=t;g.d=L;g.p=[0,0,0];g.all=0;save(); }
export const daily=()=>{roll();return g.d.map((i,n)=>{const [k,need,t,r,max]=POOL[i];return {k,need,t,r,max,p:Math.min(need,g.p[n]),done:g.p[n]>=need};});};
export const streakDays=()=>g.last===today()||g.last===yday()?g.run||0:0;
let dirty=0;
// something happened k times; for the records n is the value itself
export function did(k,n=1){ roll();const rec=k==='combo'||k==='streak'||k==='wave'||k==='maps';g.st[k]=rec?Math.max(g.st[k]||0,n):(g.st[k]||0)+n;
  g.d.forEach((i,j)=>{const [q,need,t,r]=POOL[i];if(q!==k||g.p[j]>=need)return;g.p[j]=rec?Math.max(g.p[j],n):g.p[j]+n;if(g.p[j]>=need){store.money+=r;say('Задание дня',t,r);if(!g.all&&g.p.every((p,m)=>p>=POOL[g.d[m]][1])){g.all=1;g.run=g.last===yday()?(g.run||0)+1:1;g.last=today();const b=100+50*Math.min(6,g.run);store.money+=b;say('Все задания дня',g.run>1?`Дней подряд: ${g.run}`:'Завтра будут новые',b);}dirty=1;}});
  for(const a of ACH)if(a.k===k&&!g.a[a.id]&&g.st[k]>=a.n){g.a[a.id]=1;store.money+=a.r;const w=WEAR.find(w=>w.ach===a.id);say('Достижение',a.t+(w?`. Костюм: ${w.n}`:''),a.r);dirty=1;}
  if(dirty||n>1||Math.random()<.2){dirty=0;save();} }
export const has=id=>!!g.a[id],stat=k=>g.st[k]||0,wearOwned=w=>w.ach?has(w.ach):!!g.own[w.id],emoOwned=id=>!!g.own['e_'+id];
export function buy(key,cost){ if(store.money<cost||g.own[key])return false;store.money-=cost;g.own[key]=1;save();return true; }
export const wornBy=h=>g.wear[h]||'',emoOf=h=>g.emo[h]||'';
export function putOn(h,id){ if(id)g.wear[h]=id;else delete g.wear[h];save(); } export function setEmo(h,id){ if(id)g.emo[h]=id;else delete g.emo[h];save(); }
// what the friends' computers get: costume.emotion
export const lookOf=h=>wornBy(h)+'.'+emoOf(h);
export const readLook=s=>{const [w,e]=String(s||'').split('.');return {wear:WEAR.some(x=>x.id===w)?w:'',emo:EMO.some(x=>x[0]===e)?e:''};};
roll();
