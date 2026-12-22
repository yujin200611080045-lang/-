// Every independent release must be attempted, even if an earlier disposer fails.
// In particular, WebGL context loss must still run after a resource error.
export function releaseSceneResources(resources,renderer,{stop,observer,report=console.warn}={}){
 const failures=[];
 function attempt(fn){try{fn()}catch(error){failures.push(error)}}
 attempt(()=>stop?.());attempt(()=>observer?.disconnect());
 while(resources.length)attempt(resources.pop());
 attempt(()=>renderer?.dispose());attempt(()=>renderer?.forceContextLoss());
 if(failures.length)try{report('家园资源清理异常（已继续释放其他资源）',failures)}catch{}
 return failures;
}
