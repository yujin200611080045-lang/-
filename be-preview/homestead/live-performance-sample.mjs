export const performanceReportKey='be-home-performance-v1';
export function createLiveSample({getWorld,store,notify=()=>{},clock={set:(fn,ms)=>setTimeout(fn,ms),clear:id=>clearTimeout(id)},duration=15000}){
 let active=null,timer=null,closed=false,last=null;
 function finish(reason='complete'){
  if(!active)return null;const w=active;active=null;if(timer!==null)clock.clear(timer);timer=null;
  try{const result=w.finishPerformanceSample();if(!result)return null;
   last={schema:1,at:new Date().toISOString(),reason,...result};try{store.setItem(performanceReportKey,JSON.stringify(last))}catch{}
   notify('性能采样完成，返回家园设置复制报告。');return last;
  }catch(e){notify('性能采样失败：'+e.message);return null}
 }
 return {start(){if(closed||active)return false;const w=getWorld();if(!w||!w.startPerformanceSample())return false;active=w;timer=clock.set(()=>finish(),duration);notify('正在采样15秒，请正常移动和转动镜头。');return true},finish,dispose(){closed=true;finish('exit')},get running(){return !!active},report(){if(last)return last;try{return JSON.parse(store.getItem(performanceReportKey)||'null')}catch{return null}}};
}
