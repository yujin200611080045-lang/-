// Keep navigation on real treads. The body, eyes and foot solver use a
// continuous elevation only where the floor supplies one.
export function stairAt(world,x,z,feet){
 return world.structureFloors?.(x,z)?.find(s=>s.mode==='stairs'&&Number.isFinite(s.visualFeet)&&Math.abs(s.feet-feet)<.02);
}
export function followStair(previous,target,dt){
 if(!Number.isFinite(previous)||Math.abs(target-previous)>.35)return target;
 const delta=target-previous;
 return Math.abs(delta)<.0005?target:previous+delta*(1-Math.exp(-Math.max(0,dt)*24));
}
export function footSurface(world,x,z,feet,contact,onFlight){
 if(Number.isFinite(contact?.visualFeet))return contact.visualFeet;
 if(onFlight){
  // A swinging foot can reach two steps ahead, outside the body's step limit.
  const near=world.structureFloors?.(x,z)?.find(s=>s.mode==='stairs'&&Number.isFinite(s.visualFeet)&&Math.abs(s.feet-feet)<.4);
  if(near)return near.visualFeet;
 }
 return contact?.feet;
}
