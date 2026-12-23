import {listBuildingPresets} from './build-presets.mjs?v=10';
import {describePlan,readPlan} from './build-plan.mjs?v=5';
import {placementReport} from './build-site.mjs?v=8';
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export const layoutSignature=plan=>JSON.stringify(canonical(readPlan(plan).levels));
import {legacyLayouts} from './preset-legacy.mjs?v=1';

export function upgradeOfficialPresets(state,world){
 const latest=listBuildingPresets(),bySignature=new Map();
 for(const p of latest)for(const signature of legacyLayouts[p.id]??[])bySignature.set(signature,p);
 function replacement(plan){
  const preset=bySignature.get(layoutSignature(plan));
  if(!preset||layoutSignature(plan)===layoutSignature(preset.plan))return null;
  return {...structuredClone(preset.plan),id:plan.id,name:plan.name};
 }
 const blueprints=state.blueprints.map(p=>replacement(p)??p);
 let upgraded=0,skipped=0;
 const buildings=[...state.buildings];
 for(let i=0;i<buildings.length;i++){
  const house=buildings[i],plan=replacement(house.plan);
  if(!plan)continue;
  const old=describePlan(house.plan),next=describePlan(plan);
  const shape=d=>JSON.stringify(d.levels.map(s=>Object.keys(s.level.cells).sort()));
  let y=house.y;
  if(shape(old)!==shape(next)){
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
  buildings[i]={...house,plan,y,doors,windows};upgraded++;
 }
 const changed=upgraded>0||blueprints.some((p,i)=>p!==state.blueprints[i]);
 return {state:changed?{...state,blueprints,buildings}:state,upgraded,skipped,changed};
}
