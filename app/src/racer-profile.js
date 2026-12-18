const $=id=>document.getElementById(id);
const countries='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
export const flag=c=>countries.includes(c)?String.fromCodePoint(...Array.from(c,x=>127397+x.charCodeAt(0))):'';
export function portrait(racers,i){
 const r=racers[i];if(!r)return null;
 const img=new Image();img.src=r.card||r.image;img.alt=r.name;img.className='sdFace';return img;
}
const identity=()=>window.__identity;
const key=id=>'sd-pass.v1.'+id;
let generation=0;
export function savedProfile(){
 const id=identity()?.get().id;
 if(id)try{return JSON.parse(localStorage.getItem(key(id)))||null}catch{}
 return null;
}
async function sync(data){
 const id=identity()?.get().id, token=identity()?.code();
 if(!id||!token)throw Error('Connecting to your racer account. Try again in a moment.');
 const seq=++generation;
 const res=await fetch('/api/laps/profile',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,...data})});
 if(res.status===429)throw Error('You can change your username once every 30 days.');
 if(res.status===409)throw Error('This nickname is taken. Pick another one.');
 if(!res.ok)throw Error('Could not save. Check your connection and retry.');
 const {profile}=await res.json();
 if(id!==identity()?.get().id||seq!==generation)return;
 if(profile){
  identity().setNick(profile.nick||'PLAYER');
  try{localStorage.setItem(key(id),JSON.stringify(profile))}catch{}
  window.dispatchEvent(new Event('sd-profile'));
 }
}
export function setupProfile(api,open){
 const dialog=$('tourPanel');
 let editing=false;
 const read=()=>sync({op:'get'}).catch(()=>{});
 window.addEventListener('sd-identity',read);
 if(identity()?.get().id)read();
 window.addEventListener('sd-profile',()=>{
   if(!editing&&dialog.open&&!$('tourProfile').hidden)open();
 });
 dialog.addEventListener('close',()=>{editing=false});
 function edit(){
  const saved=savedProfile();
  let avatar=saved?.avatar??api.pick();
  editing=true;
  $('tourTitle').textContent='EDIT PROFILE';
  const area=$('tourProfile');
  area.innerHTML=`<form id="sdEdit">
    <div class="sdPreview"><div id="sdPhoto"></div><div><small>DRIVER ID</small><b id="sdAlias"></b><span id="sdNation"></span></div></div>
    <div class="sdLabels"><label>Username<input id="sdHandle" type="text" maxlength="16" minlength="3" autocomplete="off" placeholder="Racer name" required></label>
    <label>Flag<span class="sdPicker"><select id="sdCountry"><option value="">No flag</option></select><span id="sdChosen" aria-hidden="true"></span></span></label></div>
    <div style="font-size:13px;color:#c4ff55;padding:5px 0" id="sdCheck" role="status"></div>
    <fieldset><legend>Choose an avatar</legend><div id="sdPortraits"></div></fieldset>
    <label class="sdOpt"><input id="sdOpt" type="checkbox">Show my profile in Global PvP</label>
    <p>Your name, avatar and flag appear in private rooms and on global rankings. Turn off Global PvP sharing for a random public race name.</p>
    <details style="font-size:14px;padding:8px 0"><summary>Account recovery</summary>
    <p>Save your private recovery code somewhere safe. Anyone with this code can access your racer and rankings. Your cloud backup follows your racer. Save your code before switching devices.</p>
    <button type="button" id="sdBackup">Copy my code</button> <button type="button" id="sdRestore">Restore racer</button>
    <div id="sdNotice" role="status"></div></details>
    <p id="sdErr" role="status"></p>
    <div class="sdActions"><button type="button" id="sdCancel">CANCEL</button><button id="sdSave" type="submit">SAVE PROFILE</button></div>
   </form>`;
  const nick=$('sdHandle'),country=$('sdCountry'),opt=$('sdOpt'),err=$('sdErr');
  const prior=saved?.nick||identity()?.get().nick||'';
  nick.value=prior==='PLAYER'?'':prior;
  opt.checked=saved?.share??false;
  let region;
  try{region=new Intl.DisplayNames(['en'],{type:'region'})}catch{}
  const names=countries.map(id=>[id,region?.of(id)||id]).sort((a,b)=>a[1].localeCompare(b[1]));
  for(const [id,name] of names)country.add(new Option(flag(id)+' '+name,id));
  country.value=saved?.country||'';
  function preview(){
   $('sdAlias').textContent=nick.value.trim()||'PLAYER';
   $('sdChosen').textContent=country.value?flag(country.value)+' '+country.value:'No flag';
   $('sdNation').textContent=(country.value?country.selectedOptions[0].text+'  ·  ':'')+api.racers[avatar].name;
  }
  function choose(i){
   avatar=i;
   $('sdPhoto').replaceChildren(portrait(api.racers,i));
   [...$('sdPortraits').children].forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
   preview();
  }
  api.racers.forEach((r,i)=>{
   const b=document.createElement('button');b.type='button';b.title=r.name;b.setAttribute('aria-label',r.name);
   b.append(portrait(api.racers,i));b.onclick=()=>choose(i);$('sdPortraits').append(b);
  });
  choose(avatar);country.onchange=preview;
  const check=$('sdCheck'),notice=$('sdNotice');
  let timer,rev=0;
  nick.oninput=()=>{
   preview();clearTimeout(timer);const seq=++rev,name=nick.value.trim();
   err.textContent='';
   if(!/^[a-zA-Z0-9_ .-]{3,16}$/.test(name)||name.toUpperCase()==='PLAYER'){check.textContent='Choose a valid username (3–16 characters).';return}
   if(saved?.nick?.toLowerCase()===name.toLowerCase()){check.textContent='Your username';return}
   check.textContent='Checking…';
   timer=setTimeout(async()=>{
    try{
     const response=await fetch('/api/laps/profile',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'check',token:identity().code(),nick:name})});
     if(!response.ok)throw Error();
     const {available,lockedUntil}=await response.json();
     if(seq===rev)check.textContent=lockedUntil>Date.now()?'Next rename · '+new Date(lockedUntil).toLocaleDateString():available?'Available · One rename every 30 days':'Taken · Try another username';
    }catch{if(seq===rev)check.textContent='Could not check. Retry when connected.'}
   },320);
  };
  check.textContent=saved?.nick?'One rename every 30 days':saved?'Choose a unique username to keep racing under your name.':'Choose a unique username';
  $('sdBackup').onclick=async()=>{
   const code=identity()?.code();if(!code){notice.textContent='Connect first.';return}
   try{await navigator.clipboard.writeText(code);notice.textContent='Copied. Store privately.'}catch{prompt('Keep this code private',code)}
  };
  $('sdRestore').onclick=async()=>{
   const code=prompt('Save your current code before switching racers. Enter your private recovery code.');
   if(!code)return;
   try{if(await identity().restore(code)){await sync({op:'get'});done();return}}catch{}
   notice.textContent='Check your recovery code and connection.';
  };
  const done=()=>{editing=false;open()};
  $('sdCancel').onclick=done;
  $('sdEdit').onsubmit=async e=>{
   e.preventDefault();
   const name=nick.value.trim();
   if(!/^[a-zA-Z0-9_ .-]{3,16}$/.test(name)||name.toUpperCase()==='PLAYER'){
    err.textContent='Choose 3–16 characters using letters, numbers, spaces, dots, underscores or dashes.';return;
   }
   const save=$('sdSave');if(save.disabled)return;
   save.disabled=true;save.textContent='SAVING…';err.textContent='';
   try{
    await sync({op:'save',nick:name,avatar,country:country.value,share:opt.checked});
    if(dialog.open&&save.isConnected)done();
   }catch(error){err.textContent=error.message||'Could not save.';save.disabled=false;save.textContent='SAVE PROFILE'}
  };
  dialog.scrollTop=0;
 }
 return edit;
}
