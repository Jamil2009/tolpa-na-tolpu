import * as THREE from 'three';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
export const damp=(k,dt)=>1-Math.exp(-k*dt);
export const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
export const pick=a=>a[Math.random()*a.length|0];
export const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d;};
export function seeded(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
// value noise used while building geometry
const H=(x,y,z)=>{let n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n);};
export function noise3(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);x-=X;y-=Y;z-=Z;const f=t=>t*t*(3-2*t),u=f(x),v=f(y),w=f(z);
  return lerp(lerp(lerp(H(X,Y,Z),H(X+1,Y,Z),u),lerp(H(X,Y+1,Z),H(X+1,Y+1,Z),u),v),lerp(lerp(H(X,Y,Z+1),H(X+1,Y,Z+1),u),lerp(H(X,Y+1,Z+1),H(X+1,Y+1,Z+1),u),v),w)*2-1;}
export const fbm=(x,y,z,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise3(x,y,z);x*=2.03;y*=2.03;z*=2.03;a*=.5;}return s;};
// numbers packed as base64 inside a .json file
export async function unpack(url){const r=await fetch(url);if(!r.ok)throw new Error('Не загрузился файл '+url);const s=atob((await r.json())[0]),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b.buffer;}
