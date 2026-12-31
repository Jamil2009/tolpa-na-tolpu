// The window «Награды»: tasks of the day, achievements, costumes and emotions.
import { store } from './perks.js';
import { WEAR } from './wear.js';
import { EMO, ACH, daily, streakDays, has, stat, wearOwned, emoOwned, buy, wornBy, emoOf, putOn, setEmo, onGoal } from './goals.js';
import { play } from './audio.js';
import { IC } from './icons.js';
const $=id=>document.getElementById(id); let X=null,tab='day';
const T=[['day','Сегодня'],['wear','Костюмы'],['emo','Эмоции'],['ach','Достижения']];
const coin=n=>`<span class="money">${IC.coin}${n}</span>`;
export function initShop(x){ X=x;const b=$('btnGoals');b.innerHTML=`${IC.w_own}<span></span>`;b.onclick=()=>{play('ui');openShop(tab);};badge();
  onGoal((k,t,r)=>{const e=X.el(`<div class="goal">${IC.w_own}<p><small>${X.esc(k)}</small>${X.esc(t)}</p><b>+${r}</b></div>`);$('goals').append(e);play('ready',null,1.2);while($('goals').children.length>3)$('goals').firstChild.remove();setTimeout(()=>{e.classList.add('off');setTimeout(()=>e.remove(),350);},4200);badge();}); }
export const badge=()=>{const s=$('btnGoals')?.querySelector('span');if(s)s.textContent=`${daily().filter(d=>d.done).length}/3`;};
const day=()=>{const L=daily(),n=streakDays(),h=new Date(),left=24-h.getHours();return `<p class="sub">${n?`Дней подряд: ${n}. `:''}Новые задания через ${left} ч. За все три — ещё монеты.</p><ul class="days">${L.map(d=>`<li class="${d.done?'ok':''}"><b>${X.esc(d.t)}</b><u><s style="transform:scaleX(${d.p/d.need})"></s></u><span>${d.p} / ${d.need}</span>${coin(d.r)}</li>`).join('')}</ul>`;};
const ach=()=>`<ul class="achs">${ACH.map(a=>{const p=Math.min(a.n,Math.floor(stat(a.k))),w=WEAR.find(w=>w.ach===a.id);return `<li class="${has(a.id)?'ok':''}"><b>${X.esc(a.t)}</b><span>${has(a.id)?'Готово':`${p} / ${a.n}`}${w?` · костюм «${X.esc(w.n)}»`:''}</span>${coin(a.r)}</li>`;}).join('')}</ul>`;
const card=(on,own,n,sub,id)=>`<button class="wr${on?' on':''}${own?'':' no'}" data-id="${id}"><b>${X.esc(n)}</b><span>${sub}</span></button>`;
const wears=()=>{const h=X.S.hero,c=wornBy(h);return `<p class="sub">Костюм для бойца «${X.esc(X.nameOf(h))}». Нажми и посмотри на нём.</p><div class="wrs">${card(!c,true,'Без костюма','как обычно','')}${WEAR.map(w=>card(c===w.id,wearOwned(w),w.n,c===w.id?'надет':wearOwned(w)?'есть':w.ach?X.esc(w.how):coin(w.cost),w.id)).join('')}</div>`;};
const emos=()=>{const h=X.S.hero,c=emoOf(h);return `<p class="sub">Чем «${X.esc(X.nameOf(h))}» празднует победу.</p><div class="wrs">${card(!c,true,X.ownName(h)||'Своя','родная','')}${EMO.map(([id,n,p])=>card(c===id,emoOwned(id),n,c===id?'выбрана':emoOwned(id)?'есть':coin(p),id)).join('')}</div>`;};
let look=null;
export function openShop(t='day'){ const still=!!document.querySelector('#over .shop');tab=t;const side=t==='wear'||t==='emo',o=X.el(`<div class="sheet shop${side?' beside':''}${still?' still':''}"><header><h2>Награды</h2>${coin(store.money)}</header><div class="seg">${T.map(([k,n])=>`<button data-t="${k}" class="${k===t?'on':''}">${n}</button>`).join('')}</div>${{day,ach,wear:wears,emo:emos}[t]()}<div class="row foot"><button class="cta" id="ok">Готово</button></div></div>`);
  o.back=()=>{X.over(null);if(look){look=null;X.dress();}X.card();badge();};o.querySelector('#ok').onclick=o.back;o.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{play('ui');if(look){look=null;X.dress();}openShop(b.dataset.t);});
  o.querySelectorAll('.wr').forEach(b=>b.onclick=()=>pick(t,b.dataset.id,o));X.over(o); }
// a click tries the thing on; it stays when it is owned or bought with the second click
function pick(t,id,o){ const h=X.S.hero,W=t==='wear',w=W?WEAR.find(x=>x.id===id):EMO.find(x=>x[0]===id),own=!id||(W?wearOwned(w):emoOwned(id)),show=()=>W?X.dress(id):X.emote(id);
  if(own){(W?putOn:setEmo)(h,id);play('pick');look=null;X.net();openShop(t);show();return;}
  const cost=W?w.cost:w[2],b=o.querySelector(`[data-id="${id}"]`);if(look===id&&cost){if(buy(W?id:'e_'+id,cost)){(W?putOn:setEmo)(h,id);play('win',null,.8);look=null;X.net();openShop(t);show();}else{b.querySelector('span').textContent=`не хватает ${cost-store.money}`;play('empty');}return;}
  if(look){const q=o.querySelector('.wr.try');if(q&&q.dataset.id)q.querySelector('span').innerHTML=q.old||q.querySelector('span').innerHTML;}b.old=b.querySelector('span').innerHTML;look=id;show();play('ui');o.querySelectorAll('.wr').forEach(x=>x.classList.toggle('try',x===b));if(cost)b.querySelector('span').innerHTML=store.money<cost?`нужно ещё ${cost-store.money}`:`Купить за ${cost}`; }
