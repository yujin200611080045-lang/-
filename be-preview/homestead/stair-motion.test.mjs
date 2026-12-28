import test from 'node:test';
import assert from 'node:assert/strict';
import {footSurface,followStair,stairAt} from './stair-motion.mjs';
import {createWalkingCamera} from './walk.mjs';
import {court,stairPoint,stairSurfaceAt} from './tingyu-watercourt-plan.mjs';
import {createPlacedEstate,estateType,estateRevision} from './tingyu-estate-site.mjs';

test('spiral stair keeps physical treads while the feet and camera follow the curve',t=>{
 const previous=globalThis.window;
 t.after(()=>{if(previous===undefined)delete globalThis.window;else globalThis.window=previous});
const e=createPlacedEstate({id:'stairs',architecture:estateType,revision:estateRevision,x:0,y:7,z:0,angle:0,doors:{}});
const world={terrain:{sample:()=>({y:0,shore:0,wet:0})},structureFloors:e.floors,blocksWalking:()=>false,blocksStructure:(x,z,f,h,opt)=>e.collision(x,z,f,h,opt?.radius)};
const stage={querySelector(){return this},style:{},dataset:{},addEventListener(){}};
globalThis.window=stage;
for(let j=0;j<8;j++)for(const third of (j?[true]:[true,false]))for(const down of [false,true]){
 const walk=createWalkingCamera(stage,world,null,true,{bob:true});
 let at,last=0,max=0;
 walk.bindActor({snapshot:()=>({ready:true,at}),dimensions:()=>({height:1.2}),endDrive(){}});
 for(let i=0;i<=480;i++){
  const t=down?1-i/480:i/480,p=stairPoint(t);
  at={x:p.x,z:p.z,feet:7+(stairSurfaceAt(p.x,p.z)??p.y)};
  if(!i)walk.setMode(third?'third':'first',{...at,yaw:j*Math.PI/4});
  walk.update(1/60);const y=walk.camera.position.y;
  if(i&&Math.abs(y-last)>max){max=Math.abs(y-last);}
  last=y;
 }
 assert.ok(max<.075,JSON.stringify({third,down,j,max}));
 assert.ok(Number.isFinite(last));
}
 let y=court.floorY[0]+7;
 for(let i=1;i<=480;i++){
  const p=stairPoint(i/481),feet=7+stairSurfaceAt(p.x,p.z);
  const surface=stairAt(world,p.x,p.z,feet);
  const foot=footSurface(world,p.x,p.z,feet,surface,true);
  const next=followStair(y,foot,1/60);
  assert.ok(next>=y&&next-y<.04);
  assert.ok(Math.abs(foot-feet)<.09);
  y=next;
 }
 assert.equal(footSurface(world,0,0,4,{feet:4},false),4);
});
