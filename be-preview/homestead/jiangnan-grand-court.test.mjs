import test from 'node:test';import assert from 'node:assert/strict';import {listBuildingPresets,auditPresetAccess} from './build-presets.mjs';import {describePlan,readPlan,edgeCells} from './build-plan.mjs';
test('grand courtyard is two levels with continuous indoor wings and accessible private suites',()=>{const p=listBuildingPresets().find(p=>p.id==='jiangnan-grand-court'),d=describePlan(readPlan(JSON.parse(JSON.stringify(p.plan)))),s=d.levels[0],u=d.levels[1];assert.equal(d.levels.length,2);assert.ok(d.levels.every(v=>v.level.height===4.2));assert.equal(Object.keys(s.level.decks).length,42);assert.ok(s.level.rooms);assert.ok(u.holes.has('6,2'));assert.ok(!Object.hasOwn(u.level.cells,'3,8'));for(const edge of ['v:4,1','v:11,1'])assert.ok(!s.walls.has(edge));assert.deepEqual(d.errors,[]);assert.deepEqual(auditPresetAccess(d),[]);});

import {stairAt} from './build-metric.mjs';
import {blocksHouse,surfaceCandidates} from './build-space.mjs';
import {walkingContact} from './walk-contact.mjs';
test('grand court stair can be walked continuously in both directions with full body collision',()=>{
 const p=listBuildingPresets().find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan),slot=d.levels[0],stair=slot.walks[0],q=stairAt(d.metric,stair);
 const pose={x:0,y:1,z:0,angle:0},terrain={sample:()=>({y:0,shore:1,slope:0,waterLevel:null})};
 const world={terrain,blocksWalking:()=>false,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksStructure:(x,z,feet,head,options)=>blocksHouse(d,pose,x,z,feet,head,()=>-Math.PI/2,options.radius)};
 for(const dir of [1,-1]){
  let feet=pose.y+(dir===1?slot.y:d.levels[1].y);
  for(let i=0;i<=Math.ceil((q.run+.6)/.025);i++){
   const t=Math.min(q.run+.3,-.3+i*.025),along=dir===1?t:q.run-t;
   const x=q.x+stair.dx*along,z=q.z+stair.dz*along;
   const c=walkingContact(world,x,z,feet,{height:1.7,radius:.24});
   assert.ok(c,'blocked at '+along+' direction '+dir+' feet '+feet);
   feet=c.feet;
  }
  assert.ok(Math.abs(feet-(pose.y+(dir===1?d.levels[1].y:slot.y)))<.04);
 }
});

import {blocksGrandCourtGate,doorHinge} from './build-space.mjs';
test('paired courtyard gate blocks the centre when closed and clears it when opened inward',()=>{
 const p=listBuildingPresets().find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan),slot=d.levels[0],edge='h:7,12',wall=slot.walls.get(edge),h=doorHinge(edge,slot.level.height,wall,d.metric),cx=h.x+h.span/2;
 assert.ok(blocksGrandCourtGate(edge,slot.level.height,0,cx,h.z,.24,wall,d.metric));
 for(let z=h.z-1.1;z<=h.z+1.1;z+=.025)assert.equal(blocksGrandCourtGate(edge,slot.level.height,-Math.PI/2,cx,z,.24,wall,d.metric),false);
 assert.ok(blocksGrandCourtGate(edge,slot.level.height,-Math.PI/2,h.x,h.z-h.span/4,.24,wall,d.metric));
 assert.ok(blocksGrandCourtGate(edge,slot.level.height,-Math.PI/2,h.x+h.span,h.z-h.span/4,.24,wall,d.metric));
});
