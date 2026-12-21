import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newPlan,describePlan,readPlan,openingDimensions} from './build-plan.mjs?v=8';
import {outlineCells,applyOutline,partitionRoom,layoutWarnings} from './build-outline.mjs';
const points=(...p)=>p.map(([x,z])=>({x,z}));
test('L-shaped orthogonal footprint compiles exactly, diagonals rejected',()=>{
 const cells=outlineCells(points([0,0],[5,0],[5,2],[3,2],[3,4],[0,4]));
 assert.equal(cells.length,16);assert(!cells.includes('4,3'));
 assert.throws(()=>outlineCells(points([0,0],[4,0],[3,3],[0,3])));
});
test('partition creates real walls and usable interior door, retains on reload',()=>{
 let plan=applyOutline(newPlan(),0,points([0,0],[6,0],[6,4],[0,4]));
 plan.levels[0].walls['h:4,0']={type:'door',material:'',frame:''};
 plan=partitionRoom(plan,0,{x:0,z:0},{x:2,z:3},'卧室');
 const layout=describePlan(readPlan(plan));
 assert.equal(layout.levels[0].rooms.length,2);
 assert.equal(layout.levels[0].rooms.find(r=>r.name==='卧室').cells.length,12);
 assert.equal(layoutWarnings(layout).unreachable.get(0).size,0);
 assert.deepEqual(layout.errors,[]);
});
test('sealed room highlighted by reachability check',()=>{
 let plan=applyOutline(newPlan(),0,points([0,0],[6,0],[6,4],[0,4]));
 plan.levels[0].walls['h:4,0']={type:'door',material:'',frame:''};
 plan=partitionRoom(plan,0,{x:0,z:0},{x:2,z:3},'卧室');
 for(const [k,w] of Object.entries(plan.levels[0].walls))if(w?.type==='door'&&k!=='h:4,0')w.type='wall';
 assert.equal(layoutWarnings(describePlan(plan)).unreachable.get(0).size,12);
});

import {doorHinge} from './build-space.mjs';
import {changeGrid} from './build-edit-model.mjs';
test('custom door width and height persist and determine hinge geometry',()=>{
 let p=applyOutline(newPlan(),0,points([0,0],[4,0],[4,4],[0,4]));
 p=changeGrid(p,0,'door',{x:1.5,z:0},{x:1.5,z:0},{frame:'plain',width:1.4,openingHeight:2.5});
 const l=readPlan(p).levels[0],w=l.walls['h:1,0'];
 assert.equal(w.width,1.4);assert.equal(w.openingHeight,2.5);
 assert.equal(openingDimensions(w,l.height).top,2.5);
 assert(Math.abs(doorHinge('h:1,0',l.height,w).span-1.296)<1e-8);
});

import {roomSpaceReport,boundaryRuns} from './build-spatial-audit.mjs';
test('net clearance considers walls and columns rather than gross room area',()=>{
 let p=applyOutline(newPlan(),0,points([0,0],[3,0],[3,3],[0,3]));
 let slot=describePlan(p).levels[0];
 assert(roomSpaceReport(slot,slot.rooms[0]).pair);assert(roomSpaceReport(slot,slot.rooms[0]).bed);
 assert.equal(boundaryRuns(slot).length,4);assert(boundaryRuns(slot).every(r=>Math.abs(r.length-4.95)<1e-8));
 p=applyOutline(newPlan(),0,points([0,0],[1,0],[1,1],[0,1]));p.levels[0].columns['0,0']='pine';slot=describePlan(p).levels[0];assert.equal(roomSpaceReport(slot,slot.rooms[0]).pair,null);
});

import {axisAt,axisIndex,edgeAt,cellAt} from './build-metric.mjs';
import {houseBounds,blocksHouse} from './build-space.mjs';
test('custom axis widths survive save and move collision boundaries',()=>{
 let p=applyOutline(newPlan(),0,points([0,0],[3,0],[3,2],[0,2]));
 p.metric={x:{0:2.4,1:1.1},z:{0:2.0}};
 p=readPlan(p);const d=describePlan(p),room=d.levels[0].rooms[0];
 assert(Math.abs(room.width-5.15)<1e-8);assert(Math.abs(room.depth-3.65)<1e-8);
 assert.equal(cellAt(p.metric,2.6,1),'1,0');assert(Math.abs(axisIndex(p.metric,'x',axisAt(p.metric,'x',1.5))-1.5)<1e-8);
 assert.equal(edgeAt(p.metric,'h:0,0').length,2.4);
 assert(Math.abs(houseBounds(d).center[0]-2.575)<1e-8);
 assert(blocksHouse(d,{x:0,y:0,z:0},5.15,1,0,1.7,()=>0));
});

import {roofProfile} from './build-roof-profile.mjs';
test('roof ridge follows physical long axis, shared height profile',()=>{
 const spec={type:'gable',pitch:30},metric={x:{0:3,1:3},z:{0:2}};
 const p=roofProfile({x:0,z:0,w:2,d:1,spec},metric);
 assert(p.rotate);assert(Math.abs(p.rise-Math.tan(Math.PI/6))<1e-8);
 assert(Math.abs(p.heightAt(3,1)-p.rise)<1e-8);assert.equal(p.heightAt(3,0),0);
 const q=roofProfile({x:0,z:0,w:1,d:2,spec},{});assert(!q.rotate);
});

import {wallCourses} from './build-wall-profile.mjs';
test('material geometry is deterministic and fits panel bounds',()=>{
 for(const mat of ['log','pine','twig','thatch','fieldstone','masonry']){
  const p=wallCourses(mat,2.4,2.7,.132);assert(p.length>1);assert.deepEqual(p,wallCourses(mat,2.4,2.7,.132));
  for(const a of p){assert(a.w>0&&a.h>0&&a.d>0);assert(Math.abs(a.x)+a.w/2<=1.2+1e-8);assert(Math.abs(a.y)+a.h/2<=1.35+1e-8);assert(a.d<=.132+1e-8)}
 }
 assert.equal(wallCourses('marble',2,2,.132),null);
 assert(wallCourses('log',2,2,.132).every(p=>p.shape==='roundCourse'));
});

import {floorFinish,foundationCourses,roofBattens} from './build-surface-profile.mjs';
test('material surface detail is deterministic, bounded and sparse',()=>{
 for(const mat of ['pine','twig','thatch','fieldstone','masonry']){
  const p=floorFinish(mat,2.4,1.1);assert(p.length>1&&p.length<200);assert.deepEqual(p,floorFinish(mat,2.4,1.1));
  for(const a of p){assert(a.w>0&&a.d>0);assert(Math.abs(a.x)+a.w/2<=1.2+1e-8);assert(Math.abs(a.z)+a.d/2<=.55+1e-8)}
 }
 for(const a of foundationCourses(2.4,.7)){assert(Math.abs(a.x)+a.w/2<=1.2+1e-8);assert(Math.abs(a.y)+a.h/2<=.35+1e-8)}
 for(const a of roofBattens('thatch',3,4)){assert(Math.abs(a.x)+a.w/2<=1.5+1e-8);assert(a.d<=4)}
});

import {normalizeInteriorStyle,attachInteriorStyle,setInteriorMaterial} from './interior-style.mjs';
test('optional interior shader composes existing callbacks and restores natural mode',()=>{
 const m={isMeshStandardMaterial:true,userData:{},onBeforeCompile(s){s.fragmentShader='// prior\\n'+s.fragmentShader},customProgramCacheKey(){return 'old'}};
 attachInteriorStyle(m);setInteriorMaterial(m,'soft');const s={uniforms:{},fragmentShader:'#include <opaque_fragment>'};m.onBeforeCompile(s);
 assert(s.fragmentShader.includes('// prior'));assert(s.fragmentShader.includes('stylized'));assert.equal(s.uniforms.interiorSoft.value,1);
 setInteriorMaterial(m,'natural');assert.equal(s.uniforms.interiorSoft.value,0);assert.equal(normalizeInteriorStyle('other'),'natural');
});

import {orthographicBounds} from './interior-camera.mjs';
test('orthographic framing preserves target-plane scale and aspect',()=>{const b=orthographicBounds(10,39,2);assert(Math.abs(b.top-10*Math.tan(39*Math.PI/360))<1e-9);assert.equal(b.right,b.top*2);assert.equal(b.left,-b.right);assert.equal(b.bottom,-b.top)});

import {createDetailBudget} from './build-render-budget.mjs';
test('mobile and recovery omit costly decorative geometry without changing structural data',()=>{const b=createDetailBudget({mobile:true});assert.equal(b.remaining,0);assert(!b.take(1));const p=createDetailBudget({mobile:true,preview:true});assert(p.take(100,4));assert(!p.take(100,4));assert.equal(p.remaining,300);assert(!createDetailBudget({recovery:true}).take(1));});

test('metric conversion round trips legacy and custom axes including distant positions',()=>{
 for(const m of [undefined,{x:{},z:{}},{x:{'-18':.65,'-2':2.8,'0':4,'18':.7},z:{'-1':3}}])for(const axis of ['x','z'])for(const n of [-10000,-19,-18,-2,-1.5,-1,0,.4,1,18,19,10000]){const world=axisAt(m,axis,n);assert(Math.abs(axisIndex(m,axis,world)-n)<1e-7)}
});
