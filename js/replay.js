// The last blow once more, slowly. While people fight, their poses of the last seconds are kept in a ring; nothing is simulated again.
import { scene, camera, render, followSun, Q } from './gfx.js';
import { cast, G } from './phys.js';
import { W } from './world.js';
import { V, clamp, lerp, smooth, rnd } from './util.js';
import { FX, screen, shake, updateFx } from './fx.js';
import { play } from './audio.js';
const N=190,MF=26,F=133,buf=new Float32Array(N*MF*F),T=new Float32Array(N),C=new Uint8Array(N),IX=[]; let head=0,cnt=0; const t1=V(),t2=V(),c0=V();
export const replayState=()=>({cnt,first:cnt?T[(head+N-cnt)%N]:0,last:cnt?T[(head+N-1)%N]:0});
export const replayReset=()=>{head=cnt=0;};
export function rec(){ const t=W.t,pv=(head+N-1)%N;if(cnt&&t<T[pv]-.01)replayReset();else if(cnt&&t-T[pv]<.03)return;T[head]=t;let n=0;for(const f of W.fighters){if(n>=MF)break;const o=(head*MF+n++)*F,r=f.root,g=f.rig;buf[o]=f.id;r.position.toArray(buf,o+1);r.quaternion.toArray(buf,o+4);buf[o+8]=r.scale.x;g.scale.toArray(buf,o+9);buf[o+12]=g.position.y;f.bones.forEach((b,i)=>{if(i<16){b.position.toArray(buf,o+13+i*7);b.quaternion.toArray(buf,o+16+i*7);}});buf[o+125]=f.weap?1:0;if(f.weap){f.weap.position.toArray(buf,o+126);f.weap.quaternion.toArray(buf,o+129);}}
  C[head]=n;head=(head+1)%N;cnt=Math.min(N,cnt+1); }
const V3=(o,a,b,k)=>o.set(lerp(buf[a],buf[b],k),lerp(buf[a+1],buf[b+1],k),lerp(buf[a+2],buf[b+2],k)),Q4=(q,a,b,k)=>{const s=buf[a]*buf[b]+buf[a+1]*buf[b+1]+buf[a+2]*buf[b+2]+buf[a+3]*buf[b+3]<0?-1:1;q.set(lerp(buf[a],s*buf[b],k),lerp(buf[a+1],s*buf[b+1],k),lerp(buf[a+2],s*buf[b+2],k),lerp(buf[a+3],s*buf[b+3],k)).normalize();};
function show(t,dt){ let i=0;while(i<cnt-2&&T[(head+N-cnt+i+1)%N]<t)i++;const a=(head+N-cnt+i)%N,b=(a+1)%N,k=clamp((t-T[a])/Math.max(1e-4,T[b]-T[a]));
  for(const f of W.fighters){let x=-1,y=-1;for(let n=0;n<C[a];n++)if(buf[(a*MF+n)*F]===f.id)x=(a*MF+n)*F;for(let n=0;n<C[b];n++)if(buf[(b*MF+n)*F]===f.id)y=(b*MF+n)*F;f.bar.visible=false;if(f.tag)f.tag.visible=false;if(x<0||y<0){f.root.visible=false;continue;}f.root.visible=true;
    V3(f.root.position,x+1,y+1,k);Q4(f.root.quaternion,x+4,y+4,k);f.root.scale.setScalar(buf[x+8]);V3(f.rig.scale,x+9,y+9,k);f.rig.position.y=lerp(buf[x+12],buf[y+12],k);f.bones.forEach((q,n)=>{if(n<16){V3(q.position,x+13+n*7,y+13+n*7,k);Q4(q.quaternion,x+16+n*7,y+16+n*7,k);}});if(f.weap&&buf[x+125]){V3(f.weap.position,x+126,y+126,k);Q4(f.weap.quaternion,x+129,y+129,k);}
    f.root.updateMatrixWorld(true);for(const c of f.cloths)c.update(Math.max(dt,1e-3));} }
// ko: {t, id, by}; resolves when it is over; returns null when there is nothing to show
export function replay(ko,M,ui){ if(!ko||cnt<20)return null;const first=T[(head+N-cnt)%N],last=T[(head+N-1)%N],a=Math.max(first,ko.t-.85),b=Math.min(last,ko.t+.75);if(ko.t<first+.2||last-ko.t<.15)return null;const v=W.fighters.find(f=>f.id===ko.id),s=W.fighters.find(f=>f.id===ko.by);if(!v)return null;
  show(ko.t,.016);c0.copy(v.root.position).y+=.75;const dir=s&&s!==v?t1.copy(s.root.position).sub(v.root.position).setY(0):t1.set(0,0,0);if(dir.lengthSq()>.01&&dir.lengthSq()<16)c0.addScaledVector(dir,.35);const base=dir.lengthSq()>.01?Math.atan2(dir.x,dir.z)+Math.PI/2:0;
  // the side from which nothing hides the view
  const aim=o=>{o.copy(v.root.position).y+=.75;if(s&&s!==v&&s.root.visible){const q=t1.copy(s.root.position).sub(v.root.position).setY(0),l=q.length();if(l<4.5){o.addScaledVector(q,.42);gap=l;}}return o;};let gap=1;aim(c0);
  const free=x=>{const h=cast(c0,{x:Math.sin(x),y:.12,z:Math.cos(x)},3.6,G.STATIC);return h?h.timeOfImpact:3.6;},ang=[0,Math.PI,.6,-.6,Math.PI+.6,Math.PI-.6].map(x=>base+x).sort((x,y)=>free(y)-free(x))[0];
  let t=a,hit=false,k0=0,done;const p=new Promise(r=>done=r),end=()=>{if(M.replay!==tick)return;M.replay=null;ui(false);W.slow=W.freeze=0;done(true);};
  function tick(raw,vis){ const dt=Math.min(raw,.05),near=Math.abs(t-ko.t),sp=near<.28?.20:.62;t+=dt*sp;k0+=dt;if(!hit&&t>=ko.t){hit=true;const m=W.rec;W.rec=null;FX.hit(v.root.position.clone().setY(v.root.position.y+.75),null,1.5);play('heavy',null,1.1);W.rec=m;screen.white=.35;shake.add(.45);}
    show(Math.min(t,b),dt*sp);updateFx(dt*(near<.4?.35:.8));c0.lerp(aim(t2),Math.min(1,dt*7));const an=ang-.45+k0*.24,d=Math.max(1.5,Math.min(3.3+Math.max(0,gap-1.2)*.8-k0*.18,free(an)-.3));t2.set(c0.x+Math.sin(an)*d,c0.y+.30+.12*k0,c0.z+Math.cos(an)*d);camera.position.copy(t2);if(shake.v>.02){camera.position.x+=rnd(-1,1)*shake.v*.06;camera.position.y+=rnd(-1,1)*shake.v*.06;}camera.lookAt(c0);if(camera.fov!==46){camera.fov=46;camera.updateProjectionMatrix();}followSun(c0);M.ui.white?.();if(vis)render();if(t>=b)end(); }
  M.replay=tick;M.replayEnd=end;ui(true,end);screen.white=.6;return p; }
