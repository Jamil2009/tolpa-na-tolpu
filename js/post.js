// Own light post-processing: ambient occlusion, bloom, colour grading, anti-aliasing. Made to run on a laptop GPU.
import * as THREE from 'three';
const quad=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)).setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2))); quad.frustumCulled=false;
const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1), VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mat=(fs,u,d={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 v;'+fs,uniforms:Object.fromEntries(Object.entries(u).map(([k,x])=>[k,{value:x}])),defines:d,depthTest:false,depthWrite:false,toneMapped:false});
const rt=(o={})=>new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false,...o});
export function createPost(R,scene,camera,q){
  const main=rt({depthBuffer:true,samples:q.msaa||0}); main.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);
  const aoT=rt({format:THREE.RGFormat}),ldr=rt({type:THREE.UnsignedByteType}),B=[0,1,2,3].map(()=>rt()),U=[0,1,2].map(()=>rt());
  const ao=mat(`uniform sampler2D D;uniform vec2 px,nf;uniform vec4 pr;uniform float t;
    float lz(vec2 u){float d=texture2D(D,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}
    vec3 P(vec2 u){float z=lz(u);return vec3((u*2.-1.)*pr.xy*z,-z);}
    void main(){vec3 p=P(v);if(-p.z>60.){gl_FragColor=vec4(1.,60.,0.,1.);return;}
      vec3 l=P(v-vec2(px.x,0.)),r=P(v+vec2(px.x,0.)),b=P(v-vec2(0.,px.y)),a=P(v+vec2(0.,px.y));
      vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(a.z-p.z)?p-b:a-p;vec3 n=normalize(cross(dx,dy));
      float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831,o=0.,R=.62/-p.z/pr.y*.5;R=min(R,.16);
      for(int i=0;i<N;i++){float k=(float(i)+.5)/float(N);float an=ph+float(i)*2.39996;vec2 u=v+vec2(cos(an)/pr.z,sin(an))*R*sqrt(k)*1.05;vec3 d=P(u)-p;float L=dot(d,d);o+=max(0.,dot(n,d)-.03-.004*-p.z)/(L+.018)*max(0.,1.-L/.62);}
      gl_FragColor=vec4(clamp(1.-o*STR/float(N),0.,1.),-p.z,0.,1.);}`,{D:null,px:new THREE.Vector2(),nf:new THREE.Vector2(),pr:new THREE.Vector4(),t:0},{N:q.aoN||8,STR:'1.15'});
  const down=mat(`uniform sampler2D T;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(T,v+px*vec2(-1,-1)).rgb+texture2D(T,v+px*vec2(1,-1)).rgb+texture2D(T,v+px*vec2(-1,1)).rgb+texture2D(T,v+px*vec2(1,1)).rgb;c=min(c*.25,vec3(18.));if(th>0.){float b=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+.9,b);}gl_FragColor=vec4(c,1.);}`,{T:null,px:new THREE.Vector2(),th:0});
  const up=mat(`uniform sampler2D T,S;uniform vec2 px;void main(){vec3 c=texture2D(T,v).rgb*4.;c+=(texture2D(T,v+px*vec2(-1,0)).rgb+texture2D(T,v+px*vec2(1,0)).rgb+texture2D(T,v+px*vec2(0,-1)).rgb+texture2D(T,v+px*vec2(0,1)).rgb)*2.;c+=texture2D(T,v+px).rgb+texture2D(T,v-px).rgb+texture2D(T,v+px*vec2(1,-1)).rgb+texture2D(T,v+px*vec2(-1,1)).rgb;gl_FragColor=vec4(texture2D(S,v).rgb+c/16.,1.);}`,{T:null,S:null,px:new THREE.Vector2()});
  const fin=mat(`uniform sampler2D T,A,B;uniform vec2 px,nf;uniform sampler2D D;uniform float bloom,exp0,hurt,sat,rad,t,useAo;uniform vec3 tint,sd,sc,lift,gain;uniform float rain,tt;uniform vec2 pr;
    vec3 aces(vec3 c){c*=exp0/.6;const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(b*c,0.,1.);}
    float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){vec2 u=v,c=v-.5;vec3 k;
      if(rain>.01){vec2 g=vec2(v.x*pr.x/pr.y,v.y)*vec2(9.,6.);for(int i=0;i<2;i++){vec2 id=floor(g);float h=hs(id+float(i)*7.),q=fract(h*9.+tt*(.10+h*.14));vec2 f=fract(g)-vec2(.3+.4*fract(h*31.),.9-q*q*.75);f.y*=1.-.35*smoothstep(0.,.3,f.y);float r=(.05+.07*fract(h*17.))*step(1.-rain*.42,h)*smoothstep(1.,.8,q)*smoothstep(0.,.08,q);float m=smoothstep(r,r*.55,length(f));u-=f*m*.16;g=g*1.7+3.3;}}
      if(rad>.001){k=vec3(0.);for(int i=0;i<6;i++)k+=texture2D(T,.5+c*(1.-rad*float(i)*.022)+(u-v)).rgb;k/=6.;}else k=texture2D(T,u).rgb;
      float d=texture2D(D,v).x*2.-1.,z=2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));if(useAo>.5){float s=0.,w=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 a=texture2D(A,v+(vec2(x,y)-.5)*px*2.).xy;float g=1./(.03+abs(a.y-z)/z*12.);s+=a.x*g;w+=g;}float a=mix(1.,s/w,smoothstep(58.,34.,z));k*=mix(vec3(a),vec3(a*a,a,sqrt(a)*a)*.35+vec3(a)*.65,.6);}
      {float sp=max(0.,dot(normalize(vec3((v*2.-1.)*pr,-1.)),sd));k+=sc*(pow(sp,5.)*.55+pow(sp,40.)*.5+.035)*(1.-exp(-min(z,90.)*.016));}k+=texture2D(B,u).rgb*bloom;k=aces(k);float l=dot(k,vec3(.2126,.7152,.0722));k=mix(vec3(l),k,sat)*tint;k=k*mix(vec3(1.),gain,smoothstep(.25,.95,l))+lift*(1.-smoothstep(0.,.55,l));k=mix(k,k*k*(3.-2.*k),.22);
      float vg=dot(c,c);k*=1.-vg*.55;k=mix(k,vec3(.75,.02,.05),hurt*smoothstep(.08,.5,vg));k+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.98,78.23)))*43758.5)-.5)*.012;
      gl_FragColor=vec4(mix(k*12.92,1.055*pow(max(k,0.),vec3(1./2.4))-.055,step(.0031308,k)),1.);}`,{T:null,A:null,B:null,D:null,px:new THREE.Vector2(),nf:new THREE.Vector2(),bloom:.5,exp0:1,hurt:0,sat:1.12,rad:0,t:0,useAo:1,tint:new THREE.Vector3(1,1,1),lift:new THREE.Vector3(),gain:new THREE.Vector3(1,1,1),rain:0,tt:0,sd:new THREE.Vector3(0,1,0),sc:new THREE.Vector3(),pr:new THREE.Vector2(1,1)});
  const fxaa=mat(`uniform sampler2D T;uniform vec2 px;float L(vec2 u){return dot(texture2D(T,u).rgb,vec3(.299,.587,.114));}void main(){float a=L(v-px),b=L(v+vec2(px.x,-px.y)),c=L(v+vec2(-px.x,px.y)),d=L(v+px),m=L(v);float mn=min(m,min(min(a,b),min(c,d))),mx=max(m,max(max(a,b),max(c,d)));if(mx-mn<max(.03,mx*.08)){gl_FragColor=vec4(texture2D(T,v).rgb,1.);return;}vec2 r=vec2(-((a+b)-(c+d)),(a+c)-(b+d));r=clamp(r/(min(abs(r.x),abs(r.y))+max((a+b+c+d)*.03,.008)),-8.,8.)*px;vec3 A=.5*(texture2D(T,v-r/6.).rgb+texture2D(T,v+r/6.).rgb),B=A*.5+.25*(texture2D(T,v-r*.5).rgb+texture2D(T,v+r*.5).rgb);float l=dot(B,vec3(.299,.587,.114));gl_FragColor=vec4(l<mn||l>mx?A:B,1.);}`,{T:null,px:new THREE.Vector2()});
  const S=new THREE.Scene(); S.add(quad); const run=(m,to)=>{quad.material=m;R.setRenderTarget(to);R.render(S,cam);};
  const P={ sun:new THREE.Vector3(0,1,0), fin:fin.uniforms, bloomTh:1.1, main,
    warm(){ const o=quad.material; for(const m of [ao,down,up,fin,fxaa]){quad.material=m;R.compile(S,cam);} quad.material=o; },
    size(w,h){ w=Math.max(8,w|0);h=Math.max(8,h|0); main.setSize(w,h);ldr.setSize(w,h);aoT.setSize(w>>1,h>>1); B.forEach((b,i)=>b.setSize(Math.max(2,w>>(i+1+1)),Math.max(2,h>>(i+1+1)))); U.forEach((b,i)=>b.setSize(B[i].width,B[i].height)); ao.uniforms.px.value.set(1/w,1/h);fin.uniforms.px.value.set(1/w,1/h);fxaa.uniforms.px.value.set(1/w,1/h); },
    render(exp){ const sh=R.shadowMap.autoUpdate; R.setRenderTarget(main); R.render(scene,camera); R.shadowMap.autoUpdate=false; const nf=[camera.near,camera.far],ty=Math.tan(camera.fov*Math.PI/360)/camera.zoom;
      if(q.aoN){ ao.uniforms.D.value=main.depthTexture;ao.uniforms.nf.value.set(...nf);ao.uniforms.pr.value.set(ty*camera.aspect,ty,camera.aspect,0); run(ao,aoT); }
      let src=main; for(let i=0;i<4;i++){ down.uniforms.T.value=src.texture;down.uniforms.px.value.set(.5/B[i].width*.9,.5/B[i].height*.9);down.uniforms.th.value=i?0:P.bloomTh;run(down,B[i]);src=B[i]; }
      let lo=B[3]; for(let i=2;i>=0;i--){ up.uniforms.T.value=lo.texture;up.uniforms.S.value=B[i].texture;up.uniforms.px.value.set(1/lo.width,1/lo.height);run(up,U[i]);lo=U[i]; }
      const f=fin.uniforms; f.T.value=main.texture;f.A.value=aoT.texture;f.B.value=U[0].texture;f.D.value=main.depthTexture;f.nf.value.set(...nf);f.exp0.value=exp;f.pr.value.set(ty*camera.aspect,ty);f.sd.value.copy(P.sun).transformDirection(camera.matrixWorldInverse);f.useAo.value=q.aoN?1:0;f.t.value=(f.t.value+1)%97; run(fin,q.fxaa?ldr:null); if(q.fxaa){fxaa.uniforms.T.value=ldr.texture;run(fxaa,null);} R.setRenderTarget(null); R.shadowMap.autoUpdate=sh; },
    dispose(){ [main,aoT,ldr,...B,...U].forEach(t=>t.dispose());main.depthTexture.dispose();[ao,down,up,fin,fxaa].forEach(m=>m.dispose()); } };
  return P;
}
