import {hash} from './terrain.mjs?v=6';
export function ecologyClimate(seed,now=Date.now()){
 const date=new Date(now),month=date.getMonth(),season=month>=2&&month<=4?'spring':month>=5&&month<=7?'summer':month>=8&&month<=10?'autumn':'winter';
 const hour=Math.floor(now/3600000);
 // Lightweight deterministic climate; it has no maintenance requirements or save-side resource effects.
 const wetAt=h=>hash(Math.floor(h/3),Math.floor(h/24),seed+631)<.14;
 return {season,raining:wetAt(hour),recentRain:[2,5,8,11,14,17,20,23].some(i=>wetAt(hour-i))};
}
export const ecologyInterfaces=Object.freeze({observation:'wildlife',catalog:'species',photography:'photo',wildCollection:'harvest',habitat:'reforest',seasons:'climate'});
