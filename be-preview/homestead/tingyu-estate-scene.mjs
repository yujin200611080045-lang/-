// Live fixed-estate scene manager. Legacy grid buildings keep their own
// renderer/editor. The scene owns these resources exactly once.
import {createTingyu} from './tingyu-watercourt-model.mjs?v=9';
import {createPlacedEstate,estateDoors} from './tingyu-estate-site.mjs?v=2';
import {readEstates} from './tingyu-estate-lifecycle.mjs';
import {court,contains} from './tingyu-watercourt-plan.mjs?v=8';
import {localPoint} from './build-transform.mjs?v=1';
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
     for(const d of estateDoors())old.contact.setDoor(d.id,!!e.doors[d.id]);
     old.model.setDoorStates(e.doors);
    }
    old.record=e;continue;
   }
   const model=createTingyu(),contact=createPlacedEstate(e);
   model.root.position.set(e.x,e.y,e.z);model.root.rotation.y=e.angle;model.setDoorStates(e.doors);
   old?.model.dispose();scene.add(model.root);onAdd(model.root);models.set(e.id,{record:e,model,contact});
  }
 }
 function floors(x,z){return [...models.values()].flatMap(m=>m.contact.floors(x,z));}
 function collision(x,z,feet,head,radius,routeDoors){return [...models.values()].some(m=>m.contact.collision(x,z,feet,head,radius,routeDoors));}
 function routeDoor(...args){for(const m of models.values()){const hit=m.contact.routeDoor(...args);if(hit)return hit;}return null;}
 function entry(id){return models.get(id)?.contact.entry()??null;}
 function daylightAt(p){for(const m of models.values()){const [x,z]=localPoint(m.record,p.x,p.z);if(court.floors.some(rs=>rs.some(r=>contains(r,x,z))))return {exposure:.8,villa:true};}return null;}
 function pick(raycaster){
  const targets=[];for(const m of models.values()){m.model.root.updateMatrixWorld(true);m.model.root.traverseVisible(o=>{if(o.isMesh)targets.push(o)});}
  const hit=raycaster.intersectObjects(targets,false)[0];return hit?{distance:hit.distance,point:hit.point}:null;
 }
 function dispose(){for(const m of models.values())m.model.dispose();models.clear();}
 return {sync,floors,collision,routeDoor,entry,daylightAt,pick,dispose};
}
