import {constructionCost,describePlan,makeId} from './build-plan.mjs?v=4';
import {planSiteClear,spendMaterials} from './harvest.mjs?v=10';
import {canClearPlant,intersectVolumes,localVolumes,objectsInVolumes,siteVolumes} from './build-space.mjs?v=7';
import {poseAngle,worldPoint} from './build-transform.mjs?v=1';

const priorGeometry=new WeakMap();
function savedVolumes(building,world){
 if(!priorGeometry.has(building))priorGeometry.set(building,siteVolumes(describePlan(building.plan),building,localVolumes(describePlan(building.plan),building,world.terrain)));
 return priorGeometry.get(building);
}
export function coveredPlants(world,buildings){
 return new Set(buildings.flatMap(building=>objectsInVolumes(world,savedVolumes(building,world),{covered:true})).map(object=>object.id));
}
export function placementReport(world,description,pose,buildings,ignoreId){
 const errors=[...description.errors];
 if(!pose||![pose.x,pose.z,poseAngle(pose)].every(Number.isFinite))return {errors:[...errors,'请选择施工位置'],y:0,cells:[],clear:[]};
 const local=localVolumes(description);
 let high=-Infinity,low=Infinity,water=false;
 for(const box of local){
  if(box.bottom!==-Infinity)continue;
  const offsets=[[-1,-1],[-1,1],[1,-1],[1,1],[0,0],[-1,0],[0,1],[1,0],[0,-1]];
  for(const [i,j] of offsets){
   const [x,z]=worldPoint(pose,box.x+i*box.hw,box.z+j*box.hd);
   const sample=world.terrain.sample(x,z);
   high=Math.max(high,sample.y);low=Math.min(low,sample.y);
   water||=sample.y<.18||sample.shore<.5||sample.wet<.27;
  }
 }
 const y=Number.isFinite(high)?high+.14:0;
 const expanded=localVolumes(description,{...pose,y},world.terrain);
 const cells=siteVolumes(description,{...pose,y},expanded);
 for(const box of expanded.filter(box=>box.bottom===-Infinity&&box.top===.01)){
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const [x,z]=worldPoint(pose,box.x+i*box.hw,box.z+j*box.hd);const sample=world.terrain.sample(x,z);
   water||=sample.y<.18||sample.shore<.5||sample.wet<.27;
  }
 }
 const busy=buildings.some(building=>building.id!==ignoreId&&savedVolumes(building,world).some(other=>cells.some(box=>intersectVolumes(box,other))));
 const occupants=objectsInVolumes(world,cells);
 const clear=occupants.filter(canClearPlant);
 const blockers=new Set(occupants.filter(object=>!canClearPlant(object)).map(object=>object.kind));
 if(water)errors.push('占地接触水域');
 if(high-low>3.5)errors.push('地面高差超过 3.5 米，请避开陡坡');
 if(busy)errors.push('和已有建筑重叠');
 if(world.outdoorObstacles?.(cells))errors.push('和户外设施重叠');
 if(blockers.has('tree'))errors.push('有树木未砍伐');
 if(blockers.has('stump'))errors.push('有树桩未清除');
 if(blockers.has('stone'))errors.push('有岩石未采集');
 if(['shrub','log','fallen'].some(kind=>blockers.has(kind)))errors.push('先清除大型灌木或拾起倒木');
 return {errors,y,cells,clear,foundationRise:Math.max(0,high-low)};
}
export function planConstruction(state,world,plan,pose,{buildingId,id=makeId(),moving=false,clearPlants=false}={}){
 const existing=buildingId?state.buildings.find(item=>item.id===buildingId):null;
 if((buildingId||moving)&&!existing)throw new Error('找不到这栋房屋');
 if(existing&&!moving&&(pose.x!==existing.x||pose.z!==existing.z||Math.abs(poseAngle(pose)-poseAngle(existing))>1e-8))throw new Error('扩建沿用原建筑位置与方向');
 const description=describePlan(plan),report=placementReport(world,description,pose,state.buildings,buildingId);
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
 const building={...existing,id:existing?.id??id,plan,x:pose.x,z:pose.z,angle:poseAngle(pose),y:existing&&!moving?existing.y:report.y,doors,windows};
 delete building.turn;
 return {state:{...cleanup.state,buildings:[...state.buildings.filter(entry=>entry.id!==building.id),building]},building,events:cleanup.events,gain:cleanup.gain};
}

