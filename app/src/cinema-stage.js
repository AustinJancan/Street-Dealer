import * as T from 'three';
// Share the garage context. Never leave another render loop running over a race.
export function stage(canvas,id,api,shade,kind,chapter){
 const box=id===null,scene=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.03,80);
 const own=new Set(),hold=a=>(own.add(a),a),ctx=canvas.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let frame,dead=false;
 async function begin(){
   const renderer=await api.ready(id);
   if(dead||!renderer)return;
   const rig=new T.Group();scene.add(rig);
   let hinge,core,finish;const last=kind==="Keeper"||kind==="Liberator";
   if(last){finish=pier(T,rig,hold,kind==="Liberator")}else if(box){
     const slab=(x,y,z,color,parent,a,b,c)=>{
       const m=new T.Mesh(hold(new T.BoxGeometry(x,y,z)),hold(new T.MeshStandardMaterial({color,roughness:.25,metalness:.54})));
       parent.add(m);m.position.set(a,b,c);return m
     };
     const base=kind==='post'?0x753dff:0xffac19;
     slab(2,.84,1.48,base,rig,0,-.32,0);
     slab(2.035,.16,1.51,0x20152f,rig,0,-.36,0);
     for(const x of [-.79,.79])slab(.073,.87,1.514,0xffe9ac,rig,x,-.32,0);
     hinge=new T.Group();hinge.position.set(0,.11,-.74);rig.add(hinge);
     slab(2.08,.23,1.54,base,hinge,0,.13,.74);
     for(const x of [-.79,.79])slab(.073,.244,1.553,0xffebbe,hinge,x,.13,.74);
     core=new T.Group();
     // Each clue is its own low-poly prop. The case and hinge are shared.
     core.position.z=.43;core.rotation.z=-.15;
     const bar=(x,y,z,w,h,d,col)=>slab(w,h,d,col,core,x,y,z);
     const ring=(x,y,z,r,col)=>{
       const o=new T.Mesh(hold(new T.TorusGeometry(r,.026,8,32)),hold(new T.MeshStandardMaterial({color:col,roughness:.24,emissive:col,emissiveIntensity:.22})));
       o.position.set(x,y,z);core.add(o)
     };
     const ink=0x10132a,gold=0xffc348,ivory=0xffefcc,blue=0x44eeff;
     if(kind==='post'){
       bar(0,0,0,.96,.63,.065,ivory);
       for(const x of [-1,1])bar(x*.23,.12,.044,.62,.025,.012,ink).rotation.z=x*.67;
       bar(0,-.06,.073,.19,.19,.048,0xa41de7).rotation.z=.785;
       ring(0,-.06,.11,.057,ivory)
     }else if(chapter===0){
       bar(0,0,0,.58,.82,.055,gold);
       bar(0,0,.03,.495,.737,.018,ink);
       bar(0,.23,.052,.335,.084,.02,ivory);
       bar(.038,-.033,.055,.09,.506,.02,ivory).rotation.z=-.41;
       for(let i=0;i<7;i++)bar(.074*i-.22,-.402,0,.049,.066,.057,gold)
     }else if(chapter===1){
       bar(0,0,0,1.1,.68,.11,ink);bar(0,.048,.065,1,.45,.025,ivory);
       bar(0,.222,.084,1,.072,.02,0xfe3b67);
       bar(0,.015,.09,.78,.22,.025,ink);
       for(const x of [-.26,.26])ring(x,.015,.11,.072,ivory);
       bar(0,-.245,.063,.63,.13,.03,0x454667)
     }else if(chapter===2){
       bar(0,0,0,.77,.93,.055,blue);bar(0,0,.032,.72,.88,.04,ink);
       for(let k=0;k<6;k++){
         bar(-.247,.327-k*.13,.067,.061,.061,.022,k===5?gold:blue);
         const w=[.35,.42,.27,.38,.33,.088][k];
         bar(-.16+w/2,.327-k*.13,.067,w,.038,.018,k===5?gold:ivory)
       }
     }else if(chapter===3){
       bar(0,-.13,0,.92,.56,.24,ink);
       bar(0,.015,.122,.8,.105,.026,blue);
       for(let j=0;j<5;j++)bar(-.2,-.082-j*.057,.132,.355,.025,.034,ivory);
       ring(.205,-.21,.14,.127,gold);
       bar(-.27,.37,0,.038,.59,.039,ivory).rotation.z=-.45;
       bar(.23,.167,0,.11,.073,.09,0xff4966)
     }else{
       const brass=hold(new T.MeshStandardMaterial({color:0xffe092,emissive:0xe37f1c,emissiveIntensity:.55,metalness:.68,roughness:.17}));
       const bow=new T.Mesh(hold(new T.TorusGeometry(.156,.042,10,32)),brass);
       bow.position.y=.23;core.add(bow);
       bar(0,-.125,0,.067,.42,.068,gold).material=brass;
       for(const y of [-.21,-.32])bar(.075,y,0,.14,.06,.07,gold).material=brass;
       core.rotation.z=-.56
     }
     rig.add(core);slab(1.9,.035,1.41,shade,rig,0,.11,0);
     scene.add(new T.PointLight(shade,4,4));scene.children.at(-1).position.y=.74
   }else{
     const car=api.rig(id);car.rotation.y=api.yaw(id);car.updateMatrixWorld(true);
     const b=new T.Box3().setFromObject(car),size=b.getSize(new T.Vector3());
     if(b.isEmpty())return;
     car.position.sub(b.getCenter(new T.Vector3()));rig.add(car);rig.scale.setScalar(3.9/Math.max(size.x,size.z,size.y));
     car.traverse(o=>{if(o.userData.isKart)o.traverse(c=>{if(c.isMesh)for(const m of [c.material].flat())if(m)hold(m)})});
   }
   scene.add(new T.HemisphereLight(0xe1efff,0x83718c,1.86));
   for(const [x,y,z,color,intensity] of [[3,6,5,0xfff2d7,3.3],[-5,3,-3,shade,6],[5,3,-5,0xad81ff,5]]){
    const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l)
   }
   let prev=-1000;const start=performance.now();
   function draw(now){
    if(dead)return;
    frame=requestAnimationFrame(draw);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||document.hidden||now-prev<33)return;
    const scale=Math.min(2.5,devicePixelRatio||1,1120/Math.max(w,h));
    const W=Math.round(w*scale),H=Math.round(h*scale);
    if(canvas.width!==W||canvas.height!==H){
      canvas.width=W;canvas.height=H;renderer.setPixelRatio(1);renderer.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()
    }else if(reduced&&prev>0)return;
    prev=now;const t=reduced?3:(now-start)/1000;
    const u=Math.min(1,t/(box?2.1:4.3)),ease=u*u*(3-2*u);
    if(last){finish(reduced?6:t);cam.position.set(.24*Math.sin(t*.52),6.5,6.4)}else if(box){
      hinge.rotation.x=-1.54*ease;rig.rotation.y=.42+.18*Math.sin(t*1.3);
      core.position.y=.85*ease;core.rotation.y=.37*Math.sin(t*1.8)-.42;core.visible=ease>.31;rig.position.y=.065*Math.sin(t*2)-.08;
      cam.position.set(0,1.8,(6.2-ease)/Math.min(1,cam.aspect))
    }else{
      const a=1.12-ease*.84+.12*Math.sin(t*1.05);
      const d=(8.35-ease*2.12)/Math.min(cam.aspect,1);
      cam.position.set(d*Math.sin(a),1.3-ease*.77,d*Math.cos(a))
    }
    cam.lookAt(0,0,last?-.38:0);renderer.render(scene,cam);ctx.clearRect(0,0,W,H);ctx.drawImage(renderer.domElement,0,0);
    canvas.classList.add('lit')
   }
   draw(start)
 }
 begin().catch(e=>console.warn('Cinematic fallback',e));
 return ()=>{dead=true;cancelAnimationFrame(frame);for(const m of own)m.dispose();api.restore()}
}
// The last shot stays on a single camera so the player sees the choice play out.
function pier(T,rig,hold,free){
 const cube=hold(new T.BoxGeometry()),mats=new Map();
 function slab(g,col,x,y,z,w,h,d){
   if(!mats.has(col))mats.set(col,hold(new T.MeshBasicMaterial({color:col,toneMapped:false})));
   const obj=new T.Mesh(cube,mats.get(col));obj.scale.set(w,h,d);obj.position.set(x,y,z);g.add(obj);return obj
 }
 const cars=[],colors=[0xff4276,0xff914f,0xffda6c,0x61ffe1,0x55beff,0xc092ff];
 for(let i=0;i<6;i++){
   const x=(i-2.5)*.65,group=new T.Group();rig.add(group);
   slab(rig,0x141d32,x,-.065,-1,.648,.09,6.4);
   for(let j=0;j<9;j++)slab(rig,0x546387,x-.31,-.014,1.9-j*.72,.009,.008,.31);
   slab(group,0x080e22,0,.075,0,.34,.11,.54);
   slab(group,0x253354,0,.137,0,.29,.08,.29);
   slab(group,0x070d18,0,.16,0,.25,.07,.19);
   slab(group,colors[i],0,.123,0,.045,.02,.53);
   const trails=[];
   for(const side of [-1,1]){
     for(const z of [-.17,.17])slab(group,0x080916,.17*side,.05,z,.065,.1,.11);
     slab(group,free?0xff4164:0xfffddd,.108*side,.11,.28,.112,.054,.028);
     trails.push(slab(group,free?colors[i]:0xafdfff,side*.107,.005,0,.021,.012,.1))
   }
   group.position.x=x;cars.push({group,trails})
 }
 for(const sign of [-1,1])for(let j=0;j<6;j++){
   const x=sign*1.98,z=1.8-j*1.1;
   slab(rig,0x161e34,x,.31,z,.045,.72,.045);
   slab(rig,0xffdaa3,x,.68,z,.088,.11,.088);
 }
 if(!free){
   slab(rig,0x212138,0,.28,1.5,1.5,.6,.54);
   slab(rig,0x844ee5,0,.31,1.81,1.54,.065,.08);
   slab(rig,0xffc858,0,.31,1.87,.12,.14,.04)
 }
 return t=>{
   cars.forEach(({group,trails},i)=>{
     const p=Math.min(1,Math.max(0,(t-i*.16)/3.65)),ease=p*p*(3-2*p);
     group.position.z=free?1.65-ease*(3.68+.56*Math.cos(i*4)):-3.4+ease*(3.93+.28*(i%2));
     group.position.x=(i-2.5)*.65*(free?.63+.37*ease:1);
     for(const o of trails){o.scale.z=free?.16+3.28*ease:.44+.15*Math.sin(t*2+i);o.position.z=o.scale.z/2+.16}
   });
 }
}
