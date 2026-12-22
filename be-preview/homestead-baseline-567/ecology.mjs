import {hash} from './terrain.mjs?v=6';
import {fruitSeason} from './temperate.mjs?v=1';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function ecologyClimate(seed,now=Date.now()){
 const date=new Date(now),month=date.getMonth(),season=month>=2&&month<=4?'spring':month>=5&&month<=7?'summer':month>=8&&month<=10?'autumn':'winter';
 const hour=Math.floor(now/3600000),localHour=date.getHours()+date.getMinutes()/60,day=date.getDate();
 const wetAt=h=>hash(Math.floor(h/3),Math.floor(h/24),seed+631)<.19;
 const recentRain=[2,5,8,11,14,17,20,23].some(i=>wetAt(hour-i));
 const wet=wetAt(hour),winter=season==='winter',snowing=wet&&winter, raining=wet&&!winter;
 const cloudy=!wet&&hash(Math.floor(hour/3),1,seed+711)<.32;
 const mist=!wet&&localHour>=5&&localHour<8&&(recentRain||hash(Math.floor(hour/24),3,seed+944)<.55);
 const daylight=clamp((Math.sin((localHour-6)*Math.PI/12)+.09)*1.7);
 const dawn=clamp(1-Math.abs(localHour-6.1)/2),dusk=clamp(1-Math.abs(localHour-18.0)/2);
 const transition=clamp(day/7),autumn=season==='autumn'?clamp((month-8+day/30)/2.4):0;
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 const leafiness=winter?0:season==='autumn'?1-smooth((month-8+(day-1)/30)/3):season==='spring'?smooth((month-2+(day-1)/30)/2.4):1;
 const greenup=season==='spring'?Math.max(.25,transition):0;
 const snow=winter?(.44+.36*hash(Math.floor(hour/24),2,seed+714))*(month===11?transition:1):0;
 const moisture=clamp(.36+(recentRain?.28:0)+(raining?.28:0));
 return {season,raining,snowing,cloudy,mist,recentRain,daylight,dawn,dusk,leafiness,autumn,greenup,snow,moisture,localHour,night:localHour>=20||localHour<5,wind:.25+.7*hash(Math.floor(hour/3),9,seed+478),weather:snowing?'snow':raining?'rain':mist?'mist':cloudy?'cloudy':'clear'};
}
export const ecologyInterfaces=Object.freeze({observation:'wildlife',catalog:'species',photography:'photo',wildCollection:'harvest',habitat:'reforest',seasons:'climate'});
export function plantPhenology(seed,object,now=Date.now(),climate=ecologyClimate(seed,now)){
 if(!object)return {stage:'mature',scale:1};
 const identity=hash(Math.round(object.x*100),Math.round(object.z*100),seed+36),season=climate.season;
 const day=Math.floor(now/86400000),age=(day+Math.floor(identity*365))%365;
 if(object.kind==='tree'){
  if(identity<.10&&age<32)return {stage:'sapling',scale:.24+.76*age/32};
  return {stage:season==='spring'?'flowering':fruitSeason(object.species,season)?'fruiting':season==='winter'?'dormant':'mature',scale:1};
 }
 if(object.kind==='flower')return {stage:season==='winter'?'dormant':fruitSeason(object.species,season)?'fruiting':season==='spring'||season==='summer'?'flowering':'seed',scale:season==='winter'?.22:season==='autumn'?.65:1};
 if(object.kind==='shrub')return {stage:fruitSeason(object.species,season)?'fruiting':season==='spring'?'flowering':season==='winter'?'dormant':'mature',scale:season==='winter'?.72:1};
 if(object.kind==='mushroom')return {stage:climate.recentRain||climate.raining?'fruiting':'dormant',scale:climate.recentRain||climate.raining?1:.35};
 if(object.kind==='fern')return {stage:season==='winter'?'dormant':'mature',scale:season==='winter'?.45:1};
 return {stage:'mature',scale:1};
}

export function seasonPreview(seed,season,now=Date.now()){const month={spring:3,summer:6,autumn:9,winter:0}[season];if(month===undefined)return null;const date=new Date(now);date.setMonth(month,15);date.setHours(12,0,0,0);return {...ecologyClimate(seed,date.getTime()),preview:true}}
