import {setup,applyAction,inWake,rivalLine,racePace} from './logic.js';
const cap=(x,l,h)=>Math.max(l,Math.min(h,x));
const valid=(x,max)=>Number.isInteger(x)&&x>=0&&x<max;
// First frame shader compilation can stall a tab after it reports ready.
function timeout(game,p){
 if(game.phase==='lobby'&&!p.ready)return 65000;
 if((game.phase==='grid'||game.phase==='race')&&p.last<game.start)return 60000;
 return 15000;
}
const bots=['SLICK','JET','DASH','NOVA','ACE','SKIP'];
const coast={steer:0,throttle:.84,brake:false,boost:false,drift:false};
function launch(p,track,i){
 let s=applyAction(setup(['you']),'you',{type:'select',track,driver:p.driver,kart:p.kart});
 s=applyAction(s,'you',{type:'start'});
 // The room runs one independent vehicle per seat and resolves interactions once.
 return {...s,rivals:[],rivalLane:[],rivalStun:[],rivalSpin:[],rivalCd:[],rivalBoost:[],rivalItem:[],rivalShield:[],
  lane:[-2,2,-6,6,-2,2][i],distance:i<4?46:36,position:i+1};
}
function strike(p){
 const s=p.s;
 if(p.time||s.star||s.barry||s.hit)return;
 if(s.shield){s.shield=0;s.shieldTicks=0;s.shieldFlash=25;return;}
 s.hit=32;s.spin=26;s.speed*=.49;
}
export class PrivateGrid {
 constructor(quick=false){this.quick=quick;this.reset();}
 reset(){this.repeat=false;this.autoAt=0;this.seats=[];this.phase='empty';this.start=0;this.tick=0;this.shots=[];this.end=0;this.host='';}
 fire(p,i){
 const s=p.s,k=s.item;
 if(!k||s.fireCd||p.time)return;
 if(['shield','nitro','star','smoke','barry'].includes(k)){
  p.s=applyAction(s,'you',{type:'fire'});return;
 }
 s.item=null;s.fireCd=18;
 if(k==='shock'){this.seats.forEach(q=>{if(q!==p)strike(q)});return;}
 const trap=['oil','banana','dynamite'].includes(k);
 const dir=p.back||trap?-1:1;
 this.shots.push({owner:i,kind:trap?'banana':k,d:s.distance+dir*6,lane:s.lane,spd:trap?0:dir*193,ttl:trap?245:98,age:0});
 }
 step(){
  const t=++this.tick;
  // Sample before advancing anyone. No seat has a tick advantage.
  for(const seat of this.seats){
    const s=seat.s;
    s.gridWake=this.seats.some(q=>q!==seat&&!q.time&&!q.s.hit&&!q.s.air&&
      inWake(s.distance,s.lane,q.s.distance,q.s.lane));
  }
  this.seats.forEach((p,i)=>{
   if(p.time)return;
   const ai=p.bot||p.gone;
   const s=p.s;
   const progression=racePace(this.track);
   let input=p.input;
   if(ai){
     let target=rivalLine(this.track,s.distance,4.8*Math.sin(t/135+i*2),i);
     for(const other of this.seats){
       const lead=other.s.distance-s.distance;
       if(lead>2&&lead<18+2*i&&Math.abs(other.s.lane-target)<2.8){
         target=other.s.lane+(other.s.lane>=0?-3.8:3.8);break;
       }
     }
     input={...coast,throttle:Math.min(1,.87+.025*i+.09*progression),
       drift:!s.air&&s.speed>42&&Math.abs(target-s.lane)>3.2&&(t+i*23)%140<88,steer:cap((target-s.lane)*.23,-1,1),boost:!s.air&&!s.spin&&((t+89*i)%420<90+38*progression||s.distance>3480)};
   }
   if(p.fire||ai&&s.item&&(t+i*5)%40===0&&((t+i*5)%120===0||this.seats.some(q=>q!==p&&!q.time&&q.s.distance>s.distance&&q.s.distance-s.distance<55&&Math.abs(q.s.lane-s.lane)<3)))this.fire(p,i);
   p.fire=false;
   // Solo physics sees no opponents in a room. Award overtakes only after sorting the whole grid.
   const previousRank=p.s.position;
   const n=p.s=applyAction({...p.s,position:1},'you',{...input,type:'drive'});
   n.position=previousRank;
   if(n.pickups>s.pickups&&!s.item)n.item=['nitro','shield','shell','banana','star','green'][(i+n.pickups*7)%6];
   if(n.phase==='finished'){p.time=t;if(!this.end)this.end=t+900;}
  });
  for(let a=0;a<6;a++)for(let b=a+1;b<6;b++){
   const x=this.seats[a],y=this.seats[b],u=x.s,v=y.s;
   if(x.time||y.time||u.air||v.air||Math.abs(u.distance-v.distance)>5.6)continue;
   const gap=v.lane-u.lane;
   if(Math.abs(gap)>=3.2)continue;
   const push=(gap<0?-1:1)*(3.2-Math.abs(gap))*.5;
   u.lane=cap(u.lane-push,-10,10);v.lane=cap(v.lane+push,-10,10);
   if(u.star||u.barry)strike(y);if(v.star||v.barry)strike(x);
  }
  this.shots=this.shots.filter(o=>{
   o.d+=o.spd/60;o.age++;
   if(--o.ttl<=0)return false;
   const hit=this.seats.find((p,i)=>!p.time&&i!==o.owner&&!p.s.air&&Math.abs(p.s.distance-o.d)<3.6&&Math.abs(p.s.lane-o.lane)<2.55);
   if(hit){strike(hit);return false;}return true;
  });
  this.seats.slice().sort((a,b)=>(a.time||Infinity)-(b.time||Infinity)||b.s.distance-a.s.distance).forEach((p,i)=>{
   const gained=p.s.position-i-1;
   if(gained>0)p.s.score=(p.s.score||0)+Math.round(20*(p.s.combo||1))*gained;
   p.s.position=i+1;
  });
  if(this.seats.every(p=>p.time||p.bot||p.gone)||t>=10800||this.end&&t>=this.end)this.phase='results';
 }
 handle(a,now=Date.now()){
  const fail=error=>({error});
  if(!a||typeof a!=='object'||typeof a.key!=='string'||!(/^[a-f0-9]{32}$/).test(a.key))return fail('Invalid session');
  const live=p=>!p.bot&&!p.gone&&now-p.last<timeout(this,p);
  if(!this.seats.some(live))this.reset();
  if(this.phase==='lobby'){
   this.seats=this.seats.filter(live);
   if(!this.seats.some(p=>p.key===this.host))this.host=this.seats[0]?.key;
  }
  let me=this.seats.find(p=>p.key===a.key&&!p.gone);
  if(!me){
   if(a.op==='create'){
    if(this.phase!=='empty')return fail('Code already in use. Create another room.');
    if(!valid(a.track,20))return fail('Invalid circuit');
    this.track=a.track;this.host=a.key;this.phase='lobby';
   }else if(a.op!=='join'||this.phase==='empty')return fail('Room unavailable. Check your code.');
   if(this.phase!=='lobby')return fail('This race has already started.');
   if(this.seats.length>=4)return fail('All four seats are taken.');
   const name=String(a.name||'').replace(/[^a-z0-9 ._-]/gi,'').trim().toUpperCase().slice(0,16)||'RACER';
   let label=a.guest?'#'+name:name,n=2;
   while(this.seats.some(p=>p.name===label))label=name.slice(0,9)+'#'+n++;
   me={player:a.racerId,key:a.key,name:label,avatar:valid(a.avatar,15)?a.avatar:null,country:typeof a.country==='string'&&/^[A-Z]{2}$/.test(a.country)?a.country:'',driver:valid(a.driver,15)?a.driver:0,kart:valid(a.kart,15)?a.kart:0,ready:false,input:coast,last:now,entered:now};
   this.seats.push(me);
  }
  me.last=now;
  if(a.op==='leave'){me.gone=true;return {left:true};}
  if(this.quick&&this.phase==='results'){
   if(a.op==='voteAgain')me.again=true;
   if(a.op==='cancelVote')me.again=false;
  }
  if(this.phase==='lobby'){
   if(a.op==='ready')me.ready=true;
   const ready=this.seats.length>=2&&this.seats.every(p=>p.ready);
   if(this.quick){
    if(!ready)this.autoAt=0;
    else if(!this.autoAt)this.autoAt=now+6500;
   }
   if(ready&&(this.quick?(now>=this.autoAt||this.seats.length===4):a.op==='start'&&me.key===this.host)){
    while(this.seats.length<6){
     const i=this.seats.length;
     let driver=i;
     while(this.seats.some(p=>p.driver===driver))driver=(driver+1)%15;
     this.seats.push({bot:true,name:bots[i]+' CPU',driver,kart:driver});
    }
    this.seats.forEach((p,i)=>{p.s=launch(p,this.track,i);p.time=0});
    this.start=now+4600;this.phase='grid';
   }
  }
  if(this.phase==='grid'&&now>=this.start)this.phase='race';
  if(this.phase==='race'){
   for(const p of this.seats)if(!p.bot&&now-p.last>=timeout(this,p))p.gone=true;
   const target=Math.min(this.tick+120,Math.floor((now-this.start)*.06));
   while(this.tick<target&&this.phase==='race')this.step();
   if(Number.isFinite(a.steer)&&Number.isFinite(a.throttle)){
    me.input={steer:cap(a.steer,-1,1),throttle:cap(a.throttle,0,1),brake:!!a.brake,drift:!!a.drift,boost:!!a.boost};
    if(valid(a.fire,1e7)&&a.fire>(me.fired||0)){me.fire=true;me.fired=a.fire;me.back=!!a.back}
   }
  }
  const voters=this.phase==='results'?this.seats.filter(live):[];
  const replay=this.quick&&voters.length>=2&&voters.every(p=>p.again);
  if(this.phase==='results'&&(replay||(!this.quick&&a.op==='rematch'&&me.key===this.host))){
   this.autoAt=0;this.repeat=replay;
   this.seats=this.seats.filter(live);
   for(const p of this.seats){p.again=false;p.entered=now;p.s=null;p.ready=false;p.time=0;p.input=coast;p.fire=false;p.fired=0}
   this.phase='lobby';this.tick=this.end=this.start=0;this.shots=[];
  }
  if(!this.seats.some(p=>p.key===this.host&&live(p)))this.host=me.key;
  return {now,repeat:this.repeat,
   ...(this.phase==='results'&&this.quick?{votes:voters.filter(p=>p.again).length,eligible:voters.length,voted:!!me.again}:{}),
   autoAt:this.autoAt,phase:this.phase,start:this.start,tick:this.tick,track:this.track,host:me.key===this.host,index:this.seats.indexOf(me),
   seats:this.seats.map(p=>({name:p.name,avatar:p.avatar,country:p.country,driver:p.driver,kart:p.kart,ready:p.ready,bot:!!(p.bot||p.gone),time:p.time||0,
    d:p.s?.distance,l:p.s?.lane,v:p.s?.speed,spin:p.s?.spin,item:p.s?.item,shield:p.s?.shield,rank:p.s?.position,air:p.s?.air})),
   self:me.s,shots:this.shots};
 }
}

// One shared public queue. Private room IDs never enter the pool.
// Assign a racer to exactly one game until they leave or time out.
export class QuickPool {
 browse(now){
  const rooms=[];let players=0;
  for(const g of this.games){
   const n=g.seats.filter(p=>!p.bot&&!p.gone&&now-p.last<timeout(g,p)).length;
   players+=n;
   if(n&&g.phase==='lobby'&&n<4&&!g.repeat&&(!g.autoAt||now<g.autoAt))rooms.push({id:g.code,ranked:g.ranked,track:g.track,n})
  }
  return {players,rooms:rooms.slice(0,32)}
 }
 points(key){
  const g=this.byKey.get(key);
  if(!g?.ranked||g.phase!=='results'||g.recorded===g.start)return [];
  const finishers=g.seats.filter(p=>p.player&&p.time&&!p.gone).sort((a,b)=>a.time-b.time);
  // Only acknowledge after the durable outbox commits.
  return finishers.map((p,i)=>[g.code+'-'+g.start,p.player,[10,6,3,1][i],Number(i===0)])
 }

 acknowledge(key,match){const g=this.byKey.get(key);if(g&&match===g.code+"-"+g.start)g.recorded=g.start}
 constructor(){this.games=new Set();this.byKey=new Map();this.sweepAt=0;this.seq=0;}
 handle(a,now=Date.now()){
  if(a?.op==='browse')return this.browse(now);
  if(typeof a?.key!=='string'||!/^[a-f0-9]{32}$/.test(a.key))return {error:'Invalid session'};
  if(now>=this.sweepAt||a.op==='quick'){
   this.sweepAt=now+1000;
   for(const game of this.games){
    let live=0;
    for(const p of game.seats){
     if(p.bot)continue;
     const idle=now-p.last>=timeout(game,p);
     const stalled=game.phase==='lobby'&&!p.ready&&now-p.entered>90000;
     if(p.gone||idle||stalled){
      p.gone=true;
      if(this.byKey.get(p.key)===game)this.byKey.delete(p.key);
     }else live++;
    }
    if(!live)this.games.delete(game);
    else if(game.phase==='lobby')game.seats=game.seats.filter(p=>!p.gone);
   }
  }
  let game=this.byKey.get(a.key);
  if(!game){
   if(a.op!=='quick')return {error:'Session expired. Tap Quick Race to try again.'};
   const ranked=a.ranked===true;
   if(ranked&&!a.racerId)return {error:'Ranked requires a saved username and Global PvP sharing in Profile.'};
   if(ranked&&Array.from(this.games).some(g=>g.ranked&&g.seats.some(p=>!p.gone&&p.player===a.racerId)))return {error:'Already in a ranked race.'};
   game=Array.from(this.games).find(g=>g.ranked===ranked&&(!a.table||a.table===g.code)&&g.phase==='lobby'&&(!g.repeat||g.seats.length<2)&&g.seats.length<4&&(!g.autoAt||now<g.autoAt));
   if(!game){
    if(a.table)return {error:'Room filled. Refresh the public list.'};
    if(this.games.size>=128)return {error:'All races are busy. Try again shortly.'};
    game=new PrivateGrid(true);
    game.ranked=ranked;game.code=now.toString(36)+"-"+(++this.seq);this.games.add(game);
   }
   const labels=['BLAZE','NITRO','DUSK','NOVA','STORM','ECHO','RUSH','BOLT'];
   const chosen=typeof a.publicNick==='string'&&/^[a-z0-9 ._-]{3,16}$/i.test(a.publicNick)?a.publicNick.trim():'';
   a={...a,op:game.seats.length?'join':'create',track:Math.floor(Math.random()*20),avatar:chosen?a.avatar:null,country:chosen?a.country:'',
    name:chosen||labels[Math.floor(Math.random()*labels.length)]+' '+(10+Math.floor(Math.random()*90))};
   this.byKey.set(a.key,game);
  }
  const data=game.handle(a,now);
  if(data.left||data.error)this.byKey.delete(a.key);
  return data;
 }
}
