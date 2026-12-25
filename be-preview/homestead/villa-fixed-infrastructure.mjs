import {cellAt,rectAt} from './build-metric.mjs';
import {localPoint} from './build-transform.mjs';
// Fixed building feature, derived from the integrated plan. No furniture or inventory objects.
export function villaPool(description){
 if(description.grade!==1)return null;
 const slot=description.levels[0];if(slot.level.id!=='modern-canopy-villa-floor-b1')return null;
 const cells=['3,9','4,9'];if(!cells.every(k=>slot.level.decks[k]&&!Object.hasOwn(description.levels[1].level.cells,k)))return null;
 const a=rectAt(description.metric,3,9),b=rectAt(description.metric,4,9);
 return {x0:a.x0+.12,x1:b.x0+b.w-.12,z0:a.z0+.12,z1:a.z0+a.d-.12,y:slot.y,depth:.55};
}
export function jiangnanGardenPool(description){
 const slot=description.levels[0];
 if(slot?.level.id==='jiangnan-grand-court-floor-0'){
  const keys=Array.from({length:4},(_,i)=>[4,5,6].map(x=>x+','+(8+i))).flat();
  if(!keys.every(k=>slot.level.decks[k]==='terrace'))return null;
  const a=rectAt(description.metric,4,8),b=rectAt(description.metric,6,11);
  const x0=a.x0+.18,x1=b.x0+b.w-.18,z0=a.z0+.18,z1=b.z0+b.d-.18;
  const deck={x0:x0+.85,x1:x1,z0:z0+1.35,z1:z1-1.35};
  // Three connected water strips, with the east side opening directly onto dry paving.
  return {x0,x1,z0,z1,y:slot.y,depth:.24,deck,water:[{x0,x1,z0,z1:deck.z0},{x0,x1:deck.x0,z0:deck.z0,z1:deck.z1},{x0,x1,z0:deck.z1,z1}]};
 }
 if(description.levels.length!==2||slot?.level.id!=='jiangnan-courtyard-floor-0'||slot.level.height!==4.2||!['3,4','3,5'].every(k=>slot.level.decks[k]==='terrace'))return null;
 const a=rectAt(description.metric,3,4),b=rectAt(description.metric,3,5);
 return {x0:a.x0+.18,x1:a.x0+a.w-.18,z0:a.z0+.18,z1:b.z0+b.d-.18,y:slot.y,depth:.24};
}
export function poolBlocks(description,pose,x,z,feet,head,radius=.17){
 const p=villaPool(description)??jiangnanGardenPool(description);if(!p)return false;const [u,v]=localPoint(pose,x,z),base=pose.y+p.y;
 return feet<base+p.depth+.08&&head>base&&(p.water??[p]).some(r=>u>r.x0-radius&&u<r.x1+radius&&v>r.z0-radius&&v<r.z1+radius);
}
