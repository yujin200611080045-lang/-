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

export function createBackgroundAudio(onChange,lockPlayer,{storage,preferenceKey,defaultEnabled=false}={}){
 let enabled=defaultEnabled;
 try{const saved=preferenceKey&&storage?.getItem(preferenceKey);if(saved==='1'||saved==='0')enabled=saved==='1'}catch{}
 let manual=false,track,delay,deadline,starting=false,attempt=0,retries=0,waitingGesture=false,gestureAttempt=false;
 let watchdog,lastPosition,lastProgress;
 const session=navigator.audioSession;
 const playingMusic=()=>window.__beMusic?.getState().playing===true;
 const interrupted=()=>session?.state==='interrupted';
 const playingVideo=()=>Array.from(document.querySelectorAll('video')).some(v=>!v.paused&&!v.ended&&!v.muted&&v.volume>0);
 const wanted=()=>enabled&&!manual&&!playingMusic();
 const active=()=>enabled&&(playingMusic()||!!track&&!starting&&!track.paused&&!track.ended&&!track.error&&!interrupted());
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
   start(true);
  }
 };
 function start(fromGesture=false){
  if(!wanted()||interrupted()||active()||playingVideo()||starting&&(!fromGesture||gestureAttempt))return;
  cancel();
  gestureAttempt=fromGesture;
  waitingGesture=false;
  if(track?.error)stop();
  if(!track){
   let source;
   try{source=silentTrack();track=new Audio(source);track.loop=true}catch{if(source)URL.revokeObjectURL(source);track=null;waitingGesture=true;onChange();return}
   const current=track;
   current.addEventListener('playing',()=>{
    if(track!==current||!wanted()||current.paused)return;
    cancel();
    retries=0;
    waitingGesture=false;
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
   waitingGesture=error?.name==='NotAllowedError';
   if(!waitingGesture&&retries++<2)schedule(1600*retries);
   onChange();
  }
  deadline=setTimeout(()=>{
   if(track!==audio||attempt!==id)return;
   stop();
   if(retries++<2)schedule(1600*retries);
   onChange();
  },6000);
  try{Promise.resolve(audio.play()).catch(failed)}catch(error){failed(error)}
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
  if(wanted()&&!active()&&!document.hidden)start(true);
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
 function restore(){
  if(!enabled)return;
  if(watchdog==null)watchdog=setInterval(monitor,5000);
  if(!document.hidden)start();
 }
 function toggle(){
  enabled=!enabled;
  try{if(preferenceKey)storage?.setItem(preferenceKey,enabled?'1':'0')}catch{}
  manual=false;
  retries=0;
  waitingGesture=false;
  if(enabled){
   if(watchdog==null)watchdog=setInterval(monitor,5000);
   start(true);
  }else{
   clearInterval(watchdog);
   watchdog=undefined;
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
  if(waitingGesture)return '已开启，轻触任意页面即可恢复播放';
  return active()?'静音音频循环中':'音频已中断，视频结束后轻触页面恢复';
 }
 return {toggle,restore,active,describe,enabled:()=>enabled};
}
