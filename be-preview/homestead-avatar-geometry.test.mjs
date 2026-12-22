import test from 'node:test';
import assert from 'node:assert/strict';
import {avatarGeometryPolicy} from './homestead/avatar-geometry-policy.mjs';
import {morphTextureBytes} from './homestead/morph-resource-estimate.mjs';
import {createSourcePool} from './homestead/source-pool.mjs';
import {readFileSync} from 'node:fs';
test('shared avatar geometry isolates body and face aliases, leases immutable meshes',async()=>{
 const root={name:'root'},body={name:'Body',parent:root},gBody={},gFace={},gShared={},gInst={};
 const mesh=(geometry,parent,extra={})=>({isMesh:true,geometry,parent,...extra});
 const rows=[root,body,mesh(gBody,body,{isSkinnedMesh:true}),mesh(gBody,root),mesh(gFace,root,{material:[{name:'EyeIris'}]}),mesh(gFace,root),mesh(gShared,root),mesh(gInst,root,{isInstancedMesh:true})];
 root.traverse=fn=>rows.forEach(fn);
 const p=avatarGeometryPolicy(root);
 assert.deepEqual(p.privateGeometry,new Set([gBody,gFace,gInst]));assert.deepEqual(p.mutableFace,new Set([gFace]));assert.equal(p.sourceGeometry.size,4);
 let disposed=0;const pool=createSourcePool(()=>disposed++),a=await pool.acquire('same',()=>gShared),b=await pool.acquire('same',()=>{throw Error('duplicate decode')});
 assert.equal(a.value,b.value);a.release();assert.equal(disposed,0);b.release();assert.equal(disposed,1);
 const source=readFileSync(new URL('./homestead/local-vrm.mjs',import.meta.url),'utf8');
 assert.match(source,/else c\.geometry=n\.geometry/);assert.match(source,/disposeScene\(clone,true,sourceGeometry\)/);
});
test('morph texture estimate includes row padding and layers',()=>{
 const g={attributes:{position:{count:1000}},morphAttributes:{position:Array(12),normal:Array(12)}};
 assert.equal(morphTextureBytes(g,1024),1024*2*16*12);
 assert.equal(morphTextureBytes(g,1024,false),0);
});
