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
export function reposition(order,id,target,after){
 if(id===target||!order.includes(id)||!order.includes(target))return order;
 const next=order.filter(key=>key!==id);
 next.splice(next.indexOf(target)+(after?1:0),0,id);
 return next.every((key,i)=>key===order[i])?order:next;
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
 let press, suppressUntil=0;
 const getTile=target=>target?.closest?.('[data-desktop-item]');
 const point=(x,y)=>({x,y});
 function pickTile(cursor){
  const direct=getTile(document.elementFromPoint(cursor.x,cursor.y));
  if(direct?.parentElement===grid)return direct;
  let chosen=null,min=Infinity;
  for(const tile of grid.children){
   if(!tile.dataset.desktopItem)continue;
   const box=tile.getBoundingClientRect();
   const dx=Math.max(box.left-cursor.x,0,cursor.x-box.right);
   const dy=Math.max(box.top-cursor.y,0,cursor.y-box.bottom);
   const distance=Math.hypot(dx,dy);
   if(distance<min){min=distance;chosen=tile}
  }
  return chosen;
 }
 function updateDrop(){
  if(!press?.ghost)return;
  const {cursor,ghost,origin,box}=press;
  ghost.style.transform='translate('+ (box.left+cursor.x-origin.x)+'px,'+(box.top+cursor.y-origin.y)+'px)';
  const target=pickTile(cursor);
  let side='';
  if(target&&target!==press.tile){
   const bounds=target.getBoundingClientRect();
   if(target.matches('.beWidget'))side=cursor.y<(bounds.top+bounds.bottom)/2?'before':'after';
   else side=cursor.x<(bounds.left+bounds.right)/2?'before':'after';
  }
  if(press.target)delete press.target.dataset.dropSide;
  press.target=side?target:null;press.side=side;
  if(side)target.dataset.dropSide=side;
 }
 function scrollNearEdge(){
  if(!press?.ghost)return;
  const box=shell.getBoundingClientRect(),margin=52,y=press.cursor.y;
  const delta=y<box.top+margin?-Math.min(12,(box.top+margin-y)/4):
   y>box.bottom-margin?Math.min(12,(y-box.bottom+margin)/4):0;
  if(delta&&shell.scrollHeight>shell.clientHeight){shell.scrollTop+=delta;updateDrop()}
  press.frame=requestAnimationFrame(scrollNearEdge);
 }
 function activate(){
  if(!press||!grid.isConnected)return;
  const {tile}=press;
  press.box=tile.getBoundingClientRect();
  const ghost=tile.cloneNode(true);
  ghost.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  ghost.removeAttribute('id');
  ghost.removeAttribute('data-desktop-item');
  ghost.setAttribute('aria-hidden','true');
  ghost.inert=true;
  ghost.classList.add('beDragGhost');
  ghost.style.width=press.box.width+'px';
  Object.assign(ghost.style,{'--paper':'#eeece7','--ink':'#141414'});
  grid.append(ghost);
  press.ghost=ghost;
  tile.dataset.beDragging='true';
  grid.dataset.dragging='true';
  if(press.mouse&&grid.setPointerCapture){
   try{grid.setPointerCapture(press.id)}catch{}
  }
  updateDrop();
  press.frame=requestAnimationFrame(scrollNearEdge);
 }
 function begin(tile,cursor,id,mouse){
  if(!tile||tile.parentElement!==grid||press)return;
  press={tile,cursor,origin:cursor,id,mouse};
  press.timer=setTimeout(activate,400);
 }
 function finish(drop=false){
  if(!press)return false;
  const current=press;
  press=null;
  clearTimeout(current.timer);
  if(!current.ghost)return false;
  cancelAnimationFrame(current.frame);
  if(current.mouse&&grid.hasPointerCapture?.(current.id))grid.releasePointerCapture(current.id);
  delete grid.dataset.dragging;
  delete current.tile.dataset.beDragging;
  if(current.target)delete current.target.dataset.dropSide;
  current.ghost.remove();
  suppressUntil=Date.now()+650;
  if(drop&&current.target)onMove(current.tile.dataset.desktopItem,current.target.dataset.desktopItem,current.side==='after');
  return true;
 }
 function move(cursor){
  if(!press)return false;
  if(!press.ghost&&Math.hypot(cursor.x-press.origin.x,cursor.y-press.origin.y)>9){finish();return false}
  press.cursor=cursor;
  updateDrop();
  return Boolean(press.ghost);
 }
 grid.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){finish();return}
  const p=e.changedTouches[0];
  begin(getTile(e.target),point(p.clientX,p.clientY),p.identifier,false);
 },{passive:true});
 grid.addEventListener('touchmove',e=>{
  if(!press||press.mouse)return;
  const p=[...e.touches].find(t=>t.identifier===press.id);
  if(p&&move(point(p.clientX,p.clientY))&&e.cancelable)e.preventDefault();
 },{passive:false});
 grid.addEventListener('touchend',e=>{
  if(press&&!press.mouse&&[...e.changedTouches].some(t=>t.identifier===press.id)&&finish(true)&&e.cancelable)e.preventDefault();
 },{passive:false});
 grid.addEventListener('touchcancel',()=>finish());
 grid.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'&&e.button===0)begin(getTile(e.target),point(e.clientX,e.clientY),e.pointerId,true);
 });
 grid.addEventListener('pointermove',e=>{
  if(press?.mouse&&press.id===e.pointerId&&move(point(e.clientX,e.clientY)))e.preventDefault();
 });
 grid.addEventListener('pointerup',e=>{if(press?.mouse&&press.id===e.pointerId)finish(true)});
 grid.addEventListener('pointerleave',()=>{if(press?.mouse&&!press.ghost)finish()});
 grid.addEventListener('pointercancel',()=>finish());
 grid.addEventListener('lostpointercapture',()=>{if(press?.mouse)finish()});
 grid.addEventListener('contextmenu',e=>{if(getTile(e.target))e.preventDefault()});
 grid.addEventListener('click',e=>{
  if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0}
 },true);
 grid.addEventListener('keydown',e=>{
  if(!e.altKey||!/^Arrow/.test(e.key))return;
  const source=getTile(e.target);
  if(!source)return;
  const reverse=e.key==='ArrowLeft'||e.key==='ArrowUp';
  const target=reverse?source.previousElementSibling:source.nextElementSibling;
  if(!target?.dataset.desktopItem)return;
  e.preventDefault();
  onMove(source.dataset.desktopItem,target.dataset.desktopItem,!reverse,true);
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
