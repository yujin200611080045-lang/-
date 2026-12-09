// Device-aware budgets; power saving is independent of saved visual quality.
// No temperature APIs or fabricated thermal measurements.
export function powerProfile(normal,{mobile=false,saving=false,fixedPhoto=false,pressure=false}={}){
 const p={...normal};
 if(fixedPhoto){
  Object.assign(p,{photography:true,pixelRatio:mobile?1.3:1.65,mobileRatio:1.25,dprPixels:mobile?(pressure?320000:480000):1600000,shadow:mobile||pressure?512:1024});
 }
 if(mobile){
  // Idle breathing, weather and ambient motion remain visible, but a static
  // scene need not render at the movement rate.
  p.idleFps=Math.min(p.idleFps,saving?12:20);
  if(saving){
   p.activeFps=Math.min(p.activeFps,fixedPhoto?20:30);
   p.dprPixels=Math.min(p.dprPixels,fixedPhoto?480000:600000);
   p.mobileRatio=Math.min(p.mobileRatio,fixedPhoto?1.1:1.05);
   p.shadow=fixedPhoto?Math.min(512,p.shadow):0;
  }
 }
 return p;
}
export function createCadence(){let elapsed=0;return (dt,interval,force=false)=>{elapsed+=Math.max(0,dt);if(!force&&elapsed+1e-6<interval)return null;const step=elapsed;elapsed=0;return step}}
export function poseChanged(a,b,epsilon=.06){return Boolean(a||b)&&(!a||!b||Math.hypot(a.x-b.x,a.z-b.z,a.feet-b.feet)>epsilon||Math.abs(Math.atan2(Math.sin((a.yaw??0)-(b.yaw??0)),Math.cos((a.yaw??0)-(b.yaw??0))))>.08)}
