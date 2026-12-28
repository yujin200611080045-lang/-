// Live fixed-estate scene manager. Legacy grid buildings keep their own
// renderer/editor. The scene owns these resources exactly once.
import {createTingyu} from './tingyu-watercourt-model.mjs?v=20';
import {createPlacedEstate} from './tingyu-estate-site.mjs?v=7';
import {estateDoors} from './tingyu-estate-walk.mjs?v=5';
import {readEstates} from './tingyu-estate-lifecycle.mjs?v=3';
import {teaBenches,doorMotion,doorBase,doorHeight,court,contains} from './tingyu-watercourt-plan.mjs?v=10';
import {localPoint,worldPoint} from './build-transform.mjs?v=1';
export function createEstateScene(scene,{onAdd=()=>{}}={}){
 const models=new Map();
 function sync(records){
  const rows=readEstates(records),ids=new Set(rows.map(r=>r.id));
  for(const [id,m] of models)if(!ids.has(id)){m.model.dispose();models.delete(id);}
  for(const e of rows){
   const old=models.get(e.id);
   const same=old&&['x','y','z','angle','revision'].every(k=>old.record[k]===e[k]);
   if(same){
    if(JSON.stringify(old.record.doors)!==JSON.stringify(e.doors)){
     // Closing blocks immediately; opening keeps the leaf solid until the motion completes.
     old.model.setDoorStates(e.doors,{animate:true});
     for(const d of estateDoors())if(!e.doors[d.id]||!old.model.doorMoving(d.id))old.contact.setDoor(d.id,!!e.doors[d.id]);
    }
    old.record=e;continue;
   }
   const model=createTingyu({inspectionLanding:e.id==='inspection-estate',liveTerrain:true}),contact=createPlacedEstate(e);
   model.root.position.set(e.x,e.y,e.z);model.root.rotation.y=e.angle;model.setDoorStates(e.doors);
   old?.model.dispose();scene.add(model.root);onAdd(model.root);models.set(e.id,{record:e,model,contact});
  }
 }
 function floors(x,z){return [...models.values()].flatMap(m=>m.contact.floors(x,z));}
 // These seats are part of the estate, never inventory rows. Positions and
 // hit tests use the same local axes as the cantilevered boards.
 const benchKey=(e,i)=>'water-seat:'+i+':'+e.id;
 function benchAt(e,p){
  const y=p.y-e.y-court.floorY[0];
  if(y<.34||y>.86)return null;
  const [x,z]=localPoint(e,p.x,p.z);
  for(const [i,r] of teaBenches.entries()){
   const dx=x-r.x,dz=z-r.z,s=Math.sin(r.yaw),c=Math.cos(r.yaw);
   if(Math.abs(dx*c-dz*s)<=r.length/2+.045&&Math.abs(dx*s+dz*c)<.29)return benchKey(e,i);
  }
  return null;
 }
 function benchActivity(id){
  if(!id?.startsWith?.('water-seat:'))return null;
  for(const {record:e} of models.values())for(const [i,r] of teaBenches.entries()){
   if(id!==benchKey(e,i))continue;
   const feet=e.y+court.floorY[0],facing=r.yaw+e.angle;
   const spots=(i===2?[-.48,.48,-1.44,1.44]:[1.34,.65,-1.4].map(v=>i===0?v:-v)).map(u=>{
    const [x,z]=worldPoint(e,r.x+u*Math.cos(r.yaw),r.z-u*Math.sin(r.yaw));
    const entry={x:x+.67*Math.sin(facing),z:z+.67*Math.cos(facing),feet};
    return {x,z,y:feet+.45,facing,entry,exit:entry,mode:'sit',width:.68,depth:.42};
   });
   return {actions:['坐下','休息'],durationSeconds:90,modelId:'bench',buildingId:e.id,levelId:'0',spots,capacity:spots.length};
  }
  return null;
 }
 function collision(x,z,feet,head,radius,routeDoors,seatId){
  // Character activity probes the seated hip above the board. Walking never
  // gets this exception, even for the actor approaching or leaving the seat.
  const seat=benchActivity(seatId);
  if(seat?.spots.some(p=>Math.abs(feet-p.y-.025)<.01&&Math.hypot(x-p.x,z-p.z)<.17))return false;
  return [...models.values()].some(m=>m.contact.collision(x,z,feet,head,radius,routeDoors));
 }
 function routeDoor(...args){for(const m of models.values()){const hit=m.contact.routeDoor(...args);if(hit)return {...hit,opening:m.model.doorMoving(hit.key)&&!!m.record.doors[hit.key]};}return null;}
 function advance(dt){let moved=false;for(const m of models.values())if(m.model.advance(dt)){moved=true;for(const d of estateDoors())if(!m.model.doorMoving(d.id))m.contact.setDoor(d.id,!!m.record.doors[d.id]);}return moved;}
 function entry(id){return models.get(id)?.contact.entry()??null;}
 function outsideEntry(id){return models.get(id)?.contact.outsideEntry()??null;}
 function updateDetail(camera,full){
  for(const {model} of models.values())model.updateDetail(camera,full);
 }
 function setDaylight(value,climate,time){
  let changed=false;
  for(const {model} of models.values()){
   if(model.setDaylight(value))changed=true;
   if(model.setWeather(climate,time))changed=true;
  }
  return changed;
 }
 function daylightAt(p){
  for(const {record,model} of models.values()){
   const [x,z]=localPoint(record,p.x,p.z);
   const floor=Number.isFinite(p.feet)&&p.feet-record.y>=court.floorY[1]-.24?1:0;
   if(court.floors[floor].some(r=>contains(r,x,z))||(!floor&&contains(court.tea,x,z))){
    return {exposure:.18+.82*model.exposure(floor,x,z),villa:true};
   }
  }
  return null;
 }
 function pick(raycaster){
  const targets=[];for(const m of models.values()){m.model.root.updateMatrixWorld(true);m.model.root.traverseVisible(o=>{if(o.isMesh)targets.push(o)});}
  const hit=raycaster.intersectObjects(targets,false)[0];if(!hit)return null;
  let node=hit.object;while(node&&node.parent!==scene)node=node.parent;
  const match=[...models.values()].find(m=>m.model.root===node);
  return match?{estate:match.record,benchId:benchAt(match.record,hit.point),key:hit.object.userData.estateDoorIds?.[hit.instanceId],distance:hit.distance,point:hit.point}:null;
 }
 function canToggle(id,key,actors=[]){
  const m=models.get(id),d=estateDoors().find(d=>d.id===key);if(!m||!d||m.model.doorMoving(key))return false;
  const motion=doorMotion(d),ux=(d.x2-d.x1)/d.width,uz=(d.z2-d.z1)/d.width,y=m.record.y+doorBase(d);
  for(const actor of actors){
   if(!actor||actor.feet>=y+doorHeight(d)||actor.feet+(actor.height??1.65)<=y)continue;
   const [u,v]=localPoint(m.record,actor.x,actor.z),x=(u-d.x1)*ux+(v-d.z1)*uz,z=-(u-d.x1)*uz+(v-d.z1)*ux;
   for(let i=0;i<motion.leaves.length;i++){
    const leaf=motion.leaves[i],len=motion.span-.025;
    for(let n=0;n<=12;n++){
     const a=n/12,x0=leaf.closedX+(leaf.x-leaf.closedX)*a,z0=leaf.closedZ+(leaf.z-leaf.closedZ)*a,rot=leaf.closedRotation+(leaf.rotation-leaf.closedRotation)*a;
     const dx=Math.cos(rot)*len,dz=-Math.sin(rot)*len,along=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(len*len)));
     if(Math.hypot(x-x0-dx*along,z-z0-dz*along)<(actor.radius??.18)+.06)return false;
    }
   }
  }
  return true;
 }
 function setView(id,floor){for(const [key,m] of models)m.model.setView(key===id?(floor===0?'first':'second'):'all');}
 function dispose(){for(const m of models.values())m.model.dispose();models.clear();}
 return {benchActivity,sync,updateDetail,advance,floors,collision,routeDoor,entry,outsideEntry,daylightAt,setDaylight,pick,canToggle,setView,dispose};
}
