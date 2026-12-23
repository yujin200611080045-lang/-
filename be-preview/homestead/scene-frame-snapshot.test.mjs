import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./scene.mjs',import.meta.url),'utf8');
test('frame consumers reuse the updated camera pose and daylight',()=>{
 const render=source.slice(source.indexOf('function render(now)'),source.indexOf('function resume()'));
 assert.equal((render.match(/camera\.placement\(\)/g)||[]).length,1);
 assert.ok(render.indexOf('camera.update(dt)')<render.indexOf('const position=camera.placement()'));
 assert.match(render,/animals\.update\(position\)/);
 assert.match(render,/wildlife\.update\(wildStep,time\.value,ecologyPosition,profile,reduced\)/);
 assert.match(render,/outdoor\.lightCandidates\(daylight,position\)/);
 assert.match(render,/const ecologyPosition=camera===walk\?\{\.\.\.position,firstPerson:true\}:position/);
});

test('sampled frame checkpoint traverses vegetation once',()=>{
 const render=source.slice(source.indexOf('function render(now)'),source.indexOf('function resume()'));
 assert.equal((render.match(/plants\.renderStats\?\.\(\)/g)||[]).length,1);
 assert.match(render,/vegetationTriangles:vegetation\?\.triangles/);
 assert.match(render,/compactOverview:vegetation\?\.compactOverview/);
 assert.match(render,/overviewTrees:vegetation\?\.overviewTreeCount/);
});
