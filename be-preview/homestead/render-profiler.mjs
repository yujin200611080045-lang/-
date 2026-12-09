// Opt-in profiling; never issues synchronous GPU fences during normal play.
export function createRenderProfiler(renderer,enabled){
 const gl=renderer.getContext();
 if(!enabled)return null;
 const debug=gl.getExtension('WEBGL_debug_renderer_info');
 const gpu=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const hardware={renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),vendor:debug?gl.getParameter(debug.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR),gpuTimer:!!gpu};
 let samples={},queries=[],frameCount=0,previous=0,flags={},query=null;
 const add=(name,n)=>{(samples[name]??=[]).push(n);if(samples[name].length>240)samples[name].shift()};
 function reset(next={}){flags={...next};samples={};frameCount=0;previous=0;for(const item of queries)gl.deleteQuery(item);queries=[]}
 function begin(now){if(previous)add('frameInterval',now-previous);previous=now;frameCount++}
 function measure(name,fn){const start=performance.now();try{return fn()}finally{add(name,performance.now()-start)}}
 function beginGPU(){
  if(!gpu)return;
  for(let i=queries.length-1;i>=0;i--){const q=queries[i];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(gpu.GPU_DISJOINT_EXT))add('gpu',gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);queries.splice(i,1)}}
  if(queries.length<8){query=gl.createQuery();gl.beginQuery(gpu.TIME_ELAPSED_EXT,query)}
 }
 function endGPU(){
  if(query){gl.endQuery(gpu.TIME_ELAPSED_EXT);queries.push(query);query=null}
  if(flags.fence)measure('completionWait',()=>gl.finish());
 }
 function stats(){const summary={};for(const [name,values] of Object.entries(samples)){const sorted=values.slice().sort((a,b)=>a-b);summary[name]={mean:values.reduce((a,b)=>a+b,0)/values.length,p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],n:values.length}}return {hardware,frames:frameCount,timings:summary,flags}}
 return {begin,measure,record:add,beginGPU,endGPU,stats,reset,get flags(){return flags},dispose(){for(const q of queries)gl.deleteQuery(q)}};
}
