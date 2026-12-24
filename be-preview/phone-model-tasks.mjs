// Scoped tasks have independent foreground/background capacity; only legacy
// unscoped operations are exclusive. Scope keys serialize conflicting requests.
export const taskDeferred=message=>Object.assign(Error(message||'后台任务已让位，稍后可继续'),{code:'BE_TASK_DEFERRED',name:'AbortError'});
export function createModelTasks({backgroundReady=()=>true,visible=()=>true,setTimer=setTimeout,clearTimer=clearTimeout,maxPrivateChats=Infinity,maxBackgroundTasks=Infinity}={}){
 const bounded=(n,fallback)=>n===Infinity?Infinity:Number.isFinite(Number(n))&&Number(n)>0?Math.max(1,Math.floor(Number(n))):fallback;
 let limit=bounded(maxPrivateChats,Infinity),backgroundLimit=bounded(maxBackgroundTasks,Infinity);
 const active=new Set();let queue=[],timer=0,scheduled=false;
 function clearWake(){if(timer){clearTimer(timer);timer=0}}
 function settle(job,ok,value){
  job.signal?.removeEventListener('abort',job.abort);
  if(ok)job.resolve(value);else job.reject(value);
 }
 function schedule(){
  if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;pump()});
 }
 function cancelAutomatic(reason='后台自动任务已暂停',keepHidden=false,{legacyOnly=false}={}){
  const cancel=job=>job.automatic&&!(keepHidden&&job.allowHidden)&&(!legacyOnly||!job.scope);
  for(const job of [...queue])if(cancel(job)){queue=queue.filter(x=>x!==job);settle(job,false,taskDeferred(reason))}
  for(const job of active)if(cancel(job)){job.cancelled=true;job.controller.abort(taskDeferred(reason))}
  schedule();
 }
 function interruptForForeground(){
  cancelAutomatic('用户操作优先，独占自动任务已暂停',false,{legacyOnly:true});
  for(const job of active)if(!job.scope&&job.background&&job.retryOnPreempt&&!job.controller.signal.aborted){job.preempted=true;job.controller.abort(taskDeferred('用户操作优先，后台任务稍后继续'))}
 }
 function start(i){
  const job=queue.splice(i,1)[0];active.add(job);job.preempted=false;job.controller=new AbortController();
  if(job.signal?.aborted)job.controller.abort(job.signal.reason);
  Promise.resolve().then(()=>{
   if(job.controller.signal.aborted)throw job.controller.signal.reason??Error('请求已取消');
   return job.fn(job.controller.signal);
  }).then(value=>{
   const reason=job.controller.signal.reason;active.delete(job);
   if(job.signal?.aborted||job.cancelled||job.controller.signal.aborted)settle(job,false,reason??Error('请求已取消'));
   else settle(job,true,value);
   schedule();
  },error=>{
   const reason=job.controller.signal.reason;active.delete(job);
   if(reason?.code==='BE_TASK_DEFERRED'&&job.preempted&&!job.cancelled&&job.retryOnPreempt&&job.retries===0&&!job.signal?.aborted){job.retries++;queue.push(job)}
   else settle(job,false,job.signal?.aborted?job.signal.reason??error:reason?.code==='BE_TASK_DEFERRED'?reason:error);
   schedule();
  });
 }
 function pump(){
  clearWake();if(!queue.length)return;
  if([...active].some(job=>!job.scope))return;
  let waiting=false;
  // Foreground scoped jobs can proceed around an occupied scope, but never
  // overtake an already queued exclusive foreground operation.
  while([...active].filter(j=>!j.background).length<limit){
   const first=queue.findIndex(job=>!job.background);
   if(first<0)break;
   if(!queue[first].scope){if(!active.size)start(first);return}
   const scopes=new Set([...active].map(job=>job.scope));
   let next=-1;
   for(let i=first;i<queue.length;i++){
    const job=queue[i];if(job.background)continue;if(!job.scope)break;
    if(!scopes.has(job.scope)){next=i;break}
   }
   if(next<0)break;
   start(next);
  }
  // A queued foreground exclusive job must eventually get an empty scheduler.
  if(queue.some(job=>!job.background&&!job.scope))return;
  while([...active].filter(j=>j.background).length<backgroundLimit){
   const scopes=new Set([...active].map(job=>job.scope));
   let next=-1;
   for(let i=0;i<queue.length;i++){
    const job=queue[i];if(!job.background||!visible()&&!job.allowHidden)continue;
    if(!job.scope){
     if(active.size||queue.some(j=>!j.background))continue;
     if(!backgroundReady(job.allowHidden,false)){waiting=true;continue}
     start(i);return;
    }
    if(scopes.has(job.scope)||queue.some(j=>!j.background&&j.scope===job.scope))continue;
    if(!backgroundReady(job.allowHidden,true)){waiting=true;continue}
    next=i;break;
   }
   if(next<0)break;
   start(next);
  }
  if(waiting)timer=setTimer(()=>{timer=0;schedule()},1000);
 }
 return {
  run(fn,{background=false,automatic=false,allowHidden=false,retryOnPreempt=false,signal,chatScope,taskScope}={}){
   return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(signal.reason??Error('请求已取消'));return}
    const scope=typeof taskScope==='string'&&taskScope?taskScope:typeof chatScope==='string'&&chatScope?'chat:'+chatScope:null;
    const job={fn,background,automatic,allowHidden,retryOnPreempt,signal,resolve,reject,retries:0,scope,chatScope:typeof chatScope==='string'&&chatScope?chatScope:null};
    job.abort=()=>{if(active.has(job))job.controller.abort(signal.reason);else{queue=queue.filter(x=>x!==job);settle(job,false,signal.reason??Error('请求已取消'));schedule()}};
    signal?.addEventListener('abort',job.abort,{once:true});
    if(!background)interruptForForeground();
    queue.push(job);schedule();
   });
  },
  cancelAutomatic,
  wake(){schedule()},
  foregroundBusy({ignorePrivateChats=false}={}){const isForeground=job=>!job.background&&(!ignorePrivateChats||!job.scope);return [...active].some(isForeground)||queue.some(isForeground)},
  active(){return active.size>0},
  scopes(){return [...active,...queue].map(job=>job.scope)},
  configure({foreground,background}={}){limit=bounded(foreground,limit);backgroundLimit=bounded(background,backgroundLimit);schedule()},
  status(){return {active:active.size?([...active].some(job=>!job.background)?'foreground':'background'):null,queued:queue.length,foreground:[...active].filter(j=>!j.background).length,background:[...active].filter(j=>j.background).length,foregroundLimit:limit,backgroundLimit}}
 };
}
