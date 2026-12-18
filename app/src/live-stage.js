import * as T from 'three';

// Local +z follows the circuit tangent. All new scenery stays beside or above
// the racing surface, including at start/finish, on ramps and at shortcuts.
export function liveStage({scene, path, index, resources, low, clear, crowd, colors}){
  const tau=Math.PI*2;
  const city=[2,5,7,11,12,14].includes(index);
  const coast=[1,6,11,14,15].includes(index);
  const space=index===10, tunnel=index===13;
  const primary=colors[0],secondary=colors[1];
  const white='#edfbff',dark='#151e34',glass='#1a3b5b';
  const use=x=>{resources.push(x);return x};
  const box=use(new T.BoxGeometry()), poly=use(new T.DodecahedronGeometry(.5,0));
  const solid=use(new T.MeshLambertMaterial({flatShading:true})), bright=use(new T.MeshBasicMaterial({toneMapped:false}));
  const batches=new Map(),animated=[],roadLights=[],mirrorSources=[];
  const obj=new T.Object3D(),parent=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color();
  // The entire moving stage uses a handful of instanced batches.
  function batch(name){
    if(!batches.has(name))batches.set(name,{name,items:[],count:0});
    return batches.get(name);
  }
  function part(group,x,y,z,w,h,d,c,kind='body',rz=0,rx=0,ry=0){
    const b=batch(kind);
    const item={batch:b,slot:b.count++,c,x,y,z,w,h,d,rz,rx,ry};
    b.items.push(item);group.push(item);return item;
  }
  function place(group,x,y,z,yaw,roll=0,pitch=0){
    parent.position.set(x,y,z);parent.rotation.set(pitch,yaw,roll,'YXZ');parent.updateMatrix();
    for(const a of group){
      obj.position.set(a.x,a.y,a.z);obj.rotation.set(a.rx,a.ry,a.rz,'YXZ');obj.scale.set(a.w,a.h,a.d);obj.updateMatrix();
      matrix.multiplyMatrices(parent.matrix,obj.matrix);
      a.batch.mesh.setMatrixAt(a.slot,matrix);
    }
  }
  const fixed=[];
  function anchor(g,p,y=0,yaw=p.yaw){fixed.push(()=>place(g,p.x,y,p.z,yaw))}
  const darkStage=[5,9,10,11,12,13].includes(index);
  // Illuminated track markers also supply the actual light locations used by paint.
  if(index!==15)for(let n=0;n<30;n++){
    const d=20+n*40;
    for(const side of [-1,1]){
      const p=path(d,side*13.3);
      if(!clear(p.x,p.z,11.3))continue;
      const g=[],c=side<0?primary:secondary;
      const h=darkStage?4.7:3.4;
      part(g,0,h*.5,0,.32,h,.36,dark,'trim');
      part(g,0,h*.72,0,.4,h*.45,.44,c,'neon');
      part(g,side*.45,h,0,1.35,.22,.52,c,'neon');
      part(g,side*.5,h-.12,0,1.12,.09,.53,white,'neon');
      anchor(g,p);
      roadLights.push({x:p.x,y:h*.88,z:p.z,side});
    }
  }
  // A waving section with three rows of individual spectators. Their motion
  // rises in a wave as the racer passes. Only sections near the player animate.
  const people=[];
  for(let j=0;j<crowd.length;j+=index===15?1:low?3:2)people.push(crowd[j]);
  for(const [d,side] of index===15?[[298,-1],[782,-1],[1018,-1]]:[[124,-1],[328,1],[555,-1],[824,1],[1070,-1]]){
    const p=path(d,side*17.9);
    if(!clear(p.x,p.z,15.5))continue;
    const g=[];
    part(g,0,1.25,0,4.5,2.5,16,dark,'trim');
    part(g,0,2.55,0,4.7,.15,16,primary,'neon');
    part(g,-side*1.1,3,0,2.2,.8,16,'#375268','trim');
    anchor(g,p);
    for(let row=0;row<2;row++)for(let k=-5;k<=5;k++){
      const a=k*1.34,b=side*(1.15-row*2.15);
      people.push({x:p.x+p.dx*a-p.nx*b,y:3.33+row*.78,z:p.z+p.dz*a-p.nz*b,rot:p.yaw,
        color:[primary,'#ff5564','#ffcc43',secondary,'#efefff'][(k+5+row*2)%5]});
    }
  }
  people.forEach((p,n)=>{
    const g=[],skin=['#9d604a','#ffd7a9','#c88764','#733f31'][n%4];
    const cap=n%3?dark:p.color;
    part(g,0,0,0,.65,1.12,.65,p.color);
    part(g,0,.82,0,.59,.56,.59,skin,'round');
    part(g,0,1.05,0,.65,.24,.67,cap);
    const l=part(g,-.43,.49,0,.19,.87,.22,p.color),r=part(g,.43,.49,0,.19,.87,.22,p.color);
    const pole=n%8===0;
    if(pole){
      part(g,.65,1.3,0,.05,2.9,.05,white);
      part(g,1.29,2.35,0,1.33,.86,.08,n%16?primary:secondary,'lamp');
      part(g,1.29,2.35,0,.24,.86,.095,white,'lamp',.35);
    }
    let first=true;
    animated.push((t,player)=>{
      const ds=(p.x-player.x)**2+(p.z-player.z)**2;
      if(!first&&ds>125*125)return;
      first=false;
      const w=Math.sin(t*6.2+n*.48);
      l.rz=.68+w*.51;r.rz=-.68+w*.52;
      place(g,p.x,p.y+.16*Math.max(0,w),p.z,p.rot+1.57,.055*w);
    });
  });
  // A cross-town viaduct. Cars or a two-car tram move in opposite directions.
  if(city)for(const d of [183,618,1004]){
    const p=path(d),g=[],h=index===11?14:12.8;
    part(g,0,h,0,90,1.25,7,'#233751','trim');
    for(const s of [-1,1]){
      part(g,0,h+.36,s*3.5,90,.19,.18,s===1?primary:secondary,'neon');
      for(const x of [-37,-19,19,37]){
        if(clear(p.x-p.nx*x,p.z-p.nz*x,14))part(g,x,h*.5,s*2.1,1.8,h,1.35,'#314058','trim');
      }
    }
    anchor(g,p);
    for(const s of [-1,1]){
      const train=index===12;
      const vehicle=[];
      const paint=s<0?'#ff5d40':train?'#efefea':'#ffbf24';
      const len=train?10:4.7;
      part(vehicle,0,1,0,2.15,1.46,len,paint);
      part(vehicle,0,1.67,train?0:-.15,1.91,1.02,train?len-.28:2.6,glass);
      part(vehicle,0,2.2,train?0:-.15,2,.18,train?len:2.7,paint);
      for(const q of [-1,1]){
        for(const z of [-1,1])part(vehicle,q*.94,.41,z*len*.32,.44,.87,.86,dark,'round');
        part(vehicle,q*.73,1.06,len*.50,.4,.29,.09,white,'lamp');
        part(vehicle,q*.73,1.06,-len*.5,.38,.3,.09,'#ff3422','lamp');
        if(train)for(let a=-4;a<5;a+=2)part(vehicle,q*.97,1.77,a,.035,.53,1.46,'#ffeaa5','lamp');
      }
      animated.push(t=>{
        const x=s*((t*(train?12:8)+d*.34+23*s+1024)%80-40);
        place(vehicle,p.x-p.nx*x+p.dx*s*1.48,h+.62,p.z-p.nz*x+p.dz*s*1.48,p.yaw+s*Math.PI/2);
      });
    }
  }
  // Flight paths follow the track without entering the kart or jump envelope.
  const chopper=[0,2,4,5,7,11,12,14].includes(index);
  if(chopper||space||tunnel)for(let k=0;k<(tunnel?6:3);k++){
    const g=[],paint=index===0?'#ff5139':space?'#cadcf9':primary;
    if(chopper){
      part(g,0,0,0,3.7,3.1,6.6,paint,'round');
      part(g,0,.3,1.29,3.52,2.48,3.76,glass,'round');
      part(g,0,.25,-4.69,.67,.72,6.5,paint);
      part(g,0,1.06,-7.45,.36,2.35,1.3,paint,'body',0,-.3);
      part(g,0,2,0,.22,1,.22,dark);
      part(g,0,-1.21,1.75,.59,.44,.52,white,'lamp');
      for(const side of [-1,1]){
        part(g,side*1.17,-1.74,0,.14,.12,4.23,dark);
        part(g,side*1.17,-1.35,0,.13,.92,.14,dark);
        part(g,side*1.69,0,-.27,.12,.42,1.43,glass);
      }
    }else{
      part(g,0,0,0,2.6,1.24,3.2,paint,'round');
      part(g,0,.31,.31,1.91,1.1,1.96,glass,'round');
      for(const side of [-1,1]){
        part(g,side*1.43,0,-.56,2,.2,1,paint,'body',-.17*side);
        part(g,side*1.77,-.12,-.64,.39,.39,1.74,secondary,'lamp');
      }
    }
    const blades=chopper?[part(g,0,2.44,0,13.8,.08,.23,dark),part(g,0,2.44,0,.23,.08,13.8,dark)]:[];
    const tail=chopper?part(g,.27,1.15,-7.69,.09,2.6,.18,dark):null;
    const beacon=part(g,0,chopper?2.36:.7,chopper?-7.64:0,.29,.25,.29,'#ff3c3c','lamp');
    animated.push(t=>{
      const d=145+1200*k/(tunnel?6:3)+t*(tunnel?-8:9);
      const s=k%2?1:-1;
      const p=path(d,s*(5+3.2*Math.sin(t*.55+k)));
      for(const a of blades)a.ry=t*17;
      if(tail)tail.rx=t*21;
      beacon.h=.12+.32*Math.max(0,Math.sin(t*7));
      place(g,p.x,(tunnel?7:space?15:18)+Math.sin(t*1.45+k)*.75,p.z,p.yaw+(tunnel?Math.PI:.42*s),.12*Math.sin(t*.67+k),.075);
    });
  }
  if(!tunnel&&!space&&(!city||coast)){
    for(let j=0;j<4;j++)for(let k=0;k<(low?5:8);k++){
      const g=[],color=index===8?(k%2?'#ff5136':'#28dcec'):coast?'#fff9df':'#31283b';
      const wing=index===8?'#135d9f':index===9?'#de5153':color;
      part(g,0,0,0,.45,.46,1.5,color,'round');
      part(g,0,.03,.8,.21,.17,.42,'#ffa438');
      const wings=[-1,1].map(s=>part(g,s*.72,0,0,1.57,.1,.52,wing));
      animated.push(t=>{
        const d=127+j*300+t*(j%2?7:-8)+Math.abs(k-2)*2.6;
        const p=path(d,Math.sin(t*.62+j*2)*8+(k-2)*3.1);
        const flap=Math.sin(t*(index===8?10:5)+k)*.52;
        for(const [n,a] of wings.entries()){a.rz=n?flap:-flap;a.y=.72*Math.sin(flap)}
        place(g,p.x,10.8+Math.sin(t*.93+k)*1.4+j*.45,p.z,p.yaw+(j%2?.45:Math.PI-.54),.27*Math.sin(t*.7+j));
      });
    }
  }
  for(const b of batches.values()){
    const glow=['lamp','neon'].includes(b.name);
    const m=b.mesh=use(new T.InstancedMesh(b.name==='round'?poly:box,glow?bright:solid,b.count));
    m.name='Street life / '+b.name;
    if(!['neon','trim'].includes(b.name))m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled=false;
    for(const a of b.items)m.setColorAt(a.slot,color.set(a.c));
    scene.add(m);
    if(glow||b.name==='body'||b.name==='trim')mirrorSources.push(m);
  }
  for(const f of fixed)f();
  const mobileStep=low?1/30:1/60;
  let last=-10,frames=0;
  function update(t,p,hz=60){
    if(t>=last&&t-last<Math.max(mobileStep,1/hz)-.0001)return;
    for(const f of animated)f(t,p);
    for(const b of batches.values())if(!['neon','trim'].includes(b.name))b.mesh.instanceMatrix.needsUpdate=true;
    last=t;frames++;
  }
  update(0,path(0));
  return {update,roadLights,mirrorSources,stats:()=>({fans:people.length,traffic:city,aircraft:chopper||tunnel||space,frames,batches:batches.size})};
}
