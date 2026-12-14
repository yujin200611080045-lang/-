// A short local PCM loop avoids streaming data or using a Web Audio render loop.
function silentTrack(){
 const samples=8000*15;
 const bytes=new Uint8Array(44+samples*2);
 const view=new DataView(bytes.buffer);
 const label=(offset,text)=>bytes.set(new TextEncoder().encode(text),offset);
 label(0,'RIFF');
 view.setUint32(4,bytes.length-8,true);
 label(8,'WAVEfmt ');
 view.setUint32(16,16,true);
 view.setUint16(20,1,true);
 view.setUint16(22,1,true);
 view.setUint32(24,8000,true);
 view.setUint32(28,16000,true);
 view.setUint16(32,2,true);
 view.setUint16(34,16,true);
 label(36,'data');
 view.setUint32(40,bytes.length-44,true);
 return URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
}

export function createBackgroundAudio(onChange,lockPlayer){
 let enabled=false,track,delay,starting=false;
 const playingMusic=()=>window.__beMusic?.getState().playing===true;
 const active=()=>enabled&&(playingMusic()||!!track&&!track.paused);
 function stop(){
  clearTimeout(delay);
  starting=false;
  if(!track)return;
  const audio=track;
  track=null;
  lockPlayer.release();
  audio.pause();
  URL.revokeObjectURL(audio.src);
  audio.removeAttribute('src');
  audio.load();
 }
 function start(){
  if(!enabled||playingMusic()||starting)return;
  if(!track){
   track=new Audio(silentTrack());
   track.loop=true;
   const current=track;
   function changed(){
    if(track!==current||playingMusic())return;
    lockPlayer.take(current);
    onChange();
   }
   track.addEventListener('playing',changed);
   track.addEventListener('pause',changed);
  }
  const audio=track;
  starting=true;
  audio.play().catch(()=>{}).finally(()=>{
   if(track!==audio)return;
   starting=false;
   onChange();
  });
 }
 function musicChanged(){
  if(!enabled)return;
  clearTimeout(delay);
  if(playingMusic())stop();
  else delay=setTimeout(start,1200);
  onChange();
 }
 window.addEventListener('be-music-playback',musicChanged);
 function toggle(){
  enabled=!enabled;
  if(enabled)start();
  else stop();
  onChange();
 }
 function describe(){
  if(!enabled)return '已关闭';
  if(playingMusic())return '正在播放音乐，静音循环已让出';
  if(starting)return '正在启动…';
  return active()?'静音音频循环中':'音频已中断，可关闭后重新开启';
 }
 return {toggle,active,describe,enabled:()=>enabled};
}
