import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareIslandHome,swapIsland,legacyMap,originalMap} from './island-migration.mjs';
import {readIsland,defaultSeed} from './state.mjs';
import {createWorld} from './world.mjs';
import {createOriginalTerrain} from './original-terrain.mjs';
import {planTerrainEdit,undoTerrainEdit} from './terrain-construction.mjs';
import {describePlan,newPlan,cellKey,constructionCost} from './build-plan.mjs';
import {placementReport,planConstruction} from './build-site.mjs';
import {blocksHouse,doorTarget,surfaceCandidates,entryProfile,entryStepsOf} from './build-space.mjs';
import {walkingContact} from './walk-contact.mjs';
import {outdoorReport,bridgeProfile,readOutdoor} from './outdoor-site.mjs';
import {worldPoint} from './build-transform.mjs';
const fresh=()=>prepareIslandHome(null,'low').home.island;
function cabin(){
 const plan=newPlan(),level=plan.levels[0];level.cells={};
 for(let x=0;x<3;x++)for(let z=0;z<3;z++)level.cells[cellKey(x,z)]='';
 level.walls={'h:1,3':{type:'door'}};
 return plan;
}
function clear(world,state,x,z,r=20){
 const edits={...state.objects};for(const o of world.objects.values())if(Math.hypot(x-o.x,z-o.z)<r)edits[o.id]={removed:true};
 world.setEdits(edits);return {...state,objects:edits};
}
test('fresh entry defaults to exact V137 island, saved old island is retained byte-for-byte and recoverable',()=>{
 const plan=cabin(),old={...readIsland(null),seed:98765,objects:{'tree:0:0':{removed:true}},inventory:{wood:12},blueprints:[plan],buildings:[{id:'old-house',plan,x:10,z:12,y:3,angle:0,doors:{},windows:{}}],futureUnknown:{a:1}};
 old.furniture={version:1,items:[{id:'f',modelId:'double-bed',placement:{buildingId:'old-house',levelId:plan.levels[0].id,x:1,y:0,z:1,angle:0},materials:{},interaction:{on:true}}]};
 old.outdoor={...old.outdoor,animals:[{id:'cat-1',kind:'cat',name:'猫猫',x:1,z:2,y:3,birth:10}]};
 const oldJSON=JSON.stringify(old),m=prepareIslandHome({name:'旧家',island:old});
 assert.equal(JSON.stringify(old),oldJSON);assert.equal(JSON.stringify(m.home.islandArchive[legacyMap]),oldJSON);
 assert.equal(m.home.island.map,originalMap);assert.equal(m.home.island.seed,defaultSeed);assert.equal(m.home.island.buildings.length,0);assert.equal(m.home.island.blueprints.length,1);
 assert.equal(m.home.island.furniture.items[0].placement,null);assert.equal(m.home.island.outdoor.animals[0].id,'cat-1');
 assert.equal(createWorld(fresh()).terrain.survey().waterArea,9093.90625);
 const after={...m.home,island:{...m.home.island,terrainEdits:[{x:46,z:29,radius:4,target:18}]}};
 const oldAgain=swapIsland(after,legacyMap),next=swapIsland(oldAgain,originalMap);
 assert.deepEqual(oldAgain.island,{...old,map:legacyMap});assert.deepEqual(next.island,after.island);assert.equal(prepareIslandHome(oldAgain).needsSave,false);
});
test('terrain edits persist through save/reload, preserve baseline land/water/vegetation IDs, and undo safely',()=>{
 let state=fresh(),world=createWorld(state),p={x:46,z:29,radius:4,mode:'raise',amount:.6};
 assert.throws(()=>planTerrainEdit(state,world,p),/开荒/);
 state=clear(world,state,p.x,p.z,12);
 const next=planTerrainEdit(state,world,p),restored=readIsland({island:JSON.parse(JSON.stringify(next))}),changed=createWorld(restored);
 assert.equal(next.terrainEdits.length,1);assert.ok(changed.terrain.sample(p.x,p.z).y-world.terrain.sample(p.x,p.z).y>.45);
 assert.equal(changed.terrain.survey().landArea,world.terrain.survey().landArea);assert.equal(changed.terrain.survey().waterArea,world.terrain.survey().waterArea);
 assert.deepEqual([...changed.objects.keys()],[...world.objects.keys()]);
 assert.deepEqual(undoTerrainEdit(restored,changed).terrainEdits,[]);
 assert.throws(()=>planTerrainEdit(state,world,{...p,x:-8,z:1}),/水系/);
 const obstructed={...restored,buildings:[{id:'placed',plan:cabin(),x:p.x,z:p.z,y:18,angle:0}]};
 assert.throws(()=>undoTerrainEdit(obstructed,changed),/建筑/);
 assert.throws(()=>planTerrainEdit({...state,outdoor:{...state.outdoor,objects:[{kind:'soil',points:[{x:p.x,z:p.z}],width:1,angle:0}]}},world,p),/农田/);
});
test('real V137 shallow lakes allow stilt cabin with dry stair access, not solid foundation or deep water',()=>{
 let state=fresh(),world=createWorld(state),plan=cabin(),description=describePlan(plan),pose={x:16,z:15.6,angle:0,foundation:'stilts'};
 state=clear(world,state,18,18,20);
 const report=placementReport(world,description,pose,[]);assert.deepEqual(report.errors,[]);
 assert(placementReport(world,description,{...pose,foundation:'solid'},[]).errors.some(e=>e.includes('水域')));
 assert(placementReport(world,description,{...pose,x:-8,z:1},[]).errors.length);
 const cost=constructionCost(plan);state={...state,inventory:Object.fromEntries(Object.keys(cost).map(k=>[k,9999]))};
 const {building,state:built}=planConstruction(state,world,plan,pose,{clearPlants:true,id:'lake-house'});assert.equal(building.foundation,'stilts');
 const level=description.levels[0],door=entryStepsOf(level.level,level.walls)[0],p=entryProfile(world.terrain,building,...door.center,...door.outward);
 assert(p.valid&&p.tread>=.24);const dry=worldPoint(building,door.center[0]+door.outward[0]*p.depth,door.center[1]+door.outward[1]*p.depth);
 assert.equal(world.terrain.sample(...dry).waterLevel,null);
 world.structureFloors=(x,z)=>surfaceCandidates(description,building,world.terrain,x,z,true);
 world.blocksStructure=(x,z,feet,head)=>blocksHouse(description,building,x,z,feet,head,()=>doorTarget({}));
 let feet=world.terrain.sample(...dry).y;
 for(let d=p.depth;d>=-.3;d-=.035){
  const [x,z]=worldPoint(building,door.center[0]+door.outward[0]*d,door.center[1]+door.outward[1]*d);
  const c=walkingContact(world,x,z,feet);assert(c,'stair blocked at '+d);feet=c.feet;
 }
 assert(Math.abs(feet-building.y)<.05);assert.equal(readIsland({island:built}).buildings[0].foundation,'stilts');
});
test('bridge validation samples real river elevation and retains its position in save',()=>{
 const state=fresh(),world=createWorld(state),row={id:'bridge',kind:'archbridge',points:[{x:-2.119429999418672,z:-43.02985749985467},{x:-9.880570000581328,z:-44.97014250014533}],angle:0,width:1.3,arch:.65};
 const probe={...world,nearby:()=>[]};
 assert.equal(outdoorReport(probe,state,row).error,'');const profile=bridgeProfile(world.terrain,row);
 for(let i=0;i<=20;i++){const t=i/20,x=row.points[0].x+(row.points[1].x-row.points[0].x)*t,z=row.points[0].z+(row.points[1].z-row.points[0].z)*t,w=world.terrain.waterAt(x,z);if(w)assert(profile.deck(t)>=w.level+.08)}
 assert.deepEqual(readOutdoor({objects:[row]}).objects[0].points,row.points);
});
