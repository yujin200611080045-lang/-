// Meters / real seconds; a stride is a complete left/right gait cycle.
export const actorWalkSpeed=1.35;
export const paceMultipliers=Object.freeze({slow:.58,walk:1,brisk:1.36,run:1.85});
export function actorPace(speed,place,bound){
 return speed*(bound?(place==='stairs'?.53:place==='inside'?.64:.75):(place==='stairs'?.65:place==='inside'?.85:1.18));
}
export function gaitStride(speed,running=false){
 // Increase stride with velocity instead of imposing an unrelated clock cap.
 return running?Math.max(.78,Math.min(1.18,.72+speed*.20)):Math.max(.52,Math.min(.92,.48+speed*.23));
}
export function gaitAdvance(dt,distance,duration,running=false){
 if(!(dt>0&&distance>0&&duration>0))return 0;
 return distance/gaitStride(distance/dt,running)*duration;
}
