import test from 'node:test';
import assert from 'node:assert/strict';
import {createOriginalTerrain,createScaledTerrainCandidate,islandSize} from './original-terrain.mjs';
import {surveyBuildableGround} from './island-scale.mjs';
const seed=2751832;
test('scale candidate preserves grid budget, hydrology and existing original terrain',()=>{const a=createOriginalTerrain(seed),b=createScaledTerrainCandidate(seed);assert.equal(b.extent,islandSize.extent*2);assert.equal(b.grid.ys.length,a.grid.ys.length);assert.equal(b.grid.step,a.grid.step*2);assert.equal(b.survey().landArea,a.survey().landArea*4);assert.equal(b.survey().waterRatio,a.survey().waterRatio);for(const l of a.lakes){const w=a.waterAt(l.x,l.z),q=b.waterAt(l.x*2,l.z*2);assert.ok(w&&q);assert.ok(Math.abs(q.level-w.level*1.25)<1e-6)}for(const [x,z] of [[-36,30],[29,-41],[46,29],[10,20]]){const p=a.sample(x,z),q=b.sample(x*2,z*2);assert.ok(Math.abs(q.y-p.y*1.25)<1e-6);assert.ok(Math.abs(q.slope-p.slope*.625)<1e-6)}assert.equal(a.extent,154)});
test('candidate expands connected buildable dry land',()=>{const a=surveyBuildableGround(createOriginalTerrain(seed)),b=surveyBuildableGround(createScaledTerrainCandidate(seed));assert.ok(b.buildableArea>a.buildableArea);assert.ok(b.largestConnectedArea>a.largestConnectedArea)});
