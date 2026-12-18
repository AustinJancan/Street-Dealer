import * as T from 'three';

// Continuous bands with broken ridgelines, lit spurs and snow in the gullies.
// Vertex tints are baked once, even on mobile. Only a single draw for both ranges.
const ranges={
  0:['#243e65','#6290b7','#d5e9ff','#fff3dc',135],
  3:['#284f41','#618744','#a3ba53','#ffe8ac',59],
  4:['#592e42','#bb5841','#ff9954','#ffe299',110],
  8:['#133f42','#167059','#51ad61','#c5e988',106],
  9:['#1c1931','#51223b','#bb3821','#ffae42',150],
  17:['#1c275f','#3d54a0','#93caeb','#ddfdff',151],
  19:['#265354','#589350','#b2ce69','#ffecbd',47]
};
export function terrain(scene,index,low,resources){
 const scheme=ranges[index];if(!scheme)return;
 const [base,stone,summit,glint]=scheme.map((s,i)=>i<4?new T.Color(s):s);
 const alpine=index===0||index===17,meadow=index===3||index===19;
 const pos=[],col=[],n=low?212:344,rows=low?8:12;
 let seed=901+index*7951;
 const random=()=>(seed=seed*16807%2147483647)/2147483647;
 const light=new T.Vector3(-.68,.53,-.38).normalize(),normal=new T.Vector3(),edge=new T.Vector3();
 const tint=new T.Color(),haze=scene.fog?.color||summit;
 for(let band=0;band<2;band++){
   const up=[];
   for(let j=0;j<n;j++){
     const a=j*2*Math.PI/n,b=a+band*.71+index;
     const tooth=1-Math.abs(Math.sin(7*b+Math.sin(4*b)));
     const line=.72+.24*Math.cos(4*b)+.16*Math.sin(11*b)+.19*tooth+
       (meadow?.025:.13)*Math.cos(23*b)+random()*(meadow?.028:.10);
     const height=scheme[4]*line*(band?1.13:.74);
     const spin=Math.sin(b*5)*.05;
     const radial=(band?412:301)+Math.sin(6*b)*14+Math.cos(11*b)*11;
     const row=[];
     for(let k=0;k<=rows;k++){
       const f=k/rows,u=f*(1-f),az=a+spin*f;
       const flutes=Math.cos(39*b+f*3)+Math.sin(17*b-1.4*f)*.91;
       const r=radial+f*59+u*(38*flutes+random()*22);
       const y=-10+height*(f+(meadow?.12:.055)*Math.sin(f*Math.PI))+u*(random()-.45)*24;
       row.push({p:new T.Vector3(Math.cos(az)*r,y,Math.sin(az)*r),f,flutes});
     }
     up.push(row);
   }
   const face=(a,b,c)=>{
     normal.crossVectors(edge.subVectors(b.p,a.p),normal.subVectors(c.p,a.p)).normalize();
     if(normal.y<0)normal.negate();
     const sun=Math.max(0,normal.dot(light)),slope=normal.y;
     for(const v of [a,b,c]){
       const relief=v.f+.09*v.flutes+.25*(slope-.38);
       const snow=T.MathUtils.smoothstep(relief,alpine?.47:.62,alpine?.65:1.08);
       tint.copy(base).lerp(stone,T.MathUtils.smoothstep(v.f,.03,.78)).lerp(summit,snow);
       tint.multiplyScalar(.52+sun*.65+slope*.21);
       tint.lerp(glint,sun*sun*snow*.38);
       tint.lerp(haze,(band?.32:.045)+.26*Math.pow(1-v.f,3));
       pos.push(v.p.x,v.p.y,v.p.z);col.push(tint.r,tint.g,tint.b);
     }
   };
   for(let j=0;j<n;j++){
     const a=up[j],b=up[(j+1)%n];
     for(let k=0;k<rows;k++){
       face(a[k],a[k+1],b[k]);face(b[k],a[k+1],b[k+1]);
     }
   }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
 const mesh=new T.Mesh(geometry,material);mesh.name='Layered mountain range';
 scene.add(mesh);resources.push(material,geometry);
}

// Course-painted crash barriers on the outside of bends, lit at night.
// One texture and geometry for the whole lap. Each panel bends with the road.
export function raceWalls({scene,index,path,clear,tex,resources,accent}){
 if(index===15)return;
 const map=tex(1024,128,(c,w,h)=>{
   const color='#'+new T.Color(accent).getHexString();
   const bg=c.createLinearGradient(0,0,0,h);
   bg.addColorStop(0,'#32425c');bg.addColorStop(.25,'#111d35');bg.addColorStop(1,'#050e20');
   c.fillStyle=bg;c.fillRect(0,0,w,h);
   c.fillStyle=color;c.fillRect(0,1,w,7);c.fillRect(0,h-10,w,4);
   c.save();c.transform(1,0,-.21,1,22,0);
   c.font='italic 900 79px Arial, sans-serif';c.fillStyle='#f3faff';c.textAlign='center';
   c.fillText('STREET DEALER',508,91,620);
   for(const side of [-1,1]){
     c.fillStyle=color;
     for(let k=0;k<3;k++)c.fillRect(490+side*(346+46*k),28,25,68);
   }
   c.restore();
   for(let j=0;j<1024;j+=256){
     c.fillStyle='#0008';c.fillRect(j,0,4,h);
     c.fillStyle='#fffb';c.fillRect(j+6,14,5,5);c.fillRect(j+6,h-22,5,5);
   }
 });
 const vertices=[],uv=[],indices=[];
 for(let d=20;d<1190;d+=20){
   const a=path(d-12),b=path(d+22),turn=b.dx*a.nx+b.dz*a.nz;
   if(Math.abs(turn)<.14||Math.abs(turn)>.96)continue;
   const side=turn>0?-1:1,points=[];
   for(let k=0;k<=6;k++)points.push(path(d+k*3,side*12.16));
   if(points.some(p=>!clear(p.x,p.z,11.55)))continue;
   let last=-1;
   for(let k=0;k<7;k++){
     const p=points[k],j=vertices.length/3,u=side===1?1-k/6:k/6;
     vertices.push(p.x,.04,p.z,p.x,1.48,p.z);uv.push(u,0,u,1);
     if(last>=0)indices.push(last,last+1,j,j,last+1,j+1);
     last=j;
   }
 }
 if(!indices.length){map.dispose();return}
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false});
 const mesh=new T.Mesh(geometry,material);mesh.name='Painted apex barriers';scene.add(mesh);
 resources.push(map,geometry,material);
}

// Two illuminated facade treatments per city, drawn together in a single mesh.
export function skylineLights({scene,index,path,clear,tex,resources}){
 const schemes={
    2:['#ba76ff','#5dfaff','HEIGHTS','02'],5:['#4df7ff','#a86aff','MIDNIGHT','05'],
    7:['#ff697b','#ffd778','SUNSET','07'],11:['#ffa667','#55eaff','RAINLINE','11'],
    12:['#ff338c','#4be9ff','TOKYO','12'],16:['#34f0c0','#e1fcff','LAB 404','16'],
    18:['#ffb136','#ff639a','L.A.','18']
 };
 if(!schemes[index])return;
 const [a,b,word,stage]=schemes[index];
 const map=tex(512,512,(ctx)=>{
   for(let f=0;f<2;f++){
     const fg=f?b:a;
     ctx.save();ctx.translate(256*f,0);ctx.beginPath();ctx.rect(0,0,256,512);ctx.clip();
     const g=ctx.createLinearGradient(0,0,190,512);
     g.addColorStop(0,'#090f24');g.addColorStop(.45,fg+'aa');g.addColorStop(.95,'#16122e');
     ctx.fillStyle='#111631';ctx.fillRect(0,0,256,512);ctx.fillStyle=g;ctx.fillRect(0,0,256,512);
     ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(9,9,238,494);
     ctx.textAlign='center';
     if(f){
       ctx.translate(128,254);ctx.rotate(-Math.PI/2);
       ctx.font='italic 900 116px Arial, sans-serif';ctx.fillStyle='#f7ffff';ctx.fillText(word,0,39,415);
       ctx.fillStyle=fg;ctx.fillRect(-209,66,418,7);
     }else{
       const glow=ctx.createRadialGradient(128,151,10,128,151,119);
       glow.addColorStop(0,'#fff4a8');glow.addColorStop(.69,fg);glow.addColorStop(1,fg+'00');
       ctx.fillStyle=glow;ctx.fillRect(4,20,248,264);
       ctx.fillStyle='#10122b';
       for(let j=0;j<9;j++)ctx.fillRect(28,153+11*j,200,1+j);
       ctx.fillStyle=fg;ctx.font='900 32px Arial';ctx.fillText('CIRCUIT',128,294,185);
       ctx.fillStyle='#fff';ctx.font='italic 900 158px Arial';ctx.fillText(stage,119,427,196);
       ctx.fillStyle=fg;
       for(let j=0;j<10;j++)ctx.fillRect(38+j*18,455,11,21);
     }
     ctx.restore();
   }
   ctx.fillStyle='#060b2044';
   for(let y=0;y<512;y+=5)ctx.fillRect(0,y,512,1);
 });
 const vertices=[],uv=[],indices=[],posts=[];
 for(let k=0;k<22;k++){
   const s=k%2?1:-1,p=path(89+53*k,s*18.3);
   if(!clear(p.x,p.z,16))continue;
   const v=vertices.length/3,mirror=k%4<2?0:.5;
   const height=11+(k*5)%6,base=3+k%4;
   posts.push([p,base]);
   for(const row of [0,1])for(const x of [-1,1]){
     const u=x*height*.245;
     vertices.push(p.x+u*(p.nx*.72-p.dx*s*.69),base+height*row,p.z+u*(p.nz*.72-p.dz*s*.69));
     uv.push(mirror+(x+1)*.249,row);
   }
   indices.push(v,v+1,v+2,v+2,v+1,v+3);
 }
 const mast=new T.BoxGeometry(1,1,1),steel=new T.MeshLambertMaterial({color:'#24324d'});
 const supports=new T.InstancedMesh(mast,steel,posts.length);
 const obj=new T.Object3D();
 posts.forEach(([p,base],j)=>{
   obj.position.set(p.x,base*.5-.4,p.z);
   obj.scale.set(.68,base+1,.64);obj.updateMatrix();supports.setMatrixAt(j,obj.matrix);
 });
 scene.add(supports);resources.push(mast,steel,supports);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
 const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false});
 const mesh=new T.Mesh(geo,mat);mesh.name='Night circuit panels';
 scene.add(mesh);resources.push(geo,mat,map);
}
