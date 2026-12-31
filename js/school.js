// The first fight teaches by doing: one short task at a time, it goes away when it is done. Finished once: never comes again.
import { M } from './game.js';
import { W } from './world.js';
import { I, keyName } from './input.js';
import { store, save } from './perks.js';
import { play } from './audio.js';
const $=id=>document.getElementById(id); let i=-1,t=0,wait=0,c={},box=null;
const kb=(...a)=>a.map(k=>`<kbd>${k}</kbd>`).join(''),keys=()=>{const L=['fwd','left','back','right'].map(keyName);return L.every(k=>k.length===1&&!/[←→↑↓]/.test(k))?kb(L.join('')):kb(...L);};
const T=()=>I.touch;
// k: the button to light on the phone, h: the words, ok: what counts, n: how many times
const S=[
  {h:()=>T()?'Веди <kbd>левым пальцем</kbd> к врагам':`${keys()} к врагам, ${kb(keyName('sprint'))} быстрее`,n:5,ok:f=>{const d=c.p?Math.hypot(f.cp.x-c.p.x,f.cp.z-c.p.z):0;c.p={x:f.cp.x,z:f.cp.z};return d<1?d:0;}},
  {k:'light',h:()=>T()?'Жми <kbd>Удар</kbd>: попади три раза':`${kb(keyName('light'))} серия ударов: попади три раза`,n:3,ok:()=>{const d=Math.max(0,W.stats.combo-(c.c||0));c.c=W.stats.combo;return d;}},
  {k:'heavy',h:()=>T()?'Держи <kbd>Мощный</kbd> и отпусти':`Держи ${kb(keyName('heavy'))} и отпусти: мощный удар`,n:1,ok:f=>f.atk?.a.big&&!c.b?(c.b=1):0},
  {k:'guard',h:()=>T()?'Держи <kbd>Блок</kbd>, пока бьют':`Держи ${kb(keyName('guard'))}: блок. Нажмёшь точно в удар — отобьёшь`,n:.5,ok:(f,dt)=>f.guard?dt:0},
  {k:'grab',h:()=>T()?'Подойди к врагу или вещи: <kbd>Взять</kbd>, потом <kbd>Бросить</kbd>':`Рядом с врагом или вещью: ${kb(keyName('grab'))} взять, ещё раз — бросить`,n:1,ok:f=>{const r=c.h&&!f.held?1:0;c.h=!!f.held||!!f.wid&&!c.w0;return r||(!c.w0&&f.wid?(c.w0=1):0);}},
  {k:'ability',h:f=>T()?'Способность готова: жми большую круглую кнопку':`${kb(keyName('ability'))} твоя способность. Подпусти врагов ближе`,n:1,ok:f=>{const r=f.abCd>(c.a??f.abCd)+1?1:0;c.a=f.abCd;return r;}},
];
export const learning=()=>i>=0;
const lit=k=>document.querySelectorAll('#touch .lit').forEach(b=>b.classList.remove('lit'))||k&&document.querySelector(`#touch [data-k=${k}]`)?.classList.add('lit');
function show(){ const s=S[i];t=0;wait=0;c={c:W.stats.combo,a:W.pl?.abCd};c.sum=0;box.className='on';box.innerHTML=`<i>${i+1}/${S.length}</i><p>${s.h(W.pl)}</p><u><s></s></u><button type="button">Я умею</button>`;box.querySelector('button').onclick=()=>end(true);lit(T()&&s.k);if(s.k==='ability'&&W.pl)W.pl.abCd=0; }
export function school(){ box=$('school');i=-1;lit();box.className='';box.innerHTML='';if(store.tut||M.net||(store.ko||0)>25)return false;i=0;c={};setTimeout(()=>{if(i===0&&M.state==='play')show();},1900);t=-9;return true; }
function end(skip){ i=-1;lit();store.tut=1;save();box.className='';if(!skip){M.ui.toast?.('Всё умеешь. Остальные кнопки — в паузе');play('ready');} }
export function schoolTick(dt){ if(i<0||!box||!box.classList.contains('on'))return;if(M.state==='end'||M.state==='menu'){i=-1;box.className='';lit();return;}if(M.state!=='play')return;const f=W.pl;if(!f?.alive)return;
  if(wait>0){wait-=dt;if(wait<=0){i++;if(i>=S.length)end();else show();}return;}
  const s=S[i];t+=dt;c.sum+=s.ok(f,dt)||0;const k=Math.min(1,c.sum/s.n);box.querySelector('s').style.transform=`scaleX(${k})`;
  if(k>=1){box.classList.add('ok');play('ui',null,1.4);lit();wait=.75;}else if(t>(i===1?40:22)){i++;if(i>=S.length)end(true);else show();} }
