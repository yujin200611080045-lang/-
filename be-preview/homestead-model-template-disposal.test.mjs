import test from 'node:test';
import assert from 'node:assert/strict';
import {disposeModelTemplate} from './homestead/model-template-disposal.mjs';
test('shared resources and material arrays are disposed once per template',()=>{
 const counts={};const resource=key=>({dispose(){counts[key]=(counts[key]??0)+1}});
 const image={close(){counts.image=(counts.image??0)+1}};
 const a={...resource('a'),isTexture:true,source:{data:image}},b={...resource('b'),isTexture:true,source:{data:image}};
 const material={...resource('material'),map:a,normalMap:b};
 const mesh={isMesh:true,geometry:resource('geometry'),material:[material,material],skeleton:resource('skeleton')};
 const root={traverse(fn){fn(mesh);fn(mesh)},removeFromParent(){counts.detach=1}};
 disposeModelTemplate(root);
 assert.deepEqual(counts,{skeleton:1,geometry:1,material:1,a:1,b:1,image:1,detach:1});
});
test('missing template and non-mesh nodes are safe',()=>{
 disposeModelTemplate(null);let detached=false;disposeModelTemplate({traverse(fn){fn({})},removeFromParent(){detached=true}});assert.equal(detached,true);
});
