import * as T from 'three';

// One continuous lap in path coordinates. Bake the soft penumbra once,
// independent of camera direction and of the resolution of the shadow map.
export function trackLight(index,colors,low,resources,anchors=[]){
 const city=[2,5,7,11,12,14].includes(index);
 const neon=[5,9,10,11,12,13,16,18].includes(index);
 const alpine=[0,17].includes(index);
 const canvas=document.createElement('canvas');
 canvas.width=128;canvas.height=low?2048:4096;
 const c=canvas.getContext('2d');
 c.scale(128/20.4,canvas.height/1200);c.translate(10.2,0);
 c.fillStyle='#bababa';c.fillRect(-11,0,22,1200);
 let seed=787+index*104729;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 function wash(x,y,w,h,tint,alpha,lean=0){
   c.save();c.translate(x,y);c.transform(w,w*lean,0,h,0,0);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,tint);g.addColorStop(1,tint+'00');
   c.fillStyle=g;c.globalAlpha=alpha;c.fillRect(-1,-1,2,2);c.restore();
 }
 function beam(y,width,lean,alpha){
   c.save();c.translate(0,y);c.transform(1,lean,0,1,0,0);
   const g=c.createLinearGradient(0,-width,0,width);
   for(const n of [0,.22,.78,1])g.addColorStop(n,n===0||n===1?'#10234600':'#102346');
   c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(-11,-width,22,2*width);c.restore();
 }
 for(let d=22;d<1180;d+=24+rand()*15){
   const side=rand()<.5?-1:1;
   wash(side*7,d,15,17,alpine?'#214487':'#102046',.5,.42*side);
   if(neon){
     for(const s of [-1,1]){
       const tint='#'+new T.Color(colors[s===1?0:1]).getHexString();
       wash(s*8,d+s*4,9,13,tint,.72);
       wash(s*7,d+s*4,2,9,'#edffff',.42);
     }
   }else{
     wash(-side*3,d+9,13,9,alpine?'#d7faff':'#fff6d2',.67,.44*side);
     for(let j=0;j<6;j++)wash(side*(5+rand()*7),d+rand()*14-7,2+rand()*4,1+rand()*4,'#213966',.31,side*.53);
   }
 }
 if(city)for(const d of [183,618,1004])beam(d,4.65,.08,.76);
 if(index===16)for(let d=20;d<1190;d+=40)beam(d,3,0,.48);
 // Let light from the verge fall in broken ribbons along the road.
 // Bake them into the lap texture so they cost no additional draw calls.
 for(const side of [-1,1]){
   for(let d=12;d<1190;d+=19+rand()*22){
     const tint=neon?'#'+new T.Color(colors[side>0?0:1]).getHexString():alpine?'#c7eeff':'#ffedbe';
     for(let j=0;j<7;j++){
       const x=side*(5+rand()*4);
       wash(x,d+rand()*6,.24+rand()*.56,3+rand()*7,tint,neon?.46:.22);
     }
     if(!neon){
       for(let j=0;j<4;j++)wash(side*(7+j*.42),d+j*1.3,4-j*.44,.65,'#1a294e',.4,-side*.64);
     }
   }
 }
 // Cast the overhead structures onto the matching stretch of tarmac.
 if(![1,3,6,13,14,19].includes(index))beam(anchors[0]??112,[4,8,9].includes(index)?7:3,.12,.65);
 if(anchors.length>1){
   beam(anchors[1],4.5,.09,.68);
   for(const offset of [-6,6])beam(anchors[1]+offset,.68,.09,.48);
 }
 const map=new T.CanvasTexture(canvas);
 map.flipY=false;map.wrapT=T.RepeatWrapping;
 resources.push(map);return map;
}
