import * as T from 'three';
import {tideEdge,shortcutOpen} from './logic.js';

// The shoreline uses physical lane and lap coordinates, with the exact
// race-tick tide sampled from the same rules as the server and replay.
export function createBeach({scene,path,resources,low,texture,crowd}){
 const use=x=>{resources.push(x);return x};
 const add=m=>{scene.add(m);return m};
 const basic=(color,extra={})=>use(new T.MeshBasicMaterial({color,toneMapped:false,...extra}));
 const sea=add(new T.Mesh(use(new T.PlaneGeometry(2400,2400)),basic('#179bd0')));
 sea.rotation.x=-Math.PI/2;sea.position.y=-.14;
 const vertices=[],uv=[],ids=[],island=[],edges=[],sections=low?480:720;
 for(let i=0;i<=sections;i++){
   const d=1200*i/sections;
   for(const lane of [-24,32]){
     const p=path(d,lane);
     vertices.push(p.x,0,p.z);uv.push(lane,d);edges.push(0);
   }
   const p=path(d,-20);island.push(new T.Vector2(p.x,-p.z));
   if(i<sections){const j=i*2;ids.push(j,j+1,j+2,j+1,j+3,j+2)}
 }
 const inland=add(new T.Mesh(use(new T.ShapeGeometry(new T.Shape(island))),basic('#e9bd75',{side:T.DoubleSide})));
 inland.rotation.x=-Math.PI/2;inland.position.y=-.05;
 const floor=use(new T.BufferGeometry());
 floor.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 floor.setAttribute('uv',new T.Float32BufferAttribute(uv,2));floor.setIndex(ids);
 const shore=new T.Float32BufferAttribute(edges,1);shore.setUsage(T.DynamicDrawUsage);
 floor.setAttribute('waterLine',shore);
 const mat=basic('#ffffff',{side:T.DoubleSide});
 const road=add(new T.Mesh(floor,mat));road.name='Belmont · sand and shallows';
 let seed=9191;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const noise=use(new T.DataTexture(Uint8Array.from({length:256*256*4},()=>Math.floor(256*rand())),256,256));
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=T.LinearMipmapLinearFilter;noise.magFilter=T.LinearFilter;
 noise.generateMipmaps=true;noise.needsUpdate=true;
 const clock={value:0};
 road.userData.shoreShader=(s,target,camera)=>{
  s.uniforms.seaTime=clock;s.uniforms.reef={value:noise};
  s.uniforms.surfaceImage={value:target.texture};s.uniforms.reflectCamera={value:camera};
  s.vertexShader='attribute float waterLine; varying vec3 coast; varying vec4 projected; uniform mat4 reflectCamera;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    coast=vec3(uv,waterLine);
    projected=reflectCamera*modelMatrix*vec4(transformed,1.);
  `);
  s.fragmentShader='varying vec3 coast; varying vec4 projected; uniform float seaTime; uniform sampler2D reef; uniform sampler2D surfaceImage;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float d=coast.y;
    float t=seaTime;
    vec2 p=coast.xy;
    vec3 grit=texture2D(reef,p*.19).rgb-.5;
    vec3 n=texture2D(reef,p*.008).rgb-.5;
    float z=coast.x-coast.z;
    float ripple=sin(p.x*6.+sin(d*.83)+n.r*3.-t*3.)*.055;
    float wave=z+.46*n.x+.22*n.y+.20*sin(d*1.17+t*2.)+ripple;
    float edge=smoothstep(-.22,.23,wave);
    float packed=smoothstep(-7.,-1.,z+n.y);
    float openSea=smoothstep(3.,21.,z);
    vec3 sand=mix(vec3(1.,.665,.314),vec3(.68,.429,.234),packed);
    sand+=.13*n.b+.15*grit.x+.03*sin(p.x*7.+sin(d*.8)+n.b*3.);
    sand+=vec3(.055,.12,.178)*packed;
    // Wind ripples on dry sand and a cool band of compact sand at the surf.
    float dune=sin(p.x*3.1+d*1.6+n.g*6.+grit.x*.7);
    sand+=vec3(.058,.062,.049)*dune*(1.-packed);
    sand*=mix(vec3(.98,.99,1.04),vec3(.81,.92,1.),packed);
    vec3 water=mix(vec3(.125,.835,.76),vec3(.008,.512,.69),smoothstep(.1,7.,z));
    water=mix(water,vec3(.009,.329,.635),openSea);
    float sun=sin(p.x*5.-d*1.91-t*3.+n.g*4.)*sin(p.x*.9+d*4.+t*2.);
    water+=vec3(.65,.75,.76)*smoothstep(.67,.94,sun)*(.32+grit.r)+n.g*.07+ripple*.65;
    water=mix(water,vec3(.009,.329,.635),smoothstep(23.,31.,p.x));
    float caustic=abs(sin(p.x*2.+n.g*6.+t)+sin(d*2.6+n.x*5.-t*.7));
    water+=vec3(.14,.18,.16)*(1.-smoothstep(.02,.19,caustic))*(1.-openSea);
    // Moving shallow-water light and broken foam on the receding wave.
    float shelf=(1.-openSea)*edge;
    float strands=abs(caustic-.34+.18*n.y+.12*ripple);
    water+=vec3(.13,.19,.17)*(1.-smoothstep(.015,.075,strands))*shelf;
    float washBack=abs(wave-2.65+.42*sin(d*.7+t*1.8)+n.b*.64);
    float lace=(1.-smoothstep(.04,.48,washBack))*smoothstep(-.21,.25,grit.r+n.y*.5);
    water=mix(water,vec3(.87,1.,.98),.69*lace);
    sand*=1.-.13*smoothstep(-3.,0.,z);
    vec3 beach=mix(sand,water,edge);
    vec2 tc=projected.xy/max(.001,projected.w)*.5+.5;
    tc.y+=ripple*(.026+.064*edge)+grit.z*.004;
    vec4 echo=texture2D(surfaceImage,tc);
    beach=mix(beach,echo.rgb,echo.a*packed*(.45-.14*edge)*smoothstep(0.,.14,tc.y));
    float suds=1.-smoothstep(.035,.36,abs(wave));
    suds+=edge*(1.-smoothstep(0.,1.2,wave))*smoothstep(.4,.62,n.g+grit.r+.16);
    suds+=.64*(1.-smoothstep(.02,.23,abs(wave-1.4-.32*sin(d+t*2.)+n.b)))*(.65+grit.g);
    beach=mix(beach,vec3(1.,1.,1.),clamp(suds,0.,1.));
    float shade=1.-smoothstep(4.3,5.1,abs(d-143.-p.x*.09));
    beach*=mix(vec3(1.),vec3(.47,.59,.72),shade);
    outgoingLight=beach;
    #include <opaque_fragment>
  `);
 };
 // Geometry groups share a draw per primitive, with separate animated sets.
 const staticGroups=new Map(),active=[],mirrorSources=[];
 const box=use(new T.BoxGeometry()),orb=use(new T.DodecahedronGeometry(.5,0)),round=use(new T.CylinderGeometry(.5,.5,1,9));
 const cone=use(new T.ConeGeometry(.5,1,10)),disk=use(new T.CircleGeometry(.5,16));
 const white='#fff8e5',navy='#13355b',red='#fb5532',yellow='#ffcc39',aqua='#28e6d7';
 const lit=use(new T.MeshLambertMaterial({flatShading:true,side:T.DoubleSide}));
 const glow=basic('#ffffff',{side:T.DoubleSide});
 const shadow=basic('#643318',{transparent:true,opacity:.23,depthWrite:false});
 const obj=new T.Object3D();
 const point=(p,x,z)=>({x:p.x+p.nx*x+p.dx*z,z:p.z+p.nz*x+p.dz*z,dx:p.dx,dz:p.dz,nx:p.nx,nz:p.nz,yaw:p.yaw});
 function piece(p,x,y,z,w,h,l,c,geo=box,angle=0,roll=0,pitch=0,material=lit){
    const q=point(p,x,z),key=geo.id+'-'+material.id;
    if(!staticGroups.has(key))staticGroups.set(key,{geo,material,items:[]});
    obj.position.set(q.x,y,q.z);obj.rotation.set(pitch,p.yaw+angle,roll,'YXZ');obj.scale.set(w,h,l);obj.updateMatrix();
    staticGroups.get(key).items.push([obj.matrix.clone(),new T.Color(c)]);
 }
 function shade(p,w,h){piece(p,.4,.012,.5,w,h,1,'#ffffff',disk,0,0,-Math.PI/2,shadow)}
 function label(p,x,y,z,w,h,word,bg,ink){
   const tex=use(texture(1024,160,(ctx,W,H)=>{
     ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
     ctx.fillStyle='#ff9833';ctx.fillRect(0,0,W,8);ctx.fillRect(0,H-9,W,9);
     ctx.fillStyle=ink;ctx.font='italic 1000 106px sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
     ctx.fillText(word,W/2,H*.53,W*.94);
   }));
   const sign=add(new T.Mesh(use(new T.PlaneGeometry(w,h)),basic('#ffffff',{map:tex,side:T.DoubleSide})));
   const q=point(p,x,z);sign.position.set(q.x,y,q.z);sign.rotation.y=q.yaw+Math.PI;
 }
 // Timber pier with an open navigable span, bracing and a cheering rail.
 const pier=path(143);
 const wood='#ad6032',dark='#613524',rail='#ebaa63';
 piece(pier,16,10.95,0,120,1.24,8.5,wood);
 for(const side of [-1,1]){
   for(const x of [-42,-32,-22,-13.7,13.7,23,32,42,52,62,72]){
     piece(pier,x,5,side*3.15,1.28,11,1.28,dark,round);
     for(const h of [1.1,8.6,9.6])piece(pier,x,h,side*3.15,1.36,.36,1.36,'#4b3027',round);
     piece(pier,x+Math.sign(x)*2.25,7.9,side*3.15,.7,7.3,.68,wood,box,0,Math.sign(x)*.77);
   }
   for(let x=-43;x<76;x+=3.5)piece(pier,x,12.13,side*3.95,.28,1.33,.28,rail);
   for(const h of [11.9,12.7])piece(pier,16,h,side*3.95,120,.22,.33,rail);
   piece(pier,16,10.23,side*4,120,.47,.59,dark);
 }
 for(let i=0;i<39;i++){
   const q=point(pier,-21+1.35*i, -3.5);
   crowd.push({...q,y:12.19,rot:q.yaw+1.57,color:[aqua,red,yellow,white,navy][i%5]});
 }
 label(pier,0,10.03,-4.37,19.6,3.02,'BELMONT BREAKERS','#083555','#ffffff');
 for(const x of [-13.6,13.6]){
   piece(pier,x,14,-3.7,.16,5,.16,white);
   piece(pier,x+1.36,15.66,-3.7,2.72,1.47,.1,red);
   piece(pier,x+1.36,15.66,-3.76,2.72,.24,.05,white);
 }
 // The dry side has groves, towers, towels, beach houses and spectators.
 const leaf=use(new T.BufferGeometry());
 leaf.setAttribute('position',new T.Float32BufferAttribute([
   0,0,0, -.52,.52,.37, 0,.8,.43, .52,.52,.37, -.35,.23,.73, .34,.26,.79, 0,-.31,1
 ],3));leaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,6,2,6,5,2,5,3]);leaf.computeVertexNormals();
 function palm(p,h){
   const tilt=.12+rand()*.16;
   shade(p,5,2.3);
   for(let i=0;i<6;i++){
    const u=(i+.5)/6;
    piece(p,h*tilt*u*u,h*u,0,1.1-u*.55,h/5.6,1.08-u*.55,i%2?'#905635':'#ad7342',round,0,2*tilt*u);
   }
   for(let j=0;j<11;j++)piece(p,h*tilt,h,0,2.55,2.15,4.5+rand()*2.4,['#158756','#4eb33c','#99cf35'][j%3],leaf,j*2.4,0,j>7?-.52:.17);
   for(let j=0;j<3;j++)piece(p,h*tilt-.46+j*.4,h-.4,j%2*.74,.73,.94,.64,'#693a26',orb);
 }
 for(let i=0;i<47;i++){
   const d=i*25.51+8;
   palm(path(d,-19-rand()*9),9+rand()*7);
   if(i%2===0)palm(path(d+7,-25-rand()*5),11+rand()*8);
 }
 for(const d of [87,357,652,897,1130]){
   const p=path(d,-15.6);
   shade(p,8,10);
   for(const x of [-2.3,2.3])for(const z of [-2.1,2.1])piece(p,x,1.65,z,.32,3.4,.32,wood);
   piece(p,0,3.16,0,6.7,.42,6.9,'#ff8e32');
   piece(p,0,4.49,.45,5.3,2.44,5.14,'#ff6b25');
   piece(p,0,5.89,.45,5.36,1.68,5.22,navy);
   piece(p,0,6.94,.45,6.03,.46,6.04,'#ff6e27');
   for(const x of [-2.65,0,2.65])piece(p,x,5.99,-2.2,.18,1.85,.18,white);
   for(const x of [-2.64,2.64])for(const z of [0,2.95])piece(p,x,5.97,z,.2,1.87,.18,white);
   for(let i=0;i<8;i++)piece(p,1.75,.18+i*.383,-7+i*.49,1.84,.21,.57,rail);
   for(const x of [.84,2.66])piece(p,x,2.15,-5.29,.1,.12,5.68,white,box,0,0,-.68);
   piece(p,0,8.62,0,.095,3.7,.095,navy);
   piece(p,1.16,9.91,0,2.32,1.31,.1,yellow);
   piece(p,0,4.45,-2.16,1.37,.39,.1,white);
   piece(p,0,4.45,-2.18,.39,1.37,.1,white);
 }
 for(let j=0;j<58;j++){
   const d=12+j*20.63;
   const p=path(d,-15-rand()*5);
   const c=[red,aqua,'#ff80a2',yellow,'#4893ec'][j%5];
   shade(p,4.7,4.3);
   piece(p,0,1.51,0,.11,3.1,.11,white,round);
   piece(p,0,3.25,0,5,1.34,5,c,cone);
   piece(p,0,3.55,0,3.16,.87,3.16,white,cone);
   piece(p,0,3.8,0,1.55,.48,1.55,c,cone);
   for(const z of [-1,1]){
     piece(p,1.77,.26,z,2.1,.2,.91,white);
     piece(p,1.37,.77,z,1.14,.21,.91,c,box,0,.88);
   }
 }
 for(let j=0;j<41;j++){
   const p=path(j*29.24,-47-rand()*15);
   const h=7+rand()*12;
   piece(p,0,h*.5,0,16,h,19,['#ef9864','#fbd698','#f8ede5','#64c8bb'][j%4]);
   piece(p,0,h,0,17,.7,20,white);
   for(let i=0;i<4;i++)piece(p,8,h-.6-h*i/4,0,.13,.38*h/4,17,'#316880');
 }
 // Flags along the water are also the sources for the moving paint highlights.
 const lights=[];
 for(let i=0;i<45;i++){
   const d=9+i*1200/45,p=path(d,13.3);
   if(Math.abs(d-143)<6)continue;
   const c=i%3?yellow:red;
   piece(p,0,.41,0,1.38,1.27,1.38,c,orb);
   piece(p,0,.6,0,1.23,.18,1.23,white,round);
   piece(p,0,1.68,0,.1,2.57,.1,navy,round);
   piece(p,-.63,2.55,0,1.29,.79,.08,c);
   for(const side of [-1,1])lights.push({...path(d,side*13),side,y:2.7});
 }
 for(const d of [89,130,185]){
   const p=path(d,4.47);
   piece(p,0,.28,0,.75,.75,.75,yellow,orb);
   piece(p,0,.87,0,.07,1.44,.07,white);
   piece(p,-.42,1.4,0,.84,.53,.07,yellow);
 }
 // Twin sails and anchored hulls offshore.
 for(let j=0;j<19;j++){
   const p=path(26+63*j,46+rand()*70);
   piece(p,0,.47,0,3.75,2.1,10.5,white,orb);
   piece(p,0,5.8,0,.13,11.6,.13,navy);
   piece(p,0,6.35,.7,6,10,.48,j%2?white:'#ffa72d',cone,.61);
   piece(p,0,3.94,.72,4.86,.9,.54,j%2?'#ff6a44':white,box,.61);
 }
 const moving=[];
 const make=(shape,x,y,z,w,h,l,color,angle=0,pitch=0)=>{
   const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,angle,0,'YXZ')),new T.Vector3(w,h,l));
   return {shape,m,color};
 };
 function actor(parts,pose){
   for(const part of parts){
     const key=part.shape.id+'-animated';
     if(!staticGroups.has(key))staticGroups.set(key,{geo:part.shape,material:lit,items:[],animated:true});
     const b=staticGroups.get(key);part.b=b;part.slot=b.items.length;b.items.push([new T.Matrix4(),new T.Color(part.color)]);
   }
   moving.push(t=>{pose(t,obj);obj.scale.set(1,1,1);obj.updateMatrix();
    for(const a of parts)a.b.mesh.setMatrixAt(a.slot,a.b.items[a.slot][0].multiplyMatrices(obj.matrix,a.m));
   });
 }
 const fin=use(new T.ConeGeometry(.5,1,4));
 for(let i=0;i<10;i++){
   const c=i%2?red:yellow;
   actor([make(orb,0,.18,0,1.54,.33,4.4,c),make(box,0,1.55,0,.69,1.07,.55,'#19385c'),
    make(orb,0,2.37,.08,.67,.73,.69,'#ae6246'),make(orb,0,2.61,.03,.77,.42,.73,'#4b2923'),
    ...[-1,1].flatMap(s=>[make(box,s*.69,1.85,0,1.03,.2,.22,'#ce8146'),make(box,0,.76,.41*s,.29,1.16,.28,navy,0,s*.4)])],
    (t,o)=>{const p=path(123+i*120+t*7,19+3.4*Math.sin(t*1.18+i));
     o.position.set(p.x,.07+.2*Math.sin(t*4+i),p.z);o.rotation.set(-.1,p.yaw+.48*Math.cos(t*1.18+i),.22*Math.sin(t*2+i),'YXZ')});
   for(let k=0;k<2;k++)actor([make(orb,0,0,0,1.14,1.27,4.2,'#317492'),make(orb,0,-.22,.21,1,1,3.97,'#bce9e2'),
     make(orb,0,-.1,1.96,.56,.41,1.27,'#286589'),make(fin,0,.75,-.25,.51,1.07,1.03,'#286589',0,-.54),make(orb,0,0,-2.08,1.86,.23,.9,'#26587c')],
    (t,o)=>{const p=path(127+i*120+5*k+t*11,24+k*3),u=(t*.41+i*.3-k*.17)%1;
      o.position.set(p.x,Math.max(-3.7,3.62-44*(u-.5)**2),p.z);o.rotation.set(Math.atan((u-.5)*3.28),p.yaw,0,'YXZ')});
 }
 for(const b of staticGroups.values()){
   const m=b.mesh=use(new T.InstancedMesh(b.geo,b.material,b.items.length));
   b.items.forEach(([tr,color],i)=>{m.setMatrixAt(i,tr);m.setColorAt(i,color)});
   if(b.animated){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);active.push(m)}
   if(b.geo===box||b.geo===round||b.geo===orb)mirrorSources.push(m);
   add(m);
 }
 // Reusable tracks laid between actual wheel positions and a short spray.
 const tracks=add(use(new T.InstancedMesh(use(new T.PlaneGeometry(1,1)),basic('#874b28',{transparent:true,opacity:.37,depthWrite:false}),low?110:175)));
 tracks.frustumCulled=false;
 const grains=add(use(new T.InstancedMesh(orb,glow,low?78:142)));
 grains.frustumCulled=false;
 const drops=Array.from({length:grains.count},()=>({at:-2}));
 const hide=new T.Matrix4().makeScale(0,0,0);
 const sprayColor=new T.Color();
 let last=-100,cursor=0,water=0,previous=null;
 function reset(){
   for(let j=0;j<tracks.count;j++)tracks.setMatrixAt(j,hide);
   tracks.instanceMatrix.needsUpdate=true;previous=null;
   drops.forEach(e=>e.at=-2);
 }
 reset();
 function update(s,kart){
   if(s.tick===last||s.phase==='paused')return;
   if(s.tick<last)reset();
   last=s.tick;const time=last/60;clock.value=time;
   for(let i=0;i<=sections;i++){
     const edge=tideEdge(i*1200/sections,last,s.distance>=2400);
     shore.setX(i*2,edge);shore.setX(i*2+1,edge);
   }
   shore.needsUpdate=true;
   for(const f of moving)f(time);
   for(const m of active)m.instanceMatrix.needsUpdate=true;
   const d=s.distance,y=kart.position.y,delta=previous?d-previous.d:0;
   const edge=tideEdge(d,s.tick);
   if(y<.19&&s.phase==='racing'&&s.speed>3){
    for(const side of [-1,1]){
     const lane=s.lane+side*.95;
     const p=path(d-1,lane);
     const wet=lane>edge;
     if(previous&&delta>.08&&delta<16&&!wet){
       const old=path(previous.d-1,previous.lane+side*.95);
       const x=p.x-old.x,z=p.z-old.z;
       obj.position.set((p.x+old.x)*.5,.019,(p.z+old.z)*.5);
       obj.rotation.set(-Math.PI/2,Math.atan2(x,z),0,'YXZ');
       obj.scale.set(.32,Math.hypot(x,z)+.055,1);obj.updateMatrix();
       tracks.setMatrixAt(cursor++%tracks.count,obj.matrix);
     }
     for(let j=0;j<(low?4:6);j++){
       const k=water++%grains.count,drop=drops[k],off=side*(.74+rand()*3.3),len=rand()*5.3;
       Object.assign(drop,{at:time,x:p.x,z:p.z,dx:p.nx*off-p.dx*len,dz:p.nz*off-p.dz*len,vy:(wet?7:4)*rand()+1,size:(wet?.24:.16)*(.4+rand())});
       grains.setColorAt(k,sprayColor.set(wet?(j%2?'#d2ffff':'#ffffff'):(j%2?'#ffda83':'#da893d')));
     }
    }
    tracks.instanceMatrix.needsUpdate=true;
    if(!previous||delta>.08)previous={d,lane:s.lane};
   }else previous=null;
   drops.forEach((a,i)=>{
     const age=time-a.at;
     if(age<0||age>.4){grains.setMatrixAt(i,hide);return}
     obj.position.set(a.x+a.dx*age,.13+a.vy*age-13*age*age,a.z+a.dz*age);
     obj.scale.setScalar(a.size*(1-.8*age));obj.updateMatrix();grains.setMatrixAt(i,obj.matrix);
   });
   grains.instanceMatrix.needsUpdate=true;if(grains.instanceColor)grains.instanceColor.needsUpdate=true;
   const cue=document.getElementById('tideCue');
   const local=d%1200;
   const show=s.phase==='racing'&&!s.air&&((local>=48&&local<=188&&s.lane>2.6)||(local>645&&local<696));
   cue.hidden=!show;
   if(show){
    const open=shortcutOpen(15,d,s.lane,false,s.tick);
    const flooded=s.lane>edge;
    cue.textContent=local>645?'DUNE JUMP AHEAD':open?'SANDBAR BOOST':flooded?'SURF · STEER LEFT':edge>6.4?'SANDBAR OPEN':'WAVE INCOMING';
    cue.style.color=open?'#bcff64':flooded?'#ffcf80':'#adf6ff';
   }
 }
 return {road,lights,mirrorSources,update};
}
