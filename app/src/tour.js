import {cloudPanel} from './cloud.js';
import {driverCard,recordDay} from './rewards.js';
import {savedProfile,setupProfile,flag,portrait} from './racer-profile.js';
import {routePoint} from './route.js';
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const driverKey='sd-tour.v1.';
export function installTour(api){
 const nav=document.createElement('nav');nav.id='tourNav';nav.setAttribute('aria-label','Racer tools');
 nav.innerHTML='<button id="sdProfile"><b id="sdLevel">LV 1</b> PROFILE</button><button id="sdBoard">RANKINGS</button>';
 const rooms=$('onlineBtn');
 rooms.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8M18 15q4 1 4 6"/></svg><span>MULTIPLAYER<small>GLOBAL PVP · START OR JOIN A ROOM</small></span>';
 nav.prepend(rooms);
 $('hubTools').querySelector('.hubTitle').after(nav);
 nav.setAttribute('aria-label','Multiplayer');
 $('sound').before($('sdProfile'));
 const panel=document.createElement('dialog');panel.id='tourPanel';
 panel.innerHTML=`<div class="tourHead"><strong>STREET DEALER</strong><button id="tourClose" aria-label="Close">×</button></div>
 <h2 id="tourTitle"></h2><div id="tourProfile"></div>
 <section id="tourRank">
 <div class="tourTabs"><button id="tourWeekly">THIS WEEK</button><button id="tourEver">ALL TIME</button></div>
 <select id="tourSelect" aria-label="Choose ranking"><option value="-1">World championship</option></select>
 <div id="tourRows" aria-live="polite"></div><p id="tourExplain"></p>
 </section>`;
 document.body.appendChild(panel);
 panel.onkeydown=e=>e.stopPropagation();
 $('tourClose').onclick=()=>panel.close();
 const key=()=>driverKey+(window.__identity?.get()?.id||'local');
 function read(){
  let p;try{p=JSON.parse(api.storage.get(key()))}catch{}
  return p&&Number.isFinite(p.xp)&&p.uses?p:{xp:0,races:0,wins:0,podiums:0,uses:{}};
 }
 function level(p){return 1+Math.floor(p.xp/500)}
 function refresh(){$('sdLevel').textContent='LV '+level(read())}
 function reward(rank,driver){
  const p=read(),xp=100+25*(6-rank)+(rank===1?25:0);
  recordDay(p);p.xp+=xp;p.races++;if(rank===1)p.wins++;if(rank<=3)p.podiums++;
  p.uses[driver]=(p.uses[driver]||0)+1;
  api.storage.set(key(),JSON.stringify(p));refresh();return xp;
 }
 const show=profile=>{
  $('tourTitle').textContent=profile?'RACER PROFILE':'GLOBAL RANKINGS';
  $('tourRank').hidden=profile;$('tourProfile').hidden=!profile;
  if(!panel.open)panel.showModal();panel.scrollTop=0;
 };
 const edit=setupProfile(api,()=> $('sdProfile').onclick());
 $('sdProfile').onclick=()=>{
  show(true);
  const p=read(),fav=Object.keys(p.uses).sort((a,b)=>p.uses[b]-p.uses[a])[0];
  const r=api.racers[fav??api.pick()],s=api.stars(),profile=savedProfile(),face=api.racers[profile?.avatar]||r;
  $('tourProfile').innerHTML=`
    <div class="driverID"><img id="sdAvatar" alt=""><div><small id="tourTier"></small><b id="tourNick"></b><span id="tourFav"></span></div></div>
    <button type="button" id="editRacer">EDIT PROFILE</button>
    <div class="tourXP"><strong>LEVEL ${level(p)}</strong><span>${p.xp%500} / 500 XP</span></div><progress max="500" value="${p.xp%500}"></progress>
    <div class="tourStats">${[[p.races,'FINISHES'],[p.wins,'WINS'],[p.podiums,'PODIUMS'],[s.stars,'STARS'],[s.gold,'GOLD STARS'],[p.xp,'TOTAL XP']].map(([v,k])=>'<div><b>'+v+'</b><small>'+k+'</small></div>').join('')}</div>
    <h3>CIRCUIT TROPHIES · ${s.trophies.length}/${api.tracks.length}</h3>
    <div class="tourCups"></div><p>Win a solo race on a circuit to earn its trophy. XP and race counts sync with your cloud save. Each finish earns 100 XP, plus 25 for each place above sixth and another 25 for winning.</p>`;
  $('sdAvatar').style.backgroundColor='#fff';$('sdAvatar').alt=face.name;$('sdAvatar').src=face.card||face.image;$('tourTier').textContent=s.rank;
  $('editRacer').onclick=edit;cloudPanel($('editRacer'));
  $('tourNick').textContent=(profile?.country?flag(profile.country)+' ':'')+(profile?.nick||window.__identity?.get()?.nick||'PLAYER');
  $('tourFav').textContent=(fav===undefined?'Selected · ':'Favorite · ')+r.name;
  driverCard(p,api,key());
  for(const [i,t] of api.tracks.entries()){
   const b=document.createElement('button'),won=s.trophies.includes(i);
   b.className=won?'won':'';b.title=t.name;b.setAttribute('aria-label',t.name+(won?' won':' locked'));
   b.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2h12v2h5c0 6-2 9-7 9a7 7 0 0 1-3 2v4h5v3H6v-3h5v-4a7 7 0 0 1-3-2C3 13 1 10 1 4h5zm0 4H3c.3 3 1.4 4.5 4 5zm12 0-1 5c2.6-.5 3.7-2 4-5z"/></svg>'+String(i+1).padStart(2,'0');
   b.onclick=()=>{panel.querySelector('#tourProfile h3').textContent=t.name+' · '+(won?'Trophy earned':'Win to unlock')};
   panel.querySelector('.tourCups').append(b);
  }
 };
 api.tracks.forEach((t,i)=>$('tourSelect').add(new Option(t.name,String(i))));
 let period='week',request=0;
 async function board(){
  const current=++request,course=$('tourSelect').value,global=course==='-1',weekly=period==='week';
  $('tourWeekly').setAttribute('aria-pressed',String(weekly));$('tourEver').setAttribute('aria-pressed',String(!weekly));
  const list=$('tourRows');list.textContent='Loading verified results…';
  $('tourExplain').textContent=(global?'Each circuit awards 100 points for first, 99 for second and so on, down to 1. ':'Best three-lap time per driver. ')+'Verified solo races only. Top 50.'+(weekly?' Resets Monday at 00:00 UTC.':'');
  try{
   const res=await fetch('/api/laps/world?track='+course+'&period='+period,{cache:'no-store'});
   if(!res.ok)throw Error();
   const d=await res.json();if(current!==request)return;
   list.replaceChildren();
   if(!d.board.length)list.textContent='No times yet. Complete a solo race to set the pace.';
   for(const row of d.board){
    const line=document.createElement('div');line.className='tourRow';
    for(const text of [String(row.place).padStart(2,'0'),row.nick||'Player',global?row.pts+' PTS':Number(row.seconds).toFixed(2)+' s']){
     const span=document.createElement('span');span.textContent=text;line.append(span);
    }
    const nick=line.children[1];
    if(row.country)nick.prepend(flag(row.country)+' ');
    const img=portrait(api.racers,row.avatar);
    if(img)nick.prepend(img);
    list.append(line);
   }
  }catch{if(current===request){list.textContent='Rankings unavailable. ';const retry=document.createElement('button');retry.textContent='RETRY';retry.onclick=board;list.append(retry)}}
 }
 $('sdBoard').onclick=()=>{show(false);board()};
 $('tourWeekly').onclick=()=>{period='week';board()};$('tourEver').onclick=()=>{period='all';board()};$('tourSelect').onchange=board;
 refresh();setTimeout(refresh,3000);
 const view=$('driverCanvas').parentElement;
 const strip=document.createElement('div');strip.id='tourSwipe';
 strip.innerHTML='<button aria-label="Previous driver">❮</button><span>SWIPE TO SWITCH · DRAG TO ROTATE</span><button aria-label="Next driver">❯</button>';
 view.after(strip);
 function cycle(dir){
  for(let j=1;j<api.racers.length;j++){
   const n=(api.pick()+j*dir+api.racers.length)%api.racers.length;
   if(api.open(n)){api.select(n);api.spin();
    const row=$('drivers'),card=row.querySelector('[data-driver="'+n+'"]');
    if(card)row.scrollTo({left:row.scrollLeft+card.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-card.clientWidth)/2,behavior:reduce.matches?'instant':'smooth'});
    return}
  }
  strip.querySelector('span').textContent='Earn stars to unlock the next driver';
 }
 strip.firstChild.onclick=()=>cycle(-1);strip.lastChild.onclick=()=>cycle(1);
 for(const el of [strip]){
  let down=null;
  el.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;down={x:e.clientX,y:e.clientY,t:e.timeStamp};el.setPointerCapture(e.pointerId)});
  el.addEventListener('pointerup',e=>{
   if(!down)return;
   const dx=e.clientX-down.x,dy=e.clientY-down.y,dt=e.timeStamp-down.t;down=null;
   if(Math.abs(dx)>48&&Math.abs(dx)>1.4*Math.abs(dy)&&(el===strip||dt<375))cycle(dx<0?1:-1);
  });
  el.addEventListener('pointercancel',()=>down=null);
 }
 const loader=new Image();loader.src=api.racers[api.pick()].card||api.racers[api.pick()].image;
 // Draw the real course spline, with a three-kart preview in track order.
 const c=$('courseMap'),ctx=c.getContext('2d');
 const routeCard=c.parentElement,hero=$('courseHero'),compact=matchMedia('(max-width:760px)');
 const moveRoute=()=>{if(compact.matches)$('heroDescription').before(routeCard);else hero.append(routeCard)};
 moveRoute();compact.addEventListener('change',moveRoute);
 let last=-1,pts=[],visible=true,stamp=0;
 if(window.IntersectionObserver)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting}).observe(c);
 function preview(now){
  requestAnimationFrame(preview);
  if(document.hidden||!visible||$('menu').hidden||panel.open||now-stamp<50)return;
  stamp=now;
  const track=api.track();
  if(last!==track){
   last=track;pts=Array.from({length:200},(_,i)=>routePoint(api.config[track].route,i/200));
   const x=pts.map(p=>p.x),z=pts.map(p=>p.z),x0=Math.min(...x),x1=Math.max(...x),z0=Math.min(...z),z1=Math.max(...z),scale=Math.min(258/(x1-x0),160/(z1-z0));
   pts=pts.map(p=>[150+(p.x-(x0+x1)/2)*scale,105+(p.z-(z0+z1)/2)*scale]);
  }else if(reduce.matches)return;
  ctx.clearRect(0,0,300,210);ctx.lineJoin='round';ctx.beginPath();for(const p of pts)ctx.lineTo(...p);ctx.closePath();
  for(const [width,color] of [[19,'#030811'],[10,'#ffffff'],[6,api.accents[track]]]){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
  const head=Math.floor(now/42)%200;
  for(const [i,color,size] of [[0,'white',6],[(head+175)%200,'#ff62ad',9],[(head+189)%200,'#45eaff',9],[head,'#ccff43',13]]){
   ctx.beginPath();ctx.arc(...pts[i],size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#0a1525';ctx.stroke();
  }
 }
 requestAnimationFrame(preview);
 return {reward,refresh,read};
}
