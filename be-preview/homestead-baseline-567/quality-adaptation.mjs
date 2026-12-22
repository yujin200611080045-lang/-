// Multiple consecutive windows and asymmetric cooldown prevent oscillation.
export function createAdaptation(){return {bad:0,good:0,last:-Infinity}}
export function adaptResolution(state,now,fps,scale,{target=30,min=.68,allowTier=false,tier=0,maxTier=1}={}){
 const low=fps<target-3,high=fps>=target-1;
 state.bad=low?state.bad+1:0;state.good=high?state.good+1:0;
 if(state.bad>=2&&now-state.last>=8000){
  if(scale>min+.001){state.last=now;state.bad=state.good=0;return {scale:Math.max(min,scale-.08),tier}}
  if(allowTier&&tier>0){state.last=now;state.bad=state.good=0;return {scale:Math.min(1,scale+.08),tier:tier-1}}
 }
 if(state.good>=4&&now-state.last>=16000){
  if(scale<.999){state.last=now;state.bad=state.good=0;return {scale:Math.min(1,scale+.04),tier}}
  if(allowTier&&tier<maxTier){state.last=now;state.bad=state.good=0;return {scale:.88,tier:tier+1}}
 }
 return {scale,tier};
}
