import * as T from 'three';
const key='sd-league-v1';
function load(){
 let a={};try{a=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const day=Math.floor(Date.now()/86400000),week=Math.floor((day+3)/7),month=new Date().toISOString().slice(0,7);
 if(a.day!==day)Object.assign(a,{day,daily:0});
 if(a.week!==week)Object.assign(a,{week,weekly:0});
 if(a.month!==month)Object.assign(a,{month,best:{}});
 return {drivers:{},boxes:{},streak:0,record:0,gear:{},...a}
}
function save(a){try{localStorage.setItem(key,JSON.stringify(a));window.dispatchEvent(new Event('sd-save'))}catch{}}
const pts=a=>Object.values(a.best).reduce((n,v)=>n+v,0);
export function awardRace(i,t,s){
 const a=load(),p=s.position,notes=[];
 const old=a.drivers[i]||0;
 a.drivers[i]=old+(p===1?3:p<=3?2:1);

 if(s.parcel&&!a.boxes[t]){a.boxes[t]=1;notes.push('Package '+Object.keys(a.boxes).length+'/20')}
 const before=pts(a);
 a.best[t]=Math.max(a.best[t]||0,[0,10,7,5,3,2,1][p]||0);
 if(before<120&&pts(a)>=120){a.champ=(a.champ||0)+1;notes.push('Monthly champion')}
 if(!a.daily&&(a.day%2?s.tricks:p<=3)){a.daily=1;a.drivers[i]+=2;notes.push('Daily +2 mastery')}
 if(a.weekly<5&&(a.week%2?p<=3:s.eventClear>=2)&&++a.weekly===5){a.drivers[i]+=5;notes.push('Weekly +5 mastery')}
 if(old<10&&a.drivers[i]>=10)notes.push('Pro suit · Garage');
 save(a);return notes
}
export function awardOnline(me,seats){
 if(!me.time||seats.filter(v=>!v.bot).length<2)return;
 const a=load();a.streak=me.rank===1?a.streak+1:0;a.record=Math.max(a.record,a.streak);save(a)
}
export function rewards(i,node,refresh){
 const a=load(),n=a.drivers[i]||0,b=Object.keys(a.boxes).length;
 const stats=[['Mastery · wins +3 / podium +2 / finish +1',n+' pts'],['Daily · '+(a.day%2?'Land a trick':'Finish top 3')+' (+2)',a.daily?'✓':'0/1'],['Weekly · '+(a.week%2?'Podiums':'Dodge twice in one race')+' (+5)',a.weekly+'/5'],['Hidden packages · one per track',b+'/20'],['Online wins in a row',a.streak+' · best '+a.record],[a.month+' · best result per track',pts(a)+'/120'],['Championships won',a.champ||0]];
 node.innerHTML=stats.map(([k,v])=>'<div class="bayRecord">'+k+'<b>'+v+'</b></div>').join('')+'<p>Win all four races in a cup to unlock its paint. Collect 3 packages for violet exhaust. Earn 10 mastery with this driver for a striped race suit.</p>';
 for(const [k,title,ok] of [['suit','Pro suit',n>=10],['pipe','Violet exhaust',b>=3]]){
  const id=i+k,btn=document.createElement('button');btn.disabled=!ok;
  btn.textContent=title+' · '+(!ok?'Locked':a.gear[id]?'On':'Off');
  btn.onclick=()=>{a.gear[id]=!a.gear[id];save(a);refresh()};node.append(btn)
 }
}
export function dress(rig,i){
 const a=load();
 if(a.gear[i+'pipe'])rig.userData.pipe=new T.Color(0xc036ff);
 if(!a.gear[i+'suit'])return;
 const d=rig.getObjectByProperty('isMesh',true);
 if(!d)return;
 let root;rig.traverse(o=>{if(o.userData.isDriver)root=o});if(!root)return;
 const bounds=new T.Box3().setFromObject(root),height=bounds.max.y-bounds.min.y;
 root.traverse(o=>{
  if(!o.isMesh||!height)return;
  const modify=src=>{
   const m=src.clone(),row=new T.Vector4().fromArray([1,5,9,13].map(j=>o.matrixWorld.elements[j]/height));row.w-=bounds.min.y/height;
   m.onBeforeCompile=sh=>{
    sh.uniforms.suitRow={value:row};
    sh.vertexShader='varying float suitY;uniform vec4 suitRow;'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsuitY=dot(vec4(position,1.),suitRow);');
    sh.fragmentShader='varying float suitY;'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(suitY>.18&&suitY<.45)diffuseColor.rgb=mix(diffuseColor.rgb,abs(suitY-.36)<.022?vec3(.7,1.,.02):vec3(.055,.03,.26),.72);')
   };return m
  };o.material=Array.isArray(o.material)?o.material.map(modify):modify(o.material)
 })
}
