import test from 'node:test';
import assert from 'node:assert/strict';
import {readIsland,qualityProfiles} from './state.mjs';
import {createWorld} from './world.mjs';
import {planHarvest,planSiteClear,planAreaClear} from './harvest.mjs';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

test('old harvested vegetation remains removed; natural single harvest regrows only once the cooldown expires',()=>{
 const state=readIsland(null),world=createWorld(state);
 const [grass,legacy,developed]=[...world.objects.values()].filter(o=>o.kind==='grass').slice(0,3);
 const old={...state,objects:{[legacy.id]:{removed:true,hits:1}}};world.setEdits(old.objects);
 const {state:next}=planHarvest(old,world,{id:grass.id,tool:'sickle'});
 assert.equal(next.objects[grass.id].removed,true);assert(next.objects[grass.id].regrowAt>Date.now());
 world.setEdits(next.objects);assert.equal(world.isActive(grass),false);
 const result=planSiteClear(next,world,[developed]).state;world.setEdits(result.objects);
 assert.equal(result.objects[developed.id].regrowAt,null);
 const after=next.objects[grass.id].regrowAt+1;
 assert.deepEqual(world.regrowth(after),[grass.id]);
 assert.equal(world.isActive(grass),true);assert.equal(world.isActive(legacy),false);assert.equal(world.isActive(developed),false);
 world.setCover(new Set([grass.id]));assert.equal(world.isActive(grass),false);
 assert.equal(world.isActive(grass,true),true);
});
test('quality and new world renderer preserve deterministic object ids, seed and edited saves',()=>{
 const state=readIsland(null),world=createWorld(state),ids=[...world.objects.keys()];
 for(const quality of Object.keys(qualityProfiles)){
  const next=readIsland({island:{...state,quality,objects:{[ids[0]]:{removed:true,hits:3}}}});
  const other=createWorld(next);
  assert.deepEqual([...other.objects.keys()],ids);
  assert.equal(other.isActive(other.objects.get(ids[0])),false);
 }
});
test('every imported glTF has real mesh geometry, external buffers and actual source textures',()=>{
 const root=fileURLToPath(new URL('./assets/nature/',import.meta.url));
 const files=readdirSync(root).filter(x=>x.endsWith('.gltf'));assert.equal(files.length,42);
 for(const file of files){
  const j=JSON.parse(readFileSync(path.join(root,file),'utf8'));
  assert.equal(j.asset.version,'2.0');
  assert(j.meshes.some(m=>m.primitives.length));
  for(const buffer of j.buffers){const data=readFileSync(path.join(root,buffer.uri));assert(data.length>=buffer.byteLength)}
  for(const image of j.images??[])assert(existsSync(path.join(root,image.uri)),image.uri);
 }
 const license=readFileSync(path.join(root,'License_Standard.txt'),'utf8');assert.match(license,/68\/116/);assert.match(license,/CC0 1.0/);
});

test('development footprint includes temporarily removed wild vegetation, preventing it from growing through structures',async()=>{
 const {objectsInVolumes}=await import('./build-space.mjs');
 const state=readIsland(null),world=createWorld(state);
 const grass=[...world.objects.values()].find(o=>o.kind==='grass');
 const next=planHarvest(state,world,{id:grass.id,tool:'sickle'}).state;
 world.setEdits(next.objects);
 const box={x:grass.x,z:grass.z,hw:1,hd:1,angle:0,bottom:-Infinity,top:Infinity};
 const covered=objectsInVolumes(world,[box],{covered:true});
 assert(covered.some(o=>o.id===grass.id));
 world.setCover(new Set(covered.map(o=>o.id)));
 world.regrowth(next.objects[grass.id].regrowAt+1);
 assert.equal(world.isActive(grass),false);
});
test('restoring a tree requires cleared stump and downed trunk; construction protection persists',async()=>{
 const {planReforest}=await import('./harvest.mjs');
 const state=readIsland(null),world=createWorld(state),tree=[...world.objects.values()].find(o=>o.kind==='tree');
 const cleared={...state,objects:{[tree.id]:{removed:true},['stump:'+tree.id]:{removed:true},['fallen:'+tree.id]:{removed:true}}};
 world.setEdits(cleared.objects);
 world.setCover(new Set([tree.id]));assert.equal(planReforest(cleared,world,tree,.2).count,0);
 world.setCover(new Set());const next=planReforest(cleared,world,tree,.2);
 assert.equal(next.count,1);world.setEdits(next.state.objects);
 assert(world.isActive(tree));assert(world.plantGrowth(tree.id)<.2);
 assert(!world.isActive(world.objects.get('stump:'+tree.id)));
});
