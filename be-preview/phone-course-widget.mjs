import {adjacentCourse,clamp,courseAppearance,courseStatus,courseTimes,currentCourse,readCourses} from './phone-courses.mjs?v=2';
import {chooseInk,loadWallpaper,mix,wallpaperSampler} from './chat-contrast.mjs?v=13';

const rgb=hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16));
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const sampleX=[.15,.32,.5,.68,.85],sampleY=[.23,.5,.77];
const colors={light:'#ffffff',dark:'#0d0f12'};
export function courseTileMarkup(preview=false){
 return '<div class="beCourseWidget beWidget"'+(preview?'':' data-desktop-item="courses" tabindex="0" role="group" aria-label="课程卡片，向上滑看下一节，向下滑看上一节"')+'></div>';
}

export function mountCourseWidget(root,{courses,appearance,wallpaper='',preview=false}={}){
 const controller=new AbortController(),{signal}=controller;
 const css=root.style;
 const data=readCourses(courses);
 let settings=courseAppearance(appearance),current;
 let cards=[],offset=0,drag=null,manual=false,active=!preview,frame=0,finishMotion=null,timer=0,toneFrame=0;
 let sources=[null,null],readToken=0,tone,accessText='',lastWheel=0;
 const stage=document.createElement('div');
 stage.className='beCourseStage';
 const glassLayer=document.createElement('div');
 glassLayer.className='beCourseGlassLayer';
 const spoken=document.createElement('span');
 spoken.className='beCourseSpoken';
 if(!preview){spoken.role='status';spoken.setAttribute('aria-atomic','true')}
 root.append(glassLayer,stage,spoken);
 if(preview){
  root.dataset.coursePreview='true';
  css.setProperty('--be-course-preview-wallpaper',wallpaper?'url("'+wallpaper+'")':'none');
 }
 const placeText=(card,selector,text)=>{
  const el=card.querySelector(selector);
  el.textContent=text;
  el.hidden=!text;
 };
 function markText(card,item,now){
  const course=item.course;
  placeText(card,'.beCourseName',course?.name??item.label);
  const date=new Date(item.day*86400000);
  placeText(card,'.beCourseDate',Number.isFinite(item.day)?(date.getUTCMonth()+1)+'月'+date.getUTCDate()+'日 · 周'+['日','一','二','三','四','五','六'][date.getUTCDay()]:'');
  placeText(card,'.beCourseTime',course?course.start+' – '+course.end:'');
  const progress=course?clamp((now.getTime()-item.start)/(item.end-item.start),0,1):0;
  card.style.setProperty('--be-course-progress',progress*100+'%');
  card.querySelector('.beCourseProgress').hidden=!course||!settings.status;
  card.dataset.phase=!course?'empty':progress>=1?'done':progress>0?'live':'upcoming';
  placeText(card,'.beCourseStatus',course&&settings.status?courseStatus(item,now):'');
  placeText(card,'.beCourseHint',!data.length?'在日程 App 添加课程':'');
  placeText(card,'.beCourseLocation',settings.location?course?.location??'':'');
  placeText(card,'.beCourseTeacher',settings.teacher?course?.teacher??'':'');
  card.querySelector('.beCourseMeta').hidden=!course||!((settings.location&&course.location)||(settings.teacher&&course.teacher));
  card.classList.toggle('beCourseEmpty',!course);
 }
 function relativeEntries(){
  const before=adjacentCourse(data,current,-1),after=adjacentCourse(data,current,1);
  return [before?adjacentCourse(data,before,-1):null,before,current,after,after?adjacentCourse(data,after,1):null];
 }
 function build(now){
  const existing=new Map(cards.map(card=>[card.item.key,card]));
  cards=relativeEntries().flatMap((item,i)=>{
   if(!item)return [];
   const slot=i-2;
   const card=existing.get(item.key)??{element:document.createElement('article'),glass:document.createElement('div')};
   if(!card.element.parentNode){
    card.element.className='beCourseCard';
    card.glass.className='beCourseGlass';
    card.glass.setAttribute('aria-hidden','true');
    glassLayer.append(card.glass);
    card.element.innerHTML='<div class="beCourseText"><div class="beCourseTop"><span class="beCourseDate"></span><span class="beCourseStatus"></span></div><div class="beCourseName"></div><div class="beCourseSchedule"><span class="beCourseTime"></span><div class="beCourseMeta"><span class="beCourseLocation"></span><span class="beCourseTeacher"></span></div></div><div class="beCourseProgress" aria-hidden="true"><span></span></div><div class="beCourseHint"></div></div>';
    stage.append(card.element);
   }
   card.item=item;card.slot=slot;
   existing.delete(item.key);
   markText(card.element,item,now);
   return [card];
  });
  for(const {element,glass} of existing.values()){element.remove();glass.remove()}
  const text=current.course
   ?[current.course.name,courseTimes(current,now),settings.status?courseStatus(current,now):'',settings.location?current.course.location:'',settings.teacher?current.course.teacher:''].filter(Boolean).join('，')
   :data.length?current.label:current.label+'，在日程 App 添加课程';
  if(text!==accessText){spoken.textContent=text;accessText=text}
  paint();
 }
 function paint(){
  for(const {element,glass,slot} of cards){
   const position=slot-offset,distance=Math.abs(position);
   const step=clamp(distance,0,1);
   const width=1-(1-settings.stack/100)*step;
   // Account for the back card shrinking in height so the exposed edge stays configurable.
   const deltaY=position*(settings.peek+layoutHeight*(1-settings.stack/100)*.5);
   const depth=(1-.29*step)*clamp((1.62-distance)*4,0,1);
   const transform='translateY('+deltaY.toFixed(2)+'px) scale('+width.toFixed(3)+')';
   for(const layer of [glass,element]){
    layer.style.transform=transform;
    layer.style.zIndex=String(Math.round(60-distance*25));
    layer.dataset.front=String(distance<.5);
    layer.hidden=distance>=1.62;
   }
   glass.style.setProperty('--be-course-depth',depth.toFixed(3));
   element.style.setProperty('--be-course-reveal',clamp((.81-distance)*2.8,0,1).toFixed(3));
   element.setAttribute('aria-hidden','true');
  }
 }
 let layoutHeight=0;
 function applySettings(value){
  settings=courseAppearance(value);
  root.dataset.courseFont=settings.font;
  css.setProperty('--be-course-tint',rgb(settings.tint).join(' '));
  css.setProperty('--be-course-opacity',settings.opacity/100);
  css.setProperty('--be-course-blur',settings.blur+'px');
  css.setProperty('--be-course-radius',settings.radius+'px');
  css.setProperty('--be-course-size',settings.fontSize+'px');
  css.setProperty('--be-course-meta-size',clamp(Math.round(settings.fontSize*.48+1),10,15)+'px');
  css.setProperty('--be-course-peek',settings.peek+'px');
  css.setProperty('--be-course-picture',settings.image?'url("'+settings.image+'")':'none');
  css.setProperty('--be-course-picture-opacity',settings.image?'.68':'0');
  css.setProperty('--be-course-ink',settings.autoInk?colors[tone]??colors.light:settings.ink);
  css.setProperty('--be-course-veil','transparent');
  layoutHeight=stage.clientHeight;
  const token=++readToken;
  Promise.all([wallpaper?loadWallpaper(wallpaper):null,settings.image?loadWallpaper(settings.image):null])
   .then(rasters=>{if(!signal.aborted&&token===readToken){sources=rasters;scheduleTone()}});
 }
 function sampleTone(){
  toneFrame=0;
  if(!settings.autoInk||!root.isConnected||!root.clientWidth)return;
  const bounds=stage.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  const view=preview?root.getBoundingClientRect():{left:0,top:0,width:document.documentElement.clientWidth,height:document.documentElement.clientHeight};
  const backdrop=wallpaperSampler(sources[0],view),image=wallpaperSampler(sources[1],bounds),tint=rgb(settings.tint);
  const samples=sampleX.flatMap(x=>sampleY.map(y=>{
   const px=bounds.left+bounds.width*x,py=bounds.top+bounds.height*y;
   const wall=mix(backdrop(px,py),[0,0,0],.20);
   const base=sources[1]?mix(wall,image(px,py),.68):wall;
   return mix(base,tint,settings.opacity/100);
  }));
  const result=chooseInk(samples,tone,true);
  tone=result.name;
  css.setProperty('--be-course-ink',colors[tone]);
  css.setProperty('--be-course-veil',tone==='light'
   ?'rgb(13 15 18 / '+result.opacity+')':'rgb(255 255 255 / '+result.opacity+')');
 }
 function scheduleTone(){if(!toneFrame)toneFrame=requestAnimationFrame(sampleTone)}
 function cancelMotion(){
  const id=drag?.type==='pointer'?drag.id:null;
  drag=null;offset=0;
  if(id!==null&&root.hasPointerCapture?.(id))root.releasePointerCapture(id);
  cancelAnimationFrame(frame);frame=0;finishMotion=null;
 }
 function update(now=new Date()){
  if(!manual&&!drag&&!frame){
   const next=currentCourse(data,now);
   if(next.key!==current?.key){current=next;build(now);return}
  }
  for(const {element,item} of cards)markText(element,item,now);
 }
 function tick(){
  clearTimeout(timer);
  if(signal.aborted||preview||!active||document.hidden)return;
  update();
  timer=setTimeout(tick,60020-Date.now()%60000);
 }
 function reset(){
  cancelMotion();manual=false;
  const now=new Date();
  current=currentCourse(data,now);
  build(now);scheduleTone();tick();
 }
 function setActive(value){
  if(active===value)return;
  active=value;cancelMotion();clearTimeout(timer);if(active){tick();scheduleTone()}
 }
 function setAppearance(value){
  applySettings(value);reset();
 }
 function advance(direction){
  if(frame||drag)return;
  const next=adjacentCourse(data,current,direction);
  settle(next?direction:0,next);
 }
 function settle(target,next){
  const start=offset;
  if(next)manual=true;
  const finish=()=>{
   cancelAnimationFrame(frame);offset=0;frame=0;finishMotion=null;
   if(next){current=next;build(new Date())}else paint();
  };
  if(reduced()||Math.abs(target-start)<.006){finish();return}
  finishMotion=finish;
  const started=performance.now(),duration=settings.speed;
  function draw(now){
   const t=clamp((now-started)/duration,0,1);
   const ease=1-(1-t)**3*(1-1.11*t);
   offset=start+(target-start)*ease;paint();
   if(t<1)frame=requestAnimationFrame(draw);else finish();
  }
  frame=requestAnimationFrame(draw);
 }
 function listen(target,type,handler,options){target.addEventListener(type,handler,{...options,signal})}
 const observer=new ResizeObserver(()=>{
  layoutHeight=stage.clientHeight;paint();scheduleTone();
 });
 observer.observe(root);
 if(!preview){
  const viewport=root.closest('.beDesktopPages'),page=root.closest('.beDesktopPage');
  if(page)listen(page,'scroll',scheduleTone,{passive:true});
  if(viewport)listen(viewport,'scroll',scheduleTone,{passive:true});
  listen(document,'visibilitychange',()=>{if(document.hidden){clearTimeout(timer);cancelMotion();paint()}else{tick();scheduleTone()}});
  listen(window,'pageshow',()=>{tick();scheduleTone()});
  function begin(type,id,x,y){
   if(!active||drag||root.dataset.beDragging)return;
   finishMotion?.();
   drag={type,id,x,y,axis:'',time:performance.now(),previousY:y,velocity:0};
  }
  function move(event,x,y){
   if(root.dataset.beDragging){cancelMotion();paint();return}
   const dx=x-drag.x,dy=y-drag.y;
   if(!drag.axis){
    if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
    if(Math.abs(dx)>=Math.abs(dy)&&drag.type==='pointer'){drag=null;return}
    drag.axis=Math.abs(dx)>=Math.abs(dy)?'horizontal':'vertical';
    root.dispatchEvent(new Event('be-widget-swipe',{bubbles:true}));
    if(drag.type==='pointer')root.setPointerCapture(drag.id);
   }
   if(event.cancelable)event.preventDefault();
   if(drag.axis==='horizontal')return;
   const now=performance.now();
   drag.velocity=.6*drag.velocity+.4*(drag.previousY-y)/Math.max(10,now-drag.time);
   drag.time=now;drag.previousY=y;
   const value=-dy/Math.max(62,layoutHeight*.61),dir=Math.sign(value);
   const canAdvance=cards.some(({slot})=>slot===dir);
   offset=canAdvance?clamp(value,-1.08,1.08):value*.27/(1+Math.abs(value));
   paint();
  }
  function end(x,cancel=false){
   const state=drag;drag=null;
   if(state.axis==='horizontal'){
    const dx=x-state.x;
    if(!cancel&&Math.abs(dx)>=46)root.dispatchEvent(new CustomEvent('be-widget-page',{bubbles:true,detail:dx<0?1:-1}));
    return;
   }
   if(state.axis!=='vertical')return;
   const velocity=performance.now()-state.time>90?0:state.velocity;
   const direction=Math.sign(offset);
   const travels=Math.abs(offset)>=.43||Math.abs(offset)>.18&&direction*velocity>.36;
   const next=!cancel&&travels?adjacentCourse(data,current,direction):null;
   settle(next?direction:0,next);
  }
  // Handle touch directly so scrolling ancestors cannot cancel course drags on Safari.
  listen(root,'touchstart',event=>{
   if(event.touches.length!==1){cancelMotion();paint();return}
   const touch=event.changedTouches[0];
   begin('touch',touch.identifier,touch.clientX,touch.clientY);
  },{passive:true});
  listen(root,'touchmove',event=>{
   if(drag?.type!=='touch')return;
   const touch=Array.from(event.changedTouches).find(item=>item.identifier===drag.id);
   if(touch)move(event,touch.clientX,touch.clientY);
  },{passive:false});
  for(const type of ['touchend','touchcancel'])listen(root,type,event=>{
   if(drag?.type!=='touch')return;
   const touch=Array.from(event.changedTouches).find(item=>item.identifier===drag.id);
   if(touch)end(touch.clientX,type==='touchcancel');
  });
  listen(root,'pointerdown',event=>{
   if(event.pointerType!=='touch'&&event.isPrimary&&event.button===0)begin('pointer',event.pointerId,event.clientX,event.clientY);
  });
  listen(root,'pointermove',event=>{
   if(drag?.type==='pointer'&&event.pointerId===drag.id)move(event,event.clientX,event.clientY);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(root,type,event=>{
   if(drag?.type==='pointer'&&event.pointerId===drag.id)end(event.clientX,type!=='pointerup');
  });
  for(const type of ['contextmenu','selectstart','dragstart'])listen(root,type,event=>event.preventDefault());
  listen(root,'keydown',event=>{
   if(event.altKey||event.ctrlKey||event.metaKey||!['ArrowUp','ArrowDown','Home'].includes(event.key))return;
   event.preventDefault();
   if(event.key==='Home')reset();else advance(event.key==='ArrowDown'?1:-1);
  });
  listen(root,'wheel',event=>{
   if(!active||Math.abs(event.deltaY)<=Math.abs(event.deltaX)||event.altKey||event.ctrlKey)return;
   event.preventDefault();
   if(Date.now()-lastWheel<settings.speed+70)return;
   lastWheel=Date.now();advance(event.deltaY>0?1:-1);
  },{passive:false});
 }
 applySettings(settings);reset();
 return {
  setActive,setAppearance,
  dispose(){controller.abort();observer.disconnect();cancelMotion();clearTimeout(timer);cancelAnimationFrame(toneFrame);root.replaceChildren()},
 };
}
