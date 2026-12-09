// Deadline-based rendering. Idle frames sleep instead of running a callback at
// every screen refresh; pointer/keyboard input can wake sleeping frames.
export function createFrameLoop(draw,rate,clock={now:()=>performance.now(),raf:f=>requestAnimationFrame(f),cancelRaf:id=>cancelAnimationFrame(id),timer:(f,ms)=>setTimeout(f,ms),cancelTimer:id=>clearTimeout(id)}){
 let request=null,timer=null,running=false,next=0,previousRate=0,generation=0;
 function schedule(){
  if(!running||request!==null||timer!==null)return;
  const token=generation,delay=next-clock.now()-8;
  if(rate()<=20&&delay>8){
   timer=clock.timer(()=>{timer=null;if(running&&generation===token)request=clock.raf(tick)},delay);
  }else request=clock.raf(tick);
 }
 function tick(now){
  request=null;if(!running)return;const token=generation;
  const fps=Math.max(1,rate()),interval=1000/fps;
  if(fps!==previousRate){next=0;previousRate=fps}
  if(now+.75>=next){
   next=next&&now-next<interval?next+interval:now+interval;
   draw(now);
  }
  if(running&&generation===token)schedule();
 }
 function clear(){if(request!==null)clock.cancelRaf(request);if(timer!==null)clock.cancelTimer(timer);request=timer=null}
 return {
  start(){if(running)return false;running=true;generation++;next=0;previousRate=0;schedule();return true},
  stop(){running=false;generation++;clear()},
  wake(){if(!running)return;if(timer!==null){clock.cancelTimer(timer);timer=null;next=0;schedule()}}
 };
}
