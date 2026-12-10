import test from 'node:test';
import assert from 'node:assert/strict';
import {companionTarget,createCompanion,companionModes} from './companion.mjs';
import {photoPoses,expressions} from './photo-poses.mjs';
import {stairSurface} from './build-space.mjs';
import {characterPath} from './character-path.mjs';
test('all ten companionship actions and seven distinct photo poses are available',()=>{assert.equal(new Set(companionModes).size,10);assert.equal(new Set(photoPoses).size,7);assert.ok(expressions.length>=6)});
test('side-by-side and follow positions preserve floors and respect direction',()=>{
 const p={at:{x:0,z:0,feet:3},yaw:Math.PI/2},g={at:{x:-1,z:-1,feet:3}};
 const a=companionTarget(p,g,'跟随玩家'),b=companionTarget(p,g,'并肩行走');
 assert.ok(a.x< -1);assert.equal(b.feet,3);assert.ok(Math.abs(b.z)>.46&&Math.abs(b.z)<.70);assert.ok(Math.abs(b.x)<.001);
});
test('companion uses reachable route, does not teleport, can end while moving',()=>{
 let target=null,stopped=0,handKeys=null;
 const snaps={p:{ready:true,at:{x:0,z:0,feet:1},yaw:0,moving:true},g:{ready:true,at:{x:3,z:1,feet:1},yaw:0}};
 const world={actorSnapshot:k=>snaps[k],actorPoint:(k,p)=>p,actorGo:(k,p)=>{target=p;return true},actorStop:()=>{stopped++},companionHands:k=>handKeys=k};
 const c=createCompanion({world,primary:()=> 'p',notice:()=>{},allowed:()=>true});
 assert.equal(c.set('g','牵手散步'),true);c.tick(1000);assert.ok(target);assert.equal(target.feet,1);assert.deepEqual(handKeys,['p','g']);assert.equal(snaps.g.at.x,3);
 c.end();assert.equal(c.get(),null);assert.equal(handKeys,null);assert.equal(stopped,1);
});
test('continuous stair surface has no discrete step jumps',()=>{
 const slot={y:0,level:{height:3}},stair={x:0,z:0,dx:1,dz:0,length:6,steps:20};
 const a=stairSurface(slot,stair,.12,.5),b=stairSurface(slot,stair,.13,.5);
 assert.ok(Number.isFinite(a)&&Number.isFinite(b));assert.ok(b>a&&b-a<.03);
});
test('fast straight path still checks collisions and falls back around obstacles',()=>{
 const world={terrain:{experimental:false,sample:()=>({shore:3,y:1})},structureFloors:()=>[{feet:1,mode:'inside'}],blocksWalking:()=>false,blocksStructure:(x,z)=>x>1&&x<1.4&&Math.abs(z)<.4};
 const path=characterPath(world,{x:0,z:0,feet:1},{x:2,z:0,feet:1},{step:.15,maxNodes:5000});
 assert.ok(path?.length);assert.ok(path.some(p=>Math.abs(p.z)>=.4));assert.ok(path.every(p=>!world.blocksStructure(p.x,p.z))); 
});
