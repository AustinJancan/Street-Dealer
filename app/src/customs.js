import {cups} from './rewards.js';
const prizes=['Glacier flash','Pier sunset','Midnight gold','Solar flare','Zero signal'];
const paintPalette=[['#06397c','#66fcff'],['#941158','#ffb46b'],['#0d1644','#ffca50'],['#390c66','#ff593e'],['#07121f','#13eaff']];
import * as T from 'three';
export const pulse={value:0};
const options={
 paint:[['Original',0],['Lagoon',0,'#00ebff'],['Cherry',0,'#ff2548'],['Orchid',2,'#be64ff'],['Voltage',6,'#bdff00'],['Camo',0,'camo'],['Cheetah',0,'cheetah'],['Arctic camo',3,'arctic'],['Tiger stripe',5,'tiger']],
 rims:[['Stock',0],['Chrome',1,'#e8faff'],['Gold',4,'#ffaf25'],['Plasma',9,'#32fbff'],['Copper mesh',0,'#ff6433']],
 tires:[['Stock',0],['Whitewall',2,'#fff9e0'],['Redline',5,'#ff2338'],['Neon',10,'#caff11'],['Track slick',0,'#ffcd22']]
};
options.paint.push(...prizes.map((label,i)=>[label,0,'chapter'+i,i+1]));
const cupList=[cups[1],cups[2],cups[3],cups[4],cups[0]];
export function unlocked(cup){
 if(!cup)return true;
 try{
  const results=JSON.parse(localStorage.getItem('sd-career.v1'))?.stars||{};
  if(cupList[cup-1][1].every(i=>results[i]?.place))return true;
  return Number(JSON.parse(localStorage.getItem('sd-story-v1'))?.next||0)>=4*cup
 }catch{return false}
}
const key=i=>'sd-customs-v1-'+i;
function read(i){try{return JSON.parse(localStorage.getItem(key(i)))||{}}catch{return {}}}
export function garageKit(i,stars,refresh){
 const panel=document.getElementById('sdKit'),config=read(i);
 panel.innerHTML='<summary>KART CUSTOMS <span>'+stars+' ★</span></summary>';
 for(const [slot,list] of Object.entries(options)){
   const row=document.createElement('label');row.textContent=slot;
   const select=document.createElement('select');
   list.forEach(([name,need,paint,cup],n)=>{
     const option=new Option(name+(cup?' · '+cupList[cup-1][0]:need>stars?' · '+need+' ★':''),n);
     option.disabled=need>stars||!unlocked(cup);select.add(option);
   });
   select.value=list[config[slot]]?.[1]<=stars?config[slot]:0;
   select.onchange=()=>{
     config[slot]=Number(select.value);
     try{localStorage.setItem(key(i),JSON.stringify(config));window.dispatchEvent(new Event("sd-save"))}catch{}
     refresh();
   };
   row.append(select);panel.append(row);
 }
 panel.insertAdjacentHTML('beforeend','<small>'+ (i===11?'Rims and tires style the saucer rings. ':'')+'Earn stars to unlock styles. No stars spent. Original uses your career paint.</small>');
}
// In kart coordinates: rear and front axle (z, height, radius), inner sidewall.
const fits=[
 [0,.24,.25,1.08,.22,.22,.35],[0,.21,.23,1.12,.19,.20,.34],
 [0,.23,.24,1.05,.21,.21,.35],[0,.22,.24,1.13,.20,.21,.36],
 [0,.24,.26,1.01,.21,.23,.37],[0,.29,.30,1.03,.27,.28,.38],
 [0,.28,.29,1.16,.25,.26,.4],[0,.28,.3,1.09,.255,.27,.39],
 [.06,.21,.23,1.23,.2,.22,.42],[.05,.17,.2,1.4,.16,.2,.38],
 [.07,.32,.33,1.49,.32,.33,.51],null,
 [.16,.24,.25,1.25,.24,.26,.39],[.34,.25,.24,1.29,.25,.24,.3],
 [.43,.19,.19,1.27,.19,.19,.29]
];
const wraps=new Map();
export function paintSample(index){
 const style=options.paint[index]?.[2];
 if(!style)return null;
 if(style.startsWith('#'))return style;
 return tile(style).image;
}
function tile(style){
 if(wraps.has(style))return wraps.get(style);
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d');
 let seed=739;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const colors=style==='arctic'?['#e5f9ff','#6783ad','#263853','#98ccde']:['#aeb560','#556633','#21281f','#928152'];
 g.fillStyle=style==='cheetah'?'#ffb333':style==='tiger'?'#ff6515':colors[0];g.fillRect(0,0,512,512);
 if(style.startsWith('chapter')){
   const n=Number(style.slice(-1)),[base,hi]=paintPalette[n];
   g.fillStyle=base;g.fillRect(0,0,512,512);g.fillStyle=hi;
   for(let x=-512;x<1024;x+=128){
     g.beginPath();g.moveTo(x,0);g.lineTo(x+18+6*n,0);g.lineTo(x+146,256);g.lineTo(x+18+6*n,512);g.lineTo(x,512);g.lineTo(x+82,256);g.fill()
   }
   g.fillStyle='#ffffffbb';g.fillRect(0,226,512,5);g.fillRect(0,238,512,2)
 }else for(let i=0;i<100;i++){
  const x=(i%10+rand()*.65)*51.2,y=(Math.floor(i/10)+rand()*.65)*51.2;
  const rotation=rand()*6.28,r=12+rand()*10;
  const shape=Array.from({length:14},(_,n)=>[Math.cos(n*.449)*(35+rand()*57),Math.sin(n*.449)*(14+rand()*24)]);
  for(const dx of [-512,0,512])for(const dy of [-512,0,512]){
   g.save();g.translate(x+dx,y+dy);g.rotate(style==='tiger'?-.45:rotation);
   if(style==='cheetah'){
    g.fillStyle='#170e0a';g.beginPath();g.ellipse(0,0,r,r*.78,0,0,7);g.fill();
    if(i%3){g.fillStyle='#a84d13';g.beginPath();g.ellipse(2,1,r*.53,r*.41,.4,0,7);g.fill()}
   }else if(style==='tiger'){
    g.fillStyle='#140e0f';g.beginPath();g.moveTo(-6,-65);g.bezierCurveTo(30,0,1,15,4,79);g.lineTo(-12,14);g.fill();
   }else{
    g.fillStyle=colors[i%4];g.beginPath();for(const [u,v] of shape)g.lineTo(u,v);g.closePath();g.fill();
   }
   g.restore()
  }
 }
 const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;wraps.set(style,tex);return tex
}
export function styleKart(body,i,stars,stockOnly=false){
 const saved=stockOnly?{}:read(i),pick=k=>{const o=options[k][saved[k]];return o&&stars>=o[1]&&unlocked(o[3])?o[2]:null};
 const paint=pick('paint'),rim=pick('rims'),tire=pick('tires');
 // Keep the factory accents on the non-standard chassis.
 const roadWheels=Number(i)<8;
 if(!paint&&!rim&&!tire&&!roadWheels)return;
 const turn={value:0},light={value:new T.Color(1,1,1)};
 const pattern=paint&&!paint.startsWith('#'),fit=fits[i];
 const rgb=x=>'vec3('+new T.Color(x).toArray().map(v=>v.toFixed(5)).join(',')+')';
 const axle=fit?new T.Vector4(fit[0],fit[1],fit[2],fit[6]):null;
 let code=`vec3 kp=${i>=13?'vec3(kPos.z,kPos.y+.52,.8-kPos.x)':'kPos'};
 float lit=dot(diffuseColor.rgb,vec3(.29,.6,.11));
 float radiusK=3.;float angleK=0.;bool wheelK=false;bool sideK=false;`;
 if(fit){
  code+=`vec2 rear=(kp.zy-sdRear.xy)/sdRear.z;
  vec2 front=(kp.zy-sdFront.xy)/sdFront.z;
  vec2 hub=dot(rear,rear)<dot(front,front)?rear:front;
  radiusK=length(hub);wheelK=abs(kp.x)>sdRear.w-.12 && radiusK<1.04;
  sideK=wheelK&&abs(kp.x)>sdRear.w;
  if(sideK)angleK=atan(hub.y,hub.x+.00001);`;
 }else code+='radiusK=length(kp.xz-vec2(0.,.774));wheelK=radiusK>.74;sideK=wheelK;angleK=atan(kp.x,kp.z);';
 if(roadWheels){
   // Measure the wheel in its own axle plane. Distance drives the tread and spokes
   // on single-mesh karts, and derivatives soften grooves at racing speed.
   code+=`
   float sdRubber=0.;
   // Tread lies just outboard of the original inner sidewall.
   wheelK=abs(kp.x)>(sdRear.w-.035) && radiusK<1.26;
   if(wheelK){
     float sdX=abs(kp.x);
     float sdAngle=atan(hub.y,hub.x+.00001)-sdTurn;
     float sdFace=abs(normalize(cross(dFdx(kp),dFdy(kp))+vec3(.00001)).x);
     float sdBand=abs(sdX-(sdRear.w+.135));
     float sdRibs=abs(sdBand-.054);
     float sdSlot=1.-smoothstep(.005,.015,sdRibs);
     float sdWear=sin(sdAngle*19.+sdBand*31.);
     float sdTread=(1.-smoothstep(.04,.52,abs(sdWear)))*(.93-.58*smoothstep(.2,1.2,fwidth(sdWear)));
     float sdSide=smoothstep(.54,.85,sdFace);
     sdRubber=max(sdSide*smoothstep(.56,.7,radiusK),1.-sdSide);
     vec3 sdTire=vec3(.032,.036,.049)*(.93+min(.54,lit));
     sdTire*=1.-(1.-sdSide)*(.47*sdSlot+.35*sdTread);
     float sdLine=1.-smoothstep(.011,.033,abs(radiusK-.825));
     sdTire+=sdSide*sdLine*vec3(.11,.13,.14);
     float sdSpoke=smoothstep(.5,.89,cos(sdAngle*7.+radiusK));
     float sdHub=1.-smoothstep(.105,.165,radiusK);
     float sdLip=smoothstep(.47,.55,radiusK);
     vec3 sdRimMetal=mix(vec3(.016,.02,.038),vec3(.39,.49,.62),max(sdLip,max(sdHub,sdSpoke)));
     diffuseColor.rgb=mix(sdRimMetal,sdTire,sdRubber);
   }`;
 }
 if(roadWheels&&!paint&&!stockOnly)code+=`
   if(!wheelK){
     // Center stripe with a contrasting pinline on the factory paint.
     float sdMask=1.-smoothstep(.08,.13,abs(kp.x));
     float sdPin=1.-smoothstep(.008,.016,abs(abs(kp.x)-.137));
     float sdTop=smoothstep(.17,.30,kp.y);
     vec3 sdInk=mix(vec3(.018,.026,.063),vec3(.91,.97,1.),sdPin);
     diffuseColor.rgb=mix(diffuseColor.rgb,sdInk*(.65+lit*.45),max(sdMask,sdPin)*sdTop*.87);
   }`;
 if(paint)code+=`vec3 planeK=abs(cross(dFdx(kp),dFdy(kp)));
 vec2 uvK=planeK.y>=max(planeK.x,planeK.z)?kp.xz:(planeK.x>planeK.z?kp.zy:kp.xy);
 if(!wheelK${Number(i)===8?' && !(kp.y>.34 && lit<.043)':''}){
 vec3 coat=${pattern?'texture2D(sdWrap,uvK*1.04).rgb':rgb(paint)};
 diffuseColor.rgb=coat*(.49+.58*sqrt(min(lit,1.)))+diffuseColor.rgb*.048;}`;
 if(paint?.startsWith('chapter'))code+='if(!wheelK)diffuseColor.rgb+=.26*pow(max(0.,cos(kp.z*5.+kp.x*3.-pulse)),16.)*vec3(.42,.9,1.);';
 if(rim)code+=`if(sideK && radiusK<${fit?'.66':'.91'}){
 float spoke=abs(cos(angleK*${[0,3,4,5,7][saved.rims]}.0+radiusK*1.7));
 float edge=max(1.-smoothstep(.155,.18,radiusK),smoothstep(.51,.56,radiusK));
 diffuseColor.rgb=${rgb(rim)}*(.17+max(edge,smoothstep(.69,.75,spoke))*.88+lit*.45);
 }`;
 if(tire)code+=`if(wheelK && radiusK>=${fit?'.66':'.91'}){
 float band=1.-smoothstep(${saved.tires===1?'.113,.127':'.064,.083'},abs(radiusK-${fit?'.807':'.978'}));
 float marks=step(.15,cos(angleK*32.))*smoothstep(.917,.94,radiusK);
 diffuseColor.rgb=mix(vec3(.014+lit*.09),${rgb(tire)},max(band,marks*.78));
 }`;
 body.updateMatrixWorld(true);
 const inv=body.matrixWorld.clone().invert();
 body.traverse(o=>{
  if(!o.isMesh)return;
  const local=inv.clone().multiply(o.matrixWorld);
  for(const m of [o.material].flat()){
   const prev=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
   m.customProgramCacheKey=()=>key+'wrap5-'+[roadWheels?'wheeled':i,stockOnly].join('-')+'-'+[paint,rim,tire].join('/');
   m.onBeforeCompile=(shader,renderer)=>{
    prev(shader,renderer);if(fit){
      shader.uniforms.sdRear={value:axle};
      shader.uniforms.sdFront={value:new T.Vector3(...fit.slice(3,6))};
    }
    shader.uniforms.sdTurn=turn;shader.uniforms.sdCourseLight=light;shader.uniforms.pulse=pulse;shader.uniforms.kitSpace={value:local};
    if(pattern)shader.uniforms.sdWrap={value:tile(paint)};
    shader.vertexShader='uniform mat4 kitSpace; varying vec3 kPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nkPos=(kitSpace*vec4(position,1.)).xyz;');
    shader.fragmentShader='uniform vec4 sdRear; uniform vec3 sdFront; uniform float sdTurn; uniform vec3 sdCourseLight; uniform float pulse; varying vec3 kPos;'+(pattern?'uniform sampler2D sdWrap;':'')+'\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+code);
    if(roadWheels){
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.91,sdRubber);')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.01,sdRubber);')
        .replace('#include <opaque_fragment>','outgoingLight*=sdCourseLight*(1.-.30*sdRubber);\n#include <opaque_fragment>');
    }
   };
   m.needsUpdate=true;
  }
 })
 if(roadWheels)return {turn,light,radius:Math.max(.36,fit[2]*1.85)};
}
