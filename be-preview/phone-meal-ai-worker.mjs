import * as ort from './vendor/meal-ai/ort.wasm.min.mjs';
// Single-threaded WASM supports browsers without cross-origin isolation.
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
ort.env.wasm.simd=true;
ort.env.wasm.wasmPaths=new URL('./vendor/meal-ai/',import.meta.url).href;
self.onmessage=async({data})=>{
 let session;
 try{
  session=await ort.InferenceSession.create(new URL('./vendor/meal-ai/u2netp.onnx',import.meta.url).href,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  const feeds={[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,320,320])};
  const result=await session.run(feeds,[session.outputNames[0]]);
  const mask=Float32Array.from(result[session.outputNames[0]].data);
  self.postMessage({mask},[mask.buffer]);
 }catch(e){self.postMessage({error:'自动抠图未完成：'+String(e.message||e)})}finally{try{await session?.release()}catch{}}
};
