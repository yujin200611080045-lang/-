import test from 'node:test';
import assert from 'node:assert/strict';
import {readLife,putLife,lifeContext,compatibleLook,decideLook,recordLook,rememberCombination,activityPlan} from './role-life.mjs';
import {CognitiveCore as core,StateStore} from './cognitive-core.mjs';
import {normalizeLook} from './avatar-look.mjs';
import {prepareMeal,eatMeal} from './homestead/life-food.mjs';
import {readIsland} from './homestead/state.mjs';
import {furnitureSpots} from './homestead/furniture-state.mjs';
import {formalFixture} from '../tools/nature/formal-fixture.mjs';
const look=normalizeLook({mochiOutfit:'sailor',mochiSailorColor:'pink'},'card');
const ctx={...lifeContext(42,new Date(2026,11,9,13).getTime()),day:'2026-12-9',phase:'study',temp:8,raining:true,traits:'喜欢粉色，毛绒舒适'};
test('role modes preserve existing appearance and ownership, only choose installed clothes',()=>{
 const p=readLife(null,'r',look);
 assert.equal(p.mode,'manual');assert.equal(decideLook(look,p,ctx,['base','sailor']),null);
 assert.equal(compatibleLook({...look,mochiOutfit:'pig'},['base'],['base','pig']),null);
 const auto={...p,mode:'auto',owned:['base','pig','sailor']};
 const d=decideLook(look,auto,ctx,['base','sailor']);assert.equal(d.look.mochiOutfit,'sailor');assert.equal(d.look.mochiSailorParts.top,true);
 const next=recordLook(auto,d.look,d);assert.equal(decideLook(d.look,next,ctx,['base','sailor']),null);
 assert.equal(decideLook(look,{...p,mode:'recommend'},ctx,['base','sailor'],{proposal:{...look,mochiOutfit:'pig'}}).accepted,false);
 assert.notEqual(decideLook(look,{...auto,lastDay:'2026-12-8'},ctx,['base']),null);
});
test('preferences evolve, role isolation and cognition state are not replaced',()=>{
 let hub=putLife(null,'r',rememberCombination(recordLook(readLife(null,'r',look),look,{source:'manual',reason:'选择了粉色'}),look));
 const scope={roleId:'r',maskId:'m',branchId:'r-m'};
 hub=core.enable(hub,scope,true);
 const view=core.view(hub,scope);assert.equal(view.aesthetic.preferences['sailor:pink'],.5);assert.deepEqual(view.aesthetic.saved[0],look);
 assert.equal(readLife(hub,'another',{}).history.length,0);
 assert.equal(core.prepare(hub,scope,'衣服',new Date().toISOString()).context.aesthetic.preferences['sailor:pink'],.5);
 assert.deepEqual(core.remove(hub,'r','m').lifeProfiles,hub.lifeProfiles);
 assert.equal(core.remove(hub,'r',null).lifeProfiles.r,undefined);
 assert.deepEqual(activityPlan({...ctx,phase:'sleep'}),['睡觉']);
});
test('furniture actions align to real floor and bed geometry; food persists without modifying original state',()=>{
 const f=formalFixture(),bed=f.furniture.items.find(r=>r.modelId==='double-bed'),ward=f.furniture.items.find(r=>r.modelId==='wardrobe');
 const detail=furnitureSpots(f.furniture,f.buildings,bed.id);assert.equal(detail.spots[0].mode,'lie');assert.ok(detail.spots[0].y>detail.spots[0].entry.feet);
 const w=furnitureSpots(f.furniture,f.buildings,ward.id);assert.deepEqual(w.actions,['换装','保存穿搭']);assert.equal(w.spots[0].mode,'stand');
 const initial={...f,inventory:{potato:2}},meal=prepareMeal(initial);assert.equal(initial.inventory.potato,2);assert.equal(meal.inventory.homeMeal,1);assert.equal(readIsland({island:meal}).inventory.homeMeal,1);
 assert.equal(eatMeal(meal).inventory.homeMeal,undefined);assert.throws(()=>eatMeal(initial),/材料不足/);
});
