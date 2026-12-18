// Use the original garage and its star gates for selection and race start.
export function coursePicker({tracks,accents,current,pick,open,need,stars,driver}){
 const $=id=>document.getElementById(id),dialog=$('circuitPicker'),list=$('circuitList');
 const refresh=()=>{
   $('enterCourse').textContent='START AS '+driver().toUpperCase();
   $('enterCourse').setAttribute('aria-label','Start '+tracks[current()].name+' as '+driver());
 };
 $('circuitPickerBtn').onclick=()=>{
   list.replaceChildren();
   tracks.forEach((track,i)=>{
     const b=document.createElement('button'),ok=open(i),active=i===current();
     b.type='button';b.dataset.course=i;b.disabled=!ok;
     b.setAttribute('aria-pressed',String(active));
     b.style.setProperty('--c',accents[i]);
     b.style.backgroundImage='linear-gradient(180deg,#06112948,#09112240 25%,#040c19ed 82%),url("/assets/courses/'+(track.art||track.theme)+'.jpg")';
     const tag=document.createElement('small'),name=document.createElement('strong'),score=document.createElement('span');
     tag.textContent=String(i+1).padStart(2,'0');
     name.textContent=track.name.toUpperCase();
     score.textContent=ok?(active?'✓ SELECTED':stars(i)?'★'.repeat(stars(i)):'OPEN'):'★ '+need(i)+' TO OPEN';
     b.append(tag,name,score);
     b.onclick=()=>{dialog.close();pick(i);refresh();$('enterCourse').focus({preventScroll:true})};
     list.append(b);
   });
   dialog.showModal();
   const focus=list.querySelector('[aria-pressed=true]');
   focus?.focus({preventScroll:true});focus?.scrollIntoView({block:'nearest'});
 };
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 $('closePicker').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 $('enterCourse').onclick=()=>{if(!dialog.open)$('start').click()};
 new MutationObserver(refresh).observe($('startLabel'),{childList:true,subtree:true});
 new MutationObserver(refresh).observe($('heroTitle'),{childList:true,subtree:true});
 const menu=$('menu'),primary=$('enterCourse'),dock=$('start');
 const updateDock=()=>{
   const rect=primary.getBoundingClientRect();
   dock.classList.toggle('docked',rect.top<0||rect.bottom>menu.clientHeight-10);
 };
 new IntersectionObserver(updateDock,{root:menu,threshold:[0,.99,1]}).observe(primary);
 new ResizeObserver(updateDock).observe(menu);
 menu.addEventListener('scroll',updateDock,{passive:true});
 refresh();updateDock();
}
