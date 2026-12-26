import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listBuildingPresets,copyBuildingPreset,auditPresetAccess} from './build-presets.mjs';
import {readPlan,describePlan,constructionCost} from './build-plan.mjs';
import {materials,roofTypes,frameStyles} from './build-materials.mjs';
import {placementError,planRoomFurnishing} from './furniture-state.mjs';
const presets=listBuildingPresets().filter(x=>!x.legacy);
test('three distinct editable starter, cottage and storybook plans, with reachable rooms and valid costs',()=>{
 for(const [rank,min,max] of [[1,20,40],[2,50,100],[3,100,180]]){
  const tier=presets.filter(p=>p.rank===rank);assert(tier.length>=3);
  for(const p of tier){
   assert(p.area>=min&&p.area<=max,p.id);
   const copy=copyBuildingPreset(p),parsed=readPlan(JSON.parse(JSON.stringify(copy))),layout=describePlan(parsed);
   assert.notEqual(copy.id,p.plan.id);assert.deepEqual(layout.errors,[]);assert.deepEqual(auditPresetAccess(layout),[]);
   assert.deepEqual(constructionCost(parsed,null,layout),p.cost);
   const items=[{id:'seat',modelId:'sofa',placement:null}];
   let fitted;
   for(const level of parsed.levels)try{fitted=planRoomFurnishing({items},{id:'house',plan:parsed},level.id,{items:[['sofa',.5,.5,0]]});break}catch{}
   assert(fitted,p.id);assert.equal(placementError(fitted.items[0],{id:'house',plan:parsed},fitted.items),'');
  }
 }
});
test('CC0 CAD adaptation has two connected floors and retains the editable central hall plan',()=>{
 const p=presets.find(p=>p.id==='mediterranean-dxf');assert(p.area>=180&&p.area<=350);assert.equal(p.plan.levels.length,2);assert.deepEqual(auditPresetAccess(describePlan(readPlan(p.plan))),[]);
});
test('new component options persist in the normal plan format',()=>{
 assert.equal(materials.log.stock,'log');assert.equal(materials.masonry.stock,'brick');assert(!materials.masonry.locked);
 assert(roofTypes.hip&&roofTypes.mansard&&frameStyles.heritage&&frameStyles.timber);
 for(const p of presets)assert.deepEqual(readPlan(p.plan).levels.map(l=>[l.wall,l.frame,l.roof]),p.plan.levels.map(l=>[l.wall,l.frame,l.roof]));
});

test('modern canopy villa is an editable tall two-storey dwelling with panoramic glazing',()=>{const p=presets.find(p=>p.id==='modern-canopy-villa');assert.equal(p.rank,5);assert.equal(p.plan.levels.length,2);assert.equal(p.plan.levels[0].height,3.8);assert.equal(p.plan.levels[1].height,3.5);assert.ok(p.plan.levels.every(l=>l.roof.type==='flat'));const parsed=readPlan(JSON.parse(JSON.stringify(p.plan))),layout=describePlan(parsed);assert.deepEqual(layout.errors,[]);assert.deepEqual(auditPresetAccess(layout),[]);assert.ok(p.area>250);assert.ok(parsed.levels.flatMap(l=>Object.values(l.walls)).filter(w=>w.frame==='panoramic').length>=10);assert.ok(parsed.levels[0].walls['h:0,5'].mode==='slide');assert.deepEqual(constructionCost(parsed,null,layout),p.cost)});

import {villaCourtyardRows,villaCourtyardCost,planVillaCourtyard} from './villa-courtyard.mjs';
test('villa courtyard uses normal outdoor records and follows building rotation',()=>{const plan=presets.find(p=>p.id==='modern-canopy-villa').plan;const building={id:'villa',plan,x:0,z:0,angle:0};const rows=villaCourtyardRows(building);assert.equal(rows.length,12);assert.equal(rows.filter(r=>r.kind==='reflection-pool').length,1);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);const rotated=villaCourtyardRows({...building,x:30,z:40,angle:Math.PI/2});assert.ok(Math.abs(Math.hypot(rotated[0].points[0].x-30,rotated[0].points[0].z-40)-Math.hypot(-4,23))<1e-8);assert.ok(villaCourtyardCost(building).stone>26);assert.throws(()=>planVillaCourtyard({outdoor:{objects:[rows[0]]}},null,building),/已建造/)});

test('villa courtyard contains three independently placed tall trees',()=>{const plan=presets.find(p=>p.id==='modern-canopy-villa').plan;const rows=villaCourtyardRows({id:'villa',plan,x:0,z:0,angle:0});assert.equal(rows.filter(r=>r.kind==='villa-maple'||r.kind==='villa-pine').length,3)});

test('canopy villa stair opens directly into public living spaces and upper private rooms',()=>{const p=presets.find(p=>p.id==='modern-canopy-villa'),plan=readPlan(p.plan),layout=describePlan(plan);assert.deepEqual(layout.errors,[]);assert.deepEqual(auditPresetAccess(layout),[]);const [a,b]=plan.levels;assert.ok(!Object.values(a.rooms).includes('楼梯厅'));assert.ok(!Object.values(a.rooms).includes('门厅'));assert.ok(Object.values(a.rooms).includes('开放客餐厨'));for(const name of ['家庭厅','主卧','次卧','书房','卫浴'])assert.ok(Object.values(b.rooms).includes(name),name);assert.equal(a.stairs.length,1);assert.ok(!layout.levels[0].walls.has('h:2,2'));assert.ok(!layout.levels[0].walls.has('h:4,5'));assert.deepEqual(auditPresetAccess(describePlan(readPlan(copyBuildingPreset(p)))),[])});

import {listPreviewPresets} from './build-presets.mjs';
import {preservesPlacedFurniture,upgradeOfficialPresets,restoreHouseUpgrade} from './preset-upgrade.mjs';
test('older integrated villa compact entry upgrades in place and keeps basement, stairs and inventory',()=>{
 const p=listPreviewPresets()[0],plan=structuredClone(p.plan);
 for(let x=-2;x<10;x++){const k=x+',7';plan.levels[1].cells[k]='limestone';plan.levels[1].decks[k]='terrace'}
 const house={id:'legacy-villa',plan,x:2,y:10,z:4,angle:0};
 const state={blueprints:[],buildings:[house],inventory:{stone:10},furniture:{items:[]}};
 const result=upgradeOfficialPresets(state,{});
 assert.equal(result.upgraded,1);
 const updated=result.state.buildings[0];
 assert.deepEqual(updated.plan.levels[0],plan.levels[0]);
 assert.deepEqual(updated.plan.levels.map(l=>l.stairs),plan.levels.map(l=>l.stairs));
 assert.equal(updated.id,house.id);assert.equal(updated.y,house.y);
 assert.equal(Object.keys(updated.plan.levels[1].decks).length,3);
 assert.equal(result.state.inventory,state.inventory);
 assert.deepEqual(result.state.houseUpgradeBackups[house.id].house,house);
 assert.equal(upgradeOfficialPresets(result.state,{}).changed,false);
});
test('restoring a house keeps current inventory and prevents immediate repeat migration',()=>{
 const p=listPreviewPresets()[0],house={id:'restore-home',plan:structuredClone(p.plan),x:0,y:10,z:0,angle:0};
 const backup={house:structuredClone(house),furniture:[]};
 const state={blueprints:[],buildings:[house],inventory:{stone:10},furniture:{items:[]},houseUpgradeBackups:{'restore-home':backup}};
 const restored=restoreHouseUpgrade(state,{},house.id);
 assert.equal(restored.houseUpgradeBackups[house.id].restored,true);
 assert.equal(restored.inventory,state.inventory);
 assert.equal(restored.furniture,state.furniture);
 assert.equal(restored.buildings[0].id,house.id);
 assert.equal(upgradeOfficialPresets(restored,{}).changed,false);
 assert.throws(()=>restoreHouseUpgrade(restored,{},house.id));
});
test('automatic migration preserves an existing first-upgrade backup across no-op launches',()=>{
 const p=listPreviewPresets()[0],house={id:'old-home',plan:structuredClone(p.plan),x:0,y:10,z:0,angle:0};
 const backup={house:structuredClone(house),furniture:[],restored:true};
 const state={blueprints:[],buildings:[house],furniture:{items:[]},houseUpgradeBackups:{'old-home':backup}};
 const result=upgradeOfficialPresets(state,{});
 assert.equal(result.changed,false);
 assert.deepEqual(result.state.houseUpgradeBackups,state.houseUpgradeBackups);
 assert.deepEqual(result.state.buildings,state.buildings);
});
test('official house upgrade rejects returned or moved furniture, including surface decorations',()=>{
 const placement={buildingId:'home',levelId:'b1',x:2,y:-3.76,z:4,angle:0};
 const parent={id:'table',placement},child={id:'vase',placement:{...placement,parentId:'table'}};
 const before={furniture:{items:[parent,child]}};
 const state=items=>({furniture:{items}});
 assert.ok(preservesPlacedFurniture(before,structuredClone(before),'home'));
 assert.equal(preservesPlacedFurniture(before,state([parent,{...child,placement:null}]),'home'),false);
 assert.equal(preservesPlacedFurniture(before,state([{...parent,placement:{...placement,y:-3}},child]),'home'),false);
 assert.equal(preservesPlacedFurniture(before,state([{...parent,placement:{...placement,x:3}},child]),'home'),false);
 assert.equal(preservesPlacedFurniture(before,state([parent]),'home'),false);
});
test('all six legacy house blueprints and the Jiangnan and integrated villa candidates retain accessible layouts after save roundtrip',()=>{
 const houses=[...listBuildingPresets({includeRetired:true}).filter(p=>p.legacy||p.id==='jiangnan-courtyard'),...listPreviewPresets()];
 assert.equal(houses.filter(p=>p.legacy).length,6);
 for(const p of houses){
  const plan=readPlan(JSON.parse(JSON.stringify(copyBuildingPreset(p))));
  const layout=describePlan(plan);
  assert.deepEqual(layout.errors,[],p.id+' geometry');
  assert.deepEqual(auditPresetAccess(layout),[],p.id+' access');
  assert.equal(plan.levels.length,p.plan.levels.length,p.id+' levels');
  for(const [i,slot] of layout.levels.entries()){
   assert.equal(slot.walks.length,p.layout.levels[i].walks.length,p.id+' stairs');
   assert.equal(slot.walls.size,p.layout.levels[i].walls.size,p.id+' walls');
  }
 }
});
