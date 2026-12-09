import test from 'node:test';
import assert from 'node:assert/strict';
import {groundPlantHeight,MOCHI_HEIGHT,crownLeafFactor} from './plant-scale.mjs';
import {ecologyClimate,seasonPreview} from './ecology.mjs';
test('ground vegetation is calibrated to unchanged Mochi height at all sizes',()=>{
 for(const [kind,variant,lo,hi] of [['grass',0,.05,.12],['grass',5,.15,.25],['fern',0,.2,.45],['flower',0,.10,.25]])for(const scale of [.2,.5,1,1.6,3]){
 const h=groundPlantHeight(kind,scale,variant)/MOCHI_HEIGHT;assert.ok(h>=lo-1e-9&&h<=hi+1e-9);
 }
});
test('crown identity persists across LODs; deciduous season gradual, evergreen invariant',()=>{
 const seasons=['spring','summer','autumn','winter'].map(s=>seasonPreview(124,s,new Date(2026,11,9,12).getTime()));
 for(const c of seasons)assert.equal(crownLeafFactor(c,'pine',2,3,4),1);
 assert.equal(crownLeafFactor(seasons[1],'oak',2,3,4),1);
 assert.equal(crownLeafFactor(seasons[3],'oak',2,3,4),.001);
 let prev=1;for(let d=1;d<=91;d++){const c=ecologyClimate(124,new Date(2026,8,d,12).getTime());const f=crownLeafFactor(c,'oak',2,3,4);assert.ok(f<=prev+1e-6);prev=f}
 assert.equal(seasonPreview(124,'',Date.now()),null);
});
