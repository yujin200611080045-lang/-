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
