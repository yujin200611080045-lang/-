import test from 'node:test';
import assert from 'node:assert/strict';
import {createOriginalTerrain} from './original-terrain.mjs';
import {createWorld} from './world.mjs';
import {readIsland,defaultSeed} from './state.mjs';
import {walkingContact} from './walk-contact.mjs';
import {plantPhenology} from './ecology.mjs';
test('original watershed covers 20–30% of island without ocean, routes descend and lakes have depth',()=>{
 const t=createOriginalTerrain(defaultSeed),s=t.survey();assert.ok(s.waterRatio>=.20&&s.waterRatio<=.30);assert.ok(s.maxElevation>45);assert.ok(s.landArea>25000);assert.equal(s.lakes,7);assert.equal(s.streams,7);assert.ok(s.waterfalls>=6);
 for(const l of t.lakes){const w=t.waterAt(l.x,l.z);assert.ok(w&&w.depth>.2,l.id);assert.ok(Math.abs(w.level-l.level)<.02,l.id)}
 for(const r of t.routes)for(let n=1;n<r.nodes.length;n++)assert.ok(r.nodes[n][2]<=r.nodes[n-1][2],r.id);
 for(const f of t.falls)assert.ok(f.top-f.bottom>=3);
 assert.equal(t.sample(150,150).biome,'ocean');
});
test('test island deterministic and separate; original objects, saved edits, ground and IDs unchanged',()=>{
 const state=readIsland(null),old=createWorld(state),before=[...old.objects].slice(0,30),saved=JSON.stringify(state),fresh=createWorld(state,{experimental:true});
 assert.equal(JSON.stringify(state),saved);assert.deepEqual([...createWorld(state).objects].slice(0,30),before);
 assert.notEqual(fresh.terrain.sample(0,0).y,old.terrain.sample(0,0).y);
 assert.deepEqual(fresh.terrain.survey(),createOriginalTerrain(state.seed).survey());
 for(const o of fresh.objects.values())if(!o.parent&&o.kind==='tree'){const s=fresh.terrain.sample(o.x,o.z);assert.equal(s.waterLevel,null);assert.ok(s.slope<=1.05)}
 assert.equal(walkingContact(fresh,-8,1),null);assert.ok(fresh.terrain.lakes.length>1);
});
test('phenology reacts to seasons and rain without mutable save state',()=>{
 const o={kind:'mushroom',x:4,z:5},rain=plantPhenology(11,o,0,{season:'spring',raining:true,recentRain:true}),dry=plantPhenology(11,o,0,{season:'summer',raining:false,recentRain:false});assert.ok(rain.scale>dry.scale);
 const f={kind:'flower',x:1,z:3};assert.ok(plantPhenology(1,f,0,{season:'spring'}).scale>plantPhenology(1,f,0,{season:'winter'}).scale);
});

test('refined island preserves V136 coastline/water footprint and connected cascades',()=>{
 const t=createOriginalTerrain(defaultSeed),s=t.survey();
 assert.equal(s.landArea,32049.875);assert.equal(s.waterArea,9093.90625);
 for(const f of t.falls){
  const lip=t.waterAt(f.a.x,f.a.z),foot=t.waterAt(f.b.x,f.b.z);
  assert.ok(lip&&foot&&lip.level>foot.level+2,f.id);
 }
 for(const r of t.routes)for(const [x,z] of r.nodes.slice(0,-1)){
  if(t.sample(x,z).shore>2)assert.ok(t.waterAt(x,z),r.id);
 }
 for(const p of t.platforms){
  const corners=[];
  for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
   const q=t.sample(p.x+x,p.z+z);assert.equal(q.waterLevel,null,p.name);assert.ok(q.slope<.75,p.name);corners.push(q.y);
  }
  assert.ok(Math.max(...corners)-Math.min(...corners)<1.8,p.name);
 }
});
test('waterside communities are deterministic, bounded to their habitats and absent on legacy island',async()=>{
 const {watersidePlacements}=await import('./waterside-data.mjs');
 const state=readIsland(null),world=createWorld(state,{experimental:true}),t=world.terrain,rows=watersidePlacements(t,state.seed);
 assert.deepEqual(rows,watersidePlacements(t,state.seed));
 assert.ok(rows.length>400&&rows.length<1000);
 assert.deepEqual(new Set(rows.map(p=>p.kind)),new Set(['sedge','reed','cattail','pebble','watergrass','lily','duckweed']));
 for(const p of rows){
  const s=t.sample(p.x,p.z),w=t.waterAt(p.x,p.z);
  assert.ok(s.shore>.7&&s.slope<=.88);
  if(['lily','duckweed'].includes(p.kind)){assert.ok(w);assert.ok(Math.abs(p.y-w.level-.045)<1e-6)}
  if(['pebble','watergrass'].includes(p.kind))assert.ok(w&&w.depth<.8);
 }
 assert.deepEqual(watersidePlacements(createWorld(state).terrain,state.seed),[]);
});
test('shallow stream walking contact is allowed, deep water remains impassable',()=>{
 const world=createWorld(readIsland(null),{experimental:true}),t=world.terrain;
 let count=0;
 for(let x=-60;x<65;x+=.4)for(let z=-54;z<78;z+=.4){
  const s=t.sample(x,z);if(s.waterLevel===null||t.hydrology(x,z)?.kind!=='river'||s.shore<1||s.y<.14||s.slope>=.5||world.blocksWalking(x,z))continue;
  if(s.waterLevel-s.y<=.24){assert.ok(walkingContact(world,x,z));count++}
  else if(s.waterLevel-s.y>.4)assert.equal(walkingContact(world,x,z),null);
 }
 assert.ok(count>20);
});
