// Serialize expensive model decoding, not network/API requests or gameplay.
// Yield between jobs so WebKit can process pending work before the next allocation.
export function createModelDecodeQueue({yieldTurn=()=>new Promise(resolve=>setTimeout(resolve,0))}={}){
 const queue=[];let running=false,scheduled=false;
 function schedule(){if(running||scheduled||!queue.length)return;scheduled=true;void pump()}
 async function pump(){
  try{await yieldTurn()}catch{}
  scheduled=false;if(running||!queue.length)return;
  queue.sort((a,b)=>b.priority-a.priority);
  const job=queue.shift();running=true;
  try{if(job.cancelled?.())throw new DOMException('Model load cancelled','AbortError');job.resolve(await job.task())}
  catch(e){job.reject(e)}
  finally{running=false;schedule()}
 }
 return {run(task,{priority=0,cancelled}={}){return new Promise((resolve,reject)=>{queue.push({task,priority,cancelled,resolve,reject});schedule()})}};
}
export const modelDecodeQueue=createModelDecodeQueue();
