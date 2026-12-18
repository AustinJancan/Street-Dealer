import {request} from './cloud.js';
const $=id=>document.getElementById(id);
export function club(panel,api,join,room){
 const host=document.createElement('section');host.id='club';
 host.innerHTML='<div id="clubLive">Checking public races…</div><div class="clubModes"><button id="clubRank">RANKED</button></div><div class="clubModes"><button id="clubRooms">PUBLIC</button><button id="clubCrew">FRIENDS</button><button id="clubBoard">LADDER</button></div><div id="clubList"></div>';
 $('netQuick').before(host);host.querySelector('.clubModes').prepend($('netQuick'));
 $('netQuick').textContent='QUICK RACE';
 $('netQuick').parentElement.parentElement.nextElementSibling.textContent='Quick Race matches you with other players. Ranked requires a public profile.';
 $('netInvite').insertAdjacentHTML('afterend','<button id="clubInvite" hidden>INVITE FRIENDS</button><div id="clubSend" hidden></div>');
 const list=$('clubList'),send=$('clubSend');
 const btn=(title,fn)=>{const b=document.createElement('button');b.textContent=title;b.onclick=fn;return b};
 const line=(target,text)=>{const el=document.createElement('div');el.className='clubRow';const label=document.createElement('span');label.textContent=text;el.append(label);target.append(el);return el};
 let mode='',seq=0,clock;
 async function browse(){
  clearTimeout(clock);
  if(!panel.open||room())return;
  try{
   const res=await fetch('/api/grid/quick',{method:'POST',body:JSON.stringify({op:'browse'}),signal:AbortSignal.timeout(6500)});
   const data=await res.json();if(!Array.isArray(data.rooms))throw Error();
   $('clubLive').textContent=data.players+' public racers online · '+data.rooms.length+' open lobbies';
   if(mode==='rooms'){
    list.replaceChildren();
    if(!data.rooms.length)line(list,'No open lobbies. Start one with Casual or Ranked.');
    for(const r of data.rooms)line(list,api.track(r.track)+' · '+(r.ranked?'Ranked':'Casual')+' · '+r.n+'/4').append(btn('JOIN',()=>join(false,true,r.ranked,r.id)))
   }
  }catch{$('clubLive').textContent='Live count unavailable'}
  clearTimeout(clock);if(panel.open&&!room())clock=setTimeout(browse,9000)
 }
 async function friends(target,op='crew',name=''){
  const code=room()?.code,rev=++seq;
  target.textContent='Connecting…';
  try{
   const {crew}=await request(op,{name,code});if(seq!==rev)return;
   target.replaceChildren();
   if(target===send){
    if(op==='invite')line(target,'Invite sent · valid for 5 minutes');
    const mutual=crew.filter(f=>f.sent&&f.incoming);
    if(!mutual.length)line(target,'Add friends in Rooms, or copy the invite link.');
    for(const f of mutual)line(target,f.nick).append(btn('INVITE',()=>friends(send,'invite',f.nick)));
    return
   }
   const input=document.createElement('input');input.maxLength=16;input.placeholder='Racer username';input.setAttribute('aria-label','Friend username');
   const form=line(list,'');form.firstChild.replaceWith(input);
   form.append(btn('ADD',()=>{if(input.value.trim())friends(target,'add',input.value.trim())}),btn('↻',()=>friends(target)));
   if(!crew.length)line(target,'Enter a name. Both racers must accept before inviting.');
   for(const f of crew){
    const row=line(target,f.nick+(f.sent&&!f.incoming?' · pending':''));
    if(!f.sent)row.append(btn('ACCEPT',()=>friends(list,'add',f.nick)));
    if(f.code)row.append(btn('JOIN',()=>{$('netCode').value=f.code;join(false)}));
    row.append(btn('×',()=>{if(confirm('Remove '+f.nick+'?'))friends(list,'remove',f.nick)}))
   }
  }catch(e){if(rev===seq)target.textContent=e.message}
 }
 $('clubInvite').onclick=()=>{send.hidden=!send.hidden;if(!send.hidden)friends(send)};
 function tab(value){
  mode=mode===value?'':value;seq++;list.replaceChildren();
  for(const [id,m] of [['clubRooms','rooms'],['clubCrew','crew'],['clubBoard','board']])$(id).setAttribute('aria-pressed',String(mode===m))
 }
 $('clubRooms').onclick=()=>{tab('rooms');browse()};
 $('clubCrew').onclick=()=>{tab('crew');if(mode)friends(list)};
 $('clubRank').onclick=()=>join(false,true,true);
 $('clubBoard').onclick=async()=>{
  tab('board');if(!mode)return;
  try{
   const {me,board}=await request('ladder');if(mode!=='board')return;
   line(list,'You · '+(me?.pts||0)+' pts. Ranked human finishers earn 10 / 6 / 3 / 1 points in order.');
   board.forEach((r,i)=>line(list,(i+1)+'  '+r.nick+' · '+r.pts+' pts · '+r.wins+' wins'))
  }catch(e){list.textContent=e.message}
 };
 return ()=>{tab('');send.hidden=true;browse()}
}
