import {normalizeTimeSlit,normalizeFoldedLetter} from './phone-light-paper-widgets.mjs?v=1';
export {normalizeTimeSlit,timeSlitFields,timeSlitMarkup,paintTimeSlit,normalizeFoldedLetter,foldedLetterMarkup} from './phone-light-paper-widgets.mjs?v=1';
export {pageCalendarFields,pageCalendarMarkup,paintPageCalendar} from './phone-page-calendar.mjs?v=1';
import {normalizeDualClock} from './phone-dual-clock.mjs?v=1';
export {normalizeDualClock,dualClockFields,dualClockMarkup,paintDualClock} from './phone-dual-clock.mjs?v=1';
import {foldFormats,normalizeFoldWidget} from './phone-fold-widget.mjs?v=5';
export {foldFormats,normalizeFoldWidget,foldWidgetMarkup} from './phone-fold-widget.mjs?v=5';
import {normalizeWidgetFont,widgetFontFamily,widgetFontOptions} from './phone-widget-fonts.mjs?v=1';
export {widgetFonts,normalizeWidgetFont,widgetFontFamily,widgetFontOptions} from './phone-widget-fonts.mjs?v=1';
import {normalizeLyricWidget} from './phone-lyric-widget.mjs?v=2';
export {normalizeLyricWidget,lyricWidgetMarkup,measureLyricWidget,mountLyricWidgets} from './phone-lyric-widget.mjs?v=2';
import {normalizeFloatingProfile} from './phone-floating-profile.mjs?v=2';
import {normalizeTerrarium} from './phone-terrarium.mjs?v=1';
import {normalizePeaceApple} from './phone-peace-apple.mjs?v=2';
import {normalizeSnowflake} from './phone-snowflake.mjs?v=1';
import {todoAppearance} from './phone-todo-state.mjs?v=3';
import {courseAppearance} from './phone-courses.mjs?v=2';

export const apps=[
 ['social','聊天'],['outing','外出'],['game','游戏'],['album','相册'],
 ['cards','角色卡'],['masks','面具'],
 ['settings','设置'],['beautify','美化'],['worldbook','世界书'],['presets','预设'],
 ['inspectphone','查手机'],['diary','日记'],['homestead','家园'],['schedule','日程'],['offline','线下'],['offstage','此间'],['xfeed','X'],['health','健康'],['cognitivehub','认知中枢'],
 ['reading','阅读'],['music','音乐'],['studyroom','自习室'],['pointshop','金币商店'],['shopping','购物'],['couplespace','情侣空间'],['multiplayer','联机大厅'],['appstore','应用商店'],
];
export const dockApps=apps.filter(([id])=>id!=='album');
export const dockLimit=4;
const defaultDock=['social','outing','settings'];

export const widgets=[
 {id:'weather',name:'倒悬山脉',description:'显示本地天气与高低温。'},
 {id:'atmosphere',name:'悬浮气象',description:'无底板动态气象。'},
 {id:'weatherorb',name:'水晶气象球',description:'透明气象球。'},
 {id:'courses',name:'课程卡片',description:'滑动查看课表，自动定位当前课程。'},
 {id:'todo',name:'待办事项',description:'显示日程 App 的待办，可在桌面勾选。'},
 {id:'portraitfade',name:'渐隐写真',description:'照片渐隐融入水晶玻璃。'},
 {id:'floatingtime',name:'浮空时光',description:'悬浮玻璃胶囊与实时钟表。'},
 {id:'dualclock',name:'黑白双城时钟',description:'显示本机与角色时区的实时钟表。'},
 {id:'pagecalendar',name:'切页日历',description:'显示当天日期、星期与未完成的待办。'},
 {id:'timeslit',name:'时间光缝',description:'光点随本机或角色时间移动。'},
 {id:'foldedletter',name:'折叠信纸',description:'黑白纸折痕与双面自定义文字。'},
];
export const styles=[
 {id:'paper',name:'撕纸',description:'原来的纸片和手绘图标'},
 {id:'outline',name:'磨砂玻璃',description:'圆角方框和线描图标'},
 {id:'stamp',name:'印章',description:'浅底圆形和 Tabler 图标'},
 {id:'smoked',name:'烟灰玻璃',description:'无底板、烟灰透明符号与银白折射'},
 {id:'vellum',name:'半透硫酸纸',description:'轻薄半透明纸底与细墨线'},
 {id:'whitefog',name:'白雾磨砂',description:'半透明白雾底板与白色细线'},
 {id:'milkygel',name:'奶白软胶',description:'乳白半透明凝胶与柔和曲面高光'},
 {id:'obsidian',name:'黑曜石陶瓷',description:'暗黑釉面，微弱的柔光与冷银线条'},
 {id:'paperfold',name:'折面纸雕',description:'两片黑白纸面在中央折合，呈几何光影'},
 {id:'negativefilm',name:'黑白负片',description:'左右黑白反相，符号随底色切换'},
 {id:'silverthread',name:'浮空银丝',description:'无实体底板，纤细银白线条悬浮'},
 {id:'darkengraved',name:'暗纹凹雕',description:'墨黑哑光底与同色系细凹纹'},
 {id:'moonfade',name:'月光溶边',description:'上方柔光自然渐隐，边缘融入壁纸'},
];
const appIds=apps.map(([id])=>id);
const widgetIds=widgets.map(({id})=>id);
const secondPageApps=new Set(['inspectphone','diary','homestead','schedule','offline','offstage','xfeed','health','cognitivehub','reading','music','studyroom','pointshop','shopping','couplespace','multiplayer','appstore']);
const original=['weather',...appIds.filter(id=>!secondPageApps.has(id))];

export const mountainLayers=[
 {key:'far',label:'远山',color:'#a9cf83'},
 {key:'middle',label:'中景山脉',color:'#649b52'},
 {key:'near',label:'近山',color:'#285c3c'},
 {key:'tips',label:'山尖高光',color:'#d3e9a7'},
];

function normalizeMountainColors(input){
 return Object.fromEntries(mountainLayers.map(({key,color})=>{
  const value=input?.[key];
  return [key,typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():color];
 }));
}


export const photoTileFormats=Object.freeze({
 h:{name:'双格照片',label:'横向 · 2 × 1',span:[2,1]},
 v:{name:'双格照片',label:'竖向 · 1 × 2',span:[1,2]},
 w:{name:'横幅照片',label:'横向 · 4 × 2',span:[4,2]},
 t:{name:'竖幅照片',label:'竖向 · 2 × 3',span:[2,3]},
 s:{name:'方形照片',label:'方形 · 2 × 2',span:[2,2]},
});
export function photoTileDefault(format){
 return ['w','t','s'].includes(format)?{style:'soft',radius:0,opacity:.32,blur:18,offset:9,imageAlpha:1}:{};
}
export function desktopGridMetrics(width,height,ids,gap=10){
 const minRows=Math.max(2,...ids.filter(id=>typeof id==='string').map(id=>desktopSpan(id)[1]));
 const nominal=Math.max(1,(width-gap*3)/4);
 const cell=minRows>2?Math.min(nominal,Math.max(1,(height-gap*(minRows-1))/minRows)):nominal;
 return {gap,cell,rows:Math.max(minRows,Math.floor((height+gap)/(cell+gap)+1e-6))};
}
export const stripFormats=Object.freeze({
 wide:{label:'横向 · 4 × 1',span:[4,1]},
 h3:{label:'横向 · 3 × 1',span:[3,1]},
 h2:{label:'横向 · 2 × 1',span:[2,1]},
 v3:{label:'竖向 · 1 × 3',span:[1,3]},
 s1:{label:'方形 · 1 × 1',span:[1,1]},
});
export function stripFormat(id){
 const match=typeof id==='string'&&id.match(/^strip-(h2|h3|v3|s1)-[a-z0-9]+$/);
 return match?match[1]:'wide';
}
export function desktopSpan(id){
 if(typeof id==='string'&&id.startsWith('strip-'))return [...stripFormats[stripFormat(id)].span];
 if(id==='timeslit')return [1,2];
 if(id==='foldedletter')return [4,1];
 const fold=typeof id==='string'&&id.match(/^fold-([whtvs])-/);
 if(fold)return [...foldFormats[fold[1]].span];
 const photo=typeof id==='string'&&id.match(/^photo-([hvwts])-/);
 if(photo)return [...photoTileFormats[photo[1]].span];
 return id.startsWith('floatingprofile-')?[4,2]:id.startsWith('terrarium-l-')?[4,4]:id.startsWith('terrarium-s-')?[2,2]:(id==='pagecalendar'||id.startsWith('strip-')||id.startsWith('lyric-'))?[4,1]:appIds.includes(id)?[1,1]:id.startsWith('candy-')||id.startsWith('snowflake-')||id.startsWith('peaceapple-')||id==='weatherorb'||id==='todo'||id==='calendar'||id==='note'?[2,2]:[4,2];
}
export function gridFits(items,p,rows){
 return p.row>=0&&p.col>=0&&p.col+p.cols<=4&&p.row+p.rows<=rows&&!items.some(q=>q.id!==p.id&&p.row<q.row+q.rows&&q.row<p.row+p.rows&&p.col<q.col+q.cols&&q.col<p.col+p.cols);
}
export function gridFirst(items,id,rows,preferred=0){
 const [cols,height]=desktopSpan(id);
 for(let row=0;row+height<=rows;row++)for(const col of [...new Set([preferred,0,1,2,3])]){
  const p={id,row,col,cols,rows:height};if(gridFits(items,p,rows))return p;
 }
 return null;
}
export function gridDrop(items,id,row,col,rows){
 const [cols,height]=desktopSpan(id),p={id,row,col,cols,rows:height};
 if(!gridFits([],p,rows))return null;
 const rest=items.filter(q=>q.id!==id),fixed=rest.filter(q=>gridFits([p],q,rows)), displaced=rest.filter(q=>!fixed.includes(q));
 const result=[...fixed,p];
 for(const q of displaced.sort((a,b)=>b.rows*b.cols-a.rows*a.cols)){
  const slot=gridFirst(result,q.id,rows,q.col);if(!slot)return null;result.push(slot);
 }
 return result;
}


// Layered desktop widgets keep their own IDs and sizes. Only a fitting
// component may be attached to a larger one; ordinary apps never become overlays.
export function stackCompatible(child,parent){
 if(typeof child!=='string'||typeof parent!=='string'||child===parent||appIds.includes(child)||appIds.includes(parent))return false;
 const [w,h]=desktopSpan(child),[pw,ph]=desktopSpan(parent);
 return w<=pw&&h<=ph;
}
const stackOffset=(value,max,min=0)=>Math.max(min,Math.min(max,Math.round((Number.isFinite(value)?value:0)*1000)/1000));
export const normalizeStackScale=value=>typeof value==='number'&&Number.isFinite(value)?Math.max(.35,Math.min(1,Math.round(value*1000)/1000)):1;
// Reserve the gap between adjacent grid tracks so a resized child never
// overflows its host's maximum footprint. The render also clamps in pixels.
export function stackTravel(child,parent,scale=1){
 const [w,h]=desktopSpan(child),[pw,ph]=desktopSpan(parent),s=normalizeStackScale(scale);
 return {row:Math.max(0,ph-h*s-(1-s)*.2),col:Math.max(0,pw-w*s-(1-s)*.2)};
}
// Free overhang: the child's center can be anywhere in the host footprint,
// not just the region where its entire box fits. Negative offsets are valid.
export function stackRange(child,parent,scale=1){
 const [w,h]=desktopSpan(child),[pw,ph]=desktopSpan(parent),s=normalizeStackScale(scale);
 return {minRow:-h*s/2,maxRow:ph-h*s/2,minCol:-w*s/2,maxCol:pw-w*s/2};
}
export function stackVisualScale(layout,id){
 const byId=new Map(layout.map(q=>[q.id,q])),seen=new Set();let q=byId.get(id),scale=1;
 while(q?.stackOn&&!seen.has(q.id)){seen.add(q.id);scale*=normalizeStackScale(q.stackScale);q=byId.get(q.stackOn)}
 return scale;
}
export function stackPixelRect(layout,id,colStep,rowStep,gap=10){
 const byId=new Map(layout.map(q=>[q.id,q])),cache=new Map();
 const visit=(key,seen=new Set())=>{
  if(cache.has(key))return cache.get(key);
  const p=byId.get(key);if(!p||seen.has(key))return null;
  seen.add(key);const parent=p.stackOn?visit(p.stackOn,seen):null;
  const scale=(parent?.scale??1)*(parent?normalizeStackScale(p.stackScale):1);
  const w=(p.cols*colStep-gap)*scale,h=(p.rows*rowStep-gap)*scale;
  let x=p.col*colStep,y=p.row*rowStep;
  if(parent){
   x=parent.x+p.stackCol*colStep*parent.scale;y=parent.y+p.stackRow*rowStep*parent.scale;
   if(!p.stackFree){x=Math.max(parent.x,Math.min(parent.x+parent.w-w,x));y=Math.max(parent.y,Math.min(parent.y+parent.h-h,y))}
  }
  const rect={x,y,w,h,scale};cache.set(key,rect);return rect;
 };
 return visit(id);
}
function stackSlot(child,parent,row,col,scale=1,free=false){
 if(!stackCompatible(child,parent.id))return null;
 const [cols,rows]=desktopSpan(child),travel=stackTravel(child,parent.id,scale),range=free?stackRange(child,parent.id,scale):{minCol:0,maxCol:travel.col,minRow:0,maxRow:travel.row};
 return {id:child,col:stackOffset(col,range.maxCol,range.minCol),row:stackOffset(row,range.maxRow,range.minRow),cols,rows};
}
export function normalizeStackGrid(raw,allowed){
 const seen=new Set(),list=[];
 for(const q of Array.isArray(raw)?raw:[]){
  if(!q||typeof q.id!=='string'||allowed&&!allowed.has(q.id)||seen.has(q.id)||!Number.isInteger(q.page)||q.page<0||q.page>=100||!Number.isFinite(q.row)||!Number.isFinite(q.col))continue;
  seen.add(q.id);list.push({...q});
 }
 const byId=new Map(list.map(q=>[q.id,q])),accepted=new Map();
 for(const p of list){
  const parent=byId.get(p.stackOn),oldRow=p.stackRow,oldCol=p.stackCol,scale=normalizeStackScale(p.stackScale),free=p.stackFree===true;
  delete p.stackOn;delete p.stackRow;delete p.stackCol;delete p.stackScale;delete p.stackFree;
  if(!parent||!stackCompatible(p.id,parent.id))continue;
  let ancestor=parent.id;while(ancestor&&ancestor!==p.id)ancestor=accepted.get(ancestor);
  if(ancestor===p.id)continue;
  const r=Number.isFinite(oldRow)?oldRow:p.row-parent.row,c=Number.isFinite(oldCol)?oldCol:p.col-parent.col;
  const slot=stackSlot(p.id,parent,r,c,scale,free);if(!slot)continue;
  p.stackOn=parent.id;p.stackRow=slot.row;p.stackCol=slot.col;if(scale<1)p.stackScale=scale;if(free)p.stackFree=true;accepted.set(p.id,parent.id);
 }
 for(const p of list)if(!p.stackOn){p.row=Math.round(p.row);p.col=Math.round(p.col)}
 return list;
}
export function stackSubtree(layout,id){
 const result=new Set([id]);let changed=true;
 while(changed){changed=false;for(const p of layout)if(result.has(p.stackOn)&&!result.has(p.id)){result.add(p.id);changed=true}}
 return result;
}
export function stackDepth(layout,id){
 const byId=new Map(layout.map(p=>[p.id,p])),seen=new Set();let p=byId.get(id),d=0;
 while(p?.stackOn&&byId.has(p.stackOn)&&!seen.has(p.id)){seen.add(p.id);p=byId.get(p.stackOn);d++}
 return d;
}
export function resolveStackLayout(roots,source){
 const result=roots.map(p=>({...p})),placed=new Map(result.map(p=>[p.id,p])),scales=new Map(result.map(p=>[p.id,1]));
 let pending=source.filter(p=>p.stackOn&&!placed.has(p.id));
 while(pending.length){
  const next=[];let changed=false;
  for(const p of pending){const parent=placed.get(p.stackOn);
   if(!parent){next.push(p);continue}
   const [cols,rows]=desktopSpan(p.id);
   const scale=scales.get(parent.id)||1;
   const q={...p,page:parent.page,row:parent.row+p.stackRow*scale,col:parent.col+p.stackCol*scale,cols,rows};
   result.push(q);placed.set(q.id,q);scales.set(q.id,scale*normalizeStackScale(q.stackScale));changed=true;
  }
  if(!changed)break;pending=next;
 }
 return result;
}
export function gridStackMove(layout,id,page,row,col,rows){
 const moving=stackSubtree(layout,id);
 const roots=layout.filter(p=>!p.stackOn&&!moving.has(p.id));
 const target=gridDrop(roots.filter(p=>p.page===page),id,row,col,rows);if(!target)return null;
 const nextRoots=[...roots.filter(p=>p.page!==page),...target.map(p=>({...p,page}))];
 const links=layout.filter(p=>p.id!==id&&p.stackOn);
 return resolveStackLayout(nextRoots,links);
}
export function gridStackAttach(layout,id,parentId,row,col,scale=1,{free=false}={}){
 const parent=layout.find(p=>p.id===parentId);
 if(!parent||!layout.some(p=>p.id===id)||stackSubtree(layout,id).has(parentId)||!stackCompatible(id,parentId))return null;
 scale=normalizeStackScale(scale);const parentScale=stackVisualScale(layout,parentId);
 const slot=stackSlot(id,parent,(row-parent.row)/parentScale,(col-parent.col)/parentScale,scale,free);if(!slot)return null;
 const [cols,rows]=desktopSpan(id);
 const entry={id,page:parent.page,row:parent.row+slot.row*parentScale,col:parent.col+slot.col*parentScale,cols,rows,stackOn:parentId,stackRow:slot.row,stackCol:slot.col,...(scale<1?{stackScale:scale}:{}),...(free?{stackFree:true}:{})};
 const source=layout.filter(p=>p.id!==id).concat(entry);
 return resolveStackLayout(source.filter(p=>!p.stackOn),source);
}
export function gridStackCandidate(layout,id,page,row,col,pointerRow,pointerCol,{free=false}={}){
 const moving=stackSubtree(layout,id),current=layout.find(q=>q.id===id),currentScale=stackVisualScale(layout,id),[w,h]=desktopSpan(id);
 const centerRow=row+h*currentScale/2,centerCol=col+w*currentScale/2;
 const hit=(p,r,c,pad=0)=>{const s=stackVisualScale(layout,p.id);return r>=p.row-pad&&r<p.row+p.rows*s+pad&&c>=p.col-pad&&c<p.col+p.cols*s+pad};
 const candidates=layout.filter(p=>{
  if(p.page!==page||moving.has(p.id)||!stackCompatible(id,p.id))return false;
  const pad=free&&p.id===current?.stackOn? .12:0;
  return hit(p,pointerRow,pointerCol,pad)||(free&&hit(p,centerRow,centerCol,pad));
 }).sort((a,b)=>(free?Number(b.id===current?.stackOn)-Number(a.id===current?.stackOn)||Number(hit(b,centerRow,centerCol))-Number(hit(a,centerRow,centerCol)):0)||a.rows*a.cols-b.rows*b.cols||stackDepth(layout,b.id)-stackDepth(layout,a.id));
 for(const p of candidates){
  // Keep the user's existing size; never shrink merely to make an overlay fit.
  const scale=free?normalizeStackScale(current?.stackScale):1;
  const ratio=free?scale*stackVisualScale(layout,p.id)/currentScale:1;
  const next=gridStackAttach(layout,id,p.id,row+(pointerRow-row)*(1-ratio),col+(pointerCol-col)*(1-ratio),scale,{free});
  if(next)return {parent:p.id,layout:next};
 }
 return null;
}


export function normalizePortraitAppearance(input){
 const n=(v,def,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):def;
 const string=(v,max)=>typeof v==='string'?v.slice(0,max):'';
 return {photo:typeof input?.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(input.photo)?input.photo:'',
  title:string(input?.title,40),subtitle:string(input?.subtitle,100),titleFont:normalizeWidgetFont(input?.titleFont,'serif'),subtitleFont:normalizeWidgetFont(input?.subtitleFont,'serif'),opacity:n(input?.opacity,.12,0,.5),blur:n(input?.blur,5,0,24),position:n(input?.position,50,0,100),positionY:n(input?.positionY,50,0,100),zoom:n(input?.zoom,1,.75,3),photoWidth:n(input?.photoWidth,66,40,90),textWidth:n(input?.textWidth,39,28,54),fit:input?.fit==='contain'?'contain':'cover',shape:input?.shape==='rounded'?'rounded':'circle'};
}
export function normalizeStrip(input={}){
 const n=(k,d,min,max)=>typeof input?.[k]==='number'&&Number.isFinite(input[k])?Math.max(min,Math.min(max,input[k])):d;
 const choice=(k,values,d)=>values.includes(input?.[k])?input[k]:d;
 const color=(k,d)=>/^#[0-9a-f]{6}$/i.test(input?.[k])?input[k]:d;
 return {photo:typeof input?.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(input.photo)?input.photo:'',
 style:choice('style',['flat','soft','close'],'flat'),width:choice('width',['full','grid'],'grid'),height:n('height',85,30,100),radius:n('radius',0,0,22),x:n('x',50,0,100),y:n('y',50,0,100),zoom:n('zoom',1,1,3),fade:choice('fade',['none','left','right','both'],'none'),fadeSize:n('fadeSize',45,10,75),base:color('base','#ffffff'),transparent:input?.transparent===true,text:typeof input?.text==='string'?input.text.slice(0,100):'',textColor:color('textColor','#111111'),font:normalizeWidgetFont(input?.font),size:n('size',20,10,36),align:choice('align',['left','center','right'],'left'),opacity:n('opacity',.65,0,1),blur:n('blur',8,0,32),offset:n('offset',6,0,24)};
}
export function normalizePhotoTile(input={}){
 const a=normalizeStrip(input);
 return {...a,radius:typeof input?.radius==='number'&&Number.isFinite(input.radius)?Math.max(0,Math.min(40,input.radius)):12,imageAlpha:typeof input?.imageAlpha==='number'&&Number.isFinite(input.imageAlpha)?Math.max(0,Math.min(1,input.imageAlpha)):1};
}
export function normalizeWeatherEffect(v){
 const n=(k,def,min,max)=>Number.isFinite(v?.[k])?Math.min(max,Math.max(min,v[k])):def;
 return {color:/^#[0-9a-f]{6}$/i.test(v?.color)?v.color:'#ffffff',opacity:n('opacity',.8,0,1),speed:n('speed',1,.4,2),density:n('density',.65,0,1),font:normalizeWidgetFont(v?.font),wallpaper:v?.wallpaper!==false};
}
// Rotation is visual only: the underlying four-column grid and stack links stay unchanged.
export function normalizeWidgetAngle(value){
 if(typeof value!=='number'||!Number.isFinite(value))return 0;
 return (Math.round(((value%360+360)%360)*10)%3600)/10;
}
export function setWidgetAngle(angles,id,value){
 const next={...angles},angle=normalizeWidgetAngle(value);
 if(angle&&!appIds.includes(id))next[id]=angle;else delete next[id];
 return next;
}
export function renameWidgetAngle(angles,id,nextId){
 if(id===nextId)return {...angles};
 const next=setWidgetAngle(angles,nextId,angles?.[id]);delete next[id];return next;
}
export function widgetGridRect(tile){
 const r=tile.getBoundingClientRect(),scale=Number(tile.dataset?.beStackScale)||1,width=(tile.offsetWidth||r.width)*scale,height=(tile.offsetHeight||r.height)*scale;
 return {left:r.left+(r.width-width)/2,top:r.top+(r.height-height)/2,width,height};
}
// V289: retire the entire photo ribbon widget family. Clean obsolete IDs
// without deleting other widgets (including those previously placed on a ring).
const retiredRingId=id=>typeof id==='string'&&/^ring-[tvsl]-/.test(id);
function withoutRetiredRings(value){
 if(!value||typeof value!=='object')return value;
 const next={...value};delete next.ringWidgets;
 if(Array.isArray(value.pages))next.pages=value.pages.map(page=>Array.isArray(page)?page.filter(id=>!retiredRingId(id)):page);
 if(Array.isArray(value.order))next.order=value.order.filter(id=>!retiredRingId(id));
 if(value.widgetAngles&&typeof value.widgetAngles==='object')next.widgetAngles=Object.fromEntries(Object.entries(value.widgetAngles).filter(([id])=>!retiredRingId(id)));
 if(Array.isArray(value.grid))next.grid=value.grid.filter(q=>!retiredRingId(q?.id)).map(q=>{
  if(!retiredRingId(q?.stackOn))return q;
  const {stackOn,stackRow,stackCol,stackScale,stackFree,...rest}=q;return {...rest,row:Math.round(rest.row),col:Math.round(rest.col)};
 });
 return next;
}
export function migrateRetiredRingWidgets(data){
 if(!data||typeof data!=='object')return;
 if(data.desktop)data.desktop=withoutRetiredRings(data.desktop);
 if(Array.isArray(data.desktopPresets?.presets))data.desktopPresets={...data.desktopPresets,presets:data.desktopPresets.presets.map(p=>p&&typeof p==='object'?{...p,desktop:withoutRetiredRings(p.desktop)}:p)};
}
export function normalizeDesktop(input){
 const candyIds=Object.keys(input?.candies||{}).filter(id=>/^candy-[a-z0-9]+$/.test(id));
 const stripIds=Object.keys(input?.strips||{}).filter(id=>/^strip-(?:(?:h2|h3|v3|s1)-)?[a-z0-9]+$/.test(id));
 const photoIds=Object.keys(input?.photos||{}).filter(id=>/^photo-[hvwts]-[a-z0-9]+$/.test(id));
 const snowflakeIds=Object.keys(input?.snowflakes||{}).filter(id=>/^snowflake-[a-z0-9]+$/.test(id));
 const appleIds=Object.keys(input?.peaceApples||{}).filter(id=>/^peaceapple-[a-z0-9]+$/.test(id));
 const terrariumIds=Object.keys(input?.terrariums||{}).filter(id=>/^terrarium-[sl]-[a-z0-9]+$/.test(id));
 const floatingProfileIds=Object.keys(input?.floatingProfiles||{}).filter(id=>/^floatingprofile-[a-z0-9]+$/.test(id));
 const lyricIds=Object.keys(input?.lyricWidgets||{}).filter(id=>/^lyric-[a-z0-9]+$/.test(id));
 const foldIds=Object.keys(input?.foldWidgets||{}).filter(id=>/^fold-[whtvs]-[a-z0-9]+$/.test(id));
 const keys=new Set([...foldIds,...lyricIds,...appIds,...widgetIds,...candyIds,...stripIds,...photoIds,...snowflakeIds,...appleIds,...terrariumIds,...floatingProfileIds]);
 const assigned=new Set();
 const stored=Array.isArray(input?.pages)?input.pages:[Array.isArray(input?.order)?input.order:original];
 const pages=Array.from({length:Math.max(2,stored.length)},(_,index)=>(Array.isArray(stored[index])?stored[index]:[]).filter(id=>{
  if(!keys.has(id)||assigned.has(id))return false;
  assigned.add(id);
  return true;
 }));
 for(const id of appIds)if(!assigned.has(id))pages[Number(secondPageApps.has(id))].push(id);
 return {
  pages,
  dualClock:normalizeDualClock(input?.dualClock),
  timeSlit:normalizeTimeSlit(input?.timeSlit),
  foldedLetter:normalizeFoldedLetter(input?.foldedLetter),
  foldWidgets:Object.fromEntries(foldIds.map(id=>[id,normalizeFoldWidget(input.foldWidgets[id],id.split('-')[1])])),
  lyricWidgets:Object.fromEntries(lyricIds.map(id=>[id,normalizeLyricWidget(input.lyricWidgets[id])])),
  widgetAngles:Object.fromEntries([...keys].filter(id=>!appIds.includes(id)&&normalizeWidgetAngle(input?.widgetAngles?.[id])).map(id=>[id,normalizeWidgetAngle(input.widgetAngles[id])])),
  floatingProfiles:Object.fromEntries(floatingProfileIds.map(id=>[id,normalizeFloatingProfile(input.floatingProfiles[id])])),
  terrariums:Object.fromEntries(terrariumIds.map(id=>[id,normalizeTerrarium(input.terrariums[id])])),
  peaceApples:Object.fromEntries(appleIds.map(id=>[id,normalizePeaceApple(input.peaceApples[id])])),
  snowflakes:Object.fromEntries(snowflakeIds.map(id=>[id,normalizeSnowflake(input.snowflakes[id])])),
  photos:Object.fromEntries(photoIds.map(id=>[id,normalizePhotoTile(input.photos[id])])),
  strips:Object.fromEntries(stripIds.map(id=>[id,normalizeStrip(input.strips[id])])),
  candies:Object.fromEntries(candyIds.map(id=>[id,input.candies[id]])),
  candyPresets:Array.isArray(input?.candyPresets)?input.candyPresets:[],
  grid:normalizeStackGrid(input?.grid,new Set(pages.flat().filter(id=>keys.has(id)&&!(Array.isArray(input?.dock)&&input.dock.includes(id))))),
  dock: Array.isArray(input?.dock)
   ? [...new Set(input.dock.filter(id=>dockApps.some(([key])=>key===id)))].slice(0,dockLimit)
   : [...defaultDock],
  style:styles.some(s=>s.id===input?.style)?input.style:'smoked',
  noteFont:normalizeWidgetFont(input?.noteFont),
  note:typeof input?.note==='string'?input.note.slice(0,240):'',
  mountainColors:normalizeMountainColors(input?.mountainColors),
  weatherEffects:Object.fromEntries(['atmosphere','weatherorb'].map(k=>[k,normalizeWeatherEffect(input?.weatherEffects?.[k])])),
  courseAppearance:courseAppearance(input?.courseAppearance),
  todoAppearance:todoAppearance(input?.todoAppearance),
  portraitAppearance:Object.fromEntries(['portraitfade','floatingtime'].map(id=>[id,normalizePortraitAppearance(input?.portraitAppearance?.[id])])),
  todoSide:input?.todoSide==='right'?'right':'left',
 };
}
// A desktop preset is a visual snapshot, not a phone backup. The component preset
// library and live app data remain shared when switching styles.
const presetObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const desktopImage=v=>typeof v==='string'&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v)?v:'';
const presetName=v=>typeof v==='string'?v.trim().slice(0,40):'';
const cloneDesktop=v=>JSON.parse(JSON.stringify(v));
function desktopVisual(value){
 const {candyPresets,...visual}=normalizeDesktop(value);
 return visual;
}
export function captureDesktopPreset(desktop,wallpaper){
 return {desktop:cloneDesktop(desktopVisual(desktop)),wallpaper:desktopImage(wallpaper)};
}
export function desktopPresetState(raw){
 const used=new Set();
 const presets=(Array.isArray(raw?.presets)?raw.presets:[]).filter(p=>{
  if(!presetObject(p)||typeof p.id!=='string'||!p.id||used.has(p.id)||!presetName(p.name)||!presetObject(p.desktop))return false;
  used.add(p.id);return true;
 }).map(p=>({id:p.id,name:presetName(p.name),createdAt:p.createdAt,updatedAt:p.updatedAt,desktop:withoutRetiredRings(p.desktop),wallpaper:desktopImage(p.wallpaper)}));
 return {version:1,activeId:used.has(raw?.activeId)?raw.activeId:null,presets};
}
function sameDesktop(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameDesktop(a[k],b[k]));
}
export function desktopPresetDirty(raw,desktop,wallpaper){
 const state=desktopPresetState(raw),active=state.presets.find(p=>p.id===state.activeId);
 return !active||active.wallpaper!==desktopImage(wallpaper)||!sameDesktop(desktopVisual(active.desktop),desktopVisual(desktop));
}
export function editDesktopPreset(raw,action,{id,name,desktop,wallpaper,time=new Date().toISOString()}={}){
 const state=desktopPresetState(raw),row=state.presets.find(p=>p.id===id);
 if(action==='create'){
  if(!id||row||!presetName(name))throw Error('预设名称或标识无效');
  return {...state,activeId:id,presets:[...state.presets,{id,name:presetName(name),createdAt:time,updatedAt:time,...captureDesktopPreset(desktop,wallpaper)}]};
 }
 if(!row)throw Error('该预设已不存在');
 if(action==='rename'){
  if(!presetName(name))throw Error('请输入预设名称');
  return {...state,presets:state.presets.map(p=>p.id===id?{...p,name:presetName(name)}:p)};
 }
 if(action==='update')return {...state,activeId:id,presets:state.presets.map(p=>p.id===id?{...p,updatedAt:time,...captureDesktopPreset(desktop,wallpaper)}:p)};
 if(action==='delete')return {...state,activeId:state.activeId===id?null:state.activeId,presets:state.presets.filter(p=>p.id!==id)};
 if(action==='apply')return {...state,activeId:id};
 throw Error('未知桌面预设操作');
}
export function restoreDesktopPreset(raw,id,currentDesktop){
 const state=editDesktopPreset(raw,'apply',{id}),row=state.presets.find(p=>p.id===id);
 const desktop=cloneDesktop(desktopVisual(row.desktop));
 // Component-level templates are not a part of the current desktop appearance.
 desktop.candyPresets=normalizeDesktop(currentDesktop).candyPresets;
 return {desktopPresets:state,desktop,desktopWallpaper:row.wallpaper};
}

export function keepDockPositions(previous,visible,dock){
 const result=visible.map(items=>[...items]);
 for(const [page,items] of previous.entries()){
  items.forEach((id,i)=>{
   if(!dock.includes(id))return;
   const next=result[Math.min(page,result.length-1)];
   next.splice(i,0,id);
  });
 }
 return result;
}

// Accept native lists, common world-info JSON (array or keyed entries), and plain text.
export function importWorldBookFile(raw,name='',time=new Date().toISOString()){
 if(typeof raw!=='string'||!raw.trim()||raw.length>8000000)throw Error('文件为空或超过大小限制');
 const value=raw.replace(/^\uFEFF/,'').trim(),fallback=name.replace(/\.[^.]+$/,'').slice(0,80)||'导入条目';
 let parsed;
 if(/\.json$/i.test(name)||!/\.(txt|md)$/i.test(name)&&/^[{[]/.test(value)){
  try{parsed=JSON.parse(value)}catch{throw Error('JSON 格式无效')}
 }else parsed=[{title:fallback,body:value}];
 const source=Array.isArray(parsed)?parsed:parsed?.entries??parsed?.worldBook??parsed?.character_book?.entries??parsed;
 const rows=Array.isArray(source)?source:source&&typeof source==='object'?(typeof (source.body??source.content)==='string'?[source]:Object.values(source)):[];
 if(!rows.length||rows.length>2000)throw Error('未找到有效条目或条目过多');
 return rows.map((r,i)=>{
  const body=r?.body??r?.content;
  if(typeof body!=='string'||!body.trim()||body.length>100000)throw Error('第 '+(i+1)+' 项正文无效或超过10万字');
  const rawKeys=r.keywords??r.keys??r.key??[];
  const keywords=r.constant===true?'':(Array.isArray(rawKeys)?rawKeys.filter(k=>typeof k==='string').join('，'):String(rawKeys??'')).trim();
  if(keywords.length>8000)throw Error('第 '+(i+1)+' 项关键词过长');
  const title=String(r.title??r.comment??r.name??fallback+' '+(i+1)).trim().slice(0,80)||fallback;
  const rules=importedWorldBookRules(r);
  return {...(rules?{importRules:rules}:{}),title,body,scope:r.scope==='global'?'global':'role',keywords,enabled:r.enabled!==false&&r.disable!==true,position:['before',0,'0','before_char'].includes(r.position??r.extensions?.position)?'before':'after',createdAt:time};
 });
}
function importedWorldBookRules(row){
 const fields=['constant','position','depth','role','order','insertion_order','keysecondary','secondary_keys','selective','selectiveLogic','useProbability','probability','scanDepth','caseSensitive','matchWholeWords','sticky','cooldown','delay','extensions'];
 const original=Object.fromEntries(fields.filter(key=>Object.hasOwn(row,key)).map(key=>[key,row[key]]));
 if(!Object.keys(original).length)return null;
 const ext=row.extensions??{};
 const position=row.position??ext.position;
 const secondary=row.keysecondary??row.secondary_keys??[];
 const logic=Number(row.selectiveLogic??ext.selectiveLogic??0);
 const useProbability=(row.useProbability??ext.useProbability)===true;
 const percent=Number(row.probability??ext.probability??100);
 const probability=useProbability&&Number.isFinite(percent)?Math.max(0,Math.min(100,percent)):100;
 const supported=['before','after',0,1,'0','1','before_char','after_char'];
 const placement=worldBookDepth(original);
 const unsupported=[];
 if(!placement&&position!=null&&!supported.includes(position))unsupported.push('导入位置');
 if(!placement&&Number(row.role??ext.role??0)!==0)unsupported.push('消息身份');
 if([row.sticky??ext.sticky,row.cooldown??ext.cooldown,row.delay??ext.delay].some(value=>Number(value)>0))unsupported.push('延迟或持续激活');
 if(row.constant===false&&!String(row.keywords??row.keys??row.key??'').trim())unsupported.push('缺少主关键词');
 if(row.caseSensitive===true||ext.caseSensitive===true||row.matchWholeWords===true||ext.matchWholeWords===true||row.scanDepth!=null||ext.scanDepth!=null)unsupported.push('自定义关键词扫描');
 if(useProbability&&!Number.isFinite(percent))unsupported.push('无效概率');
 if(![0,1,2,3].includes(logic))unsupported.push('次级匹配模式');
 return {original,unsupported,probability,logic,secondary:row.constant!==true&&row.selective!==false&&Array.isArray(secondary)?secondary.filter(key=>typeof key==='string'&&key.trim()):[]};
}

function worldBookDepth(original){
 const ext=original?.extensions??{};
 const position=original?.position??ext.position;
 if(![4,'4','at_depth'].includes(position)&&![4,'4','at_depth'].includes(ext.position))return null;
 const depth=Number(original?.depth??ext.depth??4);
 const role=['system','user','assistant'][Number(original?.role??ext.role??0)];
 return Number.isSafeInteger(depth)&&depth>=0&&role?{depth,role}:null;
}

export function worldBookImportPlacement(entry){
 const rules=entry?.importRules;
 const placement=worldBookDepth(rules?.original);
 // Recalculate support for V1000 imports without changing the saved source.
 const unsupported=(rules?.unsupported??[]).filter(reason=>!placement||!['导入位置','消息身份'].includes(reason));
 return {placement,unsupported};
}

export function worldBookRoleIds(entry){
 return Array.isArray(entry?.roleIds)?[...new Set(entry.roleIds.filter(id=>typeof id==='string'&&id.trim()))]:[];
}
export function worldBookAppliesToRole(entry,roleId){
 return entry?.scope!=='roles'||worldBookRoleIds(entry).includes(String(roleId??''));
}
export function worldBookBinding(entry,roleId,allRoleIds=[]){
 if(entry?.scope==='global')return {scope:'global',roleIds:[]};
 return {scope:'roles',roleIds:entry?.scope==='roles'?worldBookRoleIds(entry):roleId==null?[]:[String(roleId)]};
}
export function bindWorldBookEntry(entry,scope,roleIds,ownerId){
 const {roleIds:oldIds,sharedBefore,...rest}=entry;
 if(scope==='global')return {...rest,scope:'global'};
 const ids=worldBookRoleIds({roleIds});
 if(!ids.length)throw Error('请至少绑定一个角色');
 return ids.length===1&&ids[0]===String(ownerId)?{...rest,scope:'role'}:{...rest,scope:'roles',roleIds:ids};
}
export function appendWorldBookImports(existing,imported){
 const key=r=>JSON.stringify([r.scope==='global'?'global':r.scope==='roles'?'roles':'role',worldBookRoleIds(r).slice().sort(),r.title,r.body,r.keywords??'',worldBookPosition(r),r.importRules?.original??null]);
 const seen=new Set(existing.map(key)),added=[];
 for(const r of imported){const k=key(r);if(!seen.has(k)){seen.add(k);added.push(r)}}
 return {entries:[...existing,...added],added};
}

export function worldBookPosition(entry){
 return entry?.position==='before'?'before':'after';
}

export function worldBookAlwaysOn(entry){
 return !String(entry.keywords??'').trim()&&!entry.importRules?.secondary?.length&&(entry.importRules?.probability??100)===100&&!worldBookImportPlacement(entry).placement&&!worldBookImportPlacement(entry).unsupported.length;
}

export function splitWorldBookEntries(entries){
 const shared=[],personal=[];
 const counts={before:0,after:0};
 for(const {sharedBefore,...entry} of entries){
  const position=worldBookPosition(entry);
  if(entry.scope==='global'||entry.scope==='roles'){
   shared.push(entry.scope==='roles'?{...entry,scope:'roles',roleIds:worldBookRoleIds(entry)}:{...entry,scope:'global'});
   counts[position]++;
  }else{
   personal.push({...entry,scope:'role',sharedBefore:counts[position]});
  }
 }
 return {shared,personal};
}

// Ownership and activation are independent. Preserve stored ownership; older
// account-level entries cannot reliably be attributed to their original role.
export function migrateSharedWorldBook(data){
 const normalize=(entries,scope)=>Array.isArray(entries)?entries.every(entry=>entry&&entry.scope===scope)?entries:entries.filter(Boolean).map(entry=>({...entry,scope})):[];
 data.sharedWorldBook=Array.isArray(data.sharedWorldBook)?data.sharedWorldBook.every(e=>e&&['global','roles'].includes(e.scope))?data.sharedWorldBook:data.sharedWorldBook.filter(Boolean).map(e=>e.scope==='roles'?{...e,roleIds:worldBookRoleIds(e)}:{...e,scope:'global'}):[];
 for(const role of data.cards){
  if(Array.isArray(role.worldBook))role.worldBook=normalize(role.worldBook,'role');
 }
}

export function orderedWorldBookEntries(shared,personal,roleId,{includeUnbound=false}={}){
 const entries=[];
 for(const position of ['before','after']){
  const common=(Array.isArray(shared)?shared:[]).filter(entry=>entry&&worldBookPosition(entry)===position).map(entry=>entry.scope==='global'||entry.scope==='roles'?entry:{...entry,scope:'global'});
  const slots=Array.from({length:common.length+1},()=>[]);
  for(const entry of Array.isArray(personal)?personal:[]){
   if(!entry||worldBookPosition(entry)!==position)continue;
   const slot=Number.isInteger(entry.sharedBefore)?Math.max(0,Math.min(common.length,entry.sharedBefore)):common.length;
   slots[slot].push(entry.scope==='role'?entry:{...entry,scope:'role'});
  }
  for(const [i,slot] of slots.entries()){
   entries.push(...slot);
   if(i<common.length&&(includeUnbound||worldBookAppliesToRole(common[i],roleId)))entries.push(common[i]);
  }
 }
 return entries;
}

// Offline prose scans complete recent chapters; preserve saved order and scope.
export function offlineWorldBookContext(entries,messages){
 const rows=Array.isArray(messages)?messages:[];
 const query=rows.slice(-7).map(r=>typeof r==='string'?r:String(r?.content??'')).join('\n');
 return worldBookContext(entries,query,{raw:true,keywordLimit:Infinity});
}

export function worldBookContext(entries,message,{raw=false,keywordLimit=8,renderText=value=>value,roll=Math.random,diagnostics=false,includeDepth=false}={}){
 const context={before:'',after:''};
 let count=0;
 const omitted=[],depthEntries=[];
 if(!Array.isArray(entries))return raw?{...context,count}:context;
 const text=String(message??'').toLowerCase();
 let remainingMatches=keywordLimit;
 for(const position of Object.keys(context)){
  const references=[];
  for(const entry of entries){
   if(!entry||worldBookPosition(entry)!==position)continue;
   const rules=entry.importRules;
   const skip=reason=>{if(diagnostics)omitted.push({title:entry.title,reason})};
   if(!entry.enabled){skip('已停用');continue}
   const {placement,unsupported}=worldBookImportPlacement(entry);
   if(unsupported.length){skip('暂不支持：'+unsupported.join('、'));continue}
   if(placement&&!includeDepth){skip('仅在线上 N3 私聊按深度注入');continue}
   const matches=key=>{const rendered=renderText(key).trim().toLowerCase();return Boolean(rendered)&&text.includes(rendered)};
   const keywords=String(entry.keywords??'').split(/[,，、]+/).filter(key=>key.trim());
   const secondary=rules?.secondary??[];
   if(keywords.length&&!keywords.some(matches)){skip('主关键词未匹配');continue}
   if(secondary.length){
    const some=secondary.some(matches),all=secondary.every(matches);
    if(![some,!all,!some,all][rules.logic]){skip('次级条件未匹配');continue}
   }
   const conditional=keywords.length||secondary.length;
   if(conditional&&!remainingMatches){skip('超过关键词条目上限');continue}
   const probability=rules?.probability??100;
   if(probability<=0||probability<100&&roll(entry)*100>=probability){skip('概率未触发');continue}
   if(conditional)remainingMatches--;
   count++;
   const content=renderText(entry.body);
   if(placement){depthEntries.push({...placement,title:entry.title,content});continue}
   references.push({title:entry.title,content,...(raw?{scope:entry.scope==='global'?'global':'role'}:{})});
  }
  if(references.length)context[position]=raw?references.map(entry=>'【'+(entry.scope==='global'?'全局世界书':'当前角色世界书')+'：'+entry.title+'】\n'+entry.content).join('\n\n'):JSON.stringify(references);
 }
 return raw?{...context,count,...(diagnostics?{omitted}:{}),...(includeDepth?{depthEntries}:{})}:context;
}

export function calendarMarkup(now=new Date()){
 const month=now.getMonth(),year=now.getFullYear(),today=now.getDate();
 const offset=(new Date(year,month,1).getDay()+6)%7;
 const days=new Date(year,month+1,0).getDate();
 const labels=['一','二','三','四','五','六','日'].map(day=>'<span class="beCalendarWeek">'+day+'</span>');
 const blanks=Array.from({length:offset},()=>'<span aria-hidden="true"></span>');
 const dates=Array.from({length:days},(_,i)=>'<span'+(i+1===today?' aria-current="date"':'')+'>'+(i+1)+'</span>');
 return '<div class="beCalendarHeading"><strong>'+year+' 年 '+(month+1)+' 月</strong>'+tablerSvg('calendar')+'</div>'+
  '<div class="beCalendarDays">'+[...labels,...blanks,...dates].join('')+'</div>';
}
export function openDesktopNote(text,onSave,font='serif'){
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel beNoteEditor';
 dialog.innerHTML='<form><label>桌面便签<textarea name="note" rows="5" maxlength="240"></textarea></label><label>字体<select name="font">'+widgetFontOptions()+'</select></label><p role="status"></p><button type="submit">保存</button><button data-close type="button">取消</button></form>';
 document.body.append(dialog);
 const form=dialog.querySelector('form');
 form.elements.note.value=text;form.elements.font.value=normalizeWidgetFont(font);
 const previewFont=()=>form.elements.note.style.fontFamily=widgetFontFamily(form.elements.font.value);form.elements.font.onchange=previewFont;previewFont();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 form.onsubmit=async e=>{
  e.preventDefault();
  const submit=form.querySelector('[type=submit]');
  submit.disabled=true;
  try{await onSave(form.elements.note.value.trim(),normalizeWidgetFont(form.elements.font.value));dialog.close()}
  catch(error){form.querySelector('[role=status]').textContent=error.message||'保存失败';submit.disabled=false}
 };
 dialog.showModal();
}

export function attachDesktopDrag(root,initialPage,onPage,onMove,savedGrid=[],legacySide='left',{angles={},onRotate}={}){
 const viewport=root.querySelector('.beDesktopPages'),dock=root.querySelector('.beDock');
 const pages=[...viewport.children],grids=pages.map(p=>p.querySelector('.beApps'));
 const tiles=new Map([...grids.flatMap(g=>[...g.children]),...dock.children].map(t=>[t.dataset.desktopItem,t]));
 let dockIds=[...dock.children].map(t=>t.dataset.desktopItem);
 const initial=grids.map(g=>[...g.children].map(t=>t.dataset.desktopItem));
 let layout=[],rows=1,cell=1,gap=10,active=0,press=null,suppress=0,settling=false,rotationPanel=null;
 let widgetAngles={...angles},lastFitWidth=0,lastFitHeight=0,shown=-1,scrollTimer=0;
 function applyAngle(id){const tile=tiles.get(id);if(tile){const angle=appIds.includes(id)?0:normalizeWidgetAngle(widgetAngles[id]);tile.style.rotate=angle?angle+'deg':'';tile.style.transformOrigin='50% 50%'}}
 function openRotation(id){
  if(rotationPanel||!onRotate||appIds.includes(id))return;
  const tile=tiles.get(id),original=normalizeWidgetAngle(widgetAngles[id]);if(!tile)return;
  const originalLayout=layout.map(q=>({...q})),stacked=originalLayout.find(q=>q.id===id&&q.stackOn);
  const panel=document.createElement('section');panel.className='beWidgetRotationPanel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','旋转组件');
  const box=tile.getBoundingClientRect(),area=root.getBoundingClientRect();if(box.top+box.height/2>area.top+area.height/2)panel.dataset.position='top';
  panel.innerHTML='<div class="beRotationHeader"><strong>旋转组件</strong><output>0°</output></div><div class="beRotationControls"><div class="beRotationDial" aria-hidden="true"><i></i><span>↻</span></div><div class="beRotationRange"><label>自由角度</label><input type="range" min="0" max="359.9" step="0.1" aria-label="组件旋转角度"><small>拖动圆盘或滑杆</small></div></div><div class="beRotationActions"><button type="button" data-action="reset">归零</button><button type="button" data-action="cancel">取消</button><button type="button" data-action="save">完成</button></div><small class="beRotationStatus" role="status"></small>';
  const dial=panel.querySelector('.beRotationDial'),range=panel.querySelector('input'),output=panel.querySelector('output'),status=panel.querySelector('.beRotationStatus'),actions=[...panel.querySelectorAll('button')];
  let value=original,busy=false,drag=null,stackInputs=[];
  if(stacked){
   const controls=document.createElement('div');controls.className='beStackPositionControls';
   controls.innerHTML='<small>叠放位置（可跨出底层组件边缘）</small><label>大小 <output></output><input type="range" min="35" max="100" step="1" aria-label="叠放大小"></label><label>横向位置<input type="range" min="0" max="1000" step="1" aria-label="叠放横向位置"></label><label>纵向位置<input type="range" min="0" max="1000" step="1" aria-label="叠放纵向位置"></label>';
   panel.querySelector('.beRotationActions').before(controls);
   stackInputs=[...controls.querySelectorAll('input')];
   const initialScale=normalizeStackScale(stacked.stackScale),travel=stackRange(id,stacked.stackOn,initialScale);
   stackInputs[0].value=String(Math.round(initialScale*100));
   stackInputs[1].value=String(Math.round((stacked.stackCol-travel.minCol)/(travel.maxCol-travel.minCol)*1000));
   stackInputs[2].value=String(Math.round((stacked.stackRow-travel.minRow)/(travel.maxRow-travel.minRow)*1000));
   controls.querySelector('output').textContent=stackInputs[0].value+'%';
   const previewStack=()=>{
    const scale=Number(stackInputs[0].value)/100,room=stackRange(id,stacked.stackOn,scale);
    const parent=originalLayout.find(q=>q.id===stacked.stackOn),parentScale=stackVisualScale(originalLayout,parent.id);
    const next=gridStackAttach(originalLayout,id,parent.id,parent.row+(room.minRow+(room.maxRow-room.minRow)*Number(stackInputs[2].value)/1000)*parentScale,parent.col+(room.minCol+(room.maxCol-room.minCol)*Number(stackInputs[1].value)/1000)*parentScale,scale,{free:true});
    if(next){layout=next;render()}
    controls.querySelector('output').textContent=stackInputs[0].value+'%';
   };
   stackInputs.forEach(el=>el.addEventListener('input',previewStack));
  }
  function preview(next){value=normalizeWidgetAngle(next);widgetAngles=setWidgetAngle(widgetAngles,id,value);applyAngle(id);dial.style.setProperty('--rotation-angle',value+'deg');range.value=String(value);output.textContent=value+'°'}
  function close(restore){if(restore)preview(original);if(restore&&stacked){layout=originalLayout;render()}panel.remove();delete tile.dataset.beRotating;delete root.dataset.rotationEditing;rotationPanel=null}
  rotationPanel={cancel:()=>{if(!busy)close(true)}};root.dataset.rotationEditing='true';tile.dataset.beRotating='true';root.append(panel);preview(original);
  function point(e){const r=dial.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;if(Math.hypot(dx,dy)>5)preview(Math.atan2(dx,-dy)*180/Math.PI)}
  dial.addEventListener('pointerdown',e=>{if(busy||e.button!==0)return;drag=e.pointerId;dial.setPointerCapture(e.pointerId);point(e);e.preventDefault()});
  dial.addEventListener('pointermove',e=>{if(drag===e.pointerId)point(e)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(event,e=>{if(drag===e.pointerId)drag=null});
  range.addEventListener('input',()=>preview(Number(range.value)));
  actions[0].onclick=()=>preview(0);actions[1].onclick=()=>close(true);
  actions[2].onclick=async()=>{if(busy)return;busy=true;range.disabled=true;stackInputs.forEach(el=>el.disabled=true);actions.forEach(b=>b.disabled=true);status.textContent='保存中…';try{if(stacked)await onRotate(id,value,layout);else await onRotate(id,value);close(false)}catch(e){status.textContent='保存失败，请重试';busy=false;range.disabled=false;stackInputs.forEach(el=>el.disabled=false);actions.forEach(b=>b.disabled=false)}};
 }

 function addPage(){
  const p=document.createElement('section'),g=document.createElement('div');
  p.className='beDesktopPage';g.className='beApps';g.style.setProperty('--be-grid-cell',cell+'px');g.style.setProperty('--be-grid-gap',gap+'px');p.append(g);viewport.append(p);pages.push(p);grids.push(g);
 }
 function show(i){
  active=Math.max(0,Math.min(i,pages.length-1));
  pages.forEach((p,j)=>{const inactive=j!==active;if(p.inert!==inactive)p.inert=inactive});
  if(shown!==active){shown=active;onPage(active,layout.find(p=>p.page===active)?.id)}
 }
 function turn(i,smooth=false){i=Math.max(0,Math.min(i,pages.length-1));viewport.scrollTo({left:i*viewport.clientWidth,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});show(i)}
 function render(){
  while(pages.length<=Math.max(1,...layout.map(p=>p.page)))addPage();
  for(const g of grids){g.style.setProperty('--be-grid-cell',cell+'px');g.style.setProperty('--be-grid-gap',gap+'px')}
  for(const p of layout){
   const tile=tiles.get(p.id),grid=grids[p.page];
   if(tile&&tile.parentElement!==grid)grid.append(tile);
  }
  const columnSteps=grids.map(grid=>(grid.clientWidth+gap)/4),step=cell+gap;
  for(const p of layout){
   const t=tiles.get(p.id);if(!t)continue;
   const baseCol=Math.max(0,Math.min(4-p.cols,Math.floor(p.col+1e-8))),baseRow=Math.max(0,Math.min(rows-p.rows,Math.floor(p.row+1e-8))),colStep=columnSteps[p.page];
   const {x,y,scale}=stackPixelRect(layout,p.id,colStep,step,gap),w=p.cols*colStep-gap,h=p.rows*step-gap;
   t.style.gridColumn=(baseCol+1)+' / span '+p.cols;t.style.gridRow=(baseRow+1)+' / span '+p.rows;
   t.style.translate=p.stackOn?(x-baseCol*colStep-(1-scale)*w/2)+'px '+(y-baseRow*step-(1-scale)*h/2)+'px':'';
   t.style.scale=scale<1?String(scale):'';t.dataset.beStackScale=String(scale);
   t.style.zIndex=p.stackOn?String(10+stackDepth(layout,p.id)*(layout.length+1)+layout.indexOf(p)):layout.some(q=>q.stackOn===p.id)?'1':'';
   if(p.stackOn)t.dataset.beStacked='true';else delete t.dataset.beStacked;applyAngle(p.id);
  }
  for(const id of dockIds){const t=tiles.get(id);t.style.gridColumn='';t.style.gridRow='';t.style.zIndex='';t.style.rotate='';t.style.translate='';t.style.scale='';delete t.dataset.beStackScale;delete t.dataset.beStacked;dock.append(t)}
  dock.dataset.empty=String(!dockIds.length);
 }
 function fit(source){
  const width=grids[0].clientWidth,height=viewport.clientHeight;
  if(!width||!height||width===lastFitWidth&&height===lastFitHeight)return;
  lastFitWidth=width;lastFitHeight=height;
  // The tallest installed component must fit at least one page, even on short screens.
  ({gap,cell,rows}=desktopGridMetrics(width,height,[...tiles.keys()]));
  source=normalizeStackGrid(source,new Set([...tiles.keys()].filter(id=>!dockIds.includes(id))));
  const attached=new Set(source.filter(q=>q.stackOn).map(q=>q.id));
  const next=[],used=new Set();
  for(const q of source){
   if(!tiles.has(q.id)||dockIds.includes(q.id)||used.has(q.id)||attached.has(q.id))continue;
   const [cols,h]=desktopSpan(q.id),p={id:q.id,page:q.page,row:q.row,col:q.col,cols,rows:h};
   if(gridFits(next.filter(x=>x.page===p.page),p,rows)){next.push(p);used.add(p.id)}
  }
  for(const [page,ids] of initial.entries())for(const id of ids){
   if(used.has(id)||dockIds.includes(id)||attached.has(id))continue;
   let n=source.find(q=>q.id===id)?.page??page,slot;
   while(!(slot=gridFirst(next.filter(x=>x.page===n),id,rows,id==='todo'&&legacySide==='right'?2:0)))n++;
   next.push({...slot,page:n});used.add(id);
  }
  layout=resolveStackLayout(next,source);render();turn(active);
 }
 fit(savedGrid);turn(initialPage);
 const observer=new ResizeObserver(()=>{if(!root.isConnected){observer.disconnect();return}if(!press&&!settling&&!rotationPanel)fit(layout)});
 observer.observe(viewport);
 function settlePage(){
  clearTimeout(scrollTimer);scrollTimer=0;
  if(!root.isConnected||press?.ghost)return;
  const width=viewport.clientWidth,left=viewport.scrollLeft;
  delete root.dataset.bePaging;
  if(width)show(Math.round(left/width));
 }
 viewport.addEventListener('scroll',()=>{
  if(press?.ghost)return;
  clearTimeout(scrollTimer);
  if(!scrollTimer)root.dataset.bePaging='true';
  scrollTimer=setTimeout(settlePage,100);
 },{passive:true});
 viewport.addEventListener('scrollend',()=>{if(scrollTimer)settlePage()},{passive:true});
 const tileOf=t=>t?.closest?.('[data-desktop-item]');
 function begin(t,x,y,id,mouse){
  if(!t||press||settling||rotationPanel)return;
  const fromDock=t.parentElement===dock;
  const p=fromDock?{id:t.dataset.desktopItem,page:active,cols:1,rows:1}:layout.find(q=>q.id===t.dataset.desktopItem);if(!p||p.page!==active)return;
  press={t,p,x,y,sx:x,sy:y,id,mouse,page:p.page,fromDock,original:layout.map(q=>({...q})),originalDock:[...dockIds]};
  press.timer=setTimeout(()=>{
   if(!press||!root.isConnected)return;
   const a=press,b=widgetGridRect(t);a.dx=a.sx-b.left;a.dy=a.sy-b.top;
   a.ghost=document.createElement('div');a.ghost.inert=true;a.ghost.className='beDragGhost';a.ghost.style.width=b.width+'px';a.ghost.style.height=b.height+'px';root.append(a.ghost);
   a.ghost.style.zIndex='3050';a.ghost.style.overflow='visible';a.ghost.style.transformOrigin='top left';
   a.group=stackSubtree(a.original,a.p.id);
   for(const id of a.group){const member=tiles.get(id);if(!member)continue;
    const r=widgetGridRect(member),copy=member.cloneNode(true);copy.removeAttribute('data-desktop-item');copy.removeAttribute('data-be-dragging');copy.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));copy.removeAttribute('id');
    const scale=Number(member.dataset.beStackScale)||1,w=member.offsetWidth||r.width,h=member.offsetHeight||r.height;
    Object.assign(copy.style,{position:'absolute',left:(r.left-b.left-(1-scale)*w/2)+'px',top:(r.top-b.top-(1-scale)*h/2)+'px',width:w+'px',height:h+'px',maxWidth:'none',maxHeight:'none',margin:'0',gridColumn:'',gridRow:'',translate:'none',scale:String(scale),zIndex:String(10+stackDepth(a.original,id)*(a.original.length+1)+a.original.findIndex(q=>q.id===id)),pointerEvents:'none'});a.ghost.append(copy);member.dataset.beDragging='true';
   }
   root.dataset.dragging='true';window.getSelection()?.removeAllRanges();
   if(mouse)try{root.setPointerCapture(id)}catch{}
   a.frame=requestAnimationFrame(tick);
  },365);
 }
 function tick(now){
  const a=press;if(!a?.ghost)return;
  if(!root.isConnected){finish(false);return}
  const box=viewport.getBoundingClientRect(),db=dock.getBoundingClientRect();
  const inDock=a.x>=db.left&&a.x<=db.right&&a.y>=db.top&&a.y<=db.bottom;
  const edge=a.everMoved&&!inDock&&!a.stackHost&&a.x>box.right-30?1:a.everMoved&&!inDock&&!a.stackHost&&a.x<box.left+30?-1:0;
  if(edge!==a.edge){a.edge=edge;a.edgeAt=now}
  if(edge&&now-a.edgeAt>650){
   if(edge===1&&!pages[a.page+1]&&!a.newPage){addPage();a.newPage=true}
   if(pages[a.page+edge]){a.page+=edge;a.edgeAt=now;turn(a.page,true)}
  }
  a.ghost.style.transform='translate3d('+(a.x-a.dx)+'px,'+(a.y-a.dy)+'px,0) scale(1)';
  const g=grids[a.page],b=g.getBoundingClientRect(),step=cell+gap,colStep=(g.clientWidth+gap)/4;
  const left=b.left+viewport.scrollLeft-a.page*viewport.clientWidth;
  const rawCol=(a.x-a.dx-left)/colStep,rawRow=(a.y-a.dy-b.top)/step;
  const col=Math.max(0,Math.min(4-a.p.cols,Math.round(rawCol))),row=Math.max(0,Math.min(rows-a.p.rows,Math.round(rawRow)));
  const inside=a.x>=box.left&&a.x<=box.right&&a.y>=box.top&&a.y<=box.bottom;
  const moved=Math.hypot(a.x-a.sx,a.y-a.sy)>2||a.page!==a.p.page;
  const candidate=inside&&moved&&!inDock?gridStackCandidate(a.original,a.p.id,a.page,rawRow,rawCol,(a.y-b.top)/step,(a.x-left)/colStep,{free:true}):null;
  if(a.stackHost!==candidate?.parent){
   if(a.stackHost)delete tiles.get(a.stackHost)?.dataset.beStackTarget;
   a.stackHost=candidate?.parent;
  }
  const ready=!!candidate;
  if(ready){const target=stackPixelRect(candidate.layout,a.p.id,colStep,step,gap),ratio=target.scale/stackVisualScale(a.original,a.p.id);a.ghost.style.transform='translate3d('+(left+target.x)+'px,'+(b.top+target.y)+'px,0) scale('+ratio+')'}
  if(candidate){tiles.get(candidate.parent).dataset.beStackTarget='ready';root.dataset.stackHint='ready';root.querySelector('.beDesktopLive').textContent='松手放置组件'}
  else delete root.dataset.stackHint;
  a.target=!moved&&!a.fromDock?a.original:ready?candidate.layout:inside?gridStackMove(a.original,a.p.id,a.page,row,col,rows):null;
  a.targetDock=a.originalDock.filter(id=>id!==a.p.id);
  if(inDock&&dockApps.some(([id])=>id===a.p.id)){
   const peers=[...dock.children].filter(t=>t!==a.t);
   let index=peers.findIndex(t=>{const r=t.getBoundingClientRect();return a.x<r.left+r.width/2});
   if(index<0)index=peers.length;
   if(a.targetDock.length<dockLimit){
    a.targetDock.splice(index,0,a.p.id);a.target=a.original.filter(q=>q.id!==a.p.id);
   }else if(!a.fromDock){
    const swap=a.targetDock[Math.min(index,dockLimit-1)];
    a.targetDock[Math.min(index,dockLimit-1)]=a.p.id;
    a.target=a.original.map(q=>q.id===a.p.id?{...q,id:swap}:q);
   }
  }
  dock.dataset.drop=String(inDock&&!!a.target);
  a.frame=requestAnimationFrame(tick);
 }
 function finish(drop){
  const a=press;if(!a)return false;
  if(drop&&a.ghost&&root.isConnected){cancelAnimationFrame(a.frame);tick(performance.now())}
  press=null;clearTimeout(a.timer);if(!a.ghost)return false;
  cancelAnimationFrame(a.frame);a.ghost.remove();for(const id of a.group??[a.p.id]){const t=tiles.get(id);if(t)delete t.dataset.beDragging}if(a.stackHost){const t=tiles.get(a.stackHost);if(t)delete t.dataset.beStackTarget}delete root.dataset.stackHint;delete root.dataset.dragging;delete dock.dataset.drop;
  if(a.mouse&&root.hasPointerCapture?.(a.id))root.releasePointerCapture(a.id);
  suppress=Date.now()+450;
  if(drop&&!a.everMoved&&a.page===a.p.page&&!a.fromDock&&!appIds.includes(a.p.id)&&onRotate){openRotation(a.p.id);return true}
  if(drop&&a.target){layout=a.target;dockIds=a.targetDock;if(a.newPage&&!layout.some(q=>q.page===pages.length-1)){pages.pop().remove();grids.pop()}render();turn(a.page);settling=true;
   const order=pages.map((_,i)=>layout.filter(q=>q.page===i).sort((a,b)=>a.row-b.row||a.col-b.col).map(q=>q.id));
   Promise.resolve(onMove(order,a.p.id,a.p.id==='todo'?(layout.find(q=>q.id==='todo')?.col>=2?'right':'left'):legacySide,layout,dockIds)).finally(()=>settling=false);
  }else{if(a.newPage){const last=pages.pop();grids.pop();last.remove()}turn(a.p.page)}
  return true;
 }
 function move(x,y){if(!press)return false;if(!press.ghost&&Math.hypot(x-press.sx,y-press.sy)>9){finish(false);return false}if(Math.hypot(x-press.sx,y-press.sy)>2)press.everMoved=true;press.x=x;press.y=y;return !!press.ghost}
 root.addEventListener('touchstart',e=>{if(e.touches.length!==1){finish(false);return}const t=e.changedTouches[0];begin(tileOf(e.target),t.clientX,t.clientY,t.identifier,false)},{passive:true});
 root.addEventListener('touchmove',e=>{const t=[...e.touches].find(t=>t.identifier===press?.id);if(rotationPanel&&!e.target.closest('.beWidgetRotationPanel')){if(e.cancelable)e.preventDefault();return}if(t&&!press.mouse&&move(t.clientX,t.clientY)&&e.cancelable)e.preventDefault()},{passive:false});
 root.addEventListener('touchend',e=>{const t=press&&!press.mouse&&[...e.changedTouches].find(t=>t.identifier===press.id);if(t){if(press.ghost)move(t.clientX,t.clientY);if(finish(true)&&e.cancelable)e.preventDefault()}},{passive:false});
 root.addEventListener('touchcancel',()=>finish(false));
 root.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.button===0)begin(tileOf(e.target),e.clientX,e.clientY,e.pointerId,true)});
 root.addEventListener('pointermove',e=>{if(press?.mouse&&press.id===e.pointerId&&move(e.clientX,e.clientY))e.preventDefault()});
 root.addEventListener('pointerup',e=>{if(press?.mouse&&press.id===e.pointerId){if(press.ghost)move(e.clientX,e.clientY);finish(true)}});
 for(const type of ['pointercancel','lostpointercapture'])root.addEventListener(type,()=>{if(press?.mouse)finish(false)});
 root.addEventListener('pointerleave',()=>{if(press?.mouse&&!press.ghost)finish(false)});
 for(const type of ['contextmenu','selectstart','dragstart'])root.addEventListener(type,e=>{if(tileOf(e.target))e.preventDefault()});
 root.addEventListener('click',e=>{if(e.target.closest('.beWidgetRotationPanel'))return;if(rotationPanel||Date.now()<suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}},true);
 viewport.addEventListener('be-widget-page',e=>{if(!rotationPanel&&!press?.ghost&&!settling&&[-1,1].includes(e.detail))turn(active+e.detail)});
 viewport.addEventListener('be-widget-swipe',()=>{if(press&&!press.ghost)finish(false)});
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&rotationPanel){e.preventDefault();rotationPanel.cancel()}else if(e.key==='Escape'&&press){e.preventDefault();finish(false)}});
 return {dispose(){
  observer.disconnect();
  clearTimeout(scrollTimer);delete root.dataset.bePaging;
  clearTimeout(press?.timer);
  cancelAnimationFrame(press?.frame);
  press=null;
 }};
}

// Tabler Icons by Paweł Kuna, MIT. See tabler-icons-LICENSE.txt.
const tabler={
 phone:'<path d="M5 4h4l2 5-3 2a14 14 0 0 0 5 5l2-3 5 2v4c0 1-1 2-2 2C9 20 4 15 3 6c0-1 1-2 2-2Z"/>',
 browser:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4 4-2Z"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8V5l14-3v3m4 6h-6v5h6m-4-2h.01"/>',
 maps:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
 music:'<path d="M9 18V5l12-2v13M9 8l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
 multiplayer:'<circle cx="12" cy="7" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2M3 8a3 3 0 0 0 1 6m17-6a3 3 0 0 1-1 6M2 20v-2a4 4 0 0 1 3-4m17 6v-2a4 4 0 0 0-3-4"/>',
 appstore:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 16 12 6l5 10M8.5 13h7"/>',
 reading:'<path d="M12 6C8 3 4 4 3 5v14c3-2 6-2 9 0 3-2 6-2 9 0V5c-1-1-5-2-9 1Zv13"/>',
 studyroom:'<path d="M4 15h16M6 15v6m12-6v6M9 15V5h8l3 6H6l3-6M12 11v4"/>',
 pointshop:'<path d="M4 9h16v12H4zM3 6h18v3H3zM12 6v15M12 6C3 6 6-2 12 6Zm0 0c9 0 6-8 0 0Z"/>',
 shopping:'<path d="M4 8h16l1 13H3L4 8Zm4 0V6a4 4 0 0 1 8 0v2"/>',
 couplespace:'<path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6l-8 8Z"/><path d="m8 12 2 2 4-4"/>',
 cognitivehub:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
 aperture:'<circle cx="12" cy="12" r="9"/><path d="m14.3 3.3 3.1 5.4m3.3 1h-6.2m3.8 8.6-3.1-5.4m-5.5 7.8-3.1-5.4m-3.3-1h6.2M5.7 5.7l3.1 5.4"/><path d="m10.1 8.7-1.9 3.3 1.9 3.3h3.8l1.9-3.3-1.9-3.3z"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
 social:"<path d=\"M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1\" />",
 outing:"<path d=\"M3 21a5.55 5.55 0 0 0 5.265 -3.795l.735 -2.205a8.775 8.775 0 0 1 8.325 -6h3.675\" /><path d=\"M20 9v12\" /><path d=\"M8 21v-3\" /><path d=\"M12 21v-10\" /><path d=\"M16 9.5v11.5\" /><path d=\"M15 3h5v3h-5l0 -3\" /><path d=\"M6 8l4 -3l2 2.5l-4 3l-1.8 -.5l-.2 -2\" />",
 creation:"<path d=\"m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z\"/><path d=\"m4 7.5 8 4.5 8-4.5M12 12v9M8 5.2l8 4.5\"/>",
 game:"<path d=\"M12 5h3.5a5 5 0 0 1 0 10h-5.5l-4.015 4.227a2.3 2.3 0 0 1 -3.923 -2.035l1.634 -8.173a5 5 0 0 1 4.904 -4.019h3.4\" /><path d=\"M14 15l4.07 4.284a2.3 2.3 0 0 0 3.925 -2.023l-1.6 -8.232\" /><path d=\"M8 9v2\" /><path d=\"M7 10h2\" /><path d=\"M14 10h2\" />",
 album:"<path d=\"M15 8h.01\" /><path d=\"M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12\" /><path d=\"M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5\" /><path d=\"M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3\" />",
 cards:"<path d=\"M3 7a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v10a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3l0 -10\" /><path d=\"M7 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M15 8l2 0\" /><path d=\"M15 12l2 0\" /><path d=\"M7 16l10 0\" />",
 masks:"<path d=\"M13.192 9h6.616a2 2 0 0 1 1.992 2.183l-.567 6.182a4 4 0 0 1 -3.983 3.635h-1.5a4 4 0 0 1 -3.983 -3.635l-.567 -6.182a2 2 0 0 1 1.992 -2.183\" /><path d=\"M15 13h.01\" /><path d=\"M18 13h.01\" /><path d=\"M15 16.5c1 .667 2 .667 3 0\" /><path d=\"M8.632 15.982a4.037 4.037 0 0 1 -.382 .018h-1.5a4 4 0 0 1 -3.983 -3.635l-.567 -6.182a2 2 0 0 1 1.992 -2.183h6.616a2 2 0 0 1 2 2\" /><path d=\"M6 8h.01\" /><path d=\"M9 8h.01\" /><path d=\"M6 12c.764 -.51 1.528 -.63 2.291 -.36\" />",
 individual:"<path d=\"M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-11a1 1 0 0 1 -1 -1v-14a1 1 0 0 1 1 -1m3 0v18\" /><path d=\"M13 8l2 0\" /><path d=\"M13 12l2 0\" />",
 research:"<path d=\"M9 3l6 0\" /><path d=\"M10 9l4 0\" /><path d=\"M10 3v6l-4 11a.7 .7 0 0 0 .5 1h11a.7 .7 0 0 0 .5 -1l-4 -11v-6\" />",
 settings:"<path d=\"M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065\" /><path d=\"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" />",
 beautify:"<path d=\"M12 21a9 9 0 0 1 0 -18c4.97 0 9 3.582 9 8c0 1.06 -.474 2.078 -1.318 2.828c-.844 .75 -1.989 1.172 -3.182 1.172h-2.5a2 2 0 0 0 -1 3.75a1.3 1.3 0 0 1 -1 2.25\" /><path d=\"M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /><path d=\"M11.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /><path d=\"M15.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" />",
 worldbook:'<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14"/><path d="M6 9h3m6 0h3"/>',
 presets:'<path d="M4 6h16M4 12h16M4 18h16"/><path fill="var(--paper,#eeece7)" d="M7 4v4m9 2v4m-6 2v4"/>',
 inspectphone:'<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M12 18h.01M9 6h6m-6 4h6m-6 3h4"/>',
 diary:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18m3-13h4m-4 4h4m-4 4h2"/>',
 memorybucket:'<path d="M5 8h14l-2 12H7L5 8Zm3 0a4 4 0 0 1 8 0m-5 5h2m-1-1v2"/>',
 homestead:'<path d="m3 11 9-8 9 8M5 10v10h14V10m-9 10v-6h4v6"/>',
 xfeed:'<path d="M3 3h5l13 18h-5ZM3 21l7.5-8.5M14 9l6-6"/>',
 offstage:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m4-13h4m-4 4h4m-4 4h3"/>',
 offline:'<path d="M3 6h18v11H9l-6 4V6Z"/><path d="M7 10h10m-10 3h6"/>',
 health:'<path d="M20.8 5.2a5.5 5.5 0 0 0-7.8 0L12 6.3l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.9-9a5.5 5.5 0 0 0-.1-7.8Z"/><path d="M5 12h4l2-4 3 7 2-3h3"/>',
 schedule:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 4h3m-3 3h6"/>',
 calendar:"<path d=\"M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12\" /><path d=\"M16 3v4\" /><path d=\"M8 3v4\" /><path d=\"M4 11h16\" />",
 note:"<path d=\"M13 20l7 -7\" /><path d=\"M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7\" />",
};
let iconPaintSequence=0;
export function tablerSvg(name,style){
 // Only the two-tone negative material changes the stroke paint. The same
 // original glyph is kept on both halves; the gradient uses its full viewBox.
 let paint='currentColor',defs='';
 if(style==='negativefilm'){
  const id='beIconNegative-'+(++iconPaintSequence);
  paint='url(#'+id+')';
  defs='<defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="0"><stop offset="50%" stop-color="#f5f5f5"/><stop offset="50%" stop-color="#181818"/></linearGradient></defs>';
 }
 return '<svg viewBox="0 0 24 24" fill="none" stroke="'+paint+'" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+defs+(tabler[name]||'')+'</svg>';
}
