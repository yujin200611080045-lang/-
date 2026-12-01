export const apps=[
 ['social','聊天'],['outing','外出'],['game','游戏'],['album','相册'],
 ['cards','角色卡'],['masks','面具'],['individual','个体档案'],['research','实验室'],
 ['settings','设置'],['beautify','美化'],
];
export const widgets=[
 {id:'clock',name:'时钟与头像',description:'本机时间和当前面具。'},
 {id:'weather',name:'倒悬山脉',description:'显示本地天气与高低温。'},
 {id:'calendar',name:'迷你日历',description:'每月日历，标出今天。'},
 {id:'note',name:'桌面便签',description:'点便签就能写，随账号同步。'},
];
export const styles=[
 {id:'paper',name:'撕纸',description:'原来的纸片和手绘图标'},
 {id:'outline',name:'线描',description:'黑底细边和 Tabler 图标'},
 {id:'stamp',name:'印章',description:'浅底圆形和 Tabler 图标'},
];
const appIds=apps.map(([id])=>id);
const widgetIds=widgets.map(({id})=>id);
const original=['clock','weather',...appIds];

export function normalizeDesktop(input){
 const keys=[...appIds,...widgetIds];
 const order=Array.isArray(input?.order)?[...new Set(input.order.filter(id=>keys.includes(id)))]:[...original];
 for(const id of appIds)if(!order.includes(id))order.push(id);
 return {
  order,
  style:styles.some(s=>s.id===input?.style)?input.style:'paper',
  note:typeof input?.note==='string'?input.note.slice(0,240):'',
 };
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

export function attachDesktopDrag(grid,shell,onMove){
 let press,settling=false,suppressUntil=0;
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const slides=new WeakMap();
 const getTile=target=>target?.closest?.('[data-desktop-item]');
 const layout=Array.from(grid.children).filter(tile=>tile.dataset.desktopItem);
 const nextTile=tile=>layout[layout.indexOf(tile)+1]??null;
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

 function animate(tile,frames,ms){
  if(reducedMotion.matches||!tile.animate)return null;
  return tile.animate(frames,{duration:ms,easing:'cubic-bezier(.2,.8,.2,1)'});
 }
 function shift(tile,before){
  if(tile===before||nextTile(tile)===before)return;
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

 function commitLayout(){
  let at=grid.firstElementChild;
  for(const tile of layout){
   if(tile!==at)grid.insertBefore(tile,at);
   tile.style.order='';
   at=tile.nextElementSibling;
  }
 }

 function findSlot(cursor){
  const gridBox=grid.getBoundingClientRect();
  const x=cursor.x-gridBox.left,y=cursor.y-gridBox.top;
  // Use layout positions so moving tiles never change their own drop targets.
  for(const tile of layout){
   const left=tile.offsetLeft,top=tile.offsetTop,width=tile.offsetWidth,height=tile.offsetHeight;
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
 function updateLayout(state){
  const slot=state.lastSlot;
  if(slot&&distance(state.cursor,slot)<9&&Math.abs(shell.scrollTop-slot.scroll)<8)return;
  const target=findSlot(state.cursor);
  if(!target||target===state.tile)return;
  const below=layout.indexOf(target)>layout.indexOf(state.tile);
  shift(state.tile,below?nextTile(target):target);
  state.lastSlot={...state.cursor,scroll:shell.scrollTop};
 }
 function frame(){
  if(!press?.ghost)return;
  if(!grid.isConnected){finish();return}
  const {cursor}=press;
  const box=shell.getBoundingClientRect(),margin=46;
  const delta=cursor.y<box.top+margin?-Math.min(11,(box.top+margin-cursor.y)/5):
   cursor.y>box.bottom-margin?Math.min(11,(cursor.y-box.bottom+margin)/5):0;
  const before=shell.scrollTop;
  if(delta&&shell.scrollHeight>shell.clientHeight)shell.scrollTop+=delta;
  if(press.moved||before!==shell.scrollTop){
   updateLayout(press);
   placeGhost(press);
   press.moved=false;
  }
  press.frame=requestAnimationFrame(frame);
 }

 function activate(){
  if(!press||!grid.isConnected)return;
  const {tile}=press;
  const selection=window.getSelection();
  if(selection?.anchorNode&&grid.contains(selection.anchorNode))selection.removeAllRanges();
  press.box=tile.getBoundingClientRect();
  const ghost=tile.cloneNode(true);
  ghost.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  ghost.removeAttribute('id');
  ghost.removeAttribute('data-desktop-item');
  ghost.setAttribute('aria-hidden','true');
  ghost.inert=true;
  ghost.classList.add('beDragGhost');
  ghost.style.width=press.box.width+'px';
  grid.append(ghost);
  press.ghost=ghost;
  tile.dataset.beDragging='true';
  grid.dataset.dragging='true';
  if(press.mouse){
   try{grid.setPointerCapture(press.id)}catch{}
  }
  placeGhost(press);
  press.frame=requestAnimationFrame(frame);
 }

 function begin(tile,cursor,id,mouse){
  if(!tile||tile.parentElement!==grid||press||settling)return;
  suppressUntil=0;
  press={tile,cursor,origin:cursor,id,mouse,next:nextTile(tile),original:layout.map(el=>el.dataset.desktopItem)};
  press.timer=setTimeout(activate,365);
 }
 function finish(drop=false){
  if(!press)return false;
  const state=press;
  press=null;
  clearTimeout(state.timer);
  if(!state.ghost)return false;
  cancelAnimationFrame(state.frame);
  if(state.mouse&&grid.hasPointerCapture?.(state.id))grid.releasePointerCapture(state.id);
  if(drop&&state.moved){updateLayout(state);placeGhost(state)}
  if(!drop&&grid.isConnected)shift(state.tile,state.next);
  const next=layout.map(tile=>tile.dataset.desktopItem);
  const changed=drop&&next.some((id,i)=>id!==state.original[i]);
  delete grid.dataset.dragging;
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
   commitLayout();
  };
  const animationDone=landing?landing.finished.then(clear,clear):Promise.resolve(clear());
  const saved=changed?onMove(next,state.tile.dataset.desktopItem):undefined;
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

 grid.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){finish();return}
  const p=e.changedTouches[0];
  begin(getTile(e.target),{x:p.clientX,y:p.clientY},p.identifier,false);
 },{passive:true});
 grid.addEventListener('touchmove',e=>{
  if(!press||press.mouse)return;
  const p=Array.from(e.touches).find(t=>t.identifier===press.id);
  if(p&&move({x:p.clientX,y:p.clientY})&&e.cancelable)e.preventDefault();
 },{passive:false});
 grid.addEventListener('touchend',e=>{
  if(press&&!press.mouse&&Array.from(e.changedTouches).some(t=>t.identifier===press.id)&&finish(true)&&e.cancelable)e.preventDefault();
 },{passive:false});
 grid.addEventListener('touchcancel',()=>finish());
 grid.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'&&e.button===0)begin(getTile(e.target),{x:e.clientX,y:e.clientY},e.pointerId,true);
 });
 grid.addEventListener('pointermove',e=>{
  if(press?.mouse&&press.id===e.pointerId&&move({x:e.clientX,y:e.clientY}))e.preventDefault();
 });
 grid.addEventListener('pointerup',e=>{if(press?.mouse&&press.id===e.pointerId)finish(true)});
 grid.addEventListener('pointerleave',()=>{if(press?.mouse&&!press.ghost)finish()});
 grid.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')finish()});
 grid.addEventListener('lostpointercapture',()=>{if(press?.mouse)finish()});
 for(const type of ['contextmenu','selectstart','dragstart']){
  grid.addEventListener(type,e=>{if(getTile(e.target))e.preventDefault()});
 }
 grid.addEventListener('click',e=>{
  if(Date.now()<suppressUntil&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0}
 },true);
 grid.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&press?.ghost){e.preventDefault();finish();return}
  if(!e.altKey||!/^Arrow/.test(e.key)||press||settling)return;
  const source=getTile(e.target);
  if(!source)return;
  const reverse=e.key==='ArrowLeft'||e.key==='ArrowUp';
  const target=layout[layout.indexOf(source)+(reverse?-1:1)];
  if(!target?.dataset.desktopItem)return;
  e.preventDefault();
  shift(source,reverse?target:nextTile(target));
  commitLayout();
  e.target.focus({preventScroll:true});
  settling=true;
  Promise.resolve(onMove(layout.map(tile=>tile.dataset.desktopItem),source.dataset.desktopItem)).finally(()=>{settling=false});
 });
}

// Tabler Icons by Paweł Kuna, MIT. See tabler-icons-LICENSE.txt.
const tabler={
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
 calendar:"<path d=\"M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12\" /><path d=\"M16 3v4\" /><path d=\"M8 3v4\" /><path d=\"M4 11h16\" />",
 note:"<path d=\"M13 20l7 -7\" /><path d=\"M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7\" />",
};
export function tablerSvg(name){
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(tabler[name]||'')+'</svg>';
}
