import {readOutdoor} from './outdoor-site.mjs?v=3';
import {readInventory,readTools} from './harvest.mjs?v=8';
import {readBuildingData} from './build-plan.mjs?v=3';
import {readWalkSettings} from './walk-settings.mjs?v=1';

import {readFurniture} from './furniture-state.mjs?v=2';

export const defaultSeed=2751832;
export const qualityProfiles={
 low:{density:.48,pixelRatio:1,mobileRatio:.95,dprPixels:480000,idleFps:18,activeFps:30,shadow:0,far:44},
 medium:{density:.72,pixelRatio:1.45,mobileRatio:1.15,dprPixels:900000,idleFps:24,activeFps:40,shadow:0,far:58},
 high:{density:1,pixelRatio:1.8,mobileRatio:1.4,dprPixels:1650000,idleFps:30,activeFps:60,shadow:1024,far:72},
};
export function readIsland(home,defaultQuality='medium'){
 const save=home?.island;
 if(save?.version!==1)return {version:1,seed:defaultSeed,quality:defaultQuality,objects:{},inventory:{},tools:readTools(),walk:readWalkSettings(),haptics:true,blueprints:[],buildings:[],outdoor:readOutdoor(),furniture:readFurniture()};
 return {
  ...save,
  ...readBuildingData(save),
  outdoor:readOutdoor(save.outdoor),
  furniture:readFurniture(save.furniture),
  seed:Number.isSafeInteger(save.seed)&&save.seed>0?save.seed:defaultSeed,
  quality:Object.hasOwn(qualityProfiles,save.quality)?save.quality:defaultQuality,
  inventory:readInventory(save.inventory),
  tools:readTools(save.tools),
  haptics:save.haptics!==false,
  walk:readWalkSettings(save.walk),
  objects:save.objects&&typeof save.objects==='object'&&!Array.isArray(save.objects)?save.objects:{},
 };
}

