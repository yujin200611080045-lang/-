import {items} from './harvest.mjs?v=6';
import {cellSize,cellPoint,constructionCost,describePlan,makeId,newPlan,placementReport,planConstruction,rotatePoint} from './build-plan.mjs?v=1';
import {openBuildingEditor} from './build-editor.mjs?v=1';

const snap=value=>Math.round(value/cellSize)*cellSize;
function centerOf(description){
 const keys=[...description.occupied].map(cellPoint);
 if(!keys.length)return [0,0];
 return [0,1].map(axis=>{
  const values=keys.map(point=>point[axis]);
  return (Math.min(...values)+Math.max(...values)+1)*cellSize/2;
 });
}
export function createBuildingApp(stage,{scene,state,commit,enterOverview,signal}){
 let overlay,editor,placement,pointer,pendingFrame=0,savePending=false;
 const canvas=stage.querySelector('.beIslandCanvas')??stage.querySelector('canvas');
 function setMode(mode){stage.dataset.buildMode=mode}
 function release(){
  cancelAnimationFrame(pendingFrame);pendingFrame=0;
  pointer=undefined;contacts.clear();
  editor?.dispose();editor=undefined;
  overlay?.remove();overlay=undefined;
  if(!signal.aborted){scene.previewHouse(null);scene.setHarvestMode(false)}
  if(placement)placement=null;
  delete stage.dataset.buildMode;
 }
 signal.addEventListener('abort',release,{once:true});
 function makeRoot(name){
  const element=document.createElement('section');
  element.className=name;
  stage.append(element);overlay=element;return element;
 }
 function button(label,name,value=''){
  const node=document.createElement('button');node.type='button';node.textContent=label;
  node.setAttribute('data-'+name,value);return node;
 }
 function write(element,text){element.textContent=text;return element}
 function line(text,tag='p'){return write(document.createElement(tag),text)}
 async function saveBlueprint(plan){
  const current=state();
  await commit({...current,blueprints:[...current.blueprints.filter(item=>item.id!==plan.id),plan]},[]);
 }
 function board(){
  release();
  scene.setPaused(true);setMode('editor');
  const root=makeRoot('beBuildBoard');
  root.setAttribute('aria-label','建造管理');
  root.innerHTML='<header class="beBuildHead"><button type="button" data-build-back>返回岛屿</button><strong>建造</strong><button type="button" data-new-plan>新建图纸</button></header>'+
   '<div class="beBuildLists"><h2>我的图纸</h2><div data-blueprints></div><h2>已有建筑</h2><div data-buildings></div><p role="status"></p></div>';
  const drafts=root.querySelector('[data-blueprints]'),existing=root.querySelector('[data-buildings]'),status=root.querySelector('[role=status]');
  let confirm='';
  function row(title,name,actions,id){
   const card=document.createElement('article');
   const left=document.createElement('div'),right=document.createElement('div');
   left.append(line(title,'strong'),line(name,'small'));
   right.className='beBuildRow';
   for(const [name,action] of actions)right.append(button(name,action,id));
   card.append(left,right);return card;
  }
  function render(){
   const current=state();drafts.replaceChildren();existing.replaceChildren();
   for(const plan of current.blueprints){
    drafts.append(row(plan.name,plan.levels.length+' 层',[
     ['打开','open-plan'],['复制','copy-plan'],[confirm==='plan:'+plan.id?'确认删除':'删除','delete-plan'],
    ],plan.id));
   }
   for(const building of current.buildings){
    existing.append(row(building.plan.name,building.plan.levels.length+' 层 · 已建成',[
     ['查看图纸','inspect-plan'],['室内观察','look-house'],['修改或扩建','expand-house'],[confirm==='house:'+building.id?'确认拆除':'拆除','delete-house'],
    ],building.id));
   }
   if(!current.blueprints.length)drafts.append(line('还没有图纸'));
   if(!current.buildings.length)existing.append(line('还没有建筑'));
  }
  root.addEventListener('click',async event=>{
   const dom=event.target.closest('button');
   if(!dom||savePending)return;
   if(dom.hasAttribute('data-build-back')){release();scene.setPaused(false);return}
   if(dom.hasAttribute('data-new-plan')){edit(newPlan());return}
   const {openPlan,copyPlan,deletePlan,inspectPlan,lookHouse,expandHouse,deleteHouse}=dom.dataset;
   const current=state();
   const plan=current.blueprints.find(item=>item.id===(openPlan||copyPlan||deletePlan));
   const building=current.buildings.find(item=>item.id===(lookHouse||expandHouse||deleteHouse||inspectPlan));
   if(plan&&openPlan){edit(plan);return}
   if(building&&inspectPlan){edit({...structuredClone(building.plan),id:makeId()});return}
   if(building&&lookHouse){edit(building.plan,building,true);return}
   if(building&&expandHouse){edit({...structuredClone(building.plan),id:makeId()},building);return}
   if(!(plan||building))return;
   if(deletePlan||deleteHouse){
    const id=building?'house:'+building.id:'plan:'+plan.id;
    if(id!==confirm){confirm=id;render();return}
   }
   savePending=true;
   try{
    if(copyPlan)await saveBlueprint({...structuredClone(plan),id:makeId(),name:(plan.name+' 副本').slice(0,60)});
    if(deletePlan)await commit({...current,blueprints:current.blueprints.filter(item=>item.id!==plan.id)},[]);
    if(deleteHouse)await commit({...current,buildings:current.buildings.filter(item=>item.id!==building.id)},[]);
    confirm='';if(root.isConnected){render();status.textContent=copyPlan?'图纸已复制':''}
   }catch(error){if(root.isConnected)status.textContent=error.message}
   finally{savePending=false}
  });
  render();
 }
 function edit(plan,building,observe=false){
  release();setMode('editor');scene.setPaused(true);
  const root=makeRoot('beBuildEditor');
  root.setAttribute('aria-label',observe?'室内观察':'建筑图纸编辑器');
  editor=openBuildingEditor(root,{source:plan,observe,save:saveBlueprint,close:board,signal,
   chooseSite:next=>place(next,building),
  });
 }
 function place(plan,existing){
  release();setMode('site');
  const start=enterOverview();
  scene.setPaused(false);scene.setHarvestMode(true);
  const layout=describePlan(plan),center=centerOf(layout);
  const [dx,dz]=rotatePoint(...center,existing?.turn??0);
  const worldFocus=existing?{x:existing.x+dx,z:existing.z+dz}:start;
  scene.focusConstruction(worldFocus.x,worldFocus.z,Math.max(37,Math.hypot(...center)*3.5));
  const root=makeRoot('beBuildPlacement');root.setAttribute('aria-label','建筑施工选址');
  root.innerHTML='<div class="beBuildSiteTop"><strong>施工位置</strong><button type="button" data-place-back>返回图纸</button></div>'+
   '<div data-site-reasons role="status"></div><ul data-site-cost></ul><div class="beBuildRow">'+
   (existing?'':'<button type="button" data-rotate-house>旋转 90°</button>')+
   '<button type="button" data-start-build>开始施工</button></div>';
  const cost=constructionCost(plan,existing?.plan,layout);
  placement={plan,existing,layout,center,root,cost,pose:existing?{x:existing.x,z:existing.z,turn:existing.turn}:{x:snap(start.x-dx),z:snap(start.z-dz),turn:0}};
  function repaint(){
   const current=placement;if(!current)return;
   const {pose}=current;
   const inventory=state().inventory;
   const report=placementReport(scene.world,layout,pose,state().buildings,existing?.id);
   if(existing&&report.y>existing.y+.07)report.errors.push('扩建地面高于原地基');
   const missing=Object.entries(cost).some(([id,qty])=>(inventory[id]??0)<qty);
   scene.previewHouse(plan,layout,{...pose,y:existing?.y??report.y},!report.errors.length);
   const status=root.querySelector('[data-site-reasons]');
   status.dataset.valid=String(!report.errors.length);
   status.textContent=report.errors.length?report.errors.join(' · '):missing?'位置可建造，背包材料不足':'位置可建造';
   const costs=root.querySelector('[data-site-cost]');costs.replaceChildren();
   for(const [id,qty] of Object.entries(cost)){
    const item=line(items[id].name+' '+qty+' / 持有 '+(inventory[id]??0),'li');
    if((inventory[id]??0)<qty)item.dataset.short='true';
    costs.append(item);
   }
   if(!Object.keys(cost).length)costs.append(line('本次没有新增材料消耗','li'));
   root.querySelector('[data-start-build]').disabled=savePending||!scene.constructionReady()||!!report.errors.length||missing;
  }
  placement.repaint=repaint;
  root.addEventListener('click',async event=>{
   const target=event.target.closest('button');
   if(!target||savePending)return;
   if(target.hasAttribute('data-place-back')){edit(plan,existing);return}
   if(target.hasAttribute('data-rotate-house')&&!existing){
    const pose=placement.pose,old=rotatePoint(...center,pose.turn),turn=(pose.turn+1)%4,change=rotatePoint(...center,turn);
    placement.pose={x:snap(pose.x+old[0]-change[0]),z:snap(pose.z+old[1]-change[1]),turn};
    repaint();return;
   }
   if(!target.hasAttribute('data-start-build'))return;
   const pose=placement.pose;
   savePending=true;repaint();
   try{
    const next=planConstruction(state(),scene.world,plan,pose,{buildingId:existing?.id});
    await commit(next.state,[],{builtId:next.building.id});
    if(!signal.aborted){release();scene.setPaused(false)}
   }catch(error){if(root.isConnected)root.querySelector('[data-site-reasons]').textContent=error.message}
   finally{savePending=false;if(root.isConnected)repaint()}
  });
  repaint();
 }
 const contacts=new Set();
 function aim(x,y){
  const current=placement;
  if(!current||current.existing||savePending)return;
  const world=scene.constructionGround(x,y);
  if(!world)return;
  const [dx,dz]=rotatePoint(...current.center,current.pose.turn);
  const next={x:snap(world.x-dx),z:snap(world.z-dz),turn:current.pose.turn};
  if(next.x===current.pose.x&&next.z===current.pose.z)return;
  current.pose=next;current.repaint();
 }
 function listen(type,handler){canvas.addEventListener(type,handler,{signal})}
 listen('pointerdown',event=>{
  if(!placement||event.button!==0)return;
  contacts.add(event.pointerId);
  if(contacts.size===1){
   canvas.setPointerCapture(event.pointerId);
   pointer=event.pointerId;
  }else{
   pointer=undefined;cancelAnimationFrame(pendingFrame);pendingFrame=0;
  }
 });
 listen('pointermove',event=>{
  if(pointer!==event.pointerId)return;
  cancelAnimationFrame(pendingFrame);
  pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;aim(event.clientX,event.clientY)});
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(type,event=>{
  contacts.delete(event.pointerId);
  if(pointer!==event.pointerId)return;
  pointer=undefined;cancelAnimationFrame(pendingFrame);pendingFrame=0;
  if(type==='pointerup')aim(event.clientX,event.clientY);
 });
 return {open:board};
}
