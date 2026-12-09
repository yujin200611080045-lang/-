import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../park-vendor/three.module.js';
import {attachHairAtHead} from './local-hair.mjs';
test('hair attachment uses inverse rest head transform, follows head motion and world transform',()=>{
 const avatar=new T.Group(),head=new T.Bone(),body=new T.SkinnedMesh(new T.BufferGeometry(),new T.MeshBasicMaterial());
 body.name='Body';head.position.set(.03,.92,-.01);head.rotation.y=.3;avatar.add(head,body);avatar.updateMatrixWorld(true);
 body.bind(new T.Skeleton([head]));
 const root=new T.Group();root.position.set(.1,1.02,.05);
 const pivot=attachHairAtHead(root,avatar,head);avatar.updateMatrixWorld(true);
 const rest=root.getWorldPosition(new T.Vector3());assert.ok(rest.distanceTo(new T.Vector3(.1,1.02,.05))<1e-6);
 const before=root.matrixWorld.clone(),oldHead=head.matrixWorld.clone();
 head.rotation.y+=.7;avatar.position.set(3,1,2);avatar.updateMatrixWorld(true);
 const expected=head.matrixWorld.clone().multiply(oldHead.invert()).multiply(before);
 assert.ok(root.matrixWorld.elements.every((n,i)=>Math.abs(n-expected.elements[i])<1e-6));assert.equal(pivot.parent,head);
});
