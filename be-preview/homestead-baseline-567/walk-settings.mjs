// The island terrain and the blueprint grid share metre-based world coordinates.
export const walkDefaults=Object.freeze({eyeHeight:1.15,speed:1.8,sensitivity:1,fov:60,bob:false});
export const walkSliders=[
 ['eyeHeight','视线高度',.85,1.65,.05,2,' 米'],
 ['speed','步行速度（室外）',.65,3,.05,2,' 米/秒'],
 ['sensitivity','转向灵敏度',.4,1.6,.05,2,' 倍'],
 ['fov','垂直视野',44,64,1,0,'°'],
];
export function readWalkSettings(saved){
 const settings={...walkDefaults,bob:saved?.bob===true};
 for(const [key,,min,max] of walkSliders){
  if(Number.isFinite(saved?.[key]))settings[key]=Math.max(min,Math.min(max,saved[key]));
 }
 return settings;
}
export function paceFor(speed,place){
 return speed*(place==='stairs'?.65:place==='inside'?.85:1.18);
}
export function verticalFov(requested,aspect){
 const horizontalLimit=92*Math.PI/360;
 const fitted=2*Math.atan(Math.tan(horizontalLimit)/Math.max(.1,aspect))*180/Math.PI;
 return Math.min(requested,fitted);
}

