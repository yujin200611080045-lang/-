// Bed entry is staged: turn away, tip backwards, land and settle.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export function bedMotion(seconds,flop=false){
 if(!flop){const t=smooth(seconds/.85);return {turn:smooth(seconds/.3),travel:t,tilt:t,lift:.10*Math.sin(Math.PI*t),arms:0}}
 const fall=clamp((seconds-.32)/.44),travel=fall*fall,settle=clamp((seconds-.76)/.38);
 return {turn:smooth(seconds/.32),travel,tilt:travel+(.055*Math.sin(settle*Math.PI*2)*(1-settle)),lift:.15*Math.sin(Math.PI*fall)+.055*Math.sin(Math.PI*settle),arms:smooth(fall*3)*(1-.55*settle)};
}
