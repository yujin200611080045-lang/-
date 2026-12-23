import {localPoint} from './build-transform.mjs';
import {excavationCells} from './basement-excavation.mjs';
export const gradeApron=10;
export function gradingSites(buildings){
 const groups=new Map();for(const c of excavationCells(buildings)){let g=groups.get(c.buildingId);if(!g){g={pose:c.pose,cells:[],x0:Infinity,z0:Infinity,x1:-Infinity,z1:-Infinity};groups.set(c.buildingId,g)}g.cells.push(c);g.x0=Math.min(g.x0,c.x0);g.z0=Math.min(g.z0,c.z0);g.x1=Math.max(g.x1,c.x1);g.z1=Math.max(g.z1,c.z1)}
 return [...groups.values()];
}
export function gradeElevation(sites,x,z,natural,terrain){
 let y=natural;for(const g of sites){const [u,v]=localPoint(g.pose,x,z);const bound=Math.hypot(Math.max(g.x0-u,0,u-g.x1),Math.max(g.z0-v,0,v-g.z1));if(bound>=gradeApron)continue;let distance=Infinity;for(const c of g.cells){distance=Math.min(distance,Math.hypot(Math.max(c.x0-u,0,u-c.x1),Math.max(c.z0-v,0,v-c.z1)));if(distance===0)break}if(distance>=gradeApron)continue;const t=1-distance/gradeApron;let w=t*t*(3-2*t);if(terrain){const q=terrain.sample(x,z);if(q.waterLevel!=null||q.shore<.5||q.wet<.27||q.y<.18)continue;const dry=Math.max(0,Math.min(1,(Math.min(q.shore-.5,(q.wet??10)-.27))/2));w*=dry*dry*(3-2*dry)}y+=(g.pose.y-.08-y)*w}return y;
}
