import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../park-vendor/three.module.js';
import {chunkSurface} from './surface-chunks.mjs';
test('surface culling preserves every triangle, vertex data and per-chunk bounds',()=>{
 const original=new THREE.PlaneGeometry(100,100,20,20).rotateX(-Math.PI/2);
 const material=new THREE.MeshBasicMaterial(),chunked=chunkSurface(original,material,20);
 const canon=indices=>{const list=[];for(let i=0;i<indices.length;i+=3)list.push(indices.slice(i,i+3).join(','));return list.sort()};
 const combined=[];const v=new THREE.Vector3();
 for(const node of chunked.root.children){assert.equal(node.geometry.attributes.position,original.attributes.position);for(const idx of node.geometry.index.array){combined.push(idx);v.fromBufferAttribute(original.attributes.position,idx);assert.ok(node.geometry.boundingSphere.distanceToPoint(v)<=1e-6)}}
 assert.deepEqual(canon(combined),canon(Array.from(original.index.array)));
 assert.ok(chunked.root.children.length>1);
 chunked.dispose();material.dispose();original.dispose();
});
