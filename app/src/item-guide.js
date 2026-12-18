const groups=[
 ['Speed & protection',[
  ['nitro','Get a short burst of speed. Save it for a straight.'],
  ['smoke','Leave a cloud and boost for 70% longer than Nitro.'],
  ['shield','Block one hit within the next 6 seconds.'],
  ['star','Gain speed and invincibility for 6 seconds. Bump rivals to spin them out.'],
  ['barry','Race down the center on autopilot for 2.5 seconds, knocking rivals aside.']
 ]],
 ['Attacks',[
  ['green','The fastest straight shot. Line up with a rival before firing.'],
  ['shell','A straight hit slows a rival for 1.5 seconds.'],
  ['canister','A slower straight shot. Use it close behind another kart.'],
  ['homing','Fire forward to chase a rival ahead. A rear shot travels straight.'],
  ['shock','Stun the whole field at once. Use it when the pack pulls ahead.']
 ]],
 ['Traps',[
  ['banana','Leave a peel that spins out the next kart. Watch out on your next lap.'],
  ['oil','Drop a slick behind you to spin out a pursuer.'],
  ['dynamite','Toss it ahead or drop it behind. It bursts on contact or when the timer ends.']
 ]]
];
export function showHandbook(body,controls,items,icon,held){
 body.parentElement.scrollTop=0;
 const row=([id,description])=>{
   const item=items[id];
   return `<div class="igRow" style="--ink:${item.color||'#ffae72'}"><img alt="" src="${icon(id)}"><div><b>${item.name}</b><span>${description}</span></div></div>`;
 };
 const active=groups.flatMap(g=>g[1]).find(i=>i[0]===held);
 const section=(name,rows)=>rows.length?`<h3>${name}</h3>${rows.map(row).join('')}`:'';
 body.innerHTML=`<div class="igSwitch" role="group" aria-label="Driver handbook"><button type="button" aria-pressed="true">CONTROLS</button><button type="button" aria-pressed="false">WEAPONS &amp; ITEMS</button></div>
 <div class="igPage">${controls}</div>
 <div class="igPage" hidden tabindex="0" aria-label="Pickup guide">
 ${active?section('In your kart',[active]):''}
 <div class="igNote">Drive through a ? box with an empty slot to get one item. Every box adds 8 turbo.</div>
 ${groups.map(([name,rows])=>section(name,rows.filter(i=>i[0]!==held))).join('')}
 <div class="igNote"><strong>Online races</strong> use straight shots with the same speed and stun time. Peels, oil and dynamite all drop behind you as contact traps.</div></div>`;
 const buttons=body.querySelectorAll('.igSwitch button'),pages=body.querySelectorAll('.igPage');
 buttons.forEach((b,i)=>b.onclick=()=>{
   buttons.forEach((button,j)=>{
     button.setAttribute('aria-pressed',String(i===j));
     pages[j].hidden=i!==j;
   });
   pages[i].scrollTop=0;
 });
}
