import {AIR_TICKS,trackFeatures} from './logic.js';

// The simulation owns the launch line, width and airtime. Both the deck
// and the kart sample the same rising surface up to that exact line.
export const RUN=17, LIP=2.05;
const base=.045;
export const deckHeight=u=>base+(LIP-base)*u*u;
const lipAngle=Math.atan(2*(LIP-base)/RUN);
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const flat=Object.freeze({y:0,pitch:0,deck:0,air:0,approach:0});
export function rideRamp(track,d,lane,remaining){
 if(remaining>0){
   const t=clamp(1-remaining/AIR_TICKS);
   // Continuous height at the edge, then a ballistic arc and a level landing.
   const y=(1-t)*(LIP+14.9*t);
   const pitch=-lipAngle+.39*smooth((t-.08)/.68)-(.39-lipAngle)*smooth((t-.76)/.24);
   return {y,pitch,deck:0,air:t,approach:0};
 }
 const local=((d%1200)+1200)%1200;
 for(const r of trackFeatures(track).ramps){
   const to=r.d-local;
   if(to<0||to>63||Math.abs(lane-r.lane)>=r.w)continue;
   const u=clamp(1-to/RUN);
   return {y:u>0?deckHeight(u):0,pitch:-Math.atan(2*(LIP-base)*u/RUN),deck:u,air:0,approach:1-to/63};
 }
 return flat;
}
// Local opponents have no air field. Remember their crossing tick so
// performance, lateral movement and changes of speed cannot stretch a jump.
export function rivalFlight(cache,track,tick,d,lane){
 if(cache.track!==track||tick<cache.tick||Math.abs(d-cache.d)>60)cache.start=null;
 else if(tick>cache.tick){
   for(const r of trackFeatures(track).ramps){
     const line=Math.floor(d/1200)*1200+r.d;
     if(cache.d<line&&d>=line&&Math.abs(lane-r.lane)<r.w)
      cache.start=tick-(tick-cache.tick)*(d-line)/(d-cache.d);
   }
 }
 Object.assign(cache,{track,tick,d});
 return cache.start==null?0:Math.max(0,cache.start+AIR_TICKS-tick);
}
