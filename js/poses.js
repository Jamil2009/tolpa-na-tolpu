// Attack moves: timing, force and body pose. Local space: +z forward, right hand is at negative x.
import { V, lerp, smooth, clamp } from './util.js';
export const O={ hr:V(),hl:V(),fr:V(),fl:V(),wd:V(0,1,0),tw:0,ln:0,rl:0,kA:22,kL:26,st:1,fist:1 };
const sw=(a,up,o,r=.40,h=.66)=>{ const s=Math.sin(a),c=Math.cos(a); o.hr.set(-s*r,h+up*.5,c*r); o.wd.set(-s,up,c).normalize(); };
const over=(a,o)=>{ const s=Math.sin(a),c=Math.cos(a); o.hr.set(-.10,.70+c*.36,s*.40); o.hl.set(.06,.68+c*.33,s*.38); o.wd.set(-.05,c,s).normalize(); };
// phase helper: wind-up 0..a, strike a..b, recover b..1
const ph=(p,a,b)=>p<a?[smooth(0,a,p),0,0]:p<b?[1,(p-a)/(b-a),0]:[1,1,smooth(b,1,p)];
const punch=(side,o,p,h=.74,x=.04,reach=.95)=>{ const [w,s,r]=ph(p,.28,.46),k=1-(1-s)**3,main=side<0?o.hr:o.hl,off=side<0?o.hl:o.hr; const z=lerp(lerp(.30,-.10,w),reach,k); main.set(side*lerp(.34,x,k),lerp(.62,h,k),lerp(z,.30,r)); off.set(-side*.24,.70,.32); o.tw=lerp(side*.7*w,-side*.85,k)*(1-r); o.st=1+1.5*k*(1-r); o.fist=1+.55*k*(1-r); o.ln=.16*k*(1-r); };
export const ATK={
  jab:   {t:.30,hit:[.28,.62],next:.20,reach:1.45,arc:.55,dmg:7, f:3.4,up:.6,lunge:3.2,snd:'punch',pose:(p,o)=>punch(-1,o,p)},
  cross: {t:.30,hit:[.28,.62],next:.20,reach:1.45,arc:.55,dmg:8, f:3.8,up:.8,lunge:3.4,snd:'punch',pose:(p,o)=>punch(1,o,p)},
  hook:  {t:.36,hit:[.28,.62],next:.25,reach:1.45,arc:.0,dmg:10,f:5.2,up:1.2,lunge:3.4,snd:'punch',pose:(p,o)=>{const [w,s,r]=ph(p,.30,.55),k=1-(1-s)**2,a=lerp(lerp(.6,2.1,w),-1.2,k);o.hr.set(-Math.sin(a)*.62,.74,Math.cos(a)*.62);o.hr.lerp(V(-.3,.6,.3),r);o.hl.set(.26,.68,.30);o.tw=lerp(-.9*w,1.2,k)*(1-r);o.st=1+.9*k*(1-r);o.fist=1+.6*k*(1-r);}},
  upper: {t:.50,hit:[.30,.58],next:.42,reach:1.45,arc:.3,dmg:16,f:5.5,up:9.5,kd:1,lunge:3.6,hop:3.4,snd:'heavy',big:1,pose:(p,o)=>{const [w,s,r]=ph(p,.34,.52),k=1-(1-s)**3;o.hr.set(-.16,lerp(lerp(.62,.22,w),1.42,k),lerp(lerp(.3,.18,w),.42,k));o.hr.lerp(V(-.3,.6,.3),r);o.hl.set(.32,lerp(.66,.44,k),.16);o.tw=lerp(-.8*w,.9,k)*(1-r);o.ln=lerp(.45*w,-.32,k)*(1-r);o.st=1+1.2*k*(1-r);o.fist=1+.8*k*(1-r);}},
  kick:  {t:.46,hit:[.26,.52],next:.36,reach:1.55,arc:.45,dmg:11,f:10.5,up:3.6,kd:.45,lunge:2.6,snd:'heavy',pose:(p,o)=>{const [w,s,r]=ph(p,.30,.46),k=1-(1-s)**3;o.fr.set(-.10,lerp(lerp(.07,.34,w),.52,k),lerp(lerp(.02,.05,w),.88,k)).lerp(V(-.145,.07,.02),r);o.hr.set(-.46,.72,-.12*k);o.hl.set(.42,.74,.22);o.ln=-.42*k*(1-r);o.tw=.25*k*(1-r);o.st=1+1.7*k*(1-r);o.kL=60;}},
  round: {t:.56,hit:[.28,.60],next:.46,reach:1.65,arc:-1,dmg:14,f:9.5,up:4.5,kd:1,lunge:2,spin:1,snd:'heavy',big:1,pose:(p,o)=>{const [w,s,r]=ph(p,.24,.62),k=s;o.fr.set(-.62*w*(1-r)-.145*r,lerp(.07,.60,w*(1-r)),.22*w);o.hr.set(-.50,.70,.1);o.hl.set(.50,.70,.1);o.ln=-.25*w*(1-r);o.st=1+1.5*w*(1-r);o.kL=60;}},
  charge:{t:.55,hit:[.12,.85],next:.50,reach:1.25,arc:.2,dmg:12,f:9.5,up:4,kd:1,lunge:8,snd:'heavy',big:1,pose:(p,o)=>{o.hr.set(-.18,.62,.34);o.hl.set(.32,.80,.30);o.tw=.75;o.ln=.42;}},
  drop:  {t:.70,hit:[.10,.80],next:.70,reach:1.35,arc:.1,dmg:18,f:12.5,up:5,kd:1,lunge:0,air:1,snd:'heavy',big:1,pose:(p,o)=>{o.fr.set(-.12,.30,.62);o.fl.set(.12,.30,.62);o.hr.set(-.50,.90,-.2);o.hl.set(.50,.90,-.2);o.st=1.5;o.kL=60;}},
  mega:  {t:.62,hit:[.10,.46],next:.52,reach:1.9,arc:.35,dmg:26,f:15,up:6,kd:1,lunge:9,snd:'heavy',big:2,pose:(p,o)=>{const k=1-(1-clamp(p/.22))**3,r=smooth(.5,1,p);o.hr.set(-.06,.76,lerp(-.25,1.28,k)).lerp(V(-.3,.6,.3),r);o.hl.set(.36,.60,-.16);o.tw=lerp(-1.1,1.05,k)*(1-r);o.ln=.34*k*(1-r);o.st=1+2.4*k*(1-r);o.fist=1+1.5*k*(1-r);}},
  // with something in the hands
  swR:   {t:.44,hit:[.30,.60],next:.32,w:1,reach:1.05,arc:-.1,dmg:1,  f:6.8,up:2.0,lunge:3.0,pose:(p,o)=>{const [w,s,r]=ph(p,.34,.60),a=lerp(lerp(.4,2.3,w),-1.7,1-(1-s)**2);sw(a,.16,o);o.hl.copy(o.hr).multiplyScalar(.8).setY(.60);o.tw=-a*.42*(1-r);o.st=1.25;}},
  swL:   {t:.42,hit:[.26,.58],next:.32,w:1,reach:1.05,arc:-.1,dmg:1.05,f:7.2,up:2.2,lunge:3.0,pose:(p,o)=>{const [w,s,r]=ph(p,.28,.58),a=lerp(lerp(-1.2,-1.9,w),1.8,1-(1-s)**2);sw(a,.10,o);o.hl.copy(o.hr).multiplyScalar(.8).setY(.60);o.tw=-a*.42*(1-r);o.st=1.25;}},
  slam:  {t:.62,hit:[.40,.62],next:.50,w:1,reach:1.15,arc:.15,dmg:1.7,f:7.5,up:7.5,kd:1,lunge:3.4,hop:3,big:1,quake:1,pose:(p,o)=>{const [w,s,r]=ph(p,.42,.58);over(lerp(lerp(.5,-.75,w),1.95,s*s),o);o.ln=lerp(-.35*w,.62,s)*(1-r);o.st=1.35;}},
  whirl: {t:.95,hit:[.14,.90],next:.85,w:1,reach:1.15,arc:-1,dmg:.9,f:9.5,up:4,kd:1,lunge:1.2,spin:3,multi:.26,big:1,pose:(p,o)=>{sw(.9,.02,o,.44);o.hl.set(-.30,.62,.22);o.st=1.35;o.tw=-.4;}},
  smash: {t:.72,hit:[.10,.95],next:.72,w:1,reach:1.15,arc:0,dmg:2,f:10,up:8,kd:1,lunge:0,air:1,big:2,quake:2,pose:(p,o)=>{over(lerp(-.9,1.9,smooth(.12,.5,p)),o);o.ln=.5*smooth(.1,.5,p);o.st=1.35;}},
  bash:  {t:.40,hit:[.28,.55],next:.34,reach:1.45,arc:.3,dmg:9,f:8,up:2.6,kd:.35,lunge:3,snd:'metal',pose:(p,o)=>{const [w,s,r]=ph(p,.3,.5);o.hr.set(-.10,.66,lerp(.40-.35*w,.92,s)).lerp(V(-.12,.62,.4),r);o.hl.copy(o.hr).setX(.10);o.wd.set(-1,.25,.2).normalize();o.st=1.7;}},
  bite:  {t:.60,hit:[.40,.66],next:.55,reach:1.55,arc:.35,dmg:13,f:5.5,up:2.2,lunge:5.2,snd:'punch',pose:(p,o)=>{const [w,s,r]=ph(p,.42,.58);o.ln=lerp(-.40*w,.62,s)*(1-r);o.hr.set(-.24,.66,.45*s+.2);o.hl.set(.24,.66,.45*s+.2);o.st=1.2;}},
  tailw: {t:.75,hit:[.30,.72],next:.70,reach:1.95,arc:-1,dmg:14,f:10,up:4.2,kd:1,lunge:.5,spin:1,snd:'heavy',big:1,pose:(p,o)=>{o.ln=.3;}},
};
export const CHAIN=['jab','cross','hook','upper'], WCHAIN=['swR','swL','swR','slam'];
