// Meters / real seconds; a stride is a complete left/right gait cycle.
export const actorWalkSpeed=1.35;
export const paceMultipliers=Object.freeze({walk:1,brisk:1.36,run:2.04});
export function actorPace(speed,place,bound){
 return speed*(bound?(place==='stairs'?.53:place==='inside'?.64:.75):(place==='stairs'?.65:place==='inside'?.85:1.18));
}
export function gaitStride(speed,running=false){
 // Increase stride with velocity instead of imposing an unrelated clock cap.
 return running?Math.max(.92,Math.min(1.30,.90+speed*.13)):Math.max(.52,Math.min(.92,.48+speed*.23));
}
export function gaitAdvance(dt,distance,duration,running=false){
 if(!(dt>0&&distance>0&&duration>0))return 0;
 return distance/gaitStride(distance/dt,running)*duration;
}
