// A new scene must not overlap an unfinished previous startup or its teardown.
export function createHomeSceneGate({clock=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),cooldown=1500}={}){
 let tail=Promise.resolve(),until=0,active=0;
 return {busy:()=>active>0||clock()<until,
  close(){until=Math.max(until,clock()+cooldown)},
  run(signal,task){active++;const job=tail.then(async()=>{while(!signal.aborted&&clock()<until)await sleep(Math.max(1,until-clock()));if(!signal.aborted)return task()});tail=job.catch(()=>{}).finally(()=>{active--});return job}
 };
}
