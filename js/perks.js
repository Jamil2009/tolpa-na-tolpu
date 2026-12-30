// Upgrades: cards between waves (one match) and hero levels (kept in the browser).
import { V } from './util.js';
export const PERKS=[
  {id:'dmg', n:'Тяжёлая рука',     t:'Урон +25%',                                    f:p=>{p.power*=1.25;}},
  {id:'hp',  n:'Толстая шкура',    t:'Здоровье +40 и полное лечение',                f:p=>{p.maxHp+=40;p.hp=p.maxHp;}},
  {id:'spd', n:'Лёгкие кроссовки', t:'Скорость +15%',                                f:p=>{p.speed*=1.15;}},
  {id:'cd',  n:'Горячая кровь',    t:'Способность заряжается на 30% быстрее',        f:p=>{p.cdK=(p.cdK||1)*.7;}},
  {id:'ab',  n:'Полная мощь',      t:'Способность на 35% сильнее и шире',            f:p=>{p.abK=(p.abK||1)*1.35;}},
  {id:'vamp',n:'Второе дыхание',   t:'Каждый нокаут возвращает 18 здоровья',                    f:p=>{p.vamp=(p.vamp||0)+18;}},
  {id:'crew',n:'Братва в деле',    t:'Напарники: +50% урона и полное лечение',       f:(p,W)=>{for(const m of W.fighters)if(m.team===0&&m!==p){m.power*=1.5;m.hp=m.maxHp;}}},
  {id:'help',n:'Подмога',          t:'К вам приходит ещё один друг',                 f:(p,W)=>W.on.reinforce?.()},
  {id:'fist',n:'Кулак-ракета',     t:'Последний удар серии запускает врагов дальше', f:p=>{p.rocket=1;}},
];
const KEY='friends-brawl'; let S={xp:{},up:{},wins:0,ko:0};
try{S={...S,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{}
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch{}};
export const store=S;
export const STATS=[['pow','Сила'],['hp','Здоровье'],['spd','Скорость'],['ab','Способность']];
export const level=id=>{let x=S.xp[id]||0,l=1;while(x>=60+l*40&&l<20){x-=60+l*40;l++;}return{l,x,need:60+l*40};};
export const ups=id=>S.up[id]??={pow:0,hp:0,spd:0,ab:0};
export const free=id=>level(id).l-1-Object.values(ups(id)).reduce((a,b)=>a+b,0);
export function upgrade(id,k){const u=ups(id);if(free(id)<=0||u[k]>=5)return false;u[k]++;save();return true;}
export function applyLevel(f,u=ups(f.def.id)){f.power*=1+.08*u.pow;f.maxHp=Math.round(f.maxHp*(1+.10*u.hp));f.hp=f.maxHp;f.speed*=1+.03*u.spd;f.cdK=(f.cdK||1)*(1-.07*u.ab);f.abK=(f.abK||1)*(1+.05*u.ab);}
export function gain(id,x){const a=level(id).l;S.xp[id]=(S.xp[id]||0)+Math.round(x);save();return level(id).l-a;}
