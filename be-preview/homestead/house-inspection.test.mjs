import test from 'node:test';import assert from 'node:assert/strict';import {inspectionPresets,inspectionState} from './house-inspection.mjs';
test('inspection includes integrated villa and isolates temporary buildings and collision inputs',()=>{
 const presets=inspectionPresets();assert.ok(presets.some(p=>p.id==='modern-canopy-villa-b1'));assert.ok(!presets.some(p=>p.id==='modern-canopy-villa'||p.id==='jiangnan-courtyard'||p.id==='jiangnan-grand-court'));
 const original={buildings:[{id:'real'}],inventory:{stone:3},furniture:{items:[{id:'bed'}]},outdoor:{objects:[{id:'pool'}],animals:[]}};
 const a=inspectionState(original,{id:'a'}),b=inspectionState(a,{id:'b'});
 assert.deepEqual(b.buildings,[{id:'b'}]);assert.deepEqual(b.furniture.items,[]);assert.deepEqual(b.outdoor.objects,[]);assert.deepEqual(original.buildings,[{id:'real'}]);assert.equal(b.inventory.stone,3);
});
