import {chooseInk,loadWallpaper,mix,wallpaperSampler} from './chat-contrast.mjs?v=13';
import {readTodo,tasksForDay,todoAppearance,todoDay,todoFonts,todoSliders,updateTodo} from './phone-todo-state.mjs?v=2';

const dialogHost=()=>document.getElementById('shell')||document.body;
const rgb=hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16));
const picture=source=>source?'url('+JSON.stringify(source)+')':'none';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const interactive='button,input,textarea,select,a';
const tickMark='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.4 8.2 3 3 6.3-6.3"/></svg>';

export function todoTileMarkup(preview=false){
 return '<div class="beWidget beTodoWidget" '+(preview?'data-todo-preview="true"':'data-desktop-item="todo" data-todo-owned tabindex="0" role="group" aria-label="待办事项，按 Enter 新增"')+'></div>';
}

export function mountTodoWidget(root,{read=()=>[],save,appearance,wallpaper='',preview=false}={}){
 const lifetime=new AbortController(),{signal}=lifetime;
 root.innerHTML='<div class="beTodoGlass beTodoGlassOuter" aria-hidden="true"></div><div class="beTodoGlass beTodoGlassCenter" aria-hidden="true"></div>'+
  '<div class="beTodoHead" data-todo-drag><span class="beTodoTitle"></span><span class="beTodoCount"></span></div>'+
  '<div class="beTodoList" data-todo-owned><div class="beTodoRows"></div><div class="beTodoEmpty"><span></span><button type="button" aria-label="添加待办">＋</button></div></div>'+
  '<div class="beTodoFoot" data-todo-owned><time></time><span></span></div><span class="beTodoError" role="status"></span>';
 const find=selector=>root.querySelector(selector);
 const list=find('.beTodoList'),rows=find('.beTodoRows'),empty=find('.beTodoEmpty'),footer=find('.beTodoFoot');
 const title=find('.beTodoTitle'),count=find('.beTodoCount'),dateLabel=footer.querySelector('time'),doneLabel=footer.querySelector('span');
 const error=find('.beTodoError');
 const css=root.style;
 let settings,day,dialog,busy=false,active=!preview,midnight=0,frame=0,token=0,wallRaster,imageRaster,tone,gesture,hold=0,suppressUntil=0;
 const rowNodes=new Map();
 const previewTasks=['写下今天的计划','读一会儿书','散步','整理相册'];
 if(preview&&wallpaper)css.setProperty('--todo-preview-wallpaper',picture(wallpaper));
 function scrollEdges(){
  list.dataset.above=String(list.scrollTop>1);
  list.dataset.below=String(list.scrollHeight-list.clientHeight-list.scrollTop>1);
 }
 function measure(){
  css.setProperty('--todo-row',Math.max(1,(list.clientHeight-3*settings.gap)/4)+'px');
  scrollEdges();
 }
 function sampleInk(){
  frame=0;
  if(!settings.autoInk&&!settings.autoCheck)return;
  const bounds=root.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  const view=preview?bounds:{left:0,top:0,width:document.documentElement.clientWidth,height:document.documentElement.clientHeight};
  const backdrop=wallpaperSampler(wallRaster,view),image=wallpaperSampler(imageRaster,bounds);
  const strength=settings.transparent?0:1-settings.opacity/100;
  const samples=[.16,.38,.62,.84].flatMap(x=>[.16,.33,.52,.7,.86].map(y=>{
   const px=bounds.left+bounds.width*x,py=bounds.top+bounds.height*y;
   const base=mix(backdrop(px,py),[0,0,0],.20);
   const coverage=Math.max(.08,1-Math.hypot(x-.5,y-.5)*1.6);
   const layer=imageRaster?mix(base,image(px,py),Math.min(1,strength*3)*coverage):base;
   return mix(layer,rgb(settings.tint),strength*coverage);
  }));
  tone=chooseInk(samples,tone,false).name;
  const ink=tone==='dark'?'#121419':'#ffffff';
  if(settings.autoInk)css.setProperty('--todo-ink',ink);
  if(settings.autoCheck)css.setProperty('--todo-check',ink);
 }
 function scheduleInk(){if(!frame&&(active||preview))frame=requestAnimationFrame(sampleInk)}
 function setAppearance(value){
  settings=todoAppearance(value);
  root.dataset.todoFont=settings.font;
  root.dataset.todoClear=String(settings.transparent);
  const strength=1-settings.opacity/100;
  const inner=62-settings.fadeRange;
  const outer=100-(settings.fadeStrength-35)*.18;
  const mask='radial-gradient(ellipse closest-side at center, #000 '+inner+'%, rgba(0,0,0,.38) '+(inner+(outer-inner)*.59)+'%, transparent '+outer+'%)';
  const properties={
   tint:rgb(settings.tint).join(' '),opacity:strength,blur:settings.blur+'px',mask,
   'center-mask':'radial-gradient(ellipse closest-side at center, #000 '+Math.round(inner*.6)+'%, transparent '+Math.round(outer*.76)+'%)',
   picture:picture(settings.image),'picture-alpha':Math.min(1,strength*3),font:settings.fontSize+'px',
   ink:settings.autoInk&&tone==='dark'?'#121419':settings.autoInk?'#ffffff':settings.ink,
   check:settings.autoCheck&&tone==='dark'?'#121419':settings.autoCheck?'#ffffff':settings.check,
   'check-size':settings.checkSize+'px',gap:settings.gap+'px',
  };
  for(const [key,value] of Object.entries(properties))css.setProperty('--todo-'+key,value);
  const load=++token;
  Promise.all([wallpaper?loadWallpaper(wallpaper):null,settings.image&&!settings.transparent?loadWallpaper(settings.image):null])
   .then(([wall,image])=>{if(!signal.aborted&&load===token){wallRaster=wall;imageRaster=image;scheduleInk()}});
  render();
 }
 function makeRow(id){
  const node=document.createElement('div');
  node.className='beTodoRow';
  node.innerHTML='<button type="button" class="beTodoCheck" role="checkbox"><i>'+tickMark+'</i></button><button type="button" class="beTodoTaskText"></button>';
  const check=node.firstElementChild,label=node.lastElementChild;
  if(preview){check.disabled=true;label.disabled=true}
  else{
   check.onclick=()=>commit({type:'toggle',id});
   label.onclick=()=>openTask(id);
  }
  return {node,check,label};
 }
 function render(animate=false){
  const now=new Date();
  day=todoDay(now);
  const all=preview&&readTodo(read(),day).length===0
   ?previewTasks.map((text,i)=>({id:String(i),text,day,completed:i===3?day:''}))
   :tasksForDay(readTodo(read(),day),day);
  const zh=settings.locale==='zh',complete=all.filter(task=>task.completed===day).length;
  const allDone=all.length>0&&complete===all.length;
  const doneText=zh?'今日事毕':'All done';
  title.textContent=settings.title||(zh?'今天':'Today');
  count.textContent=complete+' / '+all.length;
  count.hidden=!settings.showCount;
  count.setAttribute('aria-label','已完成 '+complete+' 项，共 '+all.length+' 项');
  dateLabel.textContent=new Intl.DateTimeFormat(zh?'zh-CN':'en-US',{month:'short',day:'numeric',weekday:'short'}).format(now);
  dateLabel.dateTime=day;
  dateLabel.hidden=!settings.showDate;
  doneLabel.textContent=allDone&&settings.showDate&&!settings.hideCompleted?doneText:'';
  footer.hidden=!settings.showDate;
  const shown=settings.hideCompleted?all.filter(task=>task.completed!==day):all;
  const visible=settings.completedLast?[...shown].sort((a,b)=>Number(a.completed===day)-Number(b.completed===day)):shown;
  const orderChanged=visible.length!==rows.children.length||visible.some((task,i)=>rowNodes.get(task.id)?.node!==rows.children[i]);
  const before=animate&&!reduced()?new Map([...rowNodes].map(([id,row])=>[id,row.node.getBoundingClientRect().top])):null;
  const ids=new Set(visible.map(task=>task.id));
  for(const [id,row] of rowNodes)if(!ids.has(id)){row.node.remove();rowNodes.delete(id)}
  for(const [index,task] of visible.entries()){
   const row=rowNodes.get(task.id)||makeRow(task.id);
   const done=task.completed===day;
   const wasDone=row.check.getAttribute('aria-checked')==='true';
   rowNodes.set(task.id,row);
   if(orderChanged&&rows.children[index]!==row.node)rows.insertBefore(row.node,rows.children[index]||null);
   row.node.dataset.done=String(done);
   row.check.setAttribute('aria-checked',String(done));
   row.check.setAttribute('aria-label',(done?'取消完成：':'完成：')+task.text);
   row.label.textContent=row.label.title=task.text;
   if(before&&done!==wasDone)row.check.firstElementChild.animate([{transform:'scale(.76)'},{transform:'scale(1.14)'},{transform:'scale(1)'}],{duration:235});
  }
  if(before)for(const [id,row] of rowNodes){
   if(!before.has(id))continue;
   const delta=before.get(id)-row.node.getBoundingClientRect().top;
   if(Math.abs(delta)>1)row.node.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],{duration:250,easing:'cubic-bezier(.22,.74,.26,1)'});
  }
  empty.hidden=visible.length>0;
  empty.querySelector('span').textContent=allDone?doneText:zh?'暂无待办':'No tasks yet';
  empty.querySelector('button').hidden=preview;
  measure();
 }
 async function commit(action){
  if(busy||signal.aborted)return false;
  busy=true;
  error.textContent='';
  try{
   const today=todoDay(),current=readTodo(read(),today),next=updateTodo(current,action,today);
   if(next!==current)await save(next);
   if(!signal.aborted)render(action.type==='toggle'||action.type==='move');
   return true;
  }catch(e){
   if(!signal.aborted)error.textContent='未保存：'+e.message;
   return false;
  }finally{busy=false}
 }
 function openTask(id){
  if(preview||dialog||signal.aborted)return;
  const task=id?readTodo(read()).find(item=>item.id===id):null;
  if(id&&!task)return;
  const editor=document.createElement('dialog');
  dialog=editor;
  editor.className='beTodoDialog';
  const heading=task?'编辑待办':'新增待办';
  editor.setAttribute('aria-label',heading);
  editor.innerHTML='<form><h2>'+heading+'</h2><label>事项<input name="text" type="text" maxlength="100" required autofocus></label>'+
   '<label class="beTodoSwitch"><input name="repeat" type="checkbox">每日重复</label>'+
   (task?'<div class="beTodoActions"><button type="button" data-shift="-1">上移</button><button type="button" data-shift="1">下移</button><button type="button" data-remove>删除</button></div>':'')+
   '<p class="beTodoDialogStatus" role="status"></p><div class="beTodoActions"><button type="button" data-close>取消</button><button type="submit">保存</button></div></form>';
  const form=editor.querySelector('form'),status=editor.querySelector('[role=status]');
  form.elements.text.value=task?.text||'';
  form.elements.repeat.checked=task?.repeat||false;
  function updateArrows(){
   if(!task)return;
   const today=todoDay(),all=tasksForDay(readTodo(read(),today),today),index=all.findIndex(item=>item.id===id);
   const group=settings.completedLast?all.filter(item=>(item.completed===today)===(all[index]?.completed===today)):all;
   const position=group.findIndex(item=>item.id===id);
   form.querySelector('[data-shift="-1"]').disabled=position<=0;
   form.querySelector('[data-shift="1"]').disabled=position<0||position===group.length-1;
   if(settings.completedLast&&group.length<all.length)status.textContent='在同一完成状态的任务中调整顺序。';
  }
  async function apply(action,close){
   if(await commit(action)){
    if(close)editor.close();else updateArrows();
   }else status.textContent=error.textContent;
  }
  form.onsubmit=e=>{
   e.preventDefault();
   if(!form.elements.text.value.trim()){status.textContent='请输入待办内容。';return}
   apply({type:task?'edit':'add',id:id||Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),text:form.elements.text.value,repeat:form.elements.repeat.checked},true);
  };
  for(const button of form.querySelectorAll('[data-shift]'))button.onclick=()=>apply({type:'move',id,direction:Number(button.dataset.shift),sameStatus:settings.completedLast},false);
  const remove=form.querySelector('[data-remove]');
  if(remove)remove.onclick=()=>{
   if(remove.dataset.confirm==='true')apply({type:'remove',id},true);
   else{remove.dataset.confirm='true';remove.textContent='确认删除'}
  };
  form.querySelector('[data-close]').onclick=()=>editor.close();
  editor.addEventListener('close',()=>{editor.remove();if(dialog===editor)dialog=null},{once:true});
  dialogHost().append(editor);
  updateArrows();
  editor.showModal();
 }
 function cancelGesture(){clearTimeout(hold);gesture=null}
 function start(x,y,id,target){
  cancelGesture();
  if(!active)return;
  gesture={x,y,id,top:list.scrollTop,axis:'',within:!target.closest('[data-todo-drag]')};
  if(gesture.within&&!target.closest(interactive)){
   hold=setTimeout(()=>{
    if(!gesture)return;
    gesture.axis='hold';
    suppressUntil=performance.now()+500;
    openTask();
   },480);
  }
 }
 function move(x,y){
  if(!gesture)return;
  const dx=x-gesture.x,dy=y-gesture.y;
  if(!gesture.axis&&Math.max(Math.abs(dx),Math.abs(dy))>8){
   clearTimeout(hold);
   gesture.axis=Math.abs(dx)>Math.abs(dy)*1.15?'x':'y';
   root.dispatchEvent(new CustomEvent('be-widget-swipe',{bubbles:true}));
  }
  if(gesture.within&&gesture.axis==='y')list.scrollTop=gesture.top-dy;
 }
 function end(x){
  if(!gesture)return false;
  const {axis,within,x:startX}=gesture;
  cancelGesture();
  if(!axis)return false;
  suppressUntil=performance.now()+420;
  if(axis==='x'&&Math.abs(x-startX)>=40){
   root.dispatchEvent(new CustomEvent('be-widget-page',{detail:x<startX?1:-1,bubbles:true}));
  }
  return within||axis==='x';
 }
 function tick(){
  clearTimeout(midnight);
  if(preview||!active||document.hidden||signal.aborted)return;
  if(day!==todoDay())render();
  const next=new Date();
  next.setHours(24,0,0,30);
  midnight=setTimeout(tick,Math.max(100,next.getTime()-Date.now()));
 }
 function setActive(value){
  if(active===value)return;
  active=value;
  cancelGesture();
  if(!active&&dialog?.open)dialog.close();
  tick();
  scheduleInk();
 }
 list.addEventListener('scroll',scrollEdges,{signal,passive:true});
 const observer=new ResizeObserver(()=>{measure();scheduleInk()});
 observer.observe(root);
 observer.observe(list);
 if(!preview){
  empty.querySelector('button').onclick=()=>openTask();
  root.addEventListener('keydown',e=>{
   if(e.target===root&&(e.key==='Enter'||e.key==='+')){e.preventDefault();openTask()}
  },{signal});
  root.addEventListener('touchstart',e=>{
   if(e.touches.length!==1){cancelGesture();return}
   const touch=e.changedTouches[0];
   start(touch.clientX,touch.clientY,touch.identifier,e.target);
  },{signal,passive:true});
  root.addEventListener('touchmove',e=>{
   if(e.touches.length!==1){cancelGesture();return}
   const touch=e.touches[0];
   if(touch.identifier!==gesture?.id)return;
   move(touch.clientX,touch.clientY);
   if((gesture.axis==='x'||gesture.within&&gesture.axis)&&e.cancelable)e.preventDefault();
  },{signal,passive:false});
  root.addEventListener('touchend',e=>{
   const touch=Array.from(e.changedTouches).find(t=>t.identifier===gesture?.id);
   if(touch&&end(touch.clientX)&&e.cancelable)e.preventDefault();
  },{signal,passive:false});
  root.addEventListener('touchcancel',cancelGesture,{signal});
  root.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='touch'&&e.button===0&&!e.target.closest('[data-todo-drag]'))start(e.clientX,e.clientY,e.pointerId,e.target);
  },{signal});
  root.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&e.pointerId===gesture?.id)move(e.clientX,e.clientY)},{signal});
  root.addEventListener('pointerup',e=>{if(e.pointerType!=='touch'&&e.pointerId===gesture?.id)end(e.clientX)},{signal});
  for(const name of ['pointerleave','pointercancel'])root.addEventListener(name,e=>{if(e.pointerType!=='touch')cancelGesture()},{signal});
  root.addEventListener('click',e=>{
   if(e.detail&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}
  },{capture:true,signal});
  document.addEventListener('scroll',scheduleInk,{signal,capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{cancelGesture();tick();scheduleInk()},{signal});
  window.addEventListener('pageshow',tick,{signal});
  window.addEventListener('pagehide',cancelGesture,{signal});
 }
 setAppearance(appearance);
 tick();
 return {setAppearance,setActive,dispose(){
  lifetime.abort();observer.disconnect();cancelGesture();clearTimeout(midnight);cancelAnimationFrame(frame);
  if(dialog){dialog.close();dialog.remove();dialog=null}
 }};
}

export function openTodoAppearance({appearance,wallpaper,read,readImage,saveAppearance}){
 let settings=todoAppearance(appearance),loading=false,saving=false;
 const dialog=document.createElement('dialog');
 dialog.className='beTodoDialog';
 dialog.setAttribute('aria-label','待办外观');
 const checks=[
  ['transparent','完全透明背景'],['autoInk','文字颜色随壁纸'],['autoCheck','复选框颜色随壁纸'],
  ['showDate','显示日期与星期'],['showCount','显示完成数量'],['completedLast','已完成任务自动置底'],['hideCompleted','隐藏已完成任务'],
 ];
 const colorField=(key,label)=>'<label class="beTodoSettingLine">'+label+'<input type="color" name="'+key+'"></label>';
 dialog.innerHTML='<form><h2>待办外观</h2><div class="beTodoSettingPreview">'+todoTileMarkup(true)+'</div>'+
  '<div class="beTodoFields"><label>自定义标题<input name="title" maxlength="32" placeholder="使用默认标题"></label>'+
  '<label>标题语言<select name="locale"><option value="en">English</option><option value="zh">简体中文</option></select></label>'+
  '<label>字体<select name="font">'+Object.entries(todoFonts).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')+'</select></label>'+
  colorField('tint','背景颜色')+colorField('ink','文字颜色')+colorField('check','复选框颜色')+
  '<label>背景图片<input name="image" type="file" accept="image/*"></label><button type="button" data-remove-image>移除背景图</button>'+
  todoSliders.map(([key,label,min,max])=>'<label>'+label+' <output for="beTodo-'+key+'"></output><input id="beTodo-'+key+'" name="'+key+'" type="range" min="'+min+'" max="'+max+'"></label>').join('')+
  checks.map(([key,label])=>'<label class="beTodoSwitch"><input name="'+key+'" type="checkbox">'+label+'</label>').join('')+
  '</div><p class="beTodoDialogStatus" role="status"></p>'+
  '<div class="beTodoActions"><button type="button" data-close>取消</button><button type="submit">保存外观</button></div></form>';
 const form=dialog.querySelector('form'),fields=form.elements,image=fields.image,status=form.querySelector('[role=status]');
 const submit=form.querySelector('[type=submit]'),remove=form.querySelector('[data-remove-image]');
 const preview=mountTodoWidget(dialog.querySelector('.beTodoWidget'),{appearance:settings,wallpaper,read,preview:true});
 const sync=()=>{
  const next={...settings};
  for(const key of ['title','locale','font','tint','ink','check'])next[key]=fields[key].value;
  for(const [key] of checks)next[key]=fields[key].checked;
  for(const [index,[key,,,,unit]] of todoSliders.entries()){
   next[key]=Number(fields[key].value);
   form.querySelectorAll('output')[index].textContent=next[key]+unit;
  }
  settings=todoAppearance(next);
  fields.ink.disabled=settings.autoInk;
  fields.check.disabled=settings.autoCheck;
  remove.disabled=loading||!settings.image;
  submit.disabled=loading||saving;
  preview.setAppearance(settings);
 };
 for(const key of ['title','locale','font','tint','ink','check',...todoSliders.map(([key])=>key)])fields[key].value=settings[key];
 for(const [key] of checks)fields[key].checked=settings[key];
 form.oninput=e=>{if(e.target!==image)sync()};
 image.onchange=async()=>{
  const file=image.files[0];
  if(!file)return;
  loading=true;status.textContent='正在读取图片…';sync();
  try{settings.image=await readImage(file);status.textContent=''}
  catch(e){status.textContent='图片未读取：'+e.message;image.value=''}
  finally{loading=false;sync()}
 };
 remove.onclick=()=>{settings.image='';image.value='';sync()};
 form.querySelector('[data-close]').onclick=()=>dialog.close();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(saving||loading)return;
  saving=true;sync();
  try{await saveAppearance(settings);dialog.close()}
  catch(e){status.textContent='外观未保存：'+e.message}
  finally{saving=false;sync()}
 };
 dialog.addEventListener('close',()=>{preview.dispose();dialog.remove()},{once:true});
 dialogHost().append(dialog);
 dialog.showModal();
 sync();
}
