// Keep a deadline rather than rounding to a whole number of display refreshes.
export function createFrameLoop(draw,rate){
 let request=0,running=false,next=0,previousRate=0;
 function tick(now){
  if(!running)return;
  const fps=rate(),interval=1000/fps;
  if(fps!==previousRate){next=0;previousRate=fps}
  if(now+.75>=next){
   next=next&&now-next<interval?next+interval:now+interval;
   draw(now);
  }
  if(running)request=requestAnimationFrame(tick);
 }
 return {
  start(){
   if(running)return false;
   running=true;next=0;
   request=requestAnimationFrame(tick);
   return true;
  },
  stop(){running=false;cancelAnimationFrame(request)},
 };
}
