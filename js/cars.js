// The garage: real cars. Shapes come from free models (see assets/credits.json), prepared in Blender by tools/blender/car.py and packed by tools/packcars.mjs.
import * as THREE from 'three';
import { proc, Q, trash, time, wx } from './gfx.js';
import { buildBody, bounds } from './models.js';
import { V, clamp, lerp, damp, rnd, grab, unfold } from './util.js';
const PI=Math.PI; export const CS=.74; // the friends are 1.38 m tall, so the cars are three quarters of the real size

// st: speed, acceleration, grip, weight, off-road (1..10). price 0 = open from the start. seat: [left, up, forward] in real metres
// eng: idle and redline (rpm), cylinders, tone, turbo. hp, kg, s = 0-100, v = top speed: the real figures for the garage
export const CARS=[
  { id:'vaz', name:'ВАЗ-2104', t:'Багажник вмещает мангал, угли и трёх друзей. Заводится с толчка, но доедет куда угодно.', price:0, st:[3,3,4,4,8], c:'#27408b', seat:[.34,.34,-.02], eng:[850,6200,4,.92,0], hp:75,kg:1020,s:17,v:145 },
  { id:'m5', name:'BMW M5 E39', t:'Атмосферная V8 и механика. Поворотники есть, но хозяин о них ещё не знает.', price:0, st:[6,6,6,6,4], c:'#1c3f94', seat:[.36,.33,-.02], eng:[750,7000,8,1,0], hp:400,kg:1795,s:5.3,v:250 },
  { id:'r34', name:'Nissan Skyline GT-R R34', t:'Легенда ночных трасс. Полный привод и две турбины, остальное дорисует воображение.', price:0, st:[6,7,7,5,5], c:'#0f3fae', seat:[-.36,.30,-.10], eng:[900,8000,6,1.06,1], hp:280,kg:1560,s:4.9,v:250 },
  { id:'cls', name:'Mercedes-Benz CLS 63 AMG', t:'Седан, который притворяется купе. Тихий ровно до первого светофора.', price:400, st:[7,7,5,7,3], c:'#101216', seat:[.37,.31,-.10], eng:[700,7000,8,.88,1], hp:525,kg:1870,s:4.4,v:250 },
  { id:'g63', name:'Mercedes-Benz G63 AMG', t:'Аэродинамика холодильника, самомнение яхты. На дороге все уступают.', price:500, st:[5,6,4,10,10], c:'#0c0d0f', seat:[.37,.72,.12], eng:[650,6500,8,.82,1], hp:585,kg:2485,s:4.5,v:220 },
  { id:'chal', name:'Dodge Challenger', t:'Литров под капотом больше, чем бензина на заправке. Повороты не любит.', price:500, st:[7,8,4,8,3], c:'#e8650a', seat:[.38,.32,-.20], eng:[700,6200,8,.8,0], hp:485,kg:1920,s:4.2,v:290 },
  { id:'p930', name:'Porsche 911 Turbo', t:'Тот самый 930-й с хвостом. Мотор сзади, турбояма спереди, характер везде.', price:700, st:[6,7,8,4,4], c:'#b30f16', seat:[.35,.27,.02], eng:[950,7000,6,1.12,1], hp:260,kg:1195,s:5.5,v:250 },
  { id:'db11', name:'Aston Martin DB11', t:'V12 в смокинге. Приезжает красиво, даже если последним.', price:800, st:[8,7,7,6,3], c:'#123a5c', seat:[.36,.22,-.28], eng:[700,7000,12,.94,1], hp:608,kg:1770,s:3.9,v:322 },
  { id:'amggt', name:'Mercedes-AMG GT R', t:'Зелёный зверь Нюрбургринга. Капот длиннее, чем список отговорок.', price:900, st:[8,8,8,6,2], c:'#3f8f12', seat:[.36,.22,-.42], eng:[750,7000,8,.86,1], hp:585,kg:1630,s:3.6,v:318 },
  { id:'cent', name:'Lamborghini Centenario', t:'Их сделали сорок штук. Теперь сорок одна.', price:1300, st:[9,9,8,5,1], c:'#15171b', seat:[.36,.17,.20], eng:[1000,8600,12,1.05,0], hp:770,kg:1520,s:2.8,v:350 },
  { id:'veyron', name:'Bugatti Veyron Super Sport', t:'Шестнадцать цилиндров и четыре турбины. Бак на полной скорости пустеет за десять минут.', price:1500, st:[10,9,6,8,1], c:'#0d2f8f', seat:[.35,.20,.12], eng:[800,6400,16,.78,1], hp:1200,kg:1838,s:2.5,v:431 },
  { id:'p1', name:'McLaren P1 GTR', t:'Гоночная версия гиперкара. Прилипает к асфальту, на траве превращается в очень дорогой плуг.', price:1700, st:[9,10,10,4,1], c:'#f0a800', seat:[.34,.15,.16], eng:[1000,8300,8,1.02,1], hp:1000,kg:1440,s:2.4,v:350 },
  { id:'agera', name:'Koenigsegg Agera RS', t:'Лошадь на каждый килограмм. Быстрее слухов во дворе.', price:2000, st:[10,10,8,4,1], c:'#c40d12', seat:[.35,.15,.12], eng:[900,8250,8,.98,1], hp:1160,kg:1395,s:2.8,v:447 },
  { id:'gemera', name:'Koenigsegg Gemera', t:'Гиперкар на четверых: можно взять друзей, чтобы было кому кричать.', price:2200, st:[10,10,7,7,2], c:'#8fa3b5', seat:[.36,.18,-.02], eng:[900,8500,3,1.1,1], hp:1700,kg:1850,s:1.9,v:400 },
];
// what stood in the garage before: the owner of an old car gets its new relative
export const OLD={kopeika:'vaz',semerka:'vaz',baklajan:'vaz',ralli:'r34',bavarec:'m5',telega:'vaz',marshrutka:'cls',kubik:'g63',skoraya:'cls',patrul:'cls',muskul:'chal',baggi:'g63',traktor:'g63',formula:'p1',klin:'cent',molniya:'gemera',monstr:'g63',tank:'g63',vanna:'m5',divan:'chal',tron:'veyron',utka:'p930',shaurma:'db11',nlo:'agera',baran:'amggt'};
export const PAINTS=['#e9ebee','#b9bec6','#6d747e','#0c0d0f','#b30f16','#6e0a14','#e8650a','#f0a800','#3f8f12','#0d4a33','#0e7f8c','#1c3f94','#0f3fae','#123a5c','#4b2380','#6a4a30'];
export const carOf=id=>CARS.find(c=>c.id===id)||CARS.find(c=>c.id===OLD[id])||CARS[0];

// ---- shapes: one mesh for the body, one for the glass, two wheels; every corner knows its colour and what it is made of
const data={},coming={};
export function carReady(id){ const c=carOf(id);if(data[c.id])return Promise.resolve();return coming[c.id]??=grab(`assets/hd/${c.id}.json`).catch(e=>{delete coming[c.id];throw e;}).then(r=>r.json()).then(async([b,h,D,n])=>{const u={buffer:await unfold(b,D,n)};const g=[[],[],[],[]];
    for(const p of h.parts){const G=new THREE.BufferGeometry(),q=new Int16Array(u.buffer,p.p,p.v*3),P=new Float32Array(p.v*3);for(let i=0;i<P.length;i++)P[i]=q[i]/7000;G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(u.buffer,p.n,p.v*3),3,true));G.setAttribute('vc',new THREE.BufferAttribute(new Uint8Array(u.buffer,p.c,p.v*3),3,true));G.setAttribute('vk',new THREE.BufferAttribute(new Uint8Array(u.buffer,p.e,p.v*2),2));G.setIndex(new THREE.BufferAttribute(p.big?new Uint32Array(u.buffer,p.x,p.i):new Uint16Array(u.buffer,p.x,p.i),1));G.computeBoundingSphere();g[p.k][p.l]=G;
      // lamps at the back are red, whatever the model says
      if(p.k===0){const vk=G.attributes.vk.array,vc=G.attributes.vc.array;for(let i=0;i<p.v;i++)if(vk[i*2]===2&&P[i*3+2]<-.4){vk[i*2]=3;vc[i*3]=150;vc[i*3+1]=vc[i*3+2]=12;}
        // the seats of the M5 come white from the model: black leather
        if(c.id==='m5')for(let i=0;i<p.v;i++)if(vk[i*2]===0&&vk[i*2+1]===144&&vc[i*3]>240)vc[i*3]=vc[i*3+1]=vc[i*3+2]=44;}}
    data[c.id]={...h,g};}).catch(()=>{delete coming[c.id];}); }
export const wet={value:0}, lamps={value:0}, city={value:0}; // rain on the paint, lights switched on, neon of the street running over the lacquer

// vk.x: 0 plain, 1 paint, 2 front light, 3 rear light, 4 carbon, 5 turn light, 6 second colour. vk.y: roughness*16+metal
const VD='attribute vec3 vc;attribute vec2 vk;varying vec3 vC;varying vec2 vK;',FD='varying vec3 vC;varying vec2 vK;float coat=0.;';
const BODY=`float k=floor(vK.x+.5);col=pow(vC,vec3(2.2));rough=max(.06,floor(vK.y/16.+.01)/15.);metal=mod(vK.y+.01,16.)/15.;
if(k==1.||k==6.){vec3 c=k==1.?uPaint:uSecond;float d=length(vViewPosition);float fl=h31(floor(p*420.))*clamp(1.5-d*.22,0.,1.);col=c*(1.+(fl-.3)*.55*uFlake);metal=.42*uFlake;rough=.36;coat=1.;}
else if(k==4.){vec2 q=(abs(n.y)>.6?p.xz:abs(n.x)>.6?p.zy:p.xy)*92.;vec2 f=fract(q*.5);float w=(f.x<.5)==(f.y<.5)?sin(fract(q.x)*3.14):sin(fract(q.y)*3.14);col=mix(vec3(.018),vec3(.012+.03*w),lod(92.,p));metal=.3;rough=.36;coat=.8;}
else if(k==2.){glow=vec3(1.,.96,.88)*(.10+uHead*2.6);coat=.8;}
else if(k==3.){glow=vec3(1.,.035,.02)*(.05+uTail*.55+uBrake*3.2);coat=.8;}
else if(k==5.){glow=vec3(1.,.32,.02)*uTurn*3.;coat=.6;}
if(uWet>.01){vec3 g=p*26.;float up=smoothstep(-.2,.6,n.y);vec3 id=floor(g),f=fract(g)-.5;float r=h31(id);float dr=smoothstep(.34*r,.0,length(f.xz+vec2(r-.5,fract(r*7.)-.5)*.4))*step(.45,r)*lod(26.,p);bump=dr*.0035*uWet*up;coat=max(coat,.5*uWet*up);rough=mix(rough,rough*.55,uWet);col*=1.-.12*uWet;}
{float dirt=smoothstep(.34,.10,p.y)*uDirt;col=mix(col,vec3(.10,.085,.07),dirt*.65);rough=mix(rough,.8,dirt);coat*=1.-dirt*.8;}`;
// the lacquer: a second, sharp reflection over the paint
const COAT=`if(coat>.01){vec3 vd=normalize(vViewPosition);float ct=max(0.,dot(normal,vd)),F=.04+.96*pow(1.-ct,5.);
#ifdef ENVMAP_TYPE_CUBE_UV
vec3 rf=inverseTransformDirection(reflect(-vd,normal),viewMatrix);vec3 e=envAt(envMap,rf,.05);totalEmissiveRadiance+=min(e,vec3(9.))*F*coat*envMapIntensity;
if(uCity>.01){vec3 q=cameraPosition+inverseTransformDirection(-vViewPosition,viewMatrix)+rf*9.;float s=(q.x+q.z*.83)*.105,id=floor(s),f=fract(s);vec3 hc=mod(id,3.)<1.?vec3(.08,1.1,1.6):mod(id,3.)<2.?vec3(1.6,.12,.95):vec3(.75,.55,1.6);float st=smoothstep(.40,.47,f)*smoothstep(.62,.53,f)+.35*smoothstep(.80,.84,f)*smoothstep(.93,.88,f);totalEmissiveRadiance+=hc*st*smoothstep(-.05,.30,rf.y)*(.10+.95*F)*coat*uCity*2.1;}
#endif
}`;
const bodyMat=()=>proc('hdcar',BODY,{vdecl:VD,vert:'vC=vc;vK=vk;',fdecl:FD,tail:COAT,side:THREE.DoubleSide},{uPaint:{value:new THREE.Color()},uSecond:{value:new THREE.Color('#0b0c0f')},uFlake:{value:1},uHead:lamps,uTail:lamps,uBrake:{value:0},uTurn:{value:0},uWet:wet,uCity:city,uDirt:{value:0}});
const glassMat=()=>proc('hdglass',`col=vec3(.010,.013,.015);rough=.03;metal=0.;if(uWet>.01){vec3 g=p*34.;vec3 id=floor(g),f=fract(g)-.5;float r=h31(id);bump=smoothstep(.36*r,0.,length(f))*step(.4,r)*.004*uWet*lod(34.,p);}`,{transparent:true,opacity:.42,depthWrite:false,tail:'{float ct=abs(dot(normal,normalize(vViewPosition)));diffuseColor.a=mix(uTone,.96,pow(1.-ct,3.2));}'},{uWet:wet,uTone:{value:.40}});

// ---- a friend in the seat: the body bends, looks around, holds the wheel, cheers and panics
const t1=V(),t2=V(),t3=V(),t4=V(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),e1=new THREE.Euler();
export class Driver{
  constructor(def,o={}){ const B=buildBody(def,0);Object.assign(this,{def,B,root:B.root,rig:B.rig,J:B.J,open:!!o.open,ride:!!o.ride});this.lean=this.lv=0;this.pitch=0;this.yaw=0;this.cheer=0;this.panic=0;this.t=rnd(9);if(B.J.hats&&(def.id==='king'||def.id==='voin'))B.J.hats.visible=false;
    this.limb=[[-1,'arm',3],[1,'arm',5],[-1,'leg',7],[1,'leg',9]].map(([sd,k,b])=>{const j=this.J[k],A=V(j[0][0]*sd,j[0][1],j[0][2]),E=V(j[1][0]*sd,j[1][1],j[1][2]),H=V(j[2][0]*sd,j[2][1],j[2][2]);return {sd,k,b,A,a:A.distanceTo(E),b2:E.distanceTo(H),u:E.clone().sub(A).normalize(),l:H.clone().sub(E).normalize(),p:H.clone(),E:V()};}); }
  // a real body on a real seat: hips on the cushion, back on the backrest, hands on the wheel, feet at the pedals
  seat3(dt,s){ const B=this.B.bones,J=this.J,T=this.t,h=J.hip,wob=this.panic>0?Math.sin(T*26)*.08:0,st=clamp(s.steer||0,-1,1);B[0].position.set(0,h,0);B[0].quaternion.setFromEuler(e1.set(-.30,0,this.lean*.15));
    const C=this.C??=V(),S=t2,H=t3,D=t4,P=t1;C.set(0,J.chest-h,0).applyQuaternion(B[0].quaternion).add(B[0].position);B[1].position.copy(C);B[1].quaternion.setFromEuler(e1.set(-.20-this.pitch*.8,this.yaw*.12,this.lean*.7+wob*.5));B[2].position.set(0,J.head-J.chest,J.hz).applyQuaternion(B[1].quaternion).add(C);B[2].quaternion.setFromEuler(e1.set(-.02-this.pitch*.9,this.yaw,this.lean*.9+wob));
    for(const l of this.limb){const arm=l.k==='arm';S.copy(l.A);if(arm){S.y-=J.chest;S.applyQuaternion(B[1].quaternion).add(C);}else{S.y-=h;S.applyQuaternion(B[0].quaternion);S.y+=h;}
      if(!arm)H.set(l.sd*.105,h-.17+(l.sd<0?.02*Math.sin(T*1.3):0),.465);else if(this.panic>0)H.set(l.sd*.26,h+.50+Math.sin(T*22+l.sd)*.05,.30);else if(this.cheer>0&&l.sd<0)H.set(-.24,h+.50+Math.sin(T*10)*.05,.26);else{const a=l.sd*1.25-st*1.15;H.set(Math.sin(a)*.125,h+.285+Math.cos(a)*.115,.355-Math.cos(a)*.035);}
      l.p.lerp(H,damp(arm?18:20,dt));H.copy(l.p);D.copy(H).sub(S);let d=D.length();const mx=(l.a+l.b2)*.998;if(d>mx){D.multiplyScalar(mx/d);d=mx;H.copy(S).add(D);}if(d<.09)d=.09;const ca=clamp((l.a*l.a+d*d-l.b2*l.b2)/(2*l.a*d),-1,1),sa=Math.sqrt(1-ca*ca);D.divideScalar(d);P.set(arm?l.sd*.7:l.sd*.12,arm?-1:1,arm?-.1:.2);P.addScaledVector(D,-P.dot(D)).normalize();const E=l.E.copy(S).addScaledVector(D,l.a*ca).addScaledVector(P,l.a*sa);
      B[l.b].position.copy(S);D.copy(E).sub(S).normalize();B[l.b].quaternion.setFromUnitVectors(l.u,D);B[l.b+1].position.copy(E);D.copy(H).sub(E).normalize();B[l.b+1].quaternion.setFromUnitVectors(l.l,D);if(!arm){const f=B[l.sd<0?11:12];f.position.copy(H);f.quaternion.setFromEuler(e1.set(-.75,0,0));}} }
  // s: {steer -1..1, ax side pull, az pull forward/back, look yaw of the head, hop}
  update(dt,s){ const B=this.B.bones,J=this.J;this.t+=dt;const T=this.t;this.lv+=((s.ax||0)*.30-this.lean)*130*dt-this.lv*11*dt;this.lean=clamp(this.lean+this.lv*dt,-.55,.55);this.pitch=lerp(this.pitch,clamp((s.az||0)*.25,-.3,.3),damp(8,dt));this.yaw=lerp(this.yaw,s.look||0,damp(9,dt));this.cheer=Math.max(0,this.cheer-dt);this.panic=Math.max(0,this.panic-dt);
    if(J.hd){this.seat3(dt,s);return;}
    const wob=this.panic>0?Math.sin(T*26)*.12:0;B[0].quaternion.identity();B[1].quaternion.setFromEuler(e1.set(.04-this.pitch,this.yaw*.18,this.lean*.8+wob*.5));q2.setFromEuler(e1.set(-.02-this.pitch*.6+(this.cheer>0?-.12:0),this.yaw,this.lean*.5+wob));B[2].quaternion.copy(B[1].quaternion).multiply(q2);t1.set(0,J.head-J.chest,J.hz||0).applyQuaternion(B[1].quaternion);B[2].position.set(t1.x,J.chest+t1.y,t1.z);
    const st=clamp(s.steer||0,-1,1);for(const l of this.limb){const arm=l.k==='arm',S=t2.copy(l.A),h=t3;if(arm){S.y-=J.chest;S.applyQuaternion(B[1].quaternion);S.y+=J.chest;
        if(this.panic>0)h.set(l.sd*.50,1.02+Math.sin(T*22+l.sd)*.16,Math.cos(T*19+l.sd)*.2);else if(this.cheer>0)h.set(l.sd*.36,1.16+Math.sin(T*10+l.sd)*.10,.12);else h.set(l.sd*.225,.50-st*l.sd*.11,.40);}
      else if(this.ride)h.set(l.sd*.36,.12,.06);else if(this.open)h.set(l.sd*.15,.20,.40);else h.set(l.sd*.145,.06,.05);
      l.p.lerp(h,damp(arm?16:20,dt));const H=t3.copy(l.p),D=t4.copy(H).sub(S);let d=D.length();const mx=(l.a+l.b2)*1.25;if(d>mx){D.multiplyScalar(mx/d);d=mx;H.copy(S).add(D);}if(d<.05)d=.05;const sc=Math.max(1,d/(l.a+l.b2)*1.004),a=l.a*sc,b=l.b2*sc,ca=clamp((a*a+d*d-b*b)/(2*a*d),-1,1),sa=Math.sqrt(1-ca*ca);D.divideScalar(d);const P=t1.set(arm?l.sd*.9:l.sd*.15,arm?-.6:.5,arm?-.25:1);P.addScaledVector(D,-P.dot(D)).normalize();const E=l.E.copy(S).addScaledVector(D,a*ca).addScaledVector(P,a*sa);
      B[l.b].position.copy(S);D.copy(E).sub(S).normalize();B[l.b].quaternion.setFromUnitVectors(l.u,D);B[l.b+1].position.copy(E);D.copy(H).sub(E).normalize();B[l.b+1].quaternion.setFromUnitVectors(l.l,D);if(!arm)B[l.b+1].quaternion.slerp(q1.identity(),.6); } }
  set ghost(v){for(const m of this.B.mats)if(m.userData.u?.uGhost)m.userData.u.uGhost.value=v;}
  set flash(v){for(const m of this.B.mats)if(m.userData.u?.uFlash)m.userData.u.uFlash.value=v;}
  dispose(){this.root.removeFromParent();this.B.mesh.skeleton.dispose();}
}

// the top of the bonnet: the camera on it looks over the bodywork, not through it
const hoods={};export const hoodOf=id=>hoods[id]??=(()=>{const p=data[id]?.g[0]?.[0]?.attributes.position;let m=0;if(p){const z0=p&&data[id].hi[2]*.44;for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<.35&&Math.abs(p.getZ(i)-z0)<.25)m=Math.max(m,p.getY(i));}return [(m||1)*CS+.13,(data[id]?.hi[2]||2)*.44*CS];})();
// how high the roof is above the driver's head
const roofs={};const roofOver=(D,c)=>roofs[c.id]??=(()=>{let m=0;for(const k of [0,1]){const p=D?.g[k]?.[0]?.attributes.position;if(!p)continue;for(let i=0;i<p.count;i++){if(Math.abs(p.getX(i)-c.seat[0])<.17&&Math.abs(p.getZ(i)-c.seat[2]+.28)<.26)m=Math.max(m,p.getY(i));}}return m>.7?m:1.2;})();

// ---- the whole car: root (stands on the ground) > hull (leans on its springs) > body and glass; wheels stand on their own
export function buildCar(id,color,def,o={}){ const c=carOf(id),col=color||c.c,D=data[c.id],root=new THREE.Group(),hull=new THREE.Group(),real=new THREE.Group();root.add(hull);hull.add(real);real.scale.setScalar(CS);const m=bodyMat(),gm=glassMat(),mats=[m,gm],lod=[[],[]];m.userData.u.uPaint.value.set(col);
  const car={c,id:c.id,color:col,root,hull,body:null,mats,wheels:[],spin:0,anim:[],top:D?D.hi[1]*CS:1,len:D?(D.hi[2]-D.lo[2])*CS:3.3,mat:m,lv:-1};
  if(D){ const put=(k,mat,to)=>D.g[k].map((g,l)=>{const x=new THREE.Mesh(g,mat);x.receiveShadow=!mat.transparent;x.castShadow=!mat.transparent;x.visible=l===0;to.add(x);lod[l].push(x);return x;});
    car.body=put(0,m,real)[0];for(const g of put(1,gm,real))g.renderOrder=3;
    D.w.forEach((w,i)=>{const f=i<2,s=w[0]>0?1:-1,q=new THREE.Group(),r=new THREE.Group();q.add(r);r.rotation.y=s>0?0:PI;r.scale.setScalar(CS);put(f?2:3,m,r);q.position.set(w[0]*CS,w[1]*CS,w[2]*CS);root.add(q);car.wheels.push({g:q,m:r,f,s,r:w[3]*CS,y0:w[1]*CS,x:q.position.x,z:q.position.z});}); }
  // the detailed shape close by, the light one further away
  // (layer 2 is what the wet road mirrors: always the light shape)
  car.detail=l=>{l=lod[1].length?l:0;if(l===car.lv)return;car.lv=l;for(const i of [0,1])for(const x of lod[i]){x.visible=i===l||i===1&&wx.mir;x.layers.set(0);if(i!==l)x.layers.disable(0);if(i===1&&wx.mir)x.layers.enable(2);}}; car.detail(o.far?1:0);
  if(def){const d=car.driver=new Driver(def,{});const hd=d.J.hd;let y=c.seat[1]*CS,k=.80;if(hd){const need=.755,roof=roofOver(D,c)*CS-.02,lo=y-.03;k=.96;y=Math.min(y+.17,roof-need*k);if(y<lo){y=lo;k=Math.max(.72,(roof-lo)/need);}y-=d.J.hip*k;}d.root.position.set(c.seat[0]*CS,y,(c.seat[2]-(hd?.12:0))*CS);d.root.scale.setScalar(k);hull.add(d.root);d.update(.05,{});}
  // forward: metres travelled; steer -1..1; brake 0..1
  car.pose=(dt,s)=>{ car.t=(car.t||0)+dt;const u=m.userData.u;u.uBrake.value=lerp(u.uBrake.value,s.brake||0,damp(18,dt));for(const w of car.wheels){w.a=(w.a||0)+(s.lock&&!w.f?0:(s.dist||0)/w.r);w.m.rotation.set(w.a*(w.s>0?1:-1),w.s>0?0:PI,0,'YXZ');if(w.f)w.g.rotation.y=(s.steer||0)*-.46;w.g.position.y=w.y0+(s.sus?.[w.f?(w.s<0?0:1):(w.s<0?2:3)]||0);}for(const f of car.anim)f(car.t);car.driver?.update(dt,s); };
  car.fx=(g,f)=>{for(const x of mats){x.userData.u.uGhost.value=g;x.userData.u.uFlash.value=f;}if(car.driver){car.driver.ghost=g;car.driver.flash=f;}};
  car.dispose=()=>{for(const x of mats)x.dispose();car.driver?.dispose();root.removeFromParent();}; return car; }
