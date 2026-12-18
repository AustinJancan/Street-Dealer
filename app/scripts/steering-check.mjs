import assert from 'node:assert/strict';
import {steeringRange, startSteering, moveSteering} from '../src/steering.js';
import {traction} from '../src/ride.js';
import {setup, applyAction} from '../src/logic.js';
import {PrivateGrid} from '../src/grid-server.js';

function touch(x, w=390, h=844, sensitivity=1, stick=false) {
  const finger = {};
  const range = steeringRange(w,h,sensitivity,stick);
  startSteering(finger,x);
  return pos=>moveSteering(finger,pos,w,range,stick);
}
for (const [w,h] of [[320,568],[390,844],[430,932],[844,390],[1024,768]]) {
  for (const stick of [false,true]) for (const s of [.6,1,1.5]) {
    const left=touch(w/2,w,h,s,stick), right=touch(w/2,w,h,s,stick);
    for(const dx of [1,2,5,12,26,50,76,116,123,100,93,70,30,0,-20,-80]){
      const l=left(w/2-dx), r=right(w/2+dx);
      assert(Math.abs(l+r)<1e-9 && Math.abs(l)<=1);
      if(dx===123)assert.equal(l,-1);
      if(dx===-80)assert.equal(l,1);
    }
    assert.equal(touch(28,w,h,s,stick)(9),-1);
    assert.equal(touch(w-28,w,h,s,stick)(w-9),1);
  }
}
assert.equal(touch(130)(127),0);
assert(touch(130)(116)<-.45);
assert.equal(touch(130)(100),-1);
const turn=touch(130);
assert.equal(turn(255),1);
assert(turn(225)<-.4);
assert.equal(turn(195),-1);
assert.equal(turn(255),1);
console.log('Symmetric left/right, edge travel, overshoot reversal, drag and stick passed on five layouts at three sensitivity levels.');

for(let track=0;track<20;track++){
  const input=touch(120);
  let s=applyAction(setup(['you']),'you',{type:'sprint',track});
  s={...s,rivals:[],rivalLane:[],speed:65,distance:25,lane:0};
  let side=0;
  for (const dir of [-1,1]){
    const x=dir===-1?65:135, prev=s.lane;
    for(let n=0;n<20;n++){
      side=traction(side,input(x),s.speed,false,false,false);
      s=applyAction(s,'you',{type:'drive',throttle:1,brake:false,boost:false,drift:false,steer:side});
    }
    assert((s.lane-prev)*dir>1, 'solo change of direction, track '+track);
  }
  const grid = new PrivateGrid();
  let now=10000;
  const send=(i,op,steer=0)=>grid.handle({key:String(i).repeat(32),track,driver:i,kart:i,op,steer,throttle:1},now);
  send(1,'create');send(2,'join');send(1,'ready');send(2,'ready');
  now=send(1,'start').start;
  const client=touch(130);
  const initial=send(1,'poll',client(255)).self.lane;
  now+=400;
  const right=send(1,'poll',client(195)).self.lane;
  now+=400;
  const left=send(1,'poll',0).self.lane;
  assert(right>initial && left<right,'online change of direction, track '+track);
}
console.log('Solo and server steering changed lanes both ways across all 20 circuits.');
