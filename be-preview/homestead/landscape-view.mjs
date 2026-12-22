// Render-only landscape tiers: stable world IDs, no procedural plot changes.
export function landscapeCanopyWidth(variant=0){return variant===2?.76:variant===3?.9:.83}
export function landscapeView(camera,profile,cell=15){
 const walking=Boolean(camera.firstPerson||camera.thirdPerson),zoom=Number(camera.zoom)||0;
 const local=walking||zoom<105;
 const range=walking?profile.far+12:Math.max(profile.far+12,zoom*.76+18);
 return {walking,local,range,retain:range+Math.max(24,cell*2),groundRange:Math.min(profile.far,32),shadowRange:15};
}
export function landscapeLayerVisible(kind,distance,view){
 if(['fern','mushroom','smallWood','bloom','ground','fruit','grass','flower','moss'].includes(kind))return distance<view.groundRange;
 return distance<view.range;
}
