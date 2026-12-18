import {itemOdds,DRAFT_TICKS,PASS_TICKS,DRIFT_TIERS,DRIFT_FRAMES} from './logic.js';
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const weights=itemOdds(1,1);
const parcel='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"><path d="M2 5.5 10 1l8 4.5v9L10 19l-8-4.5zM2 5.5l8 4.6 8-4.6M10 10v9M6 3l8 4.7"/></svg>';
export function installRaceUI({itemIcon,beep}){
 const slot=$('slot0'),hud=$('hud'),gates=$('gateRail'),call=$('callout'),returnTag=$('returnTag');
 gates.innerHTML=('<span>'+parcel+'</span>').repeat(3);
 const reel=document.createElement('div');reel.id='reel';reel.setAttribute('aria-hidden','true');slot.append(reel);
 for(const [n,kind] of ['green','star','shield','nitro','banana','shell','shock','oil'].entries()){
  const img=new Image();img.src=itemIcon(kind);img.alt='';img.style.transform='rotateX('+n*45+'deg) translateZ(42px)';reel.append(img);
 }
 const guide=$('driveFeedback');
 let wasBoost=false,previousTier=0,flags=-1,deliveries=0,gateTime=0;
 const sides=$('sideSignals').children;
 function proximity(s){
   let next=0;
   if(s.phase==='racing')for(let i=0;i<s.rivals.length;i++){
     const lane=s.rivalLane?.[i]-s.lane;
     const gap=((s.rivals[i]-s.distance+6600)%1200)-600;
     if(!Number.isFinite(lane)||Math.abs(lane)<.75||Math.abs(lane)>8||gap>1.6||gap< -10)continue;
     const side=lane<0?0:1;
     next|=1<<side;if(gap> -3)next|=4<<side;
   }
   if(next===flags)return;
   flags=next;
   for(let i=0;i<2;i++){
     sides[i].hidden=!(next&(1<<i));sides[i].classList.toggle('near',!!(next&(4<<i)));
   }
 }
 function raceFeedback(s){
   proximity(s);
   const boost=s.draftBoost>0,slide=s.drift>=9;
   const current=slide?(s.driftTier||0):0;
   if(current>previousTier){
     beep([0,590,785,1175][current],.075,'sine',.034);
     if(!reduced.matches)guide.animate?.([{filter:'brightness(1.9)'},{filter:'brightness(1)'}],{duration:200});
   }
   previousTier=current;
   guide.classList.toggle('maxSlide',current===3&&!boost);
   if(boost&&!wasBoost){
     beep(740,.10,'sine',.045);beep(1109,.15,'triangle',.055,.075);
   }
   wasBoost=boost;
   guide.hidden=s.phase!=='racing'||!(boost||s.draft>=6||slide||s.mini);
   if(guide.hidden)return;
   const tier=s.driftTier||0;
   let text,ink,ratio;
   if(boost){text='PASS BOOST';ink='#bfff57';ratio=s.draftBoost/PASS_TICKS}
   else if(s.draft>=6&&current===0){text='SLIPSTREAM';ink='#6cf1ff';ratio=s.draft/DRAFT_TICKS}
   else if(slide){
     text=tier===3?'RELEASE NOW  ·  MAX':tier?'RELEASE  ·  '+tier+'/3':'DRIFT';
     ink=['#a2dfff','#5adfff','#ffbc45','#ff79de'][tier];
     ratio=Math.min(1,s.drift/DRIFT_TIERS[2]);
   }else{text='DRIFT BOOST';ink='#ffd15a';ratio=s.mini/DRIFT_FRAMES[Math.max(0,(s.miniTier||1)-1)]}
   if(guide.children[1].textContent!==text){
     guide.children[1].textContent=text;guide.style.setProperty('--hue',ink);
   }
   guide.lastElementChild.style.transform='scaleX('+ratio+')';
 }
 let prev=0,seen=new Set(),lastD=0,reverse=0,final=false,lastPass=0,previousLap=-1,since=0;
 function cue(text,type){
  call.textContent=text;call.dataset.kind=type;call.classList.remove('play');void call.offsetWidth;call.classList.add('play');
 }
 function reset(){
  deliveries=0;gateTime=0;hud.classList.remove('reportGate');
  guide.hidden=true;wasBoost=false;flags=-1;previousTier=0;proximity({phase:'ready'});
  prev=lastD=reverse=lastPass=since=0;final=false;previousLap=-1;seen.clear();
  call.classList.remove('play');returnTag.hidden=true;slot.removeAttribute('data-grade');
  for(const g of gates.children)g.className='';
 }
 function update(s,now,rolling,active){
  if(s.deliveries>deliveries)gateTime=now+1600;
  deliveries=s.deliveries||0;
  hud.classList.toggle('reportGate',now<gateTime);
  raceFeedback(s);
  const lap=Math.min(2,Math.floor(s.distance/1200)),local=s.distance-lap*1200;
  if(s.lastGate>=0)seen.add(s.lastGate);
  if(s.phase==='racing'){
   if(lap===2&&!final){
    final=true;cue('FINAL LAP','lap');[523,659,784,1047].forEach((f,i)=>beep(f,.14,'triangle',.075,i*.088));
   }else if(s.tick>65&&prev>s.position&&now-lastPass>950&&lap===previousLap&&!(final&&local<155)){
    const gained=prev-s.position;
    cue('+'+gained+' POSITION'+(gained===1?'':'S'),'pass');lastPass=now;
   }
   previousLap=lap;prev=s.position;
   reverse=s.distance<lastD-.12?reverse+(lastD-s.distance):0;lastD=s.distance;
   if(s.offroad||reverse>3){
    if(!since)since=now;
    const back=reverse>3,right=s.lane<0;
    returnTag.hidden=now-since<150;
    returnTag.textContent=back?'↶  WRONG WAY':right?'BACK TO TRACK  ❯❯':'❮❮  BACK TO TRACK';
   }else{since=0;returnTag.hidden=true}
  }
  for(let i=0;i<3;i++){
   const g=gates.children[i],hit=seen.has(lap*3+i),next=local<=220+i*400;
   const cls=hit?'hit':!next?'miss':local>=i*400?'next':'';
   if(g.className!==cls)g.className=cls;
  }
  const grade=active?(weights[active]<=4?'epic':weights[active]<=8?'rare':'standard'):'empty';
  if(slot.dataset.grade!==grade)slot.dataset.grade=grade;
  slot.classList.toggle('armed',!!s.item&&!rolling&&!s.fireCd);
  slot.classList.toggle('reeling',rolling&&!reduced.matches);
  if(!active)slot.classList.remove('pop');
  const boost=Math.max(0,Math.min(100,s.turbo||0));
  $('powerLine').setAttribute('stroke-dasharray',boost+' 100');
  hud.classList.toggle('fullBoost',!!s.boosting);
 }
 return {update,reset};
}
