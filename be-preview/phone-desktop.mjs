import {todoAppearance} from './phone-todo-state.mjs?v=2';
import {courseAppearance} from './phone-courses.mjs?v=1';

export const apps=[
 ['social','聊天'],['outing','外出'],['game','游戏'],['album','相册'],
 ['cards','角色卡'],['masks','面具'],['individual','个体档案'],['research','实验室'],
 ['settings','设置'],['beautify','美化'],['worldbook','世界书'],['presets','预设'],
 ['inspectphone','查手机'],['diary','日记'],['memorybucket','记忆桶'],['homestead','家园'],['schedule','日程'],
];
export const dockApps=apps.filter(([id])=>id!=='album');
export const dockLimit=4;
const defaultDock=['social','outing','settings'];

export const widgets=[
 {id:'clock',name:'时钟与头像',description:'本机时间和当前面具。'},
 {id:'weather',name:'倒悬山脉',description:'显示本地天气与高低温。'},
 {id:'calendar',name:'迷你日历',description:'每月日历，标出今天。'},
 {id:'note',name:'桌面便签',description:'点便签就能写，随账号同步。'},
 {id:'courses',name:'课程卡片',description:'滑动查看课表，自动定位当前课程。'},
 {id:'todo',name:'待办事项',description:'显示日程 App 的待办，可在桌面勾选。'},
];
export const styles=[
 {id:'paper',name:'撕纸',description:'原来的纸片和手绘图标'},
 {id:'outline',name:'磨砂玻璃',description:'圆角方框和线描图标'},
 {id:'stamp',name:'印章',description:'浅底圆形和 Tabler 图标'},
];
const appIds=apps.map(([id])=>id);
const widgetIds=widgets.map(({id})=>id);
const secondPageApps=new Set(['inspectphone','diary','memorybucket','homestead','schedule']);
const original=['clock','weather',...appIds.filter(id=>!secondPageApps.has(id))];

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

export function normalizeDesktop(input){
 const keys=new Set([...appIds,...widgetIds]);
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
  dock: Array.isArray(input?.dock)
   ? [...new Set(input.dock.filter(id=>dockApps.some(([key])=>key===id)))].slice(0,dockLimit)
   : [...defaultDock],
  style:styles.some(s=>s.id===input?.style)?input.style:'outline',
  note:typeof input?.note==='string'?input.note.slice(0,240):'',
  mountainColors:normalizeMountainColors(input?.mountainColors),
  courseAppearance:courseAppearance(input?.courseAppearance),
  todoAppearance:todoAppearance(input?.todoAppearance),
  todoSide:input?.todoSide==='right'?'right':'left',
 };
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

export function worldBookPosition(entry){
 return entry?.position==='before'?'before':'after';
}

export function worldBookAlwaysOn(entry){
 return !String(entry.keywords??'').trim();
}

export function splitWorldBookEntries(entries){
 const shared=[],personal=[];
 const counts={before:0,after:0};
 for(const {sharedBefore,...entry} of entries){
  const position=worldBookPosition(entry);
  if(worldBookAlwaysOn(entry)){
   shared.push(entry);
   counts[position]++;
  }else{
   personal.push({...entry,sharedBefore:counts[position]});
  }
 }
 return {shared,personal};
}

// Older saves stored all entries on the role. Keep its existing relative order
// while moving the permanent entries to the account.
export function migrateSharedWorldBook(data){
 if(!Array.isArray(data.sharedWorldBook))data.sharedWorldBook=[];
 for(const role of data.cards){
  if(!Array.isArray(role.worldBook))continue;
  const entries=role.worldBook.filter(Boolean);
  if(entries.every(entry=>!worldBookAlwaysOn(entry)&&Number.isInteger(entry.sharedBefore)))continue;
  const {shared,personal}=splitWorldBookEntries([...data.sharedWorldBook,...entries]);
  data.sharedWorldBook=shared;
  role.worldBook=personal;
 }
}

export function orderedWorldBookEntries(shared,personal){
 const entries=[];
 for(const position of ['before','after']){
  const common=shared.filter(entry=>worldBookPosition(entry)===position);
  const slots=Array.from({length:common.length+1},()=>[]);
  for(const entry of Array.isArray(personal)?personal:[]){
   if(!entry||worldBookPosition(entry)!==position)continue;
   const slot=Number.isInteger(entry.sharedBefore)?Math.max(0,Math.min(common.length,entry.sharedBefore)):common.length;
   slots[slot].push(entry);
  }
  for(const [i,slot] of slots.entries()){
   entries.push(...slot);
   if(i<common.length)entries.push(common[i]);
  }
 }
 return entries;
}

export function worldBookContext(entries,message){
 const context={before:'',after:''};
 if(!Array.isArray(entries))return context;
 const text=message.toLowerCase();
 let remainingMatches=8;
 for(const position of Object.keys(context)){
  const references=[];
  for(const entry of entries){
   if(!entry?.enabled||worldBookPosition(entry)!==position)continue;
   const keywords=String(entry.keywords??'').trim();
   if(keywords){
    if(!remainingMatches||!keywords.split(/[,，、]+/).some(key=>key.trim()&&text.includes(key.trim().toLowerCase())))continue;
    remainingMatches--;
   }
   references.push({title:entry.title,content:entry.body});
  }
  if(references.length)context[position]=JSON.stringify(references);
 }
 return context;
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
export function openDesktopNote(text,onSave){
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel beNoteEditor';
 dialog.innerHTML='<form><label>桌面便签<textarea name="note" rows="5" maxlength="240"></textarea></label><p role="status"></p><button type="submit">保存</button><button data-close type="button">取消</button></form>';
 document.body.append(dialog);
 const form=dialog.querySelector('form');
 form.elements.note.value=text;
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 form.onsubmit=async e=>{
  e.preventDefault();
  const submit=form.querySelector('[type=submit]');
  submit.disabled=true;
  try{await onSave(form.elements.note.value.trim());dialog.close()}
  catch(error){form.querySelector('[role=status]').textContent=error.message||'保存失败';submit.disabled=false}
 };
 dialog.showModal();
}

export function attachDesktopDrag(root,initialPage,onPage,onMove){
 const viewport=root.querySelector('.beDesktopPages');
 const pages=Array.from(viewport.children);
 const grids=pages.map(page=>page.querySelector('.beApps'));
 const foot=root.querySelector('.beFoot');
 const indicators=[];
 let measuredHeight=0,measuredWidth=0;
 let press,settling=false,suppressUntil=0,activePage=initialPage;
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const slides=new WeakMap();
 const getTile=target=>target?.closest?.('[data-desktop-item]');
 const layouts=grids.map(grid=>Array.from(grid.children));
 const order=()=>layouts.map(layout=>layout.map(tile=>tile.dataset.desktopItem));
 const nextTile=(layout,tile)=>layout[layout.indexOf(tile)+1]??null;
 const todo=viewport.querySelector('[data-desktop-item="todo"]');
 const todoSide=()=>todo?.dataset.todoSide||'left';
 function useTodoSide(side){if(todo)todo.dataset.todoSide=side}
 function appendPage(){
  const page=document.createElement('section'),grid=document.createElement('div');
  page.className='beDesktopPage';
  page.setAttribute('aria-label','桌面第 '+(pages.length+1)+' 页');
  grid.className='beApps';
  page.append(grid);viewport.append(page);
  pages.push(page);grids.push(grid);layouts.push([]);
 }
 function updatePageDots(){
  if(indicators.length===pages.length)return;
  indicators.length=0;
  foot.replaceChildren();
  for(let i=0;i<pages.length;i++){
   const button=document.createElement('button');
   button.className='bePageDot';
   button.type='button';
   button.setAttribute('aria-label',['第一页','第二页'][i]||'第 '+(i+1)+' 页');
   button.onclick=()=>{if(!press?.ghost)turnPage(i,true)};
   foot.append(button);indicators.push(button);
  }
 }
 function fitPages(){
  measuredHeight=viewport.clientHeight;
  measuredWidth=viewport.clientWidth;
  if(!measuredHeight)return;
  root.style.setProperty('--desktop-page-height',measuredHeight+'px');
  // Retain stored page breaks and put any overflow on extra horizontal pages.
  for(let index=0;index<grids.length;index++){
   const layout=layouts[index];
   let split=layout.findIndex(tile=>tile.offsetTop+tile.offsetHeight>measuredHeight);
   if(split<0||layout.length===1)continue;
   if(split===0)split=1;
   else if(layout[split].classList.contains('beApp')){
    const top=layout[split].offsetTop;
    while(split>1&&layout[split-1].offsetTop===top)split--;
   }
   const excess=layout.splice(split);
   appendPage();
   layouts[layouts.length-1].push(...excess);
   grids[grids.length-1].append(...excess);
  }
  while(pages.length>2&&!layouts.at(-1).length){pages.pop().remove();grids.pop();layouts.pop()}
  updatePageDots();
 }


 function showPage(index){
  activePage=index;
  pages.forEach((page,i)=>{page.inert=i!==index});
  indicators.forEach((dot,i)=>{
   if(i===index)dot.setAttribute('aria-current','page');
   else dot.removeAttribute('aria-current');
  });
  onPage(index,layouts[index][0]?.dataset.desktopItem);
 }
 function turnPage(index,smooth=false){
  index=Math.max(0,Math.min(index,pages.length-1));
  viewport.scrollTo({left:index*viewport.clientWidth,behavior:smooth&&!reducedMotion.matches?'smooth':'instant'});
  if(!smooth||reducedMotion.matches)showPage(index);
 }
 fitPages();
 turnPage(initialPage);
 viewport.addEventListener('scroll',()=>{
  if(root.isConnected&&!press?.ghost&&viewport.clientWidth)showPage(Math.max(0,Math.min(pages.length-1,Math.round(viewport.scrollLeft/viewport.clientWidth))));
 },{passive:true});
 const observer=new ResizeObserver(()=>{
  if(!root.isConnected){observer.disconnect();return}
  if(press||settling)return;
  if(viewport.clientWidth!==measuredWidth||viewport.clientHeight!==measuredHeight){fitPages();turnPage(activePage)}
 });
 observer.observe(viewport);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

 function animate(tile,frames,ms){
  if(reducedMotion.matches||!tile.animate)return null;
  return tile.animate(frames,{duration:ms,easing:'cubic-bezier(.2,.8,.2,1)'});
 }
 function shift(index,tile,before){
  const layout=layouts[index];
  if(tile===before||nextTile(layout,tile)===before)return;
  const others=layout.filter(other=>other!==tile);
  const positions=others.map(other=>other.getBoundingClientRect());
  others.forEach(other=>slides.get(other)?.cancel());
  layout.splice(layout.indexOf(tile),1);
  layout.splice(before?layout.indexOf(before):layout.length,0,tile);
  layout.forEach((item,i)=>{item.style.order=i});
  const destinations=others.map(other=>other.getBoundingClientRect());
  for(let i=0;i<others.length;i++){
   const dx=positions[i].left-destinations[i].left;
   const dy=positions[i].top-destinations[i].top;
   if(Math.hypot(dx,dy)<1)continue;
   const animation=animate(others[i],[{transform:'translate3d('+dx+'px,'+dy+'px,0)'},{transform:'none'}],195);
   if(animation)slides.set(others[i],animation);
  }
 }

 function commitLayout(index){
  const grid=grids[index],layout=layouts[index];
  let at=grid.firstElementChild;
  for(const tile of layout){
   if(tile!==at)grid.insertBefore(tile,at);
   tile.style.order='';
   at=tile.nextElementSibling;
  }
 }

 function findSlot(index,cursor){
  const gridBox=grids[index].getBoundingClientRect();
  const x=cursor.x-gridBox.left,y=cursor.y-gridBox.top;
  // Use layout positions so moving tiles never change their own drop targets.
  for(const tile of layouts[index]){
   const fullRow=tile===todo;
   const left=fullRow?0:tile.offsetLeft,top=tile.offsetTop,width=fullRow?gridBox.width:tile.offsetWidth,height=tile.offsetHeight;
   const insetX=Math.min(14,width*.14),insetY=Math.min(10,height*.12);
   if(x>=left+insetX&&x<=left+width-insetX&&y>=top+insetY&&y<=top+height-insetY)return tile;
  }
 }

 function placeGhost(state){
  const {cursor,origin,box}=state;
  const x=box.left+cursor.x-origin.x,y=box.top+cursor.y-origin.y;
  state.ghostTransform='translate3d('+x+'px,'+y+'px,0) scale(1.045)';
  state.ghost.style.transform=state.ghostTransform;
 }
 function transfer(state,to){
  const from=state.page,tile=state.tile;
  layouts[from].splice(layouts[from].indexOf(tile),1);
  layouts[to].push(tile);
  grids[to].append(tile);
  commitLayout(from);
  commitLayout(to);
  if(tile.offsetTop+tile.offsetHeight>measuredHeight&&layouts[to].length>1)shift(to,tile,layouts[to][0]);
  delete grids[from].dataset.dragging;
  grids[to].dataset.dragging='true';
  state.page=to;
  state.lastSlot=null;
  turnPage(to);
 }
 function updateLayout(state){
  const {page,cursor}=state;
  const box=grids[page].getBoundingClientRect();
  if(state.tile===todo&&Math.abs(cursor.x-state.origin.x)>10&&cursor.x>box.left&&cursor.x<box.right){
   const center=box.left+box.width/2;
   if(cursor.x>center+10)useTodoSide('right');
   else if(cursor.x<center-10)useTodoSide('left');
  }
  if(state.lastSlot&&distance(cursor,state.lastSlot)<9)return;
  const target=findSlot(page,cursor);
  if(!target||target===state.tile)return;
  const layout=layouts[page];
  const below=layout.indexOf(target)>layout.indexOf(state.tile);
  shift(page,state.tile,below?nextTile(layout,target):target);
  state.lastSlot=cursor;
 }
 function frame(now){
  if(!press?.ghost)return;
  if(!root.isConnected){finish();return}
  const state=press,{cursor}=state;
  const box=viewport.getBoundingClientRect();
  const next=state.page<pages.length-1&&cursor.x>=box.right-28?state.page+1:
   state.page>0&&cursor.x<=box.left+28?state.page-1:null;
  if(cursor.x>box.left+36&&cursor.x<box.right-36)state.edgeHeld=false;
  if(next!==state.edge){state.edge=next;state.edgeStart=now}
  if(next!==null&&!state.edgeHeld&&now-state.edgeStart>=400){
   state.edgeHeld=true;
   transfer(state,next);
  }
  if(state.moved){
   updateLayout(state);
   placeGhost(state);
   state.moved=false;
  }
  state.frame=requestAnimationFrame(frame);
 }

 function activate(){
  if(!press||!root.isConnected)return;
  const {tile}=press;
  const selection=window.getSelection();
  if(selection?.anchorNode&&root.contains(selection.anchorNode))selection.removeAllRanges();
  press.box=tile.getBoundingClientRect();
  const ghost=tile.cloneNode(true);
  ghost.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  ghost.removeAttribute('id');
  ghost.removeAttribute('data-desktop-item');
  ghost.setAttribute('aria-hidden','true');
  ghost.inert=true;
  ghost.classList.add('beDragGhost');
  ghost.style.width=press.box.width+'px';
  root.append(ghost);
  press.ghost=ghost;
  tile.dataset.beDragging='true';
  grids[press.page].dataset.dragging='true';
  if(press.mouse){
   try{viewport.setPointerCapture(press.id)}catch{}
  }
  placeGhost(press);
  press.frame=requestAnimationFrame(frame);
 }

 function begin(tile,cursor,id,mouse){
  const page=grids.indexOf(tile?.parentElement);
  if(page<0||page!==activePage||press||settling)return;
  suppressUntil=0;
  press={tile,cursor,origin:cursor,id,mouse,page,from:page,next:nextTile(layouts[page],tile),original:order(),originalSide:todoSide(),edge:null};
  press.timer=setTimeout(activate,365);
 }
 function finish(drop=false){
  if(!press)return false;
  const state=press;
  press=null;
  clearTimeout(state.timer);
  if(!state.ghost)return false;
  cancelAnimationFrame(state.frame);
  if(state.mouse&&viewport.hasPointerCapture?.(state.id))viewport.releasePointerCapture(state.id);
  if(drop&&state.moved){updateLayout(state);placeGhost(state)}
  if(!drop&&root.isConnected){
   useTodoSide(state.originalSide);
   if(state.page!==state.from)transfer(state,state.from);
   shift(state.page,state.tile,state.next);
  }
  const moved=order();
  const changed=drop&&(todoSide()!==state.originalSide||moved.some((page,i)=>page.length!==state.original[i].length||page.some((id,j)=>id!==state.original[i][j])));
  delete grids[state.page].dataset.dragging;
  commitLayout(state.page);
  if(changed){
   fitPages();
   const landed=grids.indexOf(state.tile.parentElement);
   if(landed>=0){state.page=landed;turnPage(landed)}
  }
  const next=order();
  suppressUntil=Date.now()+450;
  settling=true;
  const box=state.tile.getBoundingClientRect();
  const landing=animate(state.ghost,[
   {transform:state.ghostTransform},
   {transform:'translate3d('+box.left+'px,'+box.top+'px,0) scale(1)'},
  ],165);
  const clear=()=>{
   state.ghost.remove();
   delete state.tile.dataset.beDragging;
   commitLayout(state.page);
  };
  const animationDone=landing?landing.finished.then(clear,clear):Promise.resolve(clear());
  const saved=changed?onMove(next,state.tile.dataset.desktopItem,todoSide()):undefined;
  Promise.allSettled([animationDone,saved]).then(()=>{settling=false});
  return true;
 }
 function move(cursor){
  if(!press)return false;
  if(!press.ghost&&distance(cursor,press.origin)>9){finish();return false}
  press.cursor=cursor;
  press.moved=true;
  return Boolean(press.ghost);
 }

 viewport.addEventListener('be-widget-page',e=>{
  if(press?.ghost||settling||![-1,1].includes(e.detail))return;
  const page=activePage+e.detail;
  if(pages[page])turnPage(page,true);
 });
 viewport.addEventListener('be-widget-swipe',e=>{if(press&&press.tile===getTile(e.target)&&!press.ghost)finish()});
 viewport.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){finish();return}
  const p=e.changedTouches[0];
  begin(getTile(e.target),{x:p.clientX,y:p.clientY},p.identifier,false);
 },{passive:true});
 viewport.addEventListener('touchmove',e=>{
  if(!press||press.mouse)return;
  const p=Array.from(e.touches).find(t=>t.identifier===press.id);
  if(p&&move({x:p.clientX,y:p.clientY})&&e.cancelable)e.preventDefault();
 },{passive:false});
 viewport.addEventListener('touchend',e=>{
  if(press&&!press.mouse&&Array.from(e.changedTouches).some(t=>t.identifier===press.id)&&finish(true)&&e.cancelable)e.preventDefault();
 },{passive:false});
 viewport.addEventListener('touchcancel',()=>finish());
 viewport.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'&&e.button===0)begin(getTile(e.target),{x:e.clientX,y:e.clientY},e.pointerId,true);
 });
 viewport.addEventListener('pointermove',e=>{
  if(press?.mouse&&press.id===e.pointerId&&move({x:e.clientX,y:e.clientY}))e.preventDefault();
 });
 viewport.addEventListener('pointerup',e=>{if(press?.mouse&&press.id===e.pointerId)finish(true)});
 viewport.addEventListener('pointerleave',()=>{if(press?.mouse&&!press.ghost)finish()});
 viewport.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')finish()});
 viewport.addEventListener('lostpointercapture',()=>{if(press?.mouse)finish()});
 for(const type of ['contextmenu','selectstart','dragstart']){
  viewport.addEventListener(type,e=>{if(getTile(e.target))e.preventDefault()});
 }
 viewport.addEventListener('click',e=>{
  if(Date.now()<suppressUntil&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0}
 },true);
 viewport.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&press?.ghost){e.preventDefault();finish();return}
  if(!e.altKey||!/^Arrow/.test(e.key)||press||settling)return;
  const source=getTile(e.target);
  if(!source)return;
  const index=grids.indexOf(source.parentElement),layout=layouts[index];
  const reverse=e.key==='ArrowLeft'||e.key==='ArrowUp';
  const target=layout[layout.indexOf(source)+(reverse?-1:1)];
  if(e.shiftKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
   const to=index+(reverse?-1:1);
   if(!pages[to])return;
   transfer({tile:source,page:index},to);
   delete grids[to].dataset.dragging;
  }else if(source===todo&&/Arrow(?:Left|Right)/.test(e.key)){
   useTodoSide(reverse?'left':'right');
  }else{
   if(!target)return;
   shift(index,source,reverse?target:nextTile(layout,target));
  }
  e.preventDefault();
  commitLayout(grids.indexOf(source.parentElement));
  fitPages();
  turnPage(grids.indexOf(source.parentElement));
  e.target.focus({preventScroll:true});
  settling=true;
  Promise.resolve(onMove(order(),source.dataset.desktopItem,todoSide())).then(()=>{settling=false},()=>{settling=false});
 });
}

// Tabler Icons by Paweł Kuna, MIT. See tabler-icons-LICENSE.txt.
const tabler={
 aperture:'<circle cx="12" cy="12" r="9"/><path d="m14.3 3.3 3.1 5.4m3.3 1h-6.2m3.8 8.6-3.1-5.4m-5.5 7.8-3.1-5.4m-3.3-1h6.2M5.7 5.7l3.1 5.4"/><path d="m10.1 8.7-1.9 3.3 1.9 3.3h3.8l1.9-3.3-1.9-3.3z"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
 social:"<path d=\"M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1\" />",
 outing:"<path d=\"M3 21a5.55 5.55 0 0 0 5.265 -3.795l.735 -2.205a8.775 8.775 0 0 1 8.325 -6h3.675\" /><path d=\"M20 9v12\" /><path d=\"M8 21v-3\" /><path d=\"M12 21v-10\" /><path d=\"M16 9.5v11.5\" /><path d=\"M15 3h5v3h-5l0 -3\" /><path d=\"M6 8l4 -3l2 2.5l-4 3l-1.8 -.5l-.2 -2\" />",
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
 schedule:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 4h3m-3 3h6"/>',
 calendar:"<path d=\"M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12\" /><path d=\"M16 3v4\" /><path d=\"M8 3v4\" /><path d=\"M4 11h16\" />",
 note:"<path d=\"M13 20l7 -7\" /><path d=\"M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7\" />",
};
export function tablerSvg(name){
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(tabler[name]||'')+'</svg>';
}
