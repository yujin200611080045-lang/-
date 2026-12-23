import {gradeApron} from './basement-grading.mjs';
import {basementConstructionError} from './basement-contract.mjs?v=1';
import {constructionCost,describePlan,makeId} from './build-plan.mjs?v=8';
import {planSiteClear,spendMaterials} from './harvest.mjs?v=12';
import {canClearPlant,intersectVolumes,localVolumes,objectsInVolumes,siteVolumes,entryStepsOf,entryProfile} from './build-space.mjs?v=12';
import {poseAngle,worldPoint} from './build-transform.mjs?v=1';

import {furnitureOf,reconcileFurniture} from './furniture-state.mjs?v=33';
import {furnitureCatalog} from './furniture-catalog.mjs?v=8';
const priorGeometry=new WeakMap();
// Reuse the actual reconciliation path without committing any state. Report
// items that would be returned to inventory, including dependent decorations.
export function renovationConflicts(state,existing,plan){
 if(!existing||existing.plan===plan)return [];
 const candidate={...existing,plan};
 const next=reconcileFurniture({...state,buildings:state.buildings.map(b=>b.id===existing.id?candidate:b)},state);
 const placed=new Map(furnitureOf(next).items.map(row=>[row.id,row.placement]));
 return furnitureOf(state).items.filter(row=>row.placement?.buildingId===existing.id&&!placed.get(row.id)).map(row=>({id:row.id,name:furnitureCatalog[row.modelId]?.name??row.modelId}));
}
export function renovationError(state,existing,plan){
 const rows=renovationConflicts(state,existing,plan);
 return rows.length?'改造会使 '+rows.length+' 件家具失去有效位置：'+rows.slice(0,5).map(r=>r.name).join('、')+'。请先移动或收起这些家具。':'';
}
function savedVolumes(building,world){
 if(!priorGeometry.has(building))priorGeometry.set(building,siteVolumes(describePlan(building.plan),building,localVolumes(describePlan(building.plan),building,world.terrain)));
 return priorGeometry.get(building);
}
export function coveredPlants(world,buildings){
 return new Set(buildings.flatMap(building=>objectsInVolumes(world,savedVolumes(building,world),{covered:true})).map(object=>object.id));
}
export function placementReport(world,description,pose,buildings,ignoreId,{engineeringBasement=false}={}){
 const errors=[...description.errors];
 if(description.grade===1&&!engineeringBasement){const allowed=description.levels.length===3&&description.levels[0].level.id==='modern-canopy-villa-floor-b1';if(!allowed)errors.push('暂仅支持绿境下沉庭院官方图纸施工');}
 if(!pose||![pose.x,pose.z,poseAngle(pose)].every(Number.isFinite))return {errors:[...errors,'请选择施工位置'],y:0,cells:[],clear:[]};
 const local=localVolumes(description);
 let high=-Infinity,low=Infinity,water=false,invalidWater=false;
 const stilts=world.terrain.experimental&&pose.foundation==='stilts';
 function inspect(sample,x,z){
  const wet=world.terrain.experimental?(sample.waterLevel!==null||sample.shore<.5||sample.y<.18):sample.y<.18||sample.shore<.5||sample.wet<.27;
  water||=wet;
  if(wet&&stilts){
   const w=world.terrain.waterAt(x,z),h=world.terrain.hydrology(x,z),depth=w?.depth??Math.max(0,-sample.y);
   if(sample.shore< -2||depth>2.4||h?.kind==='river'||sample.shore>.5&&!w)invalidWater=true;
   high=Math.max(high,w?.level??0);
  }
 }
 for(const box of local){
  if(box.bottom!==-Infinity||stilts&&box.top===.01)continue;
  const offsets=[[-1,-1],[-1,1],[1,-1],[1,1],[0,0],[-1,0],[0,1],[1,0],[0,-1]];
  for(const [i,j] of offsets){
   const [x,z]=worldPoint(pose,box.x+i*box.hw,box.z+j*box.hd);
   const sample=world.terrain.sample(x,z);
   high=Math.max(high,sample.y);low=Math.min(low,sample.y);
   inspect(sample,x,z);
  }
 }
 const y=Number.isFinite(high)?(description.grade===1?(high+low)/2+.14:high+(stilts?.46:.14)):0;
 const expanded=localVolumes(description,{...pose,y},world.terrain);
 const cells=siteVolumes(description,{...pose,y},expanded);
 for(const box of expanded.filter(box=>!stilts&&box.bottom===-Infinity&&box.top===.01)){
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const [x,z]=worldPoint(pose,box.x+i*box.hw,box.z+j*box.hd);const sample=world.terrain.sample(x,z);
   inspect(sample,x,z);
  }
 }
 const busy=buildings.some(building=>building.id!==ignoreId&&savedVolumes(building,world).some(other=>cells.some(box=>intersectVolumes(box,other))));
 const occupants=objectsInVolumes(world,cells);
 const clear=occupants.filter(canClearPlant);
 const blockers=new Set(occupants.filter(object=>!canClearPlant(object)).map(object=>object.kind));
 if(description.grade===1){
  if(pose.foundation==='stilts')errors.push('地下建筑必须使用实体地基');
  if(water)errors.push('地下建筑不可接触湖泊、河道或潮湿岸线');
  if(high-low>6)errors.push('下沉庭院局部平整高差不得超过6米');
  if(Math.max(Math.abs(high-y),Math.abs(low-y))>3.25)errors.push('地下建筑局部填挖深度超过3.25米');
  const occupied=local.filter(b=>b.bottom===-Infinity);const x0=Math.min(...occupied.map(b=>b.x-b.hw)),x1=Math.max(...occupied.map(b=>b.x+b.hw)),z0=Math.min(...occupied.map(b=>b.z-b.hd)),z1=Math.max(...occupied.map(b=>b.z+b.hd));
  const [gx,gz]=worldPoint(pose,(x0+x1)/2,(z0+z1)/2);const apron={x:gx,z:gz,angle:poseAngle(pose),hw:(x1-x0)/2+gradeApron,hd:(z1-z0)/2+gradeApron,bottom:-Infinity,top:Infinity};
  if(buildings.some(b=>b.id!==ignoreId&&savedVolumes(b,world).some(box=>intersectVolumes(apron,box)))||world.outdoorObstacles?.([apron]))errors.push('局部平整范围与已有建筑或设施重叠');
  if(y+description.levels[0].y<.35)errors.push('地下楼板过低，请选择海拔更高的干地');
 }
 if(water&&!stilts&&description.grade!==1)errors.push('占地接触水域，可选择架空支撑地基');
 if(stilts&&invalidWater)errors.push('架空住宅仅可伸入浅湖或近岸浅水，不得阻塞河道或进入深水');
 if(description.grade!==1&&high-low>(stilts?5.5:3.5))errors.push(stilts?'架空支撑高差超过 5.5 米':'地面高差超过 3.5 米，请平整地形或使用架空支撑');
 if(stilts){
  const first=description.levels[description.grade??0],doors=first?entryStepsOf(first.level,first.walls,description.metric):[];
  if(!doors.length||doors.some(({center:[cx,cz],outward:[dx,dz]})=>!entryProfile(world.terrain,{...pose,y},cx,cz,dx,dz).valid))errors.push('架空住宅所有外门须有可通行的干地楼梯落点');
 }
 if(busy)errors.push('和已有建筑重叠');
 if(world.outdoorObstacles?.(cells))errors.push('和户外设施重叠');
 if(blockers.has('tree'))errors.push('有树木未砍伐');
 if(blockers.has('stump'))errors.push('有树桩未清除');
 if(blockers.has('stone'))errors.push('有岩石未采集');
 if(['shrub','log','fallen'].some(kind=>blockers.has(kind)))errors.push('先清除大型灌木或拾起倒木');
 return {errors,y,cells,clear,foundationRise:Math.max(0,high-low)};
}
export function planConstruction(state,world,plan,pose,{buildingId,id=makeId(),moving=false,clearPlants=false,engineeringBasement=false}={}){
 const existing=buildingId?state.buildings.find(item=>item.id===buildingId):null;
 if((buildingId||moving)&&!existing)throw new Error('找不到这栋房屋');
 if(existing&&!moving&&(pose.x!==existing.x||pose.z!==existing.z||Math.abs(poseAngle(pose)-poseAngle(existing))>1e-8))throw new Error('扩建沿用原建筑位置与方向');
 const basementError=basementConstructionError(plan);if(basementError&&!engineeringBasement)throw Error(basementError);
 const description=describePlan(plan),report=placementReport(world,description,pose,state.buildings,buildingId,{engineeringBasement});
 if(existing&&!moving){const conflict=renovationError(state,existing,plan);if(conflict)report.errors.push(conflict)}
 if(existing&&!moving&&report.y>existing.y+.07)report.errors.push('扩建地面高于原地基');
 if(report.errors.length)throw new Error(report.errors[0]);
 if(report.clear.length&&!clearPlants)throw new Error('请确认同时清理小型植被');
 // Clear only after the material check. The save then commits land, inventory and footprint together.
 const inventory=moving?state.inventory:spendMaterials(state.inventory,constructionCost(plan,existing?.plan,description));
 const cleanup=report.clear.length?planSiteClear({...state,inventory},world,report.clear):{state:{...state,inventory},events:[],gain:{}};
 const doors={},windows={};
 for(const {level,walls} of description.levels){
  for(const [edge,wall] of walls){
   const key=level.id+'/'+edge;
   if(wall.type==='door'&&existing?.doors?.[key])doors[key]=true;
   if(wall.type==='window'&&existing?.windows?.[key])windows[key]=true;
  }
 }
 const building={...existing,id:existing?.id??id,plan,x:pose.x,z:pose.z,angle:poseAngle(pose),foundation:world.terrain.experimental&&pose.foundation==='stilts'?'stilts':'solid',y:existing&&!moving?existing.y:report.y,doors,windows};
 delete building.turn;
 return {state:{...cleanup.state,buildings:[...state.buildings.filter(entry=>entry.id!==building.id),building]},building,events:cleanup.events,gain:cleanup.gain};
}

