const $=id=>document.getElementById(id);
const schemes=[['Midnight','#263ca8','#54f3ff'],['Sunset','#b33060','#ffce77'],['Toxic','#124943','#bcff41'],['Orbit','#55188a','#fa96ff']];
export const cups=[['Wonder Cup',[16,17,18,19]],['Starter Cup',[0,1,2,3]],['Coast Cup',[6,7,14,15]],['Midnight Cup',[5,11,12,13]],['Frontier Cup',[4,8,9,10]]];
export const medals=won=>cups.filter(([,courses])=>courses.every(i=>won.includes(i))).map(([name])=>name);
export function recordDay(p,now=Date.now()){
 const day=Math.floor(now/86400000);
 if(p.lastDay===day)return;
 p.streak=p.lastDay===day-1?(p.streak||0)+1:1;
 p.longest=Math.max(p.longest||0,p.streak);
 p.lastDay=day;
}
export function driverCard(p,api,key){
 const host=$('tourProfile'),card=host.querySelector('.driverID');
 const earned=medals(api.stars().trophies);
 const streak=Math.floor(Date.now()/86400000)-(p.lastDay??0)<=1?p.streak||0:0;
 const badges=[['Rookie',true],['On the podium',p.podiums>=1],['Front runner',p.wins>=1],['Hat trick',p.wins>=3],['Daily driver',p.longest>=3],...cups.map(([label])=>[label,earned.includes(label)])];
 const titles=['Street racer','Night shift','Coast rider','Apex hunter','Special delivery'];
 const k=key+'.style';
 let style={};try{style=JSON.parse(api.storage.get(k))||{}}catch{}
 const editor=document.createElement('div');editor.className='cardStyle';
 editor.innerHTML='<label>BANNER<div></div></label><label>RACING TITLE<select></select></label><label>BADGE<select></select></label>';
 card.after(editor);
 const ribbon=document.createElement('em');ribbon.id='cardBadge';card.lastElementChild.append(ribbon);
 const [title,badge]=editor.querySelectorAll('select');
 titles.forEach((name,i)=>title.add(new Option(name,i)));
 badges.forEach(([name,ok],i)=>{const option=new Option(ok?name:name+' · locked',i);option.disabled=!ok;badge.add(option)});
 title.selectedIndex=titles[style.title]?style.title:0;
 badge.selectedIndex=badges[style.badge]?.[1]?style.badge:0;
 if(!Number.isInteger(style.banner)||!schemes[style.banner])style.banner=0;
 function paint(save){
   const [,base,accent]=schemes[style.banner];
   card.style.setProperty('--base',base);card.style.setProperty('--badge',accent);
   $('tourTier').textContent=titles[title.selectedIndex].toUpperCase();
   ribbon.textContent='◆  '+badges[badge.selectedIndex][0]+'   ·   '+(p.races?Math.round(100*p.wins/p.races):0)+'% wins';
   editor.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===style.banner)));
   if(save)api.storage.set(k,JSON.stringify({title:title.selectedIndex,badge:badge.selectedIndex,banner:style.banner}));
 }
 for(const [i,[name,color,light]] of schemes.entries()){
   const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',name+' banner');b.style.background='linear-gradient(120deg,'+color+' 52%,'+light+' 53%)';
   b.onclick=()=>{style.banner=i;paint(true)};editor.querySelector('div').append(b);
 }
 title.onchange=badge.onchange=()=>paint(true);paint(false);
 const trophy=document.createElement('section');trophy.id='cupSeason';
 trophy.innerHTML='<h4>CHAMPIONSHIP CUPS</h4><div>'+cups.map(([label,ids])=>{
   const n=ids.filter(i=>api.stars().trophies.includes(i)).length;
   return '<div class="'+(n===4?'won':'')+'"><b>'+label+'</b><span>'+n+' / 4</span><small>'+ids.map(i=>String(i+1).padStart(2,'0')+(api.stars().trophies.includes(i)?' ✓':'')).join(' · ')+'</small></div>'
 }).join('')+'</div><p>'+streak+' day streak · Best '+(p.longest||0)+' · Finish a race each day (UTC). Win all four circuits listed to earn a cup.</p>';
 host.querySelector('.tourStats').after(trophy);
}
export function progress(host,earned,p,prizes=[]){
 host.querySelector('.xpGain')?.remove();
 if(!earned)return;
 const section=document.createElement('div');section.className='xpGain';
 const old=p.xp-earned,level=1+Math.floor(p.xp/500),up=Math.floor(old/500)<level-1;
 const label=up?'LEVEL UP  ·  '+level:'LEVEL '+level;
 section.innerHTML='<div><strong>'+label+'</strong><b>+'+earned+' XP</b><span>'+(p.streak||1)+' DAY STREAK</span></div><div class="xpRail"><i></i></div><small>'+(p.xp%500)+' / 500 XP</small>';
 const bar=section.querySelector('i');
 bar.style.transform='scaleX('+(p.xp%500/500)+')';
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&bar.animate){
  const frames=up?[old%500/500,1,0,p.xp%500/500]:[old%500/500,p.xp%500/500];
  bar.animate(frames.map(t=>({transform:'scaleX('+t+')'})),{duration:1250,easing:'ease-out'});
 }
 const unlocks=[...prizes];
 if(p.wins===1&&earned===250)unlocks.push('Front runner badge');
 if(unlocks.length){
   const banner=document.createElement('b');banner.className='prizeReveal';banner.textContent='★  UNLOCKED   '+unlocks.join('  ·  ');section.append(banner);
 }
 host.prepend(section);
}

// Track the same three physical gate lines per lap, independent of pickup success.
export function splitClock(storage){
 let stamps=[],lastD=0,lastTick=0;
 function reset(){stamps=[];lastD=50;lastTick=0}
 function sample(s){
   if(stamps.length>=9||s.distance<lastD)return;
   const next=215+400*stamps.length;
   if(s.distance>=next){
     const f=(next-lastD)/Math.max(.0001,s.distance-lastD);
     stamps.push((lastTick+f*(s.tick-lastTick))/60);
   }
   lastD=s.distance;lastTick=s.tick;
 }
 function results(track,time,skip){
   $('splitReview')?.remove();
   if(stamps.length!==9||skip)return;
   const key='sd.splits.v1.'+(window.__identity?.get()?.id||'local')+'.'+track;
   const times=[...stamps,time],parts=times.map((v,i)=>v-(times[i-1]||0));
   let old=null;try{old=JSON.parse(storage.get(key))}catch{}
   const pb=old&&old.times?.length===10&&old.times.every(Number.isFinite)&&Number.isFinite(old.total);
   if(!pb||time<old.total)storage.set(key,JSON.stringify({total:time,times:parts}));
   const segment=i=>i===9?'Finish':'Lap '+(Math.floor(i/3)+1)+' · Gate '+(i%3+1);
   const rows=parts.map((v,i)=>({label:segment(i),seconds:v,delta:pb?v-old.times[i]:i>=4&&i<9?v-parts[i-3]:null}));
   const compare=rows.filter(r=>r.delta!==null);
   const best=compare.reduce((a,b)=>a.delta<b.delta?a:b),worst=compare.reduce((a,b)=>a.delta>b.delta?a:b);
   const fmt=d=>(d<0?'−':'+')+Math.abs(d).toFixed(2)+'s';
   const box=document.createElement('details');box.id='splitReview';
   box.innerHTML='<summary>SECTOR TIMES · '+(pb?'VS PERSONAL BEST':'VS PREVIOUS LAP')+'</summary>';
   for(const r of rows){
      const line=document.createElement('div');line.textContent=r.label+'   ·   '+r.seconds.toFixed(2)+'s';
      const b=document.createElement('b');b.textContent=r.delta===null?'—':fmt(r.delta);b.className=r.delta<0?'up':'down';line.append(b);box.append(line);
   }
   const tip=document.createElement('small');
   tip.textContent=[best.delta<0?best.label+'  '+fmt(best.delta):'',worst.delta>0?worst.label+'  '+fmt(worst.delta):''].filter(Boolean).join('   /   ')||'Even pace';
   box.querySelector('summary').append(tip);
   $('resultStats').before(box);
 }
 return {reset,sample,results};
}
