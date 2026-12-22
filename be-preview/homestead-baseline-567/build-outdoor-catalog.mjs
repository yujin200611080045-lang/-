import {outdoorCatalog,outdoorCategories} from './outdoor-catalog.mjs?v=3';
export const outdoorBuildCategories={'':'全部',lighting:'户外照明',leisure:'游乐休闲',garden:'庭院装饰',road:outdoorCategories.road,bridge:outdoorCategories.bridge,fence:outdoorCategories.fence,farm:outdoorCategories.farm,ranch:outdoorCategories.ranch};
export function outdoorBuildEntries(category=''){
 return Object.entries(outdoorCatalog).filter(([,entry])=>!category||entry.category===category);
}
