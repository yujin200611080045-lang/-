// U2NETP preprocessing and local inference; no photo is sent to a server.
export const MEAL_AI_SIZE=320;
export function mealAiTensor(rgba){
 const N=MEAL_AI_SIZE**2;if(rgba.length!==N*4)throw Error('Invalid image dimensions');
 const out=new Float32Array(N*3),mean=[.485,.456,.406],sd=[.229,.224,.225];let max=1;
 for(let i=0;i<N;i++)for(let c=0;c<3;c++)max=Math.max(max,rgba[i*4+c]);
 for(let c=0;c<3;c++)for(let i=0;i<N;i++)out[c*N+i]=(rgba[i*4+c]/max-mean[c])/sd[c];
 return out;
}
// Worker is created only on demand and terminated after every job, releasing WASM memory.
export function inferMealMask(rgba){return new Promise((resolve,reject)=>{
 let worker,timer;const finish=(error,result)=>{clearTimeout(timer);worker?.terminate();error?reject(error):resolve(result)};
 try{worker=new Worker(new URL('./phone-meal-ai-worker.mjs?v=2',import.meta.url),{type:'module'});
 worker.onmessage=e=>{if(e.data?.error)finish(Error(e.data.error));else if(e.data?.mask instanceof Float32Array)finish(null,e.data.mask);else finish(Error('无效分割结果'))};
 worker.onerror=e=>finish(Error(e.message||'本地抠图引擎无法启动'));worker.onmessageerror=()=>finish(Error('抠图结果传输失败'));timer=setTimeout(()=>finish(Error('自动抠图超时')),45000);
 const tensor=mealAiTensor(rgba);worker.postMessage(tensor,[tensor.buffer]);}catch(e){finish(e)}
})}
