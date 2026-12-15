// Conservative local screening: pixel comparison is not an animal-behaviour classifier.
export const isRestLoop=action=>action==='idle'||action==='sleep_idle';
export function assessLoopFrames(frames,width,height){
 if(!Array.isArray(frames)||frames.length<3||!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<8||frames.some(f=>f?.length!==width*height*4))throw Error('没有足够的画面用于检查');
 const first=frames[0],last=frames.at(-1);
 function diff(a,b){
  let sum=0,changed=0;const tileSum=new Float64Array(64),tileCount=new Uint32Array(64);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=(y*width+x)*4,d=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
   const tile=Math.floor(y*8/height)*8+Math.floor(x*8/width);sum+=d;changed+=d>25?1:0;tileSum[tile]+=d;tileCount[tile]++;
  }
  return {mean:sum/(width*height),changed:changed/(width*height),local:Math.max(...tileSum.map((s,i)=>tileCount[i]?s/tileCount[i]:0))};
 }
 const seam=diff(first,last),motion=frames.slice(1,-1).map(f=>diff(first,f));
 const maxMotion=motion.reduce((a,b)=>({mean:Math.max(a.mean,b.mean),changed:Math.max(a.changed,b.changed),local:Math.max(a.local,b.local)}),{mean:0,changed:0,local:0});
 // Reject visible jumps and marked local changes; subtle changes still need human review.
 const seamOK=seam.mean<=5&&seam.changed<=.035&&seam.local<=16;
 const motionOK=maxMotion.mean<=7&&maxMotion.changed<=.06&&maxMotion.local<=25;
 return {ok:seamOK&&motionOK,seamOK,motionOK,seam,maxMotion};
}
export async function inspectPetLoop(blob){
 if(!blob?.size)throw Error('未找到原视频');
 const video=document.createElement('video'),url=URL.createObjectURL(blob);
 video.muted=true;video.playsInline=true;video.preload='auto';
 const canvas=document.createElement('canvas');
 const wait=(event,start)=>new Promise((resolve,reject)=>{
  const done=error=>{clearTimeout(timer);video.removeEventListener(event,ready);video.removeEventListener('error',failed);error?reject(error):resolve()};
  const ready=()=>done(),failed=()=>done(Error('本机无法解码这段原视频'));
  const timer=setTimeout(()=>done(Error('本机画面检查超时，原视频仍保留')),10000);
  video.addEventListener(event,ready,{once:true});video.addEventListener('error',failed,{once:true});
  try{start()}catch(e){done(e)}
 });
 try{
  await wait('loadeddata',()=>{video.src=url;video.load()});
  if(!Number.isFinite(video.duration)||video.duration<.25||!video.videoWidth||!video.videoHeight)throw Error('视频时长或尺寸无效');
  const scale=144/Math.max(video.videoWidth,video.videoHeight);canvas.width=Math.max(8,Math.round(video.videoWidth*scale));canvas.height=Math.max(8,Math.round(video.videoHeight*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('无法检查视频画面');
  const frames=[],end=Math.max(0,video.duration-.041);
  for(let i=0;i<=12;i++){
   const time=end*i/12;
   if(Math.abs(video.currentTime-time)>.001)await wait('seeked',()=>{video.currentTime=time});
   ctx.drawImage(video,0,0,canvas.width,canvas.height);frames.push(ctx.getImageData(0,0,canvas.width,canvas.height).data);
  }
  return assessLoopFrames(frames,canvas.width,canvas.height);
 }finally{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);canvas.width=canvas.height=1}
}
