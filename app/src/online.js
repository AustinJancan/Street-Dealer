import {club} from './club.js';
import {savedProfile,flag,portrait} from './racer-profile.js';
// Private room UI and transport. No nickname or session token in invite URLs.
export function privateRace(api){
 const $=id=>document.getElementById(id);
 const panel=document.createElement('dialog');
 panel.id='netPanel';
 panel.innerHTML=`
 <div class="netHead"><b id="netKind">STREET DEALER &nbsp; / &nbsp; ONLINE</b><button id="netClose" aria-label="Leave room">×</button></div>
 <h2 id="netTitle">MULTIPLAYER</h2>
 <div id="netEntry">
  <p id="netPick"></p>
  <div class="netDivider">GLOBAL PVP</div>
  <button class="go" id="netQuick">QUICK RACE</button>
  <p>Race anyone · Random circuit · Automatic start with 2–4 players. Use a random name or opt in through Profile.</p>
  <div class="netDivider">PRIVATE ROOM</div>
  <label>NAME · EDIT IN PROFILE<input readonly id="netName" maxlength="16" autocomplete="off" placeholder="Name"></label>
  <button class="go" id="netCreate">START A ROOM</button>
  <div class="netJoin"><input id="netCode" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="ROOM CODE" aria-label="Six character room code"><button id="netJoin">JOIN</button></div>
  <p>3 laps · 6 karts · AI fills open seats. The host picks the private track.</p>
 </div>
 <div id="netRoom" hidden>
  <div id="netInvite"><strong id="netKey"></strong><button id="netCopy">COPY INVITE</button></div>
  <div id="netPulse"><span id="netSlots"></span><output id="netPing"></output></div>
  <div class="sdStage" id="netStage"  hidden></div><div id="netRows"></div>
  <button class="go" id="voteAgain" hidden>REMATCH</button><button class="go" id="netStart">START RACE</button>
  <p id="netHint"></p>
  <div id="searchChoice" hidden><button class="go" id="keepLooking">KEEP SEARCHING</button><button class="go" id="raceCPU">RACE AI INSTEAD</button></div>
 </div>
 <p id="netMsg" role="status"></p><button id="netExit">BACK TO GARAGE</button>`;
 document.body.appendChild(panel);
 const badge=document.createElement('button');badge.id='netBadge';badge.hidden=true;document.body.appendChild(badge);
 const alpha='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const bytes=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)));
 let room=null,prev='',lastHtml='',raceId=0;
 const setMsg=text=>$('netMsg').textContent=text;
 const show=()=>{if(!panel.open)panel.showModal()};
 const invite=new URLSearchParams(location.search).get('room')?.toUpperCase();
 const refreshClub=club(panel,api,join,()=>room);
 function entry(){
   $('netKind').textContent='STREET DEALER  /  ONLINE';
   $('netTitle').textContent='MULTIPLAYER';
   $('netExit').textContent='BACK TO GARAGE';
   $('netEntry').hidden=false;$('netRoom').hidden=true;
   const opt=api.pick();$('netPick').textContent=opt.name+'  /  '+api.track(opt.track);
   $('netName').value=savedProfile()?.nick||"Guest";
   if(invite&&/^[A-Z2-9]{6}$/.test(invite))$('netCode').value=invite;
   setMsg('');show();refreshClub();
 }
 function leave(reason=''){
   api.hideStage();const r=room;room=null;raceId++;lastHtml='';badge.hidden=true;panel.close();
   if(r){
     clearInterval(r.clock);clearTimeout(r.timer);r.ws?.close();
     fetch(r.url,{method:'POST',body:JSON.stringify({key:r.key,op:'leave'}),keepalive:true}).catch(()=>{});
     api.reset(r.original);
   }
   if(reason){entry();setMsg(reason)}
 }
 window.addEventListener('pagehide',()=>{if(room)leave()});
 $('onlineBtn').onclick=entry;
 $('netClose').onclick=$('netExit').onclick=()=>leave();
 panel.oncancel=e=>{e.preventDefault();leave()};
 panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&e.target===$('netCode'))join(false)});
 $('netCopy').onclick=async()=>{
   if(!room)return;
   const url=location.origin+'/?room='+room.code;
   try{await navigator.clipboard.writeText(url);setMsg('Invite copied. Send it to your friends.')}
   catch{setMsg(url)}
 };
 function quickRace(){
   if(room)return;
   if(!panel.open)entry();
   join(false,true);
 }
 $('voteAgain').onclick=()=>{
  if(!room?.quick||room.data?.phase!=='results')return;
  room.op=room.data.voted?'cancelVote':'voteAgain';
  $('voteAgain').disabled=true;
 };
 const choice=$('searchChoice');
 function searchClock(r){
   const alone=r.quick&&r.data?.phase==='lobby'&&r.data.seats.length===1;
   if(!alone){r.until=0;choice.hidden=true;return}
   if(!r.until){r.until=performance.now()+20000;clearInterval(r.clock);r.clock=setInterval(()=>{if(room!==r||!r.until){clearInterval(r.clock);return}searchClock(r)},200)}
   const seconds=Math.max(0,Math.ceil((r.until-performance.now())/1000));
   choice.hidden=seconds>0;
   $('netHint').textContent=seconds?'Searching for players · '+seconds+'s left':'Still searching. Keep waiting or switch to a solo race.';
 }
 $('keepLooking').onclick=()=>{if(room){room.until=0;searchClock(room)}};
 $('raceCPU').onclick=()=>{
   if(!room?.quick||room.data?.phase!=='lobby'||room.data.seats.length!==1)return;
   leave();$('start').click();
 };
 $('netQuick').onclick=quickRace;
 $('netCreate').onclick=()=>join(true);$('netJoin').onclick=()=>join(false);
 $('netStart').onclick=()=>{if(room?.quick){const ranked=room.ranked;leave();entry();join(false,true,ranked);return}if(room)room.op=room.data?.phase==='results'?'rematch':'start'};
 function quit(){
   if(!room)return;
   if(panel.open)return;
   if(badge.textContent==='LEAVE RACE?'){leave();return}
   badge.textContent='LEAVE RACE?';room.confirm=Date.now()+2800;
 }
 badge.onclick=quit;
 function join(create,quick=false,ranked=false,table=null){
   if(room)return;
   const code=quick?'quick':create?bytes(6).map(n=>alpha[n%32]).join(''):$('netCode').value.trim().toUpperCase();
   if(!quick&&!/^[A-Z2-9]{6}$/.test(code)){setMsg('Enter a six-character room code.');return}
   const opt=api.pick();
   const profile=savedProfile(), custom=profile&&(!quick||profile.share);
   prev=$('netName').value.trim()||opt.name;
   if(custom){
     opt.avatar=profile.avatar;opt.country=profile.country;
     if(quick)opt.publicNick=profile.nick;
   }
   const r=room={ranked,quick,code,url:'/api/grid/'+code,original:opt.track,key:bytes(16).map(v=>v.toString(16).padStart(2,'0')).join(''),
    op:quick?'quick':create?'create':'join',opt:{...opt,ranked,table,name:quick?'':prev},last:Date.now(),fire:0,controls:{},prepared:false,started:false};
   api.prime();$('netEntry').hidden=true;$('netRoom').hidden=true;
   if(quick){
     $('netKind').textContent=ranked?'GLOBAL PVP  /  RANKED':'GLOBAL PVP  /  CASUAL';
     $('netTitle').textContent='FINDING RACERS';
     $('netExit').textContent='CANCEL SEARCH';
   }
   setMsg(quick?'Matching 2–4 real players on a random circuit…':'Connecting…');
   let connected=false;
   const fallback=()=>{if(room!==r||r.http)return;r.http=true;r.ws?.close();clearTimeout(r.timer);r.busy=false;loop(r)};
   try{
    const ws=r.ws=new WebSocket(location.origin.replace(/^http/,'ws')+r.url);
    ws.onopen=()=>{if(r.http||room!==r)return;connected=true;loop(r)};
    ws.onmessage=e=>{if(!r.http&&room===r)receive(r,JSON.parse(e.data))};
    ws.onerror=ws.onclose=fallback;
    setTimeout(()=>{if(!connected)fallback()},2200);
   }catch{fallback()}
 }
 function loop(r){
   if(room!==r||r.busy)return;
   const loading=r.data?.phase==='grid'||(r.data?.phase==='lobby'&&!r.data.seats[r.data.index].ready);
   if(Date.now()-r.last>(loading?55000:15000)){leave('Connection lost. Rejoin from the garage.');return}
   r.busy=true;r.sent=Date.now();
   const body=JSON.stringify({...r.opt,...r.controls,token:["create","join","quick"].includes(r.op)?window.__identity?.code():undefined,key:r.key,op:r.op||'poll',fire:r.fire,back:r.back});
   r.pending=r.op;
   if(!r.http&&r.ws?.readyState===1){
     r.ws.send(body);
     r.timer=setTimeout(()=>{r.ws.close()},3000);return;
   }
   fetch(r.url,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(4500)})
    .then(res=>res.json()).then(d=>receive(r,d)).catch(()=>{r.busy=false;r.timer=setTimeout(()=>loop(r),450)});
 }
 function receive(r,d){
   if(room!==r)return;
   clearTimeout(r.timer);r.busy=false;
   if(d.error||!d.seats){leave(d.error||'Unable to connect to this room.');return}
   if(r.pending===r.op)r.op='';
   if(!r.data)setMsg('');
   r.last=Date.now();
   const sample=Math.max(1,r.last-r.sent);
   r.rtt=r.rtt?(.75*r.rtt+.25*sample):sample;
   r.latency=Math.min(240,(r.last-r.sent)/2);
   r.data=d;
   if(d.phase!=='lobby'||!r.quick)choice.hidden=true;
   const mine=d.seats[d.index];
   r.peers=d.seats.filter((_,n)=>n!==d.index);
   if(d.phase==='lobby'||d.phase==='results'||mine.time){
     if(r.started){api.stop();r.started=false;badge.hidden=true;raceId++}
     const lobby=d.phase==='lobby';
     if(!lobby){r.prepared=false;r.fire=0;r.controls={};}
     show();$('netEntry').hidden=true;$('netRoom').hidden=false;$('netInvite').hidden=!lobby||r.quick;
     $('netTitle').textContent=lobby?api.track(d.track):d.phase==='results'?'RACE RESULTS':'FINISH LINE';
     $('clubInvite').hidden=!lobby||r.quick;
     if(!lobby||r.quick)$('clubSend').hidden=true;
     $('netKey').textContent=r.code;
     const rows=d.seats.slice().sort((a,b)=>lobby?0:a.rank-b.rank).map((s,j)=>
       '<div><b>'+(j+1)+'</b><span data-face="'+(Number.isInteger(s.avatar)?s.avatar:-1)+'">'+flag(s.country)+' '+s.name+(s===mine?' · YOU':'')+'</span><small>'+
       (lobby?(s.ready?'READY':'LOADING'):s.time?(s.time/60).toFixed(2)+' s':d.phase==='results'?'DNF':'RACING')+'</small></div>').join('');
     if(lastHtml!==rows){
       $('netRows').innerHTML=rows;lastHtml=rows;
       for(const cell of $('netRows').querySelectorAll('[data-face]')){
         const img=portrait(api.racers,Number(cell.dataset.face));
         if(img)cell.prepend(img);
       }
     }
     const go=$('netStart');go.hidden=!d.host||(!lobby&&d.phase!=='results');
     go.disabled=lobby&&(d.seats.length<2||!d.seats.every(s=>s.ready));
     go.textContent=lobby?'START RACE':'REMATCH';
     $('netHint').textContent=lobby?(d.seats.length+'/4 friends · '+(6-d.seats.length)+' AI · '+(d.host?'Share your code to race.':'Waiting for the host.')):d.phase!=='results'?'Waiting for the other drivers…':d.host?'Private results · No career stars':'Waiting for a rematch.';
     if(r.quick){
       $('netExit').textContent=lobby?'CANCEL SEARCH':'BACK TO GARAGE';
       go.hidden=d.phase!=='results';
       go.textContent='FIND ANOTHER RACE';
       const n=d.seats.length;
       const info=n<2?'Looking for another racer…':d.autoAt?'Starting in '+Math.max(1,Math.ceil((d.autoAt-d.now)/1000))+'s':'Loading racers…';
       $('netHint').textContent=lobby?info+' · '+n+'/4 real players · AI fills empty seats.':d.phase==='results'?(r.ranked?'Ranked · View points in Rooms → Ladder':'Quick Race · No career stars'):'Waiting for the other drivers…';
     }
     const vote=$('voteAgain'),ping=$('netPing'),slots=$('netSlots');
     vote.hidden=!(r.quick&&d.phase==='results'&&d.eligible>=2);
     if(!vote.hidden){
       vote.disabled=false;vote.setAttribute('aria-pressed',String(d.voted));
       vote.textContent=(d.voted?'CANCEL VOTE':'REMATCH')+'  ·  '+d.votes+'/'+d.eligible;
       $('netHint').textContent='Same track and racers when everyone votes.';
     }
     $('netPulse').hidden=!lobby;
     if(lobby){
       const link=r.rtt<120?'GOOD':r.rtt<240?'FAIR':'SLOW';
       ping.textContent=link[0]+link.slice(1).toLowerCase()+' connection';
       searchClock(r);
       ping.title='Time for a message to reach the race server and return. Lower is better.';
       ping.dataset.link=link;
       const key=d.seats.map(s=>s.ready?'1':'0').join('');
       if(slots.dataset.key!==key){
         slots.dataset.key=key;slots.setAttribute('aria-label',d.seats.length+' of 4 human players');
         slots.innerHTML=Array.from({length:4},(_,i)=>'<i class="'+(d.seats[i]?.ready?'ready':d.seats[i]?'loading':'empty')+'">'+(i+1)+'</i>').join('');
       }
       if(d.repeat)$('netHint').textContent='REMATCH · '+$('netHint').textContent;
     }
     api.lineup(r,d);
     if(lobby&&!r.prepared){
       r.prepared=true;
       api.prepare(d.track,d.seats).then(()=>{if(room===r)r.op='ready'}).catch(()=>{if(room===r)leave('Could not load the 3D track. Try reloading.')});
     }
   }else{
     if(!r.started){
       api.hideStage();r.started=true;panel.close();badge.hidden=false;
       api.start(r);
     }
     if(Date.now()>(r.confirm||0))badge.textContent=r.quick?'● QUICK RACE  ×':'● LIVE · '+r.code+'  ×';
     if(d.phase==='race')api.sync(r);
   }
   const interval=d.phase==='race'&&!mine.time?(r.http?95:54):d.phase==='grid'?180:520;
   r.timer=setTimeout(()=>loop(r),Math.max(8,interval-(Date.now()-r.sent)));
 }
 if(invite)setTimeout(entry,350);
 return {quickRace,get room(){return room},get active(){return !!room?.started},quit,
  controls(a){if(room)room.controls=a},
  fire(back){if(room){room.back=back;room.fire++}},
  countdown(cb){
   const r=room,id=++raceId;let n=0;
   const next=()=>{if(id!==raceId||room!==r||!r.started)return;
    const eta=r.data.start-r.data.now-r.latency-(Date.now()-r.last);
    if(eta<=(3-n)*850){cb(n++);if(n>4)return}
    setTimeout(next,30);
   };next();
  }};
}
