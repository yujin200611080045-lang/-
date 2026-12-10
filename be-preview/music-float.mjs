// One floating view of the existing audio player. It owns no audio or queue.
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const paths={
 previous:'M6 5v14M19 5 8 12l11 7Z',
 next:'M18 5v14M5 5l11 7-11 7Z',
 play:'M8 5 19 12 8 19Z',
 pause:'M9 5v14m6-14v14',
};
function icon(name){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');
 const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',paths[name]);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.8');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');s.append(p);return s;
}
function control(name,label,fn){const b=make('button','beMusicFloatControl');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.append(icon(name));b.onclick=fn;return b}
export function createMusicFloat({toggle,step}){
 let root,cover,title,lyric,play,controls,compact=false,trackKey='',lastLine='',lastPlaying,drag=null,positionY=null;
 function fit(){
  if(!root||root.hidden||positionY===null)return;
  const r=root.getBoundingClientRect(),margin=10,top=Math.max(44,parseFloat(getComputedStyle(root).getPropertyValue('--be-float-safe-top'))||10);
  // The horizontal anchor belongs solely to CSS. Dragging cannot change it.
  const y=Math.max(top,Math.min(positionY,innerHeight-r.height-margin));
  root.style.top=y+'px';
 }
 function setCompact(value){
  if(!root)return;
  compact=value;root.classList.toggle('compact',compact);
  cover.setAttribute('aria-label',compact?'展开音乐播放器':'收起音乐播放器');cover.setAttribute('aria-expanded',String(!compact));
  cover.title=compact?'展开音乐播放器':'收起音乐播放器';
  // CSS interpolates the width from the same left anchor; the cover never jumps.
  if(!compact)measureLine();
 }
 function mount(){
  root=make('aside','beMusicFloat');root.hidden=true;root.setAttribute('aria-label','悬浮音乐播放器');
  cover=make('button','beMusicFloatCover','♫');cover.type='button';
  cover.onclick=()=>{if(drag?.moved)return;setCompact(!compact)};
  const info=make('div','beMusicFloatInfo');title=make('strong','beMusicFloatTitle');lyric=make('div','beMusicFloatLyric');info.append(title,lyric);
  controls=make('div','beMusicFloatControls');play=control('play','播放',toggle);controls.append(control('previous','上一首',()=>step(-1)),play,control('next','下一首',()=>step(1)));
  root.append(cover,info,controls);document.body.append(root);setCompact(compact);
  // Drag the cover or text area; simple cover taps still collapse/expand.
  root.addEventListener('pointerdown',e=>{
   if(e.button!==0||e.target.closest('.beMusicFloatControls'))return;
   const r=root.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,top:r.top,moved:false};
  });
  root.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<7)return;
   if(!drag.moved){drag.moved=true;root.setPointerCapture(e.pointerId)}
   positionY=drag.top+dy;fit();
   e.preventDefault();
  });
  function end(e){if(drag?.id!==e.pointerId)return;const wasMoved=drag.moved;if(root.hasPointerCapture(e.pointerId))root.releasePointerCapture(e.pointerId);if(wasMoved){setTimeout(()=>{drag=null},0)}else drag=null}
  root.addEventListener('pointerup',end);root.addEventListener('pointercancel',end);
  root.addEventListener('transitionend',e=>{if(e.target===root&&e.propertyName==='width'&&!compact)measureLine()});
  window.addEventListener('resize',onResize);
 }
 function measureLine(){
  const span=lyric?.firstElementChild||lyric?.children[0];
  if(!span||compact)return;
  requestAnimationFrame(()=>{
   if(!span.isConnected||!lyric.clientWidth||compact)return;
   const excess=span.scrollWidth-lyric.clientWidth;
   span.style.setProperty('--be-lyric-distance',(-excess-4)+'px');
   span.style.setProperty('--be-lyric-duration',Math.max(4,excess/25+2)+'s');
   span.classList.toggle('marquee',excess>2);
  });
 }
 function onResize(){fit();measureLine()}
 function setLine(line){
  if(line===lastLine)return;lastLine=line;
  lyric.replaceChildren(make('span','beMusicFloatLyricLine',line));
  measureLine();
 }
 function update({visible,track,playing,line}){
  if(!visible||!track){if(root)root.hidden=true;return}
  if(!root)mount();
  const wasHidden=root.hidden;root.hidden=false;if(wasHidden){fit();measureLine()}
  const key=track.source+':'+track.id;
  if(key!==trackKey){trackKey=key;title.textContent=track.title;title.title=track.title;
   cover.replaceChildren(document.createTextNode('♫'));
   if(track.cover){const art=make('img');art.src=track.cover;art.alt='';art.draggable=false;art.referrerPolicy='no-referrer';art.onerror=()=>art.remove();cover.append(art)}
   lastLine='';
  }
  if(lastPlaying!==playing){lastPlaying=playing;play.replaceChildren(icon(playing?'pause':'play'));play.setAttribute('aria-label',playing?'暂停':'播放');play.title=playing?'暂停':'播放'}
  setLine(line||'暂无同步歌词');
 }
 function dispose(){window.removeEventListener('resize',onResize);root?.remove();root=null}
 return {update,dispose};
}
