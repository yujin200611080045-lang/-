// Versioned fixed-architecture contract. Never convert this into editable grid
// cells: the continuous roof, curved stair and pool are authoritative geometry.
// Used for read-only site surveys until the saved-house lifecycle is integrated.
import {gradingSites} from './basement-grading.mjs?v=4';
import {surveyFoundation,estateInfluence,estateApronFor} from './tingyu-estate-foundation.mjs?v=2';
import {court,contains,doorBase,doorHeight} from './tingyu-watercourt-plan.mjs?v=10';
import {createEstateWorld,estateDoors,leafSegments} from './tingyu-estate-walk.mjs?v=5';
import {localPoint,worldPoint,normalizeAngle} from './build-transform.mjs?v=1';
import {describePlan} from './build-plan.mjs?v=21';
import {localVolumes,siteVolumes,intersectVolumes,objectsInVolumes,canClearPlant} from './build-space.mjs?v=20';
export const estateType='tingyu-watercourt';
export const estateRevision=1;
export const estateSite=Object.freeze([...court.site]);
const doorIds=new Set(estateDoors().map(d=>d.id));
export function readEstatePlacement(raw){
 if(raw?.architecture!==estateType||raw.revision!==estateRevision||typeof raw.id!=='string'||!raw.id.trim()||raw.id.length>100||![raw.x,raw.y,raw.z,raw.angle].every(Number.isFinite))return null;
 return {id:raw.id,architecture:estateType,revision:estateRevision,x:raw.x,y:raw.y,z:raw.z,angle:normalizeAngle(raw.angle),...(estateApronFor(raw)!==6?{apron:estateApronFor(raw)}:{}),doors:Object.fromEntries(Object.entries(raw.doors??{}).filter(([key,value])=>doorIds.has(key)&&value===true))};
}
export const estateCenter=[(estateSite[0]+estateSite[2])/2,(estateSite[1]+estateSite[3])/2];
export function estateSiteVolume(pose){
 const [x,z]=worldPoint(pose,...estateCenter);
 return {x,z,angle:pose.angle,hw:(estateSite[2]-estateSite[0])/2+.65,hd:(estateSite[3]-estateSite[1])/2+.65,bottom:-Infinity,top:(pose.y??0)+12};
}
export function surveyEstateSite(world,pose,buildings=[]){
 const errors=[];
 if(!pose||![pose.x,pose.z,pose.angle].every(Number.isFinite))return {errors:['请选择有效选址'],y:0,clear:[]};
 const {y,apron,high,low,maxChange,foundationRise,footprint,errors:foundationErrors}=surveyFoundation(world.terrain,pose);
 errors.push(...foundationErrors);
 const terrain=world.terrain,[a,b,c,d]=estateSite;
 if(buildings.some(h=>{
  if(h.architecture===estateType)return intersectVolumes(footprint,estateInfluence(h));
  if(!h.plan)return false;
  const desc=describePlan(h.plan);if(siteVolumes(desc,h,localVolumes(desc,h,terrain)).some(v=>intersectVolumes(footprint,v)))return true;
  return gradingSites([h]).some(g=>{const [x,z]=worldPoint(h,(g.x0+g.x1)/2,(g.z0+g.z1)/2),apron=g.apron??10;return intersectVolumes(footprint,{x,z,angle:h.angle??0,hw:(g.x1-g.x0)/2+apron+1.5,hd:(g.z1-g.z0)/2+apron+1.5,bottom:-Infinity,top:Infinity});});
 }))errors.push('院落与已有建筑重叠');
 if(world.outdoorObstacles?.([footprint]))errors.push('院落与户外设施重叠');
 const occupants=objectsInVolumes(world,[footprint]),clear=occupants.filter(canClearPlant),blockers=occupants.filter(o=>!canClearPlant(o));
 if(blockers.length)errors.push('用地仍有树木、岩石或大型杂物，请先清理');
 return {errors,y,apron,clear,blockers,high,low,maxChange,foundationRise,footprint,area:(c-a)*(d-b)};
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
 const testLanding=placement.id==='inspection-estate';
 const onLanding=(u,v)=>testLanding&&Math.abs(u)<=2.15&&v>=front&&v<=front+3;
 const near=(x,z)=>{const [u,v]=localPoint(placement,x,z);return contains(estateSite,u,v,.01)||onLanding(u,v);};
 function localSurfaces(u,v){
  const all=inner.structureFloors(u,v);if(onLanding(u,v))all.push({feet:.035,mode:'outside'});
  if(contains(estateSite,u,v)&&!contains(court.pool,u,v)&&!all.some(s=>s.feet<1))all.push({feet:0,mode:'outside'});
  return all;
 }
 function floors(x,z){
  if(!near(x,z))return [];
  const [u,v]=localPoint(placement,x,z);
  return localSurfaces(u,v).map(s=>({...s,feet:placement.y+s.feet,...(Number.isFinite(s.visualFeet)?{visualFeet:placement.y+s.visualFeet}:{})}));
 }
 function collision(x,z,feet,head,radius=.18,routeDoors=false){
  const [u,v]=localPoint(placement,x,z),lo=feet-placement.y,hi=head-placement.y,camera=head-feet<.3;
  // Rear viewing garden and its plaster backdrop, elevated above the planter.
  if(hi>0&&lo<3.74&&Math.abs(u)<6.5+radius&&v>=back-radius&&v<back+(lo<.25?.9:.14)+radius)return true;
  if(!near(x,z))return false;
  if(lo<1.6&&hi>0&&boundary.some(w=>distance(u,v,w)<radius+.10))return true;
  if(camera)return inner.blocksStructure(u,v,lo,hi,{radius,routeDoors,requireSupport:false,camera:true});
  // Underlying terrain may never become a bridge across the decorative pool.
  if(lo<-.04&&hi>-.26)return true;
  const surfaces=localSurfaces(u,v);
  if(!surfaces.some(s=>Math.abs(s.feet-lo)<.04))return true;
  for(let k=0;k<8;k++){
   const angle=k*Math.PI/4,px=u+radius*Math.cos(angle),pz=v+radius*Math.sin(angle);
   // Only the central gate may connect to the outside island ground.
   if(!testLanding&&pz>front&&Math.abs(px)<2.15-radius&&lo<.21)continue;
   if(!localSurfaces(px,pz).some(s=>s.feet>=lo-.246&&s.feet<=lo+.206))return true;
  }
  return inner.blocksStructure(u,v,lo,hi,{radius,routeDoors,requireSupport:false});
 }
 function routeDoor(x,z,feet,head,radius=.18){
  if(!near(x,z))return null;
  const [u,v]=localPoint(placement,x,z);
  for(const door of estateDoors()){
   const y=placement.y+doorBase(door);
   if(inner.doorIsOpen(door.id)||head<=y||feet>=y+doorHeight(door))continue;
   if(leafSegments(door,false).some(w=>distance(u,v,w)<radius+.045)&&!leafSegments(door,true).some(w=>distance(u,v,w)<radius+.045))return {id:placement.id,key:door.id,opening:false};
  }
  return null;
 }
 return {placement,floors,collision,routeDoor,setDoor(id,open){if(!doorIds.has(id))return false;inner.setDoor(id,open);if(open)placement.doors[id]=true;else delete placement.doors[id];return true;},entry(){const [x,z]=worldPoint(placement,0,estateSite[3]-.55);return {x,z,feet:placement.y+.035,yaw:placement.angle};},outsideEntry(){if(!testLanding)return null;const [x,z]=worldPoint(placement,0,front+1.5);return {x,z,feet:placement.y+.035,yaw:placement.angle+Math.PI};}};
}

// Coarse terrain screening before exact construction checks. Keep expensive
// surveys bounded and yield to the mobile render loop between candidates.
export async function findEstateSite(world,center,buildings=[],{cancel=()=>false,yieldFrame=()=>new Promise(r=>setTimeout(r,0))}={}){
 const terrain=world.terrain,[a,b,c,d]=estateSite,limit=(terrain.exploreRadius??150)-Math.hypot((c-a)/2,(d-b)/2)-6;
 const candidates=[],seen=new Set();
 const consider=(x,z)=>{
  if(Math.hypot(x,z)>limit)return;
  const key=Math.round(x)+','+Math.round(z);if(seen.has(key))return;seen.add(key);
  for(const angle of [0,Math.PI/2]){
   const offset=worldPoint({x:0,z:0,angle},...estateCenter),pose={x:x-offset[0],z:z-offset[1],angle};
   let low=Infinity,high=-Infinity,valid=true;
   for(let i=0;i<=5&&valid;i++)for(let j=0;j<=5;j++){
    const q=worldPoint(pose,a+(c-a)*i/5,b+(d-b)*j/5),t=terrain.sample(...q);
    if(t.shore<1||t.y<.18||(terrain.experimental?t.waterLevel!=null:t.wet<.3)){valid=false;break}
    low=Math.min(low,t.y);high=Math.max(high,t.y);
   }
   if(valid&&high-low<=6)candidates.push({pose,x,z,score:Math.hypot(x-center.x,z-center.z)+4*(high-low)});
  }
 };
 consider(center.x,center.z);
 for(let z=-limit;z<=limit;z+=16){
  if(cancel())return null;
  for(let x=-limit;x<=limit;x+=16)consider(x,z);
  await yieldFrame();
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const candidate of candidates.slice(0,24)){
  if(cancel())return null;
  const report=surveyEstateSite(world,candidate.pose,buildings);
  if(!report.errors.length)return {...candidate,report};
  await yieldFrame();
 }
 return null;
}
