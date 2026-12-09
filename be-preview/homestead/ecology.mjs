import {hash} from './terrain.mjs?v=6';
export function ecologyClimate(seed,now=Date.now()){
 const date=new Date(now),month=date.getMonth(),season=month>=2&&month<=4?'spring':month>=5&&month<=7?'summer':month>=8&&month<=10?'autumn':'winter';
 const hour=Math.floor(now/3600000);
 // Lightweight deterministic climate; it has no maintenance requirements or save-side resource effects.
 const wetAt=h=>hash(Math.floor(h/3),Math.floor(h/24),seed+631)<.14;
 return {season,raining:wetAt(hour),recentRain:[2,5,8,11,14,17,20,23].some(i=>wetAt(hour-i))};
}
export const ecologyInterfaces=Object.freeze({observation:'wildlife',catalog:'species',photography:'photo',wildCollection:'harvest',habitat:'reforest',seasons:'climate'});

// Phenology is computed from deterministic climate and object identity; never
// writes a save. Scale is only used by the independent experimental island.
export function plantPhenology(seed,object,now=Date.now(),climate=ecologyClimate(seed,now)){
 const identity=hash(Math.round(object.x*100),Math.round(object.z*100),seed+36),season=climate.season;
 const day=Math.floor(now/86400000),age=(day+Math.floor(identity*365))%365;
 if(object.kind==='tree'){
  if(identity<.10&&age<32)return {stage:'sapling',scale:.24+.76*age/32};
  return {stage:season==='spring'?'flowering':season==='summer'||season==='autumn'?'fruiting':'dormant',scale:1};
 }
 if(object.kind==='flower')return {stage:season==='winter'?'dormant':season==='spring'?'flowering':season==='summer'?'bloom':'seed',scale:season==='winter'?.35:season==='autumn'?.8:1};
 if(object.kind==='mushroom')return {stage:climate.recentRain||climate.raining?'fruiting':'dormant',scale:climate.recentRain||climate.raining?1:.45};
 return {stage:'mature',scale:1};
}
