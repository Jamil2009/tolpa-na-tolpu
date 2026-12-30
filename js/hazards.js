// What the map itself throws at the crowd: falling pots, geysers, meteors, lightning, live floors, wind. Plus flying splinters.
import * as THREE from 'three';
import { scene } from './gfx.js';
import { cast, G } from './phys.js';
import { W } from './world.js';
import { V, rnd, pick, clamp } from './util.js';
import { emit, FX, wave, say, shake, screen, flashLight } from './fx.js';
import { play } from './audio.js';
import { tracer } from './abilities.js';

const t1=V(),DN={x:0,y:-1,z:0};
// ---- splinters: one instanced box, simple flight, one ray for the floor
const MAXD=90,O3=new THREE.Object3D(),cc=new THREE.Color();let dI=null;const D=[];
const debris=()=>{ if(dI)return dI;dI=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.8}),MAXD);dI.castShadow=true;dI.frustumCulled=false;dI.count=0;for(let i=0;i<MAXD;i++)dI.setColorAt(i,cc.set('#fff'));scene.add(dI);return dI; };
export function shatter(p,o={}){ debris();const h=cast({x:p.x,y:p.y+.2,z:p.z},DN,8),fy=h?p.y+.2-h.timeOfImpact:-99;for(let i=0;i<(o.n||8);i++){if(D.length>=MAXD)D.shift();const s=o.s||[.5,.05,.14];D.push({x:p.x+rnd(-.3,.3),y:p.y+rnd(-.2,.3),z:p.z+rnd(-.3,.3),vx:rnd(-1,1)*(o.v||4)+(o.d?o.d.x*4:0),vy:rnd(2,(o.v||4)*1.6),vz:rnd(-1,1)*(o.v||4)+(o.d?o.d.z*4:0),a:rnd(6),b:rnd(6),wa:rnd(-12,12),wb:rnd(-12,12),s:[s[0]*rnd(.6,1.3),s[1]*rnd(.8,1.3),s[2]*rnd(.7,1.3)],c:pick(o.c||['#a87848']),t:0,L:rnd(1.6,2.8),fy});} }
function tickDebris(dt){ if(!dI)return;let n=0;for(let i=D.length-1;i>=0;i--){const d=D[i];d.t+=dt;if(d.t>d.L){D.splice(i,1);continue;}d.vy-=22*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.a+=d.wa*dt;d.b+=d.wb*dt;if(d.y<d.fy+.05&&d.vy<0){d.y=d.fy+.05;d.vy*=-.32;d.vx*=.6;d.vz*=.6;d.wa*=.4;d.wb*=.4;if(Math.abs(d.vy)<.8){d.vy=0;d.wa=d.wb=0;d.a=Math.round(d.a/Math.PI)*Math.PI;}}}
  for(const d of D){const k=clamp((d.L-d.t)*4);O3.position.set(d.x,d.y,d.z);O3.rotation.set(d.a,d.b,0);O3.scale.set(d.s[0]*k,d.s[1]*k,d.s[2]*k);O3.updateMatrix();dI.setMatrixAt(n,O3.matrix);dI.setColorAt(n++,cc.set(d.c));}dI.count=n;if(n){dI.instanceMatrix.needsUpdate=true;dI.instanceColor.needsUpdate=true;} }

// ---- the warning circle on the ground
const rings=[];function ring(){ let r=rings.find(r=>!r.visible);if(r)return r;r=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,uniforms:{k:{value:0},c:{value:new THREE.Color()}},vertexShader:'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform float k;uniform vec3 c;void main(){float r=length(u);if(r>1.)discard;float e=smoothstep(.90,.93,r),f=step(r,k)*.38+.13,b=.75+.25*sin(k*60.);gl_FragColor=vec4(mix(c,vec3(1.),e*.35),max(e*b,f*(.6+.4*r)));}'}));r.rotation.x=-Math.PI/2;r.renderOrder=3;scene.add(r);rings.push(r);return r; }
const geo={},mat={};const G1=(k,f)=>geo[k]??=f(),M1=(k,o)=>mat[k]??=new THREE.MeshStandardMaterial(o);
const mk=(...p)=>{const g=new THREE.Group();for(const [q,m,x,y,z] of p){const o=new THREE.Mesh(q,m);o.position.set(x||0,y||0,z||0);o.castShadow=true;g.add(o);}return g;};
const THING=[
  ()=>mk([G1('pot',()=>new THREE.CylinderGeometry(.34,.23,.44,18)),M1('clay',{color:'#c4623a',roughness:.85})],[G1('rim',()=>new THREE.TorusGeometry(.33,.05,8,20).rotateX(Math.PI/2)),M1('clay'),0,.21],[G1('bush',()=>new THREE.IcosahedronGeometry(.36,2)),M1('leaf',{color:'#3f8f34',roughness:.9}),0,.48],[G1('bud',()=>new THREE.IcosahedronGeometry(.11,1)),M1('bud',{color:'#ff4f86',roughness:.6}),.16,.76,.1],[G1('bud'),M1('bud'),-.18,.70,.12]),
  ()=>mk([G1('tv',()=>new THREE.BoxGeometry(.95,.72,.62)),M1('tvb',{color:'#6a4a32',roughness:.6})],[G1('scr',()=>new THREE.BoxGeometry(.62,.52,.04)),M1('scr',{color:'#16222a',roughness:.08,metalness:.4,emissive:'#4a7a8a',emissiveIntensity:.35}),-.10,0,.31],[G1('knob',()=>new THREE.CylinderGeometry(.05,.05,.06,12).rotateX(Math.PI/2)),M1('knob',{color:'#d8d0c0'}),.34,.16,.33],[G1('knob'),M1('knob'),.34,0,.33]),
  ()=>mk([G1('wm',()=>new THREE.BoxGeometry(1.05,1.3,1.0)),M1('wmb',{color:'#eef0f2',roughness:.35})],[G1('door',()=>new THREE.TorusGeometry(.32,.07,12,28)),M1('chr',{color:'#b8c0c8',metalness:.8,roughness:.25}),0,-.08,.51],[G1('glass',()=>new THREE.CircleGeometry(.30,28)),M1('scr'),0,-.08,.515],[G1('pan',()=>new THREE.BoxGeometry(.95,.18,.03)),M1('pan',{color:'#5a7aa0',roughness:.5}),0,.48,.51]),
];
const L=[];W.strikes=L;
const KIND={
  pot:{c:'#ff5a3a',make:v=>{const g=THING[v]();if(v===2)g.scale.setScalar(1.2);return g;},fall(s,q){const k=clamp((q-(s.T-.8))/.8);s.m.visible=k>0;s.m.position.set(s.p.x,s.p.y+.3+12*(1-k*k),s.p.z);s.m.rotation.set(k*2.4,s.sd,k*1.3);},
    boom(s){const v=s.v,p=s.p.clone().setY(s.p.y+.3);shatter(p,v===0?{n:9,c:['#c4623a','#a34e2c','#4a3424','#3f8f34'],s:[.2,.09,.17],v:4}:v===1?{n:12,c:['#6a4a32','#2a2a30','#16222a'],s:[.3,.05,.22],v:5}:{n:16,c:['#eef0f2','#b8c0c8','#5a7aa0'],s:[.45,.04,.35],v:6});play(v?'heavy':'wood',p,v?.8:.7);if(v)play('metal',p,.6);FX.dust(s.p,1+v*.6,W.dust);shake.add(near(p,.10+.14*v));say(['ГОРШОК!','ТЕЛЕК!','СТИРАЛКА!'][v],p.clone().setY(p.y+1.2),'#ffd21e',.9+.2*v);hurt(s,12+v*7,6+v*2,4+v*1.5);}},
  geyser:{c:'#38c6ff',pre(s,dt){if(Math.random()<dt*22)emit({p:s.p.clone().add(t1.set(rnd(-s.r,s.r)*.6,.05,rnd(-s.r,s.r)*.6)),k:'bubble',c:['#dff6ff','#8fdcff'],s:.22,grow:1.6,v:.3,up:1.2,life:.4});},
    boom(s){play('splat',s.p,.6);play('fart',s.p,.5);wave(s.p.clone(),{r:s.r*1.8,c:'#9fe6ff',life:.5});shake.add(near(s.p,.35));s.after=.9;hurt(s,6,2.5,13.5,1);},post(s,dt){for(let i=0;i<3;i++)emit({p:s.p,n:1,k:'smoke',c:['#f2fbff','#bfe9ff','#8fd6ff'],r:s.r*.4,up:rnd(9,16),v:.9,g:16,s:.8,grow:2,life:.9,al:.75,drag:.4});emit({p:s.p,n:2,k:'drop',c:['#dff6ff','#7fd0ff'],r:.5,up:rnd(8,14),v:3,g:18,s:.12,life:1.1,floor:1});}},
  meteor:{c:'#ff7a1e',make:()=>{const g=mk([G1('rock',()=>{const q=new THREE.IcosahedronGeometry(.55,1),a=q.attributes.position;for(let i=0;i<a.count;i++){const n=1+.16*Math.sin(a.getX(i)*9+a.getY(i)*7)*Math.cos(a.getZ(i)*8);a.setXYZ(i,a.getX(i)*n,a.getY(i)*n,a.getZ(i)*n);}q.computeVertexNormals();return q;}),M1('lava',{color:'#2a1712',roughness:.9,emissive:'#ff5a14',emissiveIntensity:1.6})]);return g;},
    fall(s,q){const k=clamp((q-(s.T-1))/1);s.m.visible=k>0;s.m.position.set(s.p.x+Math.cos(s.sd)*11*(1-k),s.p.y+.3+19*(1-k),s.p.z+Math.sin(s.sd)*11*(1-k));s.m.rotation.set(k*9,k*7,0);if(k>0)emit({p:s.m.position,n:2,k:'smoke',c:['#ffcf5a','#ff7a1e','#ff3a10'],hot:2,add:1,v:.8,s:.8,grow:.2,life:.45,r:.2});},
    boom(s){const p=s.p.clone().setY(s.p.y+.2);play('heavy',p,.6);play('shotgun',p,.7);wave(p.clone(),{r:s.r*1.7,c:'#ffb04a',life:.45,hot:3});flashLight(p,'#ff9a40',120,.4,15);emit({p,n:14,k:'smoke',c:['#ffcf5a','#ff8a2e','#ff5a1e'],hot:2.2,add:1,v0:1.5,v:6,s:.8,grow:2,life:.5,drag:4});emit({p,n:10,k:'smoke',c:['#3a3230','#5a4c44'],v0:1,v:3.5,up:1.4,s:.8,grow:3,life:1.4,al:.7,drag:2.4,delay:.1});shatter(p,{n:9,c:['#2a1712','#4a3024','#ff7a2e'],s:[.22,.18,.2],v:6});shake.add(near(p,.6));hurt(s,19,9,8);}},
  bolt:{c:'#b99bff',pre(s,dt,q){if(Math.random()<dt*14*(q/s.T))emit({p:s.p.clone().setY(s.p.y+.1),k:'spark',c:['#cdbbff','#fff'],hot:2,add:1,r:s.r*.7,up:2,v:1,s:.12,life:.35});},
    boom(s){const a=s.p.clone().setY(s.p.y+17),b=V();let o=a.clone();for(let i=1;i<=8;i++){b.lerpVectors(a,s.p,i/8);if(i<8)b.x+=rnd(-.9,.9),b.z+=rnd(-.9,.9);tracer(o,b.clone(),true,6);o=b.clone();if(i%3===1)tracer(o,o.clone().add(V(rnd(-3,3),rnd(-2.5,-.5),rnd(-3,3))),true,2.5);}play('heavy',s.p,.5);play('laser',s.p,.5);flashLight(s.p.clone().setY(s.p.y+1.5),'#cfc0ff',220,.35,24);wave(s.p.clone(),{r:s.r*1.6,c:'#cdbbff',life:.4,hot:3});emit({p:s.p.clone().setY(s.p.y+.2),n:16,k:'spark',c:['#fff','#b99bff'],hot:3,add:1,v0:3,v:10,up:3,g:14,s:.15,life:.6});emit({p:s.p,n:8,k:'smoke',c:['#3b3644','#5a5266'],v:2,up:1.5,s:.7,grow:2.6,life:1,al:.6});if(W.pl)screen.white=Math.max(screen.white,near(s.p,.5));shake.add(near(s.p,.6));say('БА-БАХ!',s.p.clone().setY(s.p.y+1.8),'#cdbbff',1.2);hurt(s,17,6,7,0,.6);}},
  zap:{c:'#2ff3ff',pre(s,dt,q){if(Math.random()<dt*16){const a=rnd(6.28),r=s.r*Math.sqrt(Math.random()),p=t1.set(s.p.x+Math.cos(a)*r,s.p.y+.08,s.p.z+Math.sin(a)*r).clone();tracer(p,p.clone().add(V(rnd(-.7,.7),rnd(.1,.5),rnd(-.7,.7))),true,.9);}},
    boom(s){play('laser',s.p,.8);play('charge',s.p,1.4);for(let i=0;i<9;i++){const a=rnd(6.28),r=rnd(s.r),p=V(s.p.x+Math.cos(a)*r,s.p.y+.1,s.p.z+Math.sin(a)*r);tracer(p,p.clone().add(V(rnd(-1.4,1.4),rnd(.3,1.6),rnd(-1.4,1.4))),true,2.4);}wave(s.p.clone(),{r:s.r*1.2,c:'#2ff3ff',life:.4,hot:3});flashLight(s.p.clone().setY(s.p.y+.8),'#5ff',60,.3,12);emit({p:s.p,n:14,k:'spark',c:['#fff','#2ff3ff'],hot:3,add:1,r:s.r*.7,v:5,up:3,g:10,s:.13,life:.5});shake.add(near(s.p,.3));hurt(s,9,1.5,4,0,1.1);}},
};
const near=(p,k)=>W.pl?k*clamp(1.5-W.pl.cp.distanceTo(p)/11):0;
function hurt(s,dmg,f,up,launch,stun){ if(W.client)return;const k=1+.12*((W.level||1)-1);for(const o of [...W.fighters]){if(o.gone||o.dead||o.ghost>0||o.heldBy)continue;t1.copy(o.cp).sub(s.p);const y=t1.y;t1.y=0;const q=t1.length();if(q>s.r+.2||y<-.4||y>2.4)continue;const d=q>.05?t1.divideScalar(q).clone():V(1,0,0);o.hit(null,{dmg:dmg*k,dir:d,f,up,kd:launch?0:1,stun:stun||0,p:o.cp,friendly:1});if(launch&&o.alive&&!o.boss){o.launch(d.x*2,up,d.z*2,.7);}} }
// ---- one strike: a circle first, the blow after T seconds
export function strike(k,x,y,z,r,T,v=0,sd=rnd(6.28)){ const K=KIND[k];if(!K||L.length>14)return;const s={k,p:V(x,y,z),r,T,v,sd,t:0,ring:ring()};s.ring.visible=true;s.ring.position.set(x,y+.07,z);s.ring.scale.setScalar(r);s.ring.material.uniforms.c.value.set(K.c);s.ring.material.uniforms.k.value=0;if(K.make){s.m=K.make(v);s.m.visible=false;scene.add(s.m);}L.push(s);W.rec?.('z',k,x,y,z,r,T,v,sd);if(W.pl&&W.pl.cp.distanceTo(s.p)<r+2.5)play('charge',s.p,.7); }
export function gust(a,p,T=1.3,D=2.4){ W.gust={x:Math.sin(a),z:Math.cos(a),p,t:0,T,D};W.rec?.('g',a,p,T,D);W.on.gust?.(a);play('whoosh',null,.45); }
let next=6;
export function resetHaz(){ for(const s of L){s.ring.visible=false;s.m?.removeFromParent();}L.length=0;D.length=0;if(dI)dI.count=0;W.gust=null;W.wind=null;next=7; }
const EVERY=[11,8,6,4.6,3.5],COUNT=[1,1,2,2,3];
export function tickHaz(dt){ // fixed step: the same clock as the fighters
  for(let i=L.length-1;i>=0;i--){const s=L[i],K=KIND[s.k];s.t+=dt;if(!s.done){s.ring.material.uniforms.k.value=clamp(s.t/s.T);K.pre?.(s,dt,s.t);K.fall?.(s,s.t);if(s.t>=s.T){s.done=1;s.ring.visible=false;s.m?.removeFromParent();(W.quiet||(f=>f()))(()=>K.boom(s));}}else if(s.after>0){s.after-=dt;K.post?.(s,dt);}else L.splice(i,1);}
  const g=W.gust;if(g){g.t+=dt;const k=g.t<g.T?0:clamp((g.t-g.T)*3)*clamp((g.T+g.D-g.t)*3);W.wind=k>0?{x:g.x*g.p*k,z:g.z*g.p*k}:null;const c=W.pl?.cp;if(c&&Math.random()<dt*(k>0?46:12))emit({p:V(c.x+rnd(-9,9)-g.x*5,c.y+rnd(-.4,3.5),c.z+rnd(-9,9)-g.z*5),k:'streak',c:'#fff',d:V(g.x*(k>0?17:7),0,g.z*(k>0?17:7)),s:k>0?1.1:.6,grow:1,al:.5,life:.55,drag:0,spin:0,st:.12});if(g.t>g.T+g.D){W.gust=null;W.wind=null;}}
  tickDebris(dt); }
export function hazards(dt){ // only where the match is decided
  const kind=W.haz;if(!kind||!W.playing)return;next-=dt;if(next>0)return;const lv=clamp((W.level||1)-1,0,4);next=EVERY[lv]*rnd(.75,1.25);
  if(kind==='wind'){if(!W.gust)gust(rnd(6.28),3.1+lv*.75);return;}
  const F=W.fighters.filter(f=>!f.gone&&!f.dead),h=F.filter(f=>f.human);for(let i=0;i<COUNT[lv];i++){const f=h.length&&Math.random()<.45?pick(h):pick(F);if(!f)return;const x=f.cp.x+f.v.x*.7+rnd(-1.6,1.6),z=f.cp.z+f.v.z*.7+rnd(-1.6,1.6);if(W.inside&&!W.inside(x,z,1))continue;const q=cast({x,y:f.cp.y+1.2,z},DN,7,G.STATIC);if(!q)continue;const y=f.cp.y+1.2-q.timeOfImpact,T=Math.max(1.05,1.75-lv*.13)+i*.25;
    if(kind==='pots'){const v=lv>=3?pick([0,1,2,2]):lv>=1?pick([0,0,1,2]):pick([0,0,0,1]);strike('pot',x,y,z,[1.15,1.35,1.9][v],T,v);}
    else if(kind==='jungle'){if(Math.random()<.18+lv*.13)strike('meteor',x,y,z,2.1,T+.35);else strike('geyser',x,y,z,1.45,T);}
    else if(kind==='bolt')strike('bolt',x,y,z,1.8,T);
    else if(kind==='floor')strike('zap',x,y,z,2.5+lv*.12,T);} }
