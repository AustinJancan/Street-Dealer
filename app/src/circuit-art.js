import {trackLight} from './track-light.js';
import * as T from 'three';

// Hand-shaped banks of cloud on the sky sphere. Only the texture offset
// changes per frame. Every course has its own seeded weather and light.
const skies=[
 ['#16559c','#499bd8','#bceaff','#fffefe','#a1c9ed'],
 ['#0354b4','#16a6e4','#a8f7ff','#fffdf1','#94cce2'],
 ['#30246d','#9457bb','#ffbc8c','#ffdfae','#ad699b'],
 ['#1356a3','#54aee3','#ffe6b9','#fff4d6','#bacbda'],
 ['#422868','#d05971','#ffcc66','#ffd48d','#ac4b67'],
 ['#020823','#21215f','#a45cbb','#9a95fc','#222055'],
 ['#064ba5','#259ce6','#a0e5fe','#fff9d9','#85b2d4'],
 ['#301755','#cd5286','#ffb653','#ffe2b5','#963c6d'],
 ['#00475a','#339f9b','#d0f7b5','#ffefbc','#73a9ad'],
 ['#210f27','#852647','#ff702a','#fd8e44','#43142f'],
 ['#010412','#0b1041','#573579','#55c3fa','#923eb6'],
 ['#0e1934','#456085','#ffac8e','#c2d5eb','#243952'],
 ['#0c0529','#45126e','#fa4fa4','#f981d9','#2c155d'],
 ['#010917','#062c37','#15ae87','#6ef3b0','#0a2a3d'],
 ['#2e54bd','#32a5f0','#ffd9bb','#fff2d4','#98b8e8'],
 ['#0956ae','#1caaef','#adf5fa','#fff8df','#94cfea'],
['#061121', '#134465', '#28d9c8', '#dffff5', '#193a50'], ['#142159', '#3764ac', '#96d9ff', '#f6ffff', '#96b4e1'], ['#432869', '#df6389', '#ffa057', '#ffe794', '#744d79'], ['#156ac7', '#5cbce7', '#fff5c8', '#fffff4', '#78b543']
];
export function raceSky(index,tex,low,resources){
 const [zenith,blue,horizon,rim,shade]=skies[index];
 const night=[5,10,12,13,16].includes(index), storm=[9,11].includes(index);
 let seed=78443+index*191;
 const rand=()=>(seed=seed*16807%2147483647)/2147483647;
 const map=tex(low?2048:3072,low?1024:1536,(c,w,h)=>{
   c.scale(w/3072,h/1536);
   const g=c.createLinearGradient(0,0,0,812);
   g.addColorStop(0,zenith);g.addColorStop(.46,zenith);g.addColorStop(.737,blue);
   g.addColorStop(.97,horizon);g.addColorStop(1,horizon);
   c.fillStyle=g;c.fillRect(0,0,3072,1536);
   // On night routes a luminous curtain sits above the skyline.
   if(night){
     for(let x=0;x<3072;x+=2){
       const a=x*Math.PI/1536;
       const y=555+64*Math.sin(3*a)+20*Math.sin(7*a)+26*Math.cos(a+index);
       const high=y-92-21*Math.sin(14*a)-rand()*22;
       const band=c.createLinearGradient(0,high,0,y+67);
       band.addColorStop(0,rim+'00');band.addColorStop(.48,rim+'20');band.addColorStop(.65,rim+'51');band.addColorStop(1,rim+'00');
       c.fillStyle=band;c.fillRect(x,high,2,y+67-high);
     }
     for(let i=0;i<(index===10?3000:1220);i++){
       const x=rand()*3072,y=80+rand()*623,r=.25+rand()**4*1.3;
       c.globalAlpha=.32+rand()*.65;c.fillStyle=i%2?'#ffefca':'#ceefff';
       c.beginPath();c.arc(x,y,r,0,7);c.fill();
       if(i%54===0){c.fillRect(x-.6,y-4,1.2,8);c.fillRect(x-3,y-.5,6,1)}
     }
     c.globalAlpha=1;
   }
   // High cirrus catches the local sky colour. All light is baked at build time.
   if(index!==10){
     const x=740+index*413%1600,y=night?538:615;
     const halo=c.createRadialGradient(x,y,0,x,y,460);
     halo.addColorStop(0,rim+'aa');halo.addColorStop(.29,rim+'55');halo.addColorStop(1,rim+'00');
     c.fillStyle=halo;c.fillRect(x-460,y-460,920,920);
     if(!storm){
       c.save();c.translate(x,y);
       const glow=c.createRadialGradient(0,0,0,0,0,135);
       glow.addColorStop(0,'#fffde9');glow.addColorStop(.13,rim+'cd');glow.addColorStop(.38,rim+'55');glow.addColorStop(1,rim+'00');
       c.fillStyle=glow;c.fillRect(-136,-136,272,272);
       c.fillStyle=night?'#e4f6ff':'#fffdee';
       c.beginPath();c.arc(0,0,night?23:14,0,7);c.fill();
       if(!night)for(let i=0;i<19;i++){
         c.rotate(2.4);c.globalAlpha=.095;c.fillStyle=glow;
         c.beginPath();c.moveTo(0,0);c.lineTo(122,-4-i%4*6);c.lineTo(124,7);c.fill();
       }
       c.restore();
     }
     for(let j=0;j<30;j++){
       const a=j*197%3072,b=376+Math.sin(j*22+index)*78;
       const light=c.createLinearGradient(a,b,a+380,b);
       light.addColorStop(0,rim+'00');light.addColorStop(.4,rim+'36');light.addColorStop(1,rim+'00');
       c.fillStyle=light;c.beginPath();c.moveTo(a,b);
       c.quadraticCurveTo(a+110,b-28,a+380,b+27);c.quadraticCurveTo(a+110,b-12,a,b);c.fill()
     }
   }
   // A near and a far layer, each with a sunlit rim and a scalloped base.
   if(index!==10)for(let j=0;j<2;j++){
     const count=j?14:24;
     for(let i=0;i<count;i++){
       const x=(i+rand())*3072/count, y=(j?520:655)+rand()*(j?130:88);
       const span=(j?113:67)*(1+rand()),height=span*(.15+rand()*.21)*(storm?1.55:1);
       const cx=rand()*.45-.25, lobes=[];
       for(let k=0;k<=13;k++){
         const u=k/13;
         const envelope=Math.sin(Math.PI*u)**.8;
         const r=height*envelope*(.20+rand()*.32+.61*Math.exp(-((u-.5+cx)**2)*28));
         lobes.push([span*(u-.5),r]);
       }
       for(const offset of [-3072,0,3072]){
         if(x+offset+span<0||x+offset-span>3072)continue;
         c.save();c.translate(x+offset,y);c.scale(1.4,1);
         function crest(dy,scale){
           c.beginPath();c.moveTo(-span*.64,0);
           for(const [k,r] of lobes)c.ellipse(k,dy-r*.16,Math.min(r*1.08,span*.12)+.02,r*scale+.02,0,Math.PI,Math.PI*2);
           c.lineTo(span*.63,1);c.quadraticCurveTo(0,height*.16,-span*.64,0);
           c.closePath();c.fill();
         }
         const cloud=c.createLinearGradient(0,-height,0,height*.1);
         cloud.addColorStop(0,rim);cloud.addColorStop(.53,rim);cloud.addColorStop(1,shade);
         c.globalAlpha=(night?.34:storm?.83:.84)*(j?1:.74);c.fillStyle=cloud;crest(0,1);
         c.globalAlpha*=.45;c.fillStyle=shade;crest(1,.36);
         c.restore();
       }
     }
   }
   c.globalAlpha=1;
 });
 map.wrapS=T.RepeatWrapping;
 const geo=new T.SphereGeometry(690,48,24);
 const mat=new T.MeshBasicMaterial({side:T.BackSide,depthWrite:false,fog:false,toneMapped:false,map});
 const sky=new T.Mesh(geo,mat);
 sky.renderOrder=-90;sky.name='Circuit sky';resources.push(geo,map,mat);
 return sky;
}

// Mark the outside of bends from the *actual* route tangents. The arrow points
// along the turn direction. All pylons and faceplates share two instanced draws.
export function raceDetail({scene,path,anchors,index,colors,low,resources,tex,road,clearOfRoad}){
 const use=x=>{resources.push(x);return x};
 const add=m=>{scene.add(m);return m};
 const obj=new T.Object3D(),color=new T.Color();
 const night=[5,9,10,11,12,13,16,17].includes(index);
 const fixtures=[];
 for(let d=0;d<1200;d+=7){
   const p=path(d-19),q=path(d+19);
   const bend=q.dx*p.nx+q.dz*p.nz;
   // SoCal Shore is a wide oval. Only flag its tightest arcs.
   if(Math.abs(bend)<(index===14 ? .25 : .39))continue;
   if(fixtures.length&&d-fixtures.at(-1).d<12)continue;
   const dir=Math.sign(bend);
   const pt=path(d,-dir*12.55);
   if(clearOfRoad(pt.x,pt.z,11.6))fixtures.push({d,dir,pt});
 }
 const board=use(tex(256,128,(c,w,h)=>{
   const panel=c.createLinearGradient(0,0,0,h);
   panel.addColorStop(0,'#293650');panel.addColorStop(.5,'#10162b');panel.addColorStop(1,'#070c19');
   c.beginPath();c.roundRect(4,4,w-8,h-8,19);
   c.fillStyle=panel;c.fill();c.lineWidth=6;c.strokeStyle=colors[0];c.stroke();
   for(let y=18;y<119;y+=8){
     c.fillStyle='#ffffff15';c.fillRect(10,y,236,1);
   }
   for(let i=0;i<3;i++){
     const x=32+i*66;
     c.fillStyle=i===2?'#ffffff':colors[0];
     c.shadowBlur=12;c.shadowColor=colors[0];
     c.beginPath();c.moveTo(x,22);c.lineTo(x+30,22);c.lineTo(x+64,64);c.lineTo(x+30,106);c.lineTo(x,106);
     c.lineTo(x+32,64);c.closePath();c.fill();
   }
 }));
 if(fixtures.length){
   const faces=add(use(new T.InstancedMesh(use(new T.PlaneGeometry(1,1)),use(new T.MeshBasicMaterial({map:board,alphaTest:.38,toneMapped:false,side:T.DoubleSide})),fixtures.length)));
   const stands=add(use(new T.InstancedMesh(use(new T.BoxGeometry()),use(new T.MeshLambertMaterial()),fixtures.length)));
   // Attribute on each board, so arrows can face both ways in one batch.
   const flip=new T.InstancedBufferAttribute(new Float32Array(fixtures.length),1);
   faces.geometry.setAttribute('turnRight',flip);
   faces.material.onBeforeCompile=s=>{
     s.vertexShader='attribute float turnRight;\n'+s.vertexShader.replace('#include <uv_vertex>',`
       #include <uv_vertex>
       if(turnRight<0.)vMapUv.x=1.-vMapUv.x;
     `);
   };
   faces.material.customProgramCacheKey=()=> 'sd-corner-sign';
   fixtures.forEach(({d,dir,pt},i)=>{
     const angle=pt.yaw+Math.PI+.32*dir;
     obj.rotation.set(0,angle,0);
     obj.position.set(pt.x,pt.y+2.55,pt.z);obj.scale.set(3.6,1.72,1);obj.updateMatrix();
     faces.setMatrixAt(i,obj.matrix);flip.setX(i,dir);
     obj.position.set(pt.x+pt.dx*.1,pt.y+1.2,pt.z+pt.dz*.1);
     obj.scale.set(.24,2.4,.22);obj.updateMatrix();
     stands.setMatrixAt(i,obj.matrix);stands.setColorAt(i,color.set(index===15?'#91482c':'#293b4c'));
   });
   faces.name='Illuminated bend markers';
 }
 // Use the unscaled ribbon coordinates. Painted edges, light pools and
 // broad tree shadows stay fixed to the asphalt, even when the camera turns.
 let illuminate=(color,d,lane)=>{
   const offset=Math.abs((d%1200)-143-lane*.09);
   const light=T.MathUtils.smoothstep(offset,4,6);
   color.setRGB(.43+.57*light,.56+.44*light,.75+.25*light);
 };
 if(index!==15){
    const m=road.material,prev=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
    const lapLight=trackLight(index,colors,low,resources,anchors);
    // Reuse the baked track lighting on the karts with one read at load time.
    const lightCanvas=lapLight.image,rows=lightCanvas.height,cols=lightCanvas.width;
    const samples=lightCanvas.getContext('2d').getImageData(0,0,cols,rows).data;
    illuminate=(color,d,lane)=>{
      const a=((d/1200%1+1)%1)*rows, y=Math.floor(a);
      const x=Math.min(cols-1,Math.max(0,Math.floor((lane+10.2)*cols/20.4)));
      const off=4*(y*cols+x),next=4*(((y+1)%rows)*cols+x),f=a-y;
      color.setRGB(.28+.72*((1-f)*samples[off]+f*samples[next])/186,
        .28+.72*((1-f)*samples[off+1]+f*samples[next+1])/186,
        .28+.72*((1-f)*samples[off+2]+f*samples[next+2])/186);
    };
    const shade=new T.Color(colors[0]),shine=new T.Color(colors[1]);
    m.onBeforeCompile=s=>{
      prev(s);
      s.uniforms.lapLight={value:lapLight};
      s.uniforms.edgeA={value:shade};s.uniforms.edgeB={value:shine};
      s.vertexShader='varying vec2 laneUv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n laneUv=uv;');
      s.fragmentShader='varying vec2 laneUv; uniform sampler2D lapLight; uniform vec3 edgeA; uniform vec3 edgeB;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        float sideDist=abs(laneUv.x-1.);
        float downTrack=laneUv.y*46.153846;
        float pool=pow(max(0.,.5-.5*cos(downTrack*.15708)),3.);
        float shoulder=smoothstep(.36,1.,sideDist);
        vec3 edgeColor=mix(edgeA,edgeB,step(1.,laneUv.x));
        float fadeRoad=1.-smoothstep(55.,130.,length(vViewPosition));
        float edgeStripe=(1.-smoothstep(.005,.016,abs(sideDist-.946)))*
          smoothstep(.0,.07,fract(downTrack*.25))*(1.-smoothstep(.64,.71,fract(downTrack*.25)));
        float line=1.-smoothstep(.03,.195,abs(sideDist-.44));
        float wash=.5+.25*sin(downTrack*.29+laneUv.x*2.)+.25*sin(downTrack*.59-laneUv.x*3.);
        outgoingLight*=1.+(.20-.3*shoulder-.105*line-${night?'.10':'.25'}*smoothstep(.29,.75,wash))*fadeRoad;
        outgoingLight+=(edgeColor*${night?'.21':'.060'}*shoulder*pool+
          mix(edgeColor,vec3(1.),.17)*edgeStripe*${night?'.86':'.47'})*fadeRoad;
        float groove=1.-smoothstep(.013,.043,abs(abs(sideDist-.42)-.065));
        float contact=smoothstep(.74,.98,sideDist);
        outgoingLight*=1.-.29*contact*fadeRoad;
        outgoingLight*=1.-groove*.12*fadeRoad;
        vec3 lapShade=texture2D(lapLight,laneUv*vec2(.5,1./26.)).rgb;
        outgoingLight*=mix(vec3(1.),lapShade*1.371,fadeRoad);
        // Compress the brightest reflection as a unit so neon retains its hue.
        float peakLight=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        outgoingLight/=1.+${night?'1.14':'.79'}*max(0.,peakLight-.43);
        outgoingLight*=mix(vec3(1.),vec3(.81,.87,.96),.65*fadeRoad);
        // Anti-aliased inset edge, diagonal shoulder paint and paired reflectors.
        float paintAA=clamp(fwidth(sideDist),.001,.032);
        float rail=1.-smoothstep(.006,.006+paintAA,abs(sideDist-.856));
        float gutter=smoothstep(.867,.867+paintAA,sideDist)*(1.-smoothstep(.925,.925+paintAA,sideDist));
        float phaseMark=fract(downTrack*.5+sideDist*4.);
        float strokeMark=smoothstep(.05,.11,phaseMark)*(1.-smoothstep(.49,.55,phaseMark));
        float nearEdge=1.-smoothstep(23.,74.,length(vViewPosition));
        vec3 rimPaint=mix(edgeColor,vec3(.88,.92,1.),.42);
        outgoingLight=mix(outgoingLight,rimPaint*.78,rail*nearEdge*.89);
        outgoingLight=mix(outgoingLight,edgeColor*.66,gutter*nearEdge*(.13+.57*strokeMark));
        float inset=1.-smoothstep(.007,.019+paintAA,abs(sideDist-.815));
        float stud=1.-smoothstep(.014,.039,abs(fract(downTrack*.125)-.5));
        outgoingLight+=inset*stud*rimPaint*nearEdge*1.7;
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=>key+'-raceway-'+index;m.needsUpdate=true;
 }
 // Soft projected pools from the exhaust and the active boost. One quad per
 // kart. XY is in the road plane, orientation and offset come from the kart.
 const glowTex=use(tex(128,128,c=>{
   const g=c.createRadialGradient(64,64,1,64,64,63);
   g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffff91');g.addColorStop(1,'#fff0');
   c.fillStyle=g;c.fillRect(0,0,128,128);
 }));
 const plane=use(new T.PlaneGeometry());
 plane.rotateX(-Math.PI/2);
 // Low sun projects a second, directional silhouette out from the tires.
 const shadeMap=use(tex(128,128,c=>{
   c.fillStyle='#0a1028';c.filter='blur(6px)';
   c.beginPath();c.ellipse(63,62,47,30,0,0,Math.PI*2);c.fill();
   c.beginPath();c.ellipse(67,43,21,23,0,0,Math.PI*2);c.fill();
   for(const x of [26,89])for(const y of [38,72])c.fillRect(x,y,16,18);
 }));
 const projected=add(use(new T.InstancedMesh(plane,use(new T.MeshBasicMaterial({map:shadeMap,opacity:night?.28:.43,depthWrite:false,transparent:true,toneMapped:false})),6)));
 projected.frustumCulled=false;projected.renderOrder=1;
 projected.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const lights=add(use(new T.InstancedMesh(plane,use(new T.MeshBasicMaterial({map:glowTex,depthWrite:false,blending:T.AdditiveBlending,transparent:true,toneMapped:false})),6)));
 lights.frustumCulled=false;lights.renderOrder=2;
 lights.instanceMatrix.setUsage(T.DynamicDrawUsage);
 // Air ribbons taper from the rear axle and follow the driver's actual line.
 const count=16,pts=Array.from({length:count},()=>new T.Vector3());
 const streak=use(new T.BufferGeometry()),xyz=new T.BufferAttribute(new Float32Array(count*12),3);
 xyz.setUsage(T.DynamicDrawUsage);streak.setAttribute('position',xyz);
 const indices=[],alpha=[];
 for(let i=0;i<count;i++)for(let k=0;k<2;k++){
   const a=4*i+k*2,f=(1-i/count)**1.7;
   if(i<count-1)indices.push(a,a+1,a+4,a+1,a+5,a+4);
   alpha.push(1,1,1,f,1,1,1,f*.07);
 }
 streak.setIndex(indices);streak.setAttribute('color',new T.Float32BufferAttribute(alpha,4));
 const mat=use(new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,toneMapped:false}));
 const tail=add(new T.Mesh(streak,mat));tail.frustumCulled=false;tail.visible=false;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let age=0,oldTick=-100;
 const temp=new T.Vector3();
 function update(s,cars,fp){
   const active=s.phase==='racing',draft=s.draftBoost>0;
   const vivid=draft||s.landBoost||s.nitro||s.rocket||s.mini||s.chevBoost;
   const tint=draft?'#67f6ff':s.mini?'#ffc044':s.landBoost?'#bbff55':'#71c9ff';
   lights.count=0;projected.count=0;
   for(let i=0;i<cars.length&&lights.count<6;i++){
     const k=cars[i];if(!k.visible||k.position.y>1.3)continue;
     const hot=!i&&vivid,brake=!i&&s.braking&&!hot,yaw=k.rotation.y;
     const shadowShift=night?.43:1.1;
     obj.rotation.set(0,yaw,0);
     obj.position.set(k.position.x+shadowShift,.031,k.position.z+shadowShift*.67);
     obj.scale.set(4.45,1,5.28);obj.updateMatrix();
     projected.setMatrixAt(projected.count++,obj.matrix);
     obj.position.set(k.position.x-.95*Math.sin(yaw),.038,k.position.z-.95*Math.cos(yaw));
     obj.scale.set(brake?2.7:3.4,1,hot?6.8:brake?4.2:3.2);obj.updateMatrix();
     const j=lights.count++;
     lights.setMatrixAt(j,obj.matrix);lights.setColorAt(j,color.set(hot?tint:brake?'#ff1614':'#ff6940').multiplyScalar((hot?.57:brake?.68:night?.17:.054)*Math.max(0,1-k.position.y)));
   }
   projected.instanceMatrix.needsUpdate=true;
   lights.instanceMatrix.needsUpdate=true;if(lights.instanceColor)lights.instanceColor.needsUpdate=true;
   const kart=cars[0],visible=active&&kart&&!fp&&!motion.matches&&vivid&&s.speed>48;
   if(!visible||oldTick>s.tick||oldTick<s.tick-10)age=0;
   if(visible&&s.tick!==oldTick){
     if(!age)for(const v of pts)v.copy(kart.position);
     const len=Math.min(6,Math.max(1,s.tick-oldTick));
     for(let j=count-1;j>=len;j--)pts[j].copy(pts[j-len]);
     for(let j=0;j<len;j++)pts[j].lerpVectors(kart.position,pts[len],j/len);
     age=Math.min(count,age+len);
     const yaw=kart.rotation.y;
     for(let j=0;j<count;j++){
       const v=pts[Math.min(j,age-1)];
       temp.subVectors(pts[Math.max(0,j-1)],pts[Math.min(count-1,j+1)]);
       const step=Math.hypot(temp.x,temp.z);
       const dx=step>.01?temp.x/step:Math.sin(yaw),dz=step>.01?temp.z/step:Math.cos(yaw);
       for(let k=0;k<4;k++){
         const lane=(k<2?-1:1)*(.60+(k%2?.29:0)*(1-j/count)+j*.025);
         xyz.setXYZ(4*j+k,v.x-dz*lane-1.27*dx,Math.max(.18,v.y+.32+.08*(k%2)),v.z+dx*lane-1.27*dz);
       }
     }
     xyz.needsUpdate=true;mat.color.set(tint);mat.opacity=Math.min(.9,age*.22);
   }
   oldTick=s.tick;tail.visible=!!(visible&&age>1);
 }
 return {update,illuminate,nSigns:fixtures.length};
}
