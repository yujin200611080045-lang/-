import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bedMotion} from './bed-motion.mjs';
import {furnitureSpots,readFurniture,furnitureCollider} from './furniture-state.mjs';
import {listBuildingPresets} from './build-presets.mjs';
import {furnitureCatalog} from './furniture-catalog.mjs';
import {worldPoint} from './build-transform.mjs';
test('bed entrances include both sides and the foot, are collision-free, and rotate with the building',()=>{
 const plan=listBuildingPresets().find(p=>p.id==='forest-cabin').plan;
 const house={id:'house',x:20,z:30,y:2,angle:Math.PI/2,plan};
 for(const modelId of ['single-bed','double-bed']){
  const placement={buildingId:house.id,levelId:plan.levels[0].id,x:2,z:2,y:0,angle:Math.PI/2};
  const furniture=readFurniture({version:1,items:[{id:'b',modelId,placement,interaction:{blanket:'open'}}]});
  const details=furnitureSpots(furniture,[house],'b');
  assert.equal(details.blanket,'open');assert(details.actions.includes('向后摊倒'));
  assert.equal(details.spots.length,modelId==='single-bed'?1:2);
  const collision=furnitureCollider(furniture,[house]);
  for(const spot of details.spots){
   assert.equal(spot.entries.length,7);
   assert.equal(spot.facing,Math.PI);assert.equal(spot.mode,'lie');
   for(const p of spot.entries)assert.equal(collision(p.x,p.z,p.feet,p.feet+1.063,.24),false);
   const [x,z]=worldPoint(house,2,2);
   assert(Math.abs(spot.z-z)<.0001);assert(Math.abs(spot.x-x)<furnitureCatalog[modelId].width/2);
  }
 }
});
test('legacy blankets default to closed; open state survives saves',()=>{
 const row={id:'bed',modelId:'single-bed',interaction:{on:false}};
 assert.equal(readFurniture({version:1,items:[row]}).items[0].interaction.blanket,'closed');
 row.interaction.blanket='open';
 assert.equal(readFurniture(JSON.parse(JSON.stringify({version:1,items:[row]}))).items[0].interaction.blanket,'open');
});
test('flop turns first, accelerates into a fall and rebounds before resting',()=>{
 const start=bedMotion(0,true),turn=bedMotion(.32,true),half=bedMotion(.54,true),land=bedMotion(.76,true),bounce=bedMotion(.9,true),rest=bedMotion(2,true);
 assert.equal(start.travel,0);assert.equal(turn.turn,1);assert.equal(turn.travel,0);
 assert(half.travel>.20&&half.travel<.30);assert.equal(land.travel,1);assert(bounce.lift>0);assert.equal(rest.travel,1);assert.equal(rest.tilt,1);
 assert.equal(bedMotion(1,false).tilt,1);
});
