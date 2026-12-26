import {listBuildingPresets,listPreviewPresets,auditPresetAccess,upgradeVillaTerrace,legacyGrandCourtPlan} from './build-presets.mjs?v=21';
import {describePlan,readPlan} from './build-plan.mjs?v=5';
import {placementReport} from './build-site.mjs?v=8';
import {reconcileFurniture} from './furniture-state.mjs?v=33';
export function preservesPlacedFurniture(before,after,houseId){
 const rows=before.furniture?.items??[],next=new Map((after.furniture?.items??[]).map(row=>[row.id,row]));
 return rows.filter(row=>row.placement?.buildingId===houseId).every(row=>{
  const placement=next.get(row.id)?.placement;
  return !!placement&&Object.keys(row.placement).every(key=>key==='y'?Math.abs(placement.y-row.placement.y)<.001:placement[key]===row.placement[key]);
 });
}
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export const layoutSignature=plan=>JSON.stringify(canonical(readPlan(plan).levels));
import {legacyLayouts} from './preset-legacy.mjs?v=1';

// Restore the building plan, not the entire island or inventory. Current furnishings
// remain untouched, and an incompatible restoration is rejected before saving.
export function restoreHouseUpgrade(state,world,id){
 const backup=state.houseUpgradeBackups?.[id];
 const house=state.buildings.find(row=>row.id===id);
 if(!house||!backup?.house?.plan||backup.restored)throw Error('没有可恢复的住宅备份');
 const plan=structuredClone(backup.house.plan),description=describePlan(plan);
 if(description.errors.length)throw Error('旧图纸结构无法安全恢复');
 const candidate={...house,plan};
 const shape=d=>JSON.stringify(d.levels.map(s=>Object.keys(s.level.cells).sort()));
 if(shape(describePlan(house.plan))!==shape(description)){
  const report=placementReport(world,description,house,state.buildings,id);
  if(report.errors.length||Math.abs(report.y-house.y)>.07)throw Error('原结构与当前选址不兼容，已保留当前住宅');
 }
 const doors={},windows={};
 for(const slot of description.levels)for(const [edge,wall] of slot.walls){
  const key=slot.level.id+'/'+edge;
  if(wall.type==='door'&&house.doors?.[key])doors[key]=true;
  if(wall.type==='window'&&house.windows?.[key])windows[key]=true;
 }
 const proposed={...state,buildings:state.buildings.map(row=>row.id===id?{...candidate,doors,windows}:row)};
 if(!preservesPlacedFurniture(state,reconcileFurniture(proposed,state),id))throw Error('恢复会影响现有家具，已保留当前住宅');
 return {...proposed,houseUpgradeBackups:{...state.houseUpgradeBackups,[id]:{...backup,restored:true}}};
}

export function upgradeOfficialPresets(state,world){
 const latest=listBuildingPresets(),bySignature=new Map();
 for(const p of latest)for(const signature of legacyLayouts[p.id]??[])bySignature.set(signature,p);
 const grandLegacy=legacyGrandCourtPlan(),grandSignature=layoutSignature(grandLegacy),grandMetric=JSON.stringify(canonical(readPlan(grandLegacy).metric));
 const grandLatest=latest.find(p=>p.id==='jiangnan-grand-court');
 const isLegacyGrand=plan=>layoutSignature(plan)===grandSignature&&JSON.stringify(canonical(readPlan(plan).metric))===grandMetric;
 function replacement(plan){
  // Apply compatible official changes together, retaining basement and edited rooms.
  if(plan.basement&&plan.levels?.length===3&&plan.levels[0].id==='modern-canopy-villa-floor-b1'){
   const next=structuredClone(plan);let changed=upgradeVillaTerrace(next);
   const official=listPreviewPresets()[0].plan;
   const ground=next.levels[1];
   if(Array.from({length:12},(_,i)=>String(i-2)+',7').every(k=>ground.decks?.[k]==='terrace'&&ground.cells?.[k]==='limestone')){
    for(let x=-2;x<10;x++)if(x<3||x>5){delete ground.cells[x+',7'];delete ground.decks[x+',7'];}changed=true;
   }
   for(const level of next.levels.slice(1)){
    const reference=official.levels.find(row=>row.id===level.id);
    for(const [edge,w] of Object.entries(level.walls??{})){
     const target=reference?.walls?.[edge];
     if(!target||target.type!==w?.type)continue;
     if(w.type==='window'&&!w.frame&&!w.width&&!w.openingHeight&&target.frame==='panoramic'){
      Object.assign(w,{frame:target.frame,width:target.width,openingHeight:target.openingHeight});changed=true;
     }
     if(w.type==='door'&&!w.frame&&!w.material&&!w.width&&!w.openingHeight&&target.mode==='slide'){
      Object.assign(w,{mode:target.mode,material:target.material,frame:target.frame,width:target.width,openingHeight:target.openingHeight});changed=true;
     }
    }
   }
   const layout=describePlan(next);
   if(changed&&!layout.errors.length&&!auditPresetAccess(layout).length)return next;
   return null;
  }
  const terrace=structuredClone(plan);if(upgradeVillaTerrace(terrace)&&!describePlan(terrace).errors.length)return terrace;
  const preset=isLegacyGrand(plan)?grandLatest:bySignature.get(layoutSignature(plan));
  if(!preset||layoutSignature(plan)===layoutSignature(preset.plan))return null;
  return {...structuredClone(preset.plan),id:plan.id,name:plan.name};
 }
 const blueprints=state.blueprints.map(p=>replacement(p)??p);
 let upgraded=0,skipped=0;
 const buildings=[...state.buildings];
 const backups={...state.houseUpgradeBackups};
 for(let i=0;i<buildings.length;i++){
  const house=buildings[i];
  if(backups[house.id]?.restored)continue;
  const plan=replacement(house.plan);
  if(!plan)continue;
  // Grand court changes the room layout and stair position. Never auto-migrate
  // a furnished old house; keep it intact until the owner clears furnishings.
  if(isLegacyGrand(house.plan)&&(state.furniture?.items??[]).some(row=>row.placement?.buildingId===house.id)){skipped++;continue;}
  const old=describePlan(house.plan),next=describePlan(plan);
  const shape=d=>JSON.stringify(d.levels.map(s=>Object.keys(s.level.cells).sort()));
  let y=house.y;
  const onlyDeckRemoval=house.plan.basement&&house.plan.levels?.[0]?.id==='modern-canopy-villa-floor-b1'&&old.levels.length===next.levels.length&&next.levels.every((slot,i)=>Object.keys(slot.level.cells).every(k=>Object.hasOwn(old.levels[i].level.cells,k)));
  const supportedTerrace=(()=>{const probe=structuredClone(house.plan);return upgradeVillaTerrace(probe)&&layoutSignature(probe)===layoutSignature(plan)})();
  if(shape(old)!==shape(next)&&!onlyDeckRemoval&&!supportedTerrace){
   const report=placementReport(world,next,house,buildings,house.id);
   if(report.errors.length){skipped++;continue}
   y=report.y;
  }
  const doors={},windows={};
  for(const slot of next.levels)for(const [edge,wall] of slot.walls){
   const key=slot.level.id+'/'+edge;
   if(wall.type==='door'&&house.doors?.[key])doors[key]=true;
   if(wall.type==='window'&&house.windows?.[key])windows[key]=true;
  }
  const candidate={...house,plan,y,doors,windows};
  // Never silently move a furnished home or return its furnishings to inventory.
  const previous={...state,buildings:[...buildings]};
  const proposed={...previous,buildings:buildings.map((row,j)=>j===i?candidate:row)};
  const furnished=(state.furniture?.items??[]).some(row=>row.placement?.buildingId===house.id);
  if(Math.abs(y-house.y)>.001||furnished&&!preservesPlacedFurniture(previous,reconcileFurniture(proposed,previous),house.id)){
   skipped++;continue;
  }
  // Preserve the first pre-upgrade snapshot; never overwrite it on subsequent launches.
  if(!backups[house.id])backups[house.id]={house:structuredClone(house),furniture:structuredClone((state.furniture?.items??[]).filter(row=>row.placement?.buildingId===house.id))};
  buildings[i]=candidate;upgraded++;
 }
 const changed=upgraded>0||blueprints.some((p,i)=>p!==state.blueprints[i]);
 return {state:changed?{...state,blueprints,buildings,houseUpgradeBackups:backups}:state,upgraded,skipped,changed};
}
