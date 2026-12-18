import * as T from 'three';
// Each row supplies a reflector, a rim light and a local roadside material.
const styles=[
 ['61eaff','badfff','ice'],['10ffcb','ffdb97','leaf'],['ff60cd','8fcbff','city'],
 ['ffbd38','ffde93','field'],['ff753b','ffb174','stone'],['44edff','936bff','city'],
 ['ffe748','43efdb','leaf'],['ff8654','ff83b3','city'],['b6fa42','77e6ac','leaf'],
 ['ff5026','ff883f','stone'],['c094ff','699aff','stone'],['68bfff','fd9894','city'],
 ['ff39b9','49caff','city'],['26ff91','3ed3bf','city'],['ff9652','80deff','leaf'],
 ['50fcce','ffbc63','leaf'],['4af7e2','acfaff','city'],['b7abff','57edff','ice'],
 ['ffc146','fc83ab','city'],['f6ed68','baf88d','field']
];
export function grade(i,sun,edge,fill,scene){
 const [a,b]=styles[i];
 edge.color.lerp(new T.Color('#'+a),.53);edge.intensity*=1.55;
 fill.color.lerp(new T.Color('#'+b),.32);fill.intensity*=.81;
 sun.intensity*=.94;
 scene.fog.color.lerp(new T.Color('#'+b),.13);
}
export function verge({index,path,span,bank,resources,tex,scene,low,clearOfRoad,title}){
 const [accent,rim,kind]=styles[index],city=kind==='city',ice=kind==='ice',leaf=kind==='leaf',field=kind==='field';
 const use=o=>{resources.push(o);return o};
 let seed=3153+index*237;
 const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 const pos=[],cols=[],color=new T.Color(),points=[];
 const tri=(a,b,c,hex,f)=>{pos.push(...a,...b,...c);color.set(hex).multiplyScalar(f);for(let j=0;j<3;j++)cols.push(color.r,color.g,color.b)};
 // Faceted verge clusters, baked with ambient occlusion at their roots.
 function shard(x,y,z,w,h,lean,dir,hex){
   const u=Math.cos(dir),v=Math.sin(dir),tip=[x+lean*u,y+h,z+lean*v];
   const ring=[];
   for(let k=0;k<4;k++){
    const a=k*Math.PI/2,dx=w*Math.cos(a),dz=w*Math.sin(a)*(leaf||field?.27:.86);
    ring.push([x+u*dx-v*dz+lean*.38,y+h*(city?.92:leaf?.58:.34),z+v*dx+u*dz+lean*.38])
   }
   for(let k=0;k<4;k++){
    const a=ring[k],b=ring[(k+1)%4],f=[.64,1,.82,.46][k];
    tri(a,b,tip,hex,f);tri(a,b,[x,y-.25,z],hex,f*.48)
   }
 }
 const palette=ice?['#83c7ed','#4496ca','#d5fcff','#809ed5']:leaf?['#116955','#67b929','#2c9f6d','#b5d73a']:field?['#798325','#eab445','#fadd72','#83b440']:city?['#111d34','#243552','#'+accent,'#'+rim]:index===10?['#71678f','#504a72','#b2b4dd']:['#9e4735','#642f39','#e48e4e'];
 for(let d=24;d<span;d+=low?16:12){
  for(const side of [-1,1]){
   if(index===15 && side>0)continue; // Ocean side of Belmont
   const p=path(d,side*12.2),y=p.y+bank(d)*side;
   if(!clearOfRoad(p.x,p.z,11.65))continue;
   if((d-24)%(low?96:72)===48)points.push({p,y,side});
   if(city){
    // Paired retroreflective studs on the shoulders.
    for(const off of [-.26,.26])shard(p.x+p.dx*off,y-.2,p.z+p.dz*off,.17,.98,0,0,'#'+accent);
    continue
   }
   const size=.52+rnd()*.85;
   for(let k=0;k<(leaf||field?7:4);k++){
    const dir=rnd()*6.28,a=rnd()*.6;
    shard(p.x+Math.cos(dir)*a,y-.2,p.z+Math.sin(dir)*a,(leaf?.24:field?.12:.35)*size,(.48+rnd()*(ice?1.55:1))*size,(leaf?1.1:field?.31:.42)*rnd(),dir,palette[Math.floor(rnd()*palette.length)])
   }
  }
 }
 const geo=use(new T.BufferGeometry());
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 const mesh=new T.Mesh(geo,use(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})));
 mesh.name='Local verge • '+title;scene.add(mesh);
 // A single texture and instanced draw for all sculpted course pennants.
 const map=use(tex(192,768,c=>{
  const g=c.createLinearGradient(0,0,192,720);g.addColorStop(0,'#'+accent);g.addColorStop(.55,'#'+rim);g.addColorStop(1,'#'+accent);
  c.fillStyle='#101c34';c.fillRect(0,0,192,768);
  c.fillStyle=g;c.fillRect(0,0,192,146);c.fillRect(0,150,10,618);c.fillRect(182,150,10,618);
  c.fillStyle='#071024';c.font='italic 1000 104px sans-serif';c.textAlign='center';c.fillText(String(index+1).padStart(2,'0'),91,112);
  c.save();c.translate(126,404);c.rotate(-Math.PI/2);c.fillStyle='#fff';c.font='italic 900 86px sans-serif';c.fillText(title.toUpperCase(),0,0,452);c.restore();
  for(let j=0;j<3;j++)for(let k=0;k<6;k++){c.fillStyle=(j+k)%2?'#'+accent:'#151d2c';c.fillRect(12+k*28,658+28*j,28,28)}
 }));
 const flag=use(new T.PlaneGeometry(1,1,3,8)),v=flag.attributes.position;
 for(let j=0;j<v.count;j++){
  const x=v.getX(j),t=v.getY(j)+.5;
  v.setXYZ(j,x*(.26+.74*Math.min(1,t*4))+.28*t*t,t-.5-.055*x,Math.sin(7*t)*.13*x)
 }
 const flags=use(new T.InstancedMesh(flag,use(new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false})),points.length));
 const o=new T.Object3D();
 points.forEach(({p,y,side},j)=>{
  o.position.set(p.x,y+2.8,p.z);o.rotation.y=p.yaw+Math.PI-side*.35;o.scale.set(1.42,6.2,1);o.updateMatrix();flags.setMatrixAt(j,o.matrix)
 });
 const wind={value:0};
 flags.material.onBeforeCompile=shader=>{
   shader.uniforms.breeze=wind;
   shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float lift=position.y+.5;
     transformed.z+=lift*(.14*sin(breeze*3.6+instanceMatrix[3].x*.25+lift*4.)+.06*sin(lift*7.-breeze*5.));
   `);
 };
 flags.name='Circuit pennants';scene.add(flags);
 return wind
}
