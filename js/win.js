// The end of a match: the team in a row or a podium, everybody with an own emotion. The movements are recorded from people (Microsoft Rocketbox, MIT, tools/blender/emotes.cjs).
// The faces stay as they are on the photos: the body, the camera and the things in the hands do the acting.
import * as THREE from 'three';
import { scene, camera, sun, sunDir, Q, look, post, render, followSun, warm, proc, trash, governor, settle } from './gfx.js';
import { P } from './phys.js';
import { W } from './world.js';
import { V, clamp, lerp, damp, smooth, rnd, pick, grab } from './util.js';
import { Fighter } from './fighter.js';
import { sample, gait } from './people.js';
import { EMO } from './goals.js';
import { buildFood } from './models.js';
import { emit, wave, say, screen, updateFx } from './fx.js';
import { play } from './audio.js';
import { N, netFrame } from './net.js';
import { IC } from './icons.js';

const Y0=400, YUP=V(0,1,0), t1=V(), t2=V(), q1=new THREE.Quaternion(), e1=new THREE.Euler(), OUT=new Float32Array(47), $=id=>document.getElementById(id);
const C={}; let loading=null;
export const loadEmotes=()=>loading??=(async()=>{ const j=await (await grab('assets/emotes.json').catch(e=>{loading=null;throw e;})).json(); for(const k in j){const a=atob(j[k].d),u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);const q=new Int16Array(u.buffer),f=new Float32Array(q.length);for(let i=0;i<f.length;i++)f[i]=q[i]/16000;C[k]={n:j[k].n,t:j[k].t,f};} })().catch(e=>{loading=null;throw e;});

// nothing that happens on the stage is sent to the friends as an effect of the fight
const quiet=f=>{const r=W.rec;W.rec=null;try{f();}finally{W.rec=r;}};
const poof=(p,c='#fff')=>{emit({p,n:14,k:'puff',c:[c,'#fff'],v0:.8,v:3.2,s:.40,grow:.15,life:.5,drag:4,r:.25});emit({p,n:8,k:'star',c:['#ffd21e','#ff7ab8','#7fe0ff'],v0:2,v:5,up:3,g:11,s:.15,grow:.4,life:.8});};
// put an arm somewhere: elbow and hand from the shoulder; sd -1 is the right arm
const arm=(M,sd,ex,ey,ez,hx,hy,hz,k=1)=>{const n=sd<0?15:21,v=[sd*ex,ey,ez,sd*hx,hy,hz];for(let i=0;i<6;i++)M[n+i]+=(v[i]-M[n+i])*k;};
const turn=(M,n,x,y,z,k=1)=>{q1.setFromEuler(e1.set(x,y,z));M[n]=lerp(M[n],q1.x,k);M[n+1]=lerp(M[n+1],q1.y,k);M[n+2]=lerp(M[n+2],q1.z,k);M[n+3]=lerp(M[n+3],q1.w,k);};
const inHand=(A,o,s=0)=>{const l=A.f.limb[s];o.position.copy(l.loc).addScaledVector(t1.copy(l.loc).sub(l.el).normalize(),.055);};
const shell=()=>{ const half=up=>{const g=new THREE.SphereGeometry(1,40,14,0,Math.PI*2,up?0:Math.PI*.5,Math.PI*.5),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i));if(Math.abs(y)<.02)p.setY(i,((Math.round(a*40/6.2832)%2)?.11:-.09)*(1+.3*Math.sin(a*3)));}g.scale(.50,.80,.50);g.computeVertexNormals();return g;};
  const m=proc('egg','float k=smoothstep(.62,.70,fbm(p*9.));col=mix(vec3(.93,.86,.72),vec3(.62,.44,.28),k*.8);rough=.5;',{side:THREE.DoubleSide});return [half(1),half(0)].map(g=>{const x=new THREE.Mesh(g,m);x.castShadow=x.receiveShadow=true;return x;}); };

// ---- own emotions. clip: which recording; mod changes the pose; tick runs before the drawing, late after it; end cleans up
const OWN={
  king:{n:'Корона в небо',clip:'cheer2',tick(A,dt){const h=A.f.J.hats;if(!h)return;const p=(A.t%2.6)/1.35,W1=h.parent,s=W1.scale.y||1;if(p<1){h.position.y=4*.62*p*(1-p)/s;h.rotation.set(p*Math.PI*2,p*Math.PI*4,0);A.up=1;}else{h.position.y=0;h.rotation.set(0,0,0);if(A.up){A.up=0;play('ready',null,.5);emit({p:A.head(),n:9,k:'star',c:['#ffd21e','#fff0a0'],s:.12,v0:1,v:2.4,up:1.5,g:6,life:.7});}}},
    end(A){const h=A.f.J.hats;h?.position.set(0,0,0);h?.rotation.set(0,0,0);}},
  boldi:{n:'Бицепс',clip:'huff',mod(M,t,A){const p=t%5.2,a=smooth(0,.35,p)*(1-smooth(2.3,2.7,p)),b=smooth(2.5,2.9,p)*(1-smooth(4.8,5.2,p)),z=.012*Math.sin(t*38)*(a+b);
      for(const s of [-1,1]){arm(M,s,.205,.045+z,.03,.155,.215+z,.075,a);arm(M,s,.17,-.12,.10,.02,-.17+z,.235,b);}turn(M,7,.02,.20*Math.sin(t*1.7),0,a);turn(M,11,-.06,.50*Math.sin(t*1.7),.05,a);turn(M,7,.24,0,0,b);turn(M,11,-.10,0,0,b);
      if(a>.9&&A.k!==(t/5.2|0)*2){A.k=(t/5.2|0)*2;play('heavy',null,.5);for(const l of A.f.limb.slice(0,2))emit({p:A.at(l.el),n:4,k:'star',c:'#fff3c4',s:.13,v0:.6,v:1.6,up:.8,life:.55,add:1,hot:1.6});}}},
  yanig:{n:'Флаг',clip:'cheer4',start(A){const g=new THREE.Group(),pole=new THREE.Mesh(new THREE.CylinderGeometry(.011,.011,1.0,8).translate(0,.34,0),proc('pole','col=vec3(.75,.77,.80);rough=.3;metal=.9;')),w=new THREE.PlaneGeometry(.64,.42,12,6).translate(.33,.62,0),c=new Float32Array(w.attributes.position.count*3);
      for(let i=0;i<c.length/3;i++){const r=Math.floor(i/13);const k=r<2?[.9,.9,.9]:r<5?[.02,.12,.55]:[.72,.03,.04];c.set(k,i*3);}w.setAttribute('color',new THREE.BufferAttribute(c,3));const f=new THREE.Mesh(w.toNonIndexed(),proc('flag','rough=.75;',{vertexColors:true,side:THREE.DoubleSide}));{const q=f.geometry.attributes.color,y=f.geometry.attributes.uv;for(let i=0;i<q.count;i+=3){const v=(y.getY(i)+y.getY(i+1)+y.getY(i+2))/3,k=v>.667?[.88,.88,.88]:v>.333?[.02,.10,.50]:[.70,.03,.04];for(let j=0;j<3;j++)q.setXYZ(i+j,...k);}}A.fp=f.geometry.attributes.position.array.slice();f.castShadow=pole.castShadow=true;f.frustumCulled=false;g.add(pole,f);A.fl=f;A.add(g);A.it=g;},
    mod(M,t){const s=Math.sin(t*3.4);arm(M,-1,.12+.03*s,.10,.10,.10+.14*s,.30,.13);},late(A){const s=Math.sin(A.t*3.4-.5);inHand(A,A.it);A.it.rotation.set(.12,.25*s,.50*s);const p=A.fl.geometry.attributes.position,b=A.fp;for(let i=0;i<p.count;i++){const x=b[i*3];p.array[i*3+2]=Math.sin(x*9-A.t*9)*.055*(x/.64)+x*.18*Math.cos(A.t*3.4);p.array[i*3+1]=b[i*3+1]-.05*x*x*2+.02*Math.sin(x*7-A.t*8)*x;}p.needsUpdate=true;}},
  slender:{n:'Со спины',clip:'sad2',tick(A,dt){ if(!A.my&&!(A.hid>.21))A.f.yaw=A.s0?Math.PI:0;const T=5.6,p=A.t%T,o=A.mate(),s=p>1.1&&p<4.4?1:0;if(s!==A.s0){A.s0=s;A.hid=.42;const q=A.f.cp.clone();emit({p:q,n:12,k:'smoke',c:['#15161c','#2a2c36'],s:.5,grow:1.8,life:.7,al:.7,v:1.1,r:.3});play('ghost',null,.5);}
      A.hid=Math.max(0,(A.hid||0)-dt);A.f.ghost=A.hid>0?.1:0;if(A.hid<=.21){if(s&&o)A.put(o.x+(A.x>o.x?.20:-.20),o.z-.36);else if(s)A.put(A.x0-.55,A.z0-.3);else A.put(A.x0,A.z0);} },
    mod(M,t,A){const k=A.mate()?smooth(1.6,2.1,t%5.6)*(1-smooth(4.0,4.3,t%5.6)):0,z=.02*Math.sin(t*5);arm(M,-1,.12,.02,.14,.13,.12+z,.30,k);arm(M,1,.12,.02,.14,.13,.12-z,.30,k);turn(M,11,.10,0,.30*Math.sin(t*1.4),k);},end(A){A.f.ghost=0;if(!A.my)A.f.yaw=0;A.put(A.x0,A.z0);}},
  riad:{n:'Из яйца',clip:'silly',start(A){A.eg=shell();const g=new THREE.Group();g.add(...A.eg);A.add(g,true);A.it=g;A.et=0;A.br=0;A.f.root.visible=false;},
    tick(A,dt){A.et+=dt;const g=A.it,e=A.et,[a,b]=A.eg;if(e<1.5){const k=e/1.5;g.position.set(Math.sin(e*46)*.018*k,.74,0);g.rotation.z=Math.sin(e*13)*.13*k;if(Math.random()<dt*7*k)play('wood',null,.35);}
      else if(!A.br){A.br=1;A.t=0;A.f.root.visible=true;g.rotation.z=0;play('pop');play('wood');emit({p:A.head(),n:22,k:'puff',c:['#efe0bf','#fff'],v0:1.5,v:5,up:1,g:8,s:.16,grow:.4,life:.8});}
      else if(e<3){const k=e-1.5;a.position.set(-.5*k,2.6*k-3.6*k*k,-.9*k);a.rotation.set(-2.2*k,0,2.4*k);b.position.set(0,-.05*k,-.16*k);b.scale.setScalar(Math.max(.001,1-smooth(.7,1.3,k)));a.scale.copy(b.scale);}else g.visible=false;},end(A){A.f.root.visible=true;}},
  voin:{n:'Перекус',clip:'laugh',start(A){const g=buildFood();g.scale?.setScalar(.56);const h=new THREE.Group();h.add(g);A.add(h);A.it=h;A.bi=0;},
    mod(M,t,A){const T=t%6.4,k=T<4?1:1-smooth(4,4.4,T)+smooth(6,6.4,T),b=.5-.5*Math.cos(clamp(T/4)*Math.PI*6),e=smooth(.35,.8,b);A.ea=T<4?e:0;for(let j=0;j<7;j++)M[j]*=1-k*.8;arm(M,-1,.10,lerp(-.19,-.10,e),lerp(.06,.12,e),lerp(.0,-.085,e),lerp(-.16,.135,e),lerp(.24,.215,e),k);arm(M,1,.12,-.17,-.02,.05,-.20,.17,k);turn(M,7,.06*e,0,0,k);turn(M,11,.12*e+.05*Math.sin(t*16)*(1-e),0,0,k);},
    late(A){inHand(A,A.it);A.it.rotation.set(-.35-.55*(A.ea||0),0,.25);A.it.position.y+=.03;const on=A.ea>.9;if(on&&!A.on)emit({p:A.head().add(t2.set(0,-.05,.16)),n:6,k:'puff',c:['#8a4a22','#4f9a34','#f3ead8'],s:.05,v0:.3,v:1.1,g:7,life:.6,grow:.8});A.on=on;}},
  rayon:{n:'На кортах',clip:'squat2',tick(A,dt){if(Math.random()<dt*2.2)emit({p:A.head().add(t2.set(0,-.06,.16)),n:2,k:'drop',c:['#20222a','#3a3c46'],s:.045,v0:.2,v:.6,up:1.2,d:V(rnd(-.4,.4),.2,1.3),g:7,life:.8,grow:1});}},
  // he ran and danced like this between the desks
  jet:{n:'Забег по классу',clip:'cool',mod(M,t,A){const w=t*9.4,s=Math.sin(w),k=smooth(0,.4,t);M[1]+=.022*Math.abs(Math.cos(w))*k;for(const d of [-1,1])arm(M,d,.17,-.17,-.06+.10*s*d,.10,-.10+.10*s*d,.17+.10*s*d,k*.9);turn(M,7,.05,.22*s,.05*Math.sin(w/2),k*.8);turn(M,11,.03,-.12*s,.10*Math.sin(w/2),k*.7);},tick(A,dt){const n=A.t*9.4/Math.PI|0;if(n!==A.k){A.k=n;if(n%2)play('step',null,.9);if(n%8===7)emit({p:A.head().add(t2.set(0,.15,0)),n:5,k:'star',c:['#38b6ff','#fff'],s:.12,v0:.6,v:1.8,up:1.4,g:4,life:.6});}}},
  eger:{n:'Букет',clip:'cool',start(A){const g=new THREE.Group(),F=['#ff8fc0','#ffc2dc','#fff0f6','#ff6fa8','#ffd9e8'];const wrap=new THREE.Mesh(new THREE.ConeGeometry(.115,.27,14,1,true).rotateX(Math.PI).translate(0,.02,0),proc('paper','col=vec3(.93,.60,.66)*(.80+.3*vn(p*22.));rough=.7;',{side:THREE.DoubleSide}));g.add(wrap);const ball=(r,q,x,y,z)=>{const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),new THREE.MeshStandardMaterial({color:q,roughness:.8,flatShading:true}));m.position.set(x,y,z);g.add(m);};
      for(let i=0;i<11;i++){const a=i*2.4,r=.026*Math.sqrt(i);ball(.040+.008*(i%3),F[i%5],Math.cos(a)*r,.175+.02*(i%2)-r*.35,Math.sin(a)*r);}for(let i=0;i<6;i++){const a=i*1.05;ball(.026,'#4f9a3a',Math.cos(a)*.112,.145,Math.sin(a)*.112);}A.add(g);A.it=g;},
    mod(M,t){const p=t%4.4,u=smooth(.2,.7,p)*(1-smooth(1.7,2.1,p)),v=smooth(2.1,2.6,p)*(1-smooth(3.8,4.3,p)),z=.012*Math.sin(t*3);for(const d of [-1,1])arm(M,d,.16,-.17,.06,.035,-.12+.09*u+z,.235,1);arm(M,-1,.17,.12,.12,.10,.33+z,.20,v);arm(M,1,.19,-.16,-.02,.09,-.24,.07,v);turn(M,11,.30*u-.10*v,0,.08*Math.sin(t*1.5),Math.max(u,v));},
    late(A){inHand(A,A.it);A.it.rotation.set(.22,0,.05);A.it.position.y+=.05;},tick(A,dt){const p=A.t%4.4;if(p>2.7&&p<3.8&&Math.random()<dt*16)emit({p:A.it?A.at(A.it.position).add(t2.set(0,.2,0)):A.head(),k:'puff',c:['#ff8fc0','#ffc2dc','#fff0f6'],s:.05,v0:.3,v:1.1,up:1,g:2.2,life:1.3,grow:1});}},
  anime:{n:'Полная сила',clip:'huff',tick(A,dt){const p=A.t%4.6,k=smooth(.2,1.9,p)*(p<2?1:0);if(k>0&&Math.random()<dt*46*k)emit({p:A.foot().add(t2.set(rnd(-.35,.35),.05,rnd(-.3,.3))),k:'streak',c:['#7fe0ff','#ffe14a'],s:.34,up:3.4,life:.45,grow:.3,spin:0,add:1,hot:1.5,al:.8});if(p>=2&&A.k!==(A.t/4.6|0)){A.k=A.t/4.6|0;wave(A.foot(),{r:2.1,c:'#7fe0ff',life:.55,y:Y0});emit({p:A.chest(),n:22,k:'spark',c:['#7fe0ff','#fff','#ffe14a'],s:.15,v0:3,v:7,add:1,hot:2,life:.5});play('flash',null,.7);if(A.S)A.S.kick=.10;}},
    mod(M,t){const p=t%4.6,a=smooth(.1,.5,p)*(1-smooth(1.95,2.05,p)),b=smooth(1.95,2.1,p)*(1-smooth(4.1,4.6,p)),z=.014*Math.sin(t*52)*a;for(const s of [-1,1])arm(M,s,.16,-.13+z,-.05,.13,-.20+z,.13,a);M[1]-=.05*a;turn(M,7,.16,0,0,a);turn(M,11,.10,0,0,a);arm(M,-1,.07,.19,.05,.07,.385,.06,b);arm(M,1,.19,-.10,.02,.05,-.21,.06,b);turn(M,7,-.08,-.12,.04,b);turn(M,11,-.16,0,0,b);}},
};
// what everybody can do; the order is the one the friends' computers know
const ANY=[null,{n:'Танец',clip:['cool','dance','wild','silly'],w:0},{n:'Смех',clip:['laugh'],w:'ХА-ХА!',s:'yelp'},{n:'Хлопать',clip:['clap'],w:'БРАВО!'},{n:'Грусть',clip:['sad1','sad2','face'],w:'ЭХ…'}],
  HAPPY=['cheer1','cheer2','cheer3','cheer4','cheer5','clap','cool','dance'],SADLY={king:'face',riad:'sad1',voin:'sad1',rayon:'squat',yanig:'sad2',anime:'huff',boldi:'angry',slender:'sad2',jet:'sad1',eger:'sad2'};
export const ownName=id=>OWN[id]?.n;

class Actor{
  constructor(o,S){ this.o=o;this.S=S||null;this.t=0;this.last=new Float32Array(47);this.from=new Float32Array(47);this.bl=1;
    if(o.f){this.f=o.f;this.my=false;}else{const f=this.f=new Fighter(o.def,0,V(0,Y0,0),{tag:false,variant:o.v||0});this.my=true;const i=W.fighters.indexOf(f);if(i>=0)W.fighters.splice(i,1);P.world.removeRigidBody(f.b);f.b=null;f.gr=true;f.prot=0;f.isPlayer=false;}
    this.f.clip=T=>this.pose(T);this.drop=0;this.fall=0; }
  put(x,z,y=this.y){this.x=x;this.z=z;this.y=y;const f=this.f;if(this.my){f.gy=y;f.cp.set(x,y+.6*f.size+this.drop,z);f.pp.copy(f.cp);}return this;}
  home(x,y,z,yaw=0){this.x0=x;this.z0=z;this.yaw=yaw;this.f.yaw=yaw;this.f.cq.setFromAxisAngle(YUP,yaw);this.f.pq.copy(this.f.cq);return this.put(x,z,y);}
  add(g,still){(still?this.still??=this.hold():this.f.rig).add(g);}
  hold(){const g=new THREE.Group();g.position.set(this.my?this.x:this.f.cp.x,this.my?this.y:this.f.cp.y-.6*this.f.size,this.my?this.z:this.f.cp.z);scene.add(g);return g;}
  at(v){return this.f.rig.localToWorld(v.clone());}
  head(){return this.f.cp.clone().setY(this.f.cp.y+.62*this.f.size);} chest(){return this.f.cp.clone().setY(this.f.cp.y+.2);} foot(){return this.f.cp.clone().setY(this.f.cp.y-.58*this.f.size);}
  mate(){const L=(this.S?.A||[]).filter(a=>a!==this&&!a.o.foe);return L.sort((a,b)=>Math.hypot(a.x-this.x0,a.z-this.z0)-Math.hypot(b.x-this.x0,b.z-this.z0))[0];}
  stop(){ const e=this.e;this.e=null;e?.end?.(this);if(this.it){trash(this.it);this.it.removeFromParent();this.it=null;}if(this.still){trash(this.still);this.still.removeFromParent();this.still=null;} }
  // e: an own emotion, or the name of a recording
  play(e,sp=1){ this.stop();const E=typeof e==='string'?{clip:e}:e;this.from.set(this.last);this.bl=this.c?0:1;this.e=E;this.c=C[E.clip];this.t=0;this.k=this.s0=undefined;this.sp=sp;this.n=0;E.start?.(this);return this; }
  own(){const e=this.o.def.emo;if(e&&C[e])return this.play(e);return this.play(OWN[this.o.def.id]||pick(HAPPY));}
  // one of the five buttons
  any(i){ if(!i)this.own();else{const a=ANY[i];this.play(pick(a.clip));if(a.w)say(a.w,this.head().setY(this.head().y+.45),'#ffd21e',.8);}this.busy=i?6:9; }
  pose(T=0){ const M=OUT;sample(this.c,this.t*this.sp/this.c.t+(this.ph||0),M);this.e.mod?.(M,this.t,this);if(this.bl<1){const k=smooth(0,1,this.bl);for(let j=0;j<47;j++)M[j]=this.from[j]+(M[j]-this.from[j])*k;}this.last.set(M);/* the end of an emotion: softly back to standing */if(this.fade<1){const g=gait(0,0,T),k=smooth(0,1,this.fade);for(let j=0;j<47;j++)M[j]=g[j]+(M[j]-g[j])*k;}return M; }
  tick(dt){ this.t+=dt;this.bl=Math.min(1,this.bl+dt/.38);this.e?.tick?.(this,dt);
    if(this.fall>0){this.fv=(this.fv||0)+16*dt;this.drop=Math.max(0,this.drop-this.fv*dt);if(this.drop===0){this.fall=0;this.f.sqv-=4;play('land');emit({p:this.foot(),n:7,k:'smoke',c:'#cbbfae',v0:.6,v:2.4,flat:1,s:.34,grow:2.2,life:.5,al:.45,drag:3});}this.put(this.x,this.z);}
    if(this.my)this.f.draw(1,dt); if(this.e?.late)this.e.late(this,dt); }
  dispose(){this.stop();this.f.clip=null;if(this.my)this.f.dispose();}
}

// ---- in the menu: the chosen fighter shows his emotion
let solo=null; export async function showEmote(f,clip){ await loadEmotes();if(f.gone)return;stopEmote();const A=solo=new Actor({def:f.def,f});A.home0=1;A.x0=f.cp.x;A.z0=f.cp.z;A.x=A.x0;A.z=A.z0;A.y=f.cp.y-.6;clip&&C[clip]?A.play(clip):A.own();A.left=f.def.id==='riad'?8.5:7; }
export function stopEmote(){ if(!solo)return;const s=solo;solo=null;s.dispose(); }
// left alone in the menu he does something by himself from time to time
let bored=7; function idleMove(dt){ const f=W.pl;if(!f?.can||W.fighters.length!==1||Math.abs(f.yaw)>.6||f.move.lengthSq()>0||document.getElementById('menu').hidden||document.getElementById('tabHero').hidden){bored=Math.max(bored,4);return;}if((bored-=dt)>0)return;bored=rnd(10,16);showEmote(f,pick(['cheer2','cool','clap','laugh','huff','dance','cheer5'])).then(()=>{if(solo?.f===f)solo.left=rnd(3.2,4.6);}).catch(()=>{}); }
export function tickEmote(dt){ if(!solo){idleMove(dt);return;}if(solo.f.gone||(solo.left-=dt)<0){stopEmote();return;}solo.fade=clamp(solo.left/.45);solo.tick(dt); }

// ---- the stage
const wall=(win)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(12,12,15,48,1,true,Math.PI*.5,Math.PI).translate(0,5,0),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:0},a:{value:new THREE.Color(win?'#ffb21a':'#24384e')},b:{value:new THREE.Color(win?'#e8761a':'#1a2a3d')},k:{value:win?1:.8}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 v;uniform float t,k;uniform vec3 a,b;void main(){vec2 p=vec2(atan(v.x,-v.z)*12.,v.y-1.1);float r=length(p),g=atan(p.y,p.x);float s=sin(g*14.+t*.22);float w=fwidth(s)+.02;vec3 c=mix(b,a,smoothstep(-w,w,s)*smoothstep(.4,3.,r)+(1.-smoothstep(.0,3.4,r)));vec2 q=fract(vec2(p.x+p.y,p.x-p.y)*1.15)-.5;float d=smoothstep(3.,13.,r);c=mix(c,vec3(.012,.014,.020),smoothstep(d*.62+.03,d*.62-.03,length(q))*step(.02,d));c=mix(c,vec3(.012,.014,.020),smoothstep(7.,15.,r));gl_FragColor=vec4(c*k,1.);}'}));m.frustumCulled=false;m.renderOrder=-1;return m; };
const digit=n=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.font='900 128px "Sofia Sans Extra Condensed",Rubik,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#ffc917';x.fillText(n,64,70);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
const POD=[[0,.62,.05],[-1.12,.40,.10],[1.12,.26,.10]], FOOT=[[0,.9],[-1.05,.35],[1.05,.35],[-2.0,-.05],[2.0,-.05],[-2.9,-.40],[2.9,-.40]];
class Paper{ constructor(n){ this.n=n;this.m=new THREE.InstancedMesh(new THREE.PlaneGeometry(.052,.085),new THREE.MeshBasicMaterial({side:THREE.DoubleSide,fog:false}),n);this.m.frustumCulled=false;this.d=[];const c=new THREE.Color(),L=['#ffc917','#ff5a1c','#21c7a8','#f3efe5','#e8427c','#3f8cff'];for(let i=0;i<n;i++){this.d.push([rnd(-4.2,4.2),rnd(2.5,9),rnd(-2.4,2.0),rnd(.55,1.05),rnd(6),rnd(2,6)]);this.m.setColorAt(i,c.set(L[i%6]).multiplyScalar(.9));}this.o=new THREE.Object3D(); }
  tick(dt,t){ const o=this.o;this.d.forEach((d,i)=>{d[1]-=d[3]*dt;if(d[1]<.01){if(t<9){d[1]+=6.5;d[0]=rnd(-4.2,4.2);}else d[1]=.01;}const lie=d[1]<=.012;o.position.set(d[0]+(lie?0:Math.sin(t*1.3+d[4])*.25),Y0+d[1],d[2]);if(lie)o.rotation.set(-Math.PI/2,0,d[4]);else o.rotation.set(t*d[5]+d[4],d[4],t*d[5]*.6);o.updateMatrix();this.m.setMatrixAt(i,o.matrix);});this.m.instanceMatrix.needsUpdate=true; } }

let S=null; export const showOn=()=>!!S;
// spec: {win, list:[{def,name,note,me,id,best,place}], foes:[{def,v}], podium, title, tag, car:()=>root, more:()=>[late people], idle:(dt)=>keep the race going}
export async function openShow(spec,M){ await loadEmotes();closeShow();const s=S={spec,M,A:[],t:0,kick:0,on:false,sheet:0,root:new THREE.Group(),skip:null},root=s.root,frame=()=>new Promise(r=>{requestAnimationFrame(r);setTimeout(r,120);}),dead=()=>S!==s;
  const fl=new THREE.Mesh(new THREE.CircleGeometry(13,64).rotateX(-Math.PI/2),proc('showfloor','float r=length(p.xz);col=mix(vec3(.034,.036,.043),vec3(.014,.015,.019),smoothstep(1.,7.,r));col*=.9+.2*fbm(p*2.);float l=1.-smoothstep(.030,.045,abs(r-uR));col=mix(col,uC,l*.9);rough=mix(.42,.6,l);glow=uC*.10*exp(-r*.35);',{},{uR:{value:spec.podium?2.35:3.6},uC:{value:new THREE.Color(spec.win?'#ffb70f':'#3d6f94')}}));fl.receiveShadow=true;root.add(fl);s.wall=wall(spec.win);root.add(s.wall);root.position.y=Y0;
  if(spec.podium)for(const [i,[x,h,z]] of POD.entries()){const b=new THREE.Mesh(new THREE.BoxGeometry(1.06,h,1.0).translate(x,h/2,z),proc('podium','float e=smoothstep(.02,.0,abs(p.y-uH+.02));col=mix(vec3(.070,.074,.086),vec3(1.,.55,.02),e*step(.5,1.-abs(n.y)));col*=.92+.16*fbm(p*6.);rough=.38;',{},{uH:{value:h}}));b.castShadow=b.receiveShadow=true;root.add(b);const d=new THREE.Mesh(new THREE.PlaneGeometry(.36,.36).scale(h>.3?1:.62,h>.3?1:.62,1).translate(x,h*.48,z+.503),new THREE.MeshBasicMaterial({map:digit(i+1),transparent:true,fog:false}));root.add(d);}
  if(spec.win){s.paper=new Paper(Q.level==='low'?90:170);scene.add(s.paper.m);}
  scene.add(root);let slot=0;s.place=(o,fallen)=>{const A=new Actor(o,s);let x,y=Y0,z,yaw=0;if(o.foe){const i=s.A.filter(a=>a.o.foe).length;x=(i%2?1:-1)*(1.75+(i>>1)*.9);z=-2.0;yaw=x>0?-.35:.35;}else if(spec.podium){const p=o.place;if(p>=1&&p<=3){[x,y,z]=POD[p-1];y+=Y0;}else{x=spec.solo?0:-2.15;z=spec.solo?.2:.45;yaw=spec.solo?0:.35;}}else{[x,z]=FOOT[slot++];yaw=-x*.07;}
    A.home(x,y,z,yaw);A.ph=o.foe?rnd():0;if(fallen){A.drop=2.2;A.fall=1;A.put(x,z);}const id=o.def.id;if(o.foe)A.play(spec.win?pick(['sad1','sad2','huff']):pick(['cheer4','cheer1','laugh']));else if(!spec.win&&!o.glad||o.sad)A.play(SADLY[id]||'sad1');else A.play(pick(['cheer1','cheer4','cheer5']));A.next=o.best||o.place===1||spec.list.length===1?.6:rnd(1.4,3.4);s.A.push(A);s.label(A);return A;};
  // names under the feet and the buttons
  const L=s.dom=document.createElement('section');L.id='win';L.className=spec.win?'w':'l';L.innerHTML=`<h2><span></span></h2><div class="wn"></div><div class="we" role="group" aria-label="Эмоции"></div>`;L.querySelector('h2 span').textContent=spec.title;const I5=[IC.w_own,IC.w_dance,IC.w_laugh,IC.w_clap,IC.w_sad];const me=spec.list.find(o=>o.me);
  if(me)L.querySelector('.we').append(...I5.map((g,i)=>{const b=document.createElement('button');b.innerHTML=`${g}<span></span>`;b.lastChild.textContent=i?ANY[i].n:EMO.find(e=>e[0]===me.def.emo)?.[1]||ownName(me.def.id)||'Своя';b.onclick=()=>{const A=s.A.find(a=>a.o.me);if(!A||performance.now()-(s.lt||0)<500)return;s.lt=performance.now();quiet(()=>A.any(i));if(N.on)spec.tell?.(i);};return b;}));
  s.label=A=>{const o=A.o;if(o.foe)return;const d=A.el=document.createElement('div');d.className=(o.best||o.place===1?'b':'')+(o.me?' mine':'');const b=document.createElement('b'),t=document.createElement('small');b.textContent=o.name||o.def.name;t.textContent=o.note||'';if(o.note)d.append(t);d.append(b);L.querySelector('.wn').append(d);};
  for(const o of [...spec.list,...(spec.foes||[]).map(f=>({...f,foe:1}))]){quiet(()=>s.place(o));await frame();if(dead())return null;}
  if(spec.car){try{const c=await spec.car();if(dead()){return null;}if(c){c.position.set(1.15,Y0,-2.35);c.rotation.y=.72;scene.add(c);s.car=c;}}catch(e){console.warn(e);}}
  await warm(root);if(s.car)await warm(s.car);if(dead())return null;
  s.go=()=>{ if(dead())return;screen.white=1;for(const c of [...scene.children])if(!c.isLight&&c!==sun.target&&!c.userData.keep&&c!==root&&c!==s.paper?.m&&c!==s.car&&!s.A.some(a=>a.f.root===c||a.still===c))c.visible=false;
    // the same light everywhere, whatever the weather was on the map
    sunDir.set(-.42,.72,.62).normalize();sun.color.set(spec.win?'#fff0d8':'#c9dcf5');sun.intensity=spec.win?3.0:2.1;const sh=scene.children.find(c=>c.isLightProbe),e=sh?sh.sh.coefficients[0]:null,a=e?(e.x*.3+e.y*.59+e.z*.11)*.2821:.5,k=clamp((spec.win?.62:.42)/Math.max(.02,a),.3,9);if(sh)sh.intensity=k;scene.environmentIntensity=k;
    if(scene.fog){scene.fog.near=60;scene.fog.far=400;}look({bloom:.30,threshold:1.3,sat:spec.win?1.12:.86,scatK:0,lift:[-.004,0,.008],gain:spec.win?[1.03,1.0,.96]:[.95,1,1.07]});settle(4);document.body.append(L);s.on=true;s.t=0;M.show=tick;if(spec.win)play('win',null,.7); };
  return s; }
// somebody on another computer pressed a button
export function netEmote(id,i){ const s=S,A=s?.on&&s.A.find(a=>a.o.id===id&&!a.o.me);if(A)quiet(()=>A.any(clamp(i|0,0,4))); }
export function closeShow(){ const s=S;S=null;if(!s)return;if(s.M.show===tick)s.M.show=null;s.dom?.remove();for(const a of s.A)a.dispose();for(const o of [s.root,s.paper?.m,s.car])if(o){trash(o);o.removeFromParent();} }
// where the result window starts, so that nobody stands behind it
export function besideSheet(el){ if(S)S.sheet=el; }

const cam={p:V(),k:0,l:0,r:0,t:0,b:0};
function tick(raw,vis=true){ const s=S;if(!s?.on)return;const sp=s.spec,dt=Math.min(raw,.05),first=s.t===0;s.t+=dt;
  if(sp.idle)quiet(()=>sp.idle(raw));else{updateFx(dt);if(s.M.net)netFrame();}
  if(S!==s)return; // a friend has started the next match
  // the race goes on out of sight and has just moved the camera: bring it back before anybody is measured by the distance to it
  camera.up.set(0,1,0);camera.position.set(0,Y0+1.2,6);
  quiet(()=>{ if(sp.more)for(const o of sp.more())if(!s.A.some(a=>a.o.key===o.key||a.o.place===o.place)){const A=s.place(o,true);poof(A.head());}
    for(const A of s.A){A.tick(dt);if(A.o.foe)continue;A.busy=Math.max(0,(A.busy||0)-dt);A.next-=dt;if(A.next<=0&&!A.busy){A.n2=(A.n2||0)+1;if(!sp.win&&!A.o.glad||A.o.sad){A.play(A.n2%2?pick(['sad1','sad2','face']):SADLY[A.o.def.id]||'sad1');A.next=rnd(6,9);}else if(A.n2%2){A.own();A.next=OWN[A.o.def.id]?rnd(8.5,10.5):6;}else{A.play(pick(HAPPY));A.next=rnd(4,6);}}} });
  s.wall.material.uniforms.t.value=s.t;s.paper?.tick(dt,s.t);s.kick*=Math.exp(-dt*7);
  // the camera: close to the best one, then back until everybody fits into the free part of the screen
  const Wd=innerWidth,H=innerHeight,q=s.sheet?.isConnected?s.sheet.getBoundingClientRect():null,side=q&&q.left>Wd*.3,R={l:12,t:s.dom.firstChild.getBoundingClientRect().bottom+4,r:side?q.left-8:Wd-12,b:(q&&!side?q.top:H)-(s.dom.lastChild.offsetHeight+(H<560?76:84)+(sp.podium?24:0)+(s.pad||0))};
  // the names never lie on the buttons: when they do, the camera goes back a little
  if(s.t>2.4&&Wd>H&&s.dom.lastChild.firstChild&&(s.pk=(s.pk||0)+1)%8===0){const y=s.dom.lastChild.getBoundingClientRect().top-3,o=Math.max(...s.A.filter(a=>a.el).map(a=>a.el.getBoundingClientRect().bottom))-y;if(o>0||o<-14&&s.pad>0)s.pad=clamp((s.pad||0)+clamp(o,-6,14)*.6,0,130);}
  const L=s.A.filter(a=>!a.o.foe),x0=Math.min(...L.map(a=>a.x0),sp.podium&&!sp.solo?-1.12:0)-.62,x1=Math.max(...L.map(a=>a.x0),sp.podium&&!sp.solo?1.12:0)+.62,h=sp.podium&&!sp.solo?2.42:1.85,F=30,T=Math.tan(F*Math.PI/360),ppu=Math.max(28,Math.min((R.r-R.l)*.97/(x1-x0),Math.max(60,R.b-R.t)/h)),D=H/2/T/ppu+.35,k=smooth(.15,2.3,s.t),bx=L.find(a=>a.o.best||a.o.place===1)||L[0],by=(bx?.y??Y0)-Y0;
  for(const n of 'lrtb')cam[n]=first?R[n]:lerp(cam[n],R[n],damp(5,dt));cam.D=first?D:lerp(cam.D,D,damp(4,dt));const cx=lerp(bx?.x0||0,(x0+x1)/2,k),cy=lerp(by+1.05,h/2,k),dd=lerp(2.7,cam.D,k),an=Math.sin(s.t*.35)*.07+(1-k)*.55;
  if(camera.fov!==F){camera.fov=F;camera.updateProjectionMatrix();}camera.position.set(cx+Math.sin(an)*dd,Y0+cy+lerp(-.35,.22,k),Math.cos(an)*dd+(1-k)*.6);camera.lookAt(cx,Y0+cy,0);camera.rotateY(Math.atan(((cam.l+cam.r)/2-Wd/2)/(H/2)*T)*k);camera.rotateX(-Math.atan((H/2-(cam.t+cam.b)/2)/(H/2)*T)*k);if(s.kick>.002){camera.position.x+=rnd(-1,1)*s.kick*.3;camera.position.y+=rnd(-1,1)*s.kick*.3;}camera.updateMatrixWorld();
  followSun(t1.set(0,Y0,0));post.fin.rain.value=0;
  const wd=(cam.r-cam.l)/Math.max(1,L.length);for(const A of s.A){if(!A.el)continue;t1.set(A.x0,A.y-(sp.podium&&A.o.place<=3?0:.02),A.z0+.12);if(sp.podium&&A.o.place<=3)t1.y=Y0-.05,t1.z=.75;t1.project(camera);A.el.style.transform=`translate(-50%,0) translate(${((t1.x+1)/2*Wd).toFixed(1)}px,${((1-t1.y)/2*H+4).toFixed(1)}px)`;A.el.style.maxWidth=Math.max(52,wd*.94).toFixed(0)+'px';}
  s.dom.style.setProperty('--r',Math.round(Wd-cam.r)+'px');s.M.ui.white?.();if(vis){governor(raw);render();} }
