import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sharedLife,changeSharedLife,furnitureLinks} from './phone-shared-furniture.mjs';
import {applyAction,parseDecision,memoryMaterials,roleContext} from './phone-couple-space.mjs';
import {memoryActions} from './phone-couple-memory-models.mjs';
import {furnitureCatalog} from './homestead/furniture-catalog.mjs';
const space={status:'active',diningLife:{fridge:[]}};
const stamp={actor:'user',time:'2026-12-28T12:00:00Z',day:'2026-12-28',id:'a'};
test('each home link uses a real catalog model and a shared room route',()=>{
 const routes=memoryActions.slice(0,2).flat().map(x=>x[1]);
 for(const [model,rows] of Object.entries(furnitureLinks)){
  assert.ok(furnitureCatalog[model],model);
  for(const [,route] of rows)assert.ok(routes.includes(route),route);
 }
});
test('watering is scoped, once per partner per date, no lost day, bounded recent history',()=>{
 const a={type:'plant-water'};
 const next=changeSharedLife(space,a,stamp);
 assert.equal(changeSharedLife(next,a,stamp),null);
 assert.equal(changeSharedLife({status:'pending'},a,stamp),null);
 assert.equal(sharedLife(space).plant.count,0);
 const result=applyAction(next,a,{...stamp,id:'partner'});
 assert.equal(sharedLife(result.space).plant.count,2);
 assert.equal(applyAction(result.space,a,stamp),null);
 assert.equal(result.space.activities[0].kind,'plant-water');
 assert.equal(result.space.diningLife,space.diningLife);
 let current=result.space;
 for(let i=1;i<=15;i++)current=changeSharedLife(current,a,{...stamp,day:'2027-01-'+String(i).padStart(2,'0')});
 assert.equal(sharedLife(current).plant.count,17);assert.equal(sharedLife(current).plant.visits.length,10);
});
test('adding a film does not imply watching it, and generated actions cannot delete the list',()=>{
 const action=parseDecision('{"action":{"type":"film-add","title":"春日","note":"一起看"}}').action;
 const next=applyAction(space,action,stamp).space;
 assert.equal(next.sharedLife.films[0].actor,'assistant');
 assert.match(memoryMaterials(next)[0].text,/待看/);
 assert.equal(applyAction(next,action,{...stamp,id:'b'}),null);
 assert.equal(parseDecision('{"action":{"type":"film-remove","id":"a"}}'),null);
 const seen=changeSharedLife(next,{type:'film-seen',id:'a'},stamp);
 assert.match(memoryMaterials(seen)[0].text,/已标记看过/);
 assert.equal(JSON.parse(roleContext(seen)).living.watchlist[0].seenAt,stamp.time);
 assert.equal(changeSharedLife(seen,{type:'film-remove',id:'a'},stamp).sharedLife.films.length,0);
});
test('only the selected active role and mask can write through the home panel',async()=>{
 const core=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
 const source=core.slice(core.indexOf('async function beOpenSharedFurniture('),core.indexOf('function beDiningOpenHome(')).replace("await import('./phone-shared-furniture-ui.mjs?v=1')","ui");
 const a={id:'a'},b={id:'b'},owner={id:'m'},db={cards:[a,b,{id:'inactive'}],coupleSpaces:{a:space,b:space}};
 let bridge,mask=owner;
 const open=Function('ui','db','mask','uid','coupleDay','beSaveAppValue','coupleMealMutation','coupleState','pair','view',source+';return beOpenSharedFurniture')({openSharedFurniture:(_,args)=>{bridge=args}},db,()=>mask,()=>'',()=>stamp.day,async(o,k,v)=>o[k]=v,fn=>fn(),c=>db.coupleSpaces[c.id],c=>c.id,'homestead');
 await open({isConnected:true},owner,'plant');
 assert.deepEqual(bridge.roles,[a,b]);
 await bridge.commit(a,s=>changeSharedLife(s,{type:'plant-water'},stamp));
 assert.equal(db.coupleSpaces.a.sharedLife.plant.count,1);
 assert.equal(db.coupleSpaces.b,space);
 mask={id:'other'};
 await assert.rejects(bridge.commit(b,s=>s),/切换/);
});

test('living room voicemail stores only distinct messages for the active pair',()=>{
 const a=parseDecision('{"action":{"type":"voice-note","content":" 给你留句话 "}}').action;
 const result=applyAction(space,a,stamp);
 assert.equal(result.space.voiceNotes[0].content,'给你留句话');
 assert.equal(result.space.activities.at(-1).recordId,stamp.id);
 assert.equal(applyAction(result.space,a,{...stamp,id:'b'}),null);
 assert.equal(applyAction({...space,status:'inactive'},a,stamp),null);
 assert.equal(applyAction(space,{type:'voice-note',content:' '},stamp),null);
 assert.equal(space.voiceNotes,undefined);
 assert.ok(memoryActions[0].some(([,route])=>route==='voicemail'));
 assert.ok(!memoryActions[0].some(([,route])=>route==='call'));
});
