import test from 'node:test';
import assert from 'node:assert/strict';
import {openingDimensions,openingSizeFields} from './build-plan.mjs';
import {materialFor,materials,frameStyles} from './build-materials.mjs';
test('modern facade uses reusable material inventory and taller glass door',()=>{assert.equal(materialFor('limestone','roof'),'limestone');assert.equal(materialFor('walnut','wall'),'walnut');assert.equal(materials.limestone.stock,'stone');assert.equal(materials.walnut.stock,'plank');assert.ok(frameStyles.slatted);const d=openingDimensions({type:'door',frame:'panoramic',width:3.2,openingHeight:3.3},3.6,3.5);assert.equal(d.low,0);assert.equal(d.height,3.3);assert.equal(d.width,3.2);assert.equal(openingSizeFields({type:'door',frame:'panoramic',openingHeight:3.3}).openingHeight,3.3);assert.equal(openingSizeFields({type:'door',openingHeight:3.3}).openingHeight,2.8)});

import {auditPresetAccess} from './build-presets.mjs';
test('Jiangnan courtyard has open walkable court and direct gate to public hall',()=>{const p=listBuildingPresets().find(p=>p.id==='jiangnan-courtyard');assert.ok(p);const s=p.layout.levels[0];assert.equal(Object.keys(s.level.decks).length,12);assert.equal(s.walls.get('h:4,3').type,'door');assert.equal(s.walls.get('h:4,7').type,'door');assert.ok(!s.roof.has('4,5'));assert.deepEqual(p.layout.errors,[]);assert.deepEqual(auditPresetAccess(p.layout),[]);});

import {listBuildingPresets} from './build-presets.mjs';

import {jiangnanPortal,gardenArchHalfWidth,blocksHouse} from './build-space.mjs';
import {edgeAt} from './build-metric.mjs';
test('inner Jiangnan garden arch passes mochi without a door leaf, but blocks shoulders at the jamb',()=>{const p=listBuildingPresets().find(p=>p.id==='jiangnan-courtyard'),s=p.layout.levels[0],edge='h:4,3',wall=s.walls.get(edge),e=edgeAt(p.layout.metric,edge),pose={x:0,z:0,y:10,angle:0,plan:p.plan};assert.ok(jiangnanPortal(s.level,edge,wall));assert.ok(!jiangnanPortal(s.level,'h:4,7',s.walls.get('h:4,7')));assert.ok(gardenArchHalfWidth(openingDimensions(wall,s.level.height,e.length),2.4)<.5);for(let i=-4;i<=4;i++)assert.equal(blocksHouse(p.layout,pose,e.x,e.z+i*.1,10,11.063,()=>0,.24),false);assert.ok(blocksHouse(p.layout,pose,e.x+.6,e.z,10,11.063,()=>0,.24));});

import {doorKey,doorTarget,surfaceCandidates} from './build-space.mjs';
import {walkingContact} from './walk-contact.mjs';
test('Jiangnan garden gate and inner moon portal allow bidirectional walking at mochi body dimensions',()=>{
 const p=listBuildingPresets().find(p=>p.id==='jiangnan-courtyard'),d=p.layout,slot=d.levels[0];
 const pose={x:0,z:0,y:10,angle:0,plan:p.plan},terrain={sample:()=>({y:9.92,shore:20,slope:0})};
 const angles=new Map([...slot.walls].filter(([k,w])=>w.type==='door').map(([k,w])=>[doorKey(slot.level,k),doorTarget(w)]));
 const opt={height:1.063,radius:.24};
 const world={terrain,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksWalking:()=>false,blocksStructure:(x,z,f,h,o)=>blocksHouse(d,pose,x,z,f,h,k=>angles.get(k)??0,o?.radius??opt.radius)};
 for(const edge of ['h:4,3','h:4,7']){
  const {x,z}=edgeAt(d.metric,edge);
  for(const sign of [-1,1]){
   let feet=10;
   for(let i=0;i<=20;i++){
    const t=sign*(.5-i*.05),c=walkingContact(world,x,z+t,feet,opt);
    assert.ok(c,edge+' blocked at '+t);feet=c.feet;
   }
  }
  angles.set(doorKey(slot.level,edge),0);
  assert.equal(blocksHouse(d,pose,x,z,10,11.063,k=>angles.get(k)??0,.24),edge==='h:4,7',edge+' closed-state collision');
  angles.set(doorKey(slot.level,edge),doorTarget(slot.walls.get(edge)));
 }
});
