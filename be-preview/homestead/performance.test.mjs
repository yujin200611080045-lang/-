import test from 'node:test';
import assert from 'node:assert/strict';
import {frameMetrics,summarize} from './render-profiler.mjs';
import {validateScenario} from './diagnostic-suite.mjs';
import {createAdaptation,adaptResolution} from './quality-adaptation.mjs';
import {trimLeafCards} from './leaf-card-trim.mjs';
import * as THREE from '../park-vendor/three.module.js';
test('frame metrics use all intervals, including slowest 1%',()=>{
 const values=[...Array(299).fill(33),100],m=frameMetrics(values);
 assert.equal(m.minimum,10);assert.equal(m.longFrames,1);assert.equal(m.stallFrames,1);assert.equal(m.onePercentLow,1000/((100+33+33)/3));assert.equal(summarize(values).n,300);
});
test('diagnostic labels require actual scenario and valid duration',()=>{
 const p={durationMs:10002,frames:300,start:{firstPerson:true,atSpawn:true,trees:12},end:{firstPerson:true},motion:{camera:0,avatar:0}};
 assert.equal(validateScenario('spawn',p),null);assert.equal(validateScenario('forest',p),null);assert.ok(validateScenario('walk',p));assert.ok(validateScenario('avatar',p));assert.ok(validateScenario('building',p));assert.ok(validateScenario('spawn',{...p,interrupted:true}));
});
test('adaptation requires repeated slow windows and cools down on recovery',()=>{
 const a=createAdaptation();assert.equal(adaptResolution(a,2000,15,1).scale,1);assert.equal(adaptResolution(a,4000,15,1).scale,.92);
 for(let t=6000;t<20000;t+=2000)assert.equal(adaptResolution(a,t,30,.92).scale,.92);
 assert.ok(Math.abs(adaptResolution(a,20000,30,.92).scale-.96)<1e-9);
});
test('trim preserves topology and original UV-to-position affine mapping',()=>{
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,1,1,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex([0,1,2,2,1,3]);const before=g.index.array.slice();
 const t=trimLeafCards(g,'Leaves_NormalTree');assert.equal(t.cards,1);assert.ok(t.areaAfter<t.areaBefore);assert.deepEqual(g.index.array,before);
 for(let i=0;i<4;i++){assert.equal(g.attributes.position.getX(i),g.attributes.uv.getX(i));assert.equal(g.attributes.position.getY(i),g.attributes.uv.getY(i))}
 assert.equal(trimLeafCards(g,'Bark_NormalTree').cards,0);
});
