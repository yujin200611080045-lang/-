import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./water.mjs',import.meta.url),'utf8');
test('waterfall effects upload only populated attributes',()=>{
 assert.match(source,/if\(n\)\{const attribute=sprayGeo\.attributes\.position;attribute\.clearUpdateRanges\(\);attribute\.addUpdateRange\(0,n\*3\);attribute\.needsUpdate=true/);
 assert.match(source,/if\(rings\)\{const attribute=foamRings\.instanceMatrix;attribute\.clearUpdateRanges\(\);attribute\.addUpdateRange\(0,rings\*16\);attribute\.needsUpdate=true/);
 assert.match(source,/sprayGeo\.setDrawRange\(0,n\);foamRings\.count=rings/);
});
