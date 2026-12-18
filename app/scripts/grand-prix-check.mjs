import assert from 'node:assert/strict';
import {QuickPool} from '../src/grid-server.js';
import {medals,recordDay} from '../src/rewards.js';
const day=86400000,p={};
for(const n of [11,11,12,13,15])recordDay(p,n*day);
assert.deepEqual([p.streak,p.longest],[1,3]);
assert.deepEqual(medals([0,1,2,3]),['Starter Cup']);
assert.equal(medals(Array.from({length:16},(_,i)=>i)).length,4);
for(const count of [2,3,4]){
 const pool=new QuickPool();
 let t=1000;
 const send=(k,op='poll')=>pool.handle({key:k.toString(16).padStart(32,'0'),op,driver:k,kart:k,track:0,throttle:1,steer:0},t);
 const racers=Array.from({length:count},(_,i)=>i+1);
 const track=send(1,'quick').track;
 for(const id of racers.slice(1))send(id,'quick');
 for(let repeat=0;repeat<2;repeat++){
  for(const id of racers)send(id,'ready');
  if(count<4)t+=6900;
  assert.equal(send(1).phase,'grid');
  for(let i=0;i<1500;i++){
    t+=150;
    const list=racers.map(k=>send(k));
    if(list.every(d=>d.phase==='results'))break;
  }
  assert.equal(send(1).phase,'results');
  assert.equal(send(1,'voteAgain').votes,1);
  assert.equal(send(1,'voteAgain').votes,1);
  assert.equal(send(1,'cancelVote').votes,0);
  for(const id of racers.slice(0,-1))assert.equal(send(id,'voteAgain').phase,'results');
  const lobby=send(count,'voteAgain');
  assert(lobby.repeat&&lobby.phase==='lobby'&&lobby.tick===0&&lobby.autoAt===0&&lobby.track===track);
  assert(lobby.seats.every(s=>!s.time&&!s.ready&&!s.bot));
  assert.equal(lobby.seats.length,count);
  assert.equal(send(8,'quick').seats.length,1);
  send(8,'leave');
  assert.equal(send(1).seats.length,count);
 }
}
console.log('Two rounds per public grid size passed. Vote, cancel, duplicate, clean restart, roster isolation, cups and UTC streaks passed.');
