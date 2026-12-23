import {walkingContact} from './walk-contact.mjs?v=5';

export function readActorPose(value){
 if(!value||![value.x,value.z,value.feet].every(Number.isFinite))return null;
 return {x:value.x,z:value.z,feet:value.feet,yaw:Number.isFinite(value.yaw)?value.yaw:0};
}
// Preserve an existing floor when it remains walkable; never guess a wet or obstructed spawn.
export function safeActorPose(world,origins,dimensions,blocked=()=>false){
 const limit=world.terrain.exploreRadius??150;
 for(const p of origins.filter(Boolean)){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.hypot(p.x,p.z)>limit)continue;
  for(let i=0;i<97;i++){
   const r=i===0?0:.38+Math.floor((i-1)/12)*.6,a=i*2.399963;
   const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
   if(Math.hypot(x,z)>limit)continue;
   const c=walkingContact(world,x,z,p.feet,dimensions);
   if(c&&(!Number.isFinite(p.feet)||Math.abs(c.feet-p.feet)<.65)&&!blocked(x,z,c.feet))return {x,z,feet:c.feet,yaw:Number.isFinite(p.yaw)?p.yaw:0};
  }
 }
 return null;
}
// Camera sphere approximation along the target-to-camera arm. Small increments avoid
// slipping through thin walls, and structure collision uses actual building/furniture data.
export function cameraProbe(world,target,distance){
 const vegetation=(world.nearby?.(target.x,target.z,distance+5)??[]).filter(o=>['tree','stone','log','shrub'].includes(o.kind)).map(o=>{const s=o.scale*(world.plantGrowth?.(o.id)??1),a=Math.cos(o.angle),b=Math.sin(o.angle),length=3.45*s;return {o,s,a,b,length,end:o.kind==='log'?world.terrain.sample(o.x+a*length,o.z+b*length).y:o.y}});
 const solid=(x,y,z)=>vegetation.some(({o,s,a,b,length,end})=>{
  const dy=y-o.y,dx=x-o.x,dz=z-o.z;
  if(o.kind==='tree'){const height=(o.variant===2?7.3:o.variant===1?4.9:5.6)*s,wide=o.variant===2?.65:1;
   return (dy>height*.48&&dy<height*1.35&&Math.hypot(dx,dz)<2.40*s*wide)||(dy>.3&&dy<height&&Math.hypot(dx,dz)<.53*s)}
  if(o.kind==='log'){const t=Math.max(0,Math.min(length,dx*a+dz*b));const h=o.y+(end-o.y)*t/length;return Math.hypot(dx-a*t,dz-b*t)<.48*s&&Math.abs(y-h-.31*s)<.45*s}
  if(o.kind==='stone')return dy>-.1&&dy<.96*s&&Math.hypot(dx,dz)<.86*s;
  return dy>0&&dy<.85*s&&Math.hypot(dx,dz)<.8*s;
 });
 return (direction,distance)=>{
 // Ignore foliage already overlapping the shoulder target; shorten when entering another volume.
 const insideAtStart=solid(target.x,target.y,target.z);let inside=insideAtStart;
 let safe=0;
 for(let t=.08;t<=distance+.001;t+=.09){
  const s=Math.min(t,distance),x=target.x+direction.x*s,y=target.y+direction.y*s,z=target.z+direction.z*s;
  const excavation=world.excavationAt?.(x,z);
  const natural=world.terrain.sample(x,z).y;
  const land=excavation?.bottom??(world.gradedElevation?.(x,z,natural)??natural);
  const foliage=solid(x,y,z);if(!foliage)inside=false;
  if((foliage&&!inside)||y<land+.14||world.blocksStructure?.(x,z,y-.09,y+.09,{radius:.10})||
     (!excavation&&y<land+5.5&&world.blocksWalking(x,z)))break;
  safe=s;
 }
 return Math.max(.035,Math.min(distance,safe-.10));
 };
}
export function cameraArm(world,target,direction,distance){return cameraProbe(world,target,distance)(direction,distance)}

// A deliberate close pose may end inside the normal walking exclusion radius.
// Allow a manual step only when it reduces an existing overlap; never allow
// entering a new occupied capsule or walking further into a peer.
export function peerBlocksStep(peer, target, radius, from=null){
 const dist=p=>Math.hypot(peer.x-p.x,peer.z-p.z),next=dist(target);
 if(Math.abs((peer.feet??peer.y)-target.feet)>=1.1||next>=radius)return false;
 return !(from&&Math.abs((peer.feet??peer.y)-from.feet)<1.1&&next>dist(from)+1e-7);
}
