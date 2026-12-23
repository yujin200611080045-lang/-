import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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

test('a failing disposer cannot prevent subsequent GPU and image cleanup',()=>{
 const calls=[];const resource=(key,fail=false)=>({dispose(){calls.push(key);if(fail)throw Error(key)}});
 const image={close(){calls.push('image')}};
 const texture={...resource('texture',true),isTexture:true,source:{data:image}};
 const material={...resource('material'),map:texture};
 const mesh={isMesh:true,geometry:resource('geometry'),material,skeleton:resource('skeleton',true)};
 const root={traverse(fn){fn(mesh)},removeFromParent(){calls.push('detach')}};
 assert.throws(()=>disposeModelTemplate(root),e=>e instanceof AggregateError&&e.errors.length===2);
 assert.deepEqual(calls,['skeleton','geometry','material','texture','image','detach']);
});

test('prepared packet assembly bounds live chunk storage and clears buffers on failure',async()=>{
 const source=readFileSync(new URL('./homestead/prepared-resources.mjs',import.meta.url),'utf8');
 const start=source.indexOf('async function fetchPrepared('),end=source.indexOf('export function preparedHeartIds',start);
 assert.ok(start>=0&&end>start);
 const chunks=[Uint8Array.of(1,2),Uint8Array.of(3,4)], seen=[];let fail=false,packet;
 const ctx=vm.createContext({URL,Uint8Array,spec:{outfits:{sizes:[2,2]}},fetch:async url=>{const i=seen.length;seen.push(i);if(i===1)assert.deepEqual([...chunks[0]],[0,0]);return {ok:!(fail&&i===1),arrayBuffer:async()=>chunks[i].buffer}},openPreparedPacket:async(_file,_name,buffer)=>{packet=new Uint8Array(buffer);return [...packet]}});
 vm.runInContext(source.slice(start,end).replace('import.meta.url','"https://example.test/home/file.mjs"'),ctx);
 assert.deepEqual(await vm.runInContext("fetchPrepared({},'outfits')",ctx),[1,2,3,4]);
 assert.deepEqual([...packet],[0,0,0,0]);assert.deepEqual([...chunks[1]],[0,0]);
 seen.length=0;chunks[0].set([5,6]);fail=true;
 await assert.rejects(vm.runInContext("fetchPrepared({},'outfits')",ctx),/加载失败/);assert.deepEqual([...chunks[0]],[0,0]);
});
