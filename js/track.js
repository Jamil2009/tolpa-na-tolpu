// The road: a smooth closed line through control points, the surface with kerbs, barriers, land around it, boosts, boxes and coins.
import * as THREE from 'three';
import { proc, Q, time, road } from './gfx.js';
import { RAPIER, P, GR, fixed, box } from './phys.js';
import { kit, MAT, PRIM, freeTextures } from './models.js';
import { add, inst, chunks, M, T as tx, u, C, setH, tick } from './build.js';
import { V, clamp, lerp, damp } from './util.js';
import { TRACKS, THEMES } from './tracks.js';
const {S,T,Cy,RB,Co}=PRIM, YU=V(0,1,0), CU=.85; // width of the kerb

// ---- the line. A control point: [x,z,y,{w width, br bridge, gap:[a,b] hole in the road, open:1 no barriers, r:1 barriers, loop:radius, side}]
export let K=null; // the current track
const smoothArr=(a,n,k)=>{for(let q=0;q<k;q++){const b=a.slice();for(let i=0;i<n;i++)a[i]=(b[(i+n-1)%n]+b[i]*2+b[(i+1)%n])/4;}};
export function makeLine(def){ const Pt=def.pts,N=Pt.length,v=i=>{const p=Pt[(i+N)%N];return V(p[0],p[2]||0,p[1]);},D=[]; const loops=Pt.map((p,i)=>p[3]?.loop?i:-1).filter(i=>i>=0);
  const run=(L,us,closed)=>{const c=new THREE.CatmullRomCurve3(L,closed,'centripetal'),n=closed?L.length:L.length-1;for(let i=0;i<n*24+(closed?0:1);i++){const t=i/(n*24),k=t*n,a=Math.min(n-1,k|0);D.push({p:c.getPoint(t),u:lerp(us[a],us[a+1]??us[a]+1,k-a)});}};
  if(!loops.length)run(Pt.map((_,i)=>v(i)),Pt.map((_,i)=>i),true);
  else for(let q=0;q<loops.length;q++){const a=loops[q],b=q+1<loops.length?loops[q+1]:loops[0]+N,w=j=>(Pt[j%N][3]?.w||def.w)+2.6;const dir=j=>v(j+1).sub(v(j-1)).setY(0).normalize(),da=dir(a),db=dir(b),ra=da.clone().cross(YU),A=v(a).addScaledVector(ra,w(a)*(Pt[a][3].side||1)),B=v(b);
      const L=[A,A.clone().addScaledVector(da,9)],us=[a,a+.12];for(let j=a+1;j<b;j++){L.push(v(j));us.push(j);}L.push(B.clone().addScaledVector(db,-9),B);us.push(b-.12,b);
      // the loop itself stands at its control point
      const R=Pt[a][3].loop,O=v(a),sd=(Pt[a][3].side||1)*w(a);for(let i=1;i<72;i++){const k=i/72,an=k*Math.PI*2;const p=O.clone().addScaledVector(da,Math.sin(an)*R).addScaledVector(YU,(1-Math.cos(an))*R).addScaledVector(ra,sd*(k*k*(3-2*k)));D.push({p,u:a+.0001,up:da.clone().multiplyScalar(-Math.sin(an)).addScaledVector(YU,Math.cos(an)),mag:1});}
      run(L,us,false);}
  // even steps of about two metres
  let total=0;const acc=[0];for(let i=0;i<D.length;i++){total+=D[i].p.distanceTo(D[(i+1)%D.length].p);acc.push(total);}const n=Math.round(total/2),st=total/n,o={def,n,st,L:total,p:[],t:[],r:[],up:[],w:new Float32Array(n),k:new Float32Array(n),u:new Float32Array(n),fl:[],cp:[]};
  const s0=(()=>{const q=def.start||0;let b=0;for(let i=0;i<D.length;i++)if(Math.abs(D[i].u%N-q)<Math.abs(D[b].u%N-q))b=i;return acc[b];})();let j=0;const raw=[];
  for(let i=0;i<n;i++){const s=(s0+i*st)%total;if(s<acc[j])j=0;while(acc[j+1]<s)j++;const a=D[j],b=D[(j+1)%D.length],f=(s-acc[j])/Math.max(1e-6,acc[j+1]-acc[j]);raw.push({p:a.p.clone().lerp(b.p,f),u:((b.u<a.u?a.u:lerp(a.u,b.u,f)))%N,up:a.up&&b.up?a.up.clone().lerp(b.up,f).normalize():a.up||b.up?.clone(),mag:a.mag||b.mag});}
  for(let i=0;i<n;i++){o.p.push(raw[i].p);o.u[i]=raw[i].u;const a=raw[(i+n-1)%n].p,b=raw[(i+1)%n].p;o.t.push(b.clone().sub(a).normalize());const q=raw[i].u|0,f=raw[i].u-q,A=Pt[q][3]||{},B=Pt[(q+1)%N][3]||{};o.w[i]=lerp(A.w||def.w,B.w||def.w,f*f*(3-2*f))/2;o.fl.push({gap:!!A.gap&&!raw[i].mag&&f>=A.gap[0]&&f<=A.gap[1],air:!!(A.br||def.air||raw[i].mag),mag:!!raw[i].mag,rail:raw[i].mag?1:A.open?0:A.r??def.rail??1});}
  for(let i=0;i<n;i++)for(let d=1;d<9;d++)if(o.fl[(i+d)%n].mag||o.fl[(i+n-d)%n].mag)o.fl[i].near=1;
  for(let i=0;i<n;i++){const a=o.t[(i+n-3)%n],b=o.t[(i+3)%n];o.k[i]=o.fl[i].mag||o.fl[i].near?0:-Math.asin(clamp(a.z*b.x-a.x*b.z,-1,1))/(6*st);}smoothArr(o.k,n,4);const bank=new Float32Array(n);for(let i=0;i<n;i++)bank[i]=clamp(o.k[i]*(def.bank??9),-.24,.24);smoothArr(bank,n,10);
  for(let i=0;i<n;i++){const t=o.t[i],up=raw[i].up||YU,r=t.clone().cross(up).normalize(),U=r.clone().cross(t).normalize(),c=Math.cos(bank[i]),s=Math.sin(bank[i]);o.r.push(r.clone().multiplyScalar(c).addScaledVector(U,-s));o.up.push(U.multiplyScalar(c).addScaledVector(r,s));}
  for(let q=0;q<N;q++){let b=0,bd=9;for(let i=0;i<n;i++){const d=Math.abs(o.u[i]-q);if(d<bd){bd=d;b=i;}}o.cp.push(b);}
  // a place given as "control point + part of the way" > metres from the start
  o.at=q=>{let b=0,bd=99;for(let i=0;i<n;i++){let d=Math.abs(o.u[i]-(q%N));d=Math.min(d,N-d);if(d<bd){bd=d;b=i;}}return b*st;};
  o.pt=(s,lat=0,h=0,out=V())=>{s=((s%total)+total)%total;const f=s/st,i=f|0,j2=(i+1)%n,k=f-i,a=o.p[i%n],b=o.p[j2];out.lerpVectors(a,b,k);out.addScaledVector(o.r[i%n],lat*(1-k)).addScaledVector(o.r[j2],lat*k);return out.addScaledVector(o.up[i%n],h);};
  o.dir=s=>o.t[((s/st|0)%n+n)%n];
  // where am I on the track: nearest step (searched around the last known one), sideways offset, height over the surface
  o.near=(p,hint,q={})=>{let b=0,bd=1e18;const one=i=>{const a=o.p[i],x=p.x-a.x,y=p.y-a.y,z=p.z-a.z,d=x*x+y*y*1.6+z*z;if(d<bd){bd=d;b=i;}};if(hint===undefined||hint<0)for(let i=0;i<n;i++)one(i);else for(let d=-14;d<=22;d++)one((hint+d+n*2)%n);const a=o.p[b],x=p.x-a.x,y=p.y-a.y,z=p.z-a.z,t=o.t[b],r=o.r[b],U=o.up[b];q.i=b;q.lat=x*r.x+y*r.y+z*r.z;q.h=x*U.x+y*U.y+z*U.z;q.s=b*st+clamp(x*t.x+y*t.y+z*t.z,-st,st);q.d=Math.sqrt(bd);q.hw=o.w[b];q.fl=o.fl[b];q.k=o.k[b];return q;};
  return o; }

// ---- a band along the road. cols(i) gives [[sideways, up],...]; made in pieces, so what is behind the camera is not drawn
export function band(o,cols,mat,opt={}){ const n=o.n,ch=opt.chunk||48,list=[],has=opt.has||(i=>!o.fl[i].gap),tmp=V(),flip=opt.flip;
  for(let a=0;a<n;a+=ch){const P2=[],U=[],H=[],I=[];let k=0,m=0;const e=Math.min(n,a+ch);for(let i=a;i<=e;i++){const q=i%n,c=cols(q,o.w[q]);m=c.length;let ln=0;for(let j=0;j<m;j++){tmp.copy(o.p[q]).addScaledVector(o.r[q],c[j][0]).addScaledVector(o.up[q],c[j][1]);P2.push(tmp.x,tmp.y,tmp.z);if(j)ln+=Math.hypot(c[j][0]-c[j-1][0],c[j][1]-c[j-1][1]);U.push(opt.len?ln:c[j][0],i*o.st);H.push(o.w[q]);}
      if(i<e&&has(q)&&has((q+1)%n))for(let j=0;j<m-1;j++){const x=k*m+j,y=x+m;flip?I.push(x,x+1,y,x+1,y+1,y):I.push(x,y,x+1,x+1,y,y+1);}k++;}
    if(!I.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P2,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('hw',new THREE.Float32BufferAttribute(H,1));g.setIndex(I);g.computeVertexNormals();const x=new THREE.Mesh(g,mat);x.castShadow=!!opt.cast;x.receiveShadow=true;add(x);list.push(x);}
  return list; }
export const RD={vdecl:'attribute float hw;varying vec3 vRd;',vert:'vRd=vec3(uv,hw);',fdecl:'varying vec3 vRd;'};
export const LINES=(o={})=>`float x=vRd.x,s=vRd.y,hw=vRd.z,ax=abs(x),dst=length(vViewPosition);float aw=fwidth(x)*.8+.004;
  float edge=1.-smoothstep(.07,.07+aw,abs(ax-hw+.45));float mid=(1.-smoothstep(.07,.07+aw,ax))*step(fract(s/9.),.44);float wear=.55+.45*smoothstep(.30,.62,fbm(vec3(p.xz*.9,3.)));col=mix(col,${o.line||'vec3(.86,.86,.82)'},max(edge,mid*${(o.mid??1).toFixed(1)})*wear);
  if(ax>hw){float sp=step(.5,fract(s/3.));col=mix(${o.k1||'vec3(.72,.05,.04)'},${o.k2||'vec3(.85,.85,.82)'},sp)*(.75+.35*fbm(p*1.3));rough=.55;nw=vec3(0.);}
  if(s>2.&&s<5.6&&ax<hw){vec2 c=floor(vec2(x,s-2.)/.9);col=mix(vec3(.05),vec3(.92),mod(c.x+c.y,2.));rough=.5;}`;
const WET=(pud,k,film)=>`{// water: puddles in the hollows, a thin film everywhere in the rain. The mirror picture is sharp in a puddle and blurred on the film
float pd=smoothstep(.57-.09*uRain,.65-.07*uRain,fbm(vec3(p.xz*.13,6.)))*max(${pud.toFixed(1)},uRain)*step(abs(vRd.x),vRd.z);float wt=max(pd,max(uRain*${k.toFixed(2)},${film.toFixed(2)}));vec3 rn=n,b0=dot(nw,nw)>0.?nw:n;
if(wt>.01){vec2 rp=vec2(0.);if(uRain>.01){float ld=smoothstep(26.,8.,length(vViewPosition));for(int i=0;i<2;i++){vec2 g=p.xz*(1.7+float(i)*.9)+float(i)*3.7,id=floor(g),f=fract(g)-.5;float h=h31(vec3(id,float(i))),tq=fract(uT*(1.1+h*.5)+h*7.);vec2 o=(vec2(fract(h*13.),fract(h*29.))-.5)*.5;float r=length(f-o),w=sin((r-tq*.45)*46.)*smoothstep(.07,.0,abs(r-tq*.45))*(1.-tq);rp+=(f-o)/(r+.01)*w*ld;}}
rn=normalize(mix(b0,n,.35+.65*pd)+vec3(rp.x,0.,rp.y)*.22);nw=rn;col*=1.-.48*wt;rough=mix(rough,mix(.34,.07,pd),wt);
if(uMk>.5){vec3 vd=normalize(cameraPosition-p);vec4 q=uMm*vec4(p,1.);vec2 uv=q.xy/q.w+(b0.xz*(.030*(1.-pd)+.002)+rp*.03)*vec2(1.,1.6);float F=.03+.80*pow(1.-max(0.,dot(vd,n)),3.6);vec3 rf=min(texture2D(uMir,uv,mix(2.6,.2,pd)).rgb,vec3(7.));glow+=rf*F*wt;rough=mix(rough,.62,wt);}}
if(uHk>.01){vec3 d=p-uHp;float a=dot(d,uHd);if(a>.5){vec3 sd=normalize(cross(uHd,vec3(0.,1.,0.)));float x=dot(d,sd);float k=0.;for(int i=0;i<2;i++){float e=x+(i==0?.55:-.55),w=.55+a*.23;k+=exp(-e*e/(w*w));}k*=smoothstep(.5,4.,a)*exp(-a*.052)*uHk;glow+=col*vec3(1.,.94,.82)*k*2.3;}}}`;
const RU={uMir:road.uMir,uMm:road.uMm,uMk:road.uMk,uRain:road.uRain,uHp:road.uHp,uHd:road.uHd,uHk:road.uHk};
export const roadMat=(k,body,uni={},{pud=0,wet=.6,film=0}={})=>{const m=proc(k,body+WET(pud,wet,film),{world:true,...RD},{...uni,...RU});m.userData.road=1;return m;};
export const asphalt=(k,o={})=>roadMat('rd'+k,`vec3 a=texture2D(Ad,p.xz*.22).rgb,b=texture2D(Ad,p.xz*.09+.3).rgb,nn=texture2D(An,p.xz*.22).rgb*2.-1.;col=mix(a,b,.45)*${o.b||'1.25'}*TA*(.75+.5*fbm(vec3(p.xz*.06,2.)));col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,.22)*vec3(.97,1.,1.07);float lat=vRd.x/vRd.z;float gr=exp(-pow((abs(lat)-.42)*3.4,2.));col*=1.-.28*gr;rough=.82-.12*gr;nw=normalize(vec3(nn.x,0.,-nn.y)*.8+n*max(nn.z,.3));col*=1.-.30*smoothstep(.62,.70,fbm(vec3(p.xz*.045,11.)))*step(.5,fbm(vec3(p.zx*.02,4.)));{float cr=abs(fbm(vec3(p.xz*.34,8.))-.5);col*=1.-.35*smoothstep(.012,.0,cr)*smoothstep(.55,.62,fbm(vec3(p.xz*.05,5.)));}
${LINES(o)}
${o.extra||''}`,{Ad:u(tx('worn_asphalt','d')),An:u(tx('worn_asphalt','n')),TA:C(o.tint||'#ffffff'),...o.u},{pud:o.wet?1:0});

// ---- barriers of every kind. All stand right behind the kerb
const post=(o,off,step,f)=>{const L=[],d=Math.round(step/o.st);for(let i=0;i<o.n;i+=d)if(!o.fl[i].gap&&o.fl[i].rail)for(const s of [-1,1]){const p=V().copy(o.p[i]).addScaledVector(o.r[i],s*(o.w[i]+CU+off)),e=new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(o.r[i].clone().negate(),o.up[i],o.t[i]));L.push([p.x,p.y,p.z,e.x,e.y,e.z,1,f?.(i,s)]);}return L;};
export const rails={
  concrete(o,m){for(const s of [-1,1])band(o,(i,w)=>[[0,-.6],[.04,.18],[.16,.95],[.34,.95],[.50,-.6]].map(([a,b])=>[s*(w+CU+a),b]),m,{has:i=>!o.fl[i].gap&&o.fl[i].rail,flip:s>0,len:1,cast:1});},
  guard(o,m,pm){for(const s of [-1,1])band(o,(i,w)=>[[.10,.46],[.02,.52],[.02,.60],[.09,.65],[.02,.70],[.02,.78],[.10,.84]].map(([a,b])=>[s*(w+CU+a),b]),m,{has:i=>!o.fl[i].gap&&o.fl[i].rail,flip:s>0,len:1});chunks(new THREE.BoxGeometry(.12,1.5,.16).translate(0,.10,0),pm,post(o,.18,4),false);},
  tube(o,m,r=.32,y=.34,has){for(const s of [-1,1])band(o,(i,w)=>Array.from({length:9},(_,j)=>{const a=j/8*Math.PI*2-Math.PI/2;return [s*(w+CU+r+Math.cos(a)*r),y+Math.sin(a)*r];}),m,{has:has||(i=>!o.fl[i].gap&&o.fl[i].rail),flip:s<0,len:1,cast:1});},
  wood(o,m){const has=i=>!o.fl[i].gap&&o.fl[i].rail;for(const [y,r] of [[.42,.07],[.82,.08]])for(const s of [-1,1])band(o,(i,w)=>Array.from({length:6},(_,j)=>{const a=j/5*Math.PI*2;return [s*(w+CU+.16+Math.cos(a)*r),y+Math.sin(a)*r];}),m,{has,flip:s<0,len:1});inst(Cy(.10,.13,1.5,8).translate(0,.30,0),m,post(o,.16,4),true);},
};
// the side and the bottom of a road that hangs in the air
export const slabUnder=(o,m,h=.9,has)=>band(o,(i,w)=>[[-w-CU-.55,.02],[-w-CU-.55,-h*.5],[-w*.6,-h],[w*.6,-h],[w+CU+.55,-h*.5],[w+CU+.55,.02]],m,{has:has||(i=>!o.fl[i].gap&&o.fl[i].air),len:1,cast:1});

// ---- land around the road: it follows the road and turns into hills further away
export function land(o,mat,size,cell,natural,opt={}){ const n=Math.round(size/cell)+1,h=size/2,D=new Float32Array(n*n).fill(1e9),Y=new Float32Array(n*n),R=opt.reach||30,rc=Math.ceil((R+14)/cell);
  for(let i=0;i<o.n;i+=2){if(o.fl[i].air)continue;const a=o.p[i],r=o.r[i],t=o.t[i],cx=Math.round((a.x+h)/cell),cz=Math.round((a.z+h)/cell);for(let z=cz-rc;z<=cz+rc;z++)for(let x=cx-rc;x<=cx+rc;x++){if(x<0||z<0||x>=n||z>=n)continue;const X=x*cell-h-a.x,Z=z*cell-h-a.z,d=Math.hypot(X,Z)-o.w[i],q=z*n+x;if(d<D[q]){D[q]=d;const l=clamp(X*r.x+Z*r.z,-o.w[i]-3,o.w[i]+3),f=clamp(X*t.x+Z*t.z,-4,4);Y[q]=a.y+r.y*l+t.y*f;}}}
  const F=new Float32Array(n*n);for(let z=0;z<n;z++)for(let x=0;x<n;x++){const q=z*n+x,X=x*cell-h,Z=z*cell-h,d=D[q],N=natural(X,Z,d);const k=clamp((d-3.5)/R),e=k*k*(3-2*k);F[q]=d>R+8?N:lerp(Y[q]-(o.fl.dirt?.12:.26),N,e);}
  const at=(x,z)=>{const X=clamp((x+h)/cell,0,n-1.001),Z=clamp((z+h)/cell,0,n-1.001),i=X|0,j=Z|0,a=X-i,b=Z-j,q=j*n+i;return a+b<1?F[q]+(F[q+1]-F[q])*a+(F[q+n]-F[q])*b:F[q+n+1]+(F[q+n]-F[q+n+1])*(1-a)+(F[q+1]-F[q+n+1])*(1-b);};
  // the land may never come up through the road: push down the corners of every cell that does
  for(let k=0;k<6;k++){let bad=0;for(let i=0;i<o.n;i++){if(o.fl[i].air)continue;const a=o.p[i],r=o.r[i],w=o.w[i]+1;for(let j=-4;j<=4;j++){const l=w*j/4,x=a.x+r.x*l,z=a.z+r.z*l,y=at(x,z)-(a.y+r.y*l-.10);if(y>0){bad=1;const X=clamp((x+h)/cell,0,n-1.001)|0,Z=clamp((z+h)/cell,0,n-1.001)|0;for(const q of [Z*n+X,Z*n+X+1,(Z+1)*n+X,(Z+1)*n+X+1])F[q]-=y;}}}if(!bad)break;}
  setH(at);
  // nothing tall may grow through a bridge either
  for(let i=0;i<o.n;i+=2){if(!o.fl[i].air||o.fl[i].mag)continue;const a=o.p[i];if(a.y-at(a.x,a.z)>13)continue;const cx=Math.round((a.x+h)/cell),cz=Math.round((a.z+h)/cell),c=Math.ceil((o.w[i]+8)/cell);for(let z=cz-c;z<=cz+c;z++)for(let x=cx-c;x<=cx+c;x++){if(x<0||z<0||x>=n||z>=n)continue;const q=z*n+x;D[q]=Math.min(D[q],Math.hypot(x*cell-h-a.x,z*cell-h-a.z)-o.w[i]);}}
  o.dist=(x,z)=>{const X=Math.round((x+h)/cell),Z=Math.round((z+h)/cell);return X<0||Z<0||X>=n||Z>=n?99:Math.min(99,D[Z*n+X]);};
  const ps=new Float32Array(n*n*3),I=[];for(let z=0;z<n;z++)for(let x=0;x<n;x++){const q=z*n+x;ps.set([x*cell-h,F[q],z*cell-h],q*3);if(x<n-1&&z<n-1)I.push(q,q+n,q+1,q+1,q+n,q+n+1);}
  fixed(RAPIER.ColliderDesc.trimesh(ps,new Uint32Array(I)));const T2=4,s=Math.ceil((n-1)/T2);const full=new THREE.BufferGeometry();full.setAttribute('position',new THREE.BufferAttribute(ps,3));full.setIndex(I);full.computeVertexNormals();
  for(let b=0;b<T2;b++)for(let a=0;a<T2;a++){const J=[];for(let z=b*s;z<Math.min(n-1,(b+1)*s);z++)for(let x=a*s;x<Math.min(n-1,(a+1)*s);x++){const q=z*n+x;J.push(q,q+n,q+1,q+1,q+n,q+n+1);}if(!J.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',full.attributes.position);g.setAttribute('normal',full.attributes.normal);g.setIndex(J);g.computeBoundingSphere=()=>{const B=new THREE.Box3(),v=V();for(const q of J)B.expandByPoint(v.fromArray(ps,q*3));g.boundingSphere=B.getBoundingSphere(new THREE.Sphere());};g.computeBoundingSphere();const m=new THREE.Mesh(g,mat);m.receiveShadow=true;m.userData.flat=1;add(m);}
  return at; }

// ---- colliders: the surface, and jumps standing on it
function surface(o){ const ps=[],I=[];let k=0;for(let i=0;i<=o.n;i++){const q=i%o.n,w=o.w[q],e=o.fl[q].rail?.6:.25;/* the same profile as the road one sees, see road() in tracks.js */for(const [l,h] of [[-w-CU-e,.04-e*.1],[-w-CU,.04],[-w,.01],[-w*.4,0],[w*.4,0],[w,.01],[w+CU,.04],[w+CU+e,.04-e*.1]]){const p=V().copy(o.p[q]).addScaledVector(o.r[q],l).addScaledVector(o.up[q],h);ps.push(p.x,p.y,p.z);}if(i<o.n&&!o.fl[q].gap&&!o.fl[(q+1)%o.n].gap)for(let j=0;j<7;j++){const x=k*8+j,y=x+8;I.push(x,x+1,y,x+1,y+1,y);}k++;}fixed(RAPIER.ColliderDesc.trimesh(new Float32Array(ps),new Uint32Array(I))); }
// jump: a smooth wedge
export function jump(o,s,lat,w,h,len,mat){ const n=8,P2=[],I=[],U=[];const prof=t=>h*(t*t*.55+t*.45);for(let i=0;i<=n;i++){const t=i/n,q=((s+t*len)/o.st|0)%o.n;for(const x of [-w/2,w/2]){const p=o.pt(s+t*len,lat+x,prof(t)+.03);P2.push(p.x,p.y,p.z);U.push(x,t*len);}for(const x of [-w/2,w/2]){const p=o.pt(s+t*len,lat+x,-.3);P2.push(p.x,p.y,p.z);U.push(x,t*len);}if(i<n){const a=i*4,b=a+4;I.push(a,a+1,b,a+1,b+1,b, a+2,a,b+2,a,b,b+2, a+1,a+3,b+1,a+3,b+3,b+1);}}const e=n*4;I.push(e,e+2,e+1,e+1,e+2,e+3);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P2,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);const f=g.toNonIndexed();f.computeVertexNormals();M(f,mat);const c=[];for(let i=0;i<=n;i++)c.push(...P2.slice(i*12,i*12+6));const J=[];for(let i=0;i<n;i++){const a=i*2,b=a+2;J.push(a,b,a+1,a+1,b,b+1);}fixed(RAPIER.ColliderDesc.trimesh(new Float32Array(c),new Uint32Array(J)));
  (o.jumps??=[]).push({s:s+len,lat,w,s0:s,len,h}); }
export const jumpMat=(a='#ff7a1a',b='#ffffff')=>proc('jump'+a+b,`float k=step(.5,fract(vJ.y*.55-abs(vJ.x)*.35));col=mix(uC1,uC2,k);rough=.45;if(n.y<.4)col=vec3(.10,.10,.13);glow=col*.12;`,{world:true,vdecl:'varying vec2 vJ;',vert:'vJ=uv;',fdecl:'varying vec2 vJ;',side:THREE.DoubleSide},{uC1:C(a),uC2:C(b)});

// ---- what lies on the road: speed arrows, surprise boxes, coins
function pads(o,L){ if(!L.length)return;const g=new THREE.PlaneGeometry(1,1,1,1).rotateX(-Math.PI/2),m=proc('boost',`vec2 q=vQ*2.-1.;float a=fract(q.y*1.5-abs(q.x)*.6-uT*2.4);float k=smoothstep(.0,.08,a)*smoothstep(.55,.45,a);float e=smoothstep(1.,.93,max(abs(q.x),abs(q.y)));col=mix(vec3(.03,.05,.12),vec3(.1,.9,1.),k);glow=mix(vec3(.02,.08,.2),vec3(.15,1.4,2.2),k)*e;rough=.3;`,{vdecl:'varying vec2 vQ;',vert:'vQ=uv;',fdecl:'varying vec2 vQ;',polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  const X=[];for(const b of L){const i=(b.s/o.st|0)%o.n,p=o.pt(b.s,b.lat,.05),e=new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(o.r[i],o.up[i],o.t[i].clone().negate()));X.push([p.x,p.y,p.z,e.x,e.y,e.z,[b.w,1,b.l]]);}inst(g,m,X,false); }
const O3=new THREE.Object3D(); function spinners(g,m,L,up,sc){ const I=new THREE.InstancedMesh(g,m,L.length);I.castShadow=false;I.frustumCulled=false;add(I);L.forEach(b=>{b.k=1;});tick(dt=>{L.forEach((b,i)=>{b.k=lerp(b.k,b.off?0:1,damp(14,dt));O3.position.copy(b.p).addScaledVector(b.up,Math.sin(time.value*2+i)*.10);O3.quaternion.setFromUnitVectors(YU,b.up);O3.rotateY(time.value*2.2+i*.7);O3.scale.setScalar(Math.max(.001,b.k*sc));O3.updateMatrix();I.setMatrixAt(i,O3.matrix);});I.instanceMatrix.needsUpdate=true;});return I; }
function boxes(o){ if(!o.boxes.length)return;const m=proc('qbox',`vec3 a=abs(n);vec2 q=a.y>.7?p.xz:a.x>a.z?p.zy*vec2(sign(n.x)*-1.,1.):p.xy*vec2(sign(n.z),1.);q/=.62;vec3 r=.55+.45*cos(6.283*(uT*.25+(p.x+p.y+p.z)*.30+vec3(0.,.33,.67)));float e=smoothstep(.74,.80,max(abs(q.x),abs(q.y)));float d=abs(length(q-vec2(0.,.22))-.26)-.075;if(q.x<.02&&q.y<.24)d=1.;d=min(d,length(max(abs(q-vec2(.03,-.12))-vec2(.03,.12),0.))-.045);d=min(d,length(q-vec2(.03,-.44))-.095);float t=smoothstep(.02,-.02,d);col=mix(r*.55,vec3(1.),max(e,t));rough=.14;glow=mix(r*.30,vec3(.9),t*.6+e*.35);`,{});spinners(RB(1.25,1.25,1.25,.16),m,o.boxes,1,1); }
function coins(o){ if(!o.coins.length)return;const g=kit([[Cy(.40,.40,.10,26),'#ffc21a',0,0,0,Math.PI/2],[T(.36,.055),'#ffe27a',0,0,0],[RB(.36,.08,.13,.02),'#fff0a8',0,.13,0],[RB(.09,.34,.13,.02),'#fff0a8',0,-.02,0]],MAT.satin).geometry;spinners(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.55,emissive:'#a86a00',emissiveIntensity:.35}),o.coins,1,1); }

export const trackDef=id=>TRACKS.find(t=>t.id===id)||TRACKS[0];
export async function buildTrack(id){ freeTextures('r'+id);const def=trackDef(id),o=K=makeLine(def);o.obst=[];o.haz=[];o.fl.dirt=def.dirt;const place=(s,lat,h)=>{const i=(s/o.st|0)%o.n;return {s,lat,p:o.pt(s,lat,h),up:o.up[i],off:0};};
  o.boost=(def.boost||[]).map(([q,l=0,w=3.4,n=6])=>({s:o.at(q),lat:l*(o.w[(o.at(q)/o.st|0)%o.n]-w/2-.5),w,l:n}));o.boxes=(def.boxes||[]).flatMap(q=>{const s=o.at(q),w=o.w[(s/o.st|0)%o.n],n=w>6.2?5:4;return Array.from({length:n},(_,i)=>place(s,(i-(n-1)/2)*(w*2-3)/n,1.05));});
  o.coins=(def.coins||[]).flatMap(([q,l0=0,l1=l0,n=7])=>{const s=o.at(q);return Array.from({length:n},(_,i)=>{const S2=s+i*3.6,w=o.w[(S2/o.st|0)%o.n]-1.2;return place(S2,lerp(l0,l1,i/(n-1))*w,.75);});});
  await THEMES[def.id](o);surface(o);for(const [q,l,w,h,len,a,b] of def.jumps||[]){const s=o.at(q),W=o.w[(s/o.st|0)%o.n];jump(o,s,l*(W-w/2),w||W*2,h,len,jumpMat(a,b));}
  for(const c of [...o.boxes,...o.coins])for(const j of o.jumps||[])if(Math.abs(c.lat-j.lat)<j.w/2+.6&&c.s>j.s-14&&c.s<j.s+4)c.off=1e9; // nothing hides inside a jump
  pads(o,o.boost);boxes(o);coins(o);return o; }
