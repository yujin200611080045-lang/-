import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../park-vendor/three.module.js';
import {solveLimb,expressionFor,ease} from './motion-rig.mjs?v=2';
import {pairTracks} from './pair-animation.mjs';
import {createHandProp,propKind} from './hand-props.mjs';
import {willingness} from './household.mjs';
test('reachable two-bone IK aligns and clamps unreachable targets without changing bone lengths',()=>{
 const root=new T.Group(),a=new T.Bone(),b=new T.Bone(),c=new T.Bone();root.add(a);a.add(b);b.add(c);b.position.y=.25;c.position.y=.2;root.updateMatrixWorld(true);
 let result=solveLimb(a,b,c,new T.Vector3(.22,.2,0),new T.Vector3(0,0,1));
 assert.ok(result.error<.002);assert.ok(Math.abs(b.position.length()-.25)<1e-8);assert.ok(Math.abs(c.position.length()-.2)<1e-8);
 result=solveLimb(a,b,c,new T.Vector3(5,5,0),new T.Vector3(0,0,1));assert.ok(result.error>6&&Number.isFinite(result.error));assert.ok(a.quaternion.length()>.999);
});
test('parallel tracks retain spacing and travel along heading',()=>{
 const p=pairTracks({x:1,z:2,feet:3},Math.PI/5,.59,1.2);
 for(let i=0;i<2;i++)assert.ok(Math.abs(Math.hypot(p[0][i].x-p[1][i].x,p[0][i].z-p[1][i].z)-.59)<1e-6);
 assert.ok(Math.abs(Math.hypot(p[0][0].x-p[0][1].x,p[0][0].z-p[0][1].z)-1.2)<1e-6);
});
test('mood, not relationship alone drives supported expressions; intimate preferences respected',()=>{
 assert.equal(expressionFor({relationships:[{label:'好感',value:100}]}).happy,undefined);
 assert.ok(expressionFor({mood:[{label:'疲倦',value:90}]}).relaxed>.4);
 assert.ok(expressionFor({emotion:[{label:'生气',value:90}]}).angry>.4);
 assert.equal(willingness({together:true,state:{mood:[{label:'不愿牵手'}]}},'visit','牵手').accept,false);
 assert.equal(willingness({state:{}},'visit','拥抱').accept,false);
 assert.equal(ease(0),0);assert.equal(ease(1),1);
});
test('unified props are disposable and book has animated turnable page',()=>{
 for(const n of ['阅读','喝水','共同用餐','撑伞','浇水','钓鱼','砍树','挖掘','除草']){
  const p=createHandProp(propKind(n));assert.ok(p.children.length);p.userData.flip(4.5);p.userData.dispose();
 }
});
