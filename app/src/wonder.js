import * as T from 'three';
// Static architecture is batched by primitive, with color per instance.
export function wonderWorld(scene,path,i,clear,resources){
 const shapes={block:new T.BoxGeometry(),orb:new T.SphereGeometry(1,12,8),pipe:new T.CylinderGeometry(1,1,1,12),peak:new T.ConeGeometry(1,1,7),ring:new T.TorusGeometry(1,.055,6,32)};
 const groups={},obj=new T.Object3D(),rotors=[],pi=Math.PI;
 let seed=i*607;
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 function put(type,p,y,w,h,b,col,ry=0,rz=0,rx=0){
   obj.position.set(p.x,y,p.z);obj.scale.set(w,h,b);obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix();
   (groups[type]??=[]).push([obj.matrix.clone(),col]);
 }
 function sign(p,y,text,width,bg,fg){
   const c=document.createElement('canvas');c.width=768;c.height=144;
   const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,768,144);ctx.strokeStyle=fg;ctx.lineWidth=6;ctx.strokeRect(7,7,754,130);
   ctx.font='900 85px sans-serif';ctx.textAlign='center';ctx.fillStyle=fg;ctx.fillText(text,384,103,705);
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;resources.push(tex);
   const mesh=new T.Mesh(new T.PlaneGeometry(width,width*144/768),new T.MeshBasicMaterial({map:tex}));
   mesh.position.set(p.x,y,p.z);mesh.rotation.y=p.yaw+pi;scene.add(mesh);
 }
 const white='#fffaf0',dark='#1a3247',mint='#47ffca';
 for(let j=0;j<72;j++){
   const d=j*1200/72,side=j%2?1:-1,p=path(d,side*21),q=path(d,side*(47+rnd()*55));
   if(i===16){
     const hue=j%3?mint:'#c479ff';
     if(clear(p.x,p.z,16)){
       put('pipe',p,9,4,18,4,dark);put('pipe',p,9,4.1,13,4.1,hue);
       for(const y of [2,16,19])put('pipe',p,y,4.6,.8,4.6,white);
       for(let k=0;k<3;k++)put('orb',path(d+rnd()*4-2,side*17),4+rnd()*10,.55,.55,.55,white);
     }
     if(j%2===0){
       const a=path(d);put('ring',a,1,15,18,15,hue,a.yaw);
       put('block',a,20,48,1,9,dark,a.yaw);put('block',a,19.3,22,.5,2,white,a.yaw);
     }
     if(clear(q.x,q.z,29))put('block',q,16,25,38,24,'#324962',q.yaw);
   }else if(i===17){
     if(clear(q.x,q.z,43)){
       const h=45+rnd()*85;
       put('peak',q,h*.35,32,h,32,'#6386bc');put('peak',q,h*.69,13,h*.4,13,white);
     }
     if(d>=160&&d<=350){
       const a=path(d);put('block',a,21,50,8,21,'#679ed7',a.yaw);
       for(const s of [-1,1]){
         put('block',path(d,s*21),8,10,23,21,'#8ddcff',a.yaw);
         put('peak',path(d,s*12),16,2,5+rnd()*6,2,white,0,pi);
       }
     }else if(clear(p.x,p.z,17))put('peak',p,4,4,13+rnd()*16,4,'#a9ecff');
     if(j%9===3){
       const lane=side*6;
       put('orb',path(d,lane),.045,.84,.025,1.32,'#52749e',p.yaw);
       for(let t=-2;t<=2;t++)put('orb',path(d+1.55,lane+t*.43),.05,.19,.024,.27,'#52749e',p.yaw);
     }
   }else if(i===18){
     if(clear(q.x,q.z,33)){
       const h=28+rnd()*69;
       put('block',q,h/2,20,h,18,j%2?'#453957':'#7d6379',q.yaw);
       for(let y=6;y<h;y+=5)put('block',q,y,20.1,.76,18.1,y%3?'#f8ad65':'#8398cf',q.yaw);
       put('pipe',q,h+4,.28,9,.28,dark);
     }
     if(clear(p.x,p.z,15)){
       const h=12+rnd()*9;
       put('pipe',p,h/2,.48,h,.48,'#734239');
       for(let n=0;n<8;n++){
         const a=n*pi/4;
         put('orb',{x:p.x+Math.sin(a)*2.7,z:p.z+Math.cos(a)*2.7},h,1,.56,4.6,n%2?'#126755':'#284644',a,0,.24);
       }
     }
   }else{
     if(clear(q.x,q.z,38))put('orb',q,-3,30,12+rnd()*23,30,j%2?'#8ec943':'#5dad52');
     if(clear(p.x,p.z,16)){
       for(let k=-6;k<9;k+=3)put('block',path(d+k,side*17),1,.36,2,.4,'#985639',p.yaw);
       put('block',path(d,side*17),1.4,.23,.35,16,'#fff3c6',p.yaw);
       for(let f=0;f<10;f++)put('orb',path(d+rnd()*13,side*(14+rnd()*2)),.43,.38,.42,.38,f%3?'#ffdc40':'#fff9ea');
       if(j%7===2){
         put('pipe',p,7,3.8,14,3.8,white);put('peak',p,16,5,6,5,'#ce4732');
         const rot=new T.Group();rot.position.set(p.x-p.dx*4.2,12,p.z-p.dz*4.2);rot.rotation.order='YXZ';rot.rotation.y=p.yaw;
         for(const angle of [0,pi/2]){
           const blade=new T.Mesh(new T.BoxGeometry(1.35,17,.45),new T.MeshStandardMaterial({color:'#ffecbf'}));blade.rotation.z=angle;rot.add(blade);
         }
         scene.add(rot);rotors.push(rot);
       }else if(j%4===1){
         put('block',p,3.6,11,7,14,'#c43432',p.yaw);
         for(const s of [-1,1])put('block',{x:p.x+p.nx*s*3,z:p.z+p.nz*s*3},8,7,.6,16,'#333d4a',p.yaw,s*.43);
         put('block',{x:p.x-p.dx*7.15,z:p.z-p.dz*7.15},2.5,5,5,.25,white,p.yaw);
       }
     }
   }
 }
 if(i===17){
   const p=path(126,23);
   const at=(x,z)=>({x:p.x+x*p.nx+z*p.dx,z:p.z+x*p.nz+z*p.dz});
   put('orb',p,9,7,10,6,white);put('orb',p,19,5.5,5,5.5,white);
   put('orb',at(0,-4),18.7,4,3,2.4,'#739acf',p.yaw);
   for(const s of [-1,1]){
     put('orb',at(s*1.5,-6.3),19,.47,.66,.45,dark);
     put('orb',at(s*8,0),14,2.5,8,2.5,white,p.yaw,-s*.55);
     put('peak',at(s*4,0),23,1.3,6,1.3,'#504566',p.yaw,-s*.4);
   }
 }
 for(const d of [103,540,960]){
   const p=path(d);
   for(const s of [-1,1])put('pipe',path(d,s*14),6,.5,12,.5,dark);
   put('block',p,12,30,1,.8,dark,p.yaw);
   sign(path(d-1),12,['LAB 404   /   TEST ZONE','YETI MOUNTAIN','LOS ANGELES   ↗','CLOVER COUNTY'][i-16],23,['#002f40','#184581','#116750','#63492e'][i-16],white);
 }
 for(const [type,list] of Object.entries(groups)){
   const mesh=new T.InstancedMesh(shapes[type],new T.MeshStandardMaterial({roughness:.78}),list.length);
   list.forEach(([mat,color],j)=>{mesh.setMatrixAt(j,mat);mesh.setColorAt(j,new T.Color(color))});
   scene.add(mesh);
 }
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 return t=>{if(!still)for(const r of rotors)r.rotation.z=t*.65};
}
