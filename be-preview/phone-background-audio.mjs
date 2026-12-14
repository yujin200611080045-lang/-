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
 let enabled=false,manual=false,track,delay,deadline,starting=false,attempt=0,retries=0;
 let watchdog,lastPosition,lastProgress;
 const session=navigator.audioSession;
 const playingMusic=()=>window.__beMusic?.getState().playing===true;
 const interrupted=()=>session?.state==='interrupted';
 const playingVideo=()=>Array.from(document.querySelectorAll('video')).some(v=>!v.paused&&!v.ended&&!v.muted&&v.volume>0);
 const wanted=()=>enabled&&!manual&&!playingMusic();
 const active=()=>enabled&&(playingMusic()||!!track&&!track.paused&&!track.ended&&!track.error&&!interrupted());
 function markProgress(){
  lastPosition=track?.currentTime;
  lastProgress=Date.now();
 }
 function monitor(){
  if(!wanted()||interrupted()||playingVideo()||starting)return;
  if(!active())return;
  if(track.currentTime!==lastPosition){markProgress();return}
  if(Date.now()-lastProgress<12000||track.seeking)return;
  stop();
  if(retries++<2)schedule(2000,true);
  onChange();
 }
 function cancel(){
  clearTimeout(delay);
  clearTimeout(deadline);
  attempt++;
  starting=false;
 }
 function stop(){
  cancel();
  if(!track)return;
  const audio=track;
  track=null;
  lockPlayer.release();
  audio.pause();
  URL.revokeObjectURL(audio.src);
  audio.removeAttribute('src');
  audio.load();
 }
 function schedule(ms,background=false){
  clearTimeout(delay);
  if(!wanted()||interrupted()||(!background&&document.hidden))return;
  delay=setTimeout(()=>{if(background||!document.hidden)start()},ms);
 }
 const controls={
  pause(){
   manual=true;
   cancel();
   track?.pause();
   onChange();
  },
  play(){
   manual=false;
   retries=0;
   start();
  }
 };
 function start(){
  if(!wanted()||starting||interrupted()||active()||playingVideo())return;
  cancel();
  if(track?.error)stop();
  if(!track){
   track=new Audio(silentTrack());
   track.loop=true;
   const current=track;
   current.addEventListener('playing',()=>{
    if(track!==current||!wanted()||current.paused)return;
    cancel();
    retries=0;
    markProgress();
    lockPlayer.take(current,controls);
    onChange();
   });
   function lost(){
    if(track!==current||playingMusic()||active())return;
    cancel();
    lockPlayer.take(current,controls);
    if(retries++<2)schedule(document.hidden?5000*retries:1600*retries,true);
    onChange();
   }
   for(const type of ['pause','error','ended'])current.addEventListener(type,lost);
  }
  const audio=track,id=attempt;
  starting=true;
  function failed(error){
   if(track!==audio||attempt!==id)return;
   cancel();
   if(error?.name!=='NotAllowedError'&&retries++<2)schedule(1600*retries);
   onChange();
  }
  deadline=setTimeout(()=>{
   if(track!==audio||attempt!==id)return;
   stop();
   if(retries++<2)schedule(1600*retries);
   onChange();
  },6000);
  audio.play().catch(failed);
 }
 function musicChanged(){
  if(!enabled)return;
  if(playingMusic())stop();
  else schedule(1200,true);
  onChange();
 }
 function resume(){
  if(!wanted()||document.hidden||starting||active())return;
  retries=0;
  schedule(300);
 }
 function gesture(){
  if(wanted()&&!starting&&!active()&&!document.hidden)start();
 }
 window.addEventListener('be-music-playback',musicChanged);
 for(const name of ['focus','pageshow'])window.addEventListener(name,resume);
 for(const name of ['visibilitychange','resume'])document.addEventListener(name,resume);
 for(const name of ['click','touchend','keydown'])document.addEventListener(name,gesture,{capture:true,passive:true});
 for(const name of ['ended','pause','emptied'])document.addEventListener(name,e=>{
  if(e.target?.tagName==='VIDEO'&&!active())schedule(900,true);
 },true);
 let wasInterrupted=interrupted();
 session?.addEventListener?.('statechange',()=>{
  const previous=wasInterrupted;
  wasInterrupted=interrupted();
  if(!enabled)return;
  if(wasInterrupted){
   cancel();
   // Some engines suspend output with paused still false. Normalize the
   // silent track so the end of the interruption can restart it.
   if(track&&!track.paused)track.pause();
  }
  else if(previous)schedule(600,true);
  else return;
  onChange();
 });
 function toggle(){
  enabled=!enabled;
  manual=false;
  retries=0;
  if(enabled){
   watchdog=setInterval(monitor,5000);
   start();
  }else{
   clearInterval(watchdog);
   stop();
  }
  onChange();
 }
 function describe(){
  if(!enabled)return '已关闭';
  if(playingMusic())return '正在播放音乐，静音循环已让出';
  if(manual)return '已手动暂停，可从锁屏继续或重新开启';
  if(interrupted())return '系统音频中断，等待恢复';
  if(starting)return '正在启动…';
  return active()?'静音音频循环中':'音频已中断，视频结束后轻触页面恢复';
 }
 return {toggle,active,describe,enabled:()=>enabled};
}
