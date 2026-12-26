import {readEstatePlacement,surveyEstateSite,estateType,estateRevision} from './tingyu-estate-site.mjs?v=4';
import {localPoint} from './build-transform.mjs?v=1';
import {estateInfluence} from './tingyu-estate-foundation.mjs?v=2';
import {estateDoors} from './tingyu-estate-walk.mjs?v=3';
import {spendMaterials,planSiteClear} from './harvest.mjs?v=12';
import {makeId} from './build-plan.mjs?v=21';
// One fixed estate per island in the first release to bound model and grade
// resources. Costs are an explicit gameplay balance, not a real building bill.
export const estateCost=Object.freeze({stone:480,brick:260,plank:420});
export function readEstates(rows){
 const out=[],ids=new Set();
 for(const raw of Array.isArray(rows)?rows:[]){
  const r=readEstatePlacement(raw);if(!r||ids.has(r.id))continue;
  ids.add(r.id);out.push(r);
 }
 return out;
}
export function planEstateConstruction(state,world,pose,{id=makeId(),clearPlants=false}={}){
 const existing=readEstates(state.estates);
 if(existing.length)throw Error('目前每座岛仅支持一座听雨水院');
 if(state.buildings.some(h=>h.id===id)||typeof id!=='string'||!id.trim()||id.length>100)throw Error('建筑编号冲突');
 const report=surveyEstateSite(world,pose,[...state.buildings,...existing]);
 if(report.errors.length)throw Error(report.errors[0]);
 if((state.outdoor?.animals??[]).some(a=>{const [x,z]=localPoint(report.footprint,a.x,a.z);return Math.abs(x)<=report.footprint.hw+1&&Math.abs(z)<=report.footprint.hd+1;}))throw Error('先移开院落地基范围内的动物');
 if(report.clear.length&&!clearPlants)throw Error('请确认地基范围内的小型植被清理');
 const inventory=spendMaterials(state.inventory,estateCost);
 const clear=report.clear.length?planSiteClear({...state,inventory},world,report.clear):{state:{...state,inventory},events:[],gain:{}};
 const estate=readEstatePlacement({id,architecture:estateType,revision:estateRevision,x:pose.x,z:pose.z,y:report.y,angle:pose.angle,apron:report.apron,doors:{}});
 if(!estate)throw Error('建筑存档无效');
 return {...clear,estate,state:{...clear.state,estates:[...existing,estate]}};
}
export function planEstateRemoval(state,id){
 if(!readEstates(state.estates).some(e=>e.id===id))throw Error('找不到听雨水院');
 // Return placed furniture to inventory rather than deleting it. No refund of
 // consumed construction resources; terrain overlay is derived from estates.
 return {...state,estates:state.estates.filter(e=>e.id!==id),furniture:{...state.furniture,items:(state.furniture?.items??[]).map(row=>row.placement?.buildingId===id?{...row,placement:null,interaction:{...row.interaction,on:false}}:row)}};
}
const doors=new Set(estateDoors().map(d=>d.id));
export function planEstateDoor(state,id,key,open){
 if(!doors.has(key)||!readEstates(state.estates).some(e=>e.id===id))throw Error('找不到门扇');
 return {...state,estates:state.estates.map(e=>{
  if(e.id!==id)return e;const flags={...e.doors};if(open)flags[key]=true;else delete flags[key];return {...e,doors:flags};
 })};
}
export function estateVolumes(state){return readEstates(state.estates).map(estateInfluence);}
