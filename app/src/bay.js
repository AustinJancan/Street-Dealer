import {paintSample} from './customs.js';
import {rewards} from './league.js';
import {showGlass} from './podium-glass.js';
import {cups} from './rewards.js';
const $=id=>document.getElementById(id);
const regions=['Starter','Coast','Midnight','Frontier','Wonder'].map(n=>cups.find(([title])=>title===n+' Cup'));
const color=['','#ffc33b','#bccde5','#d48150'];
const award=n=>`<svg viewBox="0 0 40 52" width="30" height="39" aria-hidden="true"><defs><linearGradient id="metal${n}"><stop stop-color="${color[n]}"/><stop offset=".35" stop-color="white"/><stop offset=".53" stop-color="${color[n]}"/><stop offset="1" stop-color="#553a20"/></linearGradient></defs><g fill="url(#metal${n})" stroke="${color[n]}" stroke-linejoin="round"><path d="M12 3h13v4h-2v19l3 4 5-9-2-3 3-2 7 4-2 4-3-1-6 11 5 8H4l10-16V7h-2z"/><rect x="6" y="44" width="26" height="5" rx="1"/></g><text x="18" y="39" text-anchor="middle" fill="#312311" font-size="10" font-weight="900">${n}</text></svg>`;
const glyphs={
 garage:'M2 20V8L12 3l10 5v12H2M6 20V10h12v10M6 14h12M6 17h12',
 map:'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15M15 6v15',
 paint:'M5 9h14v13H5zM6 9l2-4h8l2 4M10 5V2h4v3M5 13h14M5 18h14M18 3h3',
 rims:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 12V2M12 12l9-3M12 12l6 8M12 12l-6 8M12 12L3 9',
 tires:'M15 12a6 10 0 1 1-12 0 6 10 0 1 1 12 0M9 2h6a6 10 0 0 1 0 20H9M14 7h6M15 12h6M14 17h6M11 12a2 5 0 1 1-4 0 2 5 0 1 1 4 0',
 cup:'M6 3h12v7a6 6 0 0 1-12 0zM6 5H2q0 7 4 7m12-7h4q0 7-4 7M12 16v5M7 21h10',
 lock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4M12 14v3'};
const icon=k=>'<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+glyphs[k]+'"/></svg>';
export function installBay(a){
 $('tourNav').insertAdjacentHTML('afterend','<nav id="bayNav"><button id="myBay">'+icon('garage')+' MY GARAGE</button><button id="myMap">'+icon('map')+' WORLD MAP</button></nav>');
 const links=$('bayNav');
 links.setAttribute('aria-label','Career and customization');
 links.prepend($('myMap'));links.append($('sdBoard'));
 $('sdBoard').innerHTML=icon('cup')+' Rankings';
 $('myBay').lastChild.textContent=' Garage';
 $('myMap').insertAdjacentHTML('beforeend','<span id="mapProgress"></span>');
 const bonus=$('ghostBonus');
 function ghostReady(){
  // Testing unlock: Ghost 00 is open only for the owner racer Foreign Buffett.
  try{if(window.__identity?.get()?.id==='EsxbpFEu6EJ9Xps01vq1JA')return true}catch{}
  try{if(JSON.parse(localStorage.getItem('sd-story-v1'))?.next>=20)return true}catch{}
  return a.tracks.every((_,i)=>a.place(i)===1)
 }
 bonus.onclick=()=>{if(ghostReady())a.ghost();else $('myMap').click()};
 const stars=()=>{
  $('mapProgress').textContent='★ '+a.total()+' / '+a.max;
  const count=regions.filter(([,ids])=>ids.every(i=>a.place(i)===1)).length;
  bonus.lastChild.textContent=ghostReady()?'Bonus race ›':count+'/5 cups · View map ›';
  bonus.title=ghostReady()?'Race as Ghost 00':'Win every race in all five cups'
 };
 window.addEventListener('sd-identity',stars);
 stars();new MutationObserver(stars).observe($('careerBadge'),{childList:true,subtree:true,characterData:true});
 const d=document.createElement('dialog');d.id='sdBay';d.setAttribute('aria-labelledby','bayTitle');
 d.innerHTML=`<section id="bayStage"><header><button id="bayExit" aria-label="Return to main menu">‹</button><strong id="bayTitle"></strong><b id="bayCount"></b></header>
 <div id="shopBay"><span class="spray" aria-label="Weedcommerce">Weed<i>commerce</i></span>
 <button id="bayShelf" aria-label="Trophy collection">${award(1).replaceAll('metal1','metal0')}<b></b></button>
 <button id="gearPanel">Mastery ›</button><div id="bayRig"></div><div id="bayTools"><div class="bayLine"><button id="bayPrev" aria-label="Previous driver">‹</button><b id="bayName"></b><button id="bayNext" aria-label="Next driver">›</button></div>
 <div id="baySlots">${['paint','rims','tires'].map((k,i)=>'<button data-slot="'+i+'">'+icon(k)+k+'</button>').join('')}</div>
 <button class="bayCTA" id="bayCustom">Customize</button></div>
 <section id="baySheet" hidden><button id="sheetExit" aria-label="Close panel">×</button><h2 id="baySheetTitle"></h2><div id="bayChoices"></div></section></div>
 <div id="worldBay"><div id="bayPins"></div><div id="mission"><div id="bayRoute"></div><div id="goldHint">4th star · Earn three, then beat the gold time</div><div id="bayLaunch"><div><small id="bayChapter"></small><strong id="bayCircuit"></strong></div><button class="bayCTA" id="bayRace">⚑ RACE</button></div></div></div></section>`;
 document.body.append(d);
 const canvas=$('driverCanvas'),home=canvas.parentElement, sheet=$('baySheet'),choices=$('bayChoices');
 let region=0,track=0;
 function close(){if(canvas.parentElement!==home){home.prepend(canvas);a.resize()}sheet.hidden=true}
 d.onclose=close;d.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'&&!sheet.hidden){e.preventDefault();sheet.hidden=true}};
 $('bayExit').onclick=()=>d.close();$('sheetExit').onclick=()=>sheet.hidden=true;
 function garage(){
  const i=a.driver();$('bayName').textContent=a.racers[i].name+'  /  '+a.racers[i].number;
  $('bayShelf').lastChild.textContent=a.tracks.filter((_,j)=>a.place(j)<=3).length;
  $('baySlots').querySelectorAll('button').forEach((b,n)=>{b.disabled=false});
  $('bayCustom').textContent='Customize';
 }
 function cycle(step){let i=a.driver();for(let j=0;j<a.racers.length;j++){i=(i+step+a.racers.length)%a.racers.length;if(a.canDrive(i)){a.select(i);a.angle();garage();break}}}
 $('bayPrev').onclick=()=>cycle(-1);$('bayNext').onclick=()=>cycle(1);
 function panel(title){$('baySheetTitle').textContent=title;choices.replaceChildren();sheet.hidden=false;sheet.scrollTop=0}
 $('gearPanel').onclick=()=>{panel('Driver rewards');const draw=()=>{rewards(a.driver(),choices,()=>{a.refresh();draw()});
 const ghost=document.createElement('button');const unlocked=ghostReady();
 ghost.textContent=unlocked?'Ghost 00 · Bonus race ›':'Ghost 00 · Win all 5 cups';ghost.disabled=!unlocked;
 ghost.onclick=()=>{d.close();a.ghost()};choices.append(ghost)};draw()};
 $('bayShelf').onclick=()=>{
  panel('Trophy shelf');
  choices.innerHTML='<div class="bayMedals">'+[1,2,3].map(n=>'<div>'+award(n)+'<b>'+['','Gold','Silver','Bronze'][n]+' · '+a.tracks.filter((_,i)=>a.place(i)===n).length+'</b></div>').join('')+'</div><p>Best podium finish on each circuit</p>';
  showGlass(choices.firstElementChild);
  a.tracks.forEach((r,i)=>{const n=a.place(i);const row=document.createElement('div');row.className='bayRecord';row.textContent=r.name;const label=document.createElement('b');label.style.color=color[n]||'#8795ac';label.textContent=['','GOLD','SILVER','BRONZE'][n]||'—';row.append(label);choices.append(row)});
 };
 function customize(slot){
  const sel=$('sdKit').querySelectorAll('select')[slot];if(!sel)return;
  panel(['Paint','Rims','Tires'][slot]+' · '+a.racers[a.driver()].name);
  Array.from(sel.options).map((o,i)=>[o,i]).sort((a,b)=>slot===0?[0,5,6,7,8,1,2,3,4].indexOf(a[1])-[0,5,6,7,8,1,2,3,4].indexOf(b[1]):0).forEach(([o,i])=>{
   const b=document.createElement('button');b.disabled=o.disabled;
   b.textContent=o.text+(o.selected?' ✓':'');
   if(slot===0){
    const sample=paintSample(i),swatch=document.createElement('canvas');
    swatch.width=swatch.height=64;swatch.className='wrapChip';swatch.setAttribute('aria-hidden','true');
    const ctx=swatch.getContext('2d');
    if(sample&&typeof sample!=='string')ctx.drawImage(sample,0,0,64,64);
    else if(sample){ctx.fillStyle=sample;ctx.fillRect(0,0,64,64)}
    else for(let j=0;j<16;j++){ctx.fillStyle=(j+Math.floor(j/4))%2?'#101824':'#fff';ctx.fillRect(j%4*16,Math.floor(j/4)*16,16,16)}
    b.prepend(swatch)
   }
   b.setAttribute('aria-pressed',String(o.selected));
   b.onclick=()=>{const scroll=sheet.scrollTop;sel.selectedIndex=i;sel.dispatchEvent(new Event('change'));customize(slot);sheet.scrollTop=scroll};choices.append(b)
  });
  choices.insertAdjacentHTML('beforeend','<p>Styles save automatically. Earn stars to unlock more.'+(a.kart()===11?' Saucer styles change the outer rings.':'')+'</p>');
 }
 $('bayCustom').onclick=()=>customize(0);
 $('baySlots').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>customize(i));
 const pins=regions.map(([name,ids],j)=>{
   const b=document.createElement('button');$('bayPins').append(b);
   b.onclick=()=>{region=j;track=ids.find(i=>a.open(i)&&a.place(i)!==1)??ids.find(a.open)??ids[0];map()};return b
 });
 function map(){
  pins.forEach((b,j)=>{
   const [name,ids]=regions[j],won=ids.every(i=>a.place(i)===1);
   b.innerHTML=(won?'✓':icon(ids.some(a.open)?'cup':'lock'))+' '+name;
   b.setAttribute('aria-pressed',String(j===region));
  });
  const ids=regions[region][1];$('bayRoute').replaceChildren();
  ids.forEach((i,n)=>{
   const b=document.createElement('button');b.textContent='0'+(n+1)+' ';
   b.setAttribute('aria-label',a.tracks[i].name);b.setAttribute('aria-pressed',String(i===track));
   if(!a.open(i))b.innerHTML+=icon('lock');else {
    const earned=a.stars(i)+Number(a.gold(i));
    const group=document.createElement('span');group.className='routeRating';
    for(let j=0;j<4;j++){
      const mark=document.createElement('span');mark.className=j<earned?'wonStar':'openStar';
      mark.textContent=j<earned?'★':'☆';group.append(mark)
    }
    b.append(group);
    b.setAttribute('aria-label',a.tracks[i].name+', '+(a.stars(i)+Number(a.gold(i)))+' of 4 stars');
   }
   b.onclick=()=>{track=i;map()};$('bayRoute').append(b)
  });
  const count=a.stars(track)+Number(a.gold(track));
  $('goldHint').textContent=!a.open(track)?'Locked circuit':count+' / 4 earned · '+(count===4?'All stars earned':count===3?'Beat the gold time for ★ 4':'Gold time unlocks at 3 stars');
  $('bayChapter').textContent='Cup 0'+(region+1)+' · '+regions[region][0];
  $('bayCircuit').textContent=a.tracks[track].name;
  $('bayRace').disabled=!a.open(track);$('bayRace').textContent=a.open(track)?'⚑ Race':a.need(track)+' ★ required';
 }
 $('bayRace').onclick=()=>{if(!a.open(track))return;d.close();a.race(track)};
 function show(isMap){
  $('shopBay').hidden=isMap;$('worldBay').hidden=!isMap;
  $('bayStage').classList.toggle('atlas',isMap);$('bayTitle').textContent=isMap?'World map':'My garage';
  $('bayCount').textContent='★ '+(isMap?a.total()+' / '+a.max:a.total());
  d.showModal();
  if(isMap){track=a.current();region=regions.findIndex(([,ids])=>ids.includes(track));map()}
  else{$('bayRig').append(canvas);a.resize();a.angle();garage()}
 }
 $('myBay').onclick=()=>show(false);$('myMap').onclick=()=>show(true);
}
