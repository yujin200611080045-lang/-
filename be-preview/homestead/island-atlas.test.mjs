import test from 'node:test';import assert from 'node:assert/strict';
import {atlasState,atlasTerrain,atlasWorld,mapPoint,worldPointOnMap,mapLand,atlasLanding} from './island-atlas.mjs';
import {createOriginalTerrain} from './original-terrain.mjs';
test('atlas coastline is the actual terrain and coordinate conversion is reversible',()=>{
 const state=atlasState({}),a=atlasTerrain(state),b=createOriginalTerrain(state.seed,state.terrainEdits);
 for(const [x,z] of [[0,0],[50,20],[-80,-30],[128,128],[-12,20]]){assert.deepEqual(a.sample(x,z),b.sample(x,z));const [i,j]=mapPoint(x,z,a.overviewSpan,720);const p=worldPointOnMap(i,j,a.overviewSpan,720);assert.ok(Math.abs(x-p.x)<1e-8&&Math.abs(z-p.z)<1e-8)}
 assert.equal(mapLand(a,{x:130,z:130}),false);
});
test('map reflects active saved trees and rejects unsafe teleport points',()=>{
 const s=atlasState({}),a=atlasWorld(s),tree=[...a.objects.values()].find(o=>o.kind==='tree'&&a.isActive(o));assert.ok(tree);
 const next=atlasWorld({...s,objects:{...s.objects,[tree.id]:{removed:true}}});assert.equal(next.isActive(next.objects.get(tree.id)),false);
 assert.equal(atlasLanding(next.terrain,next,{x:132,z:132}),null);
 let found=null;for(let x=-90;x<=90&&!found;x+=5)for(let z=-85;z<=85&&!found;z+=5){found=atlasLanding(next.terrain,next,{x,z})}
 assert.ok(found&&Number.isFinite(found.feet));
});
