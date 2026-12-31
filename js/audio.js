// Every sound is synthesised: noise bodies, resonant thumps, and a looping beat per map.
import { rnd, clamp, pick } from './util.js';
import { W } from './world.js';
let A=null,out,mus,nz,rev; export const snd={on:true,music:true};
// a phone: silence while the game is away, and the sound comes back after a call. An iPhone lets it back only on a tap
const wakeA=()=>{if(A&&A.state!=='running'&&A.state!=='closed'&&!document.hidden)A.resume().catch(()=>{});};
for(const n of ['touchend','click','keydown'])addEventListener(n,wakeA,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(!A)return;if(document.hidden)A.suspend().catch(()=>{});else wakeA();});
export const ctxState=()=>A?.state;
export function initAudio(){ if(A){wakeA();return;} try{ if(navigator.audioSession)navigator.audioSession.type='playback'; /* the silent switch of an iPhone does not mute games then */  A=new (window.AudioContext||window.webkitAudioContext)(); }catch{return;} out=A.createGain(); const c=A.createDynamicsCompressor(); c.threshold.value=-14;c.ratio.value=5; out.connect(c);c.connect(A.destination); out.gain.value=snd.on?.85:0; mus=A.createGain();mus.gain.value=snd.music?.30:0;mus.connect(out);
  nz=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=nz.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1; const ir=A.createBuffer(2,A.sampleRate*1.1,A.sampleRate);for(let k=0;k<2;k++){const b=ir.getChannelData(k);for(let i=0;i<b.length;i++)b[i]=(Math.random()*2-1)*Math.pow(1-i/b.length,3.2);} rev=A.createConvolver();rev.buffer=ir;const g=A.createGain();g.gain.value=.22;rev.connect(g);g.connect(out); }
// how hot the fight is, 0..1: the music adds its parts one by one and hurries a little. boss: his own theme
let lvl=.6,tgt=.6,bossy=false,mapT=null; export const mood=(x,b=false)=>{ tgt=x; if(!!b!==bossy&&mapT){bossy=!!b;const m=mapT;setTune(bossy?{...T.boss,r:m.r-2}:m);} };
// the crowd: k .2 a murmur of surprise … 1 a roar
let cr=0; export const crowd=(k=.6)=>{ if(performance.now()-cr<420&&k<.95)return;cr=performance.now();play(k<.45?'ooh':'cheer',null,k);cheerN.v=Math.max(cheerN.v,k); }; export const cheerN={v:0};
export function setSound(on,m){ snd.on=on;snd.music=m; if(A){out.gain.setTargetAtTime(on?.85:0,A.currentTime,.05);mus.gain.setTargetAtTime(m?.30:0,A.currentTime,.1);} }
const env=(g,t,a,p,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);};
function noise(t,{f=1000,f2=f,q=1,type='bandpass',v=.4,a=.002,d=.15,wet=0},to){ const s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain(); s.buffer=nz;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(Math.max(30,f2),t+d);env(g,t,a,v,d);s.connect(b);b.connect(g);g.connect(to||out);if(wet)g.connect(rev);s.start(t,rnd(1.5));s.stop(t+a+d+.02); }
function tone(t,{f=200,f2=f,type='sine',v=.4,a=.002,d=.2,wet=0},to){ const o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+d);env(g,t,a,v,d);o.connect(g);g.connect(to||out);if(wet)g.connect(rev);o.start(t);o.stop(t+a+d+.02); }
const last={}; const L=()=>A.currentTime;
const S={
  cheer:(k,t)=>{const d=.9+k*1.1;noise(t,{f:900,f2:1500,q:.7,v:.30*k,a:.16,d,wet:1});noise(t+.05,{f:2300,f2:1900,q:1.1,v:.12*k,a:.2,d:d*.8,wet:1});for(let i=0;i<5+k*4;i++){const f=rnd(210,480);tone(t+rnd(.16),{f,f2:f*rnd(1.05,1.45),type:'sawtooth',v:.022*k,a:.10,d:d*rnd(.5,.9),wet:1});}if(k>.7)for(let i=0;i<3;i++)tone(t+.1+i*.19,{f:2100,f2:2900,type:'sine',v:.05,a:.03,d:.16,wet:1});},
  ooh:(k,t)=>{for(let i=0;i<7;i++){const f=rnd(190,330);tone(t+rnd(.08),{f:f*1.12,f2:f*.72,type:'triangle',v:.075*(.6+k),a:.09,d:.75,wet:1});}noise(t,{f:620,f2:420,q:1.6,v:.22*(.5+k),a:.1,d:.7,wet:1});},
  siren:(k,t)=>{for(let i=0;i<2;i++)tone(t+i*.42,{f:520,f2:880,type:'sawtooth',v:.10,a:.05,d:.38,wet:1});tone(t,{f:70,f2:44,v:.5,d:.9});},
  bell:(k,t)=>{for(const [m,v] of [[1,.34],[2.02,.2],[2.74,.14],[3.76,.09],[5.4,.05]])tone(t,{f:196*m*k,type:'sine',v,a:.004,d:2.6/Math.sqrt(m),wet:1});},
  off:(k,t)=>{tone(t,{f:420,f2:28,type:'sawtooth',v:.22,a:.01,d:1.1,wet:1});noise(t,{f:3200,f2:120,q:.7,v:.4,d:.5,wet:1});},
  horn:(k,t)=>{for(const d of [0,.24])for(const f of [370,466])tone(t+d,{f:f*k,type:'square',v:.075,a:.01,d:d?.6:.16,wet:1});},
  crack:(k,t)=>{tone(t,{f:240*k,f2:42,v:.9,d:.20});noise(t,{f:4200*k,f2:900,q:.8,v:.8,d:.05,wet:1});noise(t+.03,{f:700,f2:140,q:.6,v:.6,d:.18,wet:1});},
  thud:(k,t)=>{tone(t,{f:95*k,f2:26,v:1.1,d:.38});noise(t,{f:420,f2:70,type:'lowpass',v:1,d:.24,wet:1});},
  swat:(k,t)=>{noise(t,{f:3000*k,f2:1300,q:1.4,v:.95,d:.06,wet:1});tone(t,{f:320*k,f2:90,type:'triangle',v:.5,d:.10});},
  uplift:(k,t)=>{tone(t,{f:110*k,f2:330*k,type:'triangle',v:.55,d:.16});tone(t,{f:150,f2:40,v:.85,d:.24});noise(t,{f:900,f2:3800,q:1,v:.45,d:.18,wet:1});},
  whoosh:(k,t)=>noise(t,{f:500*k,f2:1700*k,q:1.4,v:.20,a:.05,d:.13}),
  punch:(k,t)=>{tone(t,{f:rnd(150,190)*k,f2:48,v:.62,d:.13});noise(t,{f:1500*k,f2:350,q:.8,v:.42,d:.07,wet:1});},
  heavy:(k,t)=>{tone(t,{f:130*k,f2:32,v:.95,d:.30});noise(t,{f:900,f2:110,q:.6,v:.7,d:.22,wet:1});noise(t,{f:3800,f2:900,q:.8,v:.25,d:.06});},
  wood:(k,t)=>{tone(t,{f:310*k,f2:190,type:'triangle',v:.45,d:.09});noise(t,{f:1900*k,f2:700,q:3,v:.45,d:.07,wet:1});},
  metal:(k,t)=>{for(const m of [1,2.76,5.4,8.9])tone(t,{f:420*k*m,type:'sine',v:.20/m,d:.42/Math.sqrt(m),wet:1});noise(t,{f:4500,f2:1500,q:1,v:.3,d:.05});},
  squeak:(k,t)=>tone(t,{f:900*k,f2:1700*k,type:'square',v:.16,a:.01,d:.13}),
  boing:(k,t)=>{const o=A.createOscillator(),g=A.createGain(),l=A.createOscillator(),lg=A.createGain();o.type='triangle';o.frequency.setValueAtTime(180*k,t);o.frequency.exponentialRampToValueAtTime(420*k,t+.28);l.frequency.value=28;lg.gain.value=60;l.connect(lg);lg.connect(o.frequency);env(g,t,.005,.28,.32);o.connect(g);g.connect(out);o.start(t);l.start(t);o.stop(t+.35);l.stop(t+.35);},
  jump:(k,t)=>tone(t,{f:240*k,f2:520*k,type:'triangle',v:.17,d:.12}),
  land:(k,t)=>{noise(t,{f:320,f2:80,type:'lowpass',v:.5*k,d:.12});tone(t,{f:90,f2:40,v:.35*k,d:.12});},
  step:(k,t)=>noise(t,{f:rnd(260,420),f2:120,type:'lowpass',v:.10*k,d:.05}),
  yelp:(k,t)=>{const o=A.createOscillator(),b=A.createBiquadFilter(),g=A.createGain(),f=rnd(230,340)*k;o.type='sawtooth';o.frequency.setValueAtTime(f,t);o.frequency.linearRampToValueAtTime(f*1.5,t+.06);o.frequency.exponentialRampToValueAtTime(f*.6,t+.26);b.type='bandpass';b.Q.value=4;b.frequency.setValueAtTime(700,t);b.frequency.linearRampToValueAtTime(1300,t+.08);b.frequency.linearRampToValueAtTime(600,t+.25);env(g,t,.01,.34,.24);o.connect(b);b.connect(g);g.connect(out);g.connect(rev);o.start(t);o.stop(t+.3);},
  fart:(k,t)=>{const d=.75*k,o=A.createOscillator(),b=A.createBiquadFilter(),g=A.createGain(),l=A.createOscillator(),lg=A.createGain();o.type='sawtooth';o.frequency.setValueAtTime(105,t);for(let i=1;i<=9;i++)o.frequency.linearRampToValueAtTime(rnd(58,120),t+d*i/9);l.type='square';l.frequency.setValueAtTime(34,t);l.frequency.linearRampToValueAtTime(19,t+d);lg.gain.value=.5;l.connect(lg);lg.connect(g.gain);b.type='lowpass';b.Q.value=5;b.frequency.setValueAtTime(950,t);b.frequency.linearRampToValueAtTime(380,t+d);g.gain.setValueAtTime(.55,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(b);b.connect(g);g.connect(out);g.connect(rev);o.start(t);l.start(t);o.stop(t+d);l.stop(t+d);noise(t,{f:600,f2:240,q:.7,v:.22,a:.02,d:d*.8});},
  spit:(k,t)=>{noise(t,{f:2600,f2:600,q:1.2,v:.45,a:.03,d:.13});tone(t+.06,{f:420,f2:120,v:.3,d:.13});},
  splat:(k,t)=>{noise(t,{f:900,f2:160,q:.8,v:.7,d:.22});for(let i=0;i<5;i++)tone(t+.04+i*.035,{f:rnd(260,700),f2:rnd(120,220),v:.12,d:.06});},
  whip:(k,t)=>{noise(t,{f:700,f2:6500,q:2.5,v:.35,a:.09,d:.05});noise(t+.13,{f:5200,f2:1300,q:.7,v:.95,d:.07,wet:1});},
  flash:(k,t)=>{for(let i=0;i<4;i++)tone(t+i*.03,{f:1320*(1+i*.5),type:'sine',v:.22,d:.9,wet:1});noise(t,{f:6500,f2:2500,q:.5,v:.3,d:.35,wet:1});},
  dash:(k,t)=>{noise(t,{f:900,f2:7500,q:2,v:.5,a:.02,d:.24,wet:1});tone(t,{f:1900,f2:3600,type:'triangle',v:.09,d:.4,wet:1});},
  slash:(k,t)=>{noise(t,{f:7500,f2:2600,q:1.6,v:.5,d:.12,wet:1});tone(t,{f:2700,f2:2100,type:'triangle',v:.10,d:.3,wet:1});},
  ghost:(k,t)=>{for(const f of [220,277,330])tone(t,{f,f2:f*2.02,type:'sine',v:.13,a:.12,d:.85,wet:1});},
  baa:(k,t)=>{const o=A.createOscillator(),b=A.createBiquadFilter(),g=A.createGain(),l=A.createOscillator(),lg=A.createGain();o.type='sawtooth';o.frequency.setValueAtTime(185,t);o.frequency.linearRampToValueAtTime(230,t+.15);o.frequency.linearRampToValueAtTime(160,t+.85);l.frequency.value=8.5;lg.gain.value=22;l.connect(lg);lg.connect(o.frequency);b.type='bandpass';b.Q.value=2.2;b.frequency.setValueAtTime(600,t);b.frequency.linearRampToValueAtTime(1150,t+.12);env(g,t,.04,.75,.85);o.connect(b);b.connect(g);g.connect(out);g.connect(rev);o.start(t);l.start(t);o.stop(t+.95);l.stop(t+.95);},
  glass:(k,t)=>{noise(t,{f:5200,f2:2600,q:.8,v:.7,d:.10,wet:1});for(let i=0;i<9;i++)tone(t+.02+i*.026+rnd(.02),{f:rnd(2300,6200)*k,type:'sine',v:.10,d:rnd(.05,.16),wet:1});},
  scoot:(k,t)=>{tone(t,{f:210,f2:980*k,type:'sawtooth',v:.10,a:.10,d:.75});tone(t,{f:420,f2:1960*k,type:'triangle',v:.09,a:.10,d:.8});noise(t,{f:700,f2:2600,q:1.2,v:.16,a:.2,d:.6});for(const d of [0,.15])tone(t+d,{f:1480,type:'square',v:.07,d:.08});},
  skid:(k,t)=>noise(t,{f:2700*k,f2:1500,q:6,v:.5,a:.02,d:.34,wet:1}),
  stag:(k,t)=>{const o=A.createOscillator(),b=A.createBiquadFilter(),g=A.createGain(),l=A.createOscillator(),lg=A.createGain();o.type='sawtooth';o.frequency.setValueAtTime(95*k,t);o.frequency.linearRampToValueAtTime(215*k,t+.22);o.frequency.linearRampToValueAtTime(120*k,t+.95);l.frequency.value=23;lg.gain.value=14;l.connect(lg);lg.connect(o.frequency);b.type='bandpass';b.Q.value=1.6;b.frequency.setValueAtTime(420,t);b.frequency.linearRampToValueAtTime(900,t+.3);b.frequency.linearRampToValueAtTime(380,t+.95);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.8,t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+1.0);o.connect(b);b.connect(g);g.connect(out);g.connect(rev);o.start(t);l.start(t);o.stop(t+1.05);l.stop(t+1.05);},
  gallop:(k,t)=>{for(let i=0;i<3;i++)noise(t+i*.055,{f:240,f2:90,type:'lowpass',v:.4,d:.05});},
  pistol:(k,t)=>{noise(t,{f:2600*k,f2:420,q:.5,v:.75,d:.10,wet:1});tone(t,{f:210*k,f2:55,type:'square',v:.30,d:.07});},
  smg:(k,t)=>{noise(t,{f:3200*k,f2:700,q:.6,v:.5,d:.055,wet:1});tone(t,{f:260*k,f2:80,type:'square',v:.20,d:.045});},
  shotgun:(k,t)=>{noise(t,{f:1700,f2:160,q:.4,v:1.1,d:.26,wet:1});tone(t,{f:120,f2:34,v:.8,d:.22});noise(t+.32,{f:2400,f2:1500,q:4,v:.25,d:.04});noise(t+.44,{f:1700,f2:2600,q:4,v:.25,d:.04});},
  reload:(k,t)=>{noise(t,{f:2600,q:5,v:.22,d:.03});noise(t+.18,{f:1700,q:5,v:.28,d:.04});},
  revolver:(k,t)=>{noise(t,{f:3200*k,f2:240,q:.4,v:1.15,d:.20,wet:1});tone(t,{f:170*k,f2:38,type:'square',v:.42,d:.16});tone(t,{f:78,f2:30,v:.7,d:.22,wet:1});},
  sniper:(k,t)=>{noise(t,{f:5200*k,f2:300,q:.4,v:1.25,d:.12,wet:1});noise(t+.03,{f:900,f2:120,q:.5,v:.9,d:.70,wet:1});tone(t,{f:120*k,f2:26,type:'square',v:.5,d:.30,wet:1});noise(t+.62,{f:2600,q:6,v:.22,d:.03});noise(t+.80,{f:1900,q:6,v:.28,d:.04});},
  mg:(k,t)=>{noise(t,{f:1900*k,f2:260,q:.5,v:.72,d:.085,wet:1});tone(t,{f:135*k,f2:44,type:'square',v:.34,d:.075});},
  tink:(k,t)=>{tone(t,{f:3900*k,type:'sine',v:.055,d:.09});tone(t+.05,{f:4700*k,type:'sine',v:.03,d:.07});},
  shellin:(k,t)=>{noise(t,{f:1900*k,q:6,v:.26,d:.03});tone(t+.02,{f:260*k,f2:180,type:'square',v:.05,d:.04});},
  empty:(k,t)=>{noise(t,{f:3400,q:8,v:.20,d:.02});tone(t,{f:900,type:'square',v:.03,d:.02});},
  magin:(k,t)=>{noise(t,{f:1300*k,q:4,v:.34,d:.045});tone(t,{f:190,f2:120,type:'square',v:.08,d:.05});},
  bolt:(k,t)=>{noise(t,{f:2700*k,q:6,v:.24,d:.03});noise(t+.11,{f:1900*k,q:6,v:.30,d:.04});},
  whistle:(k,t)=>{for(const [d,a,b,l] of [[0,1500,2700,.16],[.20,2700,1700,.30]]){const o=A.createOscillator(),g=A.createGain();o.type='sine';o.frequency.setValueAtTime(a*k,t+d);o.frequency.exponentialRampToValueAtTime(b*k,t+d+l);env(g,t+d,.02,.16,l);o.connect(g);g.connect(out);g.connect(rev);o.start(t+d);o.stop(t+d+l+.05);}},
  beep:(k,t)=>tone(t,{f:1500*k,type:'square',v:.05,d:.05}),
  hitm:(k,t)=>{tone(t,{f:1350*k,f2:900,type:'triangle',v:.16,d:.05});noise(t,{f:5200,q:2,v:.08,d:.02});},
  headm:(k,t)=>{tone(t,{f:2100*k,type:'triangle',v:.20,d:.16});tone(t+.03,{f:3150*k,type:'sine',v:.14,d:.22});noise(t,{f:4200,q:2,v:.12,d:.03});},
  kom:(k,t)=>{tone(t,{f:620*k,f2:310,type:'square',v:.12,d:.10});tone(t+.09,{f:930*k,f2:1240,type:'triangle',v:.20,d:.20});},
  laser:(k,t)=>tone(t,{f:1500,f2:220,type:'sawtooth',v:.22,d:.28,wet:1}), charge:(k,t)=>tone(t,{f:180,f2:1100,type:'triangle',v:.12,a:.4,d:.3}),
  roar:(k,t)=>{const o=A.createOscillator(),g=A.createGain(),b=A.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(95*k,t);o.frequency.linearRampToValueAtTime(150*k,t+.2);o.frequency.exponentialRampToValueAtTime(48*k,t+1);b.type='lowpass';b.frequency.value=950;env(g,t,.06,.5,.95);o.connect(b);b.connect(g);g.connect(out);g.connect(rev);o.start(t);o.stop(t+1.05);noise(t,{f:420,f2:130,q:.8,v:.5,a:.08,d:.85,wet:1});},
  pick:(k,t)=>{tone(t,{f:620,type:'triangle',v:.2,d:.07});tone(t+.06,{f:930,type:'triangle',v:.2,d:.12});}, pop:(k,t)=>{tone(t,{f:420*k,f2:1100*k,v:.3,d:.07});noise(t,{f:2400,q:1,v:.18,d:.05});},
  ui:(k,t)=>tone(t,{f:520*k,f2:700*k,type:'triangle',v:.13,d:.06}), wave:(k,t)=>{[0,.13,.26].forEach((d,i)=>tone(t+d,{f:[392,523,659][i],type:'square',v:.14,d:.18,wet:1}));},
  win:(k,t)=>[523,659,784,1047,784,1047].forEach((f,i)=>tone(t+i*.12,{f,type:'square',v:.16,d:.22,wet:1})), lose:(k,t)=>[392,330,262,196].forEach((f,i)=>tone(t+i*.2,{f,type:'triangle',v:.24,d:.34,wet:1})), ready:(k,t)=>{tone(t,{f:880,v:.12,d:.08});tone(t+.07,{f:1320,v:.12,d:.14});},
};
let ear=null; export const listen=o=>ear=o;
export function play(n,p,k=1){ W.rec?.('p',n,p,k); if(!A||!snd.on||!S[n])return; const t=L(); if(t-(last[n]||0)<.028)return; last[n]=t; if(p&&ear){const d=p.distanceTo(ear);if(d>32)return;if(d>15&&Math.random()<.4)return;} S[n](k*rnd(.94,1.06),t+.001); }
// ---- music: drums, bass and a lead, 16 steps, different mood per map
const T={ yard:{b:104,r:45,s:[0,3,5,7,10],k:'x..xx...x.x.x...',l:'square'}, grave:{b:88,r:40,s:[0,1,3,6,7],k:'x.....x...x.....',l:'sine'}, race:{b:138,r:45,s:[0,3,5,7,10],k:'x..xx..xx..xx.x.',l:'sawtooth'}, jungle:{b:116,r:43,s:[0,2,5,7,9],k:'x.xx..x.x.xx.x..',l:'triangle'}, neon:{b:124,r:42,s:[0,3,5,7,10],k:'x...x...x...x...',l:'sawtooth'}, roof:{b:112,r:41,s:[0,2,3,7,8],k:'x..x..x.x..x..x.',l:'square'}, show:{b:128,r:48,s:[0,2,4,7,9],k:'x...x...x...x.x.',l:'triangle'}, boss:{b:134,r:38,s:[0,1,3,6,7],k:'x.xxx..xx.xx.x.x',l:'sawtooth'}, menu:{b:100,r:48,s:[0,2,4,7,9],k:'x.....x.x.......',l:'triangle'} };
let cur=null,step=0,next=0,mel=[]; export function music(m){ mapT=T[m]||null;bossy=false;tgt=lvl=m==='menu'?.6:m==='race'?.8:.3;setTune(mapT); }
function setTune(x){ cur=x; step=0; next=0; mel=Array.from({length:32},(_,i)=>Math.random()<(i%4===0?.75:.38)?cur?.s[Math.random()*5|0]+(Math.random()<.3?12:0):null); }
setInterval(()=>{ if(!A||!cur||!snd.on||!snd.music||document.hidden)return; const t=L(); if(next<t)next=t+.05; while(next<t+.25){ lvl+=(tgt-lvl)*.055;const l=lvl,bs=bossy;const q=60/(cur.b*(1+.07*Math.max(0,l-.55)/.45))/4,i=step%16,bar=(step>>4)%4,h=n=>440*2**((n-69)/12),root=cur.r+[0,0,-4,-2][bar]; if(l>.2&&cur.k[i]==='x')tone(next,{f:120,f2:38,v:.95,d:.17},mus); if(l>.38&&(i===4||i===12||l>.92&&i===15))noise(next,{f:1800,f2:900,q:.6,v:.55,d:.12},mus); if(l>.1&&i%(l>.76?1:l>.3?2:4)===0)noise(next,{f:8000,q:1,v:i%4===2?.28:.14,d:.035},mus); if(bs&&i%4===2)tone(next,{f:h(root+(i===14?1:0)),type:'square',v:.10,d:q*.9},mus);if(l>.84&&i%2===1)tone(next,{f:h(root+24+cur.s[(step>>1)%5]),type:'square',v:.045,a:.004,d:q*.8},mus);if(l<.14&&i===0)tone(next,{f:h(root),type:'sine',v:.22,a:.3,d:q*14},mus);if((l>.3?[0,3,6,8,11,14]:[0,8]).includes(i))tone(next,{f:h(root-12+(i===14?7:0)),type:'sawtooth',v:.27,d:q*1.6},mus); const m=mel[step%32]; if(m!=null&&l>.5)tone(next,{f:h(root+12+m),type:cur.l,v:.14,a:.008,d:q*1.9,wet:0},mus); step++; next+=q; } },90);

// ---- the motor: the note follows the real firing order (revs x cylinders / 2), rough under load, softer when the gas is released;
// a turbo whistles, the exhaust pops at a shift, the wind, the tyres and the rain have their own noise
const sat=(()=>{const c=new Float32Array(257);for(let i=0;i<257;i++){const x=i/128-1;c[i]=Math.tanh(x*2.6);}return c;})();
export function engine(e=[800,7000,8,1,0]){ if(!A)return null;const g=A.createGain(),lp=A.createBiquadFilter(),pk=A.createBiquadFilter(),ws=A.createWaveShaper(),mix=A.createGain(),O=[['sawtooth',1,.42],['sawtooth',.5,.50],['square',.25,.26],['triangle',2.01,.16]].map(([t,k,v])=>{const o=A.createOscillator(),a=A.createGain();o.type=t;a.gain.value=v;o.connect(a);a.connect(mix);o.start();return {o,a,k};}),tb=A.createOscillator(),tg=A.createGain();
  ws.curve=sat;lp.type='lowpass';lp.Q.value=.8;pk.type='peaking';pk.frequency.value=420;pk.Q.value=.9;pk.gain.value=7;g.gain.value=0;mix.connect(ws);ws.connect(pk);pk.connect(lp);lp.connect(g);g.connect(out);tb.type='sine';tg.gain.value=0;tb.connect(tg);tg.connect(out);tb.start();
  const ns=(f,q)=>{const s=A.createBufferSource(),bf=A.createBiquadFilter(),v=A.createGain();s.buffer=nz;s.loop=true;bf.type='bandpass';bf.frequency.value=f;bf.Q.value=q;v.gain.value=0;s.connect(bf);bf.connect(v);v.connect(out);s.start();return {s,bf,v};},wd=ns(700,.5),sq=ns(1150,9),rn=ns(3200,.4),gr=ns(240,.8);let off=false,ph=0,bv=0;
  return { as(x){e=x;},
    set(o){ if(off)return;const t=A.currentTime,x=clamp01((o.rpm-e[0])/(e[1]-e[0])),V8=e[2]===8?.5:.25,f=Math.max(18,o.rpm/60*Math.min(e[2],12)/2*.5*e[3])*(1+Math.sin(ph+=.9)*(.012-.010*x)),vol=o.vol??1;for(const q of O)q.o.frequency.setTargetAtTime(f*q.k,t,.022);O[2].a.gain.setTargetAtTime(V8*(1-x*.6),t,.05);
      g.gain.setTargetAtTime((o.rpm>0?.030+.050*o.load+.022*x+.02*o.boost:0)*vol*(o.near?1.25:1),t,.04);lp.frequency.setTargetAtTime(280+x*2300*(.35+.65*o.load)+o.load*500+o.boost*800,t,.05);tg.gain.setTargetAtTime(e[4]?x*x*o.load*.010*vol:0,t,.12);tb.frequency.setTargetAtTime(2400+x*5200,t,.10);
      wd.v.gain.setTargetAtTime(o.v*o.v*.11,t,.1);wd.bf.frequency.setTargetAtTime(450+o.v*900,t,.1);sq.v.gain.setTargetAtTime(o.sq*.075,t,.05);sq.bf.frequency.setTargetAtTime(900+o.v*500+o.sq*160,t,.05);rn.v.gain.setTargetAtTime(o.rain?.030+o.v*.05:0,t,.2);gr.v.gain.setTargetAtTime(o.off?Math.min(1,o.v*2)*.20:0,t,.06); },
    shift(d,hot){ if(off||!snd.on)return;const t=L()+.02;if(hot)for(let i=0;i<(d>0?1:3);i++)noise(t+i*.07+Math.random()*.03,{f:420,f2:150,q:.7,v:.30,d:.07});tone(t,{f:90,f2:50,v:.12,d:.05}); },
    stop(){ if(off)return;off=true;const t=A.currentTime;for(const v of [g,tg,wd.v,sq.v,rn.v,gr.v])v.gain.setTargetAtTime(0,t,.05);setTimeout(()=>{for(const o of [...O.map(q=>q.o),tb,wd.s,sq.s,rn.s,gr.s])try{o.stop();}catch{}},400); } }; }
const clamp01=v=>v<0?0:v>1?1:v;
// the horn: every car has its own two notes
export function horn(e=[0,0,8]){ if(!A||!snd.on)return;const t=L(),f=e[2]>8?392:e[2]>4?349:466;for(const k of [1,1.26])tone(t,{f:f*k,f2:f*k,type:'square',v:.10,a:.01,d:.34}); }
