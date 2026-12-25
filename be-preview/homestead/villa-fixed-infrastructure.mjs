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
  if(!['4,7','5,7','4,8','5,8'].every(k=>slot.level.decks[k]==='terrace'))return null;
  const a=rectAt(description.metric,4,7),b=rectAt(description.metric,5,8);
  return {x0:a.x0+.18,x1:b.x0+b.w-.18,z0:a.z0+.18,z1:b.z0+b.d-.18,y:slot.y,depth:.24};
 }
 if(description.levels.length!==2||slot?.level.id!=='jiangnan-courtyard-floor-0'||slot.level.height!==4.2||!['3,4','3,5'].every(k=>slot.level.decks[k]==='terrace'))return null;
 const a=rectAt(description.metric,3,4),b=rectAt(description.metric,3,5);
 return {x0:a.x0+.18,x1:a.x0+a.w-.18,z0:a.z0+.18,z1:b.z0+b.d-.18,y:slot.y,depth:.24};
}
export function poolBlocks(description,pose,x,z,feet,head,radius=.17){
 const p=villaPool(description)??jiangnanGardenPool(description);if(!p)return false;const [u,v]=localPoint(pose,x,z),base=pose.y+p.y;
 return feet<base+p.depth+.08&&head>base&&u>p.x0-radius&&u<p.x1+radius&&v>p.z0-radius&&v<p.z1+radius;
}
