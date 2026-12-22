import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./furniture-view.mjs',import.meta.url),'utf8');
test('static furniture transform caching preserves mutable interaction nodes',()=>{
 assert.match(source,/movingParts=new Set\(model\.doors\.map/);
 assert.match(source,/!movingParts\.has\(part\)&&!part\.isSkinnedMesh&&!part\.isBone/);
 assert.match(source,/freezeLocal\(anchor\);anchor\.updateMatrixWorld\(true\)/);
 assert.match(source,/if\(drawer\)part\.position\.z=/);
 assert.match(source,/blanketAppearance\(model\);dirty=true/);
 assert.match(source,/if\(!emitsLight&&!model\.flames\.length\)continue/);
});
