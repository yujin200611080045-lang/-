import test from 'node:test';
import assert from 'node:assert/strict';
import {outdoorActivityPoints} from './outdoor-life.mjs';
import {outdoorCatalog} from './outdoor-catalog.mjs';
import {outdoorCollision} from './outdoor-site.mjs';
const terrain={sample:()=>({y:1,shore:1,slope:0})};
const row=(kind,angle=0)=>({id:'a',kind,points:[{x:3,z:4}],angle,width:1,gates:[],open:[]});
test('seats have measured heights, separated positions, safe approach and rotation',()=>{
 for(const kind of ['park-bench','garden-swing','garden-seesaw','picnic-blanket']){
  const details=outdoorActivityPoints(row(kind),terrain),turned=outdoorActivityPoints(row(kind,Math.PI/2),terrain);
  assert.ok(details.spots.length===details.capacity);
  for(const [i,spot] of details.spots.entries()){
   assert.ok(spot.y>=1&&spot.y<1.7);
   assert.ok(spot.entry.feet===1);
   assert.ok(Math.hypot(spot.x-turned.spots[i].x,spot.z-turned.spots[i].z)>0||kind==='garden-swing');
   assert.ok(!outdoorCollision({terrain},[row(kind)],spot.entry.x,spot.entry.z,spot.entry.feet));
  }
  if(details.capacity>1)assert.ok(Math.hypot(details.spots[0].x-details.spots[1].x,details.spots[0].z-details.spots[1].z)>.38);
 }
});
test('only the selected fixture can be ignored for its occupant; picnic cloth is walkable',()=>{
 assert.equal(outdoorCollision({terrain},[row('park-bench')],3,4,1),true);
 assert.equal(outdoorCollision({terrain},[row('park-bench')],3,4,1,.17,'a'),false);
 assert.equal(outdoorCollision({terrain},[row('picnic-blanket')],3,4,1),false);
});
