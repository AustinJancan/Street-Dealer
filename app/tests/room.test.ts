import { SELF } from 'cloudflare:test';
import {describe,it,expect} from 'vitest';
import * as rules from '../src/logic.js';
type RaceState = {phase:string;tick:number;distance:number;speed:number;lane:number;turbo:number;deliveries:number;hit:number;[key:string]:unknown};
const setup=rules.setup as (players:string[])=>RaceState;
const applyAction=rules.applyAction as (s:RaceState,id:string,a:unknown)=>RaceState;
const {validateAction,isGameOver}=rules;
const input={type:'drive',steer:0,brake:false,boost:false,drift:false};
function race(brake=false,boost=false){let s=applyAction(setup(['you']),'you',{type:'start'});while(!isGameOver(s).over&&s.tick<20000)s=applyAction(s,'you',{...input,brake,boost});return s;}
describe('racing rules',()=>{
it('replays deterministically through three laps',()=>{const a=race(),b=race();expect(a).toEqual(b);expect(a.phase).toBe('finished');expect(a.distance).toBe(3600);expect(a.tick).toBeLessThan(6000);});
it('boost route beats braking and conserves bounded resources',()=>{const clean=race(false,true),bad=race(true);expect(clean.tick).toBeLessThan(bad.tick*.9);expect(clean.turbo).toBeGreaterThanOrEqual(0);expect(clean.turbo).toBeLessThanOrEqual(100)});
it('rejects spectators, invalid input and early movement',()=>{let s=setup(['you']);expect(validateAction(s,'you',input).ok).toBe(false);s=applyAction(s,'you',{type:'start'});expect(validateAction(s,'intruder',input).ok).toBe(false);for(const steer of [NaN,Infinity,2,-2])expect(validateAction(s,'you',{...input,steer}).ok).toBe(false);});
it('does not mutate state and pauses safely',()=>{let s=applyAction(setup(['you']),'you',{type:'start'});const before=JSON.stringify(s);const n=applyAction(s,'you',input);expect(JSON.stringify(s)).toBe(before);expect(n.tick).toBe(1);const p=applyAction(n,'you',{type:'pause'});expect(applyAction(p,'you',input).tick).toBe(1);expect(applyAction(p,'you',{type:'restart'}).phase).toBe('ready')});
it('awards delivery once and applies cone slowdowns',()=>{let s={...setup(['you']),phase:'racing',distance:212,lane:-3.5,speed:45};let n=applyAction(s,'you',input);expect(n.deliveries).toBe(1);n=applyAction(n,'you',input);expect(n.deliveries).toBe(1);const hit=applyAction({...s,distance:131,lane:5},'you',input);expect(hit.hit).toBe(55)});
});
describe('room protocol',()=>{
it('rejects non-websocket requests',async()=>{expect((await SELF.fetch('https://game.test/ws/test')).status).toBe(426)});
it('supports a solo driver and refuses spectator actions',async()=>{const name='race-'+crypto.randomUUID();const open=async(id:string)=>{const r=await SELF.fetch('https://game.test/ws/'+name,{headers:{Upgrade:'websocket'}});expect(r.status).toBe(101);const ws=r.webSocket!;ws.accept();const frames:any[]=[];ws.addEventListener('message',e=>{try{frames.push(JSON.parse(String(e.data)))}catch{}});ws.send(JSON.stringify({type:'join',playerId:id}));for(let i=0;i<50&&!frames.some(f=>f.type==='state');i++)await scheduler.wait(10);return {ws,frames}};const a=await open('alice');const b=await open('bob');expect(a.frames.some(f=>f.view?.phase==='ready')).toBe(true);b.ws.send(JSON.stringify({type:'action',action:{type:'start'}}));await scheduler.wait(50);expect(b.frames.some(f=>f.type==='error')).toBe(true);a.ws.send(JSON.stringify({type:'action',action:{type:'start'}}));await scheduler.wait(50);expect(a.frames.some(f=>f.view?.phase==='racing')).toBe(true);a.ws.close();b.ws.close();});
});