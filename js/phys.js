import RAPIER from 'rapier';
export { RAPIER };
export const G={ STATIC:1, FIGHTER:2, PROP:4, GHOST:8 };
export const groups=(m,f)=>(m<<16|f)>>>0;
export const GR={ static:groups(G.STATIC,0xffff), fighter:groups(G.FIGHTER,G.STATIC|G.FIGHTER|G.PROP), ghost:groups(G.GHOST,G.STATIC), prop:groups(G.PROP,G.STATIC|G.FIGHTER|G.PROP), held:groups(G.PROP,0), bounds:groups(G.STATIC,G.FIGHTER|G.GHOST|G.PROP) };
export const P={ world:null, props:[], movers:[], nid:0 };
export async function initPhys(){ await RAPIER.init(); }
export function resetWorld(){ P.world?.free(); P.world=new RAPIER.World({x:0,y:-26,z:0}); P.world.timestep=1/60; P.nid=0; P.props=[]; P.movers=[]; }
export function fixed(desc,x=0,y=0,z=0,q){ desc.setTranslation(x,y,z).setFriction(.9).setRestitution(.12).setCollisionGroups(GR.static); if(q)desc.setRotation(q); return P.world.createCollider(desc); }
export const box=(x,y,z,hx,hy,hz,q)=>fixed(RAPIER.ColliderDesc.cuboid(hx,hy,hz),x,y,z,q);
export const cyl=(x,y,z,hh,r)=>fixed(RAPIER.ColliderDesc.cylinder(hh,r),x,y,z);
const ray=new RAPIER.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0});
export function cast(o,d,max,mask=G.STATIC,except){ ray.origin.x=o.x;ray.origin.y=o.y;ray.origin.z=o.z;ray.dir.x=d.x;ray.dir.y=d.y;ray.dir.z=d.z; return P.world.castRay(ray,max,true,undefined,groups(0xffff,mask),undefined,except); }
// the same with the slope of the surface
export function castN(o,d,max,mask=G.STATIC,except){ ray.origin.x=o.x;ray.origin.y=o.y;ray.origin.z=o.z;ray.dir.x=d.x;ray.dir.y=d.y;ray.dir.z=d.z; return P.world.castRayAndGetNormal(ray,max,true,undefined,groups(0xffff,mask),undefined,except); }
// A loose object: a mesh driven by a rigid body
export function prop(mesh,shape,mass,opt={}){
  const b=P.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(mesh.position.x,mesh.position.y,mesh.position.z).setRotation(mesh.quaternion).setLinearDamping(.25).setAngularDamping(.7).setCcdEnabled(!!opt.ccd));
  const desc=shape.t==='box'?RAPIER.ColliderDesc.cuboid(...shape.h):shape.t==='cyl'?RAPIER.ColliderDesc.cylinder(shape.h,shape.r):RAPIER.ColliderDesc.ball(shape.r);
  if(shape.o)desc.setTranslation(...shape.o); desc.setMass(mass).setFriction(.75).setRestitution(opt.bounce??.2).setCollisionGroups(GR.prop);
  const c=P.world.createCollider(desc,b); if(opt.sleep)b.sleep();
  const o={ nid:++P.nid,mesh,body:b,col:c,mass,r:shape.t==='box'?Math.hypot(...shape.h)*.7:shape.t==='cyl'?Math.max(shape.h,shape.r):shape.r, pp:mesh.position.clone(),pq:mesh.quaternion.clone(),cp:mesh.position.clone(),cq:mesh.quaternion.clone(), hits:new Map(), by:null, ...opt.data };
  P.props.push(o); return o;
}
export function removeProp(o){ const i=P.props.indexOf(o); if(i>=0)P.props.splice(i,1); if(o.body){P.world.removeRigidBody(o.body);o.body=null;} o.mesh.removeFromParent(); }
export function snapshotProps(){ for(const o of P.props){ if(o.body.isSleeping())continue; const t=o.body.translation(),r=o.body.rotation(); o.pp.copy(o.cp);o.pq.copy(o.cq);o.cp.set(t.x,t.y,t.z);o.cq.set(r.x,r.y,r.z,r.w); o.live=2; } }
export function drawProps(a){ for(const o of P.props){ if(o.live>0){ o.mesh.position.lerpVectors(o.pp,o.cp,a); o.mesh.quaternion.slerpQuaternions(o.pq,o.cq,a); if(o.body.isSleeping()){o.live--;o.pp.copy(o.cp);o.pq.copy(o.cq);} } } }
