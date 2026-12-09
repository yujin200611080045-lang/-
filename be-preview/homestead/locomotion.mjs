// Metres / real seconds. The exported Mochi walk was authored at 0.194 m/s;
// using that root-motion speed to drive the clip under joystick control made
// the arms and feet cycle up to eleven times faster than the authored motion.
export const actorWalkSpeed=.63;
export function actorPace(speed,place,bound){
 const pace=speed*(place==='stairs'?.65:place==='inside'?.85:1.18);
 return bound?pace*.30:pace;
}
export function gaitAdvance(dt,distance,duration,running=false){
 if(!(dt>0&&distance>0&&duration>0))return 0;
 const stride=running?.76:.60; // full left/right cycle, not single step
 const cycles=Math.min(distance/stride,dt*(running?1.55:1.08));
 return cycles*duration;
}
