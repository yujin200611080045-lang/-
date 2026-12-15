// Private chat requests may overlap across distinct role/mask pairs.
// All other model work remains exclusive; foreground jobs outrank deferred work.
export const taskDeferred=message=>Object.assign(Error(message||'后台任务已让位，稍后可继续'),{code:'BE_TASK_DEFERRED',name:'AbortError'});
export function createModelTasks({backgroundReady=()=>true,visible=()=>true,setTimer=setTimeout,clearTimer=clearTimeout,maxPrivateChats=2}={}){
 const limit=Math.max(1,Math.floor(Number(maxPrivateChats)||2));
 const active=new Set();let queue=[],timer=0,scheduled=false;
 function clearWake(){if(timer){clearTimer(timer);timer=0}}
 function settle(job,ok,value){
  job.signal?.removeEventListener('abort',job.abort);
  if(ok)job.resolve(value);else job.reject(value);
 }
 function schedule(){
  if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;pump()});
 }
 function cancelAutomatic(reason='后台自动任务已暂停',keepHidden=false){
  for(const job of [...queue])if(job.automatic&&!(keepHidden&&job.allowHidden)){queue=queue.filter(x=>x!==job);settle(job,false,taskDeferred(reason))}
  for(const job of active)if(job.automatic&&!(keepHidden&&job.allowHidden))job.controller.abort(taskDeferred(reason));
  schedule();
 }
 function interruptForForeground(){
  cancelAutomatic('用户操作优先，自动任务已暂停');
  for(const job of active)if(job.retryOnPreempt&&!job.controller.signal.aborted)job.controller.abort(taskDeferred('用户操作优先，后台任务稍后继续'));
 }
 function start(i){
  const job=queue.splice(i,1)[0];active.add(job);job.controller=new AbortController();
  if(job.signal?.aborted)job.controller.abort(job.signal.reason);
  Promise.resolve().then(()=>{
   if(job.controller.signal.aborted)throw job.controller.signal.reason??Error('请求已取消');
   return job.fn(job.controller.signal);
  }).then(value=>{
   const reason=job.controller.signal.reason;active.delete(job);
   if(job.signal?.aborted||(job.automatic&&reason?.code==='BE_TASK_DEFERRED'))settle(job,false,reason??Error('请求已取消'));
   else settle(job,true,value);
   schedule();
  },error=>{
   const reason=job.controller.signal.reason;active.delete(job);
   if(reason?.code==='BE_TASK_DEFERRED'&&job.retryOnPreempt&&job.retries===0&&!job.signal?.aborted){job.retries++;queue.push(job)}
   else settle(job,false,reason?.code==='BE_TASK_DEFERRED'?reason:error);
   schedule();
  });
 }
 function pump(){
  clearWake();if(!queue.length)return;
  // An unscoped job (including any background job) always runs exclusively.
  if([...active].some(job=>!job.chatScope))return;
  while(active.size<limit){
   const first=queue.findIndex(job=>!job.background);
   if(first<0){
    if(active.size)return;
    const i=visible()?0:queue.findIndex(job=>job.allowHidden);
    if(i<0)return;
    if(!backgroundReady(queue[i].allowHidden)){timer=setTimer(()=>{timer=0;schedule()},1000);return}
    start(i);return;
   }
   if(!queue[first].chatScope){if(!active.size)start(first);return}
   const scopes=new Set([...active].map(job=>job.chatScope));
   let next=-1;
   // Preserve exclusive-job ordering and FIFO within each private-chat scope.
   for(let i=first;i<queue.length;i++){
    const job=queue[i];if(job.background)continue;if(!job.chatScope)break;
    if(!scopes.has(job.chatScope)){next=i;break}
   }
   if(next<0)return;
   start(next);
  }
 }
 return {
  run(fn,{background=false,automatic=false,allowHidden=false,retryOnPreempt=false,signal,chatScope}={}){
   return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(signal.reason??Error('请求已取消'));return}
    const job={fn,background,automatic,allowHidden,retryOnPreempt,signal,resolve,reject,retries:0,chatScope:!background&&typeof chatScope==='string'&&chatScope?chatScope:null};
    job.abort=()=>{if(active.has(job))job.controller.abort(signal.reason);else{queue=queue.filter(x=>x!==job);settle(job,false,signal.reason??Error('请求已取消'));schedule()}};
    signal?.addEventListener('abort',job.abort,{once:true});
    if(!background)interruptForForeground();
    queue.push(job);schedule();
   });
  },
  cancelAutomatic,
  wake(){schedule()},
  foregroundBusy({ignorePrivateChats=false}={}){const isForeground=job=>!job.background&&(!ignorePrivateChats||!job.chatScope);return [...active].some(isForeground)||queue.some(isForeground)},
  active(){return active.size>0},
  status(){return {active:active.size?([...active].some(job=>!job.background)?'foreground':'background'):null,queued:queue.length}}
 };
}
