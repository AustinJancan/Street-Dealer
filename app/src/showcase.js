import * as THREE from 'three';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const palette=['#ffda58','#b9e1ff','#ff9d65'];
// Reuse the garage's GPU context and the exact same seated driver rigs.
export function showcase(api){
 let current=null;
 function close(){
  if(!current)return;
  const s=current;current=null;
  cancelAnimationFrame(s.frame);
  for(const m of s.disposables)m.dispose();
  s.host.replaceChildren();s.host.hidden=true;
  api.restore();
 }
 function render(host,drivers,podium,xp=0){
  const key=JSON.stringify([podium,xp,drivers.map(p=>[p.driver,p.kart,p.name,p.you])]);
  if(current?.host===host&&key===current.key)return;
  close();host.hidden=false;
  const stage=current={key,host,frame:0,disposables:new Set()};
  const own=obj=>{stage.disposables.add(obj);return obj};
  const lineup=podium?[drivers[1],drivers[0],drivers[2]]:drivers;
  host.classList.toggle('isPodium',podium);
  const canvas=document.createElement('canvas');
  const row=document.createElement('div');row.className='stageNames';
  host.append(canvas,row);
  canvas.setAttribute('aria-label',podium?'Top three finishers':'Starting grid');
  for(const [i,p] of lineup.entries()){
   const tag=document.createElement('span');
   const rank=podium?[2,1,3][i]:i+1;
   tag.style.setProperty('--badge',podium?palette[rank-1]:p.you?'#c5fa4b':'#99c6ef');
   const b=document.createElement('b');b.textContent=podium?String(rank):'P'+rank;
   tag.append(b,document.createTextNode(p.name));row.append(tag);
  }
  if(podium){
   if(xp){const span=document.createElement('strong');span.className='stageXP';span.textContent='+'+xp+' XP';host.append(span)}
   if(!reduce.matches)for(let j=0;j<32;j++){
    const piece=document.createElement('i');
    piece.style.cssText='left:'+((j*37)%100)+'%;animation-delay:'+((j*11)%19)*.067+'s;background:'+['#ffdc61','#70eaff','#baff4a','#ff7cad'][j%4];
    host.append(piece);
   }
  }
  const ctx=canvas.getContext('2d');
  const begin=async()=>{
   await api.ready(drivers);if(stage!==current)return;
   const renderer=api.renderer();if(!renderer)return;
   const scene=new THREE.Scene(),n=lineup.length;
   const camera=new THREE.OrthographicCamera(-4,4,2,-2,.1,45);
   scene.add(new THREE.HemisphereLight(0xffffff,0x516585,2.3));
   const keyLight=new THREE.DirectionalLight(0xfff4df,2.65);
   keyLight.position.set(4,6,6);scene.add(keyLight);
   const rim=new THREE.DirectionalLight(0x99cfff,2);rim.position.set(-4,3,-4);scene.add(rim);
   const groups=[];
   for(const [i,p] of lineup.entries()){
    const group=new THREE.Group(),pivot=new THREE.Group();
    const rig=api.rig(Number(p.kart),Number(p.driver),!!p.you);
    const bb=new THREE.Box3().setFromObject(rig),size=bb.getSize(new THREE.Vector3()),center=bb.getCenter(new THREE.Vector3());
    if(!bb.isEmpty()){
     rig.position.set(-center.x,-bb.min.y,-center.z);
     pivot.add(rig);
     pivot.scale.setScalar(Math.min(2.08/Math.max(.1,size.x+.32*size.z),1.76/Math.max(.1,size.y),2.95/Math.max(.1,size.z)));
    }
    // Only the body has materials cloned specifically for this presentation.
    rig.traverse(o=>{if(o.userData.isKart)o.traverse(c=>{if(c.isMesh)for(const m of [c.material].flat())if(m)own(m)})});
    const color=podium?palette[[1,0,2][i]]:p.you?'#c5fa4b':'#72d3ff';
    const h=podium?[.48,.95,.24][i]:.13;
    const base=new THREE.Mesh(own(new THREE.CylinderGeometry(1.18,1.23,h,32)),own(new THREE.MeshStandardMaterial({color:0x263a53,roughness:.6})));
    base.position.y=h/2;
    const border=new THREE.Mesh(own(new THREE.CylinderGeometry(1.19,1.19,.052,32)),own(new THREE.MeshBasicMaterial({color})));
    border.position.y=h;
    pivot.position.y=h+.03;
    group.position.x=(i-(n-1)*.5)*2.56;
    group.add(base,border,pivot);scene.add(group);let driver=null;
    rig.traverse(node=>{if(!driver&&node.userData.isDriver)driver=node});
    groups.push({group,pivot,driver,origin:driver?.position.y,tilt:driver?.rotation.z});
   }
   const start=performance.now();let prev=-100,lastW=0,lastH=0;
   const draw=now=>{
    if(current!==stage)return;
    if(!host.isConnected||!host.getClientRects().length){close();return}
    stage.frame=requestAnimationFrame(draw);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||document.hidden||now-prev<50)return;
    if(lastW===w&&lastH===h&&reduce.matches)return;
    if(lastW!==w||lastH!==h){
     lastW=w;lastH=h;
     const ratio=Math.min(1.75,window.devicePixelRatio||1);
     canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
     renderer.setPixelRatio(1);renderer.setSize(canvas.width,canvas.height,false);
     const half=Math.max(n*1.28,(podium?1.96:1.56)*w/h);
     camera.left=-half;camera.right=half;camera.top=half*h/w;camera.bottom=-camera.top;
     const mid=podium?1.42:1;
     camera.position.set(0,mid+3.25,14);camera.lookAt(0,mid,0);camera.updateProjectionMatrix();
    }
    prev=now;const t=reduce.matches?5:(now-start)*.001;
    for(const [i,{group,pivot}] of groups.entries()){
     const done=Math.min(1,Math.max(0,(t-.08*i)*2.4));
     group.position.y=-2.8*(1-done)**3;
     pivot.rotation.y=(i<(n-1)/2?.32:-.32)+Math.sin(t*.96+i)*.16;
     if(podium&&!reduce.matches){
       const {driver,origin,tilt}=groups[i];
       const wave=Math.max(0,Math.sin((t-.12*i)*6.5))*Math.min(1,Math.max(0,(4-t)*.65));
       if(driver){
          driver.position.y=origin+wave*(i===1?.14:.07);
          driver.rotation.z=tilt+Math.sin(t*6+i)*wave*.14;
       }
       pivot.rotation.z=wave*(i===1?.048:-.03);
     }
    }
    renderer.render(scene,camera);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(renderer.domElement,0,0);
    if(podium&&!reduce.matches&&t<4){
      const W=canvas.width,H=canvas.height;
      ctx.save();ctx.globalAlpha=Math.min(1,4-t);
      for(let j=0;j<52;j++){
        const y=(t*(.36+j%5*.045)-j%11*.09)*H;
        ctx.fillStyle=['#fddb56','#bdff43','#53dcff','#ff5f84'][j%4];
        ctx.fillRect(W*((j*.618)%1)+Math.sin(t*4+j)*12,y,3+Math.abs(Math.sin(t*7+j))*5,5);
      }
      ctx.restore();
    }
   };
   stage.frame=requestAnimationFrame(draw);
  };
  begin().catch(e=>console.warn('Lineup preview unavailable',e.message));
 }
 return {render,close,get active(){return !!current}};
}
