import {items,tools,recipes,harvestInfo,planHarvest,planCraft} from './harvest.mjs?v=4';
import {attachHarvestTap} from './harvest-input.mjs?v=4';

const icons={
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
const tabs={tools:'工具',inventory:'背包',craft:'制作'};

export function startHarvestUI(stage,{scene,state,commit,signal}){
 const canvas=stage.querySelector('canvas');
 const hud=document.createElement('div');
 hud.className='beHarvestHUD';
 hud.innerHTML='<div class="beHarvestToast" role="status" hidden></div>'+
  '<section class="beHarvestPanel" aria-label="家园操作面板" hidden></section>'+
  '<div class="beHarvestBar" aria-label="开拓工具栏"><div data-harvest-tabs>'+
   Object.entries(tabs).map(([id,label])=>'<button type="button" data-tab="'+id+'" aria-expanded="false">'+label+'</button>').join('')+
  '</div><button type="button" data-collapse aria-label="收起开拓工具栏" aria-expanded="true">⌄</button></div>';
 stage.append(hud);
 const panel=hud.querySelector('.beHarvestPanel'),toast=hud.querySelector('[role="status"]');
 const bar=hud.querySelector('[data-harvest-tabs]'),collapse=hud.querySelector('[data-collapse]');
 let selection=null,open='',tool='',pending=false,toastTimer=0,recipeId='plank';
 function notice(message){
  clearTimeout(toastTimer);
  toast.hidden=false;toast.textContent=message;
  toastTimer=setTimeout(()=>{toast.hidden=true},2450);
 }
 signal.addEventListener('abort',()=>clearTimeout(toastTimer),{once:true});
 function reportGain(gain){
  const line=Object.entries(gain).map(([id,quantity])=>items[id].name+' +'+quantity).join(' · ');
  if(line)notice(line);
  return Boolean(line);
 }
 function title(label){
  return '<header><strong>'+label+'</strong><button type="button" data-close aria-label="关闭面板">×</button></header>';
 }
 function setSelection(object){
  selection=object;scene.select(object?.id);
 }
 function close(){
  if(pending)return;
  setSelection(null);open='';render();
 }
 function craftDetails(){
  const variant=recipes[recipeId],input=panel.querySelector('[data-quantity]');
  const owned=state().inventory[variant.material]??0;
  const max=Math.floor(owned/variant.cost);
  const quantity=input.valueAsNumber;
  const valid=Number.isSafeInteger(quantity)&&quantity>=1&&quantity<=max;
  input.max=String(Math.max(1,max));
  panel.querySelector('[data-required]').textContent=items[variant.material].name+' '+(Number.isSafeInteger(quantity)&&quantity>0?variant.cost*quantity:'—')+' / 持有 '+owned;
  panel.querySelector('[data-output]').textContent=Number.isSafeInteger(quantity)&&quantity>=1?'产出 '+variant.yield*quantity+' '+items[recipeId].name:'请输入制作数量';
  panel.querySelector('[data-craft]').disabled=!valid||pending;
 }
 function render(){
  panel.hidden=!open;
  panel.setAttribute('aria-busy',String(pending));
  for(const button of bar.querySelectorAll('button'))button.setAttribute('aria-expanded',String(open===button.dataset.tab));
  if(!open){panel.replaceChildren();return}
  if(open==='tools'){
   panel.innerHTML=title('工具')+'<div class="beHarvestTools">'+
    '<button type="button" data-tool="" aria-pressed="'+(!tool)+'">自动选工具</button>'+
    Object.entries(tools).map(([id,entry])=>'<button type="button" data-tool="'+id+'" aria-pressed="'+(tool===id)+'" title="'+entry.for+'">'+entry.name+'</button>').join('')+'</div>';
  }else if(open==='inventory'){
   const stock=state().inventory;
   panel.innerHTML=title('背包')+'<ul class="beHarvestStock">'+Object.entries(items)
    .map(([id,item])=>'<li>'+svg(item.icon)+'<span>'+item.name+'</span><strong>'+String(stock[id]??0)+'</strong></li>').join('')+'</ul>';
  }else if(open==='craft'){
   panel.innerHTML=title('制作')+'<div class="beHarvestCraft">'+
    '<label>配方<select data-recipe>'+Object.keys(recipes).map(id=>'<option value="'+id+'">'+items[id].name+'</option>').join('')+'</select></label>'+
    '<label>数量<input data-quantity type="number" inputmode="numeric" min="1" step="1" value="1"></label>'+
    '<p data-required></p><p data-output></p><button type="button" data-craft>制作</button></div>';
   panel.querySelector('[data-recipe]').value=recipeId;
   craftDetails();
  }else{
   const target=selection,info=harvestInfo(target,state());
   if(!info||!scene.world.isActive(target)){open='';render();return}
   const needsSwitch=tool&&tool!==info.tool;
   panel.innerHTML=title(info.title)+'<p>'+tools[info.tool].name+(info.total>1?' · '+info.hits+'/'+info.total:'')+'</p>'+
    '<div class="beHarvestButtons">'+(needsSwitch
      ?'<button type="button" data-tool="'+info.tool+'">换用'+tools[info.tool].name+'</button>'
      :'<button type="button" data-action="single">'+(target.kind==='grass'?'清理这片':info.verb)+'</button>'+
       (target.kind==='grass'?'<button type="button" data-action="batch">清理附近野草</button>':''))+'</div>';
  }
  if(pending)panel.querySelectorAll('button,input,select').forEach(node=>{node.disabled=true});
 }
 function toggleBar(){
  const hidden=!bar.hidden;
  bar.hidden=hidden;
  collapse.textContent=hidden?'开拓':'⌄';
  collapse.setAttribute('aria-expanded',String(!hidden));
  collapse.setAttribute('aria-label',hidden?'展开开拓工具栏':'收起开拓工具栏');
  if(hidden)close();
 }
 async function run(operation){
  if(pending)return;
  const quantity=panel.querySelector('[data-quantity]')?.value;
  try{
   const result=operation();
   pending=true;render();
   await commit(result.state,result.events??[]);
   if(signal.aborted)return;
   const gained=reportGain(result.gain);
   if(result.events?.some(event=>event.finished&&event.object.id===selection?.id)){
    if(!gained&&selection.kind==='tree')notice('树已砍倒，可拾取原木');
    setSelection(null);open='';
   }
  }catch(error){if(!signal.aborted)notice(error.message)}
  finally{
   pending=false;
   if(!signal.aborted){
    render();
    if(open==='craft'&&quantity){
     panel.querySelector('[data-quantity]').value=quantity;craftDetails();
    }
   }
  }
 }
 const tap=attachHarvestTap(canvas,signal,(x,y)=>{
  if(pending)return;
  const target=scene.pick(x,y);
  if(target){setSelection(target);open='selected';render()}
  else if(open)close();
 });
 hud.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button||pending)return;
  if(button.hasAttribute('data-collapse')){toggleBar();return}
  if(button.hasAttribute('data-close')){close();return}
  if(button.dataset.tab){setSelection(null);open=open===button.dataset.tab?'':button.dataset.tab;render();return}
  if(button.hasAttribute('data-tool')){tool=button.dataset.tool;render();return}
  if(button.hasAttribute('data-craft')){
   const quantity=panel.querySelector('[data-quantity]').valueAsNumber;
   void run(()=>planCraft(state(),recipeId,quantity));return;
  }
  const action=button.dataset.action;
  if(action&&selection){
   const info=harvestInfo(selection,state());
   void run(()=>planHarvest(state(),scene.world,{id:selection.id,tool:tool||info.tool,batch:action==='batch'}));
  }
 },{signal});
 hud.addEventListener('change',event=>{
  if(event.target.hasAttribute('data-recipe')){recipeId=event.target.value;render()}
 },{signal});
 hud.addEventListener('input',event=>{
  if(event.target.hasAttribute('data-quantity'))craftDetails();
 },{signal});
 return {clear(){tap.clear();close()}};
}
