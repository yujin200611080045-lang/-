import test from 'node:test';
import assert from 'node:assert/strict';
import {startHomeRoute,strollTarget} from './residential-route.mjs';
const actor={ready:true,at:{x:0,z:0,feet:4.52}};
test('a fixed estate alone is a valid home destination, preserving elevation',()=>{
 const estate={x:4,z:1,feet:.035},seen=[];
 const scene={world:{homeEntrances:()=>[estate]},actorSnapshot:()=>actor,actorGo:(key,p)=>{seen.push([key,p]);return true}};
 assert.equal(startHomeRoute(scene,'player'),'started');assert.deepEqual(seen,[['player',estate]]);
});
test('nearest blocked home falls back once; no unbounded routing',()=>{
 const homes=[{x:8,z:0,feet:0},{x:1,z:0,feet:4.52},{x:2,z:0,feet:4.52}],seen=[];
 const scene={world:{homeEntrances:()=>homes},actorSnapshot:()=>actor,actorGo:(key,p)=>{seen.push(p);return p.x===2}};
 assert.equal(startHomeRoute(scene,'p'),'started');assert.deepEqual(seen.map(p=>p.x),[1,2]);assert.equal(homes[0].x,8);
 scene.actorGo=(key,p)=>false;assert.equal(startHomeRoute(scene,'p'),'unreachable');
 scene.world.homeEntrances=()=>[];assert.equal(startHomeRoute(scene,'p'),'no-home');
 scene.actorSnapshot=()=>({ready:false});assert.equal(startHomeRoute(scene,'p'),'not-ready');
});
test('strolling resolves a nearby physical destination with the current floor as preference',()=>{
 const at=actor.at;let requested;
 const scene={actorPoint:(key,p)=>{requested=p;return {...p,feet:4.52}}};
 assert.deepEqual(strollTarget(scene,'p',at,2,3),{x:2,z:3,feet:4.52});assert.equal(requested.feet,4.52);
 scene.actorPoint=()=>({x:40,z:30,feet:0});assert.equal(strollTarget(scene,'p',at,2,3),null);
});
