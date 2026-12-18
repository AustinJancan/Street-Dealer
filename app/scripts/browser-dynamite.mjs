import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import {chromium} from 'playwright';
const root=new URL('../public',import.meta.url).pathname, out=process.env.OUT||'/home/user/r3shots'; fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.ogg':'audio/ogg','.svg':'image/svg+xml'};
const posts=[];
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(q.method==='POST'){posts.push(u);r.writeHead(200,{'content-type':'application/json'});return r.end('{}');}
 if(u==='/')u='/index.html';const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('{}');}
 r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(8123);
const log=m=>console.log(m);
const b=await chromium.launch({executablePath:'/ms-playwright/chromium-1243/chrome-linux64/chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const page=await b.newPage({viewport:{width:960,height:600}});
const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160));});
const snap=()=>page.evaluate(()=>window.__qa.snap());
await page.goto('http://localhost:8123/?race=1&driver=2&track=0&item=dynamite&unlock');
await page.waitForTimeout(7000);
log('build '+await page.locator('#sdBuild').textContent());
for(let i=0;i<60;i++){const s=await snap();if(s.phase==='racing'&&s.tick>5)break;await page.waitForTimeout(500);}
let s=await snap();log('START '+JSON.stringify({phase:s.phase,tick:s.tick,item:s.item,debugItem:s.debugItem}));
await page.screenshot({path:out+'/a-race-start.jpg',type:'jpeg',quality:70});
log('HUD slot: '+await page.locator('#slotName').textContent().catch(()=>'?'));
// real throw with F: first make a rival come near. Slow down with brake (S/ArrowDown) until a rival is ahead within 60.
let thrown=false,t0=Date.now();
await page.keyboard.down('ArrowDown');
while(Date.now()-t0<45000){
  s=await snap();
  const near=s.rivals.map((d,i)=>({i,gap:d-s.distance})).filter(r=>r.gap>14&&r.gap<70);
  if(near.length&&!thrown){await page.keyboard.up('ArrowDown');
    await page.evaluate(()=>window.__qa.give('dynamite'));
    await page.keyboard.press('KeyF');thrown=true;
    log('F pressed, rivals ahead '+JSON.stringify(near));
    for(const ms of [120,300]){await page.waitForTimeout(ms);const x=await snap();log('  +'+ms+'ms '+JSON.stringify({dyn:x.dynamites,expl:x.explosions,blasts:x.blastCount}));
      await page.screenshot({path:out+'/b-throw-'+ms+'.jpg',type:'jpeg',quality:70});}
    for(let k=0;k<20;k++){await page.waitForTimeout(150);const x=await snap();if(x.explosions>0){log('EXPLOSION '+JSON.stringify({dyn:x.dynamites.length,blasts:x.blastCount,stun:x.rivalStun,hits:x.hits}));await page.screenshot({path:out+'/c-explosion.jpg',type:'jpeg',quality:70});break;}}
    break;}
  await page.waitForTimeout(100);
}
if(!thrown)log('no rival came within range to throw at');
await page.waitForTimeout(1500);
// player hit by a rival charge
await page.evaluate(()=>window.__qa.charge(9));
const before=await snap();
for(let k=0;k<25;k++){await page.waitForTimeout(100);const x=await snap();if(x.blastHit>before.blastHit){log('PLAYER HIT '+JSON.stringify({spin:x.spin,speedBefore:+before.speed.toFixed(1),speed:+x.speed.toFixed(1),blastHit:x.blastHit}));
  await page.screenshot({path:out+'/d-player-hit.jpg',type:'jpeg',quality:70});await page.waitForTimeout(250);await page.screenshot({path:out+'/e-player-spin.jpg',type:'jpeg',quality:70});
  log('message: '+await page.locator('#message, #toast, .toast, #msg').first().textContent().catch(()=>'?'));break;}}
// brake+F drop behind
await page.waitForTimeout(2500);
await page.evaluate(()=>window.__qa.give('dynamite'));await page.keyboard.down('ArrowDown');await page.waitForTimeout(250);await page.keyboard.press('KeyF');
const d=await snap();log('BRAKE+F '+JSON.stringify({dyn:d.dynamites,dist:+d.distance.toFixed(1)}));await page.keyboard.up('ArrowDown');
log('lap submits posted: '+posts.filter(p=>p.includes('submit')).length);
log('errors: '+JSON.stringify(errs.slice(0,6)));
await b.close();srv.close();
