// Smooth organic meshes: shapes are blended as a distance field, then turned into a skinned mesh.
import * as THREE from 'three';
import { clamp, smooth } from './util.js';

// A part: {t:'cap',a,b,ra,rb} tapered capsule | {t:'ell',c,r,rot} ellipsoid | {t:'box',c,r,e} rounded box
//  bones:[i,j] blend from bone i to j along the part (from s0 to s1), k = softness of the joint with the rest
const hy=(a,b,c)=>Math.sqrt(a*a+b*b+c*c);
function dist(p,x,y,z){
  if(p.t==='cap'){ const [ax,ay,az]=p.a,[bx,by,bz]=p.b,dx=bx-ax,dy=by-ay,dz=bz-az; let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/(dx*dx+dy*dy+dz*dz); t=t<0?0:t>1?1:t; p._s=t; const X=x-ax-dx*t,Y=y-ay-dy*t,Z=(z-az-dz*t)*(p.fz||1); return Math.sqrt(X*X+Y*Y+Z*Z)-(p.ra+(p.rb-p.ra)*t); }
  let X=x-p.c[0],Y=y-p.c[1],Z=z-p.c[2]; if(p.rot){ const c=p._c??=Math.cos(p.rot),s=p._sn??=Math.sin(p.rot); const y2=Y*c+Z*s; Z=-Y*s+Z*c; Y=y2; }
  if(p.t==='ell'){ const [a,b,c]=p.r,A=X/a,B=Y/b,C=Z/c,k0=Math.sqrt(A*A+B*B+C*C),A2=A/a,B2=B/b,C2=C/c,k1=Math.sqrt(A2*A2+B2*B2+C2*C2); p._s=0; return k1<1e-6?-Math.min(a,b,c):k0*(k0-1)/k1; }
  const [a,b,c]=p.r,e=p.e; p._s=0; const qx=Math.abs(X)-a+e,qy=Math.abs(Y)-b+e,qz=Math.abs(Z)-c+e; return hy(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-e;
}
export function field(parts,carve){ const L=parts.length,f=(x,y,z)=>{ let d=9; for(let i=0;i<L;i++){ const p=parts[i],e=dist(p,x,y,z),k=p.k||.0001,q=d-e,a=q<0?-q:q; d=e<d?e:d; if(a<k){const h=(k-a)/k;d-=h*h*k*.25;} } return carve?carve(x,y,z,d):d; };
  // the same shape around one point: only the parts that can matter within r
  f.near=(x,y,z,r)=>{ const e=parts.map(p=>dist(p,x,y,z)),m=Math.min(...e); f.d=m; return field(parts.filter((p,i)=>e[i]<m+2.4*r+(p.k||0)*1.5),carve); }; f.carved=!!carve; return f; }

export function polygonize(full,min,max,cell){ const f=full;
  const nx=Math.ceil((max[0]-min[0])/cell)+1,ny=Math.ceil((max[1]-min[1])/cell)+1,nz=Math.ceil((max[2]-min[2])/cell)+1;
  const F=new Float32Array(nx*ny*nz),id=(i,j,k)=>i+nx*(j+ny*k);
  const B=5,R=B*cell*.87;
  for(let k0=0;k0<nz;k0+=B)for(let j0=0;j0<ny;j0+=B)for(let i0=0;i0<nx;i0+=B){ let q=f,far=0; if(f.near){ q=f.near(min[0]+(i0+2)*cell,min[1]+(j0+2)*cell,min[2]+(k0+2)*cell,R); if(!f.carved&&f.d>R*2.2)far=f.d; }
    for(let k=k0;k<Math.min(nz,k0+B);k++)for(let j=j0;j<Math.min(ny,j0+B);j++)for(let i=i0;i<Math.min(nx,i0+B);i++)F[id(i,j,k)]=far||q(min[0]+i*cell,min[1]+j*cell,min[2]+k*cell); }
  const at=new Int32Array(nx*ny*nz).fill(-1),pos=[],E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],c=new Float32Array(8);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    let m=0; const o=id(i,j,k);if(F[o]>cell*2)continue;for(let q=0;q<8;q++){ c[q]=F[o+(q&1)+(q>>1&1)*nx+(q>>2)*nx*ny]; if(c[q]<0)m|=1<<q; } if(m===0||m===255)continue;
    let x=0,y=0,z=0,n=0; for(const [a,b] of E){ if((m>>a&1)===(m>>b&1))continue; const t=c[a]/(c[a]-c[b]); x+=(a&1)+((b&1)-(a&1))*t; y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t; z+=(a>>2)+((b>>2)-(a>>2))*t; n++; }
    at[id(i,j,k)]=pos.length/3; pos.push(min[0]+(i+x/n)*cell,min[1]+(j+y/n)*cell,min[2]+(k+z/n)*cell); }
  const idx=[],quad=(a,b,c2,d,fl)=>{ if(fl)idx.push(a,c2,b,a,d,c2); else idx.push(a,b,c2,a,c2,d); };
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){ const s=F[id(i,j,k)]<0;
    if(s!==F[id(i+1,j,k)]<0)quad(at[id(i,j-1,k-1)],at[id(i,j,k-1)],at[id(i,j,k)],at[id(i,j-1,k)],!s);
    if(s!==F[id(i,j+1,k)]<0)quad(at[id(i-1,j,k-1)],at[id(i-1,j,k)],at[id(i,j,k)],at[id(i,j,k-1)],!s);
    if(s!==F[id(i,j,k+1)]<0)quad(at[id(i-1,j-1,k)],at[id(i,j-1,k)],at[id(i,j,k)],at[id(i-1,j,k)],!s); }
  // snap to the exact surface and take exact normals from the field
  const P=new Float32Array(pos),N=new Float32Array(P.length),h=cell*.12;
  for(let v=0;v<P.length;v+=3){ let gx,gy,gz; const f=full.near?full.near(P[v],P[v+1],P[v+2],cell*1.6):full; for(let it=0;it<3;it++){ const x=P[v],y=P[v+1],z=P[v+2]; gx=f(x+h,y,z)-f(x-h,y,z);gy=f(x,y+h,z)-f(x,y-h,z);gz=f(x,y,z+h)-f(x,y,z-h); const l=Math.sqrt(gx*gx+gy*gy+gz*gz); if(l<1e-7||!(l<1e9)){gx=0;gy=1;gz=0;}else{gx/=l;gy/=l;gz/=l;} if(it<2){ const d=clamp(f(x,y,z),-cell,cell); P[v]-=gx*d;P[v+1]-=gy*d;P[v+2]-=gz*d; } } N[v]=gx;N[v+1]=gy;N[v+2]=gz; }
  const far=(a,b)=>{const x=P[a*3]-P[b*3],y=P[a*3+1]-P[b*3+1],z=P[a*3+2]-P[b*3+2];return x*x+y*y+z*z>cell*cell*16;}, out=[]; for(let i=0;i<idx.length;i+=3){ const [a,b,c2]=[idx[i],idx[i+1],idx[i+2]]; if(a<0||b<0||c2<0||far(a,b)||far(b,c2)||far(a,c2))continue; out.push(a,b,c2); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('normal',new THREE.BufferAttribute(N,3)); g.setIndex(out); return g;
}
export function skin(g,parts,tau=.028){
  const P=g.attributes.position.array,n=P.length/3,I=new Uint8Array(n*4),W=new Float32Array(n*4),L=parts.length,D=new Float32Array(L),S=new Float32Array(L),acc=new Float32Array(16);
  for(let v=0;v<n;v++){ const x=P[v*3],y=P[v*3+1],z=P[v*3+2]; let best=9; acc.fill(0); for(let i=0;i<L;i++){const d=dist(parts[i],x,y,z);D[i]=d;S[i]=parts[i]._s;if(d<best)best=d;}
    for(let i=0;i<L;i++){ const q=(D[i]-best)/tau; if(q>4.6)continue; const p=parts[i],w=Math.exp(-q),a=p.bones[0],b=p.bones.length>1?p.bones[1]:a; if(b===a)acc[a]+=w; else{const s=smooth(p.s0??0,p.s1??1,S[i]); acc[a]+=w*(1-s); acc[b]+=w*s;} }
    let sum=0; for(let t=0;t<4;t++){ let m=0; for(let b=1;b<16;b++)if(acc[b]>acc[m])m=b; const w=acc[m]; if(!(w>0))break; I[v*4+t]=m; W[v*4+t]=w; sum+=w; acc[m]=0; } for(let t=0;t<4;t++)W[v*4+t]/=sum||1; }
  g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4)); return g;
}
