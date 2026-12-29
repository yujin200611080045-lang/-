import test from 'node:test';
import assert from 'node:assert/strict';
import {court,suites,planAudit,contains,stairPoint,stairSurfaceAt,stairVisualHeightAt,gateDoor,doorSchedule,doorMotion,auditCirculation,circulation} from './tingyu-watercourt-plan.mjs';
import {createTingyu} from './tingyu-watercourt-model.mjs';
import {sampleEstateFurniture,auditFurnishedEstate,createEstateWorld,estateDoors,leafSegments} from './tingyu-estate-walk.mjs';
import {walkingContact} from './walk-contact.mjs?v=5';
import {estateType,estateRevision,estateSite,readEstatePlacement,surveyEstateSite,createPlacedEstate,findEstateSite} from './tingyu-estate-site.mjs';
import {worldPoint} from './build-transform.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {surveyFoundation,estateGradeAt,estateApron} from './tingyu-estate-foundation.mjs';
import {estateCost,readEstates,planEstateConstruction,planEstateRemoval,planEstateDoor} from './tingyu-estate-lifecycle.mjs';
import {gradingSites,gradeElevation} from './basement-grading.mjs';
import {excavationCells,excavationAt} from './basement-excavation.mjs';
import {cutTerrainGeometry} from './basement-terrain-mesh.mjs';
import {createEstateScene} from './tingyu-estate-scene.mjs';
import {readIsland,clearPlacedIsland} from './state.mjs';

test('central pond, north-facing short bridge, balanced footprints',()=>{
 assert.deepEqual(planAudit().issues,[]);
 assert.equal(court.bridge[3]-court.bridge[1],2.25);
 assert.equal(court.bridge[3],court.tea[1]);
 assert.equal(court.tea[0],-court.tea[2]);
 const [west,main,east]=court.floors[0];
 assert.deepEqual(west,[-east[2],east[1],-east[0],east[3]]);
 assert.equal(main[0],-main[2]);
 assert.equal(east[2]-west[0],36);
 assert.deepEqual(court.pool,[-6.5,19.5,6.5,29.5]);
 assert.equal(court.rooms.flat().filter(r=>r[0].includes('卫')).length,6);
 assert.equal(court.rooms.flat().filter(r=>r[0]==='公卫').length,1);
});

test('stair 24 physical treads and clear landing; both atria preserved',()=>{
 const s=court.stair;
 assert.equal(s.steps,24);assert.ok(Math.abs(planAudit().rise-.175)<1e-9);
 const end=stairPoint(1);assert.ok(contains(s.landing,end.x,end.z,.00001));
 for(let i=0;i<s.steps;i++){
  const q=stairPoint((i+.5)/s.steps);
  assert.ok(Math.abs(stairSurfaceAt(q.x,q.z)-(court.floorY[0]+(i+1)*planAudit().rise))<1e-8);
 }
 assert.ok(!court.floors[1].some(r=>contains(r,0,10.5)));
 assert.ok(!court.floors[1].some(r=>contains(r,10,13)));
});

test('real Three.js model has finite geometry, independent cutaway, bounded resources',()=>{
 const m=createTingyu();
 let triangles=0,meshes=0;
 m.root.traverse(o=>{
  if(!o.isMesh)return;
  meshes++;
  const g=o.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3*(o.count??1);
  for(const value of g.attributes.position.array)assert.ok(Number.isFinite(value));
  if(o.instanceMatrix)for(const value of o.instanceMatrix.array)assert.ok(Number.isFinite(value));
 });
 assert.ok(meshes<70);assert.ok(triangles<30000);
 m.setView('first');assert.equal(m.layers.roof.visible,false);assert.equal(m.layers.upper.visible,false);
 m.setView('second');assert.equal(m.layers.upper.visible,true);assert.equal(m.layers.roof.visible,false);
 m.setView('all');assert.equal(m.layers.roof.visible,true);m.dispose();
});

test('all five bedrooms have independent rectangular furnishing cores and two private service rooms',()=>{
 assert.equal(suites.length,5);
 assert.equal(court.rooms.flat().filter(r=>r[0].endsWith('衣帽间')).length,5);
 const area=r=>(r[2]-r[0])*(r[3]-r[1]);
 const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
 for(const s of suites){
  assert.ok(area(s.bed)>=50,s.name);
  if(s.name==='主卧')assert.ok(area(s.bed)>=60,s.name);
  assert.ok(s.bed[2]-s.bed[0]>=6.1&&s.bed[3]-s.bed[1]>=5.4,s.name);
  assert.ok(area(s.bath)>=8&&area(s.closet)>=8,s.name);
  assert.equal(overlap(s.bed,s.bath)+overlap(s.bed,s.closet)+overlap(s.bath,s.closet),0);
  // A 2m x 2.2m bed, 0.75m circulation on each side and 1m at the
  // foot fit within the bedroom, without requiring any service-room area.
  const [x,z,X,Z]=s.bed;
  const clear=[x+(X-x-3.5)/2,z+.4,x+(X-x+3.5)/2,z+3.6];
  assert.ok(contains(s.bed,clear[0],clear[1])&&contains(s.bed,clear[2],clear[3]));
  assert.ok(!overlap(clear,s.bath)&&!overlap(clear,s.closet));
 }
 for(const rooms of court.rooms)for(let i=0;i<rooms.length;i++)for(let j=i+1;j<rooms.length;j++)
  assert.ok(overlap(rooms[i].slice(1),rooms[j].slice(1))<1e-8,rooms[i][0]+' overlaps '+rooms[j][0]);
});

test('estate expansion preserves each previous room, larger public spaces and short tea access',()=>{
 const area=r=>(r[2]-r[0])*(r[3]-r[1]);
 const previous=[{'西客卧':47.6,'西客卧私卫':11.2,'西客卧衣帽间':11.2,'东客卧':37.4,'东客卧私卫':8.8,'东客卧衣帽间':8.8,'阅读厅':80,'开放厨房':27.5,'餐厅':27.5,'挑高客厅':55,'公卫':7.5,'休闲厅':66.5,'休闲厅东部':21},{'西卧':37.2,'西卧私卫':8.4,'西卧衣帽间':8.4,'主卧':40.3,'主卧私卫':9.1,'主卧衣帽间':9.1,'东卧':37.2,'东卧私卫':8.4,'东卧衣帽间':8.4,'家庭厅':60,'观景平台':56}];
 for(const [i,rooms] of previous.entries())for(const [name,old] of Object.entries(rooms)){
  const row=court.rooms[i].find(r=>r[0]===name);
  assert.ok(row&&area(row.slice(1))>=old-1e-7,name+' lost area');
 }
 assert.ok(area(court.pool)>=130&&area(court.tea)>=35&&area(court.porch)>=78);
 assert.equal(court.bridge[3]-court.bridge[1],2.25);
 assert.ok(court.site[2]-court.site[0]>=38&&court.site[3]-court.site[1]>=35);
});

test('private bedrooms and bathrooms remain opaque; closet and public doors have distinct treatments',()=>{
 const doors=doorSchedule();assert.equal(doors.filter(d=>d.style==='closet').length,5);
 assert.equal(doors.filter(d=>d.style==='private').length,11);
 assert.equal(doors.filter(d=>d.style==='public').length,7);
 assert.equal(court.partitions[0].filter(w=>w[4]==='glass').length,2);
 for(const d of doors)assert.ok(d.width>1&&Number.isFinite(d.x1+d.z1+d.x2+d.z2));
 const m=createTingyu(),batches=[];m.root.traverse(o=>{if(o.isInstancedMesh&&o.name.startsWith('door-detail-'))batches.push(o)});
 assert.ok(batches.some(o=>o.name==='door-detail-reed'));
 const before=batches.map(o=>Array.from(o.instanceMatrix.array));
 m.setDoorsOpen(true);
 assert.ok(batches.some((o,i)=>o.instanceMatrix.array.some((v,j)=>v!==before[i][j])));
 for(const o of batches)for(const v of o.instanceMatrix.array)assert.ok(Number.isFinite(v));
 m.setDoorsOpen(false);
 for(const [i,o] of batches.entries())assert.deepEqual(Array.from(o.instanceMatrix.array),before[i]);
 m.dispose();
});

test('all interior and outdoor destinations are reachable with a 60cm body clearance and no public route through bedrooms',()=>{
 const a=auditCirculation();assert.deepEqual(a.issues,[]);
 assert.ok(a.routes.length>=54);
 assert.ok(a.visited.every(n=>n>8000));
 assert.ok(circulation.stairExit.z2-circulation.stairExit.z1>=1.5);
 for(const d of doorSchedule())assert.ok(doorMotion(d).clear>=.85,d.id);
});

test('real furniture catalog, production contact and A* allow complete furnished cross-floor journey',()=>{
 const items=sampleEstateFurniture(),result=auditFurnishedEstate(items);
 assert.ok(items.length>=91);assert.deepEqual(result.issues,[]);
 assert.equal(result.checks.length,27);assert.equal(result.routes.length,28);
 assert.ok(result.stairOK&&result.stairs.up.length>20&&result.stairs.down.length>20);
 assert.ok(result.fullReplay.ok&&result.fullReplay.opened.length>=3);
 assert.equal(result.fullReplay.at.feet,court.floorY[1]);
 for(const s of suites)for(const id of ['shower-unit','washbasin','toilet'])
  assert.ok(items.some(o=>o.room===s.name+'私卫'&&o.modelId===id),s.name+' '+id);
});
test('actual contact rejects closed glazed leaves and occupied furniture footprints',()=>{
 const items=sampleEstateFurniture(),world=createEstateWorld({items});
 const door=estateDoors().find(d=>d.group==='facades'&&d.floor===0&&Math.abs(d.z1-12)<.01&&Math.abs(d.z2-12)<.01);
 assert.ok(door);
 const x=door.x1+(door.x2-door.x1)*.75,z=door.z1+(door.z2-door.z1)*.75;
 assert.equal(walkingContact(world,x,z,court.floorY[0],{radius:.18,height:1.2}),null);
 world.setDoor(door.id,true);
 assert.ok(walkingContact(world,x,z,court.floorY[0],{radius:.18,height:1.2}));
 const bed=items.find(o=>o.modelId==='double-bed'),p=bed.placement;
 assert.equal(walkingContact(world,p.x,p.z,p.y,{radius:.18,height:1.2}),null);
});

test('fixed estate site survey preserves terrain and objects, checks full rotated site',()=>{
 const pose={x:12,z:-10,angle:Math.PI/3,y:3};
 const world={terrain:{exploreRadius:150,experimental:true,sample:()=>({y:3,shore:9,waterLevel:null,wet:9})},nearby:()=>[]};
 const good=surveyEstateSite(world,pose,[]);
 assert.deepEqual(good.errors,[]);assert.ok(good.area>1390);assert.equal(good.y,3.015);
 const raw={id:'estate-test',architecture:estateType,revision:estateRevision,...pose,doors:{'tea:0':true,'gate:0':true,bad:true}};
 assert.deepEqual(readEstatePlacement(raw).doors,{'gate:0':true});
 assert.equal(readEstatePlacement({...raw,revision:99}),null);
 assert.ok(surveyEstateSite(world,pose,[raw]).errors.some(e=>e.includes('重叠')));
 const wet={...world,terrain:{...world.terrain,sample:(x,z)=>({y:3,shore:9,waterLevel:x>10?3.2:null})}};
 assert.ok(surveyEstateSite(wet,pose).errors.some(e=>e.includes('自然水系')));
 const slope={...world,terrain:{...world.terrain,sample:(x,z)=>({y:9+x*.16,shore:9,waterLevel:null})}};
 assert.ok(surveyEstateSite(slope,pose).errors.some(e=>e.includes('高差')));
 const occupied={...world,nearby:()=>[{id:'tree1',kind:'tree',x:good.footprint.x,z:good.footprint.z,y:3,scale:1}]};
 assert.ok(surveyEstateSite(occupied,pose).errors.some(e=>e.includes('树木')));
 assert.ok(surveyEstateSite({...world,outdoorObstacles:()=>true},pose).errors.some(e=>e.includes('户外设施')));
});
test('rotated estate adapter shares floor heights, pond exclusion and individual door state',()=>{
 const raw={id:'estate-test',architecture:estateType,revision:estateRevision,x:15,z:-8,y:3,angle:Math.PI/3};
 const estate=createPlacedEstate(raw),model=createTingyu();
 const [x,z]=worldPoint(raw,0,0);
 assert.ok(estate.floors(x,z).some(s=>Math.abs(s.feet-3.32)<1e-9));
 const [px,pz]=worldPoint(raw,-5,24);
 assert.deepEqual(estate.floors(px,pz),[]);
 assert.equal(estate.collision(px,pz,3,4.2),true);
 const [ox,oz]=worldPoint(raw,60,60);
 assert.equal(estate.collision(ox,oz,3,4.2),false);
 const door=gateDoor,[dx,dz]=worldPoint(raw,door.x1+door.width*.75,door.z1);
 assert.equal(estate.collision(dx,dz,3.035,4.235),true);
 assert.equal(estate.routeDoor(dx,dz,3.035,4.235)?.key,'gate:0');
 assert.ok(estate.setDoor('gate:0',true));assert.ok(model.setDoorOpen('gate:0',true));
 assert.equal(estate.collision(dx,dz,3.035,4.235),false);
 assert.equal(model.doorIsOpen('gate:0'),true);
 assert.equal(model.doorIsOpen(estateDoors()[0].id),false);
 assert.equal(estate.setDoor('bad',true),false);
 assert.equal(model.setDoorOpen('bad',true),false);
 assert.deepEqual(readEstatePlacement(JSON.parse(JSON.stringify(estate.placement))).doors,{'gate:0':true});
 model.setDoorStates({});assert.equal(model.doorIsOpen('gate:0'),false);model.dispose();
});

test('construction transaction, save reload, grade and pool mesh cut, individual opening and removal',()=>{
 const terrain={exploreRadius:150,experimental:false,sample:(x,z)=>({y:5+x*.035,shore:9,wet:9,slope:.035,waterLevel:null})};
 const world={terrain,nearby:()=>[],outdoorObstacles:()=>false};
 const pose={x:0,z:-15,angle:0},report=surveyFoundation(terrain,pose);
 assert.deepEqual(report.errors,[]);assert.ok(report.foundationRise>1&&report.foundationRise<3);
 const original={version:1,seed:2751832,buildings:[],blueprints:[],objects:{},inventory:{...estateCost},terrainEdits:[],furniture:{items:[]}};
 assert.throws(()=>planEstateConstruction({...original,inventory:{}},world,pose,{id:'estate-test'}));
 const built=planEstateConstruction(original,world,pose,{id:'estate-test'});
 assert.equal(original.estates,undefined);assert.deepEqual(original.inventory,estateCost);
 assert.equal(built.state.estates.length,1);
 assert.ok(Object.keys(estateCost).every(k=>!built.state.inventory[k]));
 assert.equal(built.state.terrainEdits,original.terrainEdits);
 assert.throws(()=>planEstateConstruction(built.state,world,pose));
 const opened=planEstateDoor(built.state,'estate-test','gate:0',true);
 const restored=readIsland({island:JSON.parse(JSON.stringify(opened))});
 assert.equal(restored.estates.length,1);assert.equal(restored.estates[0].doors['gate:0'],true);
 const e=restored.estates[0],sites=gradingSites(restored.estates),cuts=excavationCells(restored.estates);
 const [px,pz]=worldPoint(e,0,24),[gx,gz]=worldPoint(e,0,0);
 assert.equal(cuts.length,1);assert.ok(excavationAt(cuts,px,pz));assert.equal(excavationAt(cuts,gx,gz),null);
 assert.ok(Math.abs(gradeElevation(sites,gx,gz,terrain.sample(gx,gz).y,terrain)-(e.y-.015))<1e-8);
 const [ax,az]=worldPoint(e,court.site[2]+estateApron/2,0);
 assert.ok(Math.abs(gradeElevation(sites,ax,az,terrain.sample(ax,az).y,terrain)-estateGradeAt(e,ax,az,terrain.sample(ax,az).y))<1e-8);
 const plane=new THREE.PlaneGeometry(70,70,70,70);plane.rotateX(-Math.PI/2);
 const pos=plane.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,terrain.sample(pos.getX(i),pos.getZ(i)).y);
 const before=Array.from(pos.array),mesh=cutTerrainGeometry(THREE,plane,restored.estates,terrain);
 assert.notEqual(mesh,plane);assert.deepEqual(Array.from(pos.array),before);
 const p=mesh.attributes.position,idx=mesh.index;
 for(let i=0;i<idx.count;i+=3){
  const ids=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)],x=ids.reduce((n,k)=>n+p.getX(k),0)/3,z=ids.reduce((n,k)=>n+p.getZ(k),0)/3;
  assert.ok(!excavationAt(cuts,x,z),'terrain triangle must not cover pool');
 }
 const scene=new THREE.Scene(),runtime=createEstateScene(scene);
 runtime.sync(restored.estates);assert.equal(scene.children.length,1);
 const root=scene.children[0],door=estateDoors().find(d=>d.id==='gate:0'),[dx,dz]=worldPoint(e,door.x1+door.width*.75,door.z1);
 assert.equal(runtime.collision(dx,dz,e.y+.035,e.y+1.235),false);
 const closed=planEstateDoor(restored,e.id,'gate:0',false);runtime.sync(closed.estates);
 assert.equal(scene.children[0],root);assert.equal(runtime.collision(dx,dz,e.y+.035,e.y+1.235),true);
 assert.equal(runtime.routeDoor(dx,dz,e.y+.035,e.y+1.235)?.key,'gate:0');
 assert.ok(runtime.floors(gx,gz).some(s=>Math.abs(s.feet-e.y-.32)<1e-8));
 const removed=planEstateRemoval(closed,e.id);runtime.sync(removed.estates);assert.equal(scene.children.length,0);
 assert.deepEqual(gradingSites(removed.estates),[]);assert.deepEqual(excavationCells(removed.estates),[]);
 assert.equal(cutTerrainGeometry(THREE,plane,removed.estates,terrain),plane);
 assert.deepEqual(clearPlacedIsland(restored).estates,[]);
 runtime.dispose();mesh.dispose();plane.dispose();
});

test('moderate dry slopes adapt without shrinking the estate or changing natural terrain',()=>{
 const terrain={exploreRadius:150,experimental:true,sample:(x,z)=>({y:12+x*.10,shore:9,waterLevel:null,wet:9})};
 const world={terrain,nearby:()=>[]},pose={x:0,z:0,angle:0};
 const report=surveyEstateSite(world,pose);assert.deepEqual(report.errors,[]);assert.ok(report.foundationRise>3&&report.foundationRise<=6);
 const source={buildings:[],objects:{},inventory:{...estateCost},terrainEdits:[]};
 const built=planEstateConstruction(source,world,pose,{id:'adapted-estate'});
 assert.equal(built.estate.apron??6,report.apron);assert.equal(built.state.terrainEdits,source.terrainEdits);
 const widened=readEstatePlacement({...built.estate,apron:14});assert.equal(widened.apron,14);
 assert.equal(gradingSites([widened])[0].apron,14);
 assert.equal(readEstatePlacement({...widened,apron:1000}).apron,undefined);
});
test('automatic real site search selects a dry valid candidate and can be cancelled',async()=>{
 const world={terrain:{exploreRadius:75,experimental:true,sample:(x,z)=>({y:5,shore:9,waterLevel:null,wet:9})},nearby:()=>[]};
 const found=await findEstateSite(world,{x:0,z:0},[],{yieldFrame:async()=>{}});
 assert.ok(found);assert.deepEqual(found.report.errors,[]);assert.equal(found.x,0);assert.equal(found.z,0);
 assert.equal(await findEstateSite(world,{x:0,z:0},[],{cancel:()=>true,yieldFrame:async()=>{}}),null);
});

test('gate leaves have shared closed/open hinges; inspection supports continuous physical exit',()=>{
 const raw={id:'inspection-estate',architecture:estateType,revision:estateRevision,x:10,y:12,z:-4,angle:Math.PI/2,doors:{}};
 const e=createPlacedEstate(raw),gate=estateDoors().find(d=>d.id==='gate:0');
 assert.deepEqual(gate,gateDoor);
 const [x,z]=worldPoint(raw,0,gate.z1);
 assert.ok(e.collision(x,z,raw.y+.035,raw.y+1.235,.18));
 assert.equal(e.routeDoor(x,z,raw.y+.035,raw.y+1.235,.18)?.key,'gate:0');
 assert.equal(e.setDoor('gate:0',true),true);
 for(let v=gate.z1-.35;v<=court.site[3]+2.6;v+=.08){
  const [px,pz]=worldPoint(raw,0,v);
  assert.ok(e.floors(px,pz).some(s=>Math.abs(s.feet-raw.y-.035)<.001));
  assert.equal(e.collision(px,pz,raw.y+.035,raw.y+1.235,.18),false,'gate exit '+v);
 }
 const outside=e.outsideEntry();assert.ok(outside&&Math.abs(outside.feet-raw.y-.035)<.001);
 const closed=leafSegments(gate,false),open=leafSegments(gate,true);
 assert.ok(Math.abs(closed[0][0]+2.03)<.001&&Math.abs(closed[1][0]-2.03)<.001);
 assert.ok(open.every(seg=>Math.abs(seg[0]-seg[2])<.001&&seg[3]<seg[1]));
 const scene=new THREE.Scene(),runtime=createEstateScene(scene);
 runtime.sync([raw]);runtime.sync([{...raw,doors:{'gate:0':true}}]);
 assert.equal(runtime.collision(x,z,raw.y+.035,raw.y+1.235,.18),true);
 assert.equal(runtime.routeDoor(x,z,raw.y+.035,raw.y+1.235,.18)?.opening,true);
 assert.equal(runtime.advance(.4),true);
 assert.equal(runtime.collision(x,z,raw.y+.035,raw.y+1.235,.18),false);
 assert.equal(runtime.advance(.1),false);runtime.dispose();
});
test('curved stair visual elevation is continuous while collision remains stepped',()=>{
 let last=-Infinity;
 for(let i=0;i<=240;i++){
  const p=stairPoint((i+.01)/241),v=stairVisualHeightAt(p.x,p.z);
  assert.ok(Number.isFinite(v)&&v>=last);
  if(i)assert.ok(v-last<.02);last=v;
  assert.ok(Math.abs(stairSurfaceAt(p.x,p.z)-v)<.10);
 }
 const e=createPlacedEstate({id:'stairs',architecture:estateType,revision:estateRevision,x:0,y:7,z:0,angle:0,doors:{}});
 const p=stairPoint(.5),s=e.floors(p.x,p.z).find(s=>s.mode==='stairs'&&Number.isFinite(s.visualFeet));
 assert.ok(s&&Math.abs(s.visualFeet-7-stairVisualHeightAt(p.x,p.z))<.0001);
});

import {contactMap} from './villa-finish.mjs';

test('contact shadows stay on their own floor and leave openings clear',()=>{
 const {map,stamp}=contactMap([-3.6,0,3.8],[-8,-8,8,8]);
 const pixels=map.image.data;
 assert.equal(pixels.byteLength,262144);
 const at=(i,j)=>Array.from(pixels.slice((j*256+i)*4,(j*256+i)*4+3));
 stamp(0,1.5,0,3,3,.14);
 stamp(0,2.8,2,3,.4,.14);
 assert.deepEqual(at(128,128),[0,255,0]);
 assert.deepEqual(at(128,160),[0,0,0]);
 assert.ok(at(128,133)[1]>0&&at(128,133)[1]<255);
 stamp(0,-2.1,0,.18,3,2);
 stamp(0,5.3,0,.18,3,2);
 assert.deepEqual(at(128,128),[255,255,255]);
 map.dispose();
});
test('shared detail and window textures are released with the model',()=>{
 const model=createTingyu({liveTerrain:true}),textures=new Set();
 model.root.traverse(node=>{
  if(!node.isMesh)return;
  const shader={...THREE.ShaderLib.standard,uniforms:{}};
  node.material.onBeforeCompile(shader);
  for(const u of Object.values(shader.uniforms))if(u.value?.isTexture)textures.add(u.value);
 });
 assert.equal(textures.size,2);
 let released=0;
 for(const texture of textures)texture.addEventListener('dispose',()=>released++);
 model.dispose();assert.equal(released,2);
});

test('daylight is clipped by walls, independent by floor and stable at dusk',()=>{
 const a=contactMap([0,4],[-8,-8,8,8]);
 a.bake(0,[[-3,0,3,0,1],[-3,2,3,2,0]]);
 assert.ok(a.exposure(0,0,.2)>a.exposure(0,0,1.5));
 assert.equal(a.exposure(0,0,2.5),0);
 assert.equal(a.exposure(1,0,.2),0);
 assert.equal(a.setDaylight(.16),true);
 assert.equal(a.setDaylight(.161),false);
 assert.equal(a.setDaylight(0),true);
 assert.equal(a.day.value,0);
 a.dispose();
 const m=createTingyu();
 assert.ok(m.exposure(0,0,11.6)>m.exposure(0,0,5));
 assert.ok(m.exposure(0,0,22)>.6);
 m.dispose();
});

test('rain uses existing texture channels, leaves indoor lighting intact and does not request animation frames',()=>{
 const a=contactMap([0,4],[-8,-8,8,8]);
 a.bake(0,[[-3,0,3,0,1]]);
 const before=a.exposure(0,0,.2);
 a.expose([-1,-1,1,1],.32);
 assert.equal(a.exposure(0,0,.2),before);
 const data=a.windows.image.data;
 assert.equal(data[(64*128+64)*4+3],38);
 assert.equal(data[(64*128+100)*4+3],0);
 assert.equal(a.setWeather({raining:true},2),true);
 assert.equal(a.setWeather({raining:true},3),false);
 assert.deepEqual(a.weather.value.toArray(),[3,1,1,0]);
 a.setWeather({recentRain:true},4);
 assert.deepEqual(a.weather.value.toArray(),[4,0,.32,0]);
 a.setWeather({snowing:true,recentRain:true},0);
 assert.deepEqual(a.weather.value.toArray(),[0,0,0,0]);
 a.dispose();
});

import {createBuildAssets,createHouse} from './build-geometry.mjs';
import {listPreviewPresets} from './build-presets.mjs';

test('watercourt detail restores after zoom, cutaway and photography, and moving door bounds remain valid',()=>{
 const m=createTingyu({liveTerrain:true}),camera=new THREE.PerspectiveCamera(55,.5,.05,400);
 const lines=m.layers.roof.children.filter(o=>o.isLineSegments);
 const trees=m.layers.garden.children.filter(o=>o.geometry?.attributes.position.count===240);
 const high=trees.map(o=>o.geometry);
 assert.ok(lines.length&&trees.length);
 camera.position.set(0,4,120);
 for(let i=0;i<3;i++){
  assert.ok(m.updateDetail(camera));
  assert.ok(lines.every(l=>!l.visible));
  assert.ok(trees.some((o,j)=>o.geometry!==high[j]));
  m.setView('first');assert.ok(m.updateDetail(camera,true));
  assert.equal(m.layers.roof.visible,false);
  assert.ok(trees.every((o,j)=>o.geometry===high[j]));
  m.setView('all');assert.ok(lines.every(l=>l.visible));
 }
 m.updateDetail(camera);
 camera.position.z=78;assert.equal(m.updateDetail(camera),false);
 camera.zoom=3;camera.updateProjectionMatrix();assert.ok(m.updateDetail(camera));
 assert.ok(lines.every(l=>l.visible));
 const batch=[];m.root.traverse(o=>{if(o.name.startsWith('door-detail-'))batch.push(o)});
 assert.ok(batch.length);
 const matrix=new THREE.Matrix4(),sphere=new THREE.Sphere();
 m.setDoorStates(Object.fromEntries(estateDoors().map(d=>[d.id,true])),{animate:true});
 for(const dt of [.08,.08,.16]){
  m.advance(dt);
  for(const o of batch){
   assert.ok(o.frustumCulled);
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,matrix);sphere.copy(o.geometry.boundingSphere).applyMatrix4(matrix);
    assert.ok(sphere.center.distanceTo(o.boundingSphere.center)+sphere.radius<=o.boundingSphere.radius+1e-4);
   }
  }
 }
 m.dispose();
});

test('integrated villa pick planes remain raycastable when omitted from rendering',()=>{
 const previous=globalThis.document;
 const ctx=new Proxy({},{get:()=>()=>ctx});
 let assets,house;
 try{
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  assets=createBuildAssets();house=createHouse(assets,listPreviewPresets()[0].plan);
  const camera=new THREE.PerspectiveCamera(55,.5,.05,400);
  const hits=[],visible=()=>{let count=0;house.root.traverseVisible(o=>{if(o.isMesh)count++});return count};
  house.root.updateMatrixWorld(true);
  house.root.traverseVisible(o=>{if(o.isMesh&&!o.material.colorWrite&&o.userData.opening)hits.push(o)});
  assert.ok(hits.length);assert.ok(assets.sashHit.visible);
  const near=visible();camera.position.set(8,20,130);house.updateDetail(camera);
  assert.ok(visible()<near);
  for(const mesh of hits){
   assert.equal(mesh.material.visible,false);
   const origin=mesh.localToWorld(new THREE.Vector3(0,0,4));
   const direction=mesh.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
   assert.ok(new THREE.Raycaster(origin,direction).intersectObject(mesh,false).length);
  }
  house.updateDetail(camera,true);assert.equal(visible(),near);
  house.setView({floor:0,roof:false});const cut=visible();
  house.updateDetail(camera);camera.position.set(8,2,10);house.updateDetail(camera);
  assert.equal(visible(),cut);
 }finally{
  house?.dispose();assets?.dispose();
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
 }
});

import {estateFurnitureHouse,furnitureSites,furnishingTarget} from './estate-furniture.mjs';
import {villaRooms,arrangeVillaRoom,roomBill} from './villa-rooms.mjs';
import {furnitureLayout,placementError,furnitureCollider,furnitureSpots,reconcileFurniture,readFurniture,wallFaces,wallPlacement,ceilingHeight} from './furniture-state.mjs?v=34';
import {furnitureCatalog} from './furniture-catalog.mjs?v=9';
import {blocksHouse} from './build-space.mjs?v=40';
const decorEstate={architecture:estateType,revision:estateRevision,id:'live-court',x:0,y:0,z:0,angle:0,doors:{}};
function decorState(){
 return {version:1,buildings:[],estates:[decorEstate],inventory:{log:999,plank:999,fiber:999,stone:999,flower:999,brick:999,metal:999,glass:999,motor:999,cloth:999,china:999},furniture:{version:1,items:[]}};
}
test('both furnished plans fit, leave interaction points clear and preserve watercourt routes',()=>{
 for(const h of [estateFurnitureHouse(decorEstate),{id:'modern',x:0,y:0,z:0,angle:0,plan:listPreviewPresets()[0].plan}]){
  let s=decorState();
  for(let floor=0;floor<h.plan.levels.length;floor++){
   const rooms=villaRooms(h,floor);assert.ok(rooms.length);
   for(const [index] of rooms.entries())s=arrangeVillaRoom(s,h,floor,index).next;
  }
  const hit=furnitureCollider(s.furniture,[h]),world=createEstateWorld();
  assert.equal(s.furniture.items.length,h.fixedLayout?77:63);
  assert.ok(s.furniture.items.every(r=>!!r.moon?.enabled===!!(h.fixedLayout&&moonParts[r.modelId])));
  for(const r of s.furniture.items){
   assert.equal(placementError(r,h,s.furniture.items),'',r.modelId);
   for(const spot of furnitureSpots(s.furniture,[h],r.id)?.spots??[]){
    const {x,z,feet}=spot.entry;
    assert.ok(!hit(x,z,feet,feet+1.2,.18,r.id),r.modelId);
    const blocked=h.fixedLayout?world.blocksStructure(x,z,feet,feet+1.2,{radius:.18}):blocksHouse(furnitureLayout(h),h,x,z,feet,feet+1.2,()=>0,.18);
    assert.ok(!blocked,r.modelId);
   }
  }
  if(h.fixedLayout){
   const items=s.furniture.items.map(r=>{
    const {x,z,levelId}=r.placement;
    const room=court.rooms[+levelId].find(([name,...rect])=>contains(rect,x,z))?.[0]??'水中央茶室';
    return {...r,room,floor:+levelId,placement:{...r.placement,buildingId:'tingyu-preview'}};
   });
   assert.deepEqual(auditFurnishedEstate(items).issues,[]);
  }
 }
});
test('warehouse stock, material shortages and occupied placements are transactional',()=>{
 const state=decorState(),house=furnishingTarget(state,decorEstate.id);
 const chair={id:'favorite',modelId:'armchair',placement:null,materials:{fabric:{color:'#202020'}},interaction:{on:false}};
 state.furniture.items.push(chair);
 const items=villaRooms(house,0)[0][1];
 const {cost,missing}=roomBill(state.furniture,items);
 assert.equal(missing.armchair,1);
 assert.throws(()=>arrangeVillaRoom({...state,inventory:{}},house,0,0),/材料不足/);
 const {stocked,next}=arrangeVillaRoom(state,house,0,0);
 assert.ok(stocked.furniture.items.every(r=>!r.placement));
 assert.ok(next.furniture.items[0].placement);assert.equal(next.furniture.items[0].materials,chair.materials);
 assert.equal(chair.placement,null);
 for(const [key,n] of Object.entries(cost))assert.equal(next.inventory[key],state.inventory[key]-n);
 const saved=JSON.stringify(next);
 assert.throws(()=>arrangeVillaRoom(next,house,0,0),/已有一件家具/);
 assert.equal(JSON.stringify(next),saved);
});
test('saved estate furniture rotates with its house and survives ordinary building edits',()=>{
 const state=decorState();state.estates=[{...decorEstate,x:16,z:-30,y:4,angle:Math.PI/2}];
 const h=furnishingTarget(state,decorEstate.id);
 const {next}=arrangeVillaRoom(state,h,1,0);
 const loaded=readIsland({island:JSON.parse(JSON.stringify(next))});
 const sites=furnitureSites(loaded.buildings,loaded.estates);
 const bed=loaded.furniture.items[0],p=bed.placement,[x,z]=worldPoint(h,p.x,p.z);
 assert.equal(loaded.buildings.length,0);assert.equal(sites.length,1);
 assert.ok(furnitureCollider(loaded.furniture,sites)(x,z,h.y+p.y,h.y+p.y+1.2));
 const details=furnitureSpots(loaded.furniture,sites,bed.id);
 assert.equal(details.spots[0].entry.feet,h.y+court.floorY[1]);
 assert.equal(reconcileFurniture({...loaded,buildings:[]},loaded).furniture,loaded.furniture);
 assert.ok(planEstateRemoval(loaded,h.id).furniture.items.every(r=>!r.placement));
});
test('watercourt walls, windows, atrium, pool and curved stair have independent placement rules',()=>{
 const h=estateFurnitureHouse(decorEstate),layout=furnitureLayout(h),slot=layout.levels[0];
 const check=(modelId,p)=>placementError({id:'new',modelId,placement:{buildingId:h.id,levelId:'0',angle:0,y:slot.y,...p}},h,[]);
 assert.match(check('armchair',{x:5,z:24}),/楼板/);
 assert.match(check('armchair',{x:court.stair.cx,z:court.stair.cz}),/楼梯/);
 assert.match(check('armchair',{x:0,z:12}),/楼板|门口/);
 assert.equal(ceilingHeight(layout,slot,furnitureCatalog['ceiling-lamp'],{x:0,z:10,angle:0}),null);
 for(const model of ['frame','curtains']){
  const spec=furnitureCatalog[model];
  assert.ok(wallFaces(slot,{windows:spec.placement==='window'}).some(f=>!check(model,wallPlacement(f,spec,slot,0,1.2))));
 }
});

import {createMoon} from './moon-model.mjs';
import {moonParts} from './moon-style.mjs';
test('Moon furniture uses finite geometry and independent finish channels',()=>{
 for(const [id,parts] of Object.entries(moonParts)){
  const model=createMoon(furnitureCatalog[id]),seen=new Set();
  model.traverse(o=>{
   if(!o.isMesh)return;
   seen.add(o.material.name);
   for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite),id);
   o.geometry.dispose();o.material.dispose();
  });
  assert.deepEqual(seen,new Set(parts),id);
 }
});
test('Moon palette survives save and ignores unknown or malformed finishes',()=>{
 const s=decorState(),h=estateFurnitureHouse(decorEstate);
 const {next}=arrangeVillaRoom(s,h,0,0);
 const row=next.furniture.items.find(r=>r.moon?.enabled);
 assert.ok(row);
 Object.assign(row.moon,{wood:'#ade0ef',fabric:'oops',other:'#123456'});
 const saved=readIsland({island:JSON.parse(JSON.stringify(next))}).furniture.items.find(r=>r.id===row.id);
 assert.deepEqual(saved.moon,{enabled:true,wood:'#ade0ef'});
});

import {itemSpec} from './furniture-state.mjs';
test('Moon sizes match rendered bounds without resizing the imported collection',()=>{
 for(const [modelId,axis,expected] of [['bench','y',.95],['sofa','x',2.2],['dining-chair','x',.48],['dining-table','y',.75],['desk','y',.73]]){
  const base=furnitureCatalog[modelId],spec=itemSpec({modelId,moon:{enabled:true}});
  assert.equal(spec[axis==='x'?'width':'height'],expected);
  assert.equal(itemSpec({modelId,moon:{enabled:false}}),base);
  const mesh=createMoon(base),size=new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size[axis]-expected)<.001,modelId);
  mesh.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
 }
});

test('Moon tea service saves independently and reserves only the higher surface',()=>{
 const h=estateFurnitureHouse(decorEstate),{next}=arrangeVillaRoom(decorState(),h,0,0);
 const table=next.furniture.items.find(r=>r.modelId==='coffee-table');
 assert.equal(table.moon.tea,true);
 const clear={...table,id:'clear',moon:{enabled:true,tea:false,china:'#aedebe'}};
 const saved=readFurniture({version:1,items:[table,clear]});
 assert.deepEqual(saved.items.map(r=>r.moon.tea),[true,false]);
 assert.equal(saved.items[1].moon.china,'#aedebe');
 const check=(host,x,z)=>placementError({id:'new',modelId:'portable-lantern',placement:{...host.placement,x,z,parentId:host.id}},h,[host]);
 assert.match(check(table,-.181,.027),/茶具/);
 assert.equal(check(table,.312,-.092),'');
 assert.equal(check(clear,-.181,.027),'');
 assert.ok(createMoon(furnitureCatalog['coffee-table']).getObjectByName('tea'));
 assert.equal(createMoon(furnitureCatalog['coffee-table'],false).getObjectByName('tea'),undefined);
 const quilt=createMoon(furnitureCatalog['double-bed']).getObjectByName('moonQuilt');
 assert.ok(quilt.children.length>=2);
});

test('pond galleries share four arches and keep the water side open',()=>{
 const model=createTingyu(),posts=[],matrix=new THREE.Matrix4(),scale=new THREE.Vector3();
 model.layers.garden.traverse(mesh=>{
  if(!mesh.isInstancedMesh||mesh.geometry.type!=='BoxGeometry')return;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);scale.setFromMatrixScale(matrix);
   const x=matrix.elements[12],z=matrix.elements[14];
   if(z>court.pool[1]&&z<court.pool[3]+1.8&&Math.abs(x)>=court.pool[2]&&scale.y>2&&scale.x<.3&&scale.z<.3)posts.push(x);
  }
 });
 assert.equal(posts.length,0);
 const walls=model.layers.garden.getObjectByName('pond-moon-walls');
 assert.equal(walls.count,4);
 const pose={id:'moon',architecture:estateType,revision:estateRevision,x:8,y:3,z:-2,angle:Math.PI/3};
 const estate=createPlacedEstate(pose);
 for(let i=0;i<walls.count;i++){
  walls.getMatrixAt(i,matrix);
  const x=matrix.elements[12],z=matrix.elements[14];
  const blocked=(dx,dz,head=1.65)=>estate.collision(...worldPoint(pose,x+dx,z+dz),3.035,3+head);
  for(const dx of [-.5,0,.5])assert.equal(blocked(dx,0),false);
  for(const dz of [-2.6,2.6])assert.equal(blocked(0,dz),true);
  assert.equal(blocked(0,1.55,2.7),true);
  assert.equal(blocked(0,1.55),false);
 }
 model.dispose();
});

import {moonSuite,arrangeMoonSuite} from './villa-rooms.mjs';
import {resolvedPlacement} from './furniture-state.mjs?v=38';
test('whole Moon suite reuses placed sets, preserves inventory on conflicts and survives reload',()=>{
 const h=estateFurnitureHouse(decorEstate),initial=decorState();
 const partial=arrangeVillaRoom(initial,h,0,0).next;
 const {pending,total}=moonSuite(partial.furniture,h);
 assert.equal(total,118);
 assert.equal(pending.length,total-partial.furniture.items.length);
 const before=JSON.stringify(partial);
 assert.throws(()=>arrangeMoonSuite({...partial,inventory:{}},h),/材料不足/);
 const {stocked,next}=arrangeMoonSuite(partial,h);
 assert.equal(JSON.stringify(partial),before);
 assert.equal(stocked.furniture.items.filter(r=>!r.placement).length,pending.length);
 assert.deepEqual(next.furniture.items.slice(0,partial.furniture.items.length),partial.furniture.items);
 const f=readFurniture(JSON.parse(JSON.stringify(next.furniture)));
 assert.equal(moonSuite(f,h).pending.length,0);
 assert.throws(()=>arrangeMoonSuite(next,h),/已布置完成/);
 const hit=furnitureCollider(f,[h]),world=createEstateWorld();
 const items=f.items.map(r=>{
  assert.equal(placementError(r,h,f.items),'',r.modelId);
  for(const {entry:{x,z,feet}} of furnitureSpots(f,[h],r.id)?.spots??[]){
   assert.ok(!hit(x,z,feet,feet+1.2,.18,r.id),r.modelId);
   assert.ok(!world.blocksStructure(x,z,feet,feet+1.2,{radius:.18}),r.modelId);
  }
  const p=resolvedPlacement(r,f.items),floor=+p.levelId;
  const room=court.rooms[floor].find(([name,...rect])=>contains(rect,p.x,p.z))?.[0]??'水中央茶室';
  return {...r,room,floor,placement:{...p,buildingId:'tingyu-preview'}};
 });
 assert.deepEqual(auditFurnishedEstate(items).issues,[]);
 const clash=structuredClone(partial);
 clash.furniture.items[0].placement.x+=.06;
 const saved=JSON.stringify(clash);
 assert.throws(()=>arrangeMoonSuite(clash,h),/未更改家具或材料/);
 assert.equal(JSON.stringify(clash),saved);
 const warehouse={...initial,furniture:{version:1,items:next.furniture.items.map(r=>({...r,placement:null}))}};
 assert.deepEqual(arrangeMoonSuite(warehouse,h).next.inventory,initial.inventory);
});

import {refreshMoonSuite} from './villa-rooms.mjs';
test('Moon companion set covers the entire court and upgrades only unchanged legacy placements',()=>{
 const h=estateFurnitureHouse(decorEstate),{next}=arrangeMoonSuite(decorState(),h);
 const f=readIsland({island:JSON.parse(JSON.stringify(next))}).furniture;
 assert.equal(f.items.length,118);
 assert.ok(f.items.every(r=>r.moon?.enabled&&moonParts[r.modelId]));
 assert.ok(f.items.some(r=>r.modelId==='piano'&&r.moon.alternate));
 const legacy=structuredClone(f);
 for(const row of legacy.items)if(['stove','sink','retro-fridge','piano','monstera','shower-unit','toilet'].includes(row.modelId))delete row.moon;
 const {count,next:updated}=refreshMoonSuite(legacy,h);
 assert.equal(count,19);
 assert.equal(refreshMoonSuite(updated,h).count,0);
 assert.deepEqual(updated.items.map(r=>r.placement),f.items.map(r=>r.placement));
 assert.ok(updated.items.every(r=>r.moon?.enabled));
 legacy.items.find(r=>r.modelId==='stove').materials={metal:{color:'#123456'}};
 legacy.items.find(r=>r.modelId==='sink').moon={enabled:false};
 legacy.items.find(r=>r.modelId==='piano').placement.x-=.5;
 assert.equal(refreshMoonSuite(legacy,h).count,16);
});
test('Moon instruments and screen variants keep independent geometry within the reserved footprint',()=>{
 for(const id of ['piano','bookcase']){
  const spec=furnitureCatalog[id],m=createMoon(spec,true,true),b=new THREE.Box3().setFromObject(m);
  assert.ok(b.min.x>=-spec.width/2-.001&&b.max.x<=spec.width/2+.001&&b.min.z>=-spec.depth/2-.001&&b.max.z<=spec.depth/2+.001);
  m.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
 }
});

import {teaBenches} from './tingyu-watercourt-plan.mjs';
test('open tea pavilion permits bridge access, protects the pond and exposes usable fixed seats',()=>{
 const e={...decorEstate,angle:Math.PI/3,y:3,x:13,z:-9,doors:{'tea:0':true}};
 const scene=new THREE.Scene(),runtime=createEstateScene(scene);
 runtime.sync([e]);runtime.setView(e.id,0);
 assert.equal(estateDoors().some(d=>d.id==='tea:0'),false);
 const feet=e.y+.32;
 for(const u of [-.85,0,.85])for(let v=19.75;v<=24;v+=.1){
  const p=worldPoint(e,u,v);
  assert.equal(runtime.collision(...p,feet,feet+1.2,.18),false);
  assert.equal(runtime.routeDoor(...p,feet,feet+1.2),null);
 }
 for(const r of teaBenches){
  const [x,z]=worldPoint(e,r.x,r.z);
  const hit=runtime.pick(new THREE.Raycaster(new THREE.Vector3(x,feet+1.8,z),new THREE.Vector3(0,-1,0)));
  assert.ok(hit?.benchId);
  assert.ok(runtime.collision(x,z,feet,feet+1.2,.18));
  assert.equal(runtime.collision(x,z,feet+1.45,feet+1.55,.09),false);
  const details=runtime.benchActivity(hit.benchId);
  for(const s of details.spots){
   assert.equal(runtime.collision(s.entry.x,s.entry.z,feet,feet+1.2,.18),false);
   assert.equal(runtime.collision(s.x,s.z,s.y+.025,s.y+.82,.18,false,hit.benchId),false);
   assert.ok(runtime.collision(s.x,s.z,feet,feet+1.2,.18,false,hit.benchId));
  }
 }
 runtime.dispose();
});

import {refitKitchen} from './villa-rooms.mjs';
import {createFurnitureView} from './furniture-view.mjs';
test('Moon kitchen refits only untouched legacy anchors and preserves child surfaces',()=>{
 const h=estateFurnitureHouse(decorEstate),{next}=arrangeMoonSuite(decorState(),h);
 const f=structuredClone(next.furniture);
 const ids=['retro-fridge','sink','kitchen-cabinet','stove'];
 const row=(f,id)=>f.items.find(r=>r.modelId===id);
 for(const [i,id] of ids.entries())Object.assign(row(f,id).placement,{x:-5.62+[0,1.12,2.08,3.04][i],z:-1.17});
 assert.equal(moonSuite(f,h).pending.length,0);
 const fitted=refitKitchen(f,h);
 assert.deepEqual(fitted,next.furniture);
 for(let i=1;i<4;i++){
  const a=row(fitted,ids[i-1]),b=row(fitted,ids[i]);
  const gap=b.placement.x-a.placement.x-(itemSpec(a).width+itemSpec(b).width)/2;
  assert.ok(gap>=0&&gap<.003);
  assert.ok(Math.abs(a.placement.z+itemSpec(a).depth/2-b.placement.z-itemSpec(b).depth/2)<.001);
 }
 row(f,'sink').placement.x+=.04;assert.equal(refitKitchen(f,h),null);
});
test('Moon repeated parts stay pickable across cutaway, recoloring and disposal',async()=>{
 const h=estateFurnitureHouse(decorEstate),{next}=arrangeMoonSuite(decorState(),h);
 const s=new THREE.Scene(),view=createFurnitureView(s,()=>{});
 const settle=async()=>{await new Promise(r=>setTimeout(r,0));s.updateMatrixWorld(true)};
 const f=next.furniture;view.sync(f,[h]);await settle();
 let tris=0,count=0;
 s.traverseVisible(o=>{if(o.isMesh){count++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1)}});
 assert.ok(tris<135000&&count<371);
 const target=f.items.find(r=>r.modelId==='dining-chair'),p=target.placement;
 const pick=()=>view.pick(new THREE.Raycaster(new THREE.Vector3(p.x,2,p.z),new THREE.Vector3(0,-1,0)),{buildingId:h.id,levelId:'0'});
 assert.equal(pick()?.row.id,target.id);
 view.cutaway({id:h.id,floor:0});await settle();assert.equal(pick()?.row.id,target.id);
 const updated={...target,moon:{...target.moon,wood:'#123456'}};
 view.sync({...f,items:f.items.map(r=>r===target?updated:r)},[h]);await settle();
 assert.equal(pick()?.row.moon.wood,'#123456');
 view.dispose();assert.equal(s.children.length,0);
});

import {createAmbience,readAmbience} from './ambience.mjs';
test('rain audio follows the visual forecast, independent volume, shelter and background state',async()=>{
 const previous={AudioContext:globalThis.AudioContext,document:globalThis.document,fetch:globalThis.fetch};
 const hits=[],sources=[],filters=[],levels=[];
 const param=()=>({value:0,setTargetAtTime(v){this.value=v}});
 const node=()=>({connect(other){return other},disconnect(){}});
 class Audio{
  currentTime=0;
  async resume(){}async suspend(){}async close(){}
  async decodeAudioData(){return {duration:10}}
  createBufferSource(){const s={...node(),start(){},stop(){this.stopped=true}};sources.push(s);return s}
  createBiquadFilter(){const f={...node(),frequency:param(),Q:param()};filters.push(f);return f}
  createGain(){const g={...node(),gain:param()};levels.push(g);return g}
 }
 const settle=()=>new Promise(r=>setTimeout(r,0));
 let a;
 try{
  globalThis.document={hidden:false,addEventListener(){}};
  globalThis.AudioContext=Audio;
  globalThis.fetch=async url=>{hits.push(url.pathname);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}};
  assert.equal(readAmbience({enabled:true}).volumes.rain,.38);
  const cfg={enabled:true,volumes:{rain:.5}};
  a=createAmbience({climate:()=>({raining:false}),terrain:{sample:()=>({shore:9})}},cfg);
  await a.start();assert.equal(hits.filter(x=>x.endsWith('/rain.mp3')).length,0);
  const p={x:0,z:0};a.update(p,{raining:true});await settle();
  const rain=sources.at(-1),gain=levels.at(-1).gain;
  assert.equal(rain.loop,true);assert.equal(gain.value,.5);
  for(let i=0;i<20;i++)a.update(p,{raining:true},()=>true);
  assert.equal(gain.value,.27);assert.equal(filters.at(-1).frequency.value,2700);
  a.update(p,{raining:false,recentRain:true});assert.equal(gain.value,0);
  a.update(p,{raining:true,snowing:true});assert.equal(gain.value,0);
  a.update(p,{raining:true});assert.equal(gain.value,.5);
  assert.equal(hits.filter(x=>x.endsWith('/rain.mp3')).length,1);
  a.apply({enabled:true,volumes:{rain:0}});assert.equal(gain.value,0);
  a.sleep(true);assert.equal(rain.stopped,true);
  a.sleep(false);a.apply(cfg);await settle();
  a.apply({enabled:false});assert.equal(levels.at(-1).gain.value,0);
  a.dispose();assert.ok(sources.every(s=>s.stopped));
 }finally{
  a?.dispose();
  for(const [key,value] of Object.entries(previous))if(value===undefined)delete globalThis[key];else globalThis[key]=value;
 }
});

import {craftFurniture} from './furniture-state.mjs';
test('inspection with empty inventory supports crafting, rooms and both whole villas without spending',()=>{
 const state={...decorState(),inventory:{}};
 assert.throws(()=>craftFurniture(state,'desk',1));
 assert.equal(craftFurniture(state,'desk',1,true).furniture.items.length,1);
 for(const house of [estateFurnitureHouse(decorEstate),{id:'modern',x:0,y:0,z:0,angle:0,plan:listPreviewPresets()[0].plan}]){
  assert.throws(()=>arrangeMoonSuite(state,house),/材料不足/);
  const room=arrangeVillaRoom(state,house,0,0,true).next;
  const {next}=arrangeMoonSuite(room,house,true);
  assert.equal(next.inventory,state.inventory);
  assert.equal(moonSuite(next.furniture,house).pending.length,0);
  assert.equal(state.furniture.items.length,0);
  if(!house.fixedLayout)assert.equal(next.furniture.items.length,63);
 }
});

import {refitCourt} from './villa-rooms.mjs';
test('old preset anchors can be tidied without moving a custom placement or duplicating stock',()=>{
 const h=estateFurnitureHouse(decorEstate),{next:{furniture:f}}=arrangeMoonSuite(decorState(),h);
 const chairs=f.items.filter(r=>r.modelId==='armchair'&&r.placement.z===24.8);
 assert.equal(chairs.length,2);
 chairs[0].placement.x=-2;
 chairs[1].placement.x=1.8;
 const next=refitCourt(f,h);
 assert.equal(next.items.find(r=>r.id===chairs[0].id).placement.x,-1.56);
 assert.equal(next.items.find(r=>r.id===chairs[1].id).placement.x,1.8);
 assert.equal(chairs[0].placement.x,-2);
 assert.equal(refitCourt(next,h),null);
 assert.equal(moonSuite(f,h).pending.length,1);
});
test('lower wall caps never coincide with upper floor finish',()=>{
 const m=createTingyu(),mat=new THREE.Matrix4();
 try{
  for(const mesh of m.layers.lower.children)if(mesh.isInstancedMesh&&mesh.geometry.type==='BoxGeometry'){
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,mat);
    assert.ok(Math.abs(mat.elements[13]+mat.elements[5]/2-court.floorY[1])>.001);
   }
  }
 }finally{m.dispose()}
});
