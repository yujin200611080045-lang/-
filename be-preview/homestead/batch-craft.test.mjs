import test from 'node:test';
import assert from 'node:assert/strict';
import {craftPreview,planCraft,planCraftQueue,planConstructionMaterials,recipes} from './harvest.mjs';

test('maximum production uses exact original recipe and preserves input',()=>{
 const state={inventory:{log:25,plank:2}};
 assert.equal(craftPreview(state.inventory,'plank').max,25);
 const result=planCraft(state,'plank',25);
 assert.deepEqual(result.state.inventory,{plank:102});
 assert.deepEqual(state.inventory,{log:25,plank:2});
});
test('insufficient ingredients and inventory capacity are checked',()=>{
 const state={inventory:{stone:3,brick:999999999}};
 assert.equal(craftPreview(state.inventory,'brick',2).max,1);
 assert.deepEqual(craftPreview(state.inventory,'brick',2).materials,[{id:'stone',owned:3,required:4,remaining:0,missing:1}]);
 assert.throws(()=>planCraft(state,'brick',2));assert.throws(()=>planCraft(state,'brick',1.5));
});
test('multi-ingredient maximum uses the limiting ingredient',()=>{
 recipes.testBatch={costs:{log:2,stone:3},yield:1};
 try{assert.equal(craftPreview({log:20,stone:7},'testBatch').max,2)}finally{delete recipes.testBatch}
});
test('queue commits all or nothing',()=>{
 const state={inventory:{log:10,stone:10}};
 assert.throws(()=>planCraftQueue(state,[{id:'plank',quantity:10},{id:'brick',quantity:6}]));
 assert.deepEqual(state.inventory,{log:10,stone:10});
 const result=planCraftQueue(state,[{id:'plank',quantity:10},{id:'brick',quantity:5}]);
 assert.deepEqual(result.state.inventory,{plank:40,brick:5});
});
test('building preparation reserves structural inputs and reports remaining shortages',()=>{
 const state={inventory:{log:10,stone:3}};
 const result=planConstructionMaterials(state,{log:8,plank:12,brick:3});
 assert.deepEqual(result.state.inventory,{log:8,stone:1,plank:8,brick:1});
 assert.deepEqual(result.missing,{plank:4,brick:2});
 assert.deepEqual(state.inventory,{log:10,stone:3});
});
