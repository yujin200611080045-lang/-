// World climate is minute-granular. Keep a frame-local value, and refresh
// across minute boundaries or explicit preview changes.
export function createFrameClimate(read,clock=()=>Date.now()){
 let minute=null,lastPreview=undefined,value;
 return function climate(preview=null){
  const key=Math.floor(clock()/60000);
  if(key!==minute||preview!==lastPreview||value===undefined){minute=key;lastPreview=preview;value=preview??read()}
  return value;
 };
}
