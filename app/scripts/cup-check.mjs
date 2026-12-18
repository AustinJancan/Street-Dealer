import {awardRace,awardOnline} from '../src/league.js';
import {unlocked} from '../src/customs.js';
import {setup,applyAction,trackFeatures,encounter,eventLane} from '../src/logic.js'
import assert from 'node:assert/strict'
const mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>mem[k]=v};globalThis.window={dispatchEvent(){}};
assert(!unlocked(1));mem['sd-story-v1']='{"next":8}';assert(unlocked(2)&&!unlocked(3));delete mem['sd-story-v1'];
mem['sd-career.v1']=JSON.stringify({stars:[0,1,2,3].map(()=>({place:true}))});assert(unlocked(1)&&!unlocked(2));
for(let t=0;t<20;t++){
 const go=(s,a)=>applyAction(s,'you',a);
 const s=go(go(setup(['you']),{type:'select',track:t,driver:0,kart:0}),{type:'start'});
 const test=(d,l)=>go({...s,distance:d-.3,speed:80,lane:l},{type:'drive',throttle:1,steer:0,drift:false,brake:false,boost:false});
 const lane=eventLane(t,1);
 if(t===16){
   assert.equal(trackFeatures(t).hazards.length,0);
   assert(!test(encounter(t),lane).eventMiss&&!test(encounter(t),lane).eventClear);
 }else{
 assert(test(encounter(t),lane).eventMiss);
 assert(test(encounter(t),lane>0?-6:6).eventClear);
 }
 assert(test(1090,t%2?-6:6).parcel);
 awardRace(0,t,{position:1,tricks:1,eventClear:3,parcel:true})
}
awardOnline({time:2,rank:1},[{},{}]);
const a=JSON.parse(mem['sd-league-v1']);assert(a.streak===1&&a.champ===1&&Object.keys(a.boxes).length===20&&a.weekly===5);console.log('PASS league, old saves, cups, 19 events, Lab clear, 20 pickups')
