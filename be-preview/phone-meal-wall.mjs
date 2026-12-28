export function mountMealWall({mealDayEntries,dateOffset,meals,validDate,mealTimelineDays,mealJournalMarkup,roleJobs,isMealPhotoBusy,esc,diningPlaceSettings,diningNotesMarkup,mealToolbarMarkup,journalIcon,mealCalendarMarkup,mealMonthOffset,mealImageScene,wallRefreshes,normalizeMeal,mealLines,mealPhotoMarkup,analyzeMealPhoto}, {host,toolbarHost,scopeKey,roleName,maskName,read,write,remove,requestRole,requestPhoto,readPhoto,dayNow,allPoints,onBack,management=true,manageOnly=false,tableMode=false,projected=false,navHost=null}){
 let status='',range=null,observer=null;const today=()=>dayNow(),active=()=>host.isConnected;const table=tableMode&&!manageOnly;let tableDay=today(),tableMeal='breakfast',tablePage=0;
 const tableKeys=()=>['breakfast','lunch','dinner',...(mealDayEntries(read(),tableDay).some(([id])=>id.split('|')[2]==='other')||tableMeal==='other'?['other']:[])];
 const moveDay=step=>{const next=dateOffset(tableDay,step);if(next<=today()&&next>='0001-01-01'){tableDay=next;tablePage=0;if(!tableKeys().includes(tableMeal))tableMeal='breakfast';render()}};
 const moveMeal=step=>{const keys=tableKeys(),next=keys.indexOf(tableMeal)+step;if(next>=0&&next<keys.length){tableMeal=keys[next];tablePage=0;render()}};
 const swipe=(dx,dy)=>{if(Math.max(Math.abs(dx),Math.abs(dy))<38)return;if(Math.abs(dx)>Math.abs(dy)*1.12)moveDay(dx<0?1:-1);else if(Math.abs(dy)>Math.abs(dx)*1.12)moveMeal(dy<0?1:-1)};
 const handleSwipe=e=>swipe(e.detail.dx,e.detail.dy);if(projected)host.addEventListener('be-table-swipe',handleSwipe);
 const mealLabel=k=>meals.find(x=>x[0]===k)?.[1]||'餐食分享',jobId=d=>scopeKey+'|'+d;
 const scroller=()=>host.closest?.('.beCoupleScroll')||host;
 const schedule=fn=>typeof requestAnimationFrame==='function'?requestAnimationFrame(fn):fn();
 function offset(){if(toolbarHost)return 8;const top=host.querySelector('.beMealTimelineToolbar');return Math.max(90,(top?.offsetHeight||44)+50)}
 function currentAnchor(){
  const bounds=scroller().getBoundingClientRect?.();if(!bounds)return null;
  const y=bounds.top+offset(),sections=[...host.querySelectorAll('[data-meal-date]')];const section=sections.find(n=>n.getBoundingClientRect().bottom>y)||sections.at(-1);
  return section?{date:section.dataset.mealDate,delta:section.getBoundingClientRect().top-y}:null;
 }
 function scrollToDate(date,delta=0){schedule(()=>{if(!active())return;const root=scroller(),target=[...host.querySelectorAll('[data-meal-date]')].find(n=>n.dataset.mealDate===date);if(target&&root.getBoundingClientRect)root.scrollTop+=target.getBoundingClientRect().top-root.getBoundingClientRect().top-offset()-delta})}
 function windowAround(all,date){const i=Math.max(0,all.indexOf(date));return {from:all[Math.max(0,i-6)],to:all[Math.min(all.length-1,i+6)]}}
 function jump(date){if(table){if(validDate(date)&&date<=today()){tableDay=date;tablePage=0;render()}return}const book=read()||{},all=mealTimelineDays(book,today());if(!all.includes(date))return;range=windowAround(all,date);render({date,delta:0})}
 function more(direction){const all=mealTimelineDays(read()||{},today());let i=all.indexOf(range.from),j=all.indexOf(range.to);if(direction==='before'&&i>0)range.from=all[Math.max(0,i-8)];else if(direction==='after'&&j>=0&&j<all.length-1)range.to=all[Math.min(all.length-1,j+8)];else return;render()}
 function announce(message){status=message;if(active())render()}
 function render(anchor){
  if(!active())return;observer?.disconnect();observer=null;
  const book=read()||{},all=mealTimelineDays(book,today()),yesterday=dateOffset(today(),-1);
  if(!table){if(!range){const previous=mealDayEntries(book,yesterday).length?yesterday:all.filter(d=>d<yesterday).at(-1)||yesterday;range=windowAround(all,previous);anchor={date:previous,delta:0}}
  else if(!anchor)anchor=currentAnchor();
  // Extend the newest visible end when a real new share arrives; never jump away from reading history.
  if(range.to>=yesterday)range.to=all.at(-1);
  const visible=all.filter(d=>d>=range.from&&d<=range.to);if(!visible.length){range=windowAround(all,yesterday);return render({date:yesterday,delta:0})}
  range.from=visible[0];range.to=visible.at(-1);
  host.innerHTML=mealJournalMarkup({book,days:visible,today:today(),moreBefore:all[0]<range.from,moreAfter:all.at(-1)>range.to,roleName,maskName,job:roleJobs.has(jobId(today())),status,photoBusy:id=>isMealPhotoBusy(scopeKey,id),includeToolbar:!toolbarHost,management,manageOnly});
  }else{
   const keys=tableKeys(),i=keys.indexOf(tableMeal),entries=mealDayEntries(book,tableDay).filter(([id])=>id.split('|')[2]===tableMeal),pages=Math.max(1,...['assistant','user'].map(actor=>entries.filter(([id])=>id.split('|')[1]===actor).length));tablePage=Math.min(tablePage,pages-1);
   const markup=mealJournalMarkup({book,days:[tableDay],today:today(),roleName,maskName,status:projected?'':status,photoBusy:id=>isMealPhotoBusy(scopeKey,id),includeToolbar:false,management:true,mealFilter:tableMeal,surfacePage:projected?tablePage:null});
   const nav='<div class="beTableDate"><button type="button" data-table-day="-1" aria-label="前一天">‹</button><time datetime="'+esc(tableDay)+'">'+esc(tableDay.replace(/-/g,'.'))+'</time><button type="button" data-table-day="1" aria-label="后一天" '+(tableDay>=today()?'disabled':'')+'>›</button></div><div class="beTableMealNav"><button type="button" data-table-meal="-1" '+(i===0?'disabled':'')+' aria-label="上一餐">↑</button><strong>'+esc(mealLabel(tableMeal))+'</strong><button type="button" data-table-meal="1" '+(i===keys.length-1?'disabled':'')+' aria-label="下一餐">↓</button></div>'+(projected&&pages>1?'<div class="beTableRecordNav"><button data-table-page="-1" '+(tablePage===0?'disabled':'')+'>‹</button><span>'+(tablePage+1)+' / '+pages+'</span><button data-table-page="1" '+(tablePage===pages-1?'disabled':'')+'>›</button></div>':'')+(projected&&status?'<p class="beTableStatus" role="status">'+esc(status)+'</p>':'');
   const content='<div class="beTableContents beMealJournalSpread">'+markup+'</div>';
   if(projected){const settings=diningPlaceSettings(entries,tablePage);host.__diningView={meal:tableMeal,settings};host.innerHTML=diningNotesMarkup(settings,id=>isMealPhotoBusy(scopeKey,id));}else host.innerHTML=nav+content;if(navHost)navHost.innerHTML=nav;
   const navRoot=navHost||host;for(const b of navRoot.querySelectorAll('[data-table-day]'))b.onclick=()=>moveDay(Number(b.dataset.tableDay));for(const b of navRoot.querySelectorAll('[data-table-meal]'))b.onclick=()=>moveMeal(Number(b.dataset.tableMeal));for(const b of navRoot.querySelectorAll('[data-table-page]'))b.onclick=()=>{tablePage+=Number(b.dataset.tablePage);render()};
   host.onpointerdown=null;host.onpointerup=null;
   if(!projected){let start=null,touch=null,suppressPhotoClick=false;const scroll=scroller();host.onpointerdown=e=>{if(e.pointerType==='touch'||e.target.closest('button,summary,input,textarea,select')||e.button!==0)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};host.setPointerCapture?.(e.pointerId)};host.onpointerup=e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;swipe(dx,dy)};host.onpointercancel=()=>{start=null};host.ontouchstart=e=>{if(e.touches.length!==1||e.target.closest('button:not(.beMealOriginalButton),summary,input,textarea,select')){touch=null;return}const t=e.touches[0];touch={id:t.identifier,x:t.clientX,y:t.clientY,scroll:scroll.scrollTop};suppressPhotoClick=false};host.ontouchend=e=>{const st=touch;touch=null;if(!st)return;const t=[...e.changedTouches].find(x=>x.identifier===st.id);if(!t)return;const dx=t.clientX-st.x,dy=t.clientY-st.y;if(Math.max(Math.abs(dx),Math.abs(dy))<38)return;suppressPhotoClick=true;if(e.cancelable&&e.target.closest('.beMealOriginalButton'))e.preventDefault();const horizontal=Math.abs(dx)>Math.abs(dy)*1.12,vertical=Math.abs(dy)>Math.abs(dx)*1.12,atEdge=dy<0?st.scroll>=scroll.scrollHeight-scroll.clientHeight-2:st.scroll<=2;if(horizontal||(vertical&&atEdge&&Math.abs(scroll.scrollTop-st.scroll)<5))swipe(dx,dy)};host.ontouchcancel=()=>{touch=null};host.onclick=e=>{if(suppressPhotoClick&&e.target.closest('.beMealOriginalButton')){e.stopPropagation();suppressPhotoClick=false}}}
  }
  if(toolbarHost)toolbarHost.innerHTML=mealToolbarMarkup(roleJobs.has(jobId(today())),manageOnly);
  const controls=toolbarHost||host,share=controls.querySelector('[data-user-meal]'),invite=controls.querySelector('[data-role-meal]'),search=controls.querySelector('[data-meal-search]');
  if(share)share.onclick=()=>openEditor(table?tableDay:today(),table?tableMeal:'other');if(invite){if(table&&tableDay!==today())invite.disabled=true;invite.onclick=()=>generateRole(table?tableDay:today(),table?tableMeal:'other')};if(search)search.onclick=openSearch;
  for(const btn of host.querySelectorAll('[data-meal-more]'))btn.onclick=()=>more(btn.dataset.mealMore);
  for(const btn of host.querySelectorAll('[data-original-meal]'))btn.onclick=()=>{const r=book.records[btn.dataset.originalMeal];if(!r?.photo||document.querySelector('dialog.beMealOriginalDialog')?.open)return;const d=document.createElement('dialog');d.className='beMealOriginalDialog';const img=document.createElement('img');img.src=r.photo;img.alt='完整餐食原图';const close=document.createElement('button');close.type='button';close.textContent='关闭';close.onclick=()=>d.close();d.append(img,close);d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);d.showModal()};
  for(const btn of host.querySelectorAll('[data-edit-meal]'))btn.onclick=()=>{const id=btn.dataset.editMeal;openEditor(id.slice(0,10),id.split('|')[2],book.records[id],id)};
  for(const btn of host.querySelectorAll('[data-remove-meal]'))btn.onclick=async()=>{const id=btn.dataset.removeMeal,[target,actor,k]=id.split('|');if(!confirm('移除这条餐桌分享？已获得积分和成就不会被扣除。'))return;try{await remove(target,actor,k,id);announce('已移除分享')}catch(e){announce(e.message)}};
  for(const btn of host.querySelectorAll('[data-retry-photo]'))btn.onclick=async()=>{const id=btn.dataset.retryPhoto;try{const result=await requestPhoto(id);if(result?.imageError)announce(result.imageError);else if(result?.photo)announce('照片已补充到原分享')}catch(e){announce('照片未保存，请重试')}};
  if(table)return;if(anchor)scrollToDate(anchor.date,anchor.delta);
  if(typeof IntersectionObserver==='function')schedule(()=>{if(!active())return;observer?.disconnect();observer=new IntersectionObserver(entries=>{if(!active()){observer?.disconnect();return}const hit=entries.find(e=>e.isIntersecting);if(hit){observer?.disconnect();more(hit.target.dataset.mealMore)}},{root:scroller()===host?null:scroller(),threshold:.6});for(const n of host.querySelectorAll('[data-meal-more]'))observer.observe(n)});
 }
 function openSearch(){
  if(typeof document==='undefined'||document.querySelector('dialog.beMealSearch')?.open)return;
  const d=document.createElement('dialog');d.className='phone-panel beMealSearch bePortraitEditor';d.setAttribute('tabindex','-1');
  d.innerHTML='<header><h2>日期检索</h2><button type="button" class="beMealCalendarClose" data-close aria-label="关闭">'+journalIcon('M6 6l12 12M18 6 6 18')+'</button></header><div class="beMealCalendar"></div>';
  const calendar=d.querySelector('.beMealCalendar');let month=(table?tableDay:currentAnchor()?.date||range?.to||today()).slice(0,7);
  function draw(){
   calendar.innerHTML=mealCalendarMarkup(read(),month,today());
   for(const b of calendar.querySelectorAll('[data-jump-date]'))b.onclick=()=>{const date=b.dataset.jumpDate;d.close();jump(date)};
   for(const b of calendar.querySelectorAll('[data-meal-month]'))b.onclick=()=>{const next=mealMonthOffset(month,Number(b.dataset.mealMonth));if(next<=today().slice(0,7)&&next>='0001-01'){month=next;draw()}};
  }
  d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);draw();d.showModal();d.focus({preventScroll:true});
 }
 async function generateRole(target,k='other'){
  const key=jobId(target);if(roleJobs.has(key))return;roleJobs.add(key);announce('正在邀请'+roleName+'分享餐食…');
  try{const entry=await requestRole(target,k,mealLabel(k));if(!entry.share){announce(entry.reason||'角色暂时没有准备分享。');return}
   const result=await write(target,'assistant',k,{caption:entry.caption,imagePrompt:mealImageScene(entry),impression:entry.impression,food:entry.food,source:'role-text'});announce(roleName+'分享了餐食'+(result.points?' · 获得 '+result.points+' 积分':'')+(result.unlocked.length?' · 解锁成就':''));
   const image=await requestPhoto(result.recordKey);if(image?.imageError)announce(image.imageError);
  }catch(e){announce('未能分享：'+e.message)}finally{roleJobs.delete(key);const current=wallRefreshes.get(scopeKey);if(current?.host.isConnected)current.render();else wallRefreshes.delete(scopeKey)}
 }
 function openEditor(target,k,existing,recordKey){
  if(document.querySelector('dialog.beMealEditor')?.open)return;
  const d=document.createElement('dialog');d.className='phone-panel beMealEditor bePortraitEditor';
  const a=normalizeMeal(existing);let date=target,busy=false;
  d.innerHTML='<form><h2>分享照片</h2>'+(!recordKey?'<label>日期<input type="date" name="day" value="'+esc(target)+'" max="'+esc(today())+'" required></label>':'')+'<div class="beMealEditorFinal beMealSimplePreview"></div><p role="status" aria-live="polite"></p><input type="file" accept="image/*" hidden><div class="beMealEditorButtons"><button type="button" data-pick>选择照片</button><button type="button" data-cut-retry>重试抠图</button><button type="button" data-cut-manual>手动修正</button></div><label class="beMealCutoutToggle"><input type="checkbox" name="cutout"> 使用抠图</label><label>轮廓美化<select name="line">'+mealLines.map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')+'</select></label><label>餐食名称（选填）<input name="food" maxlength="80" placeholder="例如番茄蛋汤"></label><label>留言（选填）<textarea name="caption" maxlength="300" rows="2" placeholder="留言…"></textarea></label><div class="beMealEditorButtons"><button type="submit">保存分享</button><button type="button" data-close>取消</button></div></form>';
  const form=d.querySelector('form'),final=d.querySelector('.beMealEditorFinal'),file=form.querySelector('[type=file]'),info=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),pick=form.querySelector('[data-pick]');
  const note=s=>info.textContent=s;
  function draw(){final.innerHTML=a.photo?mealPhotoMarkup(a):'<div class="beMealEmpty">尚未选择照片</div>';form.elements.line.value=a.line;submit.disabled=busy||!a.photo;pick.disabled=busy;for(const b of form.querySelectorAll('[data-cut-retry],[data-cut-manual]'))b.disabled=busy||!a.photo;pick.textContent=a.photo?'更换照片':'选择照片';form.elements.cutout.checked=!!a.cutout;form.elements.cutout.disabled=busy||!a.photo||!a.contour.length;form.elements.line.disabled=busy||!a.photo||!a.contour.length||!a.cutout}
  async function auto(seeds=[]){note('正在本地识别餐食轮廓…');const result=await analyzeMealPhoto(a.photo,{seeds});a.aspect=result.aspect;a.contour=result.points;a.contourEngine=result.contourEngine;a.cutout=result.points.length>0;note(result.points.length?(result.contourEngine==='graphcut'?'已使用备用轮廓识别，可手动修正':''):result.error+(result.diagnostic?'（'+result.diagnostic.slice(0,180)+'）':''))}
  async function lock(task){if(busy)return;busy=true;draw();try{await task()}catch(e){note(e.message)}finally{busy=false;if(d.open)draw()}}
  pick.onclick=()=>{if(!busy)file.click()};
  form.querySelector('[data-cut-retry]').onclick=()=>{if(a.photo)lock(()=>auto())};
  form.querySelector('[data-cut-manual]').onclick=()=>{if(busy||!a.photo)return;const panel=document.createElement('dialog');panel.className='phone-panel beMealCorrection';panel.innerHTML='<h3>修正餐食轮廓</h3><p>点击餐食标记保留区域，点击背景标记移除区域。</p><div style="position:relative;touch-action:manipulation"><img style="display:block;width:100%;height:auto" alt="原餐食照片"></div><div class="beMealEditorButtons"><button data-keep>保留</button><button data-drop>移除</button><button data-clear>清空</button><button data-apply>应用</button><button data-cancel>取消</button></div>';const box=panel.querySelector('div'),img=box.querySelector('img'),seeds=[];img.src=a.photo;let keep=true;panel.querySelector('[data-keep]').onclick=()=>{keep=true};panel.querySelector('[data-drop]').onclick=()=>{keep=false};box.onclick=e=>{const r=img.getBoundingClientRect(),x=Math.max(0,Math.min(1000,(e.clientX-r.left)/r.width*1000)),y=Math.max(0,Math.min(1000,(e.clientY-r.top)/r.height*1000));if(seeds.length>=40)return;seeds.push({x,y,keep});const dot=document.createElement('span');dot.style.cssText='position:absolute;pointer-events:none;width:10px;height:10px;border:2px solid white;border-radius:50%;transform:translate(-50%,-50%);background:'+(keep?'#38976e':'#c14e65')+';left:'+x/10+'%;top:'+y/10+'%';box.append(dot)};panel.querySelector('[data-clear]').onclick=()=>{seeds.length=0;box.querySelectorAll('span').forEach(n=>n.remove())};panel.querySelector('[data-apply]').onclick=()=>{if(!seeds.length)return;panel.close();lock(()=>auto(seeds))};panel.querySelector('[data-cancel]').onclick=()=>panel.close();panel.addEventListener('close',()=>panel.remove(),{once:true});d.append(panel);panel.showModal()};
  file.onchange=()=>lock(async()=>{const selected=file.files[0];if(!selected)return;try{note('正在读取照片…');const photo=await readPhoto(selected);a.photo=photo;a.contour=[];a.contourEngine='';a.cutout=false;draw();await auto()}finally{file.value=''}});
  form.elements.cutout.onchange=e=>{a.cutout=e.target.checked;draw()};form.elements.line.onchange=e=>{a.line=e.target.value;draw()};if(form.elements.day)form.elements.day.onchange=e=>{if(validDate(e.target.value)&&e.target.value<=today())date=e.target.value};form.elements.food.value=a.food||'';form.elements.food.oninput=e=>{a.food=e.target.value};form.elements.caption.value=a.caption;form.elements.caption.oninput=e=>{a.caption=e.target.value};
  form.onsubmit=e=>{e.preventDefault();lock(async()=>{if(!a.photo)throw Error('请先选择照片');const result=await write(date,'user',k,a,recordKey);d.close();jump(date);announce(result.points?'已分享，获得 '+result.points+' 积分'+(result.unlocked.length?' · 解锁新成就':''):'分享已保存'+(result.unlocked.length?' · 解锁新成就':''))})};
  form.querySelector('[data-close]').onclick=()=>{if(!busy)d.close()};d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);draw();d.showModal();if(a.photo&&!a.contour.length)lock(auto);

 }
 for(const [key,current] of wallRefreshes)if(!current.host.isConnected){current.dispose?.();wallRefreshes.delete(key)}
 const dispose=()=>{observer?.disconnect();if(projected)host.removeEventListener('be-table-swipe',handleSwipe);if(wallRefreshes.get(scopeKey)?.host===host)wallRefreshes.delete(scopeKey)};
 wallRefreshes.set(scopeKey,{host,render,dispose});render();
 return {render,jump,dispose};
}
