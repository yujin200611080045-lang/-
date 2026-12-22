// Deadline-based rendering. Idle frames sleep; interactive input and async
// scene updates wake them without allowing callbacks from a retired loop.
export function createFrameLoop(draw,rate,clock={now:()=>performance.now(),raf:f=>requestAnimationFrame(f),cancelRaf:id=>cancelAnimationFrame(id),timer:(f,ms)=>setTimeout(f,ms),cancelTimer:id=>clearTimeout(id)}){
 let request=null,timer=null,running=false,next=0,previousRate=0,generation=0;
 function schedule(){
  if(!running||request!==null||timer!==null)return;
  const token=generation,delay=next-clock.now()-8;
  function enqueueFrame(){
   if(!running||generation!==token||request!==null)return;
   const entry={id:null};request=entry;
   entry.id=clock.raf(now=>{
    if(!running||generation!==token||request!==entry)return;
    request=null;tick(now,token);
   });
  }
  if(rate()<=20&&delay>8){
   const entry={id:null};timer=entry;
   entry.id=clock.timer(()=>{if(!running||generation!==token||timer!==entry)return;timer=null;enqueueFrame()},delay);
  }else enqueueFrame();
 }
 function tick(now,token){
  const fps=Math.max(1,rate()),interval=1000/fps;
  if(fps!==previousRate){next=0;previousRate=fps}
  if(now+.75>=next){
   next=next&&now-next<interval?next+interval:now+interval;
   draw(now);
  }
  if(running&&generation===token)schedule();
 }
 function clear(){const r=request,t=timer;request=timer=null;if(r!==null)clock.cancelRaf(r.id);if(t!==null)clock.cancelTimer(t.id)}
 return {
  start(){if(running)return false;running=true;generation++;next=0;previousRate=0;schedule();return true},
  stop(){running=false;generation++;clear()},
  wake(){if(!running)return;if(timer!==null){const t=timer;timer=null;clock.cancelTimer(t.id);if(rate()!==previousRate)next=0;schedule()}else if(request===null)schedule()}
 };
}
