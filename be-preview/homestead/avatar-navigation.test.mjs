import test from 'node:test';
import assert from 'node:assert/strict';
import {readActorPose,safeActorPose,cameraArm} from './avatar-navigation.mjs';
const dims={height:.95,radius:.2};
const world={terrain:{exploreRadius:60,experimental:true,sample(x,z){return {y:1,shore:2,slope:.1,waterLevel:x<0?2:null}},hydrology(){return {kind:'lake'}}},blocksWalking(x,z){return x>8&&x<9},blocksStructure(x,z,lo,hi){return z>2&&z<2.2&&lo<4},structureFloors(x,z){return x>3&&x<4&&z>3&&z<4?[{feet:3,mode:'inside'}]:[]}};
test('invalid, submerged, obstructed and off-map poses recover to a traversable spawn',()=>{
 assert.equal(readActorPose({x:NaN,z:1,feet:1}),null);
 for(const invalid of [{x:-4,z:0,feet:1},{x:900,z:3,feet:1},{x:8.4,z:0,feet:1}]){
  const p=safeActorPose(world,[invalid,{x:1,z:0,feet:1}],dims);
  assert(p&&p.x>=0&&Math.hypot(p.x,p.z)<60&&!world.blocksWalking(p.x,p.z));
 }
});
test('saved floor height and yaw survive reload; peer collisions search alternate positions',()=>{
 const p={x:3.5,z:3.5,feet:3,yaw:1.7};
 assert.deepEqual(safeActorPose(world,[p],dims),p);
 const q=safeActorPose(world,[p],dims,(x,z)=>Math.hypot(x-p.x,z-p.z)<.3);
 assert(q&&Math.hypot(q.x-p.x,q.z-p.z)>=.3);
});
test('third-person camera shortens before wall or tree instead of crossing it',()=>{
 const a=cameraArm(world,{x:1,y:1.8,z:0},{x:0,y:0,z:1},4);
 assert(a>1.5&&a<2);
 const b=cameraArm(world,{x:7,y:1.8,z:0},{x:1,y:0,z:0},4);
 assert(b>.5&&b<1);
 assert(cameraArm(world,{x:1,y:1.8,z:0},{x:0,y:1,z:0},3)>2.7);
});

import {peerBlocksStep} from './avatar-navigation.mjs';
test('close photography poses can walk apart but cannot walk deeper into another actor',()=>{const peer={x:0,z:0,feet:0},from={x:.18,z:0,feet:0};assert.equal(peerBlocksStep(peer,{x:.19,z:0,feet:0},.46,from),false);assert.equal(peerBlocksStep(peer,{x:.17,z:0,feet:0},.46,from),true);assert.equal(peerBlocksStep(peer,{x:.45,z:0,feet:0},.46,{x:.47,z:0,feet:0}),true);assert.equal(peerBlocksStep(peer,{x:.19,z:0,feet:0},.46),true);assert.equal(peerBlocksStep(peer,{x:.47,z:0,feet:0},.46,from),false)});

import {characterPath} from './character-path.mjs';
test('actor routes cannot jump over narrow furniture boundaries between search nodes',()=>{const w={terrain:{sample:()=>({y:1,shore:10})},blocksWalking:()=>false,blocksStructure:(x,z)=>x>.07&&x<.12};assert.equal(characterPath(w,{x:0,z:0,feet:1},{x:.32,z:0,feet:1},{step:.16,maxNodes:80,height:1.063,radius:.24}),null);});
