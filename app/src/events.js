import * as T from 'three';
import {encounter,eventLane,incidents} from './logic.js';
export function events(g,path,t,world,reduce){
 const at=encounter(t),zone=new T.Group(),prop=new T.Group(),gift=new T.Group(),sky=new T.Group();
 g.add(zone,gift,sky);zone.add(prop);
 const box=new T.BoxGeometry(),rock=new T.IcosahedronGeometry(1,0),mats=new Map();
 function bit(group,c,x,y,z,w,h,d,round=false){
  if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,emissive:c,emissiveIntensity:.24}));
  const o=new T.Mesh(round?rock:box,mats.get(c));o.position.set(x,y,z);o.scale.set(w,h,d);group.add(o);return o
 }
 const white=0xf5fbff,ink=0x112338,cyan=0x49faff,hot=0xff3928,gold=0xffbc15;
 function put(o,d,l){const p=path(d,l);o.position.set(p.x,p.y+.13,p.z);o.rotation.y=p.yaw}
 put(gift,1090,t%2?-6:6);bit(gift,gold,0,0,0,2,1.8,2);bit(gift,ink,0,0,0,.48,1.84,2.06);bit(gift,white,.48,.2,1.02,.62,.5,.05);
 const ring=new T.Mesh(new T.RingGeometry(2.29,2.7,24),new T.MeshBasicMaterial({color:hot,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;zone.add(ring);
 for(const x of [-2.45,2.45])bit(zone,hot,x,.18,0,.22,.35,2.8);
 const car=[3,7,14,18,19].includes(t),wave=[1,6,11,13,15].includes(t);
 if(car){
  const c=({3:gold,7:0xee3872,14:0xff5224,18:0x70beff,19:0x74be24})[t];
  bit(prop,c,0,1,0,4,1.1,2);bit(prop,ink,.2,1.86,0,2,.78,1.7);bit(prop,c,.2,2.28,0,2.3,.16,1.92);
  for(const x of [-1.38,1.38])for(const z of [-1,1]){const r=t===19&&x<0?.97:.62;bit(prop,ink,x,r,z,r,r,.38,true);bit(prop,gold,x,r,z*1.28,r*.48,r*.48,.18,true)}
  if(t===3||t===19)for(let i=0;i<3;i++)bit(prop,gold,-1.45,1.8+i*.61,0,1,.56,1.7);
  if(t===14)bit(prop,hot,0,2.56,0,1,.32,.45);
 }else if(wave){
  for(let i=-2;i<=2;i++){
   const h=(t===15?6:3)-Math.abs(i)*.72;
   bit(prop,t===13?0x45dfab:0x168ddc,i,h*.45,0,.91,h*.62,1.12,true);
   bit(prop,white,i,h,.6,.85,.58,.8,true)
  }
 }else if(t===17){
  bit(prop,white,0,6,-2,3.4,4,2,true);bit(prop,white,0,10,-2,2.7,2.4,2,true);
  bit(prop,ink,0,10,0,2.8,1.2,.4);
  for(const i of [-1,1]){bit(prop,cyan,i*.65,10,.25,.71,.27,.2);bit(prop,white,i*3.6,6,-1,1.2,3.6,1.4,true).rotation.z=i*.41;bit(prop,0xaccbfa,i*1.25,1.9,0,1.23,2.4,1.8,true)}
 }else if([2,5,12,16].includes(t)){
  const c=t===16?gold:t===5?0xfa2bff:cyan;
  bit(prop,ink,0,1.45,0,4.6,2.6,1);for(let i=-1;i<=1;i++)bit(prop,c,i*1.25,1.45,.6,.65,2.2,.3).rotation.z=-.45;
  if(t===12){put(sky,at,0);bit(sky,ink,0,9,0,65,.7,4);for(let i=0;i<3;i++){bit(sky,white,i*12,11,0,11.6,3.4,3);bit(sky,ink,i*12,11,.1,10,1.8,3.13);bit(sky,cyan,i*12,10,.1,11.7,.32,3.22)}}
  if(t===16){bit(prop,ink,0,5,0,.96,5,.96);bit(prop,hot,0,7,0,2,.58,2)}
 }else if(t===8){bit(prop,0x77421b,0,1,0,4.9,1.85,1.9);bit(prop,0xffc687,2.46,1,0,.08,1.5,1.52)}
 else for(let i=0;i<6;i++)bit(prop,t===0?(i%2?white:0xa2dfff):t===4?0xb86537:i%2?hot:gold,Math.sin(i*4)*1.4,1+i*(t===0?.59:.38),Math.cos(i),1.35,1.47,1.23,true);
 const base=world.sun?.intensity;
 let last=-1;
 return (s,k,notify)=>{
  const u=s.distance%1200,q=at-u,time=s.tick/60,l=eventLane(t,s.tick);
  zone.visible=t!==16&&q<165&&q>-22;sky.visible=t===12&&q<190&&q>-42;
  if(zone.visible){put(zone,at,l);prop.position.y=reduce?0:t===17?Math.abs(Math.sin(time*4))*2.6:t===10?Math.max(0,q*.17):wave?.36*Math.sin(time*6):t===16?Math.abs(Math.sin(time*4)):0;
   if(t===12)sky.children.slice(1).forEach((v,i)=>v.position.x=Math.floor(i/3)*12+l*3-12);
  }
  if(t!==16&&s.phase==='racing'&&q<143&&q>100&&last!==Math.floor(s.distance/1200)){notify(incidents[t].toUpperCase()+'  ·  DODGE');last=Math.floor(s.distance/1200)}
  gift.visible=!s.parcel&&u>948&&u<1103;if(gift.visible&&!reduce){gift.rotation.y=time*2;gift.position.y=path(1090).y+1.9+.26*Math.sin(time*3)}
  if(base!=null&&!reduce)world.sun.intensity=base*(1-.22*Math.exp(-q*q/300)+.05*Math.sin(u*Math.PI/75));
 }
}
