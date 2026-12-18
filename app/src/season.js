import {script,chapters,stages,covers,leads,titles,prizes,colors,memories,discoveries,endings,teaser} from './screenplay.js';
import {stage} from './cinema-stage.js';
const $=id=>document.getElementById(id);
const num=n=>String(n).padStart(2,'0');
const art=i=>i===9?'/assets/story/takes/fk-0.webp':'/assets/story/'+(i===15?'actor':'seat')+i+'.webp';
const bg=i=>'/assets/courses/'+covers[i]+'.jpg';
const key='sd-story-v1';
export function installSeason(tracks,start,back,api){
 const names=[...api.names,'Ghost 00'];
 const save={next:0,tapes:{}};
 let voice=true,stop,spoken=false;
 try{Object.assign(save,JSON.parse(localStorage.getItem(key)));voice=localStorage.getItem('sd-dialogue')!=='off'}catch{}
 $('bayNav').insertAdjacentHTML('afterend','<button id="storyGo"></button>');
 document.body.insertAdjacentHTML('beforeend','<dialog id="season" aria-label="The Golden Package"></dialog>');
 const box=$('season');
 $('shareResult').before(Object.assign(document.createElement('button'),{id:'storyNext',hidden:true}));
 function paint(){$('storyGo').textContent='◆  STORY MODE  ·  '+(save.end||save.next+'/20')+'  ›'}
 function write(){localStorage.setItem(key,JSON.stringify(save));dispatchEvent(new Event('sd-save'));paint();api.refresh()}
 function silence(){if(spoken){window.speechSynthesis?.cancel();spoken=false}api.duck(1)}
 function clear(){if(stop)stop();stop=null;silence()}
 function close(){clear();box.close()}
 function page(html,mode='hub'){
  clear();box.className=mode;box.innerHTML=html;if(!box.open)box.showModal();box.scrollTop=0;
  if($('sClose'))$('sClose').onclick=close;
 }
 box.addEventListener('cancel',clear);
 const exit='<button id="sClose" aria-label="Close">×</button>';
 function speak(id,line){
   silence();
   if(!voice||!api.sound()||!window.speechSynthesis||navigator.userActivation?.hasBeenActive===false)return;
   try{
    const speech=new SpeechSynthesisUtterance(line),list=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en'));
    const preferred=['en-GB','en-US','en-AU','en-GB','en-US','en-IE','en-US','en-AU','en-GB','en-US','en-GB','en-IN','en-CA','en-GB','en-AU','en-US'][id];
    const matches=list.filter(v=>v.lang.replace('_','-')===preferred);
    const voices=matches.length?matches:list;
    speech.lang='en-US';if(voices.length){speech.voice=voices[id%voices.length];speech.lang=speech.voice.lang}
    speech.rate=[1.06,1.12,.99,.9,1.08,.98,.94,1.14,1.02,.93,.85,1.01,.88,1.09,1.04,.79][id]*(line.includes('…')?.94:1);
    speech.pitch=[1.06,1.22,1,.91,1.16,1.09,.84,1.2,1.13,.82,.74,1.05,.71,.94,1.24,.58][id];
    speech.volume=.94;speech.onend=speech.onerror=()=>{if(spoken===speech){spoken=false;api.duck(1)}};
    spoken=speech;api.duck(.28);speechSynthesis.speak(speech)
   }catch{silence()}
 }
 const talk=i=>script[i].map(([id,line],j)=>({i,j,id,line,kind:i%4===3&&j===2?'boss':'story'}));
 const tape=c=>({i:c*4+3,kind:'tape',id:memories[c][0],line:memories[c][1]});
 const loot=c=>({i:c*4+3,kind:'loot',id:null,line:discoveries[c]});
 const end=choice=>[...endings[choice].map(([id,line])=>({i:19,kind:'ending',choice,id,line})),{i:7,kind:'post',id:null,line:teaser}];
 const reels=script.flatMap((_,i)=>[...talk(i),...i%4===3?[loot(i>>2),tape(i>>2)]:[]]).concat(end('Liberator'),end('Keeper'));
 function play(pages,n,done,cta,review=false){
  const {i,kind,id,line,choice}=pages[n],c=i>>2,boss=kind==='boss',parcel=id===null,post=kind==='post',memory=kind==='tape';
  const shade=post?'#ce82ff':parcel?'#ffcf53':id===15?'#47edff':colors[c][1];
  const label=boss?(i===19?'FINAL BOSS':'RIVAL  /  '+num(c+1)):memory?'LOST TAPE  /  '+num(c+1):parcel?post?'AFTER CREDITS':'PACKAGE  /  '+num(c+1):choice||chapters[c];
  const hero=parcel?post?'RETURN TO SENDER':prizes[c]:names[id];
  const finale=kind==='ending'&&id===0;
  const take=memory?'n':choice==='Keeper'?'p':choice==='Liberator'?'j':i===0?(pages[n].j===0?'k':'l'):['n','j','p','k','l','o','r'][i%7];
  const keyframe=k=>'/assets/story/takes/'+(id===9?'f'+take:'act'+id)+'-'+k+'.webp';
  const motion=!parcel&&!boss&&!finale&&id!==15;
  const shot=motion?keyframe(0):art(id);
  const prev=pages[n-1],other=kind==='story'&&prev?.i===i&&prev.id!==id?prev.id:null;
  const strip=memory?'<aside class="lost"><b>REC &nbsp; ● &nbsp; 00:00:0'+(c+1)+'</b><span>'+['A pocket full of quarters','The left glove','Roll call at sunrise','A lullaby on channel zero','Six seconds under ice'][c]+'</span></aside>':
    other!=null?'<aside class="linkup"><img alt="" src="'+art(other)+'"><b>'+names[other]+'</b></aside>':'';
  page('<div class="filmFrame" style="--tint:'+shade+';--back:url('+bg(i)+')">'+
   '<div class="filmSky"></div><div class="filmRay"></div>'+
   (!parcel?'<img class="role" src="'+shot+'" alt="'+hero+'">':'<div class="parcelIcon">◆</div>')+
   ((boss||parcel||finale)?'<canvas id="filmStage"></canvas>':'')+
   strip+'<div class="grain"></div><header><b>'+tracks[finale?15:stages[i]].name+'</b><button id="exitFilm">'+(review?'GALLERY':'SKIP »')+'</button></header>'+
   '<div class="filmCopy"><small>'+label+'</small><h2>'+hero+'</h2><p>'+line+'</p>'+
   (parcel?'<strong>'+(post?'SEASON TWO':review?'CHAPTER REWARD':c===4?'PAINT + GHOST 00 UNLOCKED':'NEW PAINT · KART CUSTOMS')+'</strong>':'')+
   '<footer><button id="prevFilm" aria-label="Previous frame">‹</button><button id="sVoice"></button><span>'+num(n+1)+' / '+num(pages.length)+'</span><button id="nextFilm">'+(n+1===pages.length?cta:'NEXT ›')+'</button></footer></div></div>','film '+kind+(choice?' '+choice:'')+(finale?' lastShot':'')+(id===15?' signal':id===9?' foreign':''));
  if(boss||parcel||finale)stop=stage($('filmStage'),finale?null:id,api,shade,finale?choice:kind,c);
  if(motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const el=box.querySelector('.role'),poses=[0,1,2].map(k=>{const img=new Image();img.src=keyframe(k);return img});
    let timer,dead=false;
    stop=()=>{dead=true;clearTimeout(timer)};
    const pattern=[0,1,0,2,0],wait=[640,210,340,530,2300];
    function act(j){if(dead)return;el.src=poses[pattern[j]].src;timer=setTimeout(()=>act((j+1)%5),wait[j]+id*5)}
    Promise.all(poses.map(x=>x.decode())).then(()=>act(0)).catch(()=>{})
  }
  const update=()=>{$('sVoice').textContent=!window.speechSynthesis?'TEXT':voice&&api.sound()?'VOICE ON':'VOICE OFF'};
  update();$('sVoice').disabled=!window.speechSynthesis;
  $('sVoice').onclick=()=>{if(!api.sound()){api.enable();voice=true}else voice=!voice;localStorage.setItem('sd-dialogue',voice?'on':'off');update();speak(id??0,line)};
  const advance=()=>n+1===pages.length?done():play(pages,n+1,done,cta,review);
  $('prevFilm').disabled=!n;$('prevFilm').onclick=()=>play(pages,n-1,done,cta,review);
  $('exitFilm').onclick=done;$('nextFilm').onclick=advance;
  box.querySelector('.filmFrame').onclick=e=>{if(!e.target.closest('button,footer,header'))advance()};
  if(navigator.userActivation?.hasBeenActive)api.cue(boss||parcel);
  speak(id??0,line)
 }
 function cast(){
   page(exit+'<small>THE GOLDEN PACKAGE</small><h2>THE CAST</h2><p>Pick a driver to hear their first line.</p><div id="castGrid"></div><button id="goStory">BACK TO REEL</button>','library');
   names.forEach((name,id)=>{
     const b=document.createElement('button');b.innerHTML='<img src="'+art(id)+'" alt=""><b>'+name+'</b>';
     b.onclick=()=>play(reels,reels.findIndex(x=>x.id===id),cast,'CAST',true);
     $('castGrid').append(b)
   });
   $('goStory').onclick=gallery
 }
 function gallery(){
  page(exit+'<small>SEASON 01   /   SPOILERS</small><h2>STORY REEL</h2><p>Preview all '+reels.length+' frames. Your save stays untouched.</p><button id="watch">PLAY FROM START  ›</button><button id="seeCast">VIEW ALL 16 DRIVERS</button><div id="chapGrid"></div>','library');
  const view=k=>play(reels,k,gallery,'DONE',true);
  $('watch').onclick=()=>view(0);$('seeCast').onclick=cast;
  const grid=$('chapGrid');
  chapters.forEach((title,c)=>{
    const el=document.createElement('section');
    el.innerHTML='<small>0'+(c+1)+' / '+title+'</small><button class="reveal" style="background-image:linear-gradient(90deg,#03091e 12%,#07092955),url('+bg(c*4+3)+')"><img src="'+art(leads[c])+'" alt=""><b>'+names[leads[c]]+'</b><em>BOSS INTRO  ›</em></button>';
    el.querySelector('button').onclick=()=>view(c*14+11);
    for(let j=0;j<6;j++){
      const btn=document.createElement('button');btn.textContent=j<4?num(c*4+j+1)+'  '+titles[c*4+j]:j===4?'◆ Package':'▶ Lost tape';
      btn.onclick=()=>view(c*14+(j<4?j*3:j+8));el.append(btn)
    }
    grid.append(el)
  });
  grid.insertAdjacentHTML('beforeend','<section><small>THE TWO ENDINGS</small><button id="freeCut">Liberator</button><button id="keepCut">Keeper</button><button id="tease">After credits</button></section><button id="goStory">STORY MODE ›</button>');
  $('freeCut').onclick=()=>view(70);$('keepCut').onclick=()=>view(74);$('tease').onclick=()=>view(77);$('goStory').onclick=open;
 }
 function hub(html){
  page(exit+'<small>SEASON 01</small><h2>THE GOLDEN PACKAGE</h2><div id="sPage">'+html+'</div><button id="sLibrary">▶ STORY REEL · ALL SCENES</button>');
  $('sLibrary').onclick=gallery;
 }
 function show(n){
   const hint=['Jinx weaves across the track. Pass as she changes direction.','Foreign knows the sandbar. Watch the tide before following him.','Rook guards the middle. Feint before passing.','Zed lines up the boost pads. Take the inside line.','Ghost pushes late. Save a boost for the final stretch.'];
   const i=n,c=i>>2,boss=i%4===3,goal=boss?'Beat '+names[leads[c]]:['Finish the race','Finish top 4','Finish top 3'][i%4];
   hub('<div class="brief" style="background-image:linear-gradient(0deg,#07101c,transparent),url('+bg(i)+')"><small>0'+(c+1)+' / '+chapters[c]+'</small><h3>'+titles[i]+'</h3></div><p>'+tracks[stages[i]].name+' · '+goal+'</p>'+(boss?'<p class="rivalHint">'+hint[c]+'</p>':'')+'<small>MISSION '+num(i+1)+' / 20   ·   TAPES '+Object.keys(save.tapes).length+'/5</small><p>'+(save.tapes[c]?'<button id="tape">▶ Replay chapter tape</button>':'Take a shortcut to find this chapter’s tape.')+'</p><div><button id="sPrev">‹</button> <button id="sRun">PLAY MISSION</button> <button id="sNext">›</button></div>');
   if($('tape'))$('tape').onclick=()=>play([tape(c)],0,()=>show(i),'BACK');
   $('sPrev').disabled=!i;$('sNext').disabled=i>=Math.min(19,save.next);
   $('sPrev').onclick=()=>show(i-1);$('sNext').onclick=()=>show(i+1);
   $('sRun').onclick=()=>{api.prime();play(talk(i),0,()=>{close();start({i,track:stages[i],boss:boss?leads[c]:null,name:names[leads[c]]})},'RACE ›')};
 }
 function open(){
  if(save.next!==20)return show(save.next);
  hub('<h3>Midnight · Los Angeles</h3><p>'+(save.end?'Your ending · '+save.end:'Ghost hands you the key. Broadcast the memories, or protect them until the drivers return?')+'</p><div id="decision"></div><button id="again">REPLAY MISSIONS</button><button id="rideZero">RACE AS GHOST 00 ›</button>');
  for(const choice of ['Liberator','Keeper']){
    if(save.end&&save.end!==choice)continue;
    const b=document.createElement('button');b.textContent=save.end?'PLAY ENDING':choice==='Keeper'?'GUARD THE BOX':'FREE THE DRIVERS';
    b.onclick=()=>{save.end=choice;write();play(end(choice),0,open,'FINISH')};$('decision').append(b)
  }
  $('again').onclick=()=>show(19);$('rideZero').onclick=()=>{close();start({ghost:true,boss:null,track:api.track()})}
 }
 paint();$('storyGo').onclick=open;
 const query=new URLSearchParams(location.search);
 if(query.get('cinema')==='cast')cast();
 else if(query.get('cinema')==='1'){
   const n=Number(query.get('frame'))-1;
   if(Number.isInteger(n)&&reels[n])play(reels,n,gallery,'DONE',true);else gallery()
 }
 return (e,s)=>{
  if(e.ghost)return;
  const won=e.boss!==null?(s.finishDistance??s.distance)>=s.rivals[4]:s.position<=[6,4,3][e.i%4];
  const c=e.i>>2,found=s.cutTicks>0&&!save.tapes[c];
  if(found)save.tapes[c]=true;
  if(won)save.next=Math.max(save.next,e.i+1);
  write();const b=$('storyNext');b.hidden=false;b.textContent=(found?'TAPE FOUND · ':'')+(won?'MISSION CLEAR · CONTINUE ›':'RETRY MISSION ›');
  b.onclick=()=>{
    back();
    const frames=[...found?[tape(c)]:[],...won&&e.boss!==null?[loot(c)]:[]];
    const resume=()=>won?open():show(e.i);
    if(frames.length)play(frames,0,resume,'CONTINUE');else resume()
  }
 }
}
