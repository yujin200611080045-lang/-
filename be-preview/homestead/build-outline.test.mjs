import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newPlan,describePlan,readPlan} from './build-plan.mjs?v=6';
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
