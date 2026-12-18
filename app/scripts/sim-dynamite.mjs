import {setup, applyAction} from '../src/logic.js';
const ID='you';
const drive=(s,o={})=>applyAction(s,ID,{type:'drive',steer:0,brake:!!o.brake,drift:false,boost:false,throttle:1});
const racing=(x={})=>({...setup([ID]),phase:'racing',distance:50,rivals:[40,30,20,10,0],tick:0,...x});
const out=[];const ok=(n,c,info='')=>{out.push((c?'PASS ':'FAIL ')+n+(info?'  '+info:''));};
// 1 throw forward, hits rival ahead
{let s=racing({item:'dynamite',fireCd:0,rivals:[190,400,500,600,700],rivalLane:[0,0,0,0,0],lane:0,distance:150});
 s=applyAction(s,ID,{type:'fire'});
 ok('F throws forward',s.dynamites.length===1&&s.dynamites[0].d>s.distance&&s.dynamites[0].spd>0,JSON.stringify(s.dynamites[0]));
 let boom=-1;for(let i=0;i<120;i++){s=drive(s);if(s.explosions.length&&boom<0){boom=i;break;}}
 ok('thrown charge explodes',boom>=0,'tick '+boom);
 ok('blast catches the rival hit',s.rivalStun[0]>0&&s.rivalSpin[0]>0,'stun '+s.rivalStun[0]+' spin '+s.rivalSpin[0]);
 ok('player not hurt by own charge',(s.spin||0)===0&&!s.blastHit);}
// 2 impact before fuse
{let s=racing({item:'dynamite',fireCd:0,rivals:[175,400,500,600,700],rivalLane:[0,0,0,0,0],lane:0,distance:150});
 s=applyAction(s,ID,{type:'fire'});let t=0;while(!s.explosions.length&&t<100){s=drive(s);t++;}
 ok('explodes on contact well before the 90-tick fuse',t<40,'ticks '+t+' fuse left '+s.dynamites.length);}
// 3 brake drop behind
{let s=racing({item:'dynamite',fireCd:0,lane:0,distance:150,rivals:[900,950,1000,1050,1100]});
 s=drive(s,{brake:true});s=applyAction(s,ID,{type:'fire'});
 ok('brake+F drops behind',s.dynamites[0].d<s.distance&&s.dynamites[0].spd===0,JSON.stringify(s.dynamites[0]));
 let t=0;while(!s.explosions.length&&t<200){s=drive(s);t++;}ok('dropped charge blows on fuse',t>=85&&t<=95,'ticks '+t);}
// 4 rival charge hits player
{let s=racing({distance:200,lane:0,rivals:[170,400,500,600,700],rivalLane:[0,0,0,0,0],speed:70,
  dynamites:[{d:204,lane:0,fuse:90,ttl:300,spd:0,owner:1,age:5}]});
 const sp0=s.speed;s=drive(s);
 ok('player touching a rival charge spins out',s.spin>=50&&s.blastHit===1&&s.explosions.length>0,'spin '+s.spin+' speed '+sp0.toFixed(0)+'->'+s.speed.toFixed(0));
 ok('knockback slows the kart',s.speed<sp0*0.6,'speed '+s.speed.toFixed(1));}
// 5 shield eats it
{let s=racing({distance:200,lane:0,shield:1,shieldTicks:200,rivals:[170,400,500,600,700],rivalLane:[0,0,0,0,0],
  dynamites:[{d:204,lane:0,fuse:90,ttl:300,spd:0,owner:1,age:5}]});
 s=drive(s);ok('shield absorbs player blast',s.shield===0&&s.shieldFlash>0&&!(s.spin>0));}
// 6 overdrive immune
{let s=racing({distance:200,lane:0,star:200,rivals:[170,400,500,600,700],rivalLane:[0,0,0,0,0],
  dynamites:[{d:204,lane:0,fuse:90,ttl:300,spd:0,owner:1,age:5}]});
 s=drive(s);ok('overdrive ignores blast',!(s.spin>0)&&!s.blastHit&&s.explosions.length>0);}
// 7 AI throw at player ahead
{let s=racing({distance:230,lane:0,rivals:[200,400,500,600,700],rivalLane:[0,0,0,0,0],rivalItem:['dynamite','','','','']});
 s=drive(s);ok('AI throws at a player just ahead',s.dynamites.length===1&&s.dynamites[0].owner===1&&s.dynamites[0].spd>0,JSON.stringify(s.dynamites[0]||null));}
// 8 AI holds when no target
{let s=racing({distance:700,lane:0,rivals:[200,400,500,600,100],rivalLane:[0,0,0,0,0],rivalItem:['dynamite','','','','']});
 s=drive(s);ok('AI holds dynamite with no target',s.dynamites.length===0&&s.rivalItem[0]==='dynamite');}
// 9 full-race bot sims: do AI ever use dynamite; any NaN
let thrown=0,hitsOnPlayer=0,races=0,nan=0;
for(const track of [0,3,7,11]){for(const seed of [0,1]){
  let s=applyAction(setup([ID]),ID,{type:'sprint',track,kart:0});races++;
  let seen=new Set();
  for(let t=0;t<7200&&s.phase==='racing';t++){
    const before=s.dynamites.length;
    // wiggle lane a bit so the bot meets rivals
    s=applyAction(s,ID,{type:'drive',steer:Math.sin((t+seed*50)/90)*0.6,brake:false,drift:false,boost:false,throttle:1});
    for(const d of s.dynamites){if(d.owner>0&&!seen.has(d.owner+':'+d.age0)){}}
    if(s.dynamites.length>before&&s.dynamites[s.dynamites.length-1].owner>0)thrown++;
    if(!Number.isFinite(s.distance)||!Number.isFinite(s.speed))nan++;
  }
  hitsOnPlayer+=(s.blastHit||0);
}}
ok('8 bot races: no NaN',nan===0,'races '+races);
out.push('INFO AI dynamite uses across '+races+' short races: '+thrown+', blasts that hit the player: '+hitsOnPlayer);
console.log(out.join('\n'));
