import * as T from 'three';
import {trackFeatures, BRANCHES, branchCenter} from './logic.js';
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// Per-circuit shortcut camera overrides where scenery blocks the default view.
const shortcutShots={
  4:{back:-20,cam:14,look:14,height:16,ahead:50,travel:.3},     // Redrock Run: climb above the rock
  6:{back:26,cam:-3,look:-9,height:10,ahead:52,travel:.3},    // Paradise Cove: swing out over the palm trail
  13:{back:40,cam:3,look:-10,height:4.2,ahead:60,travel:.3},    // Sump Line: stay low inside the tunnel
  15:{back:30,cam:1,look:-6,height:17,ahead:66,travel:.3},    // Belmont: look across the sandbar fork
};
const landmarks=['Glacier bend','Island crossing','Downtown skyline','Orchard loop','Canyon walls','Night district','Island palms','Boulevard lights','Forest canopy','Lava fields','Orbital track','Rain district','Lantern district','Storm tunnel','Beachfront','Belmont pier'];
const accents=['snow','coast','city','rural','desert','city','coast','city','rural','lava','space','rain','city','sewer','coast','coast'];
export function pitlane(api){
 const hero=$('courseHero');
 hero.insertAdjacentHTML('beforeend','<div id="heroRig" aria-hidden="true"><canvas width="492" height="410"></canvas><i></i></div><button id="tourFlight" type="button"><svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor"><path d="M4 2L18 10L4 18Z"/></svg> FLYOVER</button>');
 const rig=$('heroRig'),ctx=rig.firstElementChild.getContext('2d');
 let garageInView=false,heroInView=true,zoom=1,last=-100;
 if(window.IntersectionObserver){
   const eye=new IntersectionObserver(rows=>rows.forEach(r=>{if(r.target===hero)heroInView=r.isIntersecting;else garageInView=r.isIntersecting}));
   eye.observe(hero);eye.observe($('driverCanvas'));
 }
 function updateTheme(){
   hero.dataset.biome=accents[api.index()];
   $('tourFlight').setAttribute('aria-label','Fly over '+api.name());
 }
 new MutationObserver(updateTheme).observe($('heroTitle'),{childList:true});updateTheme();
 const tools=document.createElement('div');tools.id='inspectRig';
 tools.innerHTML='<button aria-label="Zoom out">−</button><button aria-label="Reset zoom">100%</button><button aria-label="Zoom in">+</button>';
 $('driverCanvas').parentElement.append(tools);
 function setZoom(z){
   zoom=Math.max(.8,Math.min(1.8,z));
   tools.children[1].textContent=Math.round(zoom*100)+'%';
   tools.firstChild.disabled=zoom<=.801;tools.lastChild.disabled=zoom>=1.799;
 }
 tools.firstChild.onclick=()=>setZoom(zoom-.2);
 tools.lastChild.onclick=()=>setZoom(zoom+.2);
 tools.children[1].onclick=()=>setZoom(1);
 const panel=document.createElement('dialog');panel.id='flyCam';
 panel.innerHTML='<header><div><small>COURSE TOUR</small><b></b></div><button aria-label="Close preview">×</button></header><div class="flyWindow"><canvas width="540" height="420"></canvas><strong role="status">Loading the circuit…</strong></div><div id="flyProgress"><i></i></div><footer><button>01 · SCENERY</button><button>02 · RAMP</button><button>03 · SHORTCUT</button></footer><button id="flyRace">RACE THIS CIRCUIT  ›</button>';
 document.body.append(panel);
 const photo=panel.querySelector('canvas'),view=photo.getContext('2d'),title=panel.querySelector('strong');
 const tabs=Array.from(panel.querySelectorAll('footer button'));
 let serial=0,raf=0;
 function cancel(){serial++;cancelAnimationFrame(raf);view.clearRect(0,0,540,420)}
 panel.onclose=cancel;panel.onkeydown=e=>e.stopPropagation();
 panel.querySelector('header button').onclick=()=>panel.close();
 $('flyRace').onclick=()=>{panel.close();$('enterCourse').click()};
 $('tourFlight').onclick=async()=>{
   if(panel.open)return;
   const id=++serial,idx=api.index(),features=trackFeatures(idx);
   panel.querySelector('header b').textContent=api.name();
   title.textContent='Loading the circuit…';tabs.forEach(b=>b.disabled=true);
   panel.showModal();
   try{
    const {scene,renderer,world,path,fx}=await api.prepare();
    if(!panel.open||id!==serial)return;
    const camera=new T.PerspectiveCamera(59,540/420,.4,1000);
    const ramp=features.ramps[0],cut=features.shortcut;
    const locations=[{d:62,lane:0,name:landmarks[idx]},{d:ramp.d,lane:ramp.lane,name:'Jump 01  ·  '+(ramp.lane<0?'Keep left':ramp.lane>0?'Keep right':'Center lane')},{d:cut.from+14,lane:cut.side*10,name:(cut.side>0?'Right':'Left')+(idx===15?' tide cut':' shortcut')}];
    let step=0,at=performance.now(),prev=-100,active=-1;
    function draw(now){
      if(!panel.open||id!==serial||document.hidden)return;
      if(now-prev<50)return;
      prev=now;
      const t=reduced.matches ? .56 : Math.min(1,(now-at)/3900);
      const feature=locations[step];
      if(active!==step){
        active=step;title.textContent=feature.name;
        tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===step)));
      }
      if(step===2){
        // Shortcut clip: fly just outside the strip, raised, looking along it from entry to exit.
        const shot={lane:14.5,look:11.9,back:34,ahead:46,height:17,travel:.6,...(shortcutShots[idx]||{})};
        const side=cut.side, len=cut.to-cut.from, br=BRANCHES[idx];
        let point,focus,height=shot.height;
        if(br){
          // Frame the fork: start on the road before the split, look at the branch ahead.
          const so=shortcutShots[idx]||{back:48,cam:2,look:8,height:13,ahead:58,travel:.32};
          const camD=br.from-so.back+t*(br.to-br.from)*so.travel;
          point=path(camD,side*so.cam);
          const lookD=camD+so.ahead;
          focus=path(lookD,lookD<br.from+6?side*so.look:branchCenter(br,Math.min(lookD,br.to))*.8+side*so.look*.2);
          height=so.height;
        }else{
          const camD=cut.from-shot.back+t*len*shot.travel;
          point=path(camD,side*shot.lane);
          focus=path(camD+shot.ahead,side*shot.look);
        }
        camera.position.set(point.x,point.y+height,point.z);
        camera.lookAt(focus.x,focus.y+.5,focus.z);
      } else {
      const travel=step===0?90:40;
      const point=path(feature.d-(step?54:49)+t*travel,feature.lane*.38);
      const focus=path(feature.d-(step?8:10)+t*travel*.65,feature.lane*.73);
      camera.position.set(point.x,point.y+(step?14-9*t:21-12*t),point.z);
      camera.lookAt(focus.x,focus.y+1,focus.z);
      }
      world.sky?.position.copy(camera.position);
      world.animateStage?.(now*.001);fx?.sweep?.(Math.floor(now*.06));
      renderer.render(scene,camera);
      view.drawImage(renderer.domElement,0,0,540,420);
      $('flyProgress').firstChild.style.transform='scaleX('+((step+t)/3)+')';
      if(t===1){step=(step+1)%3;at=now}
    }
    const frame=now=>{if(!panel.open||id!==serial)return;raf=requestAnimationFrame(frame);draw(now)};
    tabs.forEach((b,i)=>{b.disabled=false;b.onclick=()=>{step=i;at=performance.now();prev=-100;draw(at)}});
    if(reduced.matches)draw(performance.now());else frame(performance.now());
   }catch(err){title.textContent='Preview unavailable';console.warn('Flyover',err)}
 };
 // A shared transparent turntable delivers the player's exact 3D paint and driver.
 // Animate a lit stage beneath it without starting another WebGL context.
 return {
   visible(ts){
    if(panel.open||$('tourPanel')?.open||$('circuitPicker')?.open||!$('ctlPanel').hidden||(!heroInView&&!garageInView)||ts-last<(garageInView?32:55))return false;
    last=ts;return true;
   },
   draw(renderer,scene,camera,pivot,ts){
     if(!pivot)return;
     const phase=reduced.matches?0:ts*.001;
     const angle=pivot.rotation.y;
     if(!garageInView){pivot.rotation.y=-.64+.16*Math.sin(phase*.71);pivot.rotation.z=.006*Math.sin(phase*3.5)}
     camera.zoom=garageInView?zoom:1.13;camera.updateProjectionMatrix();
     renderer.render(scene,camera);
     pivot.rotation.y=angle;pivot.rotation.z=0;camera.zoom=1;camera.updateProjectionMatrix();
     if(heroInView){
       ctx.clearRect(0,0,492,410);ctx.drawImage(renderer.domElement,0,0,492,410);
       rig.classList.add('ready');
     }
   }
 };
}
