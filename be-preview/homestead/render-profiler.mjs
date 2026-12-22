// Opt-in profiling: asynchronous GPU timer queries, no synchronous fences in user samples.
export function summarize(values){
 if(!values.length)return null;
 const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length;
 return {mean:values.reduce((a,b)=>a+b,0)/n,p50:sorted[Math.floor(n*.5)],p95:sorted[Math.floor(n*.95)],min:sorted[0],max:sorted[n-1],n};
}
export function frameMetrics(values){
 const s=summarize(values);if(!s)return null;
 const slow=values.slice().sort((a,b)=>b-a).slice(0,Math.max(1,Math.ceil(values.length*.01)));
 return {average:1000/s.mean,minimum:1000/s.max,onePercentLow:1000/summarize(slow).mean,longFrames:values.filter(x=>x>=50).length,stallFrames:values.filter(x=>x>=100).length,maxFrameMs:s.max,frameTimeStdDev:Math.sqrt(values.reduce((a,b)=>a+(b-s.mean)**2,0)/values.length),p95FrameMs:s.p95};
}
export function createRenderProfiler(renderer,enabled){
 if(!enabled)return null;
 const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info'),gpu=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const hardware={renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),vendor:debug?gl.getParameter(debug.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR),gpuTimer:!!gpu,rendererVisibility:debug?'unmasked':'masked'};
 hardware.software=/swiftshader|llvmpipe|software rasterizer/i.test(hardware.renderer);
 let samples={},queries=[],frameCount=0,previous=0,flags={},query=null,start=performance.now(),disjoint=0,overflow=false;
 const add=(name,n)=>{if(!Number.isFinite(n))return;const a=samples[name]??=[];if(a.length<3000)a.push(n);else overflow=true};
 function releaseQueries(){if(query){gl.endQuery(gpu.TIME_ELAPSED_EXT);gl.deleteQuery(query);query=null}for(const q of queries)gl.deleteQuery(q);queries=[]}
 function reset(next={}){flags={...next};samples={};frameCount=0;previous=0;start=performance.now();disjoint=0;overflow=false;releaseQueries()}
 function begin(now){if(previous&&now>previous)add('frameInterval',now-previous);previous=now;frameCount++}
 function measure(name,fn){const t=performance.now();try{return fn()}finally{add(name,performance.now()-t)}}
 function pollGPU(){
  if(!gpu)return;
  if(gl.getParameter(gpu.GPU_DISJOINT_EXT)){disjoint++;delete samples.gpu;for(const q of queries)gl.deleteQuery(q);queries=[];return}
  for(let i=queries.length-1;i>=0;i--){const q=queries[i];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){add('gpu',gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);queries.splice(i,1)}}
 }
 function beginGPU(){if(!gpu||query)return;pollGPU();if(queries.length<8){query=gl.createQuery();if(query)gl.beginQuery(gpu.TIME_ELAPSED_EXT,query)}}
 function endGPU(){if(query){gl.endQuery(gpu.TIME_ELAPSED_EXT);queries.push(query);query=null}if(flags.fence)measure('completionWait',()=>gl.finish())}
 function stats(){pollGPU();const timings={};for(const [name,values] of Object.entries(samples))timings[name]=summarize(values);return {hardware,frames:frameCount,durationMs:performance.now()-start,frameMetrics:frameMetrics(samples.frameInterval??[]),timings,flags,overflow,gpuDisjoint:disjoint,gpuPending:queries.length}}
 return {begin,measure,record:add,beginGPU,endGPU,stats,reset,get flags(){return flags},dispose(){releaseQueries()}};
}
