// Chat appearance snapshots are per role and mask, independent of chat data.
export const CHAT_THEME_ID='my-dearest';
export const CHAT_THEME_NAME='my dearest';
export const appearanceKeys=['chatWallpapers','chatBubbleStyles','chatHeaderWeather','chatStampStyles','chatThemes'];
const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
export function snapshotAppearance(owner,slot){
 const values={};for(const key of appearanceKeys){if(owner[key]&&Object.hasOwn(owner[key],slot))values[key]=copy(owner[key][slot])}
 values.chatThemes=CHAT_THEME_ID;return {theme:CHAT_THEME_ID,values};
}
export function appearancePatch(owner,slot,snapshot){
 const out={};for(const key of appearanceKeys){const map={...owner[key]};if(Object.hasOwn(snapshot.values,key))map[slot]=copy(snapshot.values[key]);else delete map[slot];out[key]=map}return out;
}
export function defaultAppearance(){
 return {theme:CHAT_THEME_ID,values:{chatThemes:CHAT_THEME_ID,chatBubbleStyles:{color:'#ffffff',opacity:.22,adaptive:true},chatHeaderWeather:true}};
}
