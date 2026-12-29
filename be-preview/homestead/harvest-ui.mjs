import {localPoint} from './island-orientation.mjs?v=3';
import {items,tools,recipes,harvestInfo,toolAvailable,planHarvest,isBrushPlant,planGrassSweep,planCraft,craftPreview,planCraftQueue,areaTargets,planAreaClear} from './harvest.mjs?v=14';
import {attachHarvestInput} from './harvest-input.mjs?v=7';

const icons={
 area:'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4"/><path d="M8 12c0-4 8-4 8 0s-8 4-8 0Z"/>',
 build:'<path d="m3 11 9-7 9 7M5 10.5V20h14v-9.5M10 20v-6h4v6"/><path d="M16 5V3h3v5"/>',
 root:'<path d="M10 3v7m4-7v7m-6 0h8m-4 1v5m0-2-6 6m6-5 6 5m-8-4-6 1m10-1 5-1"/>',
 firewood:'<path d="m4 14 11-7c2-1 5 2 4 4l-11 7c-3 1-6-2-4-4Zm2-1c3 0 4 3 2 5m-3-3 2 2"/>',
 browse:'<path d="M2.5 12s3.5-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.5 5.5-9.5 5.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>',
 harvest:'<path d="M4 5c6-1 12 0 15 4-4-2-7-1-9 1m3-4L6 17c-.9 1.3.9 2.6 1.8 1.2L15 7"/>',
 inventory:'<path d="M5 9V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v1m-13 0h12l2 9H4l2-9Zm4 4h4"/>',
 craft:'<path d="m8 20 7-9m-8-7 2 3 3 .5 2-1.5 2 1-.5 2.5 2 2L21 8l-4-4-3 1-3-1-4 1Zm-3 8 4.5 5"/>',
 log:'<path d="m6 8 10-4c4-1 6 5 2 7l-9 5m-4-7c-4 1-2 9 2 8s3-9-2-8Zm0 3c-1 2 1 4 2 2"/>',
 plank:'<path d="m3 10 12-6 6 3v6L9 19l-6-3Zm0 0 6 3 12-6M9 13v6m3-7 6-3"/>',
 stone:'<path d="m3 13 4-7 9-2 5 6-2 7-10 3-6-3Zm0 0 6 2 7-11m-7 11 10 2"/>',
 fiber:'<path d="M5 20C9 12 8 8 5 5c6 1 8 5 7 13m0 2c3-8 5-12 8-15 0 6-2 10-6 13M12 13l3-9"/>',
 branch:'<path d="M4 20 18 5m-9 9-3-6m8 2 6 2m-4-5-2-4"/>',
 flower:'<path d="M12 13v8m0-3c-1-3-3-3-5-3m5 4c2-3 4-3 6-3"/><path d="M12 4c2-4 7 0 5 2 4 2 2 6-1 5-1 4-5 4-6 1-4 1-6-4-3-6-1-3 3-5 5-2Z"/>',
 mushroom:'<path d="M3 12c0-5 4-8 9-8s9 3 9 8H3Zm7 0c0 3-2 6-1 7h6c1-1-1-4-1-7M7 9h.01m5-2h.01m4 2h.01"/>',
 brick:'<path d="M3 6h18v12H3Zm0 6h18M9 6v6m6 0v6"/>',
 rope:'<path d="M8 7c-5 0-5 10 0 10h8c5 0 6-10 0-10H8Zm-1 4h10c2 0 2 3 0 3H7m10 3 3 3"/>',
};
const svg=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
const heights={tree:8.4,stone:1.6,stump:.78,shrub:1.35,grass:.86,fallen:.8,log:.65,flower:.65,mushroom:.72};
const gainText=gain=>Object.entries(gain).map(([id,quantity])=>items[id].name+' +'+quantity).join(' · ');

export function startHarvestUI(stage,{scene,state,commit,openBuild,openMarket,coins,signal}){
 const hud=document.createElement('div');
 hud.className='beHarvestHUD';
 const modes={browse:'浏览',harvest:'开拓',area:'区域开荒',inventory:'背包',craft:'制作',build:'建造'};
 hud.innerHTML='<div class="beHarvestToast" role="status" hidden></div>'+
  '<section class="beHarvestPanel" aria-label="家园物资" hidden></section>'+
  '<div class="beHarvestBar" aria-label="家园工具栏">'+Object.entries(modes).map(([id,label])=>
   '<button type="button" data-tab="'+id+'" aria-label="'+label+'" title="'+label+'" '+(id==='browse'||id==='harvest'||id==='area'?'aria-pressed="false"':'aria-expanded="false"')+'>'+svg(id)+'</button>'
  ).join('')+'</div>';
 stage.append(hud);
 const overlay=document.createElement('div');
 overlay.className='beHarvestOverlay';
 overlay.innerHTML='<progress class="beHarvestProgress" aria-label="采集进度" hidden></progress>';
 stage.append(overlay);
 const progress=overlay.querySelector('progress'),panel=hud.querySelector('.beHarvestPanel'),toast=hud.querySelector('[role="status"]');
 const floaters=new Map();
 let progressTarget=null,highlightTimer=0,noticeTimer=0;
 let expanded=false,mode='browse',open='',recipeId='plank',crafting=false,collecting=false,ready=true;
 let craftQuantity=1,lastCraft=null,queue=[];
 const canvas=stage.querySelector('canvas');
 const lasso=document.createElementNS('http://www.w3.org/2000/svg','svg');
 lasso.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
 const outline=document.createElementNS(lasso.namespaceURI,'polygon');
 outline.setAttribute('fill','rgba(140,205,136,.28)');outline.setAttribute('stroke','#e2ffe0');outline.setAttribute('stroke-width','2');outline.setAttribute('stroke-dasharray','6 4');lasso.append(outline);stage.append(lasso);
 let areaPoints=[],screenPoints=[],areaPointer=null;
 const areaBar=document.createElement('div');
 areaBar.style.cssText='position:absolute;bottom:95px;left:50%;transform:translateX(-50%);z-index:12;pointer-events:auto;touch-action:manipulation;background:#f3f4e7ee;padding:10px;border-radius:14px;display:none;white-space:nowrap;color:#285044';
 areaBar.innerHTML='<span data-area-count></span> <button type="button" data-area-cancel>取消</button> <button type="button" data-area-confirm>清理</button>';
 hud.append(areaBar);
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])areaBar.addEventListener(type,event=>event.stopPropagation(),{signal});
 function resetArea(){areaPointer=null;areaPoints=[];screenPoints=[];outline.removeAttribute('points');areaBar.style.display='none'}
 function sampleArea(e){
  const point=scene.ground(e.clientX,e.clientY);if(!point)return false;
  const screen=localPoint(stage,e.clientX,e.clientY);
  const previous=screenPoints.at(-1);if(previous&&Math.hypot(screen[0]-previous[0],screen[1]-previous[1])<4)return true;
  areaPoints.push(point);screenPoints.push(screen);outline.setAttribute('points',screenPoints.map(p=>p.join(',')).join(' '));return true;
 }
 canvas.addEventListener('pointerdown',e=>{
  if(mode!=='area'||!ready||open||collecting||!e.isPrimary||e.button!==0)return;
  resetArea();if(!sampleArea(e))return;areaPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);e.preventDefault();
 },{signal});
 canvas.addEventListener('pointermove',e=>{if(e.pointerId===areaPointer)sampleArea(e)},{signal});
 canvas.addEventListener('pointerup',e=>{
  if(e.pointerId!==areaPointer)return;sampleArea(e);areaPointer=null;
  const count=areaTargets(scene.world,areaPoints).length;
  if(areaPoints.length<3||!count){resetArea();notice('请圈出包含植被或石块的区域');return}
  areaBar.querySelector('[data-area-count]').textContent='待清理 '+count+' 处';areaBar.style.display='block';
 },{signal});
 canvas.addEventListener('pointercancel',e=>{if(e.pointerId===areaPointer)resetArea()},{signal});
 areaBar.querySelector('[data-area-cancel]').onclick=resetArea;
 areaBar.querySelector('[data-area-confirm]').onclick=async()=>{
  if(collecting||mode!=='area'||areaPoints.length<3)return;
  collecting=true;const button=areaBar.querySelector('[data-area-confirm]');button.disabled=true;
  try{const plan=planAreaClear(state(),scene.world,areaPoints);await commit(plan.state,plan.events,{landClear:true});resetArea();notice('开荒完成 · '+gainText(plan.gain))}
  catch(e){notice(e.message)}finally{collecting=false;button.disabled=false}
 };
 function clearFeedback(){
  clearTimeout(highlightTimer);
  if(!signal.aborted)scene.select(null);
  progressTarget=null;progress.hidden=true;
 }
 function position(project){
  function anchor(node,object,height){
   const point=project(object,height);
   node.style.visibility=point?'visible':'hidden';
   if(point){node.style.left=point.left+'%';node.style.top=point.top+'%'}
  }
  if(progressTarget)anchor(progress,progressTarget,heights[progressTarget.kind]*progressTarget.scale);
  for(const [node,record] of floaters)anchor(node,record.object,Math.min(3,heights[record.object.kind]*record.object.scale));
 }
 scene.setOverlay(position);
 function notice(message){
  clearTimeout(noticeTimer);
  toast.textContent=message;toast.hidden=false;
  noticeTimer=setTimeout(()=>{toast.hidden=true},1650);
 }
 function showGain(object,gain){
  const text=gainText(gain);
  if(!text)return;
  if(floaters.size>=4){
   const [node,record]=floaters.entries().next().value;
   clearTimeout(record.timer);node.remove();floaters.delete(node);
  }
  const node=document.createElement('div');
  node.className='beHarvestGain';
  node.textContent=text;node.style.visibility='hidden';
  const timer=setTimeout(()=>{floaters.delete(node);node.remove()},1420);
  floaters.set(node,{object,timer});
  overlay.append(node);
  scene.setOverlay(position);
 }
 function haptic(duration){
  if(state().haptics)navigator.vibrate?.(duration);
 }
 function updateProgress(object,info){
  clearTimeout(highlightTimer);
  scene.select(object.id);
  progressTarget=object;
  progress.max=info.total;
  progress.value=info.hits;
  progress.style.visibility='hidden';
  progress.hidden=false;
 }
 function flash(object){
  clearTimeout(highlightTimer);
  scene.select(object.id);
  highlightTimer=setTimeout(()=>scene.select(null),165);
 }
 async function hold(object,valid){
  if(!valid()||!scene.world.isActive(object))return false;
  const info=harvestInfo(object,state());
  if(!info)return false;
  if(!toolAvailable(state(),info.tool)){notice('需要'+tools[info.tool].name);return false}
  if(collecting)return true;
  collecting=true;
  updateProgress(object,info);
  try{
   const plan=planHarvest(state(),scene.world,{id:object.id,tool:info.tool,collectFallen:true});
   if(!valid())return false;
   await commit(plan.state,plan.events);
   scene.characterWorkGesture?.(({axe:'砍树',pick:'挖掘',sickle:'除草',shovel:'挖掘',hoe:'锄地'})[info.tool]??'拾取',object);
   if(signal.aborted)return false;
   const finished=plan.events[0].finished;
   showGain(object,plan.gain);
   if(open)render();
   if(valid()){
    haptic(finished?25:13);
    if(finished)clearFeedback();
    else updateProgress(object,{...info,hits:info.hits+1});
   }
   return !finished;
  }catch(error){if(valid()){notice(error.message);clearFeedback()}return false}
  finally{collecting=false}
 }
 async function pickup(object){
  if(collecting||mode!=='harvest'||open||!ready||!scene.world.isActive(object))return;
  const info=harvestInfo(object,state());
  if(info?.tool!=='hands')return;
  if(!toolAvailable(state(),'hands')){notice('需要双手');return}
  collecting=true;
  flash(object);
  try{
   const plan=planHarvest(state(),scene.world,{id:object.id,tool:'hands'});
   await commit(plan.state,plan.events);
   scene.characterWorkGesture?.('拾取',object);
   if(!signal.aborted){showGain(object,plan.gain);if(open)render();haptic(12)}
  }catch(error){if(!signal.aborted)notice(error.message)}
  finally{collecting=false}
 }
 async function sweep(points,valid){
  if(!valid()||collecting)return;
  if(!toolAvailable(state(),'sickle')){notice('需要镰刀');return}
  const ids=new Set();
  for(const point of points){
   for(const o of scene.world.nearby(point.x,point.z,point.radius))if(isBrushPlant(o.kind))ids.add(o.id);
  }
  collecting=true;
  try{
   const plan=planGrassSweep(state(),scene.world,ids);
   if(!plan||!valid())return;
   const object=plan.events.at(-1).object;
   flash(object);
   await commit(plan.state,plan.events);
   scene.characterWorkGesture?.('除草',object);
   if(!signal.aborted){
    showGain(object,plan.gain);
    if(open)render();
    if(valid())haptic(9);
   }
  }catch(error){if(valid())notice(error.message)}
  finally{collecting=false}
 }
 const input=attachHarvestInput(stage,signal,{
  enabled:()=>ready&&mode==='harvest'&&!open&&!crafting,
  pick:scene.pick,ground:scene.ground,hold,pickup,sweep,clearFeedback,
 });
 signal.addEventListener('abort',()=>{
  for(const {timer} of floaters.values())clearTimeout(timer);
  clearTimeout(highlightTimer);clearTimeout(noticeTimer);
 },{once:true});
 function title(label){
  return '<header><strong>'+label+'</strong><button type="button" data-close aria-label="关闭面板">×</button></header>';
 }
 function craftDetails(){
  const field=panel.querySelector('[data-quantity]'),quantity=field.valueAsNumber;
  craftQuantity=quantity;
  const preview=craftPreview(state().inventory,recipeId,quantity);
  field.max=String(Math.max(1,preview.max));
  const range=panel.querySelector('[data-quantity-range]');
  range.max=String(Math.max(1,preview.max));range.value=String(Math.min(preview.max||1,Math.max(1,quantity||1)));range.disabled=!preview.max||crafting;
  panel.querySelector('[data-required]').textContent=preview.materials.map(row=>items[row.id].name+'：库存 '+row.owned+' · 消耗 '+(preview.valid?row.required:'—')+' · 剩余 '+(preview.valid?row.remaining:'—')+(row.missing?' · 缺 '+row.missing:'')).join(' / ');
  panel.querySelector('[data-output]').textContent=preview.valid?'产出 '+preview.output+' '+items[recipeId].name+' · 最多 '+preview.max+' 批':'请输入制作数量';
  panel.querySelector('[data-craft]').disabled=!preview.allowed||crafting;
  panel.querySelector('[data-queue-add]').disabled=!preview.valid||queue.length>=100||crafting;
  panel.querySelector('[data-repeat]').disabled=!lastCraft||crafting;
  let queueError='';
  if(queue.length)try{planCraftQueue(state(),queue)}catch(e){queueError=e.message}
  panel.querySelector('[data-queue-run]').disabled=!queue.length||!!queueError||crafting;
  panel.querySelector('[data-queue-status]').textContent=queue.length?'队列 '+queue.length+' 项：'+queue.map(q=>items[q.id].name+' ×'+q.quantity+'批').join('、')+(queueError?' · '+queueError:''):'队列为空';
 }
 function render(){
  panel.hidden=!open;
  panel.setAttribute('aria-busy',String(crafting));
  for(const button of hud.querySelectorAll('[data-tab]')){
   const tab=button.dataset.tab;
   button.hidden=tab!=='browse'&&!expanded;
   if(tab==='browse'){button.setAttribute('aria-expanded',String(expanded));button.setAttribute('aria-label',expanded?'收起工具栏':'展开工具栏')}
   if(tab==='browse'||tab==='harvest'||tab==='area')button.setAttribute('aria-pressed',String(mode===tab));
   else button.setAttribute('aria-expanded',String(open===tab));
  }
  if(!open){panel.replaceChildren();return}
  if(open==='inventory'){
   const stock=state().inventory;
   panel.innerHTML=title('背包')+(openMarket?'<button type="button" data-gold-shop style="width:100%;padding:10px">金币商店　'+coins()+' 金币　›</button>':'')+'<ul class="beHarvestStock">'+Object.entries(items)
    .map(([id,item])=>'<li>'+svg(item.icon)+'<span>'+item.name+'</span><strong>'+String(stock[id]??0)+'</strong></li>').join('')+'</ul>';
  }else{
   panel.innerHTML=title('制作')+'<div class="beHarvestCraft">'+
    '<label>配方<select data-recipe>'+Object.keys(recipes).map(id=>'<option value="'+id+'">'+items[id].name+'</option>').join('')+'</select></label>'+
    '<label>制作批次<input data-quantity type="number" inputmode="numeric" min="1" step="1" value="1"></label>'+
    '<label>数量滑杆<input data-quantity-range aria-label="数量滑杆" type="range" min="1" step="1"></label>'+
    '<div class="beBatchButtons"><button type="button" data-qty="minus">−</button><button type="button" data-qty="plus">+</button>'+
    [1,10,50,'all'].map(n=>'<button type="button" data-qty="'+n+'">'+(n==='all'?'全部':n)+'</button>').join('')+'</div>'+
    '<p data-required></p><p data-output></p><button type="button" data-craft>制作</button>'+
    '<div class="beBatchButtons"><button type="button" data-repeat>重复上次</button><button type="button" data-queue-add>加入队列</button></div>'+
    '<p data-queue-status></p><div class="beBatchButtons"><button type="button" data-queue-clear>清空队列</button><button type="button" data-queue-run>批量制作</button></div></div>';
   panel.querySelector('[data-recipe]').value=recipeId;
   panel.querySelector('[data-quantity]').value=Number.isSafeInteger(craftQuantity)?String(craftQuantity):'1';
   craftDetails();
  }
  if(crafting)panel.querySelectorAll('button,input,select').forEach(node=>{node.disabled=true});
 }
 function close(){
  resetArea();input.cancel();
  if(!crafting){open='';render()}
 }
 async function craft(entries,fromQueue=false){
  if(crafting||collecting)return;
  try{
   const result=planCraftQueue(state(),entries);
   crafting=true;input.cancel();render();
   await commit(result.state,[]);
   lastCraft=entries.map(q=>({...q}));if(fromQueue)queue=[];
   if(!signal.aborted)notice(gainText(result.gain));
  }catch(error){if(!signal.aborted)notice(error.message)}
  finally{crafting=false;if(!signal.aborted&&open==='craft')render()}
 }
 hud.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button||crafting)return;
  if(button.hasAttribute('data-gold-shop')){openMarket('材料',render);return}
  if(button.hasAttribute('data-close')){close();return}
  const tab=button.dataset.tab;
  if(tab==='build'){
   if(collecting)return;
   close();mode='browse';expanded=false;
   scene.setHarvestMode(false);stage.classList.remove('beIslandHarvesting');render();
   openBuild();return;
  }
  if(tab==='browse'){expanded=!expanded;close();mode='browse';scene.setHarvestMode(false);stage.classList.remove('beIslandHarvesting');render();return}
  if(tab==='harvest'||tab==='area'){
   close();
   mode=tab;
   scene.setHarvestMode(mode==='harvest'||mode==='area');
   stage.classList.toggle('beIslandHarvesting',mode==='harvest'||mode==='area');
   if(mode==='area')notice('用手指在地面圈出开荒范围');
   render();return;
  }
  if(tab){
   input.cancel();
   open=open===tab?'':tab;render();return;
  }
  if(button.dataset.qty){
   const choice=button.dataset.qty,field=panel.querySelector('[data-quantity]');
   const current=field.valueAsNumber||1,max=craftPreview(state().inventory,recipeId).max;
   field.value=String(choice==='all'?max:choice==='minus'?Math.max(1,current-1):choice==='plus'?current+1:Number(choice));craftDetails();return;
  }
  if(button.hasAttribute('data-queue-add')){queue.push({id:recipeId,quantity:craftQuantity});craftDetails();return}
  if(button.hasAttribute('data-queue-clear')){queue=[];craftDetails();return}
  if(button.hasAttribute('data-queue-run')){void craft([...queue],true);return}
  if(button.hasAttribute('data-repeat')&&lastCraft){void craft(lastCraft);return}
  if(button.hasAttribute('data-craft'))void craft([{id:recipeId,quantity:craftQuantity}]);
 },{signal});
 hud.addEventListener('change',event=>{
  if(event.target.hasAttribute('data-recipe')){recipeId=event.target.value;craftQuantity=1;render()}
 },{signal});
 hud.addEventListener('input',event=>{
  if(event.target.hasAttribute('data-quantity-range'))panel.querySelector('[data-quantity]').value=event.target.value;
  if(event.target.matches('[data-quantity],[data-quantity-range]'))craftDetails();
 },{signal});
 canvas.addEventListener('click',()=>{if(mode==='browse'&&!open&&expanded){expanded=false;render()}},{signal});
 render();
 return {clear(){close();if(mode==='browse'){expanded=false;render()}},setReady(value){ready=value;if(!ready){input.cancel();resetArea()}}};
}

