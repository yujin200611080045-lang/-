import {ecologyClimate,seasonPreview} from './ecology.mjs?v=4';
const clamp=v=>Math.max(0,Math.min(1,v));
export function readEnvironmentPreview(value={}){
 return {hour:typeof value.hour==='number'&&Number.isFinite(value.hour)?Math.max(0,Math.min(23.75,value.hour)):null,weather:['clear','cloudy','rain','snow','mist'].includes(value.weather)?value.weather:'auto'};
}
export function environmentPreview(seed,season,value,now=Date.now()){
 const {hour,weather}=readEnvironmentPreview(value);
 if(!season&&hour===null&&weather==='auto')return null;
 const natural=ecologyClimate(seed,now),base=seasonPreview(seed,season,now)??natural,c={...base};
 const h=hour??natural.localHour;
 Object.assign(c,{localHour:h,daylight:clamp((Math.sin((h-6)*Math.PI/12)+.09)*1.7),dawn:clamp(1-Math.abs(h-6.1)/2),dusk:clamp(1-Math.abs(h-18)/2),night:h>=20||h<5});
 if(weather!=='auto')Object.assign(c,{weather,raining:weather==='rain',snowing:weather==='snow',cloudy:weather==='cloudy',mist:weather==='mist',snow:weather==='snow'?.75:base.snow,moisture:weather==='rain'?.85:weather==='clear'?.36:base.moisture});
 return {...c,preview:true};
}
