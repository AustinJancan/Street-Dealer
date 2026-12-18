import assert from 'node:assert/strict';
import {traction, adapt} from '../src/ride.js';
import {setup,applyAction,validateAction,zoneAt} from '../src/logic.js';
for (const touch of [true,false]) {
  const m = {acc:0,frames:0,streak:0};
  const cap=touch?1.25:2;
  let ratio=cap;
  function run(fps,seconds) {
    for(let i=0;i<fps*seconds;i++) ratio=adapt(m,1/fps,ratio,touch,cap);
  }
  run(30,1); assert.equal(ratio,cap);
  run(30,12); assert.equal(ratio,touch?.85:1);
  run(60,45); assert.equal(ratio,cap);
}
assert(traction(1,0,80,true,false,false)>traction(1,0,80,false,false,false));
assert(traction(1,-1,80,true,false,false)<0);
for(let track=0;track<20;track++){
  const start=()=>applyAction(setup(['you']),'you',{type:'sprint',track});
  let s=start(),side=0;
  const trace=[];
  for(let i=0;i<4800 && s.phase==='racing';i++){
    const drift=i%180<75;
    side=traction(side,Math.sin(i/24),s.speed,drift,zoneAt(track,s.distance)?.kind==='ice',s.air>0);
    const a={type:'drive',steer:+side.toFixed(3)||0,throttle:1,brake:false,boost:i%200<20,drift};
    assert(validateAction(s,'you',a).ok);
    trace.push(a);
    s=applyAction(s,'you',a);
    assert(Number.isFinite(s.lane+s.speed+s.distance));
  }
  assert.equal(s.phase,'finished');
  assert.deepEqual(JSON.parse(JSON.stringify(trace)).reduce((r,a)=>applyAction(r,'you',a),start()),s);
}
console.log('20 sprint simulations with replay parity, traction and resolution checks passed');
