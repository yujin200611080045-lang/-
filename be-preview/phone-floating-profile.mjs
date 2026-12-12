import {normalizeWidgetFont,widgetFontFamily} from './phone-widget-fonts.mjs?v=1';
// Four independent layered portrait / nameplate designs, sharing one editor.
export const profileStyles={
 offset:{label:'错层浮空',description:'半透明纸片 · 左上错层',color:'#d5dfd7',text:'#34483e',opacity:.88,blur:0,baseHeight:24,avatarSize:28,avatarY:43,avatarX:10},
 double:{label:'双重悬浮',description:'独立叠影 · 上下突出',color:'#e3dae1',text:'#51434f',opacity:.76,blur:0,baseHeight:20,avatarSize:30,avatarY:55,avatarX:10},
 image:{label:'全幅影像叠层',description:'双图拼贴 · 电影感',color:'#516c7b',text:'#ffffff',opacity:1,blur:0,baseHeight:24,avatarSize:29,avatarY:46,avatarX:10},
 glass:{label:'透明玻璃叠片',description:'无色玻璃 · 轻盈通透',color:'#ffffff',text:'#ffffff',opacity:.13,blur:8,baseHeight:23,avatarSize:28,avatarY:49,avatarX:10}
};
const safeImage=value=>typeof value==='string'&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(value)?value:'';
const safeText=(v,max)=>typeof v==='string'?v.slice(0,max):'';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const choice=(v,list,d)=>list.includes(v)?v:d;
export function normalizeFloatingProfile(a={}){
 const style=Object.hasOwn(profileStyles,a?.style)?a.style:'double',d=profileStyles[style];
 const n=(k,v,min,max)=>Number.isFinite(a?.[k])?Math.max(min,Math.min(max,a[k])):v;
 const color=(k,v)=>typeof a?.[k]==='string'&&/^#[0-9a-f]{6}$/i.test(a[k])?a[k]:v;
 return {style,source:choice(a?.source,['mask','role','custom'],'mask'),roleId:safeText(a?.roleId,160),name:safeText(a?.name,40),signature:safeText(a?.signature,140),avatar:safeImage(a?.avatar),background:safeImage(a?.background),
  color:color('color',d.color),textColor:color('textColor',d.text),signatureColor:color('signatureColor',d.text),opacity:n('opacity',d.opacity,0,1),photoOpacity:n('photoOpacity',1,0,1),blur:n('blur',d.blur,0,22),baseWidth:n('baseWidth',94,76,100),baseHeight:n('baseHeight',d.baseHeight,15,32),baseRadius:n('baseRadius',1,0,20),baseShadow:n('baseShadow',.28,0,.8),baseShadowOffset:n('baseShadowOffset',8,0,18),baseShadowBlur:n('baseShadowBlur',12,0,30),
  avatarSize:n('avatarSize',d.avatarSize,19,34),avatarX:n('avatarX',d.avatarX,2,20),avatarY:n('avatarY',d.avatarY,32,68),avatarRadius:n('avatarRadius',1,0,18),avatarRotation:n('avatarRotation',0,-15,15),avatarZoom:n('avatarZoom',1,1,3),avatarFocusX:n('avatarFocusX',50,0,100),avatarFocusY:n('avatarFocusY',50,0,100),avatarShadow:n('avatarShadow',.4,0,.85),avatarShadowOffset:n('avatarShadowOffset',8,0,18),avatarShadowBlur:n('avatarShadowBlur',12,0,30),
  nameFont:normalizeWidgetFont(a?.nameFont,'serif'),nameSize:n('nameSize',6,3,8),nameItalic:a?.nameItalic!==false,signatureFont:normalizeWidgetFont(a?.signatureFont,'sans-serif'),signatureSize:n('signatureSize',3,2.2,4.6),textX:n('textX',0,-8,10),textY:n('textY',50,33,67),align:choice(a?.align,['left','center','right'],'left'),scroll:a?.scroll===true};
}
export function applyProfileStyle(input,style){
 const previous=normalizeFloatingProfile(input),d=profileStyles[style];if(!d)return previous;
 return normalizeFloatingProfile({...previous,style,color:d.color,textColor:d.text,signatureColor:d.text,opacity:d.opacity,blur:d.blur,baseHeight:d.baseHeight,avatarSize:d.avatarSize,avatarY:d.avatarY,avatarX:d.avatarX});
}
export function resolveFloatingProfile(input,{mask,roles=[],roleSignature}={}){
 const a=normalizeFloatingProfile(input),role=a.source==='role'?roles.find(r=>String(r.id)===a.roleId):null;
 const profile=a.source==='mask'?mask:role;
 const name=a.source==='custom'?a.name:profile?.name;
 const signature=a.source==='custom'?a.signature:role?roleSignature?.(role)??role.signature:profile?.signature;
 return {name:safeText(name,40)|| (a.source==='role'?'请选择角色':'我的名片'),signature:safeText(signature,140),avatar:a.avatar||safeImage(profile?.avatar)};
}
export function floatingProfileMarkup(input,context={}){
 const a=normalizeFloatingProfile(input),p=resolveFloatingProfile(a,context);
 const x=Math.min(64,Math.max(30,a.avatarX+a.avatarSize+5+a.textX)),right=Math.max(3,(100-a.baseWidth)/2+3);
 const props={'--fp-color':a.color,'--fp-ink':a.textColor,'--fp-sign-ink':a.signatureColor,'--fp-opacity':a.opacity,'--fp-photo-opacity':a.photoOpacity,'--fp-blur':a.blur+'px','--fp-width':a.baseWidth+'%','--fp-height':a.baseHeight+'cqw','--fp-radius':a.baseRadius+'px','--fp-base-shadow':a.baseShadow,'--fp-base-offset':a.baseShadowOffset/3.5+'cqw','--fp-base-blur':a.baseShadowBlur/3.5+'cqw','--fp-avatar-size':a.avatarSize+'cqw','--fp-avatar-x':a.avatarX+'%','--fp-avatar-y':a.avatarY+'%','--fp-avatar-radius':a.avatarRadius+'px','--fp-avatar-rotate':a.avatarRotation+'deg','--fp-avatar-zoom':a.avatarZoom,'--fp-focus':a.avatarFocusX+'% '+a.avatarFocusY+'%','--fp-avatar-shadow':a.avatarShadow,'--fp-avatar-offset':a.avatarShadowOffset/3.5+'cqw','--fp-avatar-blur':a.avatarShadowBlur/3.5+'cqw','--fp-name-font':widgetFontFamily(a.nameFont),'--fp-name-size':a.nameSize+'cqw','--fp-name-style':a.nameItalic?'italic':'normal','--fp-sign-font':widgetFontFamily(a.signatureFont),'--fp-sign-size':a.signatureSize+'cqw','--fp-text-x':x+'%','--fp-text-right':right+'%','--fp-text-y':a.textY+'%','--fp-align':a.align};
 const sample='<svg class="beFPScenery" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle class="beFPSun" cx="73" cy="23" r="11"/><path class="beFPHill" d="M0 79L25 30L49 65L72 43L100 78V100H0Z"/><path class="beFPHillNear" d="M0 89L26 66L52 91L81 72L100 83V100H0Z"/></svg>';
 const title=escape(p.name),sig=escape(p.signature);
 return '<div class="beFPStage" data-fp-style="'+a.style+'" style="'+Object.entries(props).map(([k,v])=>k+':'+v).join(';')+'"><div class="beFPBase"><div class="beFPBaseColor"></div>'+(a.background?'<img class="beFPBackground" src="'+escape(a.background)+'" alt="" draggable="false">':a.style==='image'?'<div class="beFPDefaultScene">'+sample+'</div>':'')+'</div><div class="beFPAvatar">'+(p.avatar?'<img src="'+escape(p.avatar)+'" alt="" draggable="false">':sample)+'</div><div class="beFPText"><strong class="beFPName" title="'+title+'">'+title+'</strong>'+(sig?'<div class="beFPSignature" data-fp-scroll="'+a.scroll+'" title="'+sig+'"><span>'+sig+'</span></div>':'')+'</div></div>';
}
// Measure only scroll-enabled signatures, with no extra listeners or perpetual JS timers.
export function mountFloatingProfiles(root){
 for(const el of root.querySelectorAll('.beFPSignature[data-fp-scroll="true"]')){
  const span=el.firstElementChild;if(!span)continue;
  const overflow=Math.max(0,span.scrollWidth-el.clientWidth);
  el.dataset.fpOverflow=String(overflow>2);
  el.style.setProperty('--fp-travel',-overflow+'px');
  el.style.setProperty('--fp-duration',Math.max(4,overflow/20+3)+'s');
 }
}
