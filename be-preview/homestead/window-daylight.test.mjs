import test from 'node:test';
import assert from 'node:assert/strict';
import {roomDaylight,indoorDaylightAdjustment} from './window-daylight.mjs';
import {listBuildingPresets} from './build-presets.mjs';
import {roomComponents} from './light-budget.mjs';
test('window exposure uses the actual floor and exterior room openings',()=>{const p=listBuildingPresets().find(p=>p.id==='modern-canopy-villa'),d=p.layout,maps=d.levels.map(s=>roomComponents(s.level.cells,s.walls)),b={x:0,z:0,y:0,angle:0};const near=roomDaylight(d,maps,b,{x:1,z:7,feet:0});assert.ok(near.inside&&near.exposure>0);assert.equal(roomDaylight(d,maps,b,{x:1,z:7,feet:20}),null);assert.equal(roomDaylight(d,maps,b,{x:-1,z:7,feet:0}),null);const upper=roomDaylight(d,maps,b,{x:1,z:7,feet:d.levels[1].y});assert.ok(upper?.inside&&upper.exposure>0)});
test('daylight adjustment stays bounded and leaves night unchanged',()=>{assert.deepEqual(indoorDaylightAdjustment(0,1),{ambient:1,sun:1});assert.ok(indoorDaylightAdjustment(1,1).ambient>indoorDaylightAdjustment(1,0).ambient);assert.ok(indoorDaylightAdjustment(1,1).ambient<=1.19);assert.ok(indoorDaylightAdjustment(1,0).sun>=.88)});

test('villa daylight fill is stronger near glazing and does not brighten nighttime',()=>{assert.ok(indoorDaylightAdjustment(1,1,true).ambient>1.45);assert.ok(indoorDaylightAdjustment(1,0,true).ambient<1.2);assert.deepEqual(indoorDaylightAdjustment(0,1,true),{ambient:1,sun:1});assert.ok(indoorDaylightAdjustment(1,1,true).ambient>indoorDaylightAdjustment(1,0,true).ambient);});
