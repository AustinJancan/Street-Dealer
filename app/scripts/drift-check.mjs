import {setup,applyAction} from '../src/logic.js';
import assert from 'node:assert/strict';
const act=(s,a)=>applyAction(s,'you',a);
const init=()=>({...act(act(setup(['you']),{type:'select',track:0,kart:0,driver:0}),{type:'start'}),speed:67,distance:110,rivals:[]});
const turn=(s,v,drift=true)=>act(s,{type:'drive',steer:v,brake:false,throttle:1,boost:false,drift});
let a=init(),b=init();for(let i=0;i<110;i++){a=turn(a,i%2?.35:-.35);b=turn(b,.65)}
console.log('alternating vs sustained',a.drift,b.drift,a.driftTier,b.driftTier,b.lane);assert.equal(a.drift,0);assert(b.driftTier>=2);
let saved=b.drift;for(let i=0;i<4;i++)b=turn(b,-.2);assert.equal(b.drift,saved);b=turn(b,0,false);assert(b.mini>0);console.log('grace + release',b.mini)
const near={...act(act(setup(['you']),{type:'select',track:18,kart:0,driver:0}),{type:'start'}),distance:3599.95,speed:85,lane:-8,rivals:[3300,3400,3500,3540,3599],rivalLane:[0,1,2,3,5]};
const finish=turn(near,0,false);
assert.equal(finish.position,1);
assert(finish.finishDistance>=finish.rivals[4]&&finish.rivals[4]>finish.distance);
console.log('Photo finish order preserved');
