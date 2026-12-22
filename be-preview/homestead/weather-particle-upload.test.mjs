import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./environment.mjs',import.meta.url),'utf8');
test('weather uploads active particle ranges and caches deterministic offsets',()=>{
 assert.match(source,/rainSeeds=Array.from\(\{length:96\}/);
 assert.match(source,/snowSeeds=Array.from\(\{length:80\}/);
 assert.match(source,/attribute.addUpdateRange\(0,count\*3\)/);
 assert.match(source,/rainGeo.setDrawRange\(0,count\*2\);uploadPositions\(rainGeo,count\*2\)/);
 assert.match(source,/snowGeo.setDrawRange\(0,count\);uploadPositions\(snowGeo,count\)/);
 assert.equal((source.match(/setUsage\(THREE.DynamicDrawUsage\)/g)||[]).length,2);
});
