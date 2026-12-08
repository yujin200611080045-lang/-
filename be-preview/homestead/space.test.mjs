import assert from 'node:assert/strict';
import {listBuildingPresets} from './build-presets.mjs';
import {cellSize,readPlan} from './build-plan.mjs';
import {furnitureCatalog} from './furniture-catalog.mjs';
import {planRoomFurnishing,placementError} from './furniture-state.mjs';

const ranges={'forest-cabin':[40,50],'country-home':[80,100],'garden-cottage':[75,100],'storybook-house':[120,160],'woodland-loft':[100,140],'lakeside-villa':[200,280]};
const schemes=[
 [['double-bed',.5,.3,0],['nightstand',.18,.19,0],['nightstand',.82,.19,0],['wardrobe',.5,.88,0]],
 [['sofa',.5,.18,0],['coffee-table',.5,.59,0]]
];
for(const preset of listBuildingPresets()){
 const house={id:'house',plan:readPlan(preset.plan)};
 assert.deepEqual(preset.layout.errors,[]);
 const area=preset.layout.levels.reduce((n,l)=>n+Object.keys(l.level.cells).length-l.holes.size,0)*cellSize**2;
 const [min,max]=ranges[preset.id];assert(area>=min&&area<=max);
 for(const items of schemes){
  const f={items:items.map(([modelId],i)=>({id:String(i),modelId,placement:null}))};
  let fitted;
  for(const level of house.plan.levels){
   try{fitted=planRoomFurnishing(f,house,level.id,{items});break}catch{}
  }
  assert(fitted,preset.id+' '+items[0][0]);
  for(const row of fitted.items)assert.equal(placementError(row,house,fitted.items),'');
 }
 console.log(preset.id,area.toFixed(2),'m²: layout and furniture placement passed');
}
for(const spec of Object.values(furnitureCatalog)){
 assert(spec.width>0&&spec.height>0&&spec.depth>0&&spec.scale>0);
 assert(Math.abs(spec.width/spec.scale-(spec.asset.bounds[3]-spec.asset.bounds[0]))<1e-8);
}
