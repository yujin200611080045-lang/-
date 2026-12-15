// A single model-request lane. Explicit user jobs outrank deferred work.
// Automatic jobs may be cancelled; a deferred call summary is requeued at most once.
export const taskDeferred=message=>Object.assign(Error(message||'后台任务已让位，稍后可继续'),{code:'BE_TASK_DEFERRED',name:'AbortError'});
export function createModelTasks({backgroundReady=()=>true,visible=()=>true,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let active=null,queue=[],timer=0,scheduled=false;
 function clearWake(){if(timer){clearTimer(timer);timer=0}}
 function settle(job,ok,value){
  job.signal?.removeEventListener('abort',job.abort);
  if(ok)job.resolve(value);else job.reject(value);
 }
 function schedule(){
  if(scheduled)return;scheduled=true;
  queueMicrotask(()=>{scheduled=false;pump()});
 }
 function cancelAutomatic(reason='后台自动任务已暂停',keepHidden=false){
  for(const job of [...queue])if(job.automatic&&!(keepHidden&&job.allowHidden)){queue=queue.filter(x=>x!==job);settle(job,false,taskDeferred(reason))}
  if(active?.automatic&&!(keepHidden&&active.allowHidden))active.controller.abort(taskDeferred(reason));
  schedule();
 }
 function interruptForForeground(){
  cancelAutomatic('用户操作优先，自动任务已暂停');
  if(active?.retryOnPreempt&&!active.controller.signal.aborted)active.controller.abort(taskDeferred('用户操作优先，后台任务稍后继续'));
 }
 function pump(){
  clearWake();if(active||!queue.length)return;
  let i=queue.findIndex(job=>!job.background);
  if(i<0){
   i=visible()?0:queue.findIndex(job=>job.allowHidden);
   if(i<0)return;
   if(!backgroundReady(queue[i].allowHidden)){timer=setTimer(()=>{timer=0;schedule()},1000);return}
  }
  const job=queue.splice(i,1)[0];active=job;job.controller=new AbortController();
  if(job.signal?.aborted)job.controller.abort(job.signal.reason);
  Promise.resolve().then(()=>{
   if(job.controller.signal.aborted)throw job.controller.signal.reason??Error('请求已取消');
   return job.fn(job.controller.signal);
  }).then(value=>{
   const reason=job.controller.signal.reason;active=null;
   if(job.signal?.aborted||(job.automatic&&reason?.code==='BE_TASK_DEFERRED'))settle(job,false,reason??Error('请求已取消'));
   else settle(job,true,value);
   schedule();
  },error=>{
   const reason=job.controller.signal.reason;active=null;
   if(reason?.code==='BE_TASK_DEFERRED'&&job.retryOnPreempt&&job.retries===0&&!job.signal?.aborted){job.retries++;queue.push(job)}
   else settle(job,false,reason?.code==='BE_TASK_DEFERRED'?reason:error);
   schedule();
  });
 }
 return {
  run(fn,{background=false,automatic=false,allowHidden=false,retryOnPreempt=false,signal}={}){
   return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(signal.reason??Error('请求已取消'));return}
    const job={fn,background,automatic,allowHidden,retryOnPreempt,signal,resolve,reject,retries:0};
    job.abort=()=>{if(active===job)job.controller.abort(signal.reason);else{queue=queue.filter(x=>x!==job);settle(job,false,signal.reason??Error('请求已取消'));schedule()}};
    signal?.addEventListener('abort',job.abort,{once:true});
    if(!background)interruptForForeground();
    queue.push(job);schedule();
   });
  },
  cancelAutomatic,
  wake(){schedule()},
  foregroundBusy(){return !!(active&&!active.background)||queue.some(job=>!job.background)},
  active(){return Boolean(active)},
  status(){return {active:active?(active.background?'background':'foreground'):null,queued:queue.length}}
 };
}
