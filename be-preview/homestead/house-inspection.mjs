import {listBuildingPresets,listPreviewPresets} from './build-presets.mjs?v=23';
import {estateType,estateRevision,estateCenter,estateSite} from './tingyu-estate-site.mjs?v=4';
import {surveyFoundation} from './tingyu-estate-foundation.mjs?v=2';
export function inspectionPresets(){return [...listBuildingPresets().filter(p=>p.id!=='modern-canopy-villa'&&p.id!=='jiangnan-courtyard'),...listPreviewPresets(),{id:estateType,name:'听雨 · 水院（新中式别墅）',fixedEstate:true}]}
// Inspection is an isolated temporary save. If the site cannot be graded
// safely for real construction, raise a temporary test plot above the terrain
// and any water surface. This record is never used to authorize construction.
export function inspectionEstateAt(terrain,point){
 if(![point?.x,point?.z].every(Number.isFinite))throw Error('请先选择有效的镜头位置');
 const [a,b,c,d]=estateSite;
 const radius=Math.max(0,(terrain.exploreRadius??150)-Math.hypot((c-a)/2,(d-b)/2)-15);
 const scale=Math.min(1,radius/(Math.hypot(point.x,point.z)||1)),x=point.x*scale,z=point.z*scale;
 const pose={x:x-estateCenter[0],z:z-estateCenter[1],angle:0};
 const report=surveyFoundation(terrain,pose);
 let y=report.y,apron=report.apron,temporaryPlatform=report.errors.length>0;
 if(temporaryPlatform){
  let top=.85;
  // Include the entire footprint, the pool bottom and all natural water.
  for(let u=a;u<=c+1;u+=.5)for(let v=b;v<=d+3;v+=.5){
   const t=terrain.sample(pose.x+Math.min(c,u),pose.z+Math.min(d+3,v));
   top=Math.max(top,t.y,Number.isFinite(t.waterLevel)?t.waterLevel:0);
  }
  y=top+1.2;apron=6;
 }
 return {estate:{...pose,y,apron,id:'inspection-estate',architecture:estateType,revision:estateRevision,doors:{'gate:0':true}},focus:{x,z,distance:Math.max(70,Math.hypot(c-a,d-b)*1.45)},temporaryPlatform};
}
export function inspectionState(state,house,estate=null){
 return {...state,buildings:house?[house]:[],estates:estate?[estate]:[],blueprints:[],furniture:{version:1,items:[]},houseUpgradeBackups:{},household:{...state.household,members:{},plans:[]},outdoor:{...state.outdoor,objects:[],animals:[],regions:{},troughs:{},farm:{...state.outdoor?.farm,plants:{}}}};
}
