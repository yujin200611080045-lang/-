import {channelAt,pondDistance,clamp} from './terrain.mjs?v=6';
export const soundChannels={birds:'鸟鸣',insects:'虫鸣',stream:'流水',waves:'海浪',wind:'风吹树叶'};
export function readAmbience(value){
 return {enabled:value?.enabled===true,volumes:Object.fromEntries(Object.keys(soundChannels).map(k=>[k,Number.isFinite(value?.volumes?.[k])?clamp(value.volumes[k],0,1):({birds:.28,insects:.12,stream:.35,waves:.25,wind:.18})[k]]))};
}
export function createAmbience(world,initial,signal){
 let settings=readAmbience(initial),context,paused=false,disposed=false,pending=false,position=null;
 const tracks=new Map();
 function gains(){
  if(!context)return;
  const land=position?world.terrain.sample(position.x,position.z):null,hour=new Date().getHours(),night=hour>=20||hour<5;
  const climate=world.climate?.();
  const wet=position?world.terrain.experimental?world.terrain.waterDistance(position.x,position.z):Math.min(Math.abs(pondDistance(position.x,position.z)),Math.abs(channelAt(position.x,position.z).edge)):10;
  for(const [key,track] of tracks){
   const proximity=key==='stream'?clamp(1-wet/22,.08,1):key==='waves'?clamp(1-(land?.shore??25)/32,.06,1):key==='insects'?(climate?.season==='winter'?.025:climate?.raining?.08:night?1:.22):key==='birds'?(climate?.raining?.18:night?.10:1):key==='wind'?(climate?.wind??.65):1;
   track.gain.gain.setTargetAtTime(settings.enabled&&!paused&&!document.hidden?settings.volumes[key]*proximity:0,context.currentTime,.4);
  }
 }
 async function start(){
  if(disposed||paused||!settings.enabled||document.hidden||pending)return;
  const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;if(!Audio)return;
  if(!context)context=new Audio();
  try{await context.resume()}catch{return}
  if(disposed||!settings.enabled)return;
  pending=true;
  await Promise.all(Object.keys(soundChannels).map(async key=>{
   if(tracks.has(key))return;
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
 function update(view){position=view;if(++counter%20===0)gains()}
 function dispose(){disposed=true;for(const t of tracks.values()){try{t.source.stop()}catch{}t.source.disconnect();t.gain.disconnect()}tracks.clear();context?.close().catch(()=>{})}
 document.addEventListener('visibilitychange',()=>{sleep(paused)},{signal});
 return {start,apply,sleep,update,dispose};
}
