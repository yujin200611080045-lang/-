import test from 'node:test';import assert from 'node:assert/strict';import {collectAvatarNodes} from './homestead/avatar-node-dependencies.mjs';import {beginHomeTrace,markHome,endHomeTrace} from './homestead/startup-diagnostics.mjs';import {readFileSync} from 'node:fs';
test('avatar source retains only referenced runtime nodes',async()=>{const calls=[];const nodes=await collectAvatarNodes({async getDependency(type,id){calls.push([type,id]);return {id}}},{humanoid:{humanBones:{hips:{node:1},head:{node:2}}},expressions:{preset:{blink:{morphTargetBinds:[{node:2},{node:3}]}}}});assert.deepEqual(calls,[['node',1],['node',2],['node',3]]);assert.equal(nodes.get(3).id,3);const src=readFileSync(new URL('./homestead/local-vrm.mjs',import.meta.url),'utf8');assert.ok(src.includes('return {scene,nodes,vrm,motion}'));assert.ok(!src.includes('source.parser'))});
test('diagnostic records preserve critical events without per-step JSON parsing and writes',()=>{let value=null,reads=0,writes=0;globalThis.localStorage={getItem(){reads++;return value},setItem(k,v){writes++;value=v}};const id=beginHomeTrace('600','avatar-body');for(let i=0;i<100;i++){markHome('step:character:begin');markHome('step:character:end')}markHome('frame-submit',{frame:1});markHome('frame-done',{frame:1});markHome('step:character:error');endHomeTrace(id);assert.equal(reads,1);assert.equal(writes,6);const events=JSON.parse(value).sessions[0].events;assert.deepEqual(events.map(e=>e.stage),['entry','frame-submit','frame-done','step:character:error','exit']);delete globalThis.localStorage});

import vm from 'node:vm';
test('avatar cleanup preserves leased resources and closes shared bitmap once despite disposal errors',()=>{
 const source=readFileSync(new URL('./homestead/local-vrm.mjs',import.meta.url),'utf8');
 const start=source.indexOf('function disposeScene('),end=source.indexOf('let motionPromise;',start);
 assert.ok(start>=0&&end>start);
 const calls=[],warnings=[];const resource=(name,fail=false)=>({dispose(){calls.push(name);if(fail)throw Error(name)}});
 const bitmap={close(){calls.push('bitmap')}};
 const a={...resource('textureA',true),isTexture:true,source:{data:bitmap}},b={...resource('textureB'),isTexture:true,source:{data:bitmap}};
 const shared=resource('sharedGeometry'),owned=resource('ownedGeometry'),material={...resource('material'),map:a,normalMap:b};
 const nodes=[{isMesh:true,isSkinnedMesh:true,geometry:shared,material,skeleton:resource('skeleton',true)},{isMesh:true,geometry:owned,material}];
 const scene={traverse(fn){nodes.forEach(fn)},removeFromParent(){calls.push('detach')}};
 const ctx=vm.createContext({scene,shared,console:{warn(...args){warnings.push(args)}}});vm.runInContext(source.slice(start,end),ctx);
 vm.runInContext('disposeScene(scene,true,new Set([shared]))',ctx);
 assert.deepEqual(calls,['skeleton','ownedGeometry','material','detach']);assert.equal(warnings.length,1);
 calls.length=0;vm.runInContext('disposeScene(scene)',ctx);
 assert.deepEqual(calls,['skeleton','sharedGeometry','ownedGeometry','material','textureA','textureB','bitmap','detach']);assert.equal(warnings.length,2);
});

test('obsolete avatar requests skip verification or cloning and release the shared lease',async()=>{
 const source=readFileSync(new URL('./homestead/local-vrm.mjs',import.meta.url),'utf8');
 const start=source.indexOf('function checkAvatarRequest('),end=source.indexOf('export async function loadLocalMochi',start);
 assert.ok(start>=0&&end>start);
 let cancelled=false,verifications=0,acquisitions=0,releases=0,phase='';
 const ctx=vm.createContext({DOMException,cancelled:()=>cancelled,verifyMochiFile:async()=>{verifications++;if(phase==='verify')cancelled=true;return 'sha'},localSources:{async acquire(){acquisitions++;cancelled=true;return {release(){releases++},get value(){throw Error('obsolete source must not be cloned')}}}}});
 vm.runInContext(source.slice(start,end),ctx);
 const acquire=()=>vm.runInContext('acquireSource({},false,cancelled)',ctx);
 cancelled=true;await assert.rejects(acquire(),e=>e.name==='AbortError');assert.equal(verifications,0);
 cancelled=false;phase='verify';await assert.rejects(acquire(),e=>e.name==='AbortError');assert.equal(acquisitions,0);
 cancelled=false;phase='lease';await assert.rejects(acquire(),e=>e.name==='AbortError');assert.equal(acquisitions,1);assert.equal(releases,1);
});
