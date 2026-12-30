// The weather and the road under the car: mirror reflections on wet asphalt, rain, headlight pools, the racing line, tyre marks.
import * as THREE from 'three';
import { scene, camera, renderer, Q, time, wx, road } from './gfx.js';
import { V, clamp, rnd } from './util.js';
import { add } from './build.js';
import { wet, lamps } from './cars.js';

// ---- the mirror: the scene is drawn once more, upside down, small; the road shader looks it up with the matrix of that moment,
// so on a weak laptop it can be refreshed every second frame
const SZ={low:.30,medium:.42,high:.65,ultra:1}; let rt=null,vc=null,fr=0,seen=0;
const t1=V(),t2=V(),t3=V(),up=V(),m4=new THREE.Matrix4(),pl=new THREE.Plane(),q=new THREE.Vector4(),c4=new THREE.Vector4();
export function mirrorOn(on){ road.uMk.value=0;fr=seen=0;wx.mir=on;if(!on){rt?.dispose();rt=null;road.uMir.value=road.none;return;}vc??=new THREE.PerspectiveCamera();vc.layers.set(2);
  const low=Q.level==='low';scene.traverse(o=>{if(o.isLight){o.layers.enable(2);return;}if(!o.isMesh&&!o.isSprite)return;const m=o.material,g=o.geometry;if(m?.userData?.road||o.userData.flat||o.isSprite||g?.attributes.vk)return;if(low&&!o.isSkinnedMesh){g.boundingSphere||g.computeBoundingSphere();const r=g.boundingSphere.radius;if(r<.5&&o.isInstancedMesh)return;}o.layers.enable(2);}); }
export const mirrored=root=>{if(wx.mir)root.traverse(o=>{if((o.isMesh||o.isLight)&&!o.geometry?.attributes.vk)o.layers.enable(2);});};
export function mirror(p,n){ if(!wx.mir)return;const low=Q.level==='low';if(fr++%(low?3:1)&&seen)return;const s=SZ[Q.level]||.4,W=Math.max(64,renderer.domElement.width*s|0),H=Math.max(64,renderer.domElement.height*s|0);
  if(!rt){rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});road.uMir.value=rt.texture;}else if(rt.width!==W||rt.height!==H)rt.setSize(W,H);
  camera.updateMatrixWorld();const C=t1.setFromMatrixPosition(camera.matrixWorld),d=t2.copy(C).sub(p).dot(n);if(d<.05)return;m4.extractRotation(camera.matrixWorld);
  const look=t3.set(0,0,-1).applyMatrix4(m4).add(C);look.addScaledVector(n,-2*t2.copy(look).sub(p).dot(n));vc.position.copy(C).addScaledVector(n,-2*d);up.set(0,1,0).applyMatrix4(m4).reflect(n);vc.up.copy(up);vc.lookAt(look);vc.near=camera.near;vc.far=camera.far;vc.updateMatrixWorld();vc.projectionMatrix.copy(camera.projectionMatrix);
  const M=road.uMm.value;M.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  // nothing below the road gets into the mirror
  pl.setFromNormalAndCoplanarPoint(n,t2.copy(p).addScaledVector(n,-.06)).applyMatrix4(vc.matrixWorldInverse);c4.set(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant);const E=vc.projectionMatrix.elements;q.set((Math.sign(c4.x)+E[8])/E[0],(Math.sign(c4.y)+E[9])/E[5],-1,(1+E[10])/E[14]);c4.multiplyScalar(2/c4.dot(q));E[2]=c4.x;E[6]=c4.y;E[10]=c4.z+1;E[14]=c4.w;vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
  const sh=renderer.shadowMap.autoUpdate,k=road.uMk.value;renderer.shadowMap.autoUpdate=false;road.uMk.value=0;renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,vc);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=sh;road.uMk.value=1;seen=1; }

// ---- rain: thin streaks in a box that travels with the camera
let rain=null; const RN={low:1100,medium:2200,high:4200,ultra:6500};
export function rainOn(k,dark=0,snow=0){ wx.rain=k;road.uRain.value=wet.value=snow?0:k;lamps.value=Math.max(k*.8,dark);seen=0;if(!k){rain=null;return;}if(snow)return flakes();
  const n=RN[Q.level]||2000,P=new Float32Array(n*6),A=new Float32Array(n*2);for(let i=0;i<n;i++){const x=Math.random(),y=Math.random(),z=Math.random();P.set([x,y,z,x,y,z],i*6);A[i*2+1]=1;}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('e',new THREE.BufferAttribute(A,1));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:time,c:{value:V()},v:{value:V()},col:{value:new THREE.Color('#c9d8ea')}},vertexShader:`attribute float e;uniform float t;uniform vec3 c,v;varying float a;void main(){vec3 B=vec3(26.,15.,26.);vec3 p=position*B;float s=17.+position.x*7.;p.y-=t*s;p.x+=t*1.6;p=mod(p-c+B*.5,B)-B*.5+c;vec3 d=vec3(1.6,-s,0.)-v;p+=d*e*.022;vec4 q=viewMatrix*vec4(p,1.);float z=-q.z;a=smoothstep(.5,2.5,z)*smoothstep(15.,6.,z)*(1.-e*.65);gl_Position=projectionMatrix*q;}`,fragmentShader:'uniform vec3 col;varying float a;void main(){gl_FragColor=vec4(col,a*.30);}'});
  rain=new THREE.LineSegments(g,m);rain.frustumCulled=false;rain.renderOrder=8;add(rain); }
// snow: soft dots that fall slowly in the same box
function flakes(){ const n=(RN[Q.level]||2000)*1.3|0,P=new Float32Array(n*3);for(let i=0;i<n*3;i++)P[i]=Math.random();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:time,c:{value:V()},v:{value:V()},px:{value:innerHeight}},vertexShader:`uniform float t,px;uniform vec3 c,v;varying float a;void main(){vec3 B=vec3(30.,16.,30.);vec3 p=position*B;p.y-=t*(2.2+position.x*1.8);p.x+=t*1.1+sin(t*1.3+position.z*40.)*.5;p.z+=cos(t*1.1+position.x*50.)*.5;p=mod(p-c+B*.5,B)-B*.5+c;vec4 q=viewMatrix*vec4(p,1.);float z=-q.z;a=smoothstep(.8,3.,z)*smoothstep(15.,8.,z);gl_PointSize=clamp((.035+.045*position.y)*px/max(z,.5),1.5,26.);gl_Position=projectionMatrix*q;}`,fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.95,.98,1.,a*.85*smoothstep(.5,.15,d));}'});
  rain=new THREE.Points(g,m);rain.frustumCulled=false;rain.renderOrder=8;add(rain); }
export function rainMove(vel){ if(!rain)return;rain.material.uniforms.c.value.copy(camera.position);rain.material.uniforms.v.value.copy(vel).multiplyScalar(.75); }

// ---- headlights of the player's car light up the road in front
export function headlights(p,f,k){ road.uHp.value.copy(p);road.uHd.value.copy(f);road.uHk.value=k; }

// ---- the best way through the turns, found by pulling a thread tight between the edges, and the speed the tyres allow on it
export function racingLine(o){ const n=o.n,L=new Float32Array(n),lim=i=>Math.max(.3,o.w[i]-1.5),a=V(),b=V(),free=i=>o.fl[i].mag||o.fl[i].near;
  for(const [st,it] of [[14,60],[8,60],[4,90],[2,60],[1,20]])for(let q=0;q<it;q++)for(let i=0;i<n;i++){if(free(i)){L[i]*=.9;continue;}const x=(i+n-st)%n,z=(i+st)%n;a.copy(o.p[x]).addScaledVector(o.r[x],L[x]);b.copy(o.p[z]).addScaledVector(o.r[z],L[z]);a.add(b).multiplyScalar(.5).sub(o.p[i]);L[i]=clamp(L[i]+(a.dot(o.r[i])-L[i])*.6,-lim(i),lim(i));}
  const K=new Float32Array(n),P=Array.from({length:n},(_,i)=>o.p[i].clone().addScaledVector(o.r[i],L[i]));for(let i=0;i<n;i++){if(free(i)||o.fl[i].gap)continue;const A=P[(i+n-4)%n],B=P[i],C=P[(i+4)%n],x1=B.x-A.x,z1=B.z-A.z,x2=C.x-B.x,z2=C.z-B.z,l1=Math.hypot(x1,z1),l2=Math.hypot(x2,z2);K[i]=Math.abs(Math.asin(clamp((x1*z2-z1*x2)/(l1*l2||1),-1,1)))/((l1+l2)/2);}
  const S=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let d=-3;d<=3;d++)s+=K[(i+d+n)%n];S[i]=s/7;}
  // speeds for tyres that hold 1 m/s^2, braking is counted by the caller: v = sqrt(grip/k)
  o.line=L;o.lk=S; }
export function speedPlan(o,grip,brake){ const n=o.n,v=new Float32Array(n);for(let i=0;i<n;i++)v[i]=Math.min(90,Math.sqrt(grip/Math.max(1e-4,o.lk[i])));for(let q=0;q<2;q++)for(let i=n-1;i>=0;i--){const j=(i+1)%n;v[i]=Math.min(v[i],Math.sqrt(v[j]*v[j]+2*brake*o.st));}return v; }
// arrows on the road: green where the speed is right, red where it is time to brake
let guide=null;
export function guideOn(o,plan){ const at=new Map();for(let i=0;i<o.n;i++)at.set(i,plan[i]);guide=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6,uniforms:{uV:{value:0},uS:{value:0},uL:{value:o.L},uA:{value:1}},vertexShader:'attribute float hw;varying vec3 r;varying float z;void main(){r=vec3(uv,hw);vec4 q=viewMatrix*vec4(position,1.);z=-q.z;gl_Position=projectionMatrix*q;}',fragmentShader:`uniform float uV,uS,uL,uA;varying vec3 r;varying float z;void main(){float d=mod(r.y-uS+uL*.5,uL)-uL*.5;if(d<3.||d>72.)discard;float x=r.x,c=fract(r.y*.5-abs(x)*.42);float a=smoothstep(.02,.10,c)*smoothstep(.56,.46,c)*smoothstep(.60,.52,abs(x));float k=(uV-r.z)/9.;vec3 g=mix(vec3(.05,.95,.45),vec3(1.,.75,.05),smoothstep(-.35,.25,k));g=mix(g,vec3(1.,.06,.04),smoothstep(.2,.85,k));gl_FragColor=vec4(g*1.15,a*uA*.62*smoothstep(3.,9.,d)*smoothstep(72.,48.,d));}`});guide.userData.road=1;
  const g=[];const L=o.line;const n=o.n;const P=[],U=[],H=[],ch=48,t=V();for(let a=0;a<n;a+=ch){P.length=U.length=H.length=0;const I=[];let k=0;for(let i=a;i<=Math.min(n,a+ch);i++){const q=i%n;for(const x of [-.62,.62]){t.copy(o.p[q]).addScaledVector(o.r[q],L[q]+x).addScaledVector(o.up[q],.035);P.push(t.x,t.y,t.z);U.push(x,i*o.st);H.push(plan[q]);}if(i<Math.min(n,a+ch)&&!o.fl[q].gap&&!o.fl[(q+1)%n].gap&&!o.fl[q].mag){const x=k*2;I.push(x,x+2,x+1,x+1,x+2,x+3);}k++;}if(!I.length)continue;const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setAttribute('hw',new THREE.Float32BufferAttribute(H,1));G.setIndex(I);const m=new THREE.Mesh(G,guide);m.renderOrder=1;add(m);g.push(m);}
  guide.side=THREE.DoubleSide;return g; }
export function guideMove(s,v,on){ if(!guide)return;guide.uniforms.uS.value=s;guide.uniforms.uV.value=v;guide.uniforms.uA.value+=((on?1:0)-guide.uniforms.uA.value)*.1; }
export const guideOff=()=>{guide=null;};

// ---- dark marks the tyres leave under hard braking and at the limit
const NM=260; let marks=null,mi=0; const O3=new THREE.Object3D(),mb=new THREE.Matrix4(),x1=V();
export function marksOn(){ const g=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),m=new THREE.MeshBasicMaterial({color:'#050506',transparent:true,opacity:.34,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5});m.userData.road=1;marks=new THREE.InstancedMesh(g,m,NM);marks.frustumCulled=false;marks.renderOrder=1;marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);for(let i=0;i<NM;i++)marks.setMatrixAt(i,mb.makeScale(0,0,0));mi=0;add(marks); }
export function mark(p,f,u,len,w=.15){ if(!marks)return;x1.copy(u).cross(f).normalize();mb.makeBasis(x1,u,f);O3.position.copy(p).addScaledVector(u,.03);O3.quaternion.setFromRotationMatrix(mb);O3.scale.set(w,1,len);O3.updateMatrix();marks.setMatrixAt(mi=(mi+1)%NM,O3.matrix);marks.instanceMatrix.needsUpdate=true; }
export function wxOff(){ mirrorOn(false);wx.rain=0;road.uRain.value=0;road.uHk.value=0;wet.value=0;lamps.value=0;rain=null;marks=null;guide=null; }
