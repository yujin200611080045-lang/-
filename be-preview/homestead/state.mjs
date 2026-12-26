import {readEstates} from './tingyu-estate-lifecycle.mjs?v=2';
import {readHousehold} from './household.mjs?v=8';
import {readTerrainEdits} from './terrain-edit.mjs?v=3';
import {normalizeLook} from '../avatar-look.mjs';
import {readAmbience} from './ambience.mjs?v=3';
import {readOutdoor} from './outdoor-site.mjs?v=11';
import {readInventory,readTools} from './harvest.mjs?v=12';
import {readBuildingData} from './build-plan.mjs?v=8';
import {readWalkSettings} from './walk-settings.mjs?v=2';

import {readFurniture} from './furniture-state.mjs?v=33';

export const defaultSeed=2751832;
export const qualityProfiles={
 auto:{density:.72,pixelRatio:1.45,mobileRatio:1.15,dprPixels:900000,idleFps:30,activeFps:40,shadow:0,far:58},
 low:{density:.48,pixelRatio:1,mobileRatio:.95,dprPixels:480000,idleFps:30,activeFps:30,shadow:0,far:44},
 medium:{density:.72,pixelRatio:1.45,mobileRatio:1.15,dprPixels:900000,idleFps:30,activeFps:40,shadow:0,far:58},
 high:{density:1,pixelRatio:1.8,mobileRatio:1.4,dprPixels:1650000,idleFps:30,activeFps:60,shadow:1024,far:72},
};
export function readIsland(home,defaultQuality='medium'){
 const save=home?.island;
 if(save?.version!==1)return {version:1,seed:defaultSeed,quality:defaultQuality,powerSaving:defaultQuality==='low',ambience:readAmbience(),objects:{},inventory:{},tools:readTools(),walk:readWalkSettings(),haptics:true,blueprints:[],buildings:[],estates:[],outdoor:readOutdoor(),furniture:readFurniture()};
 const {characterExperiment,...preserved}=save;
 return {
  ...preserved,
  household:readHousehold(save.household),
  characterEnabled:save.characterEnabled??(characterExperiment===true),
  characterLook:normalizeLook(save.characterLook),
  ambience:readAmbience(save.ambience),
  ...readBuildingData(save),
  estates:readEstates(save.estates),
  outdoor:readOutdoor(save.outdoor),
  furniture:readFurniture(save.furniture),
  seed:Number.isSafeInteger(save.seed)&&save.seed>0?save.seed:defaultSeed,
  quality:Object.hasOwn(qualityProfiles,save.quality)?save.quality:defaultQuality,
  powerSaving:typeof save.powerSaving==='boolean'?save.powerSaving:defaultQuality==='low',
  inventory:readInventory(save.inventory),
  tools:readTools(save.tools),
  haptics:save.haptics!==false,
  walk:readWalkSettings(save.walk),
  terrainEdits:readTerrainEdits(save.terrainEdits),
  objects:save.objects&&typeof save.objects==='object'&&!Array.isArray(save.objects)?save.objects:{},
 };
}


// Clear placed content only: terrain, harvested vegetation, inventory, and blueprints survive.
export function clearPlacedIsland(state){
 const outdoor=state.outdoor??readOutdoor();
 return {...state,buildings:[],estates:[],outdoor:{...outdoor,objects:[],animals:[],regions:{},troughs:{},farm:{...outdoor.farm,plants:{}}},furniture:{...state.furniture,items:(state.furniture?.items??[]).map(row=>({...row,placement:null,interaction:{...row.interaction,on:false}}))}};
}
