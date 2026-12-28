import {channelAt,pondDistance,clamp} from './terrain.mjs?v=6';
export const soundChannels={birds:'鸟鸣',insects:'虫鸣',stream:'流水',waves:'海浪',wind:'风吹树叶',rain:'雨声'};
export function readAmbience(value){
 return {enabled:value?.enabled===true,volumes:Object.fromEntries(Object.keys(soundChannels).map(k=>[k,Number.isFinite(value?.volumes?.[k])?clamp(value.volumes[k],0,1):({birds:.28,insects:.12,stream:.35,waves:.25,wind:.18,rain:.38})[k]]))};
}
export function createAmbience(world,initial,signal){
 let settings=readAmbience(initial),context,paused=false,disposed=false,pending=false,position=null;
 const tracks=new Map();
 let weather=null,sheltered=false,rainLoading=false,rainRetry=0,stopRain;
 const raining=()=>{const c=weather??world.climate?.();return !!c?.raining&&!c.snowing};
 async function loadRain(){
  if(rainLoading||Date.now()<rainRetry||tracks.has('rain'))return;
  rainLoading=true;
  try{
   const response=await fetch(new URL('./assets/audio/rain.mp3',import.meta.url),{signal});
   if(!response.ok)throw Error(response.status);
   const buffer=await context.decodeAudioData(await response.arrayBuffer());
   if(disposed||paused||document.hidden||!settings.enabled||!settings.volumes.rain||!raining())return;
   const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
   source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.Q.value=.35;
   gain.gain.value=0;source.connect(filter).connect(gain).connect(context.destination);
   source.start(0,Math.random()*buffer.duration);tracks.set('rain',{source,filter,gain});
   gains();
  }catch(error){
   rainRetry=Date.now()+30000;
   if(!disposed&&error.name!=='AbortError')console.warn('Ambience rain',error.message);
  }finally{rainLoading=false}
 }
 function releaseRain(){
  clearTimeout(stopRain);stopRain=null;
  const t=tracks.get('rain');if(!t)return;
  tracks.delete('rain');t.source.stop();t.source.disconnect();t.filter.disconnect();t.gain.disconnect();
 }
 function rainGain(){
  const active=settings.enabled&&!paused&&!document.hidden&&settings.volumes.rain>0&&raining();
  const t=tracks.get('rain');
  if(!t){if(active)void loadRain();return}
  if(active){
   clearTimeout(stopRain);stopRain=null;
   t.filter.frequency.setTargetAtTime(sheltered?2700:11000,context.currentTime,.25);
   t.gain.gain.setTargetAtTime(settings.volumes.rain*(sheltered?.54:1),context.currentTime,.48);
  }else if(paused||document.hidden)releaseRain();
  else if(!stopRain){
   const fade=settings.enabled&&settings.volumes.rain>0 ? .32 : .025;
   t.gain.gain.setTargetAtTime(0,context.currentTime,fade);
   stopRain=setTimeout(releaseRain,fade*7000);
  }
 }
 function gains(){
  if(!context||disposed)return;
  rainGain();
  const land=position?world.terrain.sample(position.x,position.z):null,hour=new Date().getHours(),night=hour>=20||hour<5;
  const climate=weather??world.climate?.();
  const wet=position?world.terrain.experimental?world.terrain.waterDistance(position.x,position.z):Math.min(Math.abs(pondDistance(position.x,position.z)),Math.abs(channelAt(position.x,position.z).edge)):10;
  for(const [key,track] of tracks){
   if(key==='rain')continue;
   const proximity=key==='stream'?clamp(1-wet/22,.08,1):key==='waves'?clamp(1-(land?.shore??25)/32,.06,1):key==='insects'?(climate?.season==='winter'?.025:climate?.raining?.08:night?1:.22):key==='birds'?(climate?.raining?.18:night?.10:1):key==='wind'?(climate?.wind??.65):1;
   track.gain.gain.setTargetAtTime(settings.enabled&&!paused&&!document.hidden?settings.volumes[key]*proximity:0,context.currentTime,.4);
  }
 }
 async function start(){
  if(disposed||paused||!settings.enabled||document.hidden||pending)return;
  const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;if(!Audio)return;
  pending=true;
  try{context??=new Audio();await context.resume()}catch{pending=false;return}
  if(disposed||paused||!settings.enabled){pending=false;return}
  rainGain();
  await Promise.all(Object.keys(soundChannels).map(async key=>{
   if(key==='rain'||tracks.has(key))return;
   try{
    const response=await fetch(new URL('./assets/audio/'+key+'.mp3',import.meta.url),{signal});
    if(!response.ok)throw Error(response.status);
    const buffer=await context.decodeAudioData(await response.arrayBuffer());
    if(disposed)return;
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.loop=true;gain.gain.value=0;source.connect(gain).connect(context.destination);source.start(0,Math.random()*buffer.duration);tracks.set(key,{source,gain});
   }catch(error){if(!disposed&&error.name!=='AbortError')console.warn('Ambience',key,error.message)}
  }));pending=false;gains();
 }
 function apply(value){settings=readAmbience(value);gains();if(settings.enabled)start()}
 function sleep(value){paused=value;gains();if(context){if(value||document.hidden)context.suspend().catch(()=>{});else if(settings.enabled)context.resume().catch(()=>{})}}
 let counter=0;
 function update(view,climate,inside=false){
  const changed=weather?.raining!==climate?.raining||weather?.snowing!==climate?.snowing;
  position=view;weather=climate;
  if(context&&(changed||++counter%20===0)){
   sheltered=settings.enabled&&raining()&&(typeof inside==='function'?inside(view):inside);
   gains();
  }
 }
 function dispose(){if(disposed)return;disposed=true;releaseRain();for(const t of tracks.values()){try{t.source.stop()}catch{}t.source.disconnect();t.gain.disconnect()}tracks.clear();context?.close().catch(()=>{})}
 document.addEventListener('visibilitychange',()=>{sleep(paused)},{signal});
 return {start,apply,sleep,update,dispose};
}
