import {isEstate,estatePoolCut} from './tingyu-estate-foundation.mjs?v=2';
import {gradeIndex,levelBase} from './basement-contract.mjs';
import {localPoint,worldPoint} from './build-transform.mjs';
import {rectAt,cleanMetric} from './build-metric.mjs';
// Derived only from the current building list. Never edits island terrain or saved height samples.
export function excavationCells(buildings){
 const out=[];
 for(const b of buildings??[]){
  if(isEstate(b)){out.push(estatePoolCut(b));continue;}
  if(!gradeIndex(b.plan)||![b.x,b.y,b.z].every(Number.isFinite)||b.foundation==='stilts')continue;
  const metric=cleanMetric(b.plan.metric),bottom=b.y+levelBase(b.plan);
  for(const key of Object.keys(b.plan.levels[0].cells??{})){
   const [i,j]=key.split(',').map(Number);if(!Number.isInteger(i)||!Number.isInteger(j)||Math.abs(i)>18||Math.abs(j)>18)continue;
   const r=rectAt(metric,i,j);out.push({buildingId:b.id,pose:b,bottom,x0:r.x0,z0:r.z0,x1:r.x0+r.w,z1:r.z0+r.d,key});
  }
 }
 return out;
}
export function excavationAt(cells,x,z){
 let found=null;
 for(const c of cells){const [u,v]=localPoint(c.pose,x,z);if(u>=c.x0-1e-8&&u<=c.x1+1e-8&&v>=c.z0-1e-8&&v<=c.z1+1e-8&&(!found||c.bottom<found.bottom))found=c}
 return found;
}
// Split a polygon by one axis-aligned plane in the building's local coordinates.
// Vertex payload is [local x, local z, ...interpolated attributes].
function split(poly,axis,limit,sign){
 const inside=[],outside=[];if(!poly.length)return [inside,outside];
 const distance=p=>sign*(p[axis]-limit);
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b),ia=da>=0,ib=db>=0;
  (ia?inside:outside).push(a);
  if(ia!==ib){const t=da/(da-db),p=a.map((v,j)=>v+(b[j]-v)*t);inside.push(p);outside.push(p)}
 }
 return [inside,outside];
}
// Subtract the rectangular cut from a terrain triangle, preserving interpolated
// heights/colors/UVs at exact edges. Uncut triangles keep their original data.
export function subtractExcavationTriangle(triangle,cell){
 const local=triangle.map(([x,z,...attrs])=>[...localPoint(cell.pose,x,z),...attrs]);
 let pending=local;const remainder=[];
 for(const [axis,limit,sign] of [[0,cell.x0,1],[0,cell.x1,-1],[1,cell.z0,1],[1,cell.z1,-1]]){
  const [inside,outside]=split(pending,axis,limit,sign);
  if(outside.length>=3)remainder.push(outside);pending=inside;
  if(!pending.length)break;
 }
 if(pending.length<3)return [triangle];
 const result=[];
 for(const poly of remainder)for(let i=1;i+1<poly.length;i++){
  const a=poly[0],b=poly[i],c=poly[i+1];
  if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-10)continue;
  result.push([a,b,c].map(([x,z,...attrs])=>[...worldPoint(cell.pose,x,z),...attrs]));
 }
 return result;
}
export function clipTerrainTriangle(triangle,cells){
 let triangles=[triangle];
 for(const c of cells){
  const next=[];
  for(const t of triangles){
   const local=t.map(([x,z])=>localPoint(c.pose,x,z));
   if(Math.max(...local.map(p=>p[0]))<=c.x0||Math.min(...local.map(p=>p[0]))>=c.x1||Math.max(...local.map(p=>p[1]))<=c.z0||Math.min(...local.map(p=>p[1]))>=c.z1){next.push(t);continue}
   next.push(...subtractExcavationTriangle(t,c));
  }
  triangles=next;if(!triangles.length)break;
 }
 return triangles;
}
