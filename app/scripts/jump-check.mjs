import assert from 'node:assert/strict';
import {setup,applyAction,trackFeatures,AIR_TICKS,LAND_TICKS} from '../src/logic.js';
import {RUN,LIP,deckHeight,rideRamp,rivalFlight} from '../src/jump-motion.js';

const drive=(s,drift=false)=>applyAction(s,'you',{type:'drive',steer:0,throttle:1,brake:false,boost:false,drift});
for(let track=0;track<20;track++){
  const features=trackFeatures(track);
  assert.equal(features.ramps.length,2);
  for(const {d,lane,w} of features.ramps){
    const sample=(x,remaining=0)=>rideRamp(track,x,lane,remaining);
    for(let lap=0;lap<3;lap++){
      const line=d+1200*lap;
      assert.equal(sample(line-RUN).y,0);
      for(let j=1;j<=16;j++){
        const pose=sample(line-RUN*(1-j/16));
        assert.equal(pose.y,deckHeight(j/16));
        assert(pose.pitch<0);
      }
      for(const side of [-1,1])assert.equal(rideRamp(track,line-2,lane+side*w,0).y,0);
      assert.equal(sample(line).y,LIP);
      const launch=sample(line+.2,AIR_TICKS);
      assert.equal(launch.y,LIP);
      assert.equal(launch.pitch,sample(line).pitch);
      assert(sample(line+27,AIR_TICKS/2).y>4.6);
      assert.equal(sample(line+50).y,0);
      assert.equal(sample(line+50).pitch,0);
      const cache={};
      assert.equal(rivalFlight(cache,track,30,line-1,0),0);
      assert.equal(rivalFlight(cache,track,32,line+1,0),AIR_TICKS-1);
      assert.equal(rivalFlight(cache,track,32+AIR_TICKS,line+49,0),0);
      const chosen=applyAction(setup(['you']),'you',{type:'select',track,driver:0,kart:0});
      const base=applyAction(chosen,'you',{type:'start'});
      let s=drive({...base,distance:line-.3,lane,speed:80});
      assert.equal(s.air,AIR_TICKS);
      let duration=0;while(s.air&&duration<AIR_TICKS*2)s=drive(s,++duration===9);
      if(track===10)assert(duration>AIR_TICKS&&duration<=Math.ceil(AIR_TICKS*4/3));else assert.equal(duration,AIR_TICKS);
      assert.equal(s.air,0);
      assert.equal(s.landBoost,LAND_TICKS);
      assert.equal(s.tricks,1);
      assert.equal(s.landings,1);
    }
  }
}
console.log('All 40 ramps x 3 laps passed. Checked slopes, bypass lanes, launch, flight, rival motion, trick and landing boost.');
