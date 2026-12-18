// Chat appearance snapshots are per role and mask, independent of chat data.
export const CHAT_THEME_ID='my-dearest';
export const CHAT_THEME_NAME='my dearest';
export const appearanceKeys=['chatWallpapers','chatBubbleStyles','chatHeaderWeather','chatStampStyles','chatThemes'];
export const chatThemeId=value=>value==='monochrome'?'monochrome':CHAT_THEME_ID;
const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
export function snapshotAppearance(owner,slot){
 const values={};for(const key of appearanceKeys){if(owner[key]&&Object.hasOwn(owner[key],slot))values[key]=copy(owner[key][slot])}
 const theme=chatThemeId(owner.chatThemes?.[slot]);values.chatThemes=theme;return {theme,values};
}
export function appearancePatch(owner,slot,snapshot){
 const out={};for(const key of appearanceKeys){const map={...owner[key]};if(Object.hasOwn(snapshot.values,key))map[slot]=copy(snapshot.values[key]);else delete map[slot];out[key]=map}return out;
}
export function defaultAppearance(theme=CHAT_THEME_ID){
 if(theme==='monochrome')return {theme,values:{chatThemes:theme,chatBubbleStyles:{color:'#ffffff',opacity:1,adaptive:false},chatHeaderWeather:false,chatStampStyles:{enabled:false}}};
 return {theme:CHAT_THEME_ID,values:{chatThemes:CHAT_THEME_ID,chatBubbleStyles:{color:'#ffffff',opacity:.22,adaptive:true},chatHeaderWeather:true}};
}

export function switchAppearance(owner,slot,theme,restore=true){
 theme=chatThemeId(theme);const current=snapshotAppearance(owner,slot),saved={...owner.chatAppearancePresets?.[slot]};
 saved[current.theme]=current;
 const target=restore&&saved[theme]?.theme===theme?saved[theme]:defaultAppearance(theme);
 return {...appearancePatch(owner,slot,target),chatAppearancePresets:{...owner.chatAppearancePresets,[slot]:saved}};
}
