// Versioned fixed-architecture contract. Never convert this into editable grid
// cells: the continuous roof, curved stair and pool are authoritative geometry.
// Used for read-only site surveys until the saved-house lifecycle is integrated.
import {court,contains} from './tingyu-watercourt-plan.mjs?v=8';
import {createEstateWorld,estateDoors,leafSegments} from './tingyu-estate-walk.mjs?v=2';
import {localPoint,worldPoint,normalizeAngle} from './build-transform.mjs?v=1';
import {describePlan} from './build-plan.mjs?v=21';
import {localVolumes,siteVolumes,intersectVolumes,objectsInVolumes,canClearPlant} from './build-space.mjs?v=20';
export const estateType='tingyu-watercourt';
export const estateRevision=1;
export const estateSite=Object.freeze([...court.site]);
const doorIds=new Set(estateDoors().map(d=>d.id));
export function readEstatePlacement(raw){
 if(raw?.architecture!==estateType||raw.revision!==estateRevision||typeof raw.id!=='string'||!raw.id.trim()||raw.id.length>100||![raw.x,raw.y,raw.z,raw.angle].every(Number.isFinite))return null;
 return {id:raw.id,architecture:estateType,revision:estateRevision,x:raw.x,y:raw.y,z:raw.z,angle:normalizeAngle(raw.angle),doors:Object.fromEntries(Object.entries(raw.doors??{}).filter(([key,value])=>doorIds.has(key)&&value===true))};
}
export const estateCenter=[(estateSite[0]+estateSite[2])/2,(estateSite[1]+estateSite[3])/2];
export function estateSiteVolume(pose){
 const [x,z]=worldPoint(pose,...estateCenter);
 return {x,z,angle:pose.angle,hw:(estateSite[2]-estateSite[0])/2+.65,hd:(estateSite[3]-estateSite[1])/2+.65,bottom:-Infinity,top:(pose.y??0)+12};
}
export function surveyEstateSite(world,pose,buildings=[]){
 const errors=[];
 if(!pose||![pose.x,pose.z,pose.angle].every(Number.isFinite))return {errors:['请选择有效选址'],y:0,clear:[]};
 let high=-Infinity,low=Infinity,wet=false,edge=false;
 const [a,b,c,d]=estateSite,nx=Math.ceil(c-a),nz=Math.ceil(d-b);
 const terrain=world.terrain,limit=terrain.exploreRadius??150;
 // Sample full plot (including pond), not merely the four building corners.
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const [x,z]=worldPoint(pose,a+(c-a)*i/nx,b+(d-b)*j/nz),t=terrain.sample(x,z);
  high=Math.max(high,t.y);low=Math.min(low,t.y);
  if(t.shore<1||t.y<.18||(terrain.experimental?t.waterLevel!=null:t.wet<.3))wet=true;
  if(Math.hypot(x,z)>limit-.8)edge=true;
 }
 const y=high+.02;
 if(wet)errors.push('完整水院用地必须位于干地，不能覆盖自然水系');
 if(edge)errors.push('院落超出可探索范围');
 // Flat preview foundation only; no terrain mutations or automatic filling.
 // A separate grading/earthwork contract is needed for steep sites.
 if(high-low>.24)errors.push('院落地面高差超过0.24米，需要专用整体地基和平整方案');
 const gate=worldPoint(pose,0,d+.5),gateGround=terrain.sample(...gate);
 if(Math.abs(y+.035-gateGround.y)>.18||gateGround.shore<1||(terrain.experimental?gateGround.waterLevel!=null:gateGround.wet<.3))errors.push('正门外缺少可连续步行的干地落脚点');
 const footprint=estateSiteVolume({...pose,y});
 if(buildings.some(h=>{
  if(h.architecture===estateType)return intersectVolumes(footprint,estateSiteVolume(h));
  if(!h.plan)return false;
  const desc=describePlan(h.plan);return siteVolumes(desc,h,localVolumes(desc,h,terrain)).some(v=>intersectVolumes(footprint,v));
 }))errors.push('院落与已有建筑重叠');
 if(world.outdoorObstacles?.([footprint]))errors.push('院落与户外设施重叠');
 const occupants=objectsInVolumes(world,[footprint]),clear=occupants.filter(canClearPlant),blockers=occupants.filter(o=>!canClearPlant(o));
 if(blockers.length)errors.push('用地仍有树木、岩石或大型杂物，请先清理');
 return {errors,y,clear,blockers,high,low,foundationRise:high-low,footprint,area:(c-a)*(d-b)};
}
const distance=(x,z,[a,b,c,d])=>{
 const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-a-t*dx,z-b-t*dz);
};
// Future live scene adapter. Keep local collision world separate from the
// island coordinate space; ordinary legacy structures are not intercepted.
export function createPlacedEstate(raw,{items=[]}={}){
 const placement=readEstatePlacement(raw);if(!placement)throw Error('无效的听雨水院版本或位置');
 const rows=items.filter(r=>r.placement?.buildingId===placement.id).map(r=>({...r,placement:{...r.placement,buildingId:'tingyu-preview'}}));
 const inner=createEstateWorld({items:rows,opened:Object.keys(placement.doors)});
 const [west,back,east,front]=estateSite;
 const boundary=[[west,back+.2,west,front],[east,back+.2,east,front],[west,front-.1,-2.15,front-.1],[2.15,front-.1,east,front-.1]];
 const near=(x,z)=>{const [u,v]=localPoint(placement,x,z);return contains(estateSite,u,v,.01);};
 function localSurfaces(u,v){
  const all=inner.structureFloors(u,v);
  if(contains(estateSite,u,v)&&!contains(court.pool,u,v)&&!all.some(s=>s.feet<1))all.push({feet:0,mode:'outside'});
  return all;
 }
 function floors(x,z){
  const [u,v]=localPoint(placement,x,z);
  return localSurfaces(u,v).map(s=>({...s,feet:placement.y+s.feet}));
 }
 function collision(x,z,feet,head,radius=.18,routeDoors=false){
  if(!near(x,z))return false;
  const [u,v]=localPoint(placement,x,z),lo=feet-placement.y,hi=head-placement.y,camera=head-feet<.3;
  if(lo<1.6&&hi>0&&boundary.some(w=>distance(u,v,w)<radius+.10))return true;
  if(camera)return inner.blocksStructure(u,v,lo,hi,{radius,routeDoors,requireSupport:false,camera:true});
  // Underlying terrain may never become a bridge across the decorative pool.
  if(lo<-.04&&hi>-.26)return true;
  const surfaces=localSurfaces(u,v);
  if(!surfaces.some(s=>Math.abs(s.feet-lo)<.04))return true;
  for(let k=0;k<8;k++){
   const angle=k*Math.PI/4,px=u+radius*Math.cos(angle),pz=v+radius*Math.sin(angle);
   // Only the central gate may connect to the outside island ground.
   if(pz>front&&Math.abs(px)<2.15-radius&&lo<.21)continue;
   if(!localSurfaces(px,pz).some(s=>s.feet>=lo-.246&&s.feet<=lo+.206))return true;
  }
  return inner.blocksStructure(u,v,lo,hi,{radius,routeDoors,requireSupport:false});
 }
 function routeDoor(x,z,feet,head,radius=.18){
  if(!near(x,z))return null;
  const [u,v]=localPoint(placement,x,z);
  for(const door of estateDoors()){
   const y=placement.y+court.floorY[door.floor];
   if(inner.doorIsOpen(door.id)||head<=y||feet>=y+(door.style==='public'?court.heights[door.floor]-.19:2.63))continue;
   if(leafSegments(door,false).some(w=>distance(u,v,w)<radius+.045)&&!leafSegments(door,true).some(w=>distance(u,v,w)<radius+.045))return {id:placement.id,key:door.id,opening:false};
  }
  return null;
 }
 return {placement,floors,collision,routeDoor,setDoor(id,open){if(!doorIds.has(id))return false;inner.setDoor(id,open);if(open)placement.doors[id]=true;else delete placement.doors[id];return true;},entry(){const [x,z]=worldPoint(placement,0,estateSite[3]-.55);return {x,z,feet:placement.y+.035,yaw:placement.angle};}};
}
