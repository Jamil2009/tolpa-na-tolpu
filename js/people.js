// Real bodies: Microsoft Rocketbox avatars (MIT licence) reshaped in Blender, repainted for every friend and cut down to the 13 bones the game moves.
// Bones: 0 hips 1 chest 2 head | 3,4 right arm 5,6 left arm | 7,8 right leg 9,10 left leg | 11 right foot 12 left foot
import * as THREE from 'three';
import { proc, Q } from './gfx.js';
import { MO } from './mocap.js';
import { half, calm } from './models.js';
import { headUrl, geoUrl } from './faces.js';
let man,bin; const bin0=()=>bin; const G={},T={}; const TL=new THREE.TextureLoader();
export async function loadPeople(){ const r=await fetch('assets/people.json');if(!r.ok)throw new Error('Не загрузился файл assets/people.json');const j=await r.json(),s=atob(j[0]),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);bin=b.buffer;man=j[1]; }
// heads of the friends: anatomical heads bent to the shape of every face, with the photo laid on (tools/blender/heads0.py, heads1.py, packheads.py)
let hman,hbin; export async function loadHeads(){ const r=await fetch(geoUrl());if(!r.ok)throw new Error('Не загрузились головы');const j=await r.json(),s=atob(j[0]),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);hbin=b.buffer;hman=j[1]; }
export const headInfo=id=>hman[id];
const htex=(id,k)=>T['H'+id+k]??=(()=>{const f=headUrl(id+'_'+k),t=Q.level==='low'&&k==='o'?half(f):calm(f);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Q.level==='low'?4:8;return t;})();
// own picture from the settings: eyes at 230, mouth at 375 in the oval of 440x512
const OWN=`if(uOwn>.5){vec2 q=vec2(.5+p.x/uE.x*.170,.449+(uE.y-p.y)/(uE.y-uE.z)*.283);float k=smoothstep(1.,.74,length((q-vec2(.5,.512))/vec2(.385,.455)))*smoothstep(.10,.38,n.z);col=mix(col*mix(vec3(1.),uTone,smoothstep(.10,.22,dot(col,vec3(.3,.59,.11)))),texture2D(uFace,vec2(q.x,1.-q.y)).rgb,k);}`;
export function headParts(id,own,skin){ const m=hman[id]; return geo('H'+id,m,hbin).map(({k,g})=>{ const t=k===3?proc('fneck','col=uSkin*.93;rough=.55;',{},{uSkin:skin}):k===1?proc('fhead','float L=dot(col,vec3(.3,.59,.11));rough=mix(.86,.52,smoothstep(.06,.20,L));'+OWN,{map:htex(id,'h')},{uOwn:{value:own?1:0},uFace:own?.uPic||{value:NONE},uTone:own?.uTone||{value:new THREE.Color(1,1,1)},uE:{value:new THREE.Vector3(m.ex,m.ey,m.my)}}):proc('fhair','rough=.72;',{map:htex(id,'o'),alphaTest:.35,side:THREE.DoubleSide});
  const x=new THREE.SkinnedMesh(g,t);x.castShadow=true;x.receiveShadow=true;x.frustumCulled=false;return x; }); }
const NONE=new THREE.Texture();
export const hasBody=id=>!!man?.[id];
const tex=(id,k)=>T[id+k]??=(()=>{const f=`assets/hd/p_${id}_${k}.webp`,t=k==='n'&&(Q.level==='low'||Q.level==='medium')?half(f):calm(f);if(k!=='n')t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Q.level==='low'?2:8;return t;})();
// skin brightness of the painted textures, the way they glow of their clothes, how shiny the cloth is
const LOOK={ king:[.30,.62],riad:[.3,.40],voin:[.3,.52],rayon:[.36,.55],yanig:[.31,.62],anime:[.28,.88],boldi:[.27,.70],slender:[.5,.62],gop1:[.36,.55],gop2:[.19,.80],gop3:[.17,.75],zom1:[.3,.9],zom2:[.3,.9],zom3:[.3,.85],ban:[.17,.75] };
const BEAST='vec3 nt=texture2D(normalMap,vNormalMapUv).rgb;rough=clamp(nt.b*uRough+.08,.12,1.);metal=uMet*smoothstep(.75,.35,nt.b);col*=uC1;';
const SKIN=`vec3 nt=texture2D(normalMap,vNormalMapUv).rgb;float sk=smoothstep(.25,.75,nt.b)*uOn,L=dot(col,vec3(.3,.59,.11));col=mix(col,uSkin*clamp(L/uLum,.30,1.7),sk);rough=mix(uRough,.50,sk);`;
function geo(id,m=man[id],bin=bin0()){ return G[id]??=m.parts.map(p=>{ const g=new THREE.BufferGeometry(),A=(n,a,i,z)=>g.setAttribute(n,new THREE.BufferAttribute(a,i,z)); const q=new Int16Array(bin,p.p,p.v*3),f=new Float32Array(p.v*3);for(let i=0;i<f.length;i++)f[i]=q[i]/16000; A('position',f,3);A('normal',new Int8Array(bin,p.n,p.v*4),4,true);A('uv',new Uint16Array(bin,p.u,p.v*2),2,true);A('skinIndex',new Uint8Array(bin,p.s,p.v*4),4);A('skinWeight',new Uint8Array(bin,p.w,p.v*4),4,true);g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin,p.x,p.i),1));g.computeBoundingSphere();return {k:p.k,g}; }); }
export function bodyJoints(id){ const m=man[id]; if(m.dn){const d=m.dn;return {dn:1,...d,arm:m.arm,leg:[d.hip,d.kn,d.an],C:d.chest,chest:d.chest[1],head:d.neck[1],hz:d.neck[2],top:1.25};} return { hd:1, arm:m.arm, leg:m.leg, chest:m.chest, head:m.neck[1], hz:m.neck[2], hip:.6445, top:1.42 }; }
// meshes of one person: body, and for strangers also a head and loose hair
export function bodyParts(id,skin){ const [lum,rough]=LOOK[id]; return geo(id).map(({k,g})=>{ const m=k===0
    ? proc('man',SKIN,{map:tex(id,'c'),normalMap:tex(id,'n'),nmask:1},{uSkin:skin||{value:new THREE.Color('#b88460')},uOn:{value:skin?1:0},uLum:{value:lum},uRough:{value:rough}})
    : k===1 ? proc('manh','rough=.55;',{map:tex(id,'h')}) : proc('manhair','rough=.6;',{map:tex(id,'o'),alphaTest:.35,side:THREE.DoubleSide});
  const x=new THREE.SkinnedMesh(g,m);x.castShadow=k<2;x.receiveShadow=true;x.frustumCulled=false;return x; }); }

// animals and machines: one painted skin, claws and teeth in plain colours
export function beastParts(id,look,tint,met=0){ return geo(id).map(({k,g})=>{ const m=k===0?proc('beast',BEAST,{map:tex(look||id,'c'),normalMap:tex(id,'n'),nmask:1},{uC1:{value:new THREE.Color(tint||'#ffffff')},uRough:{value:met?.8:1.35},uMet:{value:met}}):proc('beastp','col=uC1;rough=.35;',{},{uC1:{value:new THREE.Color(k===1?'#d8ccb0':'#c98a1a')}});const x=new THREE.SkinnedMesh(g,m);x.castShadow=k===0;x.receiveShadow=true;x.frustumCulled=false;return x; }); }

// ---- recorded movement: standing, walking, jogging and running flow into each other with the speed
const N=47,A=new Float32Array(N),B=new Float32Array(N),OUT=new Float32Array(N);
function at(c,ph,o){ ph=(ph%1+1)%1*c.n;const i=Math.floor(ph),k=ph-i,a=i*N,b=(i+1)%c.n*N,f=c.f;for(let j=0;j<N;j++)o[j]=f[a+j]*(1-k)+f[b+j]*k; }
export const stride=v=>v<1.4?1.08:v<3.4?1.08+(v-1.4)*.31:v<6?1.70+(v-3.4)*.316:2.52;
export function gait(v,phase,T){ const s=phase/(Math.PI*2),b=T/2.75;let a,c,k;if(v<1.4){a=MO.idle;c=MO.walk;k=v/1.4;at(a,b,A);at(c,s,B);}else if(v<3.4){a=MO.walk;c=MO.jog;k=(v-1.4)/2;at(a,s,A);at(c,s,B);}else{a=MO.jog;c=MO.run;k=Math.min(1,(v-3.4)/2.6);at(a,s,A);at(c,s,B);}
  for(let j=0;j<N;j++)OUT[j]=A[j]+(B[j]-A[j])*k;return OUT; }
