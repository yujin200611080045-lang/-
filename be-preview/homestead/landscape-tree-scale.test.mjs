import test from 'node:test';
import assert from 'node:assert/strict';
import {treeLandscapeScale,landscapeTreeHeight,MOCHI_HEIGHT} from './plant-scale.mjs';
import {createWorld} from './world.mjs';
import {readIsland} from './state.mjs';
test('mature tree heights are building-scale without changing character height',()=>{assert.equal(MOCHI_HEIGHT,1.063);for(let i=0;i<6;i++){assert.ok(landscapeTreeHeight(i)>8);assert.ok(landscapeTreeHeight(i)<12)}assert.ok(landscapeTreeHeight(2)>landscapeTreeHeight(3))});
test('expanded tree geometry metadata is deterministic and original tree records unchanged',()=>{const state=readIsland(null),a=createWorld(state,{experimental:true}),b=createWorld(state,{scaledCandidate:true});assert.ok([...a.objects.values()].filter(o=>o.kind==='tree').every(o=>o.landscapeScale===undefined));assert.ok([...b.objects.values()].filter(o=>o.kind==='tree').every(o=>o.landscapeScale===treeLandscapeScale(o.variant)))});
