import assert from 'node:assert/strict';
import {applyAction,setup,shortcutOpen,tideEdge,trackFeatures} from '../src/logic.js';
import {dailyTrackIndex} from '../src/daily.js';
import {QuickPool} from '../src/grid-server.js';

const track=15;
const act=(state,a)=>applyAction(state,'you',a);
const grid=act(act(setup(['you']),{type:'select',track,kart:0,driver:0}),{type:'start'});
assert.equal(grid.track,track);
assert.equal(grid.laps,3);
assert.equal(dailyTrackIndex('2026-12-14'),11);
const drive={type:'drive',steer:0,brake:false,throttle:1,boost:false,drift:false};
assert.equal(trackFeatures(track).ramps.length,2);
for(let d=91;d<=188;d+=3){
 const tick=Math.round(40+(d-91)*.62);
 assert(shortcutOpen(track,d,6,false,tick));
 assert(!shortcutOpen(track,d,6,false,tick+182));
 assert(Math.abs(tideEdge(d,tick)-tideEdge(d+2400,tick)-2.35)<.001);
}
assert(!shortcutOpen(track,88,6,true,43));
assert(!shortcutOpen(track,191,6,true,90));
assert(tideEdge(743,400)<0);
const sample=tick=>act({...grid,tick,distance:118,speed:64,lane:6,rivals:[],rivalLane:[]},drive);
const dry=sample(60),wet=sample(242);
assert(dry.distance>wet.distance+.25);
assert(dry.speed>wet.speed);
assert.equal(dry.lane,wet.lane);
assert.equal(dry.cutTicks,1);

function run(){
 let s=grid;
 const jumps=new Set();
 let boosted=false;
 while(s.phase==='racing'&&s.tick<6000){
   const d=s.distance%1200;
   const aim=d<134?-3.5:0;
   const steer=Math.max(-1,Math.min(1,(aim-s.lane)*.4));
   s=act(s,{...drive,steer,drift:s.air>0&&s.air<32});
   if(s.air)jumps.add(Math.floor(s.distance/1200)*2+(d>600?1:0));
   if(s.landBoost)boosted=true;
 }
 assert.equal(s.phase,'finished');
 assert(jumps.size>=5);
 assert(boosted);
 return s;
}
const finish=run();
assert.deepEqual(run(),finish);
const random=Math.random;
try{
 Math.random=()=>.775;
 const pool=new QuickPool();
 const join=key=>pool.handle({key:key.repeat(32),op:'quick',driver:0,kart:0},5000);
 assert.equal(join('a').track,track);
 assert.equal(join('b').track,track);
}finally{Math.random=random}
console.log('Belmont: open/closed cut, surf drag, high tide, landing boosts, three laps and Quick Race passed.',finish.tick,'ticks,',finish.jumps,'jumps');
