// Local-only QA fixture. Loaded by tools/nature/preview.html?formal&fixture;
// NEVER used by the real home or a player save.
import {prepareIslandHome} from '../../be-preview/homestead/island-migration.mjs';
import {createWorld} from '../../be-preview/homestead/world.mjs';
import {newPlan,cellKey,constructionCost} from '../../be-preview/homestead/build-plan.mjs';
import {listBuildingPresets} from '../../be-preview/homestead/build-presets.mjs';
import {planConstruction} from '../../be-preview/homestead/build-site.mjs';
import {planRoomFurnishing} from '../../be-preview/homestead/furniture-state.mjs';
import {commitOutdoor} from '../../be-preview/homestead/outdoor-site.mjs';
export function formalFixture(presetId){
 let state=prepareIslandHome(null,'low').home.island,world=createWorld(state);
 const clear=(x,z,r)=>{for(const o of world.objects.values())if(Math.hypot(o.x-x,o.z-z)<r)state.objects[o.id]={removed:true};world.setEdits(state.objects)};
 const plan=newPlan(),l=plan.levels[0];l.cells={};for(let x=0;x<3;x++)for(let z=0;z<3;z++)l.cells[cellKey(x,z)]='';l.walls={'h:1,3':{type:'door'}};
 const dry=(listBuildingPresets({includeRetired:true}).find(p=>p.id===presetId)??listBuildingPresets({includeRetired:true}).find(p=>p.id==='jiangnan-courtyard')).plan;
 state.inventory=Object.fromEntries([...new Set([...Object.keys(constructionCost(plan)),...Object.keys(constructionCost(dry)),'plank','branch','stone'])].map(k=>[k,9999]));
 clear(18,18,20);state=planConstruction(state,world,plan,{x:16,z:15.6,angle:0,foundation:'stilts'},{id:'lake-house',clearPlants:true}).state;
 clear(43,27,18);state=planConstruction(state,world,dry,{x:38,z:21,angle:0,foundation:'solid'},{id:'dense-house',clearPlants:true}).state;
 const house=state.buildings.find(h=>h.id==='dense-house'),items=[['double-bed',.5,.3,0],['nightstand',.18,.19,0],['nightstand',.82,.19,0],['wardrobe',.5,.88,0]];
 try{state.furniture=planRoomFurnishing({version:1,items:items.map(([modelId],i)=>({id:'fixture-'+i,modelId,placement:null,materials:{},interaction:{on:false}}))},house,house.plan.levels[0].id,{items});}catch{state.furniture=planRoomFurnishing({version:1,items:[{id:'fixture-seat',modelId:'sofa',placement:null,materials:{},interaction:{on:false}}]},house,house.plan.levels[0].id,{items:[['sofa',.5,.5,0]]})}
 clear(-6,-44,11);const row={id:'bridge',kind:'archbridge',points:[{x:-2.119429999418672,z:-43.02985749985467},{x:-9.880570000581328,z:-44.97014250014533}],angle:0,width:1.3,arch:.65};
 state=commitOutdoor(world,state,row,{bill:false}).state;
 return state;
}
