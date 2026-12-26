import {listBuildingPresets,listPreviewPresets} from './build-presets.mjs?v=22';
import {estateType,estateRevision,estateCenter,estateSite} from './tingyu-estate-site.mjs?v=2';
import {surveyFoundation} from './tingyu-estate-foundation.mjs';
export function inspectionPresets(){return [...listBuildingPresets().filter(p=>p.id!=='modern-canopy-villa'&&p.id!=='jiangnan-courtyard'),...listPreviewPresets(),{id:estateType,name:'听雨 · 水院（新中式别墅）',fixedEstate:true}]}
// Temporary inspection may cover existing vegetation, but never ignores water,
// terrain limits or unsafe grading. Use the true fixed-estate world coordinates.
export function inspectionEstateAt(terrain,point){
 if(![point?.x,point?.z].every(Number.isFinite))throw Error('请先选择有效的镜头位置');
 const pose={x:point.x-estateCenter[0],z:point.z-estateCenter[1],angle:0};
 const report=surveyFoundation(terrain,pose);
 if(report.errors.length)throw Error(report.errors[0]+'，请换一处宽阔干地');
 return {estate:{...pose,y:report.y,id:'inspection-estate',architecture:estateType,revision:estateRevision,doors:{}},focus:{x:point.x,z:point.z,distance:Math.max(70,Math.hypot(estateSite[2]-estateSite[0],estateSite[3]-estateSite[1])*1.45)}};
}
export function inspectionState(state,house,estate=null){
 return {...state,buildings:house?[house]:[],estates:estate?[estate]:[],blueprints:[],furniture:{version:1,items:[]},houseUpgradeBackups:{},household:{...state.household,members:{},plans:[]},outdoor:{...state.outdoor,objects:[],animals:[],regions:{},troughs:{},farm:{...state.outdoor?.farm,plants:{}}}};
}
