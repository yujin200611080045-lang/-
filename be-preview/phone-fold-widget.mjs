// Two independent photo planes meet at a straight, camera-facing ridge.
// IDs encode the grid size; appearance and media remain instance-specific.
export const foldFormats=Object.freeze({
 w:{label:'横向 · 2 行 × 4 列',span:[4,2],axis:'horizontal'},
 h:{label:'横向 · 1 行 × 4 列',span:[4,1],axis:'horizontal'},
 t:{label:'竖向 · 4 行 × 2 列',span:[2,4],axis:'vertical'},
 v:{label:'竖向 · 4 行 × 1 列',span:[1,4],axis:'vertical'},
 s:{label:'方形 · 2 × 2',span:[2,2],axis:'horizontal'},
});
const clamp=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
const safeImage=v=>typeof v==='string'&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v)?v:'';
export function normalizeFoldFace(value={}){
 return {photo:safeImage(value?.photo),x:clamp(value?.x,50,0,100),y:clamp(value?.y,50,0,100),zoom:clamp(value?.zoom,1,1,3),opacity:clamp(value?.opacity,1,0,1)};
}
export function normalizeFoldWidget(value={},format='w'){
 const f=foldFormats[format]??foldFormats.w;
 return {axis:['horizontal','vertical'].includes(value?.axis)?value.axis:f.axis,angle:90,viewTilt:45,perspective:clamp(value?.perspective,1.55,1.05,8),
  depth:clamp(value?.depth,72,15,100),width:clamp(value?.width,96,45,100),fade:clamp(value?.fade,100,0,100),
  fadeStart:clamp(value?.fadeStart,55,0,85),shade:clamp(value?.shade,.19,0,.5),
  shadow:clamp(value?.shadow,.18,0,.75),shadowBlur:clamp(value?.shadowBlur,12,0,32),shadowOffset:clamp(value?.shadowOffset,5,0,20),
  first:normalizeFoldFace(value?.first),second:normalizeFoldFace(value?.second)};
}
// A convex outside wall corner: the camera faces its exact bisector. Both
// physical faces are equal and rotate 45° away from the shared near ridge.
// Perspective changes taper only the short ends, never the parallel ridge
// and outer long edges. Larger perspective values approach parallel projection.
export function foldGeometry(value={}){
 const a=normalizeFoldWidget(value),topAngle=45,frontAngle=45,perspective=a.perspective;
 const reach=.46*a.depth/100,theta=Math.PI/4;
 const planeDepth=reach/(Math.cos(theta)-reach*Math.sin(theta)/perspective);
 const farScale=1/(1+planeDepth*Math.sin(theta)/perspective);
 return {topAngle,frontAngle,topDepth:planeDepth,frontDepth:planeDepth,topReach:reach,frontReach:reach,ridge:50,perspective,farScale};
}
// An original two-tone landscape placeholder makes the perspective legible without loading any media.
function sample(index){
 return index===0?'<svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="360" height="160" fill="#c9d6d2"/><circle cx="268" cy="47" r="28" fill="#f6e8d4"/><path d="M0 115 55 54 108 102 170 37 238 110 300 66 360 110V160H0" fill="#647d82"/><path d="M0 138 66 98 139 139 231 86 360 140V160H0" fill="#314f50"/></svg>':'<svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="360" height="160" fill="#e9d5bd"/><circle cx="92" cy="55" r="32" fill="#f7efe4"/><path d="M0 104Q86 61 175 105T360 97V160H0" fill="#ad8b73"/><path d="M0 131Q100 91 206 124T360 119V160H0" fill="#734f48"/></svg>';
}
export function foldWidgetMarkup(value,format='w'){
 const a=normalizeFoldWidget(value,format),g=foldGeometry(a);
 const props='--fold-top-angle:'+g.topAngle+'deg;--fold-top-negative:'+(-g.topAngle)+'deg;--fold-front-angle:'+g.frontAngle+'deg;--fold-front-negative:'+(-g.frontAngle)+'deg;--fold-ridge:50%;--fold-top-depth:'+(g.topDepth*100).toFixed(5)+'%;--fold-front-depth:'+(g.frontDepth*100).toFixed(5)+'%;--fold-perspective-h:'+(g.perspective*100)+'cqh;--fold-perspective-v:'+(g.perspective*100)+'cqw;--fold-width:'+a.width+'%;--fold-fade-start:'+a.fadeStart+'%;--fold-far-opacity:'+(1-a.fade/100)+';--fold-shade:'+a.shade+';--fold-crease:'+(a.shade*.65)+';--fold-shadow:'+a.shadow+';--fold-shadow-blur:'+a.shadowBlur+'px;--fold-shadow-offset:'+a.shadowOffset+'px';
 const faces=[a.first,a.second].map((f,i)=>'<div class="beFoldFace beFoldFace'+(i+1)+'" style="--fold-photo-alpha:'+f.opacity+'"><div class="beFoldPhoto" style="transform:scale('+f.zoom+');transform-origin:'+f.x+'% '+f.y+'%">'+(f.photo?'<img src="'+f.photo+'" alt="" draggable="false" style="object-position:'+f.x+'% '+f.y+'%">':sample(i))+'</div></div>').join('');
 return '<div class="beFoldWidgetArt" data-fold-axis="'+a.axis+'" style="'+props+'"><div class="beFoldScene">'+faces+'</div></div>';
}
