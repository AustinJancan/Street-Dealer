import * as T from 'three';
const palette={shell:0xff3e26,green:0x53ff76,homing:0xff4081,star:0xffca20,shield:0x33edff,shock:0xb488ff,banana:0xffd838,oil:0x976bfa,canister:0x73ff69,barry:0xff6322,smoke:0xafc7e7,nitro:0x28deff,dynamite:0xff7426};
export function itemFX(scene,texture){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const root=new T.Group();scene.add(root);root.visible=false;
 const decal=texture(512,512,c=>{
  c.translate(256,256);
  const glow=c.createRadialGradient(0,0,45,0,0,255);
  for(const [t,a] of [[0,.18],[.65,.45],[.83,.09],[1,0]])glow.addColorStop(t,'rgba(255,255,255,'+a+')');
  c.fillStyle=glow;c.fillRect(-256,-256,512,512);
  c.strokeStyle='white';c.shadowBlur=14;c.shadowColor='white';
  for(let j=0;j<36;j++){
   c.rotate(Math.PI/18);c.beginPath();c.lineWidth=j%6?4:9;c.arc(0,0,192,0,.128);c.stroke();
   if(j%6===0){c.beginPath();c.lineWidth=3;c.arc(0,0,206,0,.81);c.stroke()}
  }
 });
 const ring=new T.Mesh(new T.PlaneGeometry(6,6),new T.MeshBasicMaterial({map:decal,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));
 ring.rotation.x=-Math.PI/2;ring.position.y=.11;root.add(ring);
 const star=texture(128,128,c=>{
  c.translate(64,64);c.shadowBlur=14;c.shadowColor='#fff';c.fillStyle='white';
  c.beginPath();for(let i=0;i<10;i++){let r=i%2?23:54;c.lineTo(Math.sin(i*Math.PI/5)*r,-Math.cos(i*Math.PI/5)*r)}
  c.closePath();c.fill();c.fill();
 });
 const spark=texture(64,64,c=>{c.translate(32,32);c.fillStyle='white';c.shadowColor='#fff';c.shadowBlur=9;c.beginPath();c.moveTo(0,-31);c.lineTo(6,-6);c.lineTo(24,0);c.lineTo(6,6);c.lineTo(0,31);c.lineTo(-6,6);c.lineTo(-24,0);c.lineTo(-6,-6);c.closePath();c.fill()});
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(36*3),3),colors=new T.BufferAttribute(new Float32Array(36*3),3);
 geo.setAttribute('position',pos);geo.setAttribute('color',colors);
 const particles=new T.Points(geo,new T.PointsMaterial({map:star,size:.52,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}));
 particles.frustumCulled=false;root.add(particles);
 const color=new T.Color();
 let fired='',start=-Infinity,reverse=false;
 return {fire(kind,back){fired=kind;start=null;reverse=back},reset(){start=-Infinity;root.visible=false},
 update(k,s,now,quality,camera){
  start??=now;
  const u=Math.min(1,Math.max(0,(now-start)/600));
  const active=s.star?'star':s.barry?'barry':s.nitro?'nitro':s.shield?'shield':s.smoke?'smoke':'';
  const kind=u<1?fired:active;
  root.visible=!!(k&&kind&&s.phase==='racing');if(!root.visible)return;
  root.position.copy(k.position);root.rotation.y=Math.atan2(k.position.x-camera.position.x,k.position.z-camera.position.z);
  const gold=kind==='star',wave=kind==='shock',trail=kind==='nitro'||kind==='barry'||kind==='smoke',t=reduced?0:now*.001;
  const fade=kind===active?Math.min(1,({star:s.star,shield:s.shieldTicks,nitro:s.nitro,smoke:s.smoke,barry:s.barry}[kind]||30)/24):1-u;
  const tint=palette[kind]||0xffffff;
  ring.material.color.setHex(tint);ring.material.opacity=fade*(gold?.94:.72);
  ring.rotation.z=t*1.65;ring.scale.setScalar(wave?1+u*2.5:1+.36*(1-u));
  const mat=particles.material;mat.map=gold?star:spark;mat.size=gold?.59:.34;mat.opacity=fade;
  const count=Math.ceil((reduced?5:gold?16:32)*quality);geo.setDrawRange(0,count);
  for(let i=0;i<count;i++){
   const p=(i*.618034+t*1.7)%1,a=i*2.4+t*2.4,r=wave?2+u*6:1.82+.35*Math.cos(i*25+t*4);
   let x=Math.sin(a)*r,y=.38+1.75*p,z=Math.cos(a)*r;
   if(gold){y=.8+.62*Math.sin(2*a+t)+i%2*.85;z-=i%3===0?p*3:0}
   else if(trail){x=(i%2?1:-1)*(.45+p*.43);z=-.6-p*4;y=.44+p*.34}
   else if(kind!=='shield'&&!wave){z=(reverse?-1:1)*(1+u*3);x*=u;y=.65+1.7*Math.sin(u*3.14)*p}
   pos.setXYZ(i,x,y,z);
   color.setHex(gold?[0xffcf22,0xffec89,0xffa408,0xfff4d0][i%4]:tint);
   colors.setXYZ(i,color.r,color.g,color.b);
  }
  pos.needsUpdate=colors.needsUpdate=true;
 }};
}
