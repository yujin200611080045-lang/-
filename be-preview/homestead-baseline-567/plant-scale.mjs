// The licensed Mochi body is unchanged. All values are world metres.
export const MOCHI_HEIGHT=1.063;
export function groundPlantHeight(kind,scale=1,variant=0){
 const t=Math.max(0,Math.min(1,(scale-.5)/1.1));
 const [lo,hi]=kind==='grass'?(variant===5?[.15,.25]:[.05,.12]):kind==='fern'?[.20,.45]:[.10,.25];
 return MOCHI_HEIGHT*(lo+(hi-lo)*t);
}
// Matrix translation identifies the same crown lobe in every LOD.
export function crownLeafFactor(climate,species,x,y,z){
 if(species==='pine')return 1;
 if(climate.leafiness<=0)return .001;
 const h=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;
 const threshold=.10+.77*(h-Math.floor(h));
 const t=Math.max(0,Math.min(1,(climate.leafiness-threshold+.13)/.26));
 return Math.max(.001,t*t*(3-2*t));
}
