import assert from 'node:assert/strict';
import {setup,applyAction,DRAFT_TICKS,PASS_TICKS,inWake,validateAction} from '../src/logic.js';
import {PrivateGrid} from '../src/grid-server.js';
import {adapt} from '../src/ride.js';
const drive={type:'drive',steer:0,drift:false,throttle:1,brake:false,boost:false};
const act=(s,a)=>applyAction(s,'you',a);
const start=track=>act(act(setup(['you']),{type:'select',track,driver:0,kart:0}),{type:'start'});
assert(inWake(0,0,10,1));
assert(!inWake(0,0,10,4));
assert(!inWake(0,0,4,0));
assert(!inWake(20,0,0,1));
const m={frames:0,acc:0,streak:0};
let ratio=1.25;
for(let i=0;i<21;i++)ratio=adapt(m,.1,ratio,true,1.25);
assert(ratio<1.25,'slow frames must count');
for(let track=0;track<20;track++){
 const s=start(track);
 const prepare=(x,gap=15)=>({...x,speed:70,rivals:[x.distance+gap],rivalLane:[x.lane],rivalStun:[0],rivalItem:[''],rivalCd:[600]});
 const test={...prepare(s),draft:DRAFT_TICKS-1};
 const pass=act(test,drive);
 assert.equal(pass.draftBoost,PASS_TICKS);
 assert.equal(pass.passes,1);
 assert.equal(act(test,{...drive,brake:true}).draft,0);
 assert.equal(act({...test,spin:2},drive).draft,0);
 assert.equal(act({...test,air:12},drive).draft,0);
 assert.equal(act({...test,rivalLane:[-8]},drive).draftBoost,0);
 assert.equal(act({...test,rivals:[]},{...drive,gridWake:true}).draftBoost,0);
 const next=act(prepare(pass),drive);
 assert.equal(next.draftBoost,PASS_TICKS-1);
 assert.equal(next.draft,0);
 assert(next.speed>act({...test,rivals:[]},drive).speed);
 const g=new PrivateGrid(),handle=(i,op)=>g.handle({key:String(i).repeat(32),driver:i,kart:i,op,track},10000);
 handle(1,'create');handle(2,'join');handle(1,'ready');handle(2,'ready');handle(1,'start');
 const a=g.seats[0],b=g.seats[1];
 a.s={...a.s,draft:DRAFT_TICKS-1,lane:0,distance:54,speed:70};
 b.s={...b.s,lane:0,distance:69,speed:70};
 g.step();assert.equal(a.s.draftBoost,PASS_TICKS);assert.equal(b.s.draftBoost,0);
 let z=s;
 const trace=[];
 while(z.phase==='racing'&&z.tick<4800){
  const x={...drive,steer:+Math.max(-1,Math.min(1,-z.lane*.2)).toFixed(3)};
  assert(validateAction(z,'you',x).ok);
  trace.push(x);z=act(z,x);
 }
 assert.equal(z.phase,'finished');
 assert.deepEqual(JSON.parse(JSON.stringify(trace)).reduce(act,start(track)),z);
}
console.log('20 circuits passed. Full races, replay parity, online wake, drift and collision exclusions, slow-frame fallback.');
