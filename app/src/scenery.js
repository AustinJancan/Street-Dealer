import * as T from 'three';

// The stage number distinguishes the two SoCal routes and the three cities.
// Background and fog only. Keep lighting on the racers and their art unchanged.
const skies = [
 null,
 ['#075ba9','#168ed6','#58cdea','#acecf6','#fff1d0'],
 ['#24327b','#684ebb','#dd85bd','#ffb689','#ffe5ac'],
 ['#2770a3','#68b6df','#b9e0e9','#ffe0a2','#ffe5ac'],
 ['#372050','#9e3e62','#ee674b','#ffac55','#ffdda0'],
 ['#030620','#101345','#34347e','#774390','#ff718c'],
 ['#125391','#247ace','#72c3f1','#ffd5ae','#ffecbd'],
 ['#361864','#954c99','#f67482','#ffac55','#ffe2a6'],
 ['#083b46','#157466','#68b990','#c6e3a5','#ffe3a5'],
 ['#1b1226','#451d37','#922741','#ff5425','#ffb14f'],
 ['#01020e','#080c26','#171c4c','#303468','#663d77'],
 ['#111d37','#2d4764','#627da0','#efa087','#ffd799'],
 ['#090621','#21104d','#531479','#c73491','#ff8aaa'],
 ['#020509','#06141e','#0a292a','#155345','#4f8065'],
 ['#2569ac','#469fee','#8ed8ef','#ffd2c2','#ffeec8']
];
export function stageSky(i, original) { return skies[i] || original; }

export function scenery({i,scene,path,clearOfRoad,low,texture,resources}) {
 if (!i || !skies[i]) return null;
 const tau = Math.PI*2, groups = new Map(), anim = [];
 let seed=1234+i*715;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const fog=['','#98e2ec','#e59ccc','#ffe3aa','#ee9267','#453478','#ffdab7','#ff997a','#89ceb1','#ac3b2e','#262452','#8798b6','#712376','#14584a','#ffdfca'];
 scene.fog=new T.Fog(fog[i],i===13?38:86,[0,660,540,625,610,490,700,580,390,510,865,382,465,235,720][i]);
 // Static pieces share one draw per shape/material. Animated groups move as a unit.
 function add(shape,p,y,w,h,d,color,yaw=0,roll=0,group='lit',pitch=0){
   const key=shape+'/'+group;
   if(!groups.has(key)) groups.set(key,[]);
   groups.get(key).push([p.x,y,p.z,w,h,d,color,yaw,roll,pitch]);
 }
 function near(p,dx,dz=0) {
   return {x:p.x+dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw),z:p.z-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw),yaw:p.yaw};
 }
 const sites=(count,offset,pad,make)=>{
   for(let j=0;j<count;j++){
     const side=j%2 ? 1:-1, dist=(100+1200*j/count)%1200;
     const p=path(dist,side*(offset+rand()*3));
     if(clearOfRoad(p.x,p.z,12+pad)) make(p,j,side,dist);
   }
 };
 const box=(p,y,w,h,d,c,group='lit',roll=0)=>add('box',p,y,w,h,d,c,p.yaw,roll,group);
 const stone=(p,y,w,h,d,c,r=0,group='lit')=>add('rock',p,y,w,h,d,c,p.yaw,r,group);
 function beam(p,q,y,z,w,color,group='lit'){
   const a=q.x-p.x,b=q.z-p.z,c=z-y;
   add('box',{x:(p.x+q.x)/2,z:(p.z+q.z)/2},(y+z)/2,w,w,Math.hypot(a,b,c),color,Math.atan2(a,b),0,group,-Math.atan2(c,Math.hypot(a,b)));
 }
 const glow=['','#36f7ec','#58fcff','#ffd030','#ff7948','#30e7ff','#ff5840','#ff4797','#b3ff40','#ff5b14','#69faff','#ffa04f','#ff348a','#60ffaf','#ff7343'][i];
 const alt=['','#ff7150','#ff4b9d','#fffbb8','#ffc875','#a464ff','#44d6ff','#ffdc51','#f6b6ff','#ffcf44','#c695ff','#73cfff','#24eafc','#ffad30','#4de5fa'][i];
 // Soft vertical streaks at the kerb. One procedural map, no second camera.
 const wet=[9,10].includes(i);
 if(wet) {
   for(let j=0;j<76;j++){
     const p=path(100+j*1200/76,(j%2?1:-1)*(7.4+rand()*1.2));
     add('plane',p,.025,3+rand()*2,8+rand()*7,1,j%4<2?glow:alt,p.yaw,0,'reflection',-Math.PI/2);
   }
 }
 if([1,6,14].includes(i)){
   // Broken bands of whitecaps, outside the island skirt.
   for(let j=0;j<(low?150:300);j++){
     const a=rand()*tau,r=250+rand()*125;
     const p={x:r*Math.cos(a),z:r*.78*Math.sin(a),yaw:-a-Math.PI/2};
     box(p,-.56,3+rand()*13,.12,.38+rand()*.62,j%3?'#bbfff7':'#65e2ff','surf');
   }
   sites(38,22,5,(p,j)=>{
     const h=8+rand()*8;
     beam(p,near(p,1.5),-.8,h,.5,'#865034');
     const crown=near(p,1.5);
     for(let n=0;n<7;n++){
       const a=n*tau/7;
       const b={x:crown.x+Math.cos(a)*2,z:crown.z-Math.sin(a)*2,yaw:a};
       stone(b,h+.2,3.25,.46,1.04,['#117958','#36ad59','#76c346'][n%3],-.24);
     }
     for(let n=0;n<3;n++) stone(near(p,n-1,1),.42,1.4,.96,1.1,n===1?'#326760':'#56ad58');
   });
   if(i===1) {
     // Turquoise cove: limestone needles and hot coral tips.
     sites(27,40,11,(p,j)=>{
       const h=9+rand()*25;
       stone(p,h*.24,8,h*.83,7,'#52858b',.13);
       stone(p,h*.85,6,h*.31,5,'#36a771',.13);
       for(let k=-2;k<=2;k++)stone(near(p,k*1.7,6),1,1,3+rand()*4,1,j%2?'#ff7856':'#ffba65',k*.29);
     });
   } else if(i===6) {
     // Striped resort parasols, alternating colours around the beach.
     sites(42,17.5,3,(p,j)=>{
       box(p,1.85,.15,4,.15,'#825238');
       for(let k=0;k<8;k++){
         const a=tau*k/8;
         stone({x:p.x+Math.cos(a)*1.12,z:p.z-Math.sin(a)*1.12,yaw:a},3.6,1.58,.36,.95,k%2?'#fff8d0':j%3?glow:alt,-.32);
       }
       box(p,.44,1.3,.28,3.4,'#fff4cb');
     });
   } else {
     // Long Beach lifeguard huts on stilts, with decks and rescue floats.
     sites(16,24,6,(p,j)=>{
       for(const x of [-2,2])for(const z of [-2,2])box(near(p,x,z),1.6,.32,4,.32,'#93603d');
       box(p,3.5,7,.4,6.6,'#f6d7a5');box(p,5,5,3,4.6,j%2?'#46bfde':'#f8ae56');
       box(p,5.7,5.1,1.25,4.7,'#1d4e64');box(p,6.8,6.5,.55,6,'#fff5db');
       box(near(p,0,-2.6),4.3,3,.5,.33,'#fd481d');
       box(p,8,.13,3,.13,'#515770');box(near(p,1),9,2,1,.1,'#ff663b','light');
       for(let k=0;k<6;k++)box(near(p,0,3.4+k*.58),3.2-k*.55,2,.23,.63,'#d59d66');
     });
   }
 }
 if([2,5,7,12].includes(i)){
   // Art-deco spires, electric pylons, boulevard starbursts and lanterns.
   sites(38,18.6,4,(p,j)=>{
     const c=j%4<2?glow:alt;
     if(i===2){
       const h=14+rand()*20;
       for(let k=0;k<3;k++){
         const b=near(p,(k-1)*1.9),v=h*(k===1?1:.76);
         box(b,v/2,1.85,v,5,'#344872');box(near(b,0,-2.54),v*.57,.34,v*.84,.14,c,'light');
         box(b,v,1.9,.4,5.1,c,'light');
       }
     } else if(i===5){
       box(p,6,1.5,13,2,'#161538');
       for(let k=0;k<4;k++)box(p,5+k*2,1.7,.38,2.15,c,'light');
       box(p,13,.34,5,.34,c,'light');
     } else if(i===7){
       box(p,5,.36,10,.36,'#58304b');
       for(let k=0;k<4;k++)box(p,9,.38,6,.25,c,'light',Math.PI*k/4);
       stone(p,9,1.35,1.35,.5,'#fff2b5',0,'light');
       box(p,6,4.6,.55,.44,'#60ffff','light');
     } else {
       box(p,5,.35,10,.35,'#481634');box(p,9.8,5,.32,.4,'#361029');
       for(let k=-1;k<=1;k++){
         const b=near(p,k*1.63);
         box(b,8.7,.09,2,.09,'#231225');
         stone(b,7.3,.72,1.16,.72,k===0?'#ffce79':'#ff3059',0,'light');
         box(b,6.24,.8,.17,.8,'#321326');
       }
     }
   });
   if(i===5||i===12){
     for(let j=0;j<6;j++){
       const d=135+j*200;
       for(let k=0;k<5;k++){
         const p=path(d+5*k);
         const h=i===5?14:17;
         const color=j%2?alt:glow;
         for(const dir of [-1,1]){
           const b=path(d+5*k,dir*16);
           if(clearOfRoad(b.x,b.z,13))box(b,h/2,.5,h,.65,'#241e44');
         }
         box(p,h,33,.35,.65,color,'light');
         if(i===12)for(let l=-4;l<=4;l++)stone(near(p,l*3.3),h-1.15,.68,1.12,.68,(l+k)%2?'#ff4260':'#ffcf87',0,'light');
       }
     }
   }
 }
 if(i===3){
   sites(34,21,5,(p,j)=>{
     for(let k=-2;k<=2;k++){
       const b=near(p,k*1.85),h=1.6+rand()*1.6;
       box(b,h/2,.14,h,.14,'#547432');
       stone(b,h,.83,.83,.32,'#ffb414',0,'light');
       stone(near(b,0,-.22),h,.48,.48,.24,'#653323');
     }
     if(j%4===0){
       box(p,7,2,15,2,'#fff0cb');
       box(p,15,3,.85,3,'#bd452a');
       const b=near(p,0,-1.55);
       for(let k=0;k<4;k++){
         const a=k*Math.PI/2+.32;
         box(near(b,Math.cos(a)*3),14+Math.sin(a)*3,5.9,.95,.26,k%2?'#e25932':'#fff3c8','lit',a);
       }
     }
   });
   for(let j=0;j<12;j++){
     const p=path(153+j*100,(-1)**j*48),h=29+rand()*36;
     stone(p,h,6,7.8,6,j%2?'#ff5136':'#348ad2',0,'float');
     stone(p,h+.2,6.3,3.25,6.3,'#ffde68',0,'float');
     box(p,h-8,2.2,1.8,2.2,'#753825','float');
   }
 }
 if(i===4||i===9){
   sites(43,29,11,(p,j)=>{
     const h=8+rand()*28,w=4+rand()*4;
     const colors=i===4?['#85382a','#bf5034','#f68c48','#963826','#d0753c']:['#1c192a','#352030','#fa4112','#2b1d29','#191a25'];
     let base=-2;
     for(let k=0;k<5;k++){
       const dh=h*[.38,.26,.065,.21,.135][k];
       add('strata',p,base+dh/2,w*(1-.07*k),dh+.1,w*(1-.08*k),colors[k],p.yaw,0,i===9&&k===2?'light':'lit');
       base+=dh;
     }
     if(i===9) for(let k=0;k<9;k++) {
       const b=near(p,rand()*10-5,rand()*10-5);
       stone(b,base+rand()*8,.18,.52,.18,k%2?glow:alt,rand()-.5,'embers');
     }
   });
   sites(60,17,3,(p,j)=>{
     for(let k=0;k<3;k++)stone(near(p,k-1),.36,.78,1+rand()*2,.96,i===4?'#a4432e':'#311e2c',k*.24);
     if(i===9)stone(p,1,.5,3,.5,'#ff7224',.17,'light');
   });
 }
 if(i===8){
   sites(low?50:80,20,5,(p,j)=>{
     const h=11+rand()*14, b=near(p,0,1);
     box(p,h/2,1.4,h+3,1.6,'#493a30');
     for(let n=0;n<4;n++){
       const tip=near(b,rand()*9-4,rand()*8-4);
       stone(tip,h+n*.63,6,3.5,6,['#126551','#16845b','#449546','#77b93c'][n]);
       box(tip,h-5,.19,6+rand()*4,.22,'#225d36');
       stone(near(p,n-1.5),1,.7,2.5,.9,n%2?'#4b9f32':'#196e42',n*.68-.94);
     }
     stone(b,2,.69,1.5,.75,j%2?'#ff5937':'#ffd94e',.4);
   });
 }
 if(i===10){
   // Low-gravity asteroid clusters and orbital navigation beacons.
   sites(46,24,6,(p,j)=>{
     stone(p,.2,3.9,2.3,3.9,'#505377');
     for(let k=0;k<3;k++){
       const b=near(p,k*4,rand()*5),r=1+rand()*4;
       stone(b,12+rand()*44,r,r*.84,r*1.16,k===2?'#8167a1':'#515885',j,'orbit');
     }
     box(p,4,.45,8,.45,'#bfcce8');box(p,8,.66,2,.66,j%2?glow:alt,'light');
   });
   for(let j=0;j<5;j++){
     const p=path(135+j*240);
     for(let n=0;n<3;n++)add('ring',p,30+n*4,19+n*2,19+n*2,1,n===1?alt:glow,p.yaw,0,'light');
   }
 }
 if(i===11||i===13){
   const tunnel=i===13;
   for(let j=0;j<(tunnel?56:24);j++){
     const d=108+1200*j/(tunnel?56:24),p=path(d);
     const c=j%4===0?alt:glow,h=tunnel?11:18;
     for(const side of [-1,1]){
       const b=path(d,side*14.4);
       if(!clearOfRoad(b.x,b.z,12.25))continue;
       box(b,h/2,1.3,h+1,1.4,tunnel?'#18404a':'#323f54');
       box(near(b,0,-.8),h*.6,.38,h*.72,.22,c,'light');
       if(tunnel){
         const q=path(d+1200/56,side*14.4);
         if(clearOfRoad(q.x,q.z,12.25)&&clearOfRoad((b.x+q.x)/2,(b.z+q.z)/2,13))
           for(let k=0;k<2;k++) beam(b,q,5+k*2,5+k*2,1.36,k?'#b26437':'#327585');
       }
     }
     box(p,h,30,1.2,1.5,tunnel?'#214657':'#273044');
     box(p,h-.68,tunnel?9:23,.22,1.5,c,'light');
     if(!tunnel){
       for(const side of [-1,1]) {
         const b=path(d,side*14.4);
         beam(b,p,h+8,h,.46,'#afc4cd');
         box(b,h+4,1.28,9,1.3,'#435066');
         box(b,h+9,1.4,.68,1.4,alt,'light');
       }
     }
   }
 }
 const geo={
   box:()=>new T.BoxGeometry(),rock:()=>new T.DodecahedronGeometry(1,0),
   ring:()=>new T.TorusGeometry(1,.019,5,44),
   strata:()=>new T.CylinderGeometry(.84,1,1,8),plane:()=>new T.PlaneGeometry()
 };
 const temp=new T.Object3D(), color=new T.Color();
 for(const [key,list] of groups){
   const [shape,kind]=key.split('/');
   const g=geo[shape]();
   let mat;
   if(kind==='reflection'){
     const map=texture(96,192,(ctx,w,h)=>{
       for(let y=0;y<h;y++){
         const fade=Math.sin(Math.PI*y/h)**2;
         const a=rand()*.34+.13;
         const x=48+rand()*13-6;
         const gradient=ctx.createLinearGradient(0,0,w,0);
         for(const [u,v] of [[0,0],[x/w-.1,.26],[x/w,1],[x/w+.1,.26],[1,0]])
           gradient.addColorStop(u,'rgba(255,255,255,'+a*v*fade+')');
         ctx.fillStyle=gradient;ctx.fillRect(0,y,w,1);
       }
     });
     resources.push(map);
     mat=new T.MeshBasicMaterial({map,transparent:true,opacity:i===11?.85:.58,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
   } else if(['light','embers','surf'].includes(kind))mat=new T.MeshBasicMaterial({toneMapped:false});
   else mat=new T.MeshLambertMaterial();
   const mesh=new T.InstancedMesh(g,mat,list.length);
   mesh.name='Circuit '+(i+1)+' '+key;
   list.forEach(([x,y,z,w,h,d,c,yaw,roll,pitch],n)=>{
     temp.position.set(x,y,z);temp.scale.set(w,h,d);
     temp.rotation.set(pitch,yaw,roll,'YXZ');temp.updateMatrix();
     mesh.setMatrixAt(n,temp.matrix);mesh.setColorAt(n,color.set(c));
   });
   scene.add(mesh);resources.push(mesh,g,mat);
   if(['float','surf','orbit','embers'].includes(kind))anim.push([kind,mesh]);
 }
 return t=>{
   for(const [kind,m] of anim){
     if(kind==='surf'){m.position.y=.09*Math.sin(t*1.8);m.rotation.y=.012*Math.sin(t*.58);}
     if(kind==='float'){m.position.y=1.6*Math.sin(t*.51);m.position.x=5*Math.sin(t*.18);}
     if(kind==='orbit'){m.position.y=1.4*Math.sin(t*.66);m.rotation.y=.019*Math.sin(t*.35);}
     if(kind==='embers'){m.position.y=2+Math.sin(t*1.7)*2;m.position.x=1.6*Math.sin(t*.9);}
   }
 };
}
