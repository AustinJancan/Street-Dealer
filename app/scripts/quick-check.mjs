import assert from 'node:assert/strict';
import {QuickPool} from '../src/grid-server.js';
let pool=new QuickPool(),t=1000;
const send=(k,op='poll')=>pool.handle({key:k.toString(16).padStart(32,'0'),name:'PRIVATE',op,driver:1,kart:1,track:8,throttle:1,steer:0},t);
assert(send(10,'join').error);
const one=send(1,'quick');
assert(!JSON.stringify(one).includes('PRIVATE'));
assert.equal(send(1,'ready').phase,'lobby');
t+=9000;
assert.equal(send(1,'start').phase,'lobby');
assert.equal(send(2,'quick').track,one.track);
const ready=send(2,'ready');
assert(ready.autoAt>t);
t+=1000;
assert.equal(send(1,'start').phase,'lobby');
send(2,'leave');
assert.equal(send(1).autoAt,0);
send(3,'quick');t=send(3,'ready').autoAt+10;
assert.equal(send(1).phase,'grid');
assert.equal(send(1).seats.length,6);
for(let k=4;k<=7;k++){assert.equal(send(k,'quick').seats.length,k-3);send(k,'ready')}
assert.equal(send(7).phase,'grid');
assert.equal(send(8,'quick').seats.length,1);
for(let i=0;i<1400;i++){
 t+=100;
 const a=send(1),b=send(3);
 if(a.phase==='results'){assert.deepEqual(a.seats,b.seats);break}
}
assert.equal(send(1).phase,'results');
assert.equal(send(1,'rematch').phase,'results');
t+=66000; // An unready seat gets extra time to load.
assert.equal(send(9,'quick').seats.length,1);
assert(send(8).error);
console.log('Quick Race passed: privacy, minimum two, countdown, leave, four-seat cap, isolation, results and expiry.');
pool=new QuickPool();
send(1,'quick');send(2,'quick');t+=39000;
assert.equal(send(1,'ready').seats.length,2);
assert(send(2,'ready').autoAt>t);
t+=6700;
assert.equal(send(1).phase,'grid');
console.log('Slow simultaneous 3D loads retain both seats.');
send(2);t+=24000;
assert.equal(send(1).phase,'race');
assert.equal(send(2).seats.filter(s=>!s.bot).length,2);
console.log('Cold starting grid retains racers through first shader compilation.');

// Only an explicit public nickname enables profile art and country in Quick Race.
{
 const lobby=new QuickPool();
 const req={op:'quick',driver:1,kart:1,avatar:1,country:'US',name:'PRIVATE'};
 const first=lobby.handle({...req,key:'a'.repeat(32)},100);
 assert(!JSON.stringify(first).includes('PRIVATE'));
 assert.equal(first.seats[0].avatar,null);
 assert.equal(first.seats[0].country,'');
 const second=lobby.handle({...req,key:'b'.repeat(32),publicNick:'Jetstream'},130);
 assert.equal(second.seats[1].name,'JETSTREAM');
 assert.equal(second.seats[1].avatar,1);
 assert.equal(second.seats[1].country,'US');
 console.log('Global PvP public profile opt-in verified');
}
