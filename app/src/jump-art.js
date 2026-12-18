import * as T from 'three';
import {RUN,deckHeight} from './jump-motion.js';

function markings(primary,secondary,dune){
 const c=document.createElement('canvas');c.width=768;c.height=1024;
 const x=c.getContext('2d');
 const rect=(a,b,w,h,col)=>{x.fillStyle=col;x.fillRect(a,b,w,h)};
 const polygon=(col,...pts)=>{
   x.fillStyle=col;x.beginPath();x.moveTo(...pts[0]);for(const p of pts.slice(1))x.lineTo(...p);x.closePath();x.fill();
 };
 const dark='#081425',signal='#ffbb23',white='#faffff';
 const g=x.createLinearGradient(0,0,0,768);
 g.addColorStop(0,primary);g.addColorStop(.22,'#344565');g.addColorStop(.68,'#202d44');g.addColorStop(1,dark);
 rect(0,0,768,768,g);
 for(let y=0;y<768;y+=13)rect(0,y,768,3,'#0003');
 for(let i=0;i<4;i++){
   rect(138+i*164,17,4,730,'#050f1e88');
   for(let y=36;y<760;y+=114)rect(138+i*164,y,4,7,'#d5ecff94');
 }
 for(const s of [0,1]){
   x.save();if(s){x.translate(768,0);x.scale(-1,1)}
   rect(0,0,101,768,dark);
   rect(5,0,12,768,primary);rect(82,0,10,768,secondary);
   for(let y=-26;y<768;y+=73){
     polygon(signal,[24,y+25],[73,y-5],[73,y+30],[24,y+60]);
     rect(89,y+20,7,22,white);
   }
   for(let y=50;y<755;y+=72)rect(111,y,9,34,primary);
   x.restore();
 }
 for(let i=0;i<3;i++){
   const y=59+i*215;
   for(const [dy,col] of [[18,dark],[0,i===1?secondary:primary],[-8,white]]){
     const h=col===white?42:71;
     polygon(col,[156,y+dy+109],[384,y+dy],[612,y+dy+109],[612,y+dy+109+h],[384,y+dy+h],[156,y+dy+109+h]);
   }
 }
 for(const y of [0,740]){
   rect(0,y,768,28,dark);rect(0,y+4,768,20,primary);rect(0,y+8,768,8,white);
 }
 rect(0,768,768,256,dark);
 rect(0,773,768,8,secondary);
 for(let i=0;i<768;i+=48)rect(i+5,794,37,20,'#304158');
 rect(0,826,768,6,primary);
 // Upright double arrows are readable beyond the crest and on tight turns.
 rect(0,832,192,192,signal);rect(7,839,178,178,dark);
 for(const y of [858,923])polygon(white,[28,y+41],[96,y],[164,y+41],[164,y+75],[96,y+35],[28,y+75]);
 if(dune){
   rect(0,0,768,832,'#edb763');
   for(let i=0;i<4800;i++)rect((i*673)%768,Math.floor((i*.61803399%1)*825),2+i%5,2,i%3?'#fff8d836':'#955b3233');
   for(const side of [0,1]){
     rect(side?722:26,0,20,768,'#fff2c3');
     for(let y=0;y<768;y+=92)rect(side?722:26,y,20,46,'#ff692e');
   }
   for(let j=0;j<3;j++){
     const y=70+j*222;
     for(const [margin,color] of [[0,white],[18,'#0cbfc8']]){
       const l=118+margin,r=650-margin,top=y+margin,h=100-margin*1.4;
       polygon(color,[l,top+102],[384,top],[r,top+102],[r,top+102+h],[384,top+h],[l,top+102+h]);
     }
   }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
}

export function buildJumps(group,ramps,path,primary,secondary,reduced,dune=false){
 const sweep={value:-1};
 const mat=new T.MeshBasicMaterial({map:markings(primary,secondary,dune),side:T.DoubleSide,toneMapped:false});
 // One moving highlight across the three chevrons and the edge lights.
 mat.onBeforeCompile=s=>{
  s.uniforms.jumpScan=sweep;
  s.fragmentShader='uniform float jumpScan;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float along=(vMapUv.y-.25)/.75;
   float band=max(0.,1.-abs(along-jumpScan)*6.)*step(.0,along);
   diffuseColor.rgb+=band*(vec3(.026,.16,.21)+diffuseColor.rgb*.45);
  `);
 };
 mat.customProgramCacheKey=()=> 'jump-deck-v1';
 for(const r of ramps){
   const points=[],uv=[],idx=[];
   function quad(a,b,c,d,l,t,w,h){
     const n=points.length/3;
     points.push(...a,...b,...c,...d);
     uv.push(l/768,1-t/1024,(l+w)/768,1-t/1024,(l+w)/768,1-(t+h)/1024,l/768,1-(t+h)/1024);
     idx.push(n,n+1,n+2,n,n+2,n+3);
   }
   const pt=(u,s,y=deckHeight(u))=>{
     const p=path(r.d-RUN+u*RUN,r.lane+s);
     return [p.x,y+(p.y||0),p.z];
   };
   const w=r.w;
   for(let j=0;j<24;j++){
     const a=j/24,b=(j+1)/24;
     quad(pt(b,w),pt(b,-w),pt(a,-w),pt(a,w),0,768*(1-b),768,32);
     for(const s of [-w,w])quad(pt(a,s),pt(b,s),pt(b,s,0),pt(a,s,0),j*32,771,32,58);
   }
   quad(pt(1,-w),pt(1,w),pt(1,w,0),pt(1,-w,0),0,771,768,58);
   if(!dune)for(const s of [-1,1]){
     const pole=s*(w+1.35),panel=(x,y)=>pt(1,pole+x,y);
     quad(panel(-.17,3.5),panel(.17,3.5),panel(.17,0),panel(-.17,0),18,768,12,62);
     quad(panel(-1.03,5.12),panel(1.03,5.12),panel(1.03,3.06),panel(-1.03,3.06),1,833,190,190);
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geo.setIndex(idx);geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,mat);mesh.name='Jump deck';group.add(mesh);
 }
 return tick=>{if(!reduced)sweep.value=((tick%46)/46)*1.4-.2};
}
