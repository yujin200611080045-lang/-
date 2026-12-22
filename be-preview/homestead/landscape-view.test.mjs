import test from 'node:test';
import assert from 'node:assert/strict';
import {landscapeView,landscapeCanopyWidth,landscapeLayerVisible} from './landscape-view.mjs';
test('first and third person preserve trees beyond ground detail and bound shadow distance',()=>{for(const camera of [{firstPerson:true,zoom:0},{thirdPerson:true,zoom:4}]){const v=landscapeView(camera,{far:65});assert.equal(v.local,true);assert.equal(v.walking,true);assert.ok(landscapeLayerVisible('tree',60,v));assert.ok(!landscapeLayerVisible('grass',60,v));assert.ok(landscapeLayerVisible('fern',10,v));assert.equal(v.shadowRange,15);assert.ok(v.retain>v.range)}});
test('canopy width retains species differences without changing plot IDs',()=>{assert.ok(landscapeCanopyWidth(2)<landscapeCanopyWidth(0));assert.ok(landscapeCanopyWidth(3)>landscapeCanopyWidth(0));assert.equal(landscapeView({zoom:200},{far:65}).local,false)});
