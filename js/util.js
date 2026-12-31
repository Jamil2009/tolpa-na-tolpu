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
const bytes=s=>{const a=atob(s),b=new Uint8Array(a.length);for(let i=0;i<a.length;i++)b[i]=a.charCodeAt(i);return b;};
// a weak connection drops a file now and then: two more tries before giving up
export async function grab(url){ for(let i=0;;i++){ try{const r=await fetch(url);if(r.ok)return r;if(r.status===404)i=9;throw new Error('Не загрузился файл '+url);}catch(e){if(i>=2)throw e instanceof TypeError?new Error('Нет связи с интернетом'):e;await new Promise(r=>setTimeout(r,500+i*1200));} } }
export async function unpack(url){const j=await (await grab(url)).json();return j.length>2?unfold(j[0],j[1],j[2]):bytes(j[0]).buffer;}
// meshes packed by tools/pack.mjs: columns of differences, low bytes apart from high ones
export async function unfold(s,D,n){ const u=new Uint8Array(await new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()),o=new ArrayBuffer(n);let q=0;
  for(const [at,c,w,kind,...e] of D){ if(kind===0){const a=new Uint8Array(o,at,c*w);for(let k=0;k<w;k++){let v=0;for(let i=k;i<a.length;i+=w){v=v+u[q++]&255;a[i]=v;}}}
    else if(kind<4){const a=kind===3?new Float32Array(o,at,c*w):new Uint16Array(o,at,c*w);for(let k=0;k<w;k++){let v=0;const m=e[k],st=e[w+k];for(let i=0,x=k;i<c;i++,x+=w){const z=u[q+i]|u[q+c+i]<<8;v=v+((z>>>1)^-(z&1))&65535;a[x]=kind===3?m+v*st:v;}q+=c*2;}}
    else{const a=kind===5?new Uint32Array(o,at,c):new Uint16Array(o,at,c);let top=0;for(let i=0;i<c;i++){const g=u[q+i]|u[q+c+i]<<8;a[i]=top-g;if(!g)top++;}q+=c*2;} }
  return o; }
