import * as T from 'three';

// Local coordinates: x across the track, y height, z along travel.
// Bake repeated pieces into shared batches. Only the hero prop moves.
const palette=[
 ['#ed4337','#7aedff'],['#ff7261','#7cf6ec'],['#8448ed','#ff68d7'],['#bb3926','#ffd579'],
 ['#a74c30','#ffb740'],['#39229c','#42fffc'],['#ff8130','#fff8bf'],['#fc5263','#ffcc73'],
 ['#508243','#d1f558'],['#482737','#ff651c'],['#6978ca','#95edff'],['#2c568d','#ff9c52'],
 ['#e92965','#94edff'],['#176474','#4bffaa'],['#328eef','#ffe185'],['#188aa2','#ffbf45'],
 ['#146f87','#54ffdb'],['#4b63cd','#acf6ff'],['#f55d77','#ffca51'],['#408564','#ffda58']
];
export function landmarks(scene,path,index,clear,low,resources){
 const i=index,pi=Math.PI,[paint,lamp]=palette[i];
 const dark='#16253c',steel='#475778',ivory='#fff4da',glass='#163752',timber='#874735';
 const night=[2,5,9,10,11,12,13,16,17].includes(i);
 let seed=771029+i*439;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const shapes={box:new T.BoxGeometry(),tube:new T.CylinderGeometry(1,1,1,low?8:12),
   rock:new T.IcosahedronGeometry(1,0),cap:new T.CylinderGeometry(.08,1,1,low?8:12),
   ring:new T.TorusGeometry(1,.065,5,low?24:36)};
 const matte=new T.MeshLambertMaterial({flatShading:true});
 const lit=new T.MeshBasicMaterial({toneMapped:false});
 resources.push(...Object.values(shapes),matte,lit);
 const batches=new Map(),actor=new T.Group(),obj=new T.Object3D();
 const at=(d,x=0)=>{const p=path(d,x);return {x:p.x,y:p.y,z:p.z,yaw:p.yaw}};
 const center={x:0,y:0,z:0,yaw:0};
 function put(p,x,y,z,w,h,d,c,shape='box',rz=0,rx=0,ry=0,bright=false){
   const a=Math.cos(p.yaw),b=Math.sin(p.yaw);
   obj.position.set(p.x+a*x+b*z,p.y+y,p.z-b*x+a*z);
   obj.rotation.set(rx,p.yaw+ry,rz,'YXZ');
   obj.scale.set(w,h,d);obj.updateMatrix();
   const glow=bright||c===lamp;
   const key=shape+Number(glow)+Number(p===center);
   if(!batches.has(key))batches.set(key,{shape,glow,parent:p===center?actor:scene,parts:[]});
   batches.get(key).parts.push([obj.matrix.clone(),c]);
 }
 const rod=(p,x,y,z,X,Y,r,c)=>put(p,(x+X)/2,(y+Y)/2,z,Math.hypot(X-x,Y-y),r,r,c,'box',Math.atan2(Y-y,X-x));
 const rim=(p,x,y,z,r,c)=>put(p,x,y,z,r,r,r,c,'ring');
 const anchors=[];
 function span(start){
   for(let k=0;k<40;k++){
     const d=start+(k%2?1:-1)*Math.ceil(k/2)*2;
     const a=at(d,16),b=at(d,-16);
     if(clear(a.x,a.z,13)&&clear(b.x,b.z,13)){anchors.push(d);return at(d)}
   }
   return null;
 }
 function supports(p,h,w,c){
   for(const s of [-1,1]){
     put(p,s*16,h*.5-1,0,1.65,h+2,w,c);
     put(p,s*16,1.1,0,2.15,2.7,w+.6,dark);
     for(const y of [2.6,h-1])put(p,s*16,y,0,1.86,.28,w+.24,lamp);
     rod(p,s*16,h-3.5,-w*.4,s*11,h,.6,c);
   }
 }
 function deck(p,y,c,w){
   put(p,0,y,0,38,.9,w,c);
   put(p,0,y-.44,-w*.5,38,.15,.16,lamp);
   for(let j=-9;j<=9;j++)put(p,j*2,y-.55,0,.24,.44,w+.4,dark);
 }
 let move=()=>{};
 function moving(p,x,y,z,animate){
   actor.position.set(p.x+Math.cos(p.yaw)*x+Math.sin(p.yaw)*z,p.y+y,p.z-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z);
   actor.rotation.y=p.yaw;
   const base=actor.position.clone();
   move=t=>animate(t,base,p.yaw);
 }
 // Each route has a distinct silhouette above the first straight.
 const p=span(i===15?448:i===13?145:112);
 if(p){
   if(i===0||i===17){
     // Alpine cableway with suspended glazed cabin.
     supports(p,18,1.3,steel);
     for(const s of [-1,1])put(p,0,18,s*.65,68,.15,.15,dark);
     for(const x of [-16,16]){
       put(p,x,18,0,4,.45,3,ivory);
       for(const j of [-1,1])rim(p,x+j,17.8,-1.25,.56,dark);
     }
     moving(p,0,13.2,0,(t,b,a)=>{
       const x=21*Math.sin(t*.38);
       actor.position.set(b.x+x*Math.cos(a),b.y,b.z-x*Math.sin(a));
       actor.rotation.z=.035*Math.sin(t*1.4);
     });
     put(center,0,3,0,.32,3.6,.45,dark);
     put(center,0,4.65,0,2,.45,2,steel);
     put(center,0,0,0,5.4,3.8,3.6,paint);
     put(center,0,.48,0,5.5,1.74,3.7,glass);
     for(const x of [-2.54,-.85,.85,2.54])put(center,x,.5,0,.16,2,3.8,ivory);
     put(center,0,1.9,0,5.8,.4,4,ivory);
     put(center,0,-1,0,5.5,.24,3.8,lamp);
   }else if([1,6,14,15].includes(i)){
     // Coastal landmarks: reef lighthouse, island lookout, seaside wheel, regatta.
     const side=at(anchors[0],-30);
     if(i===14&&clear(side.x,side.z,24)){
       for(const s of [-1,1])rod(side,s*10,-1,0,0,17,1.2,ivory);
       moving(side,0,17,-1.1,t=>actor.rotation.z=t*.15);
       for(const r of [12,13])rim(center,0,0,0,r,ivory);
       for(let j=0;j<16;j++){
         const a=j*pi/8,x=Math.cos(a)*13,y=Math.sin(a)*13;
         rod(center,0,0,0,x,y,.19,steel);
         put(center,x,y,-.55,1.15,1.15,1.2,[paint,lamp,'#ff5562','#41efa1'][j%4],'rock');
       }
     }else if(i===15){
       // Keep the pier and sand clear. A striped airship floats over the regatta.
       moving(p,14,29,0,(t,b)=>{actor.position.y=b.y+1.3*Math.sin(t*.65);actor.position.x=b.x+Math.sin(t*.24)*12});
       put(center,0,0,0,12,4.3,4.4,ivory,'rock');
       put(center,0,0,0,12.2,1.42,4.5,paint,'rock');
       put(center,-9,0,0,4,7,.48,lamp,'box',-.45);
       put(center,1,-4,0,5,1.5,2,timber);
       put(center,1,-3.7,0,4.7,.65,2.1,glass);
     }else if(clear(side.x,side.z,19)){
       const h=i===1?25:16;
       for(let j=0;j<5;j++){
         const r=4.3-j*.44;
         put(side,0,h*(j+.5)/5-1,0,r,h/5+.14,r,j%2?paint:ivory,'tube');
       }
       put(side,0,h-1,0,4,.55,4,dark,'tube');
       put(side,0,h+1,0,2.45,3.5,2.45,lamp,'tube');
       for(let j=0;j<8;j++)put(side,2.5*Math.cos(j*pi/4),h+1,2.5*Math.sin(j*pi/4),.22,4,.22,dark);
       put(side,0,h+4,0,3.85,3.2,3.85,paint,'cap');
       for(let j=0;j<9;j++)put(side,Math.cos(j*2)*5,.3,Math.sin(j*2)*5,3,2+rand()*3,3,'#6e808e','rock');
     }
   }else if(i===3||i===19){
     // Working timber windmill with four tapered canvas sails.
     const mill=at(anchors[0],-23);
     if(clear(mill.x,mill.z,17)){
       put(mill,0,7,0,5.2,17,5.2,ivory,'tube');
       put(mill,0,18,0,6.6,6.4,6.6,paint,'cap');
       put(mill,0,7,0,5.5,.8,5.5,timber,'tube');
       for(const x of [-2,0,2])put(mill,x,9,-4.9,1,2,.52,glass);
       moving(mill,0,15,-6,t=>actor.rotation.z=t*.49);
       for(let j=0;j<4;j++){
         const a=j*pi/2,x=Math.cos(a),y=Math.sin(a);
         rod(center,0,0,0,11*x,11*y,.45,timber);
         put(center,x*7-y,7*y+x,.1,7.8,1.95,.24,ivory,'box',a);
         for(let k=4;k<11;k+=2)put(center,x*k-y,k*y+x,-.1,.14,2,.14,paint,'box',a);
       }
       put(center,0,0,0,1,1,1,lamp,'rock');
     }
   }else if([4,8,9].includes(i)){
     // Layered stone span, ancient forest canopy or glowing volcanic shelf.
     const rock=i===4?'#a8452e':i===8?'#494d34':'#351e32';
     for(const s of [-1,1]){
       for(let j=0;j<6;j++)put(p,s*(18+j*.44),j*3,0,4.6+j*.34,4.4,6+rand()*2,j%2?rock:paint,'rock',j*.17);
       for(let j=0;j<8;j++)put(p,s*(14+rand()*2.8),9+j,rand()*5-2.5,.6,4+rand()*6,.48,i===9?lamp:rock,'box',.1*s);
     }
     for(let j=-6;j<=6;j++){
       const h=17-Math.abs(j)*.58;
       put(p,j*2.8,h,0,4.6,3.4,5.3,rock,'rock',j*.23);
       put(p,j*2.8,h+2,-1,4.4,2.1,5,i===8?'#478b37':i===9?'#e9451a':'#ed9c56','rock');
       if(i===8){
         put(p,j*2.8,h+4,0,4,4+rand()*4,6,j%2?'#14654a':'#77b639','rock');
         put(p,j*2.8,h-2,-4,.17,5+rand()*3,.22,'#27652a');
       }
     }
   }else if(i===13){
     // A low tunnel needs wall details below the existing ceiling.
     for(let j=0;j<24;j++){
       for(const side of [-1,1]){
         const q=at(25+j*50,side*14.4);
         if(!clear(q.x,q.z,12.2))continue;
         put(q,0,3.7,0,.9,7.5,1.6,dark);
         for(const y of [1.5,5.6])put(q,0,y,0,1.2,.45,2,lamp);
         put(q,0,3.5,0,.42,3.4,1.8,j%3?paint:'#ff8c44');
         if(j%3===0){
           put(q,0,3.5,-1,.22,2.8,1.6,steel,'tube',0,pi/2);
           rim(q,0,3.5,-2.45,1.38,lamp);
         }
       }
     }
   }else if([10,16].includes(i)){
     // Ribbed launch tubes, with inset light strips and a rotating outer collar.
     supports(p,14,2,steel);
     for(let j=0;j<4;j++){
       const q=at(anchors[0]+j*6);
       rim(q,0,2,0,15.4,dark);rim(q,0,2,-.85,14.85,j%2?lamp:paint);
       for(const s of [-1,1])put(q,s*14,4,0,1.38,10,3,steel);
     }
     moving(p,0,2,-2,t=>actor.rotation.z=t*(i===13?.26:.42));
     for(let j=0;j<24;j++){
       const a=j*pi/12;
       put(center,15*Math.cos(a),15*Math.sin(a),0,2.6,j%3?.7:1.65,1.3,j%3?steel:lamp,'box',a);
     }
   }else{
     // Lit elevated rail with a passing commuter train.
     supports(p,10,4,steel);deck(p,10,dark,5);
     for(let j=-6;j<=6;j++){
       rod(p,j*3,10.6,-2,j*3+1.5,12,.21,steel);
       rod(p,j*3+1.5,12,-2,j*3+3,10.6,.21,steel);
     }
     put(p,0,12,-2,40,.16,.19,ivory);
     put(p,0,10,0,132,.88,4.6,dark);
     moving(p,0,12.66,0,(t,b,a)=>{
       const x=39*Math.sin(.42*t+i);
       actor.position.set(b.x+x*Math.cos(a),b.y,b.z-x*Math.sin(a));
     });
     for(let k=-1;k<2;k++){
       const x=k*15;
       put(center,x,0,0,14.7,3.7,3.5,i===12?ivory:paint);
       put(center,x,1.97,0,14.3,.29,3.25,steel);
       put(center,x,-.99,0,14.8,.34,3.55,lamp);
       for(let j=-4;j<=4;j++)put(center,x+j*1.52,.42,0,1.16,1.46,3.59,j%4?lamp:glass);
       for(const s of [-1,1])put(center,x+s*4,-1.9,0,3,.8,3,dark);
     }
   }
 }
 // Build several neighbourhoods around the lap. Leave the inside of bends open.
 const coast=[1,6,14,15].includes(i),farm=i===3||i===19,ice=i===0||i===17;
 const highrise=[2,5,7,11,12,18].includes(i);
 const industrial=[10,13,16].includes(i);
 function site(d,side,radius){
   for(const offset of [23,29,36]){
     const q=at(d,side*offset);
     if(clear(q.x,q.z,radius+13))return q;
   }
 }
 function windowBand(q,y,width,z,n){
   put(q,0,y,z,width,2,.23,glass);
   for(let k=0;k<n;k++)put(q,((k+.5)/n-.5)*width,y,z-.14,width/n*.72,1.54,.1,night&&rand()>.38?lamp:rand()>.5?'#50849a':'#355478');
 }
 for(let k=0;k<(low?12:18);k++){
   const d=178+k*(964/(low?12:18)),s=k%2?1:-1;
   const q=site(d,s,8);
   if(!q)continue;
   if(coast){
     if(i===15){
       // Beach patrol launches outside the surf, on the water side only.
       if(k%3!==1)continue;
       const boat=at(d,37);
       if(!clear(boat.x,boat.z,28))continue;
       put(boat,0,.48,0,3.7,1.4,10.6,ivory,'rock');
       put(boat,0,.67,0,3.82,.46,10.65,'#ff633d','rock');
       put(boat,0,1.82,0,3.4,1.45,5.2,glass);
       put(boat,0,2.7,0,4,.34,6,ivory);
       put(boat,0,3.9,0,.12,2.4,.12,dark);
       put(boat,0,5,0,1.5,.22,.24,ivory);
       for(let j=0;j<6;j++)put(boat,j%2?2:-2,.03,-6-j*2,.65,.12,2.5,'#abf3ff','rock');
       continue;
     }
     // Surf kiosks alternate with groups of palms and deck chairs.
     if(k%3===0){
       for(const x of [-4,4])for(const z of [-2,2])put(q,x,1,z,.54,4,.54,timber);
       put(q,0,2.6,0,12,.6,8,ivory);
       put(q,0,5,0,9,4.4,5.6,k%2?paint:'#1cafa8');
       windowBand(q,5.4,8,-2.88,4);
       put(q,0,7.4,0,11,.6,7.5,ivory);
       for(let j=-5;j<=5;j++)put(q,j,6.8,-3.6,1,.25,2.4,j%2?paint:ivory,'box',0,-.38);
     }else{
       for(let j=-1;j<=1;j++){
         const h=7+rand()*6,x=j*4;
         put(q,x,h*.45,j, .36,h*1.1,.36,timber,'tube',j*.12);
         for(let n=0;n<7;n++){
           const a=n*2*pi/7,o=2.25;
           put(q,x-j*h*.06+o*Math.sin(a),h-.3,j+o*Math.cos(a),1,.5,3.3,n%2?'#22895b':'#98d74b','rock',0,.31,a);
         }
       }
     }
   }else if(highrise){
     // Terraced street fronts with window bays, roof plant and luminous trim.
     const height=8+Math.floor(rand()*6)*3,facade=night?['#1d234b','#303363','#473769']:['#ffbc7e','#ef8369','#cbc0df'];
     put(q,0,height/2-1,0,12,height+2,9,facade[k%3]);
     for(let y=2;y<height-1;y+=3.3)windowBand(q,y,11,-4.58,low?4:6);
     for(const x of [-6,6])put(q,x,height*.5,-4.6,.24,height,.32,k%3?steel:lamp);
     put(q,0,height,0,12.7,.56,9.7,steel);
     put(q,0,height+1,1,4,2,3,dark);
     put(q,0,3.6,-5,13,.45,3,paint);
     put(q,0,3.5,-6.54,12.8,.18,.16,lamp);
     if(i===12||i===5){
       put(q,-5.4,8,-6,2.3,9,.9,paint);
       for(let n=0;n<3;n++)rim(q,-5.4,5.4+2.55*n,-6.52,.79,lamp);
     }
   }else if(farm||ice){
     // Gabled lodges, orchard barns, timber balcony rails and chimney pots.
     const roof=ice?'#e3f6ff':k%2?'#473f46':'#394752';
     put(q,0,2.5,0,10,7,9,ice?timber:paint);
     for(let j=0;j<5;j++)put(q,0,6+j*.62,0,10-j*2,.8,9,ice?timber:paint);
     for(const side of [-1,1]){
       put(q,side*2.94,7.5,0,7.5,.8,11,roof,'box',-side*.51);
       put(q,side*3,3.83,-4.6,2.2,2.3,.14,lamp);
       put(q,side*3,3.83,-4.72,.16,2.3,.15,dark);
       put(q,side*3,3.83,-4.72,2.2,.16,.15,dark);
     }
     put(q,0,1.84,-4.61,2.6,3.8,.25,dark);
     put(q,3.4,8.8,2,1,3.6,1,timber);
     if(ice){
       put(q,0,1.3,-5.4,11,.32,2.3,ivory);
       for(let j=-5;j<=5;j++)put(q,j,2,-6.4,.2,1.6,.2,timber);
       put(q,0,2.8,-6.4,11,.22,.22,timber);
     }else{
       for(let j=0;j<4;j++)put(q,6,1.15+j*.25,j*2-3,1.35,2,1.35,'#e7a744','tube',pi/2);
     }
   }else if(industrial&&i!==13){
     // Banded pressure vessels, observation windows and service conduits.
     for(let j=-1;j<=1;j++){
       const h=8+rand()*13;
       put(q,j*4,h/2-1,0,1.9,h+2,1.9,steel,'tube');
       for(let n=1;n<5;n++)put(q,j*4,h*n/5,0,2,.4,2,n%2?lamp:dark,'tube');
       put(q,j*4,h+.22,0,2,.72,2,dark,'tube');
       put(q,j*4,h/2,-2,.42,h,.36,paint);
     }
     put(q,0,4,-2.5,14,1,1,dark);
     put(q,0,4,-3.1,14,.23,.18,lamp);
   }else{
     if(i===13)continue;
     // Layered mesas, glowing magma seams or a terraced jungle ruin.
     const colors=i===8?['#325743','#58784c','#94b448']:i===9?['#321d33','#681f31','#462741']:['#b14b30','#cd6c3e','#f19854'];
     const count=4+Math.floor(rand()*5);
     for(let j=0;j<count;j++){
       const r=6.7-j*.47;
       put(q,j*.2,j*2,0,r,2.35,r,colors[j%3],i===8?'box':'tube',0,0,.07*j);
       if(i===9&&j%3===1)put(q,j*.2,j*2+.98,0,r+.1,.26,r+.1,lamp,'tube');
     }
     if(i===8)for(let j=0;j<8;j++)put(q,rand()*7-3,2*count+rand()*3,rand()*5-3,4,4,4,j%2?'#4f9c39':'#13754e','rock');
   }
 }
 // A second set piece at the far bend, with piers well outside the drivable road.
 if(!coast&&i!==13){
   const bridge=span(798);
   if(bridge){
     const h=ice?14:12;
     const frame=industrial||highrise?steel:timber;
     supports(bridge,h,3.6,frame);
     deck(bridge,h,frame,4.5);
     for(const side of [-1,1]){
       const z=side*2.17;
       for(let j=-8;j<=8;j++){
         put(bridge,j*2,h+1.25,z,.17,1.8,.17,frame);
         if(j<8)rod(bridge,j*2,h+.4,z,j*2+2,h+2,.18,frame);
       }
       put(bridge,0,h+2.15,z,34,.25,.24,ice?ivory:lamp);
       if(!industrial){
         for(let j=-16;j<=16;j++){
           const y=h+2.3+.03*j*j;
           rod(bridge,j,y,z,j+1,h+2.3+.03*(j+1)**2,.23,frame);
           if(j%2===0)rod(bridge,j,h+2.1,z,j,y,.12,frame);
         }
         put(bridge,side*16,h+5,0,1.7,11,4,frame);
         put(bridge,side*16,h+10.5,0,2.1,.45,4.6,lamp);
       }
     }
     for(let j=-7;j<=7;j++){
       const h0=1.1+rand()*1.5;
       if(ice)put(bridge,j*2,h-.5-h0/2,-2,.33,h0,.33,'#b9eeff','cap',pi);
       else if(i===8)put(bridge,j*2,h-1,-2,.22,h0*2,.19,'#5b9b3a');
       else if(i===12||farm||highrise)put(bridge,j*2,h-.94,-2,.45,.68,.45,j%2?lamp:paint,'rock');
     }
   }
 }
 // Distant layers break up the horizon without using any transparent planes.
 if(highrise||i===10){
   const count=low?34:54;
   for(let j=0;j<count;j++){
     const a=2*pi*j/count,r=305+rand()*88;
     const q={x:r*Math.sin(a),z:r*Math.cos(a),y:0,yaw:a};
     if(!clear(q.x,q.z,83))continue;
     if(highrise){
       const h=28+rand()*72;
       put(q,0,h/2-2,0,28,h+4,22,night?'#202649':'#644c77');
       put(q,0,h+3,0,16,6,16,steel);
       for(let l=6;l<h;l+=low?13:8)put(q,0,l,-11.2,25,1,.5,l%3?lamp:paint);
     }else{
       const h=(farm?18:ice?56:38)+rand()*40;
       put(q,0,-6,0,64,h,50,ice?'#7ba5ce':farm?'#68996c':i===8?'#20654a':i===4?'#b34f41':'#544163','rock',.23*rand());
       if(ice)put(q,0,h*.53,0,23,h*.36,19,'#cde9ff','rock');
     }
   }
 }
 const color=new T.Color();
 for(const {shape,glow,parent,parts} of batches.values()){
   const mesh=new T.InstancedMesh(shapes[shape],glow?lit:matte,parts.length);
   mesh.name='Circuit scenery '+i+' '+shape;
   parts.forEach(([matrix,c],n)=>{mesh.setMatrixAt(n,matrix);mesh.setColorAt(n,color.set(c))});
   mesh.computeBoundingSphere();parent.add(mesh);resources.push(mesh);
 }
 if(actor.children.length)scene.add(actor);
 move(0);
 return {move,anchors,batches:batches.size,parts:[...batches.values()].reduce((n,b)=>n+b.parts.length,0)};
}
