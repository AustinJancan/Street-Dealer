import assert from 'node:assert/strict';
import {renderPlan,sceneRatio,adapt,qualityLevels} from '../src/ride.js';

const phone=mode=>renderPlan(mode,true,390,844,3);
const start=p=>sceneRatio(p.level,true,p.cap);
assert.equal(start(phone('auto')),1);
assert.equal(start(phone('performance')),1);
assert.equal(start(phone('balanced')),1.2);
assert.equal(start(phone('ultra')),3);
const p=phone('auto');
let ratio=start(p);
function run(fps,n){
  for(let i=0;i<n;i++)ratio=adapt(p,1/fps,ratio,true,p.cap);
}
for(const bad of [0,-1,Infinity,NaN])assert.equal(adapt(p,bad,ratio,true,p.cap),1);
run(30,17);
assert.equal(p.effects,0);
assert.equal(ratio,1,'one slow sample should only reduce decorative work');
run(30,17);
assert.equal(ratio,.85);
assert.equal(p.level,0);
run(60,120);
assert.equal(ratio,.85,'short recovery should not keep reallocating the buffer');
run(60,1200);
assert.equal(ratio,1.2);
assert.equal(p.effects,2);
const fast=phone('performance');
let r=start(fast);
for(let i=0;i<2000;i++)r=adapt(fast,1/120,r,true,fast.cap);
assert.equal(fast.effects,1);
assert.equal(r,1);
// Even when the average frame rate looks fine, repeated long frames matter.
for(let i=0;i<120;i++)r=adapt(fast,i%5===0?1/30:1/120,r,true,fast.cap);
assert.equal(fast.level,0);
for(const touch of [false,true]){
  for(const mode of ['auto','performance','balanced','ultra']){
    const m=renderPlan(mode,touch,844,390,3);
    let px=sceneRatio(m.level,touch,m.cap);
    for(let i=0;i<3000;i++){
      px=adapt(m,[1/60,1/20,1/120,.1,1/59][Math.floor(i/300)%5],px,touch,m.cap);
      assert(px>0&&px<=m.cap&&m.effects<=m.level&&m.level<=m.ceiling);
      assert(qualityLevels[m.effects].particles>0);
    }
  }
}
console.log('Auto, manual profiles, uneven frames, cooldown and recovery passed.');

assert.equal(start(renderPlan('ultra',false,1920,1080,1)),2);
assert.equal(start(renderPlan('ultra',false,3840,2160,2)),1);
