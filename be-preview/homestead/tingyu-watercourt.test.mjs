import test from 'node:test';
import assert from 'node:assert/strict';
import {court,planAudit,contains,stairPoint,stairSurfaceAt} from './tingyu-watercourt-plan.mjs';
import {createTingyu} from './tingyu-watercourt-model.mjs';

test('central pond, north-facing short bridge, balanced footprints',()=>{
 assert.deepEqual(planAudit().issues,[]);
 assert.equal(court.bridge[3]-court.bridge[1],2.25);
 assert.equal(court.bridge[3],court.tea[1]);
 assert.equal(court.tea[0],-court.tea[2]);
 const [west,main,east]=court.floors[0];
 assert.deepEqual(west,[-east[2],east[1],-east[0],east[3]]);
 assert.equal(main[0],-main[2]);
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
 assert.ok(!court.floors[1].some(r=>contains(r,0,8.5)));
 assert.ok(!court.floors[1].some(r=>contains(r,8,11)));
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
