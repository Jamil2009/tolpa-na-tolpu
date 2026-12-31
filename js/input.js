// Keyboard + mouse, gamepad and touch, all turned into the same simple state.
import { clamp } from './util.js';
export const I={ x:0,y:0,sprint:false,dx:0,dy:0,zoom:0,hit:{},hold:{},touch:matchMedia('(pointer:coarse)').matches,locked:false,on:false,canvas:null,cb:{} };
const keys=new Set();
// what can be put on any key or mouse button: [action, name, default]
export const ACTIONS=[['fwd','Вперёд','KeyW'],['back','Назад','KeyS'],['left','Влево','KeyA'],['right','Вправо','KeyD'],['sprint','Бежать быстрее','ShiftLeft'],['jump','Прыжок, нырок','Space'],['light','Удары, стрельба','Mouse0'],['heavy','Мощный удар, прицел','Mouse2'],['kick','Пинок','KeyF'],['grab','Взять, бросить','KeyE'],['guard','Блок, парирование','KeyV'],['dodge','Уворот','KeyC'],['drop','Метнуть (держи: прицел)','KeyG'],['ability','Способность','KeyQ'],['reload','Перезарядка','KeyR'],['cam','Камера в гонке','KeyC'],['horn','Гудок в гонке','KeyH'],['mute','Звук','KeyM']];
export const bind={}; let MAP={},MRC={};
// the camera and the horn exist only in a race, the block and the dodge only in a fight: they may share a key
export const RACEK=new Set(['cam','horn']),FIGHTK=new Set(['guard','dodge']);
export function setBinds(o={}){ for(const [k,,d] of ACTIONS)bind[k]=typeof o[k]==='string'?o[k]:d; MAP={};MRC={}; const u=Object.values(bind);for(const [b,k] of [['Mouse1','kick'],['Mouse3','guard'],['Mouse4','dodge']])if(!u.includes(b))MAP[b]=k; for(const k in bind)if(bind[k]){if(!RACEK.has(k))MAP[bind[k]]=k;if(!FIGHTK.has(k))MRC[bind[k]]=k;} keys.clear(); }
const NAMES={Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'Правый Shift',ControlLeft:'Ctrl',ControlRight:'Правый Ctrl',AltLeft:'Alt',AltRight:'Правый Alt',Tab:'Tab',CapsLock:'Caps Lock',Enter:'Enter',Backspace:'Backspace',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Mouse0:'ЛКМ',Mouse1:'Колёсико',Mouse2:'ПКМ',Mouse3:'Мышь 4',Mouse4:'Мышь 5',Backquote:'~',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\'};
export const codeName=c=>!c?'нет':NAMES[c]||c.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ');
export const keyName=a=>codeName(bind[a]);
const down=c=>{const a=(I.race?MRC:MAP)[c];keys.add(c);if(!a||MOVE.has(a))return;if(a==='mute'){I.cb.mute?.();return;}press(a);},upk=c=>{keys.delete(c);const a=(I.race?MRC:MAP)[c];if(a&&!MOVE.has(a)&&I.hold[a])rel(a);};
const MOVE=new Set(['fwd','back','left','right','sprint']),on=a=>keys.has(bind[a])?1:0,arrow=c=>keys.has(c)&&!MAP[c]?1:0;
const press=k=>{I.hit[k]=true;I.hold[k]=true;},rel=k=>{I.hold[k]=false;I.hit[k+'_up']=true;};
export const reset=()=>{I.arr=0;keys.clear();I.hit={};I.hold={};I.dx=I.dy=0;edge=0;st.id=lk.id=null;st.x=st.y=0;};
export function lock(){ if(I.touch||I.race)return; 
  // raw mouse movement: without it Windows adds jumps of its own when a frame is slow
  try{ const p=I.canvas.requestPointerLock?.({unadjustedMovement:true}); p?.catch?.(e=>{ if(e?.name!=='NotSupportedError'){no();return;} try{I.canvas.requestPointerLock()?.catch?.(no);}catch{no();} }); }catch{no();} }
let fails=0,ft=0; const no=()=>{const t=performance.now();if(t-ft>400){ft=t;if(++fails>=4)I.nolock=true;}};
export const unlock=()=>{ try{document.exitPointerLock?.();}catch{} };
const st={id:null,x:0,y:0,ox:0,oy:0},lk={id:null}; let edge=0,skip=0;
export function initInput(canvas){
  I.canvas=canvas;
  addEventListener('keydown',e=>{ if(e.target.matches?.('input,textarea'))return; if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)I.cb.pause?.();return;} if(!I.on)return; if(MAP[e.code]||MRC[e.code]||/^(Space|Arrow|Tab)/.test(e.code))e.preventDefault(); if(e.repeat)return; down(e.code); });
  addEventListener('keyup',e=>upk(e.code));
  addEventListener('blur',()=>{ for(const k in I.hold)if(I.hold[k])rel(k); keys.clear(); });
  document.addEventListener('pointerlockchange',()=>{ const was=I.locked;I.locked=document.pointerLockElement===canvas; edge=0;skip=2;I.dx=I.dy=0; if(I.locked){fails=0;I.nolock=false;} if(was&&!I.locked&&I.on)I.cb.unlocked?.(); });
  document.addEventListener('pointerlockerror',no);
  canvas.addEventListener('mousedown',e=>{ if(!I.on||I.touch)return; if(!I.locked&&!I.nolock)lock(); down('Mouse'+e.button); if(e.button)e.preventDefault(); });
  addEventListener('mouseup',e=>{ if(I.touch)return; upk('Mouse'+e.button); if(I.on&&e.button>2)e.preventDefault(); });
  addEventListener('contextmenu',e=>{ if(I.on)e.preventDefault(); });
  addEventListener('mousemove',e=>{ if(!I.on||I.touch)return; const c=v=>clamp(v,-140,140); if(skip>0){skip--;return;} I.dx+=c(e.movementX||0);I.dy+=c(e.movementY||0);
    // no mouse capture here (a page inside a page): near the side edge the camera goes on turning, but only while the mouse is still over the game
    const q=e.clientX/innerWidth; edge=I.locked||!I.nolock?0:q<.05?-(1-q/.05):q>.95?(q-.95)/.05:0; });
  for(const [t,n] of [[document.documentElement,'mouseleave'],[window,'blur'],[document,'visibilitychange']])t.addEventListener(n,()=>{edge=0;});
  canvas.addEventListener('wheel',e=>{ if(!I.on)return; I.zoom+=Math.sign(e.deltaY); e.preventDefault(); },{passive:false});
  // touch: left half is a stick, right half turns the camera
  canvas.addEventListener('pointerdown',e=>{ if(e.pointerType!=='touch'||!I.on)return; I.touch=true; if(e.clientX<innerWidth*.45&&st.id===null&&!(I.race&&I.arrows)){st.id=e.pointerId;st.ox=e.clientX;st.oy=e.clientY;st.x=st.y=0;I.cb.stick?.(st.ox,st.oy,0,0);}else if(lk.id===null){lk.id=e.pointerId;lk.x=e.clientX;lk.y=e.clientY;} });
  addEventListener('pointermove',e=>{ if(e.pointerId===st.id){ let x=(e.clientX-st.ox)/56,y=(e.clientY-st.oy)/56; const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;} st.x=x;st.y=-y;I.cb.stick?.(st.ox,st.oy,x*56,y*56); } else if(e.pointerId===lk.id){I.lookT=performance.now();I.dx+=(e.clientX-lk.x)*2.1;I.dy+=(e.clientY-lk.y)*1.7;lk.x=e.clientX;lk.y=e.clientY;} });
  const up=e=>{ if(e.pointerId===st.id){st.id=null;st.x=st.y=0;I.cb.stick?.(null);} if(e.pointerId===lk.id)lk.id=null; }; addEventListener('pointerup',up); addEventListener('pointercancel',up);
}
// a finger that slides off a button keeps turning the camera
export function touchButton(el,k){ let q=null; const d=e=>{e.preventDefault();e.stopPropagation();if(q)return;q=[e.pointerId,e.clientX,e.clientY];try{el.setPointerCapture(e.pointerId);}catch{} press(k);el.classList.add('on');},m=e=>{if(!q||e.pointerId!==q[0])return;I.lookT=performance.now();I.dx+=(e.clientX-q[1])*2.1;I.dy+=(e.clientY-q[2])*1.7;q[1]=e.clientX;q[2]=e.clientY;},u=e=>{if(!q||e.pointerId!==q[0])return;q=null;if(I.hold[k])rel(k);el.classList.remove('on');}; el.addEventListener('pointerdown',d);el.addEventListener('pointermove',m);el.addEventListener('pointerup',u);el.addEventListener('pointercancel',u);el.addEventListener('lostpointercapture',u); }
// two arrows instead of the stick in a race: the thumb may slide from one to the other without letting go
export function steerPad(el){ let id=null;const set=v=>{I.arr=v;el.children[0].classList.toggle('on',v<0);el.children[1].classList.toggle('on',v>0);},mv=e=>{if(e.pointerId!==id)return;const r=el.getBoundingClientRect();set(e.clientX<r.x+r.width/2?-1:1);},up=e=>{if(e.pointerId!==id)return;id=null;set(0);};
  el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();id=e.pointerId;try{el.setPointerCapture(id);}catch{}mv(e);});el.addEventListener('pointermove',mv);for(const n of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,up); }
// a stick that never rests in the middle (a worn pad, a wheel, a receiver that calls itself a pad) must not turn the camera: it counts only after it was seen at rest
const fr={2:0,3:0},rest=p=>{for(const i of [2,3])if(Math.abs(p.axes[i]||0)<.1)fr[i]=1;};addEventListener('gamepadconnected',()=>{fr[2]=fr[3]=0;});
const PB={0:'jump',1:'kick',2:'light',3:'heavy',4:'grab',5:'ability',6:'heavy',7:'guard',11:'dodge',13:'drop',8:'reload'}; const pb={};
export function poll(dt){
  let x=on('right')-on('left'),y=on('fwd')-on('back'); I.sprint=!!on('sprint')||(bind.sprint==='ShiftLeft'&&keys.has('ShiftRight')&&!MAP.ShiftRight);
  I.dx+=(arrow('ArrowRight')-arrow('ArrowLeft')+edge*.8)*dt*900; I.dy+=(arrow('ArrowDown')-arrow('ArrowUp'))*dt*500;
  if(st.id!==null){x=st.x;y=st.y;I.sprint=Math.hypot(x,y)>.93;}
  let pads=[];try{pads=navigator.getGamepads?.()||[];}catch{} const p=[...pads].find(p=>p&&p.connected); if(p){ const dz=v=>Math.abs(v)<.16?0:v; const ax=dz(p.axes[0]||0),ay=dz(p.axes[1]||0); if(ax||ay){x=ax;y=-ay;} rest(p);I.dx+=dz(p.axes[2]||0)*fr[2]*dt*1300;I.dy+=dz(p.axes[3]||0)*fr[3]*dt*800; for(const b in PB){const on=!!p.buttons[b]?.pressed;if(on&&!pb[b])press(PB[b]);if(!on&&pb[b])rel(PB[b]);pb[b]=on;} if(I.race&&p.buttons[7]?.value>.3)I.sprint=true;/* a click of the left stick: run until it is let go */if(p.buttons[10]?.pressed)pb.run=true;if(Math.hypot(ax,ay)<.3)pb.run=false;if(pb.run)I.sprint=true; const s=!!p.buttons[9]?.pressed;if(s&&!pb.s)I.cb.pause?.();pb.s=s; }
  if(I.race){ // the arrows steer too, the triggers of a gamepad are the pedals
    if(st.id!==null)I.sprint=false; x=clamp(x+arrow('ArrowRight')-arrow('ArrowLeft')+(I.arr||0),-1,1);y=clamp(y+arrow('ArrowUp')-arrow('ArrowDown'),-1,1);I.gas=I.brk=null;
    if(p){const a=p.buttons[7]?.value||0,b=p.buttons[6]?.value||0;if(a>.05||b>.05){I.sprint=!!p.buttons[5]?.pressed;I.gas=a;I.brk=b;}else if(p.buttons[5]?.pressed)I.sprint=true;}
    I.x=x;I.y=y;return; }
  const l=Math.hypot(x,y); if(l>1){x/=l;y/=l;} I.x=x;I.y=y;
}
export const steering=()=>st.id!==null;
export const took=k=>{const v=I.hit[k];I.hit[k]=false;return v;};
setBinds();
