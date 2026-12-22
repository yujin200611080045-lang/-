// Owns the pointer lease. The worker only receives actions while this lease is current.
export function attachHarvestInput(stage,signal,{enabled,pick,ground,hold,pickup,sweep,clearFeedback}){
 const canvas=stage.querySelector('canvas');
 const contacts=new Set();
 let lease=null,timer=0,processing=false;
 const current=job=>lease===job&&enabled()&&!signal.aborted;
 function cancel(){
  clearTimeout(timer);timer=0;
  lease=null;
  clearFeedback();
 }
 async function repeat(job){
  timer=0;
  if(!current(job))return;
  if(processing){timer=setTimeout(()=>void repeat(job),55);return}
  processing=true;
  let again=false;
  try{again=await hold(job.object,()=>current(job))}
  finally{processing=false}
  if(again&&current(job))timer=setTimeout(()=>void repeat(job),job.object.kind==='stone'?280:310);
 }
 function brushSample(job,x,y){
  const p=ground(x,y);
  if(!p){job.lastGround=null;return}
  const from=job.lastGround??p,dx=p.x-from.x,dz=p.z-from.z;
  const length=Math.hypot(dx,dz);
  // Never join across a missed terrain ray or a cliff seen at a grazing angle.
  const steps=length>18?0:Math.ceil(length/.62);
  if(!steps)job.samples.push(p);
  else for(let i=1;i<=steps;i++)job.samples.push({
   x:from.x+dx*i/steps,z:from.z+dz*i/steps,radius:p.radius,
  });
  job.lastGround=p;
 }
 async function flushBrush(job){
  timer=0;
  if(!current(job)||!job.samples.length)return;
  if(processing){timer=setTimeout(()=>void flushBrush(job),45);return}
  const points=job.samples.splice(0);
  processing=true;
  try{await sweep(points,()=>current(job))}
  finally{processing=false}
  if(current(job)&&job.samples.length&&!timer)void flushBrush(job);
 }
 function listen(target,type,handler,options={}){target.addEventListener(type,handler,{...options,signal})}
 listen(stage,'pointerdown',event=>{
  if(event.button!==0)return;
  contacts.add(event.pointerId);
  if(contacts.size!==1){cancel();return}
  if(event.target!==canvas||!enabled()||!event.isPrimary)return;
  const x=event.clientX,y=event.clientY;
  const object=pick(x,y);
  const job={id:event.pointerId,x,y,object,brush:false,held:false,lastGround:null,samples:[]};
  lease=job;
  canvas.setPointerCapture(event.pointerId);
  if(object&&['tree','stone','stump','shrub','fern','moss','grass'].includes(object.kind)){
   timer=setTimeout(()=>{job.held=true;void repeat(job)},330);
  }
 },{capture:true});
 listen(canvas,'pointermove',event=>{
  const job=lease;
  if(!job||event.pointerId!==job.id||!current(job))return;
  const x=event.clientX,y=event.clientY;
  if(!job.brush&&Math.hypot(job.x-x,job.y-y)<(job.held?15:8))return;
  if(job.held){cancel();return}
  if(!job.brush){
   clearTimeout(timer);timer=0;
   job.brush=true;
   brushSample(job,job.x,job.y);
  }
  if(job.lastScreen&&Math.hypot(job.lastScreen.x-x,job.lastScreen.y-y)<5)return;
  job.lastScreen={x,y};
  brushSample(job,x,y);
  if(!timer)void flushBrush(job);
 });
 listen(stage,'pointerup',event=>{
  contacts.delete(event.pointerId);
  const job=lease;
  if(job?.id!==event.pointerId)return;
  const tap=!job.held&&!job.brush&&Math.hypot(job.x-event.clientX,job.y-event.clientY)<8;
  cancel();
  if(tap&&enabled()&&job.object)void pickup(job.object);
 },{capture:true});
 for(const type of ['pointercancel','lostpointercapture'])listen(stage,type,event=>{
  contacts.delete(event.pointerId);
  if(lease?.id===event.pointerId)cancel();
 },{capture:true});
 listen(canvas,'wheel',cancel,{passive:true});
 function reset(){contacts.clear();cancel()}
 listen(window,'blur',reset);
 listen(window,'pagehide',reset);
 listen(document,'visibilitychange',()=>{if(document.hidden)reset()});
 signal.addEventListener('abort',reset,{once:true});
 return {cancel};
}
