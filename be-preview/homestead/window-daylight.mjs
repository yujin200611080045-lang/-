import {cellAt,edgeAt} from './build-metric.mjs';
import {localPoint} from './build-transform.mjs';
import {edgeCells,openingDimensions} from './build-plan.mjs';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Only outside-facing openings in the same room contribute. No raycasts or extra lights.
export function roomDaylight(description,roomMaps,building,position){
 const [x,z]=localPoint(building,position.x,position.z),feet=position.feet;
 if(!Number.isFinite(feet))return null;
 const index=description.levels.findIndex(slot=>Math.abs(building.y+slot.y-feet)<.25&&Object.hasOwn(slot.level.cells,cellAt(slot.metric,x,z))&&!slot.holes.has(cellAt(slot.metric,x,z))&&!slot.level.decks[cellAt(slot.metric,x,z)]);
 if(index<0)return null;
 const slot=description.levels[index],room=roomMaps[index],key=cellAt(slot.metric,x,z),id=room.get(key);let exposure=0;
 for(const [edge,wall] of slot.walls){if(wall.type!=='window'&&!(wall.type==='door'&&wall.frame==='panoramic'))continue;const cells=edgeCells(edge),inside=cells.filter(k=>Object.hasOwn(slot.level.cells,k)&&!slot.level.decks[k]);if(inside.length!==1||room.get(inside[0])!==id)continue;if(description.grade===1&&index===0){const outside=cells.find(k=>k!==inside[0]);if(!slot.level.decks[outside]||Object.hasOwn(description.levels[1].level.cells,outside))continue;}const p=edgeAt(slot.metric,edge),dim=openingDimensions(wall,slot.level.height,p.length);const privacy=slot.level.id.startsWith('modern-canopy-villa-floor-')&&dim.width<1;exposure+=dim.width*dim.height*(privacy?.45:1)/(3+Math.hypot(p.x-x,p.z-z)**2)}
 return {inside:true,exposure:clamp(exposure,0,1),villa:slot.level.id.startsWith('modern-canopy-villa-floor-')};
}
export function indoorDaylightAdjustment(daylight,exposure,villa=false){const d=clamp(daylight,0,1),e=clamp(exposure??0,0,1);return villa?{ambient:1+d*(.15+.38*e),sun:1-d*.10*(1-e)}:{ambient:1+d*(.04+.14*e),sun:1-d*.12*(1-e)}}
