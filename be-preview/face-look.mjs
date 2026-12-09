// Save only parameters and device-local identifiers, never third-party source bytes.
const color=(v,d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
const number=(v,d,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:d));
const choice=(v,values,d)=>values.includes(v)?v:d;
const texture=v=>typeof v==='string'&&/^face:[a-f0-9]{64}$/.test(v)?v:null;
export const faceSources=Object.freeze([
 {id:'rocket',label:'ロケット工房 · 手绘瞳孔',url:'https://booth.pm/ja/items/7781100',status:'local-only'},
 {id:'inu',label:'#inu_u_goya · 水润软萌眼',url:'https://booth.pm/ja/items/7880557',status:'local-only'},
 {id:'inumamire',label:'inumamire · 软萌插画眼',url:'https://booth.pm/ja/items/8399372',status:'local-only'},
 {id:'heart',label:'もふ狂シュミル · 粉色爱心眼',url:'https://booth.pm/ja/items/7619069',status:'local-only'}
]);
export const eyeDefaults=Object.freeze({style:'original',iris:'#c58b9d',pupil:'#3e2630',pupilShape:'round',pupilSize:1,pupilX:0,pupilY:0,width:1,height:1,size:1,spacing:0,tilt:0,shape:'round',line:'#38252a',lineWidth:1,lashes:'soft',lowerLash:true,white:'#fffaf8',highlight:'jelly',highlightSize:1,highlightX:0,highlightY:0,highlightOpacity:1,irisFile:null,nuanceFile:null,nuanceOpacity:1,localTint:'off',pupilFile:null,highlightFile:null,lineFile:null,cropX:0,cropY:0,cropW:1,cropH:1,source:'rocket',importSide:'single'});
export function normalizeEye(v={}){v=v??{};
 const d=eyeDefaults,o={...d};
 for(const k of ['iris','pupil','line','white'])o[k]=color(v[k],d[k]);
 o.style=choice(v.style,['original','jelly','local'],'original');
 o.shape=choice(v.shape,['round','compact','half','smile'],'round');
 o.pupilShape=choice(v.pupilShape,['round','heart','star','none'],'round');
 o.highlight=choice(v.highlight,['jelly','oval','sparkle','none'],'jelly');
 o.lashes=choice(v.lashes,['soft','none','little'],'soft');o.lowerLash=v.lowerLash!==false;
 for(const k of ['size','width','height'])o[k]=number(v[k],1,.8,1.12);
 for(const k of ['pupilSize','highlightSize','lineWidth'])o[k]=number(v[k],1,.55,1.45);
 for(const k of ['pupilX','pupilY','highlightX','highlightY'])o[k]=number(v[k],0,-.22,.22);
 o.spacing=number(v.spacing,0,-.08,.08);o.tilt=number(v.tilt,0,-10,10);o.highlightOpacity=number(v.highlightOpacity,1,0,1);
 for(const k of ['irisFile','nuanceFile','pupilFile','highlightFile','lineFile'])o[k]=texture(v[k]);
 o.nuanceOpacity=number(v.nuanceOpacity,1,0,1);o.localTint=choice(v.localTint,['off','on'],'off');
 o.source=choice(v.source,faceSources.map(s=>s.id),'rocket');o.importSide=choice(v.importSide,['single','left','right'],'single');
 o.cropX=number(v.cropX,0,0,.95);o.cropY=number(v.cropY,0,0,.95);o.cropW=number(v.cropW,1,.05,1-o.cropX);o.cropH=number(v.cropH,1,.05,1-o.cropY);
 if(o.style==='local'&&!o.irisFile)o.style='original';
 return o;
}
// A separate open-eye silhouette. The older presets keep their exact geometry.
export function eyeShapeScale(e){return e.style==='original'?{x:1,y:1}:{x:e.size*e.width*(e.shape==='compact'?1.04:1),y:e.size*e.height*(e.shape==='compact'?.74:1)}}
export const browDefaults=Object.freeze({style:'original',color:'#68474c',length:1,thickness:1,position:0,angle:0,file:null});
export const cheekDefaults=Object.freeze({style:'original',color:'#ef9cac',range:1,opacity:.45,decoration:'none'});
export function normalizeFace(v={}){v=v??{};
 const b=v.brow??{},c=v.cheek??{};
 return {left:normalizeEye(v.left??{}),right:normalizeEye(v.right??{}),brow:{style:choice(b.style,['original','soft','straight','local'],'original'),color:color(b.color,browDefaults.color),length:number(b.length,1,.65,1.3),thickness:number(b.thickness,1,.6,1.6),position:number(b.position,0,-.18,.18),angle:number(b.angle,0,-16,16),file:texture(b.file)},cheek:{style:choice(c.style,['original','blush','none'],'original'),color:color(c.color,cheekDefaults.color),range:number(c.range,1,.6,1.2),opacity:number(c.opacity,.45,0,.8),decoration:choice(c.decoration,['none','freckles','tear-mole'],'none')},nose:choice(v.nose,['original','tiny','none'],'original'),mouth:choice(v.mouth,['original','smile','pout','small'],'original')};
}
export const defaultFace=()=>normalizeFace();
