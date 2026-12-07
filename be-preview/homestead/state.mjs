import {readOutdoor} from './outdoor-site.mjs?v=1';
import {readInventory,readTools} from './harvest.mjs?v=8';
import {readBuildingData} from './build-plan.mjs?v=3';
import {readWalkSettings} from './walk-settings.mjs?v=1';

export const defaultSeed=2751832;
export const qualityProfiles={
 low:{density:.48,pixelRatio:1,dprPixels:660000,shadow:0,far:44},
 medium:{density:.72,pixelRatio:1.45,dprPixels:1150000,shadow:0,far:58},
 high:{density:1,pixelRatio:1.8,dprPixels:1650000,shadow:1024,far:72},
};
export function readIsland(home,defaultQuality='medium'){
 const save=home?.island;
 if(save?.version!==1)return {version:1,seed:defaultSeed,quality:defaultQuality,objects:{},inventory:{},tools:readTools(),walk:readWalkSettings(),haptics:true,blueprints:[],buildings:[],outdoor:readOutdoor()};
 return {
  ...save,
  ...readBuildingData(save),
  outdoor:readOutdoor(save.outdoor),
  seed:Number.isSafeInteger(save.seed)&&save.seed>0?save.seed:defaultSeed,
  quality:Object.hasOwn(qualityProfiles,save.quality)?save.quality:defaultQuality,
  inventory:readInventory(save.inventory),
  tools:readTools(save.tools),
  haptics:save.haptics!==false,
  walk:readWalkSettings(save.walk),
  objects:save.objects&&typeof save.objects==='object'&&!Array.isArray(save.objects)?save.objects:{},
 };
}
