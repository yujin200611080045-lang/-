import {isEstate,estateGradingSite} from './tingyu-estate-foundation.mjs?v=2';
import {localPoint} from './build-transform.mjs';
import {excavationCells} from './basement-excavation.mjs?v=3';
import {rectAt,cleanMetric} from './build-metric.mjs';
export const gradeApron=10;
export function gradingSites(buildings){
 const groups=new Map();for(const c of excavationCells(buildings)){let g=groups.get(c.buildingId);if(!g){g={pose:c.pose,cells:[],x0:Infinity,z0:Infinity,x1:-Infinity,z1:-Infinity};groups.set(c.buildingId,g)}g.cells.push(c);g.x0=Math.min(g.x0,c.x0);g.z0=Math.min(g.z0,c.z0);g.x1=Math.max(g.x1,c.x1);g.z1=Math.max(g.z1,c.z1)}
 // Solid grand courts need a flush landscaped grade, not an exposed platform.
 for(const b of buildings??[]){
  if(b.foundation==='stilts'||b.plan?.levels?.[0]?.id!=='jiangnan-grand-court-floor-0'||![b.x,b.y,b.z].every(Number.isFinite))continue;
  const metric=cleanMetric(b.plan.metric),cells=Object.keys(b.plan.levels[0].cells??{}).map(key=>{const [i,j]=key.split(',').map(Number),r=rectAt(metric,i,j);return {x0:r.x0,z0:r.z0,x1:r.x0+r.w,z1:r.z0+r.d}});
  if(!cells.length)continue;
  groups.set(b.id,{pose:b,cells,x0:Math.min(...cells.map(c=>c.x0)),z0:Math.min(...cells.map(c=>c.z0)),x1:Math.max(...cells.map(c=>c.x1)),z1:Math.max(...cells.map(c=>c.z1)),flush:true});
 }
 for(const b of buildings??[])if(isEstate(b))groups.set(b.id,estateGradingSite(b));
 return [...groups.values()];
}
export function gradeElevation(sites,x,z,natural,terrain){
 let y=natural;for(const g of sites){const [u,v]=localPoint(g.pose,x,z);const bound=Math.hypot(Math.max(g.x0-u,0,u-g.x1),Math.max(g.z0-v,0,v-g.z1));const apron=g.apron??gradeApron;if(bound>=apron)continue;let distance=Infinity;for(const c of g.cells){distance=Math.min(distance,Math.hypot(Math.max(c.x0-u,0,u-c.x1),Math.max(c.z0-v,0,v-c.z1)));if(distance===0)break}if(g.flush)distance=Math.max(0,distance-(g.padding??1.5));if(distance>=apron)continue;const t=1-distance/apron;let w=t*t*(3-2*t);if(terrain&&!g.estate){const q=terrain.sample(x,z);if(q.waterLevel!=null||q.shore<.5||q.wet<.27||q.y<.18)continue;const dry=Math.max(0,Math.min(1,(Math.min(q.shore-.5,(q.wet??10)-.27))/2));if(!g.flush||distance>0)w*=dry*dry*(3-2*dry)}y+=((g.target??(g.pose.y-(g.flush?.015:.08)))-y)*w}return y;
}
