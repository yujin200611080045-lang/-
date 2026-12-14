// A digital viewport over the existing photo/video. No model request, new
// decoder, copied video, or change to the underlying reference is involved.
export const PET_VIEW_ZOOM=2;
const clamp=(v,limit)=>Math.max(-limit,Math.min(limit,v));
export function petViewBounds(width,height,mediaWidth,mediaHeight,scale=PET_VIEW_ZOOM){
 if(!(width>0&&height>0))return {x:0,y:0};
 const fitted=mediaWidth>0&&mediaHeight>0?Math.min(width/mediaWidth,height/mediaHeight):0;
 const visibleW=fitted?mediaWidth*fitted:width,visibleH=fitted?mediaHeight*fitted:height;
 return {x:Math.max(0,(visibleW*scale-width)/2),y:Math.max(0,(visibleH*scale-height)/2)};
}
export function clampPetView(x,y,bounds){return {x:clamp(x,bounds.x),y:clamp(y,bounds.y)}}
export function petTapZoomPoint(point,rect,bounds,scale=PET_VIEW_ZOOM){
 return clampPetView(-(point.x-rect.left-rect.width/2)*scale,-(point.y-rect.top-rect.height/2)*scale,bounds);
}

export function mountPetMediaZoom(frame){
 let scale=1,offset={x:0,y:0},pointer=null,lastTap=null,controlled=null,closed=false,singleTimer=0;
 const doc=frame.ownerDocument;
 const surface=doc.createElement('div');surface.className='bePetZoomSurface';surface.tabIndex=0;surface.setAttribute('role','button');
 const resetButton=doc.createElement('button');resetButton.type='button';resetButton.className='bePetZoomReset';resetButton.textContent='1×';resetButton.setAttribute('aria-label','恢复原视角');resetButton.hidden=true;
 const playbackButton=doc.createElement('button');playbackButton.type='button';playbackButton.className='bePetZoomPlayback';playbackButton.hidden=true;
 frame.append(surface,resetButton,playbackButton);
 const activeVideo=()=>frame.querySelector('video:not([hidden])');
 function bounds(){
  const rect=frame.getBoundingClientRect(),v=activeVideo(),pic=frame.querySelector('img');
  return petViewBounds(rect.width,rect.height,v?.videoWidth||pic?.naturalWidth,v?.videoHeight||pic?.naturalHeight,scale);
 }
 function reflect(){
  frame.dataset.petZoomed=scale>1?'true':'false';
  frame.style.setProperty('--be-pet-scale',String(scale));
  frame.style.setProperty('--be-pet-offset-x',offset.x+'px');
  frame.style.setProperty('--be-pet-offset-y',offset.y+'px');
  surface.setAttribute('aria-label',scale>1?'已放大，拖动查看，双击恢复原视角':'双击放大查看');
  surface.setAttribute('aria-pressed',String(scale>1));
  surface.title=scale>1?'拖动查看 · 双击恢复':'双击放大';
  resetButton.hidden=scale===1;
  const playing=scale>1&&controlled&&!controlled.hidden;
  playbackButton.hidden=!playing;
  if(playing){playbackButton.textContent=controlled.paused?'播放':'暂停';playbackButton.setAttribute('aria-label',controlled.paused?'播放视频':'暂停视频')}
 }
 const clearSingle=()=>{clearTimeout(singleTimer);singleTimer=0};
 function playPause(video){if(video.paused)void video.play().catch(()=>{});else video.pause()}
 function reset(){
  clearSingle();scale=1;offset={x:0,y:0};lastTap=null;pointer=null;
  delete frame.dataset.petDragging;
  if(controlled){controlled.controls=true;controlled=null}
  reflect();
 }
 function toggle(point){
  if(closed)return;
  if(scale>1){reset();return}
  const rect=frame.getBoundingClientRect();if(!(rect.width>0&&rect.height>0))return;
  scale=PET_VIEW_ZOOM;
  const v=activeVideo();if(v?.controls){controlled=v;controlled.controls=false}
  offset=petTapZoomPoint(point||{x:rect.left+rect.width/2,y:rect.top+rect.height/2},rect,bounds(),scale);
  lastTap=null;reflect();
 }
 function down(e){
  if(closed||e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,startX:offset.x,startY:offset.y,moved:false};
  if(scale>1){try{surface.setPointerCapture(e.pointerId)}catch{}e.preventDefault()}
 }
 function move(e){
  if(!pointer||pointer.id!==e.pointerId)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(Math.hypot(dx,dy)>6){pointer.moved=true;lastTap=null;clearSingle()}
  if(scale>1&&pointer.moved){
   frame.dataset.petDragging='true';
   offset=clampPetView(pointer.startX+dx,pointer.startY+dy,bounds());reflect();e.preventDefault();
  }
 }
 function up(e){
  if(!pointer||pointer.id!==e.pointerId)return;
  const wasDrag=pointer.moved||Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>6;pointer=null;delete frame.dataset.petDragging;
  if(wasDrag){lastTap=null;clearSingle();return}
  const now=e.timeStamp,point={x:e.clientX,y:e.clientY};
  if(lastTap&&now-lastTap.time>=0&&now-lastTap.time<=340&&Math.hypot(point.x-lastTap.x,point.y-lastTap.y)<=36){
   lastTap=null;clearSingle();toggle(point);e.preventDefault();e.stopPropagation();
  }else{
   lastTap={...point,time:now};clearSingle();
   // Preserve the ordinary tap-to-play/pause behavior of action previews.
   // Wait for a potential second tap first; a double tap only changes the view.
   const v=activeVideo();
   if(scale===1&&v?.controls)singleTimer=setTimeout(()=>{singleTimer=0;if(!closed&&scale===1&&v===activeVideo()&&v.controls)playPause(v)},360);
  }
 }
 function cancel(){pointer=null;lastTap=null;clearSingle();delete frame.dataset.petDragging}
 function lostCapture(){if(pointer)cancel()}
 function nativeDouble(e){e.preventDefault();e.stopPropagation()}
 function keyboard(e){
  if(e.key==='Enter'||e.key===' '||(e.key==='Escape'&&scale>1)){e.preventDefault();if(e.key==='Escape')reset();else toggle();return}
  if(scale>1&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();offset=clampPetView(offset.x+({ArrowLeft:32,ArrowRight:-32}[e.key]||0),offset.y+({ArrowUp:32,ArrowDown:-32}[e.key]||0),bounds());reflect();
  }
 }
 function recheck(){if(scale>1){offset=clampPetView(offset.x,offset.y,bounds());reflect()}}
 // Media may change from photo to idle/action video without rebuilding the
 // surrounding frame. The current crop survives that switch.
 const events=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel],['lostpointercapture',lostCapture],['dblclick',nativeDouble],['keydown',keyboard]];
 for(const [name,fn] of events)surface.addEventListener(name,fn);
 for(const name of ['load','loadedmetadata','playing','pause','ended','be-pet-media-change'])frame.addEventListener(name,recheck,true);
 resetButton.onclick=()=>reset();
 playbackButton.onclick=()=>{if(!controlled)return;playPause(controlled);reflect()};
 reflect();
 return {reset,dispose(){
  if(closed)return;
  reset();closed=true;
  for(const [name,fn] of events)surface.removeEventListener(name,fn);
  for(const name of ['load','loadedmetadata','playing','pause','ended','be-pet-media-change'])frame.removeEventListener(name,recheck,true);
  surface.remove();resetButton.remove();playbackButton.remove();delete frame.dataset.petZoomed;
  for(const key of ['--be-pet-scale','--be-pet-offset-x','--be-pet-offset-y'])frame.style.removeProperty(key)
 }};
}
