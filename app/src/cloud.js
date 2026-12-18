const auth=()=>window.__identity;
export async function request(op,extra={},token=auth()?.code()){
 if(!token)throw Error('Waiting for racer identity');
 const res=await fetch('/api/season',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op,...extra,token}),signal:AbortSignal.timeout(10000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||(res.status===409?'Newer save found · Review in Profile':'Offline · saved on device'));
 return data
}
const keys=id=>['sd-career.v1','sd-tune','sd-kart','sd-story-v1','sd-league-v1','sd-tour.v1.'+id,'sd-tour.v1.'+id+'.style',...Array.from({length:15},(_,i)=>'sd-customs-v1-'+i)];
const snap=id=>Object.fromEntries(keys(id).map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!=null));
const revKey=id=>'sd-version-'+id;
let last='',busy=false,paused=false,current='',timer,status='Checking cloud…';
function report(msg){status=msg;const el=document.getElementById('syncMsg');if(el)el.textContent=msg}
function apply(id,row){
 const data=row.data||{};
 for(const k of keys(id)){
  const v=data[k];if(v==null)localStorage.removeItem(k);else if(typeof v==='string')localStorage.setItem(k,v)
 }
 localStorage.setItem(revKey(id),String(row.revision))
}
async function save(force=false){
 if(busy||!current||auth().get().id!==current||paused&&!force)return;
 busy=true;
 try{
  const id=current,data=snap(id),str=JSON.stringify(data);
  if(!force&&last===str)return;
  let revision=Number(localStorage.getItem(revKey(id))||0);
  if(force){
   const r=await request('load');revision=r.revision;
   if(revision&&!confirm('Replace the cloud save from '+new Date(r.stamp).toLocaleString()+' with progress on this device?'))return;
   if(r.data)localStorage.setItem('sd-backup-'+id,JSON.stringify(r.data))
  }
  if(!data['sd-career.v1']&&!Object.keys(data).length)return;
  const r=await request('save',{revision,data});
  localStorage.setItem(revKey(id),String(r.revision));last=str;paused=false;report('Cloud saved · '+new Date().toLocaleTimeString())
  if(JSON.stringify(snap(id))!==str)changed()
 }catch(e){paused=e.message.startsWith('Newer');report(e.message)}finally{busy=false}
}
export function changed(){
 clearTimeout(timer);timer=setTimeout(()=>save(),900)
}
export function installCloud(){
 const boot=async()=>{
  const id=auth()?.get().id;if(!id||current===id)return;
  current=id;busy=true;
  try{
   const r=await request('load');
   if(r.revision!==Number(localStorage.getItem(revKey(id))||0)){paused=true;report('Newer save found · Choose Load or Back up')}
   else{last=JSON.stringify(r.data||{});report(r.revision?'Cloud connected':'Auto backup on');changed()}
  }catch{report('Offline · saved on device')}finally{busy=false}
 };
 window.addEventListener('sd-identity',boot);window.addEventListener('sd-save',changed);window.addEventListener('online',changed);
 window.addEventListener('storage',e=>{if(e.key==='sd-id.v1'||e.key===revKey(current)){paused=true;report('Another tab saved · Reload before playing')}});
 boot()
}
export async function switchSave(id,token){
 if(current===id)return true;
 if(busy)throw Error('Wait for backup to finish');
 const r=await request('load',{},token);
 if(!confirm(r.revision?'Load this racer’s cloud progress and switch accounts?':'No cloud save for this racer. Switch to a fresh garage?'))return false;
 paused=true;
 if(current)localStorage.setItem('sd-backup-'+current,JSON.stringify(snap(current)));
 const prior=localStorage.getItem('sd-backup-'+id);
 if(!r.data&&prior)r.data=JSON.parse(prior);
 apply(id,r);return true
}
export function cloudPanel(el){
 el.insertAdjacentHTML('afterend','<div class="cloudBar"><span id="syncMsg"></span><button id="pushCloud">Back up</button><button id="pullCloud">Load</button></div>');
 report(status);
 document.getElementById('pushCloud').onclick=()=>save(true);
 document.getElementById('pullCloud').onclick=async()=>{
  if(busy||!current)return;
  busy=true;
  try{
   const r=await request('load');if(!r.revision){report('No cloud backup yet');return}
   if(!confirm('Load cloud progress from '+new Date(r.stamp).toLocaleString()+' and replace the local garage?'))return;
   localStorage.setItem('sd-backup-'+current,JSON.stringify(snap(current)));apply(current,r);location.reload()
  }catch(e){report(e.message)}finally{busy=false}
 }
}
