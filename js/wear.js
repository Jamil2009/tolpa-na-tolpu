// Costumes: one thing worn over the clothes. The faces stay as they are: nothing covers them.
import * as THREE from 'three';
import { kit, MAT } from './models.js';
export const WEAR=[
  {id:'chain',n:'Золотая цепь',cost:250},
  {id:'duck',n:'Круг-уточка',cost:350},
  {id:'balloons',n:'Шарики',cost:450},
  {id:'boombox',n:'Колонка на спине',cost:600},
  {id:'cape',n:'Плащ героя',cost:800},
  {id:'horns',n:'Рожки',ach:'hell',how:'победи на уровне 5'},
  {id:'halo',n:'Нимб',ach:'parry25',how:'отбей 25 ударов'},
  {id:'katana',n:'Катана за спиной',ach:'ko100',how:'вырубай врагов: 100'},
  {id:'jetpack',n:'Реактивный ранец',ach:'boss5',how:'победи 5 боссов'},
  {id:'wings',n:'Крылья',ach:'win25',how:'победи 25 раз'},
];
const S=(r,a=20,b=14)=>new THREE.SphereGeometry(r,a,b),T=(R,r,arc=6.2832,n=40)=>new THREE.TorusGeometry(R,r,10,n,arc),Cy=(a,b,h,s=20)=>new THREE.CylinderGeometry(a,b,h,s),B=(x,y,z)=>new THREE.BoxGeometry(x,y,z),Co=(r,h,s=12)=>new THREE.ConeGeometry(r,h,s);
const feather=(L,w)=>{const s=new THREE.Shape();s.moveTo(0,0);s.bezierCurveTo(L*.3,w,L*.85,w*.9,L,0);s.bezierCurveTo(L*.8,-w*.5,L*.3,-w*.6,0,0);return new THREE.ExtrudeGeometry(s,{depth:.008,bevelEnabled:false,curveSegments:5});};
const X=[-1,1];
// b: on the chest, h: on the head; the numbers are those of the body: shoulders 1.03, waist .66, back -.10, chest +.13
const MAKE={
  chain:()=>({b:[kit([...Array.from({length:26},(_,i)=>{const a=-2.5+i/25*5,x=Math.sin(a)*.118,k=Math.cos(a);return [T(.0165,.0062,6.2832,12),'#ffcf3f',x,1.075-.075*Math.max(0,k)-.05*Math.max(0,k)**4,.022+.118*k,i%2?1.2:.2,a,.6];}),[Cy(.046,.046,.012,26),'#ffd95a',0,.905,.152,Math.PI/2-.12],[T(.044,.006,6.2832,26),'#fff0a8',0,.905,.158,-.12],[B(.050,.012,.010),'#8a5a08',0,.921,.163,-.12],[B(.012,.046,.010),'#8a5a08',0,.901,.161,-.12]],MAT.metal)]}),
  duck:()=>({b:[kit([[T(.205,.070,6.2832,44),'#ffd21e',0,.70,.015,Math.PI/2],[S(.062),'#ffd21e',0,.80,.262,0,0,0,1,1.15,1],[S(.066),'#ffdc4a',0,.888,.285],[Co(.030,.075,14),'#ff7a1e',0,.878,.362,Math.PI/2,0,0,1.25,1,.62],...X.flatMap(s=>[[S(.014,10,8),'#15161a',s*.034,.910,.337],[S(.005,6,5),'#fff',s*.037,.916,.349]]),[Co(.045,.11,12),'#ffd21e',0,.76,-.265,-1.1],...X.map(s=>[S(.055,14,10),'#ffb80f',s*.262,.715,.03,0,0,0,.42,.62,1.35])],MAT.satin)]}),
  balloons:()=>{const L=[['#ff3d6e',-.10,1.86,-.20],['#35b8ff',.07,1.95,-.24],['#ffd21e',.0,1.74,-.30],['#6fe07a',.17,1.77,-.20]];return {b:[kit(L.flatMap(([c,x,y,z])=>{const d=new THREE.Vector3(x-.05,y-.95,z+.11),l=d.length(),e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()));return [[S(.105,18,14),c,x,y+.09,z,0,0,0,1,1.18,1],[Co(.018,.03,8),c,x,y-.045,z],[Cy(.0025,.0025,l,5),'#e8e8ee',.05+d.x/2,.95+d.y/2-.02,-.11+d.z/2,e.x,e.y,e.z]];}),MAT.satin)]};},
  boombox:()=>({b:[kit([[B(.40,.23,.10),'#1c1e25',0,.90,-.165],[B(.36,.03,.012),'#c9ced8',0,.995,-.219],...X.flatMap(s=>[[Cy(.074,.074,.014,26),'#c9ced8',s*.108,.885,-.219,Math.PI/2],[Cy(.060,.060,.018,26),'#0c0d10',s*.108,.885,-.220,Math.PI/2],[S(.024,12,8),'#ff4d5e',s*.108,.885,-.227,0,0,0,1,1,.5],[B(.028,.30,.018),'#3a3d47',s*.135,.93,-.108],[T(.075,.010,3.1416,14),'#3a3d47',s*.135,1.03,-.055,0,s>0?-1.57:1.57]]),[B(.05,.05,.012),'#35c4ff',0,.885,-.220],[T(.15,.011,3.1416,20),'#c9ced8',0,1.015,-.165]],MAT.satin)]}),
  horns:()=>({h:[kit(X.flatMap(s=>Array.from({length:6},(_,i)=>{const a=i/5,x=.075+.050*Math.sin(a*1.6),y=.168+.105*a;return [Cy(.026*(1-a*.80),.030*(1-a*.70),.036,14),i<4?'#c8202c':'#2a0a0c',s*x,y,.030-.018*a,0,0,-s*(.65-.95*a)];})),MAT.satin)]}),
  halo:()=>({h:[kit([[T(.125,.013,6.2832,48),'#fff2b8',0,.36,-.01,Math.PI/2-.12]],new THREE.MeshStandardMaterial({vertexColors:true,emissive:'#ffcf4a',emissiveIntensity:1.9,roughness:.4}))]}),
  katana:()=>({b:[kit([[Cy(.017,.015,.72,12),'#15171d',0,.93,-.135,0,0,.85],[Cy(.018,.018,.03,12),'#d8b04a',-.245,1.143,-.135,0,0,.85],[Cy(.040,.040,.010,20),'#d8b04a',-.283,1.176,-.135,0,0,.85,1,1,.8],[Cy(.015,.015,.19,10),'#a01a26',-.358,1.241,-.135,0,0,.85],...Array.from({length:5},(_,i)=>[B(.022,.008,.034),'#f2ecdc',-.300-.026*i,1.191+.0229*i,-.135,0,0,.85+.5*(i%2?1:-1)]),[Cy(.018,.018,.02,10),'#d8b04a',-.432,1.306,-.135,0,0,.85],[B(.03,.40,.012),'#3a2a22',.02,.93,.112,-.05,0,.75]],MAT.satin)]}),
  jetpack:()=>({b:[kit([...X.flatMap(s=>[[Cy(.062,.062,.28,20),'#d9dde6',s*.075,.90,-.175],[S(.062),'#e8433a',s*.075,1.04,-.175,0,0,0,1,.85,1],[Cy(.034,.055,.06,16),'#3a3d47',s*.075,.735,-.175],[T(.063,.008,6.2832,24),'#ffd21e',s*.075,.96,-.175,Math.PI/2],[B(.028,.30,.018),'#3a3d47',s*.10,.93,-.10]]),[B(.10,.18,.05),'#7b818f',0,.90,-.165],[B(.05,.05,.02),'#35c4ff',0,.94,-.195]],MAT.satin),kit(X.map(s=>[Co(.032,.13,12),'#ffb02e',s*.075,.645,-.175,Math.PI]),new THREE.MeshStandardMaterial({color:'#ffb02e',emissive:'#ff7a1e',emissiveIntensity:3,transparent:true,opacity:.85}))]}),
  wings:()=>({b:[kit(X.flatMap(s=>[0,1,2].flatMap(r=>Array.from({length:7-r*2},(_,i)=>{const a=1.05-.30*i-.08*r,L=(.46-.03*i)*(1-.27*r);return [feather(L,.052),r?'#ffffff':'#e9eef8',s*.045,1.03-.02*i,-.125-.012*r-.004*i,0,s>0?.32:Math.PI-.32,a];}))),new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.7,emissive:'#8fa6d8',emissiveIntensity:.12}))]}),
  cape:()=>({cape:{c:'#c8102e',c2:'#ffd21e'}}),
};
export const isWear=id=>!!MAKE[id];
export function wear(id,fat){ const o=MAKE[id]?.();if(!o)return {};if(fat)for(const m of o.b||[]){if(id==='chain')m.scale.set(1.12,1,1.85);else if(id==='duck'){m.scale.set(1.42,1,1.62);}else m.position.z-=.085;}return o; }
