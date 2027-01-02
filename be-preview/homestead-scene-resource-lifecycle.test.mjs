import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=name=>readFileSync(new URL('./homestead/'+name+'.mjs',import.meta.url),'utf8');
test('vegetation cleanup detaches batches and clears all instance indices',()=>{const s=src('vegetation');assert.match(s,/if\(disposed\)return;disposed=true/);assert.match(s,/overheadGroup.clear\(\);walkGroup.clear\(\);root.clear\(\)/);assert.match(s,/allBatches,regions,handles,dropBatches,poses,farMats/);assert.match(s,/grassOverview=null;/)});
test('nature loads share the decode queue and dispose late templates',()=>{const s=src('nature');assert.match(s,/modelDecodeQueue.run\(\(\)=>loader.loadAsync\(url\(name\)\)/);assert.match(s,/if\(disposed\)\{disposeModelTemplate\(gltf.scene\);return null\}/);assert.match(s,/for\(const im of images\)im.close\(\)/);assert.match(s,/regions,rows,assetCache/);assert.match(s,/overviewBuilt,pending/);});
test('building and outdoor cleanup release owned canvas backings and caches',()=>{assert.match(src('build-geometry'),/canvas.width=canvas.height=1/);assert.match(src('build-geometry'),/models.clear\(\);assets.dispose\(\)/);assert.match(src('outdoor-view'),/glowCanvas.width=glowCanvas.height=1/);assert.match(src('outdoor-view'),/materials.clear\(\);farmData=null/);});

test('overview vegetation drops staging rows while retaining the original grass density budget',()=>{const s=src('vegetation');assert.match(s,/const overviewGrassCount=overviewGrass.length/);assert.match(s,/overviewGrass.length=0/);assert.match(s,/overviewTrees.length=0/);assert.match(s,/Math.round\(overviewGrassCount\*profile.density\*\(camera.zoom<55\?1:.39\)\)/);assert.match(s,/farGeometries.has\(n.geometry\)/);assert.ok(s.indexOf('overviewGrass.length=0')>s.indexOf('grassOverview.computeBoundingSphere()'));assert.ok(s.indexOf('overviewTrees.length=0')>s.indexOf('overviewTreeMesh.computeBoundingSphere()'));});

import vm from 'node:vm';
test('original vegetation region can be rebuilt without retaining old handles or disposing shared assets',()=>{
 const s=src('vegetation'),start=s.indexOf('const resident=new Set()'),end=s.indexOf(' const small=new Set',start);assert.ok(start>=0&&end>start);
 const handles=new Map(),calls=[];const shared={dispose(){throw Error('shared asset disposed')}};
 const group=()=>({add(){},removeFromParent(){},clear(){}});
 const region={batches:new Map([['crown',[[null,null,'tree']]]]),meshes:[]};
 const overview={mesh:{},index:0};handles.set('tree',[overview]);
 const ctx=vm.createContext({region,handles,THREE:{Group:class{removeFromParent(){}clear(){}}},freezeLocal:n=>n,walkGroup:group(),instance(key,items){const mesh={geometry:shared,material:shared,userData:{ids:['tree']},removeFromParent(){calls.push('detach')},dispose(){calls.push('dispose')}};handles.get('tree').push({mesh,index:0});return {mesh}}});
 vm.runInContext(s.slice(start,end),ctx);
 vm.runInContext('buildRegion(region);buildRegion(region)',ctx);assert.equal(region.meshes.length,1);assert.equal(handles.get('tree').length,2);
 vm.runInContext('releaseRegion(region);releaseRegion(region)',ctx);assert.equal(region.meshes.length,0);assert.equal(region.group,null);assert.deepEqual(handles.get('tree'),[overview]);assert.deepEqual(calls,['detach','dispose']);
 vm.runInContext('buildRegion(region)',ctx);assert.equal(region.meshes.length,1);assert.equal(handles.get('tree').length,2);assert.equal(region.batches.size,1);
 assert.match(s,/const releaseRange=visibleRange\+30/);assert.match(s,/if\(distance<visibleRange\+15\)buildRegion\(region\)/);
});
