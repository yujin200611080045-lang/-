import {listBuildingPresets,listPreviewPresets} from './build-presets.mjs?v=19';
export function inspectionPresets(){return [...listBuildingPresets().filter(p=>p.id!=='modern-canopy-villa'),...listPreviewPresets()]}
export function inspectionState(state,house){
 return {...state,buildings:house?[house]:[],blueprints:[],furniture:{version:1,items:[]},houseUpgradeBackups:{},household:{...state.household,members:{},plans:[]},outdoor:{...state.outdoor,objects:[],animals:[],regions:{},troughs:{},farm:{...state.outdoor?.farm,plants:{}}}};
}
