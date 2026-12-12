import {normalizeWidgetFont,widgetFontFamily} from './phone-widget-fonts.mjs?v=1';
// A single-line desktop view of the existing music player; no player or polling of its own.
const clamp=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
const singleLine=(v,max)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'';
const escapeText=v=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function normalizeLyricWidget(input={}){
 const material=input?.material==='white'?'white':'glass';
 return {
  material,phrase:typeof input?.phrase==='string'?singleLine(input.phrase,180):'把日子过成喜欢的旋律。',
  radius:clamp(input?.radius,11,0,40),height:clamp(input?.height,56,24,100),
  opacity:clamp(input?.opacity,material==='white'?.95:.22,0,1),
  blur:clamp(input?.blur,12,0,30),
  shadow:clamp(input?.shadow,.26,0,.85),shadowBlur:clamp(input?.shadowBlur,15,0,40),shadowOffset:clamp(input?.shadowOffset,6,0,24),
  font:normalizeWidgetFont(input?.font,'system'),
  fontSize:clamp(input?.fontSize,13,10,22),
  textColor:['auto','light','dark'].includes(input?.textColor)?input.textColor:'auto',
 };
}
export function lyricWidgetLine(appearance,state){
 const a=normalizeLyricWidget(appearance);
 return state?.playing?(singleLine(state.line,1200)||'暂无同步歌词'):a.phrase;
}
export function lyricWidgetMarkup(appearance,state){
 const a=normalizeLyricWidget(appearance),color=a.textColor==='auto'?(a.material==='white'?'#252525':'#fff'):a.textColor==='dark'?'#252525':'#fff';
 const line=lyricWidgetLine(a,state);
 return '<div class="beLyricWidgetFace" data-material="'+a.material+'" style="--lyric-height:'+a.height+'%;--lyric-radius:'+a.radius+'px;--lyric-opacity:'+a.opacity+';--lyric-blur:'+a.blur+'px;--lyric-shadow:'+a.shadow+';--lyric-shadow-blur:'+a.shadowBlur+'px;--lyric-shadow-offset:'+a.shadowOffset+'px;--lyric-size:'+a.fontSize+'px;--lyric-font:'+widgetFontFamily(a.font)+';--lyric-color:'+color+'"><div class="beLyricViewport"><span class="beLyricLine">'+escapeText(line)+'</span></div></div>';
}
export function measureLyricWidget(viewport){
 const line=viewport?.firstElementChild;if(!line||!viewport.clientWidth)return;
 const excess=Math.max(0,line.scrollWidth-viewport.clientWidth);
 line.style.setProperty('--lyric-distance',-excess+'px');
 line.style.setProperty('--lyric-duration',Math.max(4,excess/25+2.5)+'s');
 viewport.classList.toggle('beLyricOverflow',excess>2);
 line.classList.toggle('beLyricMarquee',excess>2);
}
export function mountLyricWidgets(root,appearances,readState){
 const entries=[...root.querySelectorAll('.beLyricWidgetTile')].map(tile=>({viewport:tile.querySelector('.beLyricViewport'),appearance:appearances[tile.dataset.desktopItem]}));
 if(!entries.length)return {dispose(){}};
 function update(state){
  for(const {viewport,appearance} of entries){
   const line=lyricWidgetLine(appearance,state);
   if(viewport.firstElementChild?.textContent!==line){
    const node=document.createElement('span');node.className='beLyricLine';node.textContent=line;viewport.replaceChildren(node);
   }
   measureLyricWidget(viewport);
  }
 }
 const receive=e=>update(e.detail);
 const observer=new ResizeObserver(list=>list.forEach(e=>measureLyricWidget(e.target)));
 for(const {viewport} of entries)observer.observe(viewport);
 window.addEventListener('be-music-lyric',receive);
 update(readState?.());
 return {dispose(){observer.disconnect();window.removeEventListener('be-music-lyric',receive)}};
}
