import assert from 'node:assert/strict';
import {PrivateGrid} from '../src/grid-server.js';
for(let track=0;track<20;track++){
 const grid=new PrivateGrid();let now=100000;
 const send=(i,op,extra={})=>grid.handle({key:String(i).repeat(32),op,name:'Vex',driver:i,kart:i,track,...extra},now);
 assert(send(1,'join').error);
 const count=2+track%3;
 for(let i=1;i<=count;i++)assert.equal(send(i,i===1?'create':'join').index,i-1);
 assert(send(6,'create').error);
 if(count===4)assert(send(7,'join').error);
 assert.equal(send(1,'start').phase,'lobby');
 for(let i=1;i<=count;i++)send(i,'ready');
 assert.equal(send(2,'start').phase,'lobby');
 const go=send(1,'start');assert.equal(go.seats.length,6);now=go.start;
 let m;
 for(let j=0;j<1600;j++){
  now+=100;
  for(let i=1;i<=count;i++){
   m=send(i,'poll',{steer:Math.sin(j/6+i),throttle:i===1?1:.6,boost:j%20<10,fire:Math.floor(j/25),drift:j%9===0});
   assert(!m.error);assert(Number.isFinite(m.self.distance+m.self.lane));
  }
  if(m.phase==='results')break;
 }
 assert.equal(m.phase,'results');assert.equal(new Set(m.seats.map(p=>p.rank)).size,6);
 assert.deepEqual(send(1,'poll').seats,m.seats);
 assert.equal(send(1,'rematch').phase,'lobby');
 send(1,'leave');assert.equal(send(2,'poll').host,true);
}
console.log('20 rooms passed: host controls, 2–4 drivers, AI, placement, rematch and migration');
