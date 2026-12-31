// the finish shown once more: the last seconds of every car are kept, played back with trackside cameras and slowed down at the line
import * as THREE from 'three';
import { V, clamp, lerp } from './util.js';
const HZ=30,SEC=9,NF=HZ*SEC,F=24,BEFORE=5,AFTER=1.35;
let buf=null,n=0,head=0,acc=0,T=null;
const KEEP=['p','pp','q','pq','vel','f','up','vf','st','brk','ax','az','rpm','sl','dft','dDir','over','wsp','prog','gr','off','burn','boost','spin','trick','near','fin','s','scr'];
export function recOff(){ buf=T=null;n=head=0; }
export function record(cars,t,dt){ acc+=dt;if(acc<1/HZ)return;acc%=1/HZ;if(!buf||buf.length!==NF*cars.length*F){buf=new Float32Array(NF*cars.length*F);T=new Float64Array(NF);n=head=0;}
  let o=head*cars.length*F;T[head]=t;for(const r of cars){const v=[r.p.x,r.p.y,r.p.z,r.q.x,r.q.y,r.q.z,r.q.w,r.vel.x,r.vel.y,r.vel.z,r.vf,r.st,r.brk,r.ax,r.az,r.rpm,r.sl,r.dft,r.dDir,r.over,r.wsp,r.prog,(r.gr?1:0)|(r.off?2:0)|(r.burn?4:0)|(r.boost>0?8:0)|(r.spin>0?16:0),r.trick||0];for(let i=0;i<F;i++)buf[o+i]=v[i]||0;o+=F;}
  head=(head+1)%NF;n=Math.min(n+1,NF); }
// tf: the moment the player crossed the line
export function begin(R,tf){ if(!buf||n<HZ*2)return null;const first=T[(head-n+NF)%NF],last=T[(head-1+NF)%NF],a=Math.max(first,tf-BEFORE),e=Math.min(last-.05,tf+AFTER);if(e-a<1.5)return null;
  return {t:a,a,e,tf,sh:-1,cut:0,rate:1,st:R.cars.map(()=>({p:V(),q:new THREE.Quaternion(),vel:V(),f:V(),up:V(),near:{}})),side:Math.random()<.5?-1:1}; }
export function advance(P,dt){ const slow=clamp((P.t-P.tf+.62)/.22)*clamp((P.tf+.42-P.t)/.2);P.rate=lerp(1,.2,slow);P.t+=dt*P.rate;return P.t<P.e; }
const qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),vb=V();
export function put(P,R){ const C=R.cars.length,o=R.o;let i=0;while(i<n-2&&T[(head-n+i+1+NF)%NF]<=P.t)i++;const A=(head-n+i+NF)%NF,B=(A+1)%NF,k=clamp((P.t-T[A])/Math.max(1e-4,T[B]-T[A]));P.save=R.cars.map(r=>KEEP.map(x=>r[x]));
  R.cars.forEach((r,c)=>{if(r.out)return;const a=(A*C+c)*F,b=(B*C+c)*F,g=j=>lerp(buf[a+j],buf[b+j],k),s=P.st[c];s.p.set(g(0),g(1),g(2));qa.fromArray(buf,a+3);qb.fromArray(buf,b+3);s.q.slerpQuaternions(qa,qb,k).normalize();s.vel.set(g(7),g(8),g(9));s.f.set(0,0,1).applyQuaternion(s.q);s.up.set(0,1,0).applyQuaternion(s.q);const w=buf[a+22]|0,pr=g(21),ni=((Math.floor(pr/o.st)%o.n)+o.n)%o.n;Object.assign(s.near,{i:ni,fl:o.fl[ni],lat:0,hw:o.w[ni],k:o.k[ni]});
    Object.assign(r,{p:s.p,pp:s.p,q:s.q,pq:s.q,vel:s.vel,f:s.f,up:s.up,vf:g(10),st:g(11),brk:g(12),ax:g(13),az:g(14),rpm:g(15),sl:g(16),dft:g(17),dDir:buf[a+18],over:g(19),wsp:g(20),prog:pr,s:((pr%o.L)+o.L)%o.L,gr:!!(w&1),off:!!(w&2),burn:!!(w&4),boost:w&8?.5:0,spin:w&16?.5:0,trick:buf[a+23],near:s.near,fin:0,scr:0});}); }
export function back(P,R){ if(!P?.save)return;R.cars.forEach((r,c)=>{KEEP.forEach((x,i)=>{r[x]=P.save[c][i];});});P.save=null; }
// three shots: by the road, in front of the bonnet, at the line
const at=V(),look=V(),to=V();
export function shoot(P,R,cam,dt){ const r=R.me,o=R.o,left=P.tf-P.t,sh=left>2.7?0:left>.95?1:2,cut=sh!==P.sh,ground=()=>{if(!o.at0)return;const y=o.at0(at.x,at.z)+.55;if(at.y<y)at.y=y;};look.copy(r.p).addScaledVector(r.up,.55);let fov=50;
  if(cut)P.sh=sh;const mag=r.near.fl?.mag;
  if(sh===0&&!mag){if(cut){const s=r.s+r.vf*1.25,i=((s/o.st|0)%o.n+o.n)%o.n;/* the inner side: arrows stand on the outer one */o.pt(s,(Math.abs(o.k[i])<.004?P.side:o.k[i]>0?-1:1)*(o.w[i]+1.3),1.9,P.at??=V());}at.copy(P.at);ground();fov=clamp(60-at.distanceTo(look)*.62,26,58);}
  else if(sh===2){if(cut)P.at=o.pt(10.5,-P.side*(o.w[0]-.4),1.05,P.at??V());at.copy(P.at);ground();const d=at.distanceTo(look);fov=clamp(64-d*.8,30,64);}
  else {const a=(P.side*(.42+.16*(2.7-left)));to.copy(r.f).applyAxisAngle(r.up,a);at.copy(r.p).addScaledVector(to,r.car.len*.5+3.0).addScaledVector(r.up,.62);ground();fov=58;}
  if(cut){P.cut=1;P.cp=at.clone();P.cl=look.clone();}else{const k=1-Math.exp(-dt*(sh===1?30:14));P.cl.lerp(look,k);if(sh===1)P.cp.copy(at);else P.cp.lerp(at,k);}
  cam.up.copy(sh===1?r.up:vb.set(0,1,0));cam.position.copy(P.cp);cam.lookAt(sh===1?look:P.cl);if(Math.abs(cam.fov-fov)>.02){cam.fov=cut?fov:lerp(cam.fov,fov,Math.min(1,dt*8));cam.updateProjectionMatrix();}return cut; }
