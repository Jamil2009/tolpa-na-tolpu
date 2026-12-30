// A fighter is a real rigid capsule that balances itself. Hits take its balance away, then physics does the rest.
import * as THREE from 'three';
import { RAPIER, P, GR, G, cast, castN, prop, removeProp } from './phys.js';
import { scene, camera, trash } from './gfx.js';
import { buildBody, buildWeapon, buildFood } from './models.js';
import { WEAPONS, ABILITIES } from './data.js';
import { ATK, CHAIN, WCHAIN, O } from './poses.js';
import { W, foes, hitstop, slowmo, newId } from './world.js';
import { V, clamp, lerp, damp, smooth, rnd, pick, angDiff } from './util.js';
import { emit, FX, wave, say, shake, screen, Ribbon, flashLight } from './fx.js';
import { play } from './audio.js';

const Q=()=>new THREE.Quaternion(), YUP=V(0,1,0), t1=V(),t2=V(),t3=V(),t4=V(),t5=V(),q1=Q(),q2=Q(),q3=Q(),e1=new THREE.Euler(),m1=new THREE.Matrix4();
const WORDS=['БАМ!','ХРЯСЬ!','ШМЯК!','БУМ!','ХЛОБЫСЬ!','БДЫЩ!','ТЫДЫЩ!'];
const barMat=new THREE.PlaneGeometry(1,1),DOWN={x:0,y:-1,z:0};

export class Fighter{
  constructor(def,team,pos,o={}){
    this.id=o.id||newId();this.rem=!!o.rem;this.net=null;this.nb=[];this.v0=o.variant||0;this.def=def;this.team=team;this.name=def.name;this.size=o.size||1;this.boss=!!o.boss;this.isPlayer=false;this.ally=team===0||!!W.pvp;
    this.maxHp=this.hp=def.hp*(o.hp||1);this.speed=def.speed;this.power=(def.power||1)*(o.power||1);
    const B=buildBody(def,o.variant||0);Object.assign(this,{rig:B.rig,root:B.root,bones:B.bones,mats:B.mats,J:B.J,mesh:B.mesh});this.parts=[];B.rig.traverse(m=>{if(m.isMesh&&m!==B.mesh)this.parts.push(m);});scene.add(this.root);
    const s=this.size;this.b=P.world.createRigidBody(RAPIER.RigidBodyDesc[o.rem?'kinematicPositionBased':'dynamic']().setTranslation(pos.x,pos.y+.6*s+.02,pos.z).setAngularDamping(.7).setCcdEnabled(true).setCanSleep(false));
    this.c=P.world.createCollider(RAPIER.ColliderDesc.capsule(.27*s,.30*s).setMass(10*s*s).setFriction(0).setRestitution(0).setCollisionGroups(GR.fighter),this.b);
    this.cp=V(pos.x,pos.y+.6*s,pos.z);this.pp=this.cp.clone();this.cq=Q();this.pq=Q();this.v=V();this.pv=V();
    this.yaw=o.yaw||0;this.move=V();this.sprint=false;this.ctrl=1;this.down=0;this.dead=false;this.gone=false;this.poise=this.maxPoise=o.boss?90:26;
    this.atk=null;this.chain=0;this.chainT=0;this.cd=0;this.charge=-1;this.abCd=0;this.buf=null;this.jumpB=0;this.coy=0;this.dive=0;this.stun=0;this.slowT=0;this.ghost=0;this.safe=0;this.prot=o.prot??.8;this.flash=0;this.combatT=0;this.airT=0;this.hits=new Set();this.barT=0;
    this.phase=rnd(6);this.sq=1;this.sqv=0;this.bx=0;this.bz=0;this.bvx=0;this.bvz=0;this.acc=V();this.tail=0;this.tailV=0;this.breath=rnd(6);
    const w=(l)=>this.root.localToWorld(l.clone());this.root.position.copy(pos);this.root.updateMatrixWorld(true);
    this.limb=[[-1,'arm',3],[1,'arm',5],[-1,'leg',7],[1,'leg',9]].map(([sd,k,bone])=>{const j=this.J[k],A=V(j[0][0]*sd,j[0][1],j[0][2]),E=V(j[1][0]*sd,j[1][1],j[1][2]),H=V(j[2][0]*sd,j[2][1],j[2][2]);return{sd,k,bone,A,a:A.distanceTo(E),b:E.distanceTo(H),u:E.clone().sub(A).normalize(),l:H.clone().sub(E).normalize(),rest:H,p:w(H),o:w(H),loc:H.clone(),el:E.clone()};});
    this.wdir=V(0,1,0);this.cloths=[];if(B.cape)this.cloths.push(new Cloth(this,B.cape,5,7,.54,.50));if(B.tails)this.cloths.push(new Cloth(this,B.tails,2,B.tails.n,B.tails.w,B.tails.len,-.09),new Cloth(this,B.tails,2,B.tails.n,B.tails.w,B.tails.len*.85,.09));
    this.bar=new THREE.Mesh(barMat,new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{v:{value:1},g:{value:1},c:{value:new THREE.Color(team===W.my?'#59e08a':o.boss?'#ff9b2f':'#ff4d5e')},a:{value:0},w:{value:o.boss?1.7:.85}},vertexShader:'varying vec2 u;uniform float w;void main(){u=uv;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*vec2(w,.105);gl_Position=projectionMatrix*m;}',fragmentShader:'varying vec2 u;uniform float v,g,a,w;uniform vec3 c;void main(){vec2 p=(u-.5)*vec2(w/.105,1.);p.x=max(abs(p.x)-(w/.105*.5-.5),0.);float d=length(p);if(d>.5)discard;vec3 k=u.x<v?c*(.8+.4*u.y):u.x<g?vec3(1.):vec3(.10,.08,.16);k=mix(k,vec3(.06,.04,.12),smoothstep(.34,.38,d));gl_FragColor=vec4(k,a);}'}));this.bar.renderOrder=15;this.bar.frustumCulled=false;scene.add(this.bar);
    if(o.tag??team===0){this.tag=nameTag(def.name);scene.add(this.tag);}
    this.setWeapon(o.weapon||null);W.fighters.push(this);
  }
  get pos(){return this.cp;}
  get alive(){return !this.dead&&!this.gone;}
  get human(){return this.isPlayer||!!this.net;}
  get can(){return this.alive&&this.down<=0&&this.stun<=0&&!this.heldBy;}
  fwd(o=V()){return o.set(Math.sin(this.yaw),0,Math.cos(this.yaw));}
  head(){return this.cp.clone().addScaledVector(YUP,.45*this.size);}

  // ---- things in the hands
  setWeapon(id){ if(this.weap){this.weap.removeFromParent();this.rib?.dispose();this.rib=null;} this.wid=id;this.weap=null;this.w=id?WEAPONS[id]:null; if(id){this.weap=buildWeapon(id);this.rig.add(this.weap);if(!this.w.gun)this.rib=new Ribbon(this.team===0?'#ffe9b0':'#ff9aa8',16,1.1);this.mag=this.w.mag||0;this.rel=0;} if(this===W.pl)W.on.weapon?.(); }
  dropWeapon(v){ if(!this.wid||this.rem&&W.client)return null; const id=this.wid,p=this.hand(-1); this.setWeapon(null); return dropItem(id,p,v||V(rnd(-2,2),4,rnd(-2,2))); }
  hand(s){return this.limb[s<0?0:1].p.clone();}

  // ---- commands from the player or the AI
  jump(){this.jumpB=.13;}
  attack(kind='light'){ this.buf={kind,t:.22,ck:kind==='heavy'&&this.charge>0?.75+this.charge:1};if(kind==='heavy')this.charge=-1; }
  start(n){ this.atkN=((this.atkN||0)+1)&255;const a=ATK[n];this.atk={n,a,t:0,hit:false,next:a.multi||0};this.hits.clear();this.charge=-1;
    const f=this.aim(a);const k=(this.w&&a.w?this.w.spd:1)*(this.ai&&this.team!==0?.80:1)*(this.slowT>0?.7:1);this.atk.sp=k; if(a.lunge){const d=this.fwd(t1);const cur=this.v.dot(d);const L=a.lunge*(f?clamp((f.pos.distanceTo(this.cp)-.75)/1.1,.15,1):1);this.push(d.x*Math.max(0,L-cur*.4),a.hop||0,d.z*Math.max(0,L-cur*.4));} else if(a.hop)this.push(0,a.hop,0);
    if(a.air)this.push(this.fwd(t1).x*5,n==='drop'?1.5:-2,t1.z*5);play('whoosh',this.cp,a.big?.75:1.05); }
  // turn to the best enemy in front of the stick/camera direction
  aim(a){ let best=null,bs=1e9;const d=this.move.lengthSq()>.05?t2.copy(this.move).normalize():this.isPlayer&&W.look?t2.copy(W.look):this.fwd(t2);for(const f of foes(this)){if(f.ghost>0)continue;t3.copy(f.pos).sub(this.cp);t3.y=0;const L=t3.length();if(L>3.6)continue;const c=t3.divideScalar(L||1).dot(d);if(c<-.15&&L>1.5)continue;const s=L*(1.6-c)+(f.down>0?1.2:0)+(f.safe>0?5:0);if(s<bs){bs=s;best=f;}} if(best){t3.copy(best.pos).sub(this.cp);this.yaw=Math.atan2(t3.x,t3.z);}else if(this.move.lengthSq()>.05)this.yaw=Math.atan2(this.move.x,this.move.z);else if(this.isPlayer&&W.look)this.yaw=Math.atan2(W.look.x,W.look.z); return best; }
  push(x,y,z){if(this.rem){W.vis||W.net?.call(this,'push',[x,y,z]);return;}if(y>1)this.noSnap=.22;const v=this.b.linvel();this.b.setLinvel({x:v.x+x,y:v.y+y,z:v.z+z},true);}

  // states that others put on this fighter; in an online match they travel to the computer that moves him
  mod(o){ if(W.vis)return;for(const k in o)this[k]=k==='ctrl'?Math.min(this.ctrl,o[k]):k==='atk'?null:o[k]?Math.max(this[k]||0,o[k]):0;if(this.rem)W.net?.call(this,'mod',[o]); }
  // ---- taking a hit
  hit(src,o){ if(W.vis)return false;const m=W.mute;W.mute=0;const r=this.take(src,o);if(r&&m)W.rec?.('h',o.p||this.cp,o.dir,1,'#ffd98a');W.mute=m;return r; }
  take(src,o){ if(!this.alive||this.ghost>0||this.safe>0||this.prot>0)return false; const d=o.dir,s=this.size;
    if(W.client){this.flash=1;this.barT=3.5;this.combatT=4;if(this.rem){if(!src)return false;W.net.hit(this,o);W.on.hit?.(src,this,o.dmg||0,this.hp<=(o.dmg||0));return true;}W.net.hit(this,o,1);}
    let dmg=(o.dmg||0)*(o.friendly||W.pvp&&!this.human?1:this.human?.62:this.team===0?.8:1)*(src?.ai&&src.team===0?.55:1); if(!W.client)this.hp-=dmg;this.flash=1;this.barT=3.5;this.combatT=4;if(o.self){if(this.hp<=0)this.die(src);return true;}if(o.slow)this.mod({slowT:o.slow});if(o.stun)this.mod({stun:this.boss?o.stun*.4:o.stun,atk:0});
    this.poise-=dmg*(o.poise??1);const dying=this.hp<=0&&!W.client,kd=dying||(typeof o.kd==='number'?Math.random()<o.kd:o.kd)||this.poise<=0||this.airT>.12||this.dive; const f=(o.f||0)*(dying?1.25:1)/Math.pow(s,1.3),pt=o.p||this.cp;
    if(kd&&!(this.boss&&!dying&&this.poise>0)){this.knock(d,f,o.up??f*.4,pt,dying?9:o.down??1.15);}
    else if(f){this.push(d.x*f*.8,(o.up||0)*.35,d.z*f*.8);this.mod({ctrl:.30});if(!this.rem)this.b.applyTorqueImpulse({x:d.z*f*.35*s,y:rnd(-.5,.5)*f*.2,z:-d.x*f*.35*s},true);if(!this.boss||f>9){this.mod(this.atk&&!this.atk.hit?{cd:.16,atk:0}:{cd:.16});}this.bvx+=d.dot(this.fwd(t4))*f*.9;this.bvz+=rnd(-1,1)*f*.4;}
    if(this.isPlayer)this.ouch(dmg);else if(this.rem)W.net?.call(this,'ouch',[dmg]);
    if(dying)this.die(src); if(src&&dmg>0)W.on.hit?.(src,this,dmg,dying); return true; }
  ouch(dmg){screen.hurt=Math.min(1,screen.hurt+dmg/38);shake.add(.12+dmg*.012);this.flash=1;this.combatT=4;W.on.hurt?.();}
  knock(d,f,up,p,t){ if(this.rem){if(W.vis)return;W.net?.call(this,'knock',[[d.x,0,d.z],f,up,t]);this.poise=this.maxPoise;this.down=Math.max(this.down,.4);this.flyT=f>8?1.2:.35;this.fh=new Set([this]);return;} if(this.held)this.drop();this.poise=this.maxPoise;this.atk=null;this.charge=-1;this.dive=0;this.ctrl=0;this.down=Math.max(this.down,t);this.c.setFriction(.62);this.c.setRestitution(.42);const v=this.b.linvel();this.b.setLinvel({x:v.x*.25+d.x*f,y:Math.max(up,v.y*.3+up),z:v.z*.25+d.z*f},true);
    const k=clamp(f*.95,2,13)/Math.sqrt(this.size);this.b.setAngvel({x:d.z*k+rnd(-2,2),y:rnd(-4,4),z:-d.x*k+rnd(-2,2)},true);this.flyT=f>8?1.2:.35;this.fh=new Set([this]);play('yelp',this.cp,1.25-this.size*.25);if(this.wid&&Math.random()<(this.isPlayer?.22:.5))this.dropWeapon(V(d.x*f*.5+rnd(-2,2),5,d.z*f*.5+rnd(-2,2))); }
  splat(d){ if(W.client){W.net.claim('hs',+d.toFixed(1));this.flash=1;return;}this.hp=Math.max(this.lastBy&&this.team!==0?0:1,this.hp-d);this.flash=1;this.barT=3;if(this.hp<=0)this.die(this.lastBy);else if(this.isPlayer)W.on.hurt?.(); }
  die(src){ if(this.dead)return;this.dead=true;this.deadT=0;this.hp=0;this.by=src;if(this.wid)this.dropWeapon();if(this.held)this.drop();W.on.ko?.(this,src); }
  revive(p,hp){ this.hp=hp;this.down=0;this.ctrl=1;this.prot=1.6;this.b.setTranslation({x:p.x,y:p.y+.8,z:p.z},true);this.b.setLinvel({x:0,y:0,z:0},true);this.b.setAngvel({x:0,y:0,z:0},true);this.b.setRotation({x:0,y:0,z:0,w:1},true);this.cp.set(p.x,p.y+.8,p.z);this.pp.copy(this.cp);this.limb.forEach(l=>{l.p.copy(this.cp);l.o.copy(this.cp);});this.c.setFriction(0);this.c.setRestitution(0); }

  // ---- picking up, carrying and throwing
  grab(){ if(!this.can||this.atk)return; if(this.held){this.throwHeld();return;}
    let best=null,bd=1.9;const f=this.fwd(t1); for(const o of P.props){if(o.dead)continue;const d=t2.copy(o.cp).sub(this.cp);d.y*=.5;let L=d.length();if(!o.weapon){if(o.mass>14)continue;L+=.35;}if(L<bd){bd=L;best=o;}} for(const o of foes(this)){if(o.boss||o.safe>0||o.ghost>0)continue;const d=t2.copy(o.pos).sub(this.cp),L=d.length()+(o.down>0?-.1:.15);if(L<Math.min(bd,1.45)&&(L<.9||d.normalize().dot(f)>.2)){bd=L;best=o;}}
    if(!best)return false; if(best.weapon){const id=best.weapon;if(this.wid)this.dropWeapon(V(0,3,0).addScaledVector(f,-1.5));if(W.client)W.net.claim('gw',best.nid);removeItem(best);this.setWeapon(id);play('pick');this.sqv+=2;return true;}
    if(this.wid)this.dropWeapon(V(0,3,0).addScaledVector(f,-2)); if(W.client)W.net.claim('g',best instanceof Fighter?1:0,best.id||best.nid);this.held=best;this.heldAt=W.t;play('pick');this.holdT=0; if(best instanceof Fighter){best.heldBy=this;best.ctrl=0;best.down=Math.max(best.down,.5);best.atk=null;best.c.setCollisionGroups(GR.held);play('yelp',best.cp,1.3);}else{best.col.setCollisionGroups(GR.held);best.by=this;} return true; }
  drop(q){ const h=this.held;this.held=null;if(!h)return;if(W.client&&!q&&!this.rem)W.net.claim('gd');if(h instanceof Fighter){h.heldBy=null;h.c.setCollisionGroups(GR.fighter);}else if(h.body)h.col.setCollisionGroups(GR.prop); }
  throwHeld(){ const h=this.held;if(!h)return;this.aimThrow();this.drop(1);const d=this.isPlayer&&W.look&&!this.thAim?t1.copy(W.look):this.fwd(t1);this.yaw=Math.atan2(d.x,d.z);const pw=12.5*Math.min(1.15,this.power),up=4.6;this.atkThrow=.28;play('whoosh',this.cp,.8);this.bvx+=5;if(W.client)W.net.claim('gt',h instanceof Fighter?1:0,h.id||h.nid,d.x,d.z,pw,up);this.toss(h,d,pw,up); }
  toss(h,d,pw,up){ if(h instanceof Fighter&&h.rem&&W.client)return;
    if(h instanceof Fighter){h.knock(d,pw,up,h.cp,1.4);h.flyT=1.4;h.thrown=this;h.fh=new Set([h,this]);}else{h.body.setLinvel({x:d.x*pw,y:up,z:d.z*pw},true);h.body.setAngvel({x:d.z*9,y:rnd(-3,3),z:-d.x*9},true);h.by=this;h.hits.clear();h.hot=1.6;h.live=2;} }
  aimThrow(){ this.thAim=null;let bs=1e9;const l=this.isPlayer&&W.look?W.look:this.fwd(t2);for(const f of foes(this)){if(f===this.held)continue;t3.copy(f.pos).sub(this.cp);t3.y=0;const L=t3.length(),c=t3.divideScalar(L).dot(l);if(c<.6||L>14)continue;const s=L*(2-c);if(s<bs){bs=s;this.thAim=f;}} if(this.thAim){t3.copy(this.thAim.pos).sub(this.cp);this.yaw=Math.atan2(t3.x,t3.z);} }

  // ---- one physics step
  step(dt){
    if(this.gone)return; const b=this.b,s=this.size,vv=b.linvel(),pp=b.translation();this.pv.copy(this.v);this.v.set(vv.x,vv.y,vv.z);this.prot-=dt;this.cd-=dt;this.abCd-=dt;this.chainT-=dt;this.combatT-=dt;this.barT-=dt;this.flash=Math.max(0,this.flash-dt*7);this.jumpB-=dt;this.coy-=dt;if(this.fly>0){this.fly-=dt;if(this.gr&&this.airT<.01&&this.v.y<1)this.fly=0;}if(this.atkThrow>0)this.atkThrow-=dt;
    for(const k of ['slowT','ghost','safe','stun'])if(this[k]>0){this[k]-=dt;if(this[k]<=0)this['end_'+k]?.();}
    if(this.poise<this.maxPoise)this.poise+=dt*7;
    const h=castN(pp,DOWN,(W.holes||W.killY!==undefined?8:4)*s,G.STATIC|G.PROP,this.c);this.gy=h?pp.y-h.timeOfImpact:-50;const was=this.gr,ny=h?h.normal.y:1;this.noSnap=(this.noSnap||0)-dt;const vn=h?vv.x*h.normal.x+vv.y*ny+vv.z*h.normal.z:0;
    this.gr=!!h&&(h.timeOfImpact<.665*s&&vn<3.2||was&&this.noSnap<=0&&h.timeOfImpact<.97*s&&this.down<=0&&!this.dive);if(h&&ny>.5){this.nx=h.normal.x;this.ny=ny;this.nz=h.normal.z;}else{this.nx=this.nz=0;this.ny=1;}this.toi=h?h.timeOfImpact:9;
    if(pp.y<(W.killY??-8)){this.fell();return;}
    if(this.gr){if(!was&&this.pv.y<-3.5){const k=clamp(-this.pv.y/13,.2,1.4);this.sqv-=k*9;FX.dust(t1.set(pp.x,this.gy+.05,pp.z),k,W.dust);play('land',this.cp,k);this.onLand?.(k);if(this.pv.y<-19.5&&this.down<=0&&!this.dead&&!this.boss){this.knock(t2.copy(this.v).setY(0).normalize(),1.5,2.5,this.cp,.55);say('ШЛЁП!',this.head().add(t3.set(0,.6,0)),'#fff',.9);}}this.airT=0;this.coy=.11;}else this.airT+=dt;
    if(this.heldBy){const o=this.heldBy;if(!o.alive||o.down>0||o.held!==this){this.heldBy=null;this.c.setCollisionGroups(GR.fighter);}else{const y=o.cp.y+.98*o.size+.12*s;b.setTranslation({x:o.cp.x,y,z:o.cp.z},true);b.setLinvel({x:o.v.x,y:0,z:o.v.z},true);q1.setFromAxisAngle(YUP,o.yaw+Math.PI/2).multiply(q2.setFromAxisAngle(t1.set(0,0,1),Math.PI/2));b.setRotation(q1,true);b.setAngvel({x:0,y:0,z:0},true);this.holdFor=(this.holdFor||0)+dt;if(this.holdFor>2.6){this.holdFor=0;o.drop();this.down=.2;o.hit(this,{dmg:3,dir:t2.set(-Math.sin(o.yaw),0,-Math.cos(o.yaw)),f:4,kd:0});}return;}}else this.holdFor=0;
    if(this.held&&!(this.held instanceof Fighter)){const o=this.held;if(!o.body){this.held=null;}else{o.body.setTranslation({x:this.cp.x,y:this.cp.y+.78*s+o.r*.8,z:this.cp.z},true);o.body.setLinvel({x:this.v.x,y:0,z:this.v.z},true);o.body.setAngvel({x:0,y:0,z:0},true);o.live=2;}}
    // impacts while tumbling
    if(this.down>0||this.dead){const dv=t1.copy(this.v).sub(this.pv).length();if(dv>5.5&&this.airT<9){const k=clamp(dv/14,.3,1.3);FX.dust(this.cp,k,W.dust);play(dv>10?'heavy':'land',this.cp,k);this.sqv-=k*4;if(dv>10)shake.add(.12);}
      const dh=Math.hypot(this.pv.x,this.pv.z)-Math.hypot(this.v.x,this.v.z);if(dh>6.8&&!this.dead&&(this.splT||0)<W.t){this.splT=W.t+.7;this.sqv-=10;const n=t2.copy(this.pv).setY(0).normalize().clone();FX.hit(this.cp.clone().addScaledVector(n,.3),n,1.3,'#fff');play('heavy',this.cp,1.1);say(pick(['ШМЯК!','ОБ СТЕНУ!','ХРУСЬ!']),this.head().add(t3.set(0,.5,0)),'#ffd21e',1);this.splat(6+dh*.7);}}
    if(this.dead){this.deadT+=dt;this.flyT-=dt;if(W.client)return;if(this.deadT>2.3&&this.v.lengthSq()<3||this.deadT>5)this.remove(true);return;}
    if(this.down>0){this.down-=dt;this.flyT-=dt;const w=b.angvel(),sp=this.v.length();if(this.down<=0&&this.stun<=0){if(this.gr&&sp<4.2||this.airT<.05&&sp<2){this.getup();}else this.down=.06;}else if(this.stun>0&&this.down<.2)this.down=.2;return;}
    this.ctrl=Math.min(1,this.ctrl+dt*(this.gr?1.9:.9));const ct=this.ctrl,stunned=this.stun>0;
    // attack timeline
    if(this.buf){this.buf.t-=dt;if(this.buf.t<=0)this.buf=null;}
    if(this.atk)this.runAttack(dt); if(!this.atk&&this.buf&&!stunned&&this.cd<=0&&!this.held&&this.ghost<=0)this.pickAttack();
    if(this.charge>=0){this.charge+=dt;if(this.charge>.75)this.charge=.75;}
    if(this.w?.gun){this.rate=(this.rate||0)-dt;if(this.rel>0){this.rel-=dt;if(this.rel<=0){this.mag=this.w.mag;if(this===W.pl)W.on.weapon?.();}}}
    // running
    let sp=this.speed*(this.sprint&&!this.held?1.28:1)*(this.slowT>0?.42:1)*(this.atk?(this.atk.a.air?1:.28):1)*(this.charge>=0?.5:1)*(this.held?.72:1)*(this.w?.gun?.92:1)*(this.ghost>0?1.2:1);if(stunned)sp=0;
    const wi=W.wind,mx=this.move.x*sp+(wi?wi.x:0),mz=this.move.z*sp+(wi?wi.z:0),ac=(this.gr?this.move.lengthSq()>.01?48:58:this.fly>0?1.5:wi?22:15)*dt*ct*ct*(this.atk&&!this.atk.a.air?.35:1)*(W.ice&&this.gr?.3:1);let dx=mx-this.v.x,dz=mz-this.v.z;const L=Math.hypot(dx,dz);if(L>1e-4&&!this.dive){const k=Math.min(1,ac/L);b.setLinvel({x:this.v.x+dx*k,y:this.v.y,z:this.v.z+dz*k},true);}
    this.climbT=(this.climbT||0)-dt;if(this.gr&&!this.dive&&this.noSnap<=0&&!(this.atk&&this.atk.a.hop)){const v=b.linvel(),gap=this.toi-.6*s*(1+.12*(1-this.ny));if(this.ny<.996||gap>.05||v.y>.4)b.setLinvel({x:v.x,y:-(v.x*this.nx+v.z*this.nz)/this.ny-clamp(gap,0,.4)*13,z:v.z},true);}
    if(this.move.lengthSq()>.15&&!stunned&&!this.dive)this.scale(pp,s);
    if(!this.gr&&this.v.y<-6)this.stomp();
    if(this.move.lengthSq()>.02&&!this.atk&&!stunned&&!this.dive&&!(this.isPlayer&&this.w?.gun))this.yaw+=angDiff(this.yaw,Math.atan2(this.move.x,this.move.z))*damp(this.gr?17:8,dt);
    if(this.isPlayer&&this.w?.gun&&W.look&&!this.atk&&!this.dive)this.yaw+=angDiff(this.yaw,Math.atan2(W.look.x,W.look.z))*damp(20,dt);
    // jump, then dive on the second press
    if(this.jumpB>0&&!stunned){if(this.coy>0&&!this.dive){this.jumpB=0;this.coy=0;const v=b.linvel();b.setLinvel({x:v.x,y:8.7*(this.slowT>0?.75:1),z:v.z},true);this.noSnap=.3;this.gr=false;this.sqv+=7;play('jump',this.cp);FX.dust(t1.set(pp.x,this.gy+.05,pp.z),.5,W.dust);}else if(this.airT>.12&&!this.dive&&!this.atk&&!this.held){this.jumpB=0;this.startDive();}}
    if(this.dive){this.dive+=dt;this.tackle();if(this.gr&&this.dive>.18){const v=b.linvel();b.setLinvel({x:v.x*.965,y:v.y,z:v.z*.965},true);if(Math.hypot(v.x,v.z)<2.2||this.dive>1.15){this.dive=0;this.ctrl=.4;this.push(0,3,0);}else if(Math.random()<.4)FX.dust(t1.set(pp.x,this.gy+.05,pp.z),.35,W.dust);}}
    // balance: torque towards the wanted attitude
    const hs=Math.hypot(this.v.x,this.v.z);let pitch=this.gr?clamp(hs*.022,0,.22):clamp(-this.v.y*.012,-.18,.2);if(this.dive)pitch=1.42;else if(this.atk?.n==='drop')pitch=-1.05;let roll=0;if(stunned){roll=Math.sin(W.t*5+this.breath)*.22;pitch=Math.cos(W.t*4+this.breath)*.18;}
    q1.setFromAxisAngle(YUP,this.yaw+(this.spinA||0)).multiply(q2.setFromEuler(e1.set(pitch,0,roll+clamp(-angDiff(this.lyaw??this.yaw,this.yaw)/dt*.02,-.2,.2))));this.lyaw=lerp(this.lyaw??this.yaw,this.yaw,.25);
    const r=b.rotation();q2.set(-r.x,-r.y,-r.z,r.w);q3.copy(q1).multiply(q2);if(q3.w<0)q3.set(-q3.x,-q3.y,-q3.z,-q3.w);const an=2*Math.acos(clamp(q3.w,-1,1)),sn=Math.sqrt(Math.max(1e-9,1-q3.w*q3.w)),gain=an*(6+20*ct),w=b.angvel(),kk=clamp(.10+.42*ct*ct);b.setAngvel({x:lerp(w.x,q3.x/sn*gain,kk),y:lerp(w.y,q3.y/sn*gain,kk),z:lerp(w.z,q3.z/sn*gain,kk)},true);
    // footsteps
    if(this.gr&&hs>.6){const o=this.phase;this.phase+=hs*dt*2.55/s;if(Math.floor(o/Math.PI)!==Math.floor(this.phase/Math.PI)&&hs>2){play('step',this.cp);if(this.sprint&&hs>6)FX.dust(t1.set(pp.x,this.gy+.05,pp.z),.28,W.dust);}}
  }
  getup(){this.down=0;this.ctrl=.12;this.c.setFriction(0);this.c.setRestitution(0);this.push(0,3.6,0);this.prot=Math.max(this.prot,this.isPlayer?.7:.25);this.sqv+=5;const r=this.b.rotation();q1.set(r.x,r.y,r.z,r.w);t1.set(0,0,1).applyQuaternion(q1);if(Math.hypot(t1.x,t1.z)>.3&&!this.isPlayer)this.yaw=Math.atan2(t1.x,t1.z);this.thrown=null;}
  // thrown by a spring: flies exactly along the arc, the stick only bends it a little
  launch(x,y,z,T){if(this.rem){W.vis||W.net?.call(this,'launch',[x,y,z,T]);return;}this.atk=null;this.dive=0;this.jumpB=0;this.coy=0;this.fly=T||.8;this.b.setLinvel({x,y,z},true);this.gr=false;this.airT=.2;this.sqv+=9;if(Math.hypot(x,z)>.5)this.yaw=Math.atan2(x,z);}
  // a low step is walked over, a ledge at arm's length is climbed
  scale(pp,s){ if(this.climbT>0)return;const m=t1.copy(this.move).setY(0).normalize(),X=m.x,Z=m.z,feet=pp.y-.6*s;
    if(this.gr){const f=castN({x:pp.x,y:feet+.10,z:pp.z},m,.30*s+.24);if(!f||f.normal.y>.55)return;const k=.30*s+.30,q=castN({x:pp.x+X*k,y:feet+.62,z:pp.z+Z*k},DOWN,.6);if(!q||q.timeOfImpact<.02||q.normal.y<.7)return;const r=.62-q.timeOfImpact;if(r<.05||r>.52)return;const v=this.b.linvel();this.b.setLinvel({x:Math.abs(v.x)>1.5?v.x:X*2.4,y:Math.sqrt(52*(r+.10)),z:Math.abs(v.z)>1.5?v.z:Z*2.4},true);this.noSnap=.16;this.climbT=.16;return;}
    if(this.airT<.10||this.v.y>5.5||this.fly>0||this.held||this.atk&&this.atk.a.air)return;const f=castN({x:pp.x,y:pp.y+.2*s,z:pp.z},m,.30*s+.36);if(!f||Math.abs(f.normal.y)>.5||-(f.normal.x*X+f.normal.z*Z)<.45)return;const k=f.timeOfImpact+.34,q=castN({x:pp.x+X*k,y:pp.y+1.35*s,z:pp.z+Z*k},DOWN,1.4*s);if(!q||q.timeOfImpact<.05||q.normal.y<.75)return;const r=1.95*s-q.timeOfImpact;if(r<.2)return;
    this.b.setLinvel({x:X*1.1,y:Math.sqrt(52*(r+.16)),z:Z*1.1},true);this.climbT=.55;this.climbA=.42;this.atk=null;this.noSnap=.3;this.yaw=Math.atan2(X,Z);this.sqv+=5;play('jump',this.cp,.8);FX.dust(t2.set(pp.x+X*.4,pp.y+.5*s,pp.z+Z*.4),.4,W.dust); }
  // jumping on a head
  stomp(){ for(const f of foes(this)){if(f.down>0||f.ghost>0||(f.stT||0)>W.t)continue;const dy=this.cp.y-f.cp.y;if(dy<.65*f.size||dy>1.45*f.size||Math.hypot(f.cp.x-this.cp.x,f.cp.z-this.cp.z)>.52*f.size+.1)continue;f.stT=W.t+.6;const d=this.fwd(t4).clone();if(f.hit(this,{dmg:12*this.power,dir:d,f:2.5,up:0,kd:.35,p:f.head()})){f.sqv-=15;f.mod({slowT:.8});}this.b.setLinvel({x:this.v.x*.7,y:8.6,z:this.v.z*.7},true);this.noSnap=.3;this.airT=.05;this.dive=0;this.sqv+=6;play('boing',f.cp);FX.hit(f.head(),d,1.2,'#fff');say('ПЛЮХ!',f.head().add(t3.set(0,.7,0)),'#7de0ff',1);if(this.isPlayer)hitstop(.05);return;} }
  startDive(){this.dive=.001;const d=this.move.lengthSq()>.05?t1.copy(this.move).normalize():this.fwd(t1);this.yaw=Math.atan2(d.x,d.z);const v=this.b.linvel();this.b.setLinvel({x:v.x*.55+d.x*7,y:Math.max(v.y,2.7),z:v.z*.55+d.z*7},true);this.hits.clear();play('whoosh',this.cp,.8);}
  tackle(){ for(const f of foes(this)){if(this.hits.has(f)||f.pos.distanceTo(this.cp)>.95*(this.size+f.size)/1.7)continue;this.hits.add(f);const d=t1.set(this.v.x,0,this.v.z).normalize().clone();if(f.hit(this,{dmg:9*this.power,dir:d,f:7.5,up:3.5,kd:1,p:f.cp})){FX.hit(f.cp,d,1.1);play('punch',f.cp);shake.add(.2);if(this.isPlayer)hitstop(.05);}} }
  fell(){ if(this.gone)return;if(W.client){if(this.dead)return;play('yelp',null,.8);W.net.claim('fell');W.on.fell?.(this);this.revive(W.safeSpot?.()||V(),this.hp);return;}play('yelp',null,.8);if(this.ally&&!this.dead){this.hp-=this.maxHp*.25;W.on.fell?.(this);if(this.hp>0){const p=W.safeSpot?.()||V();this.revive(p,this.hp);return;}}if(!this.dead){this.dead=true;W.on.ko?.(this,this.lastBy||null,true);}this.remove(false); }

  pickAttack(){ const k=this.buf.kind,ck=this.buf.ck||1;this.buf=null;this.choose(k);if(this.atk)this.atk.ck=ck*(this.rocket&&this.atk.a.big?1.45:1); }
  choose(k){ const g=this.w?.gun,m=this.w&&!g; if(k==='kick'){this.start(this.gr?(this.chain>=2&&this.chainT>0?'round':'kick'):'drop');this.chain=0;return;}
    if(k==='heavy'){this.start(!this.gr?(m?'smash':'drop'):m?'whirl':'mega');return;} if(k in ATK){this.start(k);return;}
    if(g){this.start('bash');return;} if(!this.gr&&this.airT>.1){this.start(m?'smash':'drop');return;}
    if(!m&&this.sprint&&Math.hypot(this.v.x,this.v.z)>this.speed*1.1){this.start('charge');return;}
    const c=m?WCHAIN:CHAIN;if(this.chainT<=0)this.chain=0;this.start(c[this.chain%c.length]);this.chain=(this.chain+1)%c.length; }
  runAttack(dt){ const A=this.atk,a=A.a;A.t+=dt*A.sp;const p=A.t/a.t;if(a.spin)this.spinA=p<1?-Math.PI*2*a.spin*smooth(.18,.88,p):0;if(a.multi&&A.t>A.next){A.next+=a.multi;this.hits.clear();play('whoosh',this.cp);}
    if(p>=a.hit[0]&&p<=a.hit[1])this.strike(a,A); if(a.quake&&!A.q&&(a.air?this.gr&&A.t>.12:p>.56)){A.q=true;this.quake(a.quake);}
    if(A.t>=a.next){this.chainT=.38;if(this.buf&&!a.air){this.atk=null;this.spinA=0;this.pickAttack();return;}} if(p>=1||(a.air&&this.gr&&A.t>.16)){this.atk=null;this.spinA=0;this.cd=a.air?.12:.03;if(A.n==='drop'&&this.gr){this.down=.32;this.c.setFriction(.6);this.ctrl=0;}} }
  quake(k){const f=this.fwd(t1),p=t2.copy(this.cp).addScaledVector(f,1.15).setY(this.gy+.05).clone();wave(p,{r:1.5+k*.7,c:'#ffe2ae',life:.4});FX.dust(p,1+k*.4,W.dust);shake.add(.18*k);play('land',p,1.3);}
  strike(a,A){ const r=a.reach*(a.w?1:this.size**.6)+(a.w&&this.w?this.w.len*.72:0),f=this.fwd(t5);let any=false;
    for(const o of foes(this)){if(this.hits.has(o)||o.ghost>0)continue;t1.copy(o.cp).sub(this.cp);const dy=Math.abs(t1.y);t1.y=0;const L=t1.length(),ed=L-.30*o.size;if(ed>r-.3||dy>1.3*Math.max(1,this.size))continue;const d=t1.divideScalar(L||1).clone();if(d.dot(f)<a.arc&&L>.55)continue;this.hits.add(o);
      const wd=a.w&&this.w?this.w.dmg:1,kb=a.w&&this.w?this.w.kb:1,ck=A.ck||1,pt=o.cp.clone().addScaledVector(d,-.28*o.size).setY(Math.min(o.cp.y+.35,this.cp.y+.25));const dir=a.spin>1?d.clone().applyAxisAngle(YUP,-.5):d;
      const sv=clamp((this.v.x*d.x+this.v.z*d.z-4.5)*.08,0,.5);if(o.hit(this,{dmg:a.dmg*wd*this.power*ck*(1+sv*.6),dir,f:a.f*kb*ck*(1+sv),up:a.up*(ck>1?1.1:1),kd:a.kd,p:pt})){any=true;const big=a.big||0;FX.hit(pt,d,big?1.5+big*.3:1);const s=a.w&&this.wid?{crowbar_01:'metal',sledgehammer_01:'heavy',baseball_bat:'wood',plunger:'boing',rubber_duck_toy:'squeak',croissant:'boing'}[this.wid]||'wood':a.snd;play(s,pt,big?.9:1.05);if(a.w)play('punch',pt,.8);
        if(big||o.dead){if(this.isPlayer||o.isPlayer||Math.random()<.35)say(pick(WORDS),pt.clone().setY(pt.y+.55),pick(['#ffd21e','#ff5a7a','#4fd8ff','#ff9b2f']),big>1?1.25:1);flashLight(pt,'#ffe0a0',18,.14,6);}
        if(this.isPlayer){hitstop(big?.075+.02*big:.042);shake.add(big?.42:.17);this.b.setLinvel({x:this.v.x*.55,y:this.v.y,z:this.v.z*.55},true);W.kick=big?1:.4;}else if(o.isPlayer)hitstop(.04);}else FX.dust(pt,.3); }
    // furniture flies too
    for(const o of P.props){if(this.hits.has(o)||o===this.held||o.weapon&&!a.w)continue;t1.copy(o.cp).sub(this.cp);const dy=Math.abs(t1.y);t1.y=0;const L=t1.length();if(L-o.r*.7>r-.35||dy>1.4)continue;const d=t1.divideScalar(L||1);if(d.dot(f)<a.arc)continue;this.hits.add(o);const k=clamp(a.f*(a.w&&this.w?this.w.kb:1)*(A.ck||1)*7.5/o.mass,.4,13);play(o.snd||'wood',o.cp);poke(this,o,[d.x*k*o.mass,(2+k*.25)*o.mass*.6,d.z*k*o.mass],[o.cp.x-d.x*o.r*.5,o.cp.y+.12,o.cp.z-d.z*o.r*.5],a.dmg*(a.w&&this.w?this.w.dmg:1)*(A.ck||1),1.4);FX.hit(t2.copy(o.cp).addScaledVector(d,-o.r*.6),d,.8,'#fff');if(this.isPlayer)shake.add(.12);}
    return any; }

  // ---- shooting
  shoot(dir,from){ const w=this.w;if(!w?.gun||!this.can||this.rate>0||this.rel>0||this.atk||this.ghost>0)return false;if(this.mag<=0){this.reload();return false;}this.mag--;this.rate=w.rate*(this.ai?1.9:1);const L=[];for(let i=0;i<w.pellets;i++){const d=dir.clone();const s=w.spread*(this.ai?3.2:1);d.x+=rnd(-s,s);d.y+=rnd(-s,s)*.7;d.z+=rnd(-s,s);d.normalize();L.push(d);}this.blast(L,dir);
    this.recoil=1;this.bvx-=w.kb*3;if(this.isPlayer){shake.add(w.pellets>1?.4:.10);W.kick=w.pellets>1?.9:.22;W.on.weapon?.();}if(w.pellets>1)this.push(-dir.x*2.4,0,-dir.z*2.4);if(this.mag<=0)this.reload();return true; }
  // the shot itself: on other screens the same lines are drawn without damage
  blast(L,dir){ const w=this.w;if(!w?.gun)return;const mz=this.muzzle();W.rec?.('b',this.id,L);const m=W.mute;W.mute=1;this.recoil=1;for(const d of L)W.bullet(this,mz,d,w);
    emit({p:mz,n:3,k:'spark',c:['#fff','#ffc45a'],hot:3,v:1.5,d:dir.clone().multiplyScalar(3),s:.42,grow:.2,life:.07,add:1});emit({p:mz,n:2,k:'smoke',c:'#cfc8bd',v:.5,d:dir.clone().multiplyScalar(1.6),s:.16,grow:2.6,life:.4,al:.4});flashLight(mz,'#ffb95a',14,.07,7);play(this.wid,this.cp);W.mute=m; }
  reload(){if(!this.w?.gun||this.rel>0||this.mag>=this.w.mag)return;this.rel=this.w.reload;play('reload',this.cp);if(this===W.pl)W.on.weapon?.();}
  muzzle(){const h=this.limb[0].p;return h.clone().addScaledVector(this.wdirW||YUP,this.wid==='pistol'?.3:.7);}

  // ---- drawing: physics pose + living limbs
  draw(al,dt){
    if(this.gone)return; const s=this.size,R=this.root;R.position.lerpVectors(this.pp,this.cp,al);R.quaternion.slerpQuaternions(this.pq,this.cq,al);R.position.addScaledVector(t1.set(0,1,0).applyQuaternion(R.quaternion),-.6*s);R.scale.setScalar(s*(this.dead&&this.deadT>2?1:1));
    // squash and stretch, bean wobble from acceleration
    this.sqv+=((1-this.sq)*320-this.sqv*15)*dt;this.sq=clamp(this.sq+this.sqv*dt,.62,1.36);t1.copy(this.v).sub(this.pv).multiplyScalar(60);this.acc.lerp(t1,damp(18,dt));q1.copy(R.quaternion).invert();t1.copy(this.acc).applyQuaternion(q1);this.bvx+=(-t1.z*.055-this.bx*170-this.bvx*9)*dt*1;this.bvz+=(t1.x*.055-this.bz*170-this.bvz*9)*dt;this.bvx=clamp(this.bvx,-9,9);this.bvz=clamp(this.bvz,-9,9);this.bx=clamp(this.bx+this.bvx*dt*1.4,-.55,.55);this.bz=clamp(this.bz+this.bvz*dt*1.4,-.55,.55);
    const limp=this.down>0||this.dead||!!this.heldBy,hs=Math.hypot(this.v.x,this.v.z),k=clamp(hs/this.speed),o=O,T=W.t+this.breath;o.tw=o.ln=o.rl=0;o.kA=24;o.kL=30;o.st=1;o.fist=1;o.wd.set(-.18,.9,.30);
    const L=this.limb,sn=Math.sin(this.phase),cs=Math.cos(this.phase),J=this.J,zz=this.def.suit==='zombie',dn=this.def.species==='dino';
    for(const l of L){const g=l.k==='arm'?(l.sd<0?o.hr:o.hl):(l.sd<0?o.fr:o.fl);g.copy(l.rest);}
    const fy=J.leg[2][1],amp=.23*k;o.fr.z+=cs*amp;o.fr.y=fy+Math.max(0,-sn)*.17*k;o.fl.z-=cs*amp;o.fl.y=fy+Math.max(0,sn)*.17*k;let bob=Math.abs(sn)*.045*k;
    if(!dn){const gd=this.combatT>0&&!this.held;if(zz){o.hr.set(-.24,.70+.03*Math.sin(T*2.3),.42);o.hl.set(.22,.62+.04*Math.sin(T*2.9),.40);}else{const br=Math.sin(T*2.2)*.012;t2.set(gd?-.30:-.46,(gd?.62:.42)+br,gd?.32:.10);t3.set(gd?.26:.46,(gd?.68:.42)+br,gd?.36:.10);o.hr.copy(t2).lerp(t4.set(-.48,.56+.10*Math.abs(cs),-.30*cs),k);o.hl.copy(t3).lerp(t4.set(.48,.56+.10*Math.abs(cs),.30*cs),k);}}
    if(!this.gr&&!limp){o.hr.set(-.50,.92+.07*Math.sin(T*24),.06);o.hl.set(.50,.92+.07*Math.cos(T*24),.06);o.fr.set(-.17,fy+.07,.13);o.fl.set(.17,fy+.02,-.12);if(dn){o.hr.copy(L[0].rest);o.hl.copy(L[1].rest);}}
    if(this.w&&!limp){if(this.w.gun){const rc=this.recoil=Math.max(0,(this.recoil||0)-dt*9);const y=.68+(this.isPlayer?clamp((W.lookY||0)*.3,-.15,.25):0);o.hr.set(-.13,y+.05*rc,.37-.12*rc);o.hl.set(.06,y-.02,.50-.10*rc);o.wd.set(.02,(this.isPlayer?W.lookY||0:this.aimY||0)+rc*.35,1).normalize();if(this.rel>0){o.wd.set(-.3,.7,.6).normalize();o.hl.set(.02+.05*Math.sin(T*18),.52,.36);}o.kA=40;}else{o.hr.x=Math.min(o.hr.x,-.36);o.hr.z+=.10;o.hr.y+=.04;o.wd.set(-.28,.86,.42+.25*k*cs).normalize();}}
    if(this.held||this.hf){o.hr.set(-.24,1.12,.04);o.hl.set(.24,1.12,.04);o.kA=60;o.st=1.25;}
    if(this.atkThrow>0){o.hr.set(-.2,.8,.7);o.hl.set(.2,.8,.7);o.st=1.6;o.kA=60;}
    if(this.dive&&!limp){o.hr.set(-.20,1.26,.05);o.hl.set(.20,1.26,.05);o.fr.set(-.14,-.02,-.05);o.fl.set(.14,-.02,-.05);o.st=1.35;}
    if(this.charge>=0){const c=clamp(this.charge/.7);if(this.w&&!this.w.gun){o.hr.set(-.40,.62,-.18);o.hl.set(-.18,.60,.05);o.wd.set(-.75,.35,-.55).normalize();}else o.hr.set(-.42,.60,-.32);o.tw=-.75*c;o.fist=1+c*1.2;const j=c>.95?.02:.008;o.hr.x+=rnd(-j,j);o.hr.y+=rnd(-j,j);o.ln=-.08*c;}
    if(this.climbA>0&&!limp){this.climbA-=dt;const c=clamp(this.climbA/.42);o.hr.set(-.20,.62+.62*c,.34);o.hl.set(.20,.62+.62*c,.34);o.fr.set(-.14,fy+.16+.1*Math.sin(T*22),.16);o.fl.set(.14,fy+.16-.1*Math.sin(T*22),.10);o.kA=60;o.st=1.25;}
    if(this.pose)this.pose(o,T);
    if(this.atk){this.atk.a.pose(clamp(this.atk.t/this.atk.a.t),o);o.kA=75;}
    if(this.stun>0&&!limp){o.kA=4;o.tw=Math.sin(T*3)*.3;if(Math.random()<dt*14)emit({p:this.head().add(t1.set(Math.sin(T*7)*.34,.38*s,Math.cos(T*7)*.34)),k:'star',c:['#ffe14a','#fff'],s:.17,life:.35,grow:.3,g:-1});}
    if(limp){o.kA=o.kL=0;const fly=this.airT>.12&&!this.dead&&!this.heldBy&&this.v.lengthSq()>16;if(this.heldBy||fly){o.kA=o.kL=15;const a=T*17;o.hr.set(-.46,.70+Math.sin(a)*.26,Math.cos(a)*.28);o.hl.set(.46,.70+Math.sin(a+2)*.26,Math.cos(a+2)*.28);o.fr.set(-.15,.10+.08*Math.sin(a),.18*Math.cos(a));o.fl.set(.15,.10+.08*Math.sin(a+3),.18*Math.cos(a+3));}if(this.flyT>0&&this.v.lengthSq()>70&&Math.random()<dt*50)emit({p:this.cp,k:'smoke',c:'#fff',s:.34,grow:1.9,life:.4,al:.42,v:.3});}
    this.rig.position.y=bob;const sy=this.sq,sx=1/Math.sqrt(sy);this.rig.scale.set(sx,sy,sx);R.updateMatrixWorld(true);
    // spine
    this.tw=lerp(this.tw||0,o.tw,damp(30,dt));this.ln=lerp(this.ln||0,o.ln+(k>.1&&!limp?.05*k:0),damp(22,dt));const B=this.bones,lk=!limp&&this.look?this.look:0;B[0].quaternion.setFromEuler(e1.set(0,-this.tw*.15,0));B[1].quaternion.setFromEuler(e1.set(this.ln*.55+this.bx*.8,this.tw*.6,this.bz*.8+(limp?0:sn*.05*k)));q2.setFromEuler(e1.set(this.ln*.35+this.bx+(dn?Math.sin(T*2)*.04:0),this.tw*.25+clamp(lk,-.6,.6),this.bz-(limp?0:sn*.04*k)));B[2].quaternion.copy(B[1].quaternion).multiply(q2);t1.set(0,J.head-J.chest,J.hz||0).applyQuaternion(B[1].quaternion);B[2].position.set(t1.x,J.chest+t1.y,t1.z);
    if(dn){this.tailV+=((this.lyaw!=null?angDiff(this.yaw,this.lyaw)*3:0)+Math.sin(this.phase)*.35*k+Math.sin(T*1.7)*.15-this.tail)*60*dt-this.tailV*7*dt;this.tail+=this.tailV*dt;B[11].quaternion.setFromEuler(e1.set(-.05+this.bx,this.tail+(this.atk?.n==='tailw'?.6:0),0));q2.setFromEuler(e1.set(.05+Math.sin(T*2.1)*.05,this.tail*1.3,0));B[12].quaternion.copy(B[11].quaternion).multiply(q2);const j=J.tail;t1.set(j[1][0]-j[0][0],j[1][1]-j[0][1],j[1][2]-j[0][2]).applyQuaternion(B[11].quaternion);B[12].position.set(j[0][0]+t1.x,j[0][1]+t1.y,j[0][2]+t1.z);}
    // limbs: springy points pulled to the pose, falling freely when limp, bent with two-bone IK
    m1.copy(this.rig.matrixWorld).invert();const g=-20*dt*dt,floor=this.gy+.06*s;
    for(const l of L){const arm=l.k==='arm',tg=arm?(l.sd<0?o.hr:o.hl):(l.sd<0?o.fr:o.fl),kk=arm?o.kA:o.kL,S=t2.copy(l.A);if(arm){S.y-=J.chest;S.applyQuaternion(B[1].quaternion);S.y+=J.chest;}
      const dmpv=Math.exp(-(kk>0?9:2.6)*dt);t3.copy(l.p).sub(l.o);if(t3.lengthSq()>.25)t3.setLength(.5);l.o.copy(l.p);l.p.addScaledVector(t3,dmpv);l.p.y+=kk>0?g*.25:g;t4.copy(tg).applyMatrix4(this.rig.matrixWorld);if(kk>0)l.p.lerp(t4,damp(kk,dt));if(l.p.y<floor)l.p.y=floor;if(l.p.distanceToSquared(t4)>4){l.p.copy(t4);l.o.copy(t4);}
      const h=l.loc.copy(l.p).applyMatrix4(m1);if(arm){const rr=Math.hypot(h.x,h.z),mn=h.y<1.2&&!dn?.335:.1;if(rr<mn&&h.y>.05){const q=mn/(rr||1);if(rr<.02)h.x=l.sd*mn;else{h.x*=q;h.z*=q;}}}
      const st=(arm?o.st:Math.max(1,this.atk?o.st:1)),mx=(l.a+l.b)*st*.995;t3.copy(h).sub(S);let d=t3.length();if(d>mx){t3.multiplyScalar(mx/d);h.copy(S).add(t3);d=mx;}if(d<.05)d=.05;l.p.copy(h).applyMatrix4(this.rig.matrixWorld);
      const sc=Math.max(1,d/(l.a+l.b)*1.004),a=l.a*sc,b=l.b*sc,ca=clamp((a*a+d*d-b*b)/(2*a*d),-1,1),sa=Math.sqrt(1-ca*ca);t3.divideScalar(d);t4.set(arm?l.sd*.9:l.sd*.1,arm?-.5:.1,arm?-.35:1);t4.addScaledVector(t3,-t4.dot(t3)).normalize();const E=l.el.copy(S).addScaledVector(t3,a*ca).addScaledVector(t4,a*sa);
      B[l.bone].position.copy(S);t3.copy(E).sub(S).normalize();B[l.bone].quaternion.setFromUnitVectors(l.u,t3);B[l.bone+1].position.copy(E);t3.copy(h).sub(E).normalize();B[l.bone+1].quaternion.setFromUnitVectors(l.l,t3);const fs=arm&&l.sd<0?o.fist:arm?1+(o.fist-1)*(this.atk?.n==='cross'?1:0):1;const cur=B[l.bone+1].scale.x;B[l.bone+1].scale.setScalar(lerp(cur,arm&&l.sd<0&&this.atk?.n==='cross'?1:fs,damp(26,dt)));if(!arm)B[l.bone+1].quaternion.slerp(q1.identity(),.72); }
    if(this.weap){const h=L[0].loc;this.weap.position.copy(h);if(limp){t1.copy(h).sub(L[0].el).normalize();this.wdir.lerp(t1,damp(12,dt)).normalize();}else this.wdir.lerp(o.wd,damp(this.atk?60:22,dt)).normalize();q1.setFromUnitVectors(YUP,this.wdir);this.weap.quaternion.copy(q1);if(this.w.gun){t1.set(0,0,-1).applyQuaternion(q1);t2.set(0,1,0).addScaledVector(this.wdir,-this.wdir.y).normalize();q2.setFromUnitVectors(t1,t2);this.weap.quaternion.premultiply(q2);}this.wdirW=(this.wdirW||V()).copy(this.wdir).transformDirection(this.rig.matrixWorld);
      if(this.rib){const on=this.atk?.a.w&&this.atk.t/this.atk.a.t>this.atk.a.hit[0]-.08&&this.atk.t/this.atk.a.t<this.atk.a.hit[1]+.1;if(on)this.rib.push(t1.copy(L[0].p).addScaledVector(this.wdirW,this.w.len*.35*s).clone(),t1.copy(L[0].p).addScaledVector(this.wdirW,this.w.len*1.0*s).clone());this.rib.update(dt);}}
    for(const c of this.cloths)c.update(dt);
    const gh=this.ghost>0?1:0;this.gA=lerp(this.gA||0,gh,damp(9,dt));const vis=this.gA<.45;if(vis!==this.vis0){this.vis0=vis;for(const p of this.parts)p.visible=vis;for(const c of this.cloths)c.m.visible=vis;}const sl=this.slowT>0?clamp(this.slowT)*.55:0;for(const m of this.mats){const u=m.userData.u;if(!u){if(m.emissiveIntensity!==undefined&&m.map)m.emissiveIntensity=.13+this.flash*.8;continue;}u.uFlash.value=this.flash+(this.charge>.7?.25+.25*Math.sin(W.t*40):0)+(this.prot>.1&&this.isPlayer?.12+.12*Math.sin(W.t*30):0);u.uGhost.value=this.gA*(this.isPlayer?.75:1);u.uTintA.value=lerp(u.uTintA.value,sl,damp(8,dt));u.uTint.value.set('#5f9a2a');}
    if(this.slowT>0&&Math.random()<dt*7)emit({p:this.cp,k:'bubble',c:'#9be03a',s:.11,grow:1.4,life:.7,g:-1.5,r:.35,v:.3,al:.8});
    const u=this.bar.material.uniforms;u.v.value=lerp(u.v.value,clamp(this.hp/this.maxHp),damp(20,dt));u.g.value=lerp(u.g.value,u.v.value,damp(4,dt));u.a.value=lerp(u.a.value,(this.barT>0||this.boss)&&!this.dead&&!this.isPlayer&&this.ghost<=0?1:0,damp(10,dt));this.bar.visible=u.a.value>.02;this.bar.position.copy(this.cp).y+=(1.02+(dn?.15:0))*s;if(this.tag){this.tag.visible=!this.dead&&!this.isPlayer&&this.ghost<=0;this.tag.position.copy(this.cp).y+=1.22*s;const cd=this.tag.position.distanceTo(camera.position);this.tag.material.opacity=clamp((cd-2.2)*.8)*clamp((24-cd)*.2);}
  }
  remove(poof){ if(this.gone)return;this.gone=true;if(this.heldBy)this.heldBy.held=null;if(this.held)this.drop();if(poof){FX.poof(this.cp);play('pop',this.cp);}this.dispose(); }
  dispose(){ this.gone=true;trash(this.root);trash(this.bar);if(this.tag)trash(this.tag);this.rib?.dispose();this.cloths.forEach(c=>c.dispose());this.root.removeFromParent();this.bar.removeFromParent();this.tag?.removeFromParent();this.mesh.skeleton.dispose();if(this.b){P.world.removeRigidBody(this.b);this.b=null;}const i=W.fighters.indexOf(this);if(i>=0)W.fighters.splice(i,1); }
}
// ---- cape / headband tails: a small hanging cloth in world space
class Cloth{
  constructor(f,o,c,r,w,len,dx=0){ Object.assign(this,{f,c,r,w,len,dx,cape:c>2,y:o.y||.635});const n=c*r;this.p=[];this.o=[];for(let j=0;j<r;j++)for(let i=0;i<c;i++){const v=f.root.localToWorld(this.anchor(i,V()).setY(this.y-j/(r-1)*len).add(V(0,0,-.05-j*.02)));this.p.push(v);this.o.push(v.clone());}
    const g=this.g=new THREE.BufferGeometry();this.P=new Float32Array(n*3);g.setAttribute('position',new THREE.BufferAttribute(this.P,3).setUsage(THREE.DynamicDrawUsage));const col=new Float32Array(n*3),A=new THREE.Color(o.c),B=new THREE.Color(o.c2||o.c);for(let j=0;j<r;j++)for(let i=0;i<c;i++){const e=this.cape&&(i===0||i===c-1||j===r-1);(e?B:A).toArray(col,(j*c+i)*3);}g.setAttribute('color',new THREE.BufferAttribute(col,3));const I=[];for(let j=0;j<r-1;j++)for(let i=0;i<c-1;i++){const a=j*c+i;I.push(a,a+c,a+1,a+1,a+c,a+c+1);}g.setIndex(I);this.m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.75}));this.m.frustumCulled=false;this.m.castShadow=this.m.receiveShadow=true;scene.add(this.m);this.sx=w/(c-1);this.sy=len/(r-1); }
  anchor(i,v){ if(this.cape){const a=Math.PI+(i/(this.c-1)-.5)*2.5;return v.set(Math.sin(a)*.215,this.y-.02*Math.abs(i-2),Math.cos(a)*.200);}return v.set(this.dx+(i-.5)*this.w,this.y,-.215); }
  update(dt){ const f=this.f,c=this.c,M=f.bones[this.cape?1:2],J=f.J;dt=Math.min(dt,.033);const h=dt*dt;for(let i=0;i<c;i++){this.anchor(i,t1);t1.y-=this.cape?J.chest:J.head;t1.applyQuaternion(M.quaternion).add(M.position).applyMatrix4(f.rig.matrixWorld);this.p[i].copy(t1);this.o[i].copy(t1);}
    const wx=Math.sin(W.t*2.1)*1.6,wz=Math.cos(W.t*1.7)*1.2;for(let k=c;k<this.p.length;k++){const p=this.p[k],o=this.o[k];t1.copy(p).sub(o);if(t1.lengthSq()>.16)t1.setLength(.4);o.copy(p);p.addScaledVector(t1,Math.exp(-2.8*dt));p.x+=wx*h;p.y-=13*h;p.z+=wz*h;}
    const s=f.size,C=t5.copy(f.root.position),up=t4.set(0,1,0).applyQuaternion(f.root.quaternion);for(let it=0;it<3;it++){for(let j=0;j<this.r;j++)for(let i=0;i<c;i++){const k=j*c+i;if(j)this.link(k,k-c,this.sy*s,j===1);if(i)this.link(k,k-1,this.sx*s*(1+j*.05),j===0);}for(let k=c;k<this.p.length;k++){const p=this.p[k];t2.copy(p).sub(C);const y=clamp(t2.dot(up),.35*s,.95*s);t2.addScaledVector(up,-y);const L=t2.length(),R=(y>.6*s?.225:.27)*s;if(L<R)p.addScaledVector(t2.divideScalar(L||1),R-L);if(p.y<f.gy+.03)p.y=f.gy+.03;}}
    this.p.forEach((p,k)=>p.toArray(this.P,k*3));this.g.attributes.position.needsUpdate=true;this.g.computeVertexNormals(); }
  link(a,b,L,pin){ const A=this.p[a],B=this.p[b];t2.copy(A).sub(B);const d=t2.length()||1e-5,k=(d-L)/d;if(pin&&a>=this.c)A.addScaledVector(t2,-k);else if(a>=this.c){A.addScaledVector(t2,-k*.5);B.addScaledVector(t2,k*.5);} }
  dispose(){ this.m.removeFromParent();this.g.dispose(); }
}
const tags={}; function nameTag(t){ const tx=tags[t]??=(()=>{const c=document.createElement('canvas');c.width=512;c.height=80;const x=c.getContext('2d');x.font='800 40px Rubik,system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=11;x.strokeStyle='rgba(20,10,45,.9)';x.strokeText(t,256,42);x.fillStyle='#fff';x.fillText(t,256,42);const q=new THREE.CanvasTexture(c);q.colorSpace=THREE.SRGBColorSpace;return q;})();const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthTest:false,depthWrite:false}));s.scale.set(1.75,.273,1);s.renderOrder=16;return s; }

// ---- weapons lying in the world
// a loose thing is kicked, shot or blown away; the host of an online match has the last word
export function poke(f,o,im,at,dmg,hot,gun){ if(!o?.body||o.dead||W.vis)return;if(W.client)W.net.claim('pk',o.nid,im,at,+dmg.toFixed(1),hot,gun?1:0);const I={x:im[0],y:im[1],z:im[2]};if(at)o.body.applyImpulseAtPoint(I,{x:at[0],y:at[1],z:at[2]},true);else o.body.applyImpulse(I,true);if(W.client)return;if(gun){if(o.boom){o.by=f;o.hp=(o.hp??30)-dmg;if(o.hp<=0){o.hot=1;o.ht=2;}}return;}o.by=f;o.hits.clear();o.hot=hot;if(o.wood&&dmg){o.hp=(o.hp??24)-dmg;if(o.hp<=0)W.crush?.(o,{x:im[0]/(o.mass*8),y:0,z:im[2]/(o.mass*8)});} }
export function dropItem(id,p,v,q){ if(W.client&&!W.sync){W.net.claim('dw',id,p,v,q?.hot||0,q?.dmg||0);return null;}const g=buildWeapon(id),w=WEAPONS[id],o=new THREE.Group(),L=w.gun?.6:w.len;g.position.y=-L*.42;o.add(g);o.position.copy(p);o.quaternion.setFromEuler(new THREE.Euler(rnd(6),rnd(6),rnd(6)));scene.add(o);const wide=['rubber_duck_toy','croissant','xmas','SchoolChair_01','plastic_monobloc_chair_01'].includes(id)?.2:.075;const it=prop(o,{t:'box',h:[wide,L*.5,wide]},w.dmg>22?5:3,{ccd:true,data:{weapon:id,born:W.t}});if(v){it.body.setLinvel(v,true);it.body.setAngvel({x:rnd(-7,7),y:rnd(-7,7),z:rnd(-7,7)},true);}else it.body.setAngvel({x:rnd(-6,6),y:rnd(-4,4),z:rnd(3,7)},true);it.col.setFriction(.45);if(q){it.by=q.by;it.hot=q.hot;it.dmg=q.dmg;}W.items.push(it);return it; }
let foodM; export function dropFood(p){ if(!W.sync&&(W.client||P.props.filter(o=>o.food).length>3))return;foodM??=buildFood();const o=new THREE.Group();o.add(foodM.clone());o.position.copy(p);scene.add(o);const it=prop(o,{t:'cyl',h:.24,r:.10},2,{bounce:.4,data:{food:1,born:W.t,snd:'land'}});it.body.setLinvel({x:rnd(-2,2),y:7,z:rnd(-2,2)},true);it.body.setAngvel({x:rnd(-9,9),y:rnd(-9,9),z:rnd(-9,9)},true);return it; }
export function removeItem(it){ const i=W.items.indexOf(it);if(i>=0)W.items.splice(i,1);removeProp(it); }
