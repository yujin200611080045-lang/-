import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectionPresets,inspectionState,inspectionEstateAt} from './house-inspection.mjs';
import {estateType,estateCenter,readEstatePlacement} from './tingyu-estate-site.mjs?v=2';
const terrain={exploreRadius:150,sample:()=>({y:5,shore:2,wet:1})};
test('fixed estate appears exactly once in inspection presets without a legacy grid plan',()=>{
 const list=inspectionPresets(),fixed=list.filter(p=>p.id===estateType);
 assert.equal(fixed.length,1);assert.equal(fixed[0].fixedEstate,true);assert.match(fixed[0].name,/听雨/);
 assert.ok(list.some(p=>p.plan&&!p.fixedEstate));
});
test('temporary fixed estate uses surveyed site, centers the view, preserves real save',()=>{
 const source={buildings:[{id:'saved'}],estates:[{id:'saved-estate'}],inventory:{stone:3},furniture:{items:[{id:'saved-chair'}]},outdoor:{farm:{plants:{a:1}}}};
 const {estate,focus}=inspectionEstateAt(terrain,{x:0,z:0});
 assert.ok(readEstatePlacement(estate));assert.equal(estate.x+estateCenter[0],0);assert.equal(estate.z+estateCenter[1],0);assert.ok(focus.distance>=70);
 const temp=inspectionState(source,null,estate);assert.deepEqual(temp.estates,[estate]);assert.deepEqual(temp.buildings,[]);assert.deepEqual(temp.furniture.items,[]);assert.equal(temp.inventory.stone,3);
 assert.equal(source.estates[0].id,'saved-estate');assert.equal(source.furniture.items.length,1);
 const old=inspectionState(temp,{id:'old'});assert.deepEqual(old.estates,[]);assert.equal(old.buildings[0].id,'old');
});
test('temporary inspection adapts to water and steep terrain, rejecting only invalid coordinates',()=>{
 const wet=inspectionEstateAt({...terrain,sample:()=>({y:0,shore:0,wet:0,waterLevel:4})},{x:0,z:0});
 assert.equal(wet.temporaryPlatform,true);assert.ok(wet.estate.y>4.65);
 const steep=inspectionEstateAt({...terrain,sample:(x,z)=>({y:10+x*.4,shore:5,wet:5})},{x:0,z:0});
 assert.equal(steep.temporaryPlatform,true);assert.ok(steep.estate.y>10);
 const edge=inspectionEstateAt(terrain,{x:999,z:999});assert.ok(Math.hypot(edge.focus.x,edge.focus.z)<150);
 assert.throws(()=>inspectionEstateAt(terrain,{x:NaN,z:0}),/镜头位置/);
});

import {listBuildingPresets,auditPresetAccess,copyBuildingPreset} from './build-presets.mjs';
import {describePlan,readPlan,constructionCost} from './build-plan.mjs';
test('garden residences are distinct editable and inspectable plans with valid geometry and access after serialization',()=>{
 const ids=['engawa-garden-house','orangery-garden-house'];
 const available=listBuildingPresets(),inspection=inspectionPresets();
 for(const id of ids){
  const p=available.find(row=>row.id===id);
  assert.ok(p,id);assert.equal(p.rank,4);
  assert.ok(inspection.some(row=>row.id===id),id);
  assert.ok(p.area>=180&&p.area<=350,id+' area');
  const saved=readPlan(JSON.parse(JSON.stringify(copyBuildingPreset(p))));
  const layout=describePlan(saved);
  assert.deepEqual(layout.errors,[],id+' geometry');
  assert.deepEqual(auditPresetAccess(layout),[],id+' accessibility');
  assert.deepEqual(constructionCost(saved,null,layout),p.cost,id+' cost');
  assert.ok(Object.values(saved.levels[0].walls).filter(w=>w?.frame==='panoramic').length>=10);
 }
 const garden=available.find(row=>row.id===ids[0]).plan.levels[0];
 assert.ok(!Object.hasOwn(garden.cells,'4,5'),'courtyard must remain open ground');
 const orangery=available.find(row=>row.id===ids[1]).plan.levels[0];
 assert.equal(orangery.roof.type,'shed');
 assert.ok(Object.values(orangery.rooms).includes('观景花厅'));
});

test('coastal and French villas have distinct two-storey plans, accessible stairs and supported upper decks',()=>{
 const ids=['coastal-terrace-villa','french-garden-manor'];
 const list=listBuildingPresets(),inspection=inspectionPresets();
 for(const id of ids){
  const p=list.find(row=>row.id===id);assert.ok(p,id);assert.equal(p.rank,5);
  assert.equal(p.plan.levels.length,2);assert.ok(p.area>400);assert.ok(inspection.some(row=>row.id===id));
  const plan=readPlan(JSON.parse(JSON.stringify(copyBuildingPreset(p)))),layout=describePlan(plan);
  assert.deepEqual(layout.errors,[],id+' structure');assert.deepEqual(auditPresetAccess(layout),[],id+' accessibility');
  assert.deepEqual(constructionCost(plan,null,layout),p.cost,id+' costs');
  assert.equal(layout.levels[0].walks.length,1);assert.equal(layout.levels[1].holes.size,layout.levels[0].walks[0].cells.length);
  assert.ok(plan.levels[0].height>=3.8);assert.ok(plan.levels[1].height>=3.5);
 }
 const coastal=list.find(row=>row.id===ids[0]),[base,upper]=coastal.plan.levels;
 assert.equal(Object.keys(upper.decks).length,18);
 assert.ok(Object.keys(upper.decks).every(k=>Object.hasOwn(base.cells,k)));
 assert.equal(upper.walls['h:5,3'].type,'door');
 assert.ok(coastal.layout.levels[1].rails.size>0);
 assert.ok(Object.keys(upper.decks).every(k=>!coastal.layout.levels[1].roof.has(k)));
 const manor=list.find(row=>row.id===ids[1]);
 assert.equal(manor.plan.levels[1].roof.type,'mansard');
 for(const name of ['主卧套间','主衣帽间','主卫','次卧套间','次衣帽间','次卫','第三卧室'])assert.ok(Object.values(manor.plan.levels[1].rooms).includes(name),name);
});
