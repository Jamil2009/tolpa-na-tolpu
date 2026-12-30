// Shared state of the running match.
import { V } from './util.js';
export const W={ fighters:[], pl:null, t:0, freeze:0, slow:0, slowK:.25, mode:null, playing:false, bounds:null, spawnQ:0, stats:{ko:0,combo:0,best:0,comboT:0}, on:{}, items:[], lasers:[], my:0, fid:0, client:false, vis:0, mute:0 };
// a free number (1..250) for a new fighter: the same on every computer of an online match
export const newId=()=>{do W.fid=W.fid%250+1;while(W.fighters.some(f=>f.id===W.fid));return W.fid;};
export const byId=id=>W.fighters.find(f=>f.id===id);
export const foes=f=>W.fighters.filter(o=>o.team!==f.team&&!o.dead&&!o.gone);
export const mates=t=>W.fighters.filter(o=>o.team===t&&!o.dead&&!o.gone);
export const hitstop=(t)=>{W.freeze=Math.max(W.freeze,t);};
export const slowmo=(t,k=.25)=>{if(W.net)return;W.slow=Math.max(W.slow,t);W.slowK=k;};
export const UP=V(0,1,0);
