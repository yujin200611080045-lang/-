import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createWorld} from './world.mjs';
import {readIsland} from './state.mjs';
import {ecologyClimate,plantPhenology} from './ecology.mjs';
import {habitatWeights,wildYield} from './temperate.mjs';
import {actorPace,gaitAdvance,actorWalkSpeed,gaitStride,paceMultipliers} from './locomotion.mjs';
const state=()=>({...readIsland(null),map:'original-v137'});
test('V143 baseline placement and drop geometry are byte-identical; supplements are stable and local',()=>{
 const s=state(),original=JSON.stringify(s),w=createWorld(s);
 const previous=[...w.objects].filter(([id])=>!id.includes(':temperate:'));
 const keys=previous.map(([id,o])=>[id,o.x,o.y,o.z,o.kind,o.variant,o.scale,o.angle,o.parent??null,o.length??null]);
 assert.equal(previous.length,23487);
 assert.equal(createHash('sha256').update(JSON.stringify(keys)).digest('hex'),'62b49dff6f7564f7d7c29918b1fbcb2c3f28b80c70eb3d42976e0d7a5b980c9a');
 const extra=[...w.objects.values()].filter(o=>o.id.includes(':temperate:')&&!o.parent);
 assert.ok(extra.length>500&&extra.length<900);
 assert.equal(new Set(extra.map(o=>o.id)).size,extra.length);
 for(const o of extra){const t=w.terrain.sample(o.x,o.z);assert.equal(t.waterLevel,null);assert.ok(t.shore>=3)}
 assert.equal(JSON.stringify(s),original);
 assert.deepEqual([...createWorld(s).objects].map(([id])=>id),[...w.objects.keys()]);
});
test('new forest patches cannot reoccupy permanently cleared old plots; natural regrowth is not confused with clearing',()=>{
 const s=state(),w=createWorld(s),extra=[...w.objects.values()].filter(o=>o.id.includes(':temperate:')&&!o.parent);
 const pair=extra.map(o=>[o,w.nearby(o.x,o.z,o.kind==='tree'?3.3:1.6).find(p=>!p.id.includes(':temperate:')&&!p.parent)]).find(([,p])=>p);
 assert.ok(pair);
 const [added,previous]=pair,permanent=createWorld({...s,objects:{[previous.id]:{removed:true,regrowAt:null}}});
 assert.equal(permanent.isActive(permanent.objects.get(added.id)),false);
 const natural=createWorld({...s,objects:{[previous.id]:{removed:true,regrowAt:Date.now()+86400000}}});
 assert.equal(natural.isActive(natural.objects.get(added.id)),true);
});
test('forest habitat weights are bounded, responsive and continuous across slopes and water edges',()=>{
 const low={y:9,normalSlope:.15,moisture:.7,wet:5,shore:30,waterLevel:null};
 const gentle=habitatWeights(low,.6),hill=habitatWeights({...low,y:36},.6);
 assert.ok(gentle.deciduous>hill.deciduous&&hill.mountain>gentle.mountain);
 const a=habitatWeights({...low,y:25},.6),b=habitatWeights({...low,y:25.01},.6);
 for(const k of Object.keys(a)){assert.ok(a[k]>=0&&a[k]<=1);assert.ok(Math.abs(a[k]-b[k])<.01)}
});
test('four seasons and day/night are deterministic; edible berries only ripen and reward in season',()=>{
 const climate=(m,h=12)=>ecologyClimate(20,new Date(2026,m,15,h).getTime());
 assert.deepEqual([climate(3).season,climate(6).season,climate(9).season,climate(11).season],['spring','summer','autumn','winter']);
 assert.ok(climate(11).snow>0&&climate(6).snow===0);assert.ok(climate(6).daylight>climate(6,0).daylight);
 const berry={kind:'shrub',species:'blueberry',x:0,z:0};
 assert.equal(plantPhenology(2,berry,0,climate(6)).stage,'fruiting');
 assert.equal(wildYield(berry,'summer').blueberry,2);assert.deepEqual(wildYield(berry,'winter'),{});
});
test('actual rabbit asset is an animated GLB with original mesh, rig and clips',()=>{
 const b=readFileSync(new URL('./assets/wildlife/rabbit.glb',import.meta.url));
 assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(8),b.length);
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 assert.ok(j.meshes.length>0&&j.skins.length>0&&j.images.length>0);
 assert.ok(j.animations.some(x=>/run/i.test(x.name))&&j.animations.some(x=>/idle/i.test(x.name)));
});
test('manual and autonomous Q-avatar gait use metre-calibrated stride and distance-driven cycle',()=>{
 const dt=1/60,duration=1.2;
 const speed=actorPace(1.8,'outside',true);
 assert.ok(speed>=1.2&&speed<=1.5);
 assert.ok(actorWalkSpeed>=1.2&&actorWalkSpeed<=1.5);
 assert.ok(actorPace(1.8,'stairs',true)<speed);
 assert.ok(actorPace(1.8,'outside',false)>speed);
 let clip=0;for(let i=0;i<60;i++)clip+=gaitAdvance(dt,speed*dt,duration);
 assert.ok(Math.abs(clip/duration-speed/gaitStride(speed))<1e-9);
 assert.ok(speed*paceMultipliers.brisk>=1.7&&speed*paceMultipliers.brisk<=2);
 assert.ok(speed*paceMultipliers.run>=2.5&&speed*paceMultipliers.run<=3.2);
 assert.equal(gaitAdvance(dt,0,duration),0);
});
