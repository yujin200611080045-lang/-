import test from 'node:test';
import assert from 'node:assert/strict';
import {morphTextureBytes} from './morph-resource-estimate.mjs';
test('morph allocation accounts for RGBA32F layers and texture row padding',()=>{
 const geometry={attributes:{position:{count:1000}},morphAttributes:{position:Array(12),normal:Array(12)}};
 assert.equal(morphTextureBytes(geometry,2048),2000*16*12);
 assert.equal(morphTextureBytes(geometry,1024),1024*2*16*12);
 geometry.morphAttributes.color=Array(12);
 assert.equal(morphTextureBytes(geometry,1024),1024*3*16*12);
 assert.equal(morphTextureBytes(geometry,1024,false),0);
 assert.equal(morphTextureBytes({attributes:geometry.attributes},1024),0);
});
