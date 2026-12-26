import test from 'node:test';import assert from 'node:assert/strict';import {listBuildingPresets,auditPresetAccess} from './build-presets.mjs';import {describePlan,readPlan,edgeCells} from './build-plan.mjs';
test('grand courtyard is two levels with continuous indoor wings and accessible private suites',()=>{const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(readPlan(JSON.parse(JSON.stringify(p.plan)))),s=d.levels[0],u=d.levels[1];assert.equal(d.levels.length,2);assert.ok(d.levels.every(v=>v.level.height===4.2));assert.equal(Object.keys(s.level.decks).length,42);assert.ok(s.level.rooms);assert.ok(u.holes.has('6,2'));assert.ok(!Object.hasOwn(u.level.cells,'3,8'));for(const edge of ['v:4,1','v:11,1'])assert.ok(!s.walls.has(edge));assert.deepEqual(d.errors,[]);assert.deepEqual(auditPresetAccess(d),[]);});

import {stairAt} from './build-metric.mjs';
import {blocksHouse,surfaceCandidates} from './build-space.mjs';
import {walkingContact} from './walk-contact.mjs';
test('grand court stair can be walked continuously in both directions with full body collision',()=>{
 const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan),slot=d.levels[0],stair=slot.walks[0],q=stairAt(d.metric,stair);
 const pose={x:0,y:1,z:0,angle:0},terrain={sample:()=>({y:0,shore:1,slope:0,waterLevel:null})};
 const world={terrain,blocksWalking:()=>false,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksStructure:(x,z,feet,head,options)=>blocksHouse(d,pose,x,z,feet,head,()=>-Math.PI/2,options.radius)};
 for(const dir of [1,-1]){
  let feet=pose.y+(dir===1?slot.y:d.levels[1].y);
  for(let i=0;i<=Math.ceil((q.run+.6)/.025);i++){
   const t=Math.min(q.run+.3,-.3+i*.025),along=dir===1?t:q.run-t;
   const x=q.x+stair.dx*along,z=q.z+stair.dz*along;
   const c=walkingContact(world,x,z,feet,{height:1.7,radius:.24});
   assert.ok(c,'blocked at '+along+' direction '+dir+' feet '+feet);
   feet=c.feet;
  }
  assert.ok(Math.abs(feet-(pose.y+(dir===1?d.levels[1].y:slot.y)))<.04);
 }
});

import {blocksGrandCourtGate,doorHinge} from './build-space.mjs';
test('paired courtyard gate blocks the centre when closed and clears it when opened inward',()=>{
 const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan),slot=d.levels[0],edge='h:7,12',wall=slot.walls.get(edge),h=doorHinge(edge,slot.level.height,wall,d.metric),cx=h.x+h.span/2;
 assert.ok(blocksGrandCourtGate(edge,slot.level.height,0,cx,h.z,.24,wall,d.metric));
 for(let z=h.z-1.1;z<=h.z+1.1;z+=.025)assert.equal(blocksGrandCourtGate(edge,slot.level.height,-Math.PI/2,cx,z,.24,wall,d.metric),false);
 assert.ok(blocksGrandCourtGate(edge,slot.level.height,-Math.PI/2,h.x,h.z-h.span/4,.24,wall,d.metric));
 assert.ok(blocksGrandCourtGate(edge,slot.level.height,-Math.PI/2,h.x+h.span,h.z-h.span/4,.24,wall,d.metric));
});

import {rectAt} from './build-metric.mjs';
test('replanned grand court has a recessed upper footprint and walkable atrium gallery on all four sides',()=>{
 const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan),u=d.levels[1];
 assert.equal(Object.keys(u.level.cells).length,55);
 for(const key of ['5,2','5,3','9,2','9,3','6,1','7,1','8,1','6,4','7,4','8,4']){
  assert.ok(Object.hasOwn(u.level.cells,key)&&!u.holes.has(key),'missing gallery floor '+key);
 }
 for(const key of ['6,2','7,2','8,2','6,3','7,3','8,3'])for(const edge of [
  'h:'+key,'v:'+key,'h:'+key.split(',').map((v,i)=>Number(v)+(i===1?1:0)).join(','),'v:'+key.split(',').map((v,i)=>Number(v)+(i===0?1:0)).join(',')
 ])assert.ok(!u.walls.has(edge),'wall adjacent to atrium '+edge);
 assert.equal(d.levels[0].walks[0].enter,'5,0');
 assert.equal(d.levels[0].walks[0].exit,'10,0');
});
test('replanned indoor room labels are reachable through actual walking contact from both floor landings',()=>{
 const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan);
 const pose={x:0,y:1,z:0,angle:0},terrain={sample:()=>({y:0,shore:1,slope:0,waterLevel:null})};
 const world={terrain,blocksWalking:()=>false,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksStructure:(x,z,feet,head,options)=>blocksHouse(d,pose,x,z,feet,head,()=>-Math.PI/2,options.radius)};
 for(const [i,slot] of d.levels.entries()){
  const start=i===0?'7,5':'10,0',feet=pose.y+slot.y;
  const blocked=new Set([...slot.holes,...slot.walks.flatMap(w=>w.cells)]);
  const allowed=k=>Object.hasOwn(slot.level.cells,k)&&!slot.level.decks[k]&&!blocked.has(k);
  const seen=new Set([start]),queue=[start];
  for(let j=0;j<queue.length;j++){
   const [x,z]=queue[j].split(',').map(Number),a=rectAt(d.metric,x,z);
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const k=(x+dx)+','+(z+dz);if(seen.has(k)||!allowed(k))continue;
    const b=rectAt(d.metric,x+dx,z+dz);let pass=true;
    for(let t=0;t<=10;t++){
     const c=walkingContact(world,a.x+(b.x-a.x)*t/10,a.z+(b.z-a.z)*t/10,feet,{height:1.7,radius:.24});
     if(!c||Math.abs(c.feet-feet)>.04){pass=false;break}
    }
    if(pass){seen.add(k);queue.push(k)}
   }
  }
  for(const [key,name] of Object.entries(slot.level.rooms))assert.ok(seen.has(key),'unreachable '+i+' '+name+' '+key);
 }
});

test('grand court outdoor route reaches the entrance hall, tea deck and moon gate without crossing water or garden obstacles',()=>{
 const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan);
 const pose={x:0,y:1,z:0,angle:0,foundation:'solid'},terrain={experimental:true,sample:()=>({y:.985,shore:5,wet:5,slope:0,waterLevel:null})};
 const world={terrain,blocksWalking:()=>false,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksStructure:(x,z,feet,head,options)=>blocksHouse(d,pose,x,z,feet,head,()=>-Math.PI/2,options.radius)};
 // Restrict search to the actual courtyard and a narrow exterior entry strip.
 const allowed=(x,z)=>x>=8&&x<=22&&z>=10&&z<=25&&(z<=24||Math.abs(x-15)<=.5);
 const start=[60,99],queue=[start],seen=new Set([start.join(',')]);
 const walk=(x,z)=>{const c=walkingContact(world,x,z,1,{height:1.7,radius:.24});return !!c&&Math.abs(c.feet-1)<.05};
 assert.ok(walk(start[0]/4,start[1]/4),'outside entry blocked');
 for(let j=0;j<queue.length;j++){
  const [a,b]=queue[j];
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const i=a+dx,k=b+dz,key=i+','+k,x=i/4,z=k/4;
   if(seen.has(key)||!allowed(x,z)||!walk(x,z)||!walk((a+i)/8,(b+k)/8))continue;
   seen.add(key);queue.push([i,k]);
  }
 }
 for(const [name,x,z] of [['main entrance',15,11],['tea deck',12.5,20],['moon gate south landing',21,21]])assert.ok(seen.has([x*4,z*4].join(',')),'unreachable '+name);
 // Traverse the real portal threshold in both directions, not merely reach its vicinity.
 for(const dir of [-1,1])for(let i=0;i<=80;i++){
  const z=20+dir*(-1+i*.025);
  assert.ok(walk(21,z),'moon gate contact blocked at '+z+' direction '+dir);
 }
});

import {legacyGrandCourtPlan} from './build-presets.mjs';
import {layoutSignature,upgradeOfficialPresets} from './preset-upgrade.mjs';
test('retired grand court is not offered for new builds and existing plans remain unchanged',()=>{
 const old=legacyGrandCourtPlan(),latest=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court').plan;
 const draft={...structuredClone(old),id:'draft',name:'我的住宅'},edited={...structuredClone(old),id:'edited'};
 edited.levels[0].cells['0,0']='marble';
 const house={id:'existing',plan:{...structuredClone(old),id:'existing-plan'},x:0,y:1,z:0,angle:0,doors:{},windows:{}};
 const furniture={items:[{id:'chair',placement:{buildingId:'existing',x:1,z:1,y:1}}]};
 const state={blueprints:[draft,edited],buildings:[house],furniture,houseUpgradeBackups:{}};
 // A furnished house must be excluded before the site or furniture solver is called.
 const result=upgradeOfficialPresets(state,null);
 assert.ok(!listBuildingPresets().some(p=>p.id==='jiangnan-grand-court'||p.id==='jiangnan-courtyard'));assert.equal(result.skipped,0);assert.equal(result.upgraded,0);assert.equal(result.changed,false);
 assert.equal(result.state.buildings[0],house);assert.equal(result.state.furniture,furniture);
 assert.equal(layoutSignature(result.state.blueprints[0]),layoutSignature(old));
 assert.equal(result.state.blueprints[0].id,'draft');assert.equal(result.state.blueprints[0].name,'我的住宅');
 assert.equal(result.state.blueprints[1],edited);
 assert.equal(layoutSignature(state.blueprints[0]),layoutSignature(old));
});

import {characterPath} from './character-path.mjs';
test('autonomous grand court navigation uses production A star to reach representative rooms and change floors',()=>{
 const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan);
 const pose={x:0,y:1,z:0,angle:0,foundation:'solid'},terrain={experimental:true,sample:()=>({y:.985,shore:5,wet:5,slope:0,waterLevel:null})};
 const world={terrain,blocksWalking:()=>false,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksStructure:(x,z,feet,head,options)=>blocksHouse(d,pose,x,z,feet,head,()=>-Math.PI/2,options.radius)};
 const point=(i,key)=>{const [x,z]=key.split(',').map(Number),r=rectAt(d.metric,x,z);return {x:r.x,z:r.z,feet:pose.y+d.levels[i].y}};
 const options={step:.20,maxNodes:8000,height:1.7,radius:.24};
 for(const [name,start,target] of [
  ['entrance to living room',point(0,'7,5'),point(0,'7,3')],
  ['living room to east hall',point(0,'7,3'),point(0,'11,5')],
  ['stair up',point(0,d.levels[0].walks[0].enter),point(1,d.levels[0].walks[0].exit)],
  ['stair down',point(1,d.levels[0].walks[0].exit),point(0,d.levels[0].walks[0].enter)],
  ['gallery to shared bathroom',point(1,'10,4'),point(1,'11,4')],
  ['outside gate to entrance',{x:15,z:24.75,feet:1},point(0,'7,5')]
 ]){
  const path=characterPath(world,start,target,options);
  assert.ok(path?.length,name+' path missing within actual furniture-action search budget');
  const end=path.at(-1);
  assert.ok(Math.hypot(end.x-target.x,end.z-target.z)<.01&&Math.abs(end.feet-target.feet)<.04,name+' wrong destination');
 }
});

test('closed doors remain physical obstacles but autonomous planning may plan a route through an openable gate',()=>{
 const p=listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-grand-court'),d=describePlan(p.plan);
 const pose={x:0,y:1,z:0,angle:0,foundation:'solid'},terrain={experimental:true,sample:()=>({y:.985,shore:5,wet:5,slope:0,waterLevel:null})};
 const world={terrain,blocksWalking:()=>false,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksStructure:(x,z,feet,head,options)=>blocksHouse(d,pose,x,z,feet,head,()=>options.routeDoors?-Math.PI/2:0,options.radius)};
 const start={x:15,z:24.75,feet:1},target={x:15,z:23,feet:1},dimensions={height:1.7,radius:.24};
 assert.equal(walkingContact(world,15,24,1,dimensions),null);
 assert.ok(walkingContact(world,15,24,1,{...dimensions,routeDoors:true}));
 const path=characterPath(world,start,target,{...dimensions,routeDoors:true,maxNodes:8000,step:.20});
 assert.ok(path?.length);
 assert.ok(Math.hypot(path.at(-1).x-target.x,path.at(-1).z-target.z)<.01);
 assert.equal(walkingContact(world,15,24,1,dimensions),null,'planning alone must not mutate physical door state');
});
