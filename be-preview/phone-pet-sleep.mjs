// Sleep is a visual state, scoped to the exact saved clip (pair, pet, age and scene).
const memory=new Map();
const storageKey=key=>'be-pet-sleep-v1:'+key;
export function isPetSleeping(key){
 try{const stored=globalThis.localStorage?.getItem(storageKey(key));if(stored!==null&&stored!==undefined)return stored==='sleeping'}catch{}
 return memory.get(key)===true;
}
export function setPetSleeping(key,value){
 memory.set(key,!!value);
 try{globalThis.localStorage?.setItem(storageKey(key),value?'sleeping':'awake')}catch{}
}
export function petRestClip(sleeping,has){
 return sleeping&&has('sleep')?(has('sleep_idle')?{action:'sleep_idle',freeze:false}:{action:'sleep',freeze:true}):{action:'idle',freeze:false};
}
export function petActionAvailable(action,sleeping){
 if(action==='idle'||action==='sleep_idle')return false;
 return sleeping?action==='wake_call':action!=='wake_call';
}
export function petSleepAfter(action,sleeping){
 return action==='sleep'?true:action==='wake_call'?false:sleeping;
}
export function sleepFrameTime(duration){
 if(!Number.isFinite(duration)||duration<=0)throw Error('睡觉视频时长无效');
 return Math.max(0,duration-Math.min(.12,duration/4));
}
// Local decoding only: no image generation, network calls, or provider credits.
export async function extractSleepFrame(blob){
 if(!blob)throw Error('请先保存睡觉视频');
 const video=document.createElement('video'),url=URL.createObjectURL(blob);
 video.muted=true;video.playsInline=true;video.preload='auto';
 const wait=(event,start)=>new Promise((resolve,reject)=>{
  const done=error=>{clearTimeout(timer);video.removeEventListener(event,ready);video.removeEventListener('error',failed);error?reject(error):resolve()};
  const ready=()=>done(),failed=()=>done(Error('无法读取睡觉视频，请重新保存可播放的视频'));
  const timer=setTimeout(()=>done(Error('读取睡姿超时，请重新尝试')),12000);
  video.addEventListener(event,ready,{once:true});video.addEventListener('error',failed,{once:true});
  try{start()}catch(e){done(e)}
 });
 try{
  await wait('loadeddata',()=>{video.src=url;video.load()});
  const time=sleepFrameTime(video.duration);
  if(Math.abs(video.currentTime-time)>.001)await wait('seeked',()=>{video.currentTime=time});
  if(!video.videoWidth||!video.videoHeight)throw Error('睡觉视频没有可用画面');
  const canvas=document.createElement('canvas');const ratio=Math.min(1,1920/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.max(1,Math.round(video.videoWidth*ratio));canvas.height=Math.max(1,Math.round(video.videoHeight*ratio));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('无法读取睡姿画面');
  ctx.drawImage(video,0,0,canvas.width,canvas.height);
  const photo=canvas.toDataURL('image/jpeg',.94);
  canvas.width=canvas.height=1;
  if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo))throw Error('无法提取睡姿画面');
  return photo;
 }finally{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
