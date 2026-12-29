import {openHomePreview} from './home-preview.mjs?v=1';
import {furnishingTarget} from './estate-furniture.mjs?v=2';
import {villaRooms} from './villa-rooms.mjs?v=11';
import {estateCost,planEstateConstruction,planEstateRemoval} from './tingyu-estate-lifecycle.mjs?v=2';
import {isCanopyVilla,villaCourtyardCost,planVillaCourtyard} from './villa-courtyard.mjs?v=3';
import {outdoorCatalog,outdoorCategories} from './outdoor-catalog.mjs?v=5';
import {outdoorBuildCategories,outdoorBuildEntries} from './build-outdoor-catalog.mjs?v=2';
import {items,planConstructionMaterials} from './harvest.mjs?v=14';
import {constructionCost,describePlan,makeId,newPlan} from './build-plan.mjs?v=21';
import {openBuildingEditor} from './build-editor.mjs?v=29';
import {copyBuildingPreset,listBuildingPresets,listPreviewPresets} from './build-presets.mjs?v=23';
import {renderBuildingThumbnails} from './build-preview.mjs?v=21';
import {areaText,floorArea,metricFloorArea,metricAreaText} from './build-measure.mjs?v=6';

import {placementReport,planConstruction,renovationError} from './build-site.mjs?v=13';
import {houseCenter} from './build-space.mjs?v=20';
import {normalizeAngle,poseAngle,rotateXZ} from './build-transform.mjs?v=1';

const radians=Math.PI/180;
let noticeTimer=0;
export function announce(stage,text){
 stage.querySelector('.beHouseNotice')?.remove();
 clearTimeout(noticeTimer);
 const label=document.createElement('p');label.className='beHouseNotice';label.role='status';label.textContent=text;
 stage.append(label);
 noticeTimer=setTimeout(()=>label.remove(),2400);
}

export function createBuildingApp(stage,{scene,state,commit,enterOverview,openOutdoor,openFurniture,signal}){
 let overlay,editor,placement,pointer,pendingFrame=0,paintFrame=0,savePending=false,stopThumbnails,activeTab=state().estates?.length||state().buildings.some(b=>villaRooms(b,0).length)?'decor':'presets',activeRank='1',activeOutdoor='';
 let presets,estateSurveyTimer=0;
 const thumbnails=new Map();
 const canvas=stage.querySelector('.beIslandCanvas')??stage.querySelector('canvas');
 function setMode(mode){stage.dataset.buildMode=mode}
 function release(){
  cancelAnimationFrame(pendingFrame);pendingFrame=0;
  cancelAnimationFrame(paintFrame);paintFrame=0;clearTimeout(estateSurveyTimer);estateSurveyTimer=0;
  pointer=undefined;contacts.clear();
  editor?.dispose();editor=undefined;
  stopThumbnails?.();stopThumbnails=undefined;
  overlay?.remove();overlay=undefined;
  if(!signal.aborted){scene.setSiteTwist(null);scene.setMovingBuilding();scene.previewHouse(null);scene.previewEstateSite?.(null);scene.setHarvestMode(false)}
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
  root.innerHTML='<header class="beBuildHead"><button type="button" data-build-back>返回岛屿</button><strong>建造</strong><span></span></header>'+
   '<div class="beBuildTabs beBuildMainTabs" role="navigation" aria-label="建造分类"><button type="button" data-build-tab="presets">建房图纸</button><button type="button" data-build-tab="decor">预设装修</button><button type="button" data-build-tab="drafts">我的建筑</button><button type="button" data-build-tab="outdoor">户外设施</button></div>'+
   '<div class="beBuildLists"><section data-decor hidden><h2>选择已建住宅</h2><div data-homes></div><h2>家具管理</h2><div class="beBuildRow"><button type="button" data-furniture-craft>家具仓库与制作</button><button type="button" data-moon>月白展厅 · 仅预览试色</button></div></section><section data-outdoor-page hidden aria-label="户外设施"><div class="beOutdoorCategories" aria-label="设施分类">'+Object.entries(outdoorBuildCategories).map(([key,label])=>'<button type="button" data-outdoor-filter="'+key+'">'+label+'</button>').join('')+'</div><div class="beOutdoorManage" data-outdoor-manage></div><p class="beOutdoorGuide">选择设施即可在岛上预览、旋转并建造。</p><div class="beOutdoorCards" data-outdoor-grid></div></section><label data-preset-filter>建筑等级 <select aria-label="建筑等级" data-preset-rank><option value="1">Lv.1 原始住所</option><option value="2">Lv.2 田园住宅</option><option value="3">Lv.3 童话住宅</option><option value="4">Lv.4 花园别墅</option><option value="5">Lv.5 高级住宅</option><option value="legacy">全部原有图纸</option></select></label><div data-preset-grid aria-label="预设图纸"></div><div data-saved-plans hidden><button type="button" data-new-plan>＋ 自由设计图纸</button><h2>我的图纸</h2><div data-blueprints></div><h2>已有建筑</h2><div data-buildings></div></div><p role="status"></p></div>';
  const drafts=root.querySelector('[data-blueprints]'),existing=root.querySelector('[data-buildings]'),status=root.querySelector('[role=status]');
  const gallery=root.querySelector('[data-preset-grid]'),saved=root.querySelector('[data-saved-plans]');
  const outdoorPage=root.querySelector('[data-outdoor-page]'),outdoorGrid=root.querySelector('[data-outdoor-grid]'),outdoorManage=root.querySelector('[data-outdoor-manage]');
  const pictures=new Map(),filter=root.querySelector('[data-preset-filter]'),rankSelect=filter.querySelector('select');
  rankSelect.value=activeRank;
  rankSelect.addEventListener('change',()=>{activeRank=rankSelect.value;stopThumbnails?.();stopThumbnails=undefined;gallery.replaceChildren();pictures.clear();renderPresets()},{signal});
  function drawThumbnail(id,image){
   const target=pictures.get(id);
   if(!target)return;
   target.getContext('2d').drawImage(image,0,0);
   target.hidden=false;
  }
  function renderPresets(){
   if(gallery.children.length)return;
   presets??=[...listBuildingPresets(),...listPreviewPresets()];
   const visible=presets.filter(item=>item.id!=='modern-canopy-villa'&&(activeRank==='legacy'?item.legacy:item.rank===Number(activeRank)));
   if(activeRank==='5'){
    const link=button('','tour');link.className='beBuildPresetCard';
    link.onclick=()=>openHomePreview('./tingyu-watercourt-preview.html','听雨水院',signal);
    link.append(line('Lv.5 · 听雨水院','strong'),line('新版新中式 · 五间卧室均带独立卫浴和衣帽间','small'),line('三维设计预览','small'));
    const survey=button('在岛上预览选址','estate-survey');survey.className='beBuildPresetCard';survey.append(line('实际尺寸 · 地基与施工选址','small'));
    gallery.append(link,survey);
   }
   for(const item of visible){
    const card=button('','preset',item.id);
    card.className='beBuildPresetCard';
    const box=document.createElement('span');box.className='beBuildThumb';
    const thumb=document.createElement('canvas');thumb.width=320;thumb.height=192;thumb.hidden=true;thumb.setAttribute('aria-hidden','true');
    box.append(thumb);pictures.set(item.id,thumb);
    const rooms=item.plan.levels.reduce((n,level)=>n+Object.keys(level.rooms).length,0);
    const area=metricAreaText(item.layout.levels.reduce((n,slot)=>n+metricFloorArea(slot),0));
    const enough=hasMaterials(item.cost);
    const summary=line(item.previewOnly?'工程预览 · 暂不可施工':enough?'材料齐全':'还缺材料','span');
    summary.dataset.ready=String(enough);
    card.append(box,line('Lv.'+item.rank+' · '+item.plan.name,'strong'),line(item.source,'small'),line((item.plan.basement?'地上2层 · 地下1层':item.plan.levels.length+' 层')+' · '+area+' · '+rooms+' 个房间','small'),materialList(item.cost),summary);
    gallery.append(card);
    if(thumbnails.has(item.id))drawThumbnail(item.id,thumbnails.get(item.id));
   }
   if(visible.some(item=>!thumbnails.has(item.id))){
    try{stopThumbnails=renderBuildingThumbnails(visible,thumbnails,drawThumbnail)}
    catch{status.textContent='缩略预览暂不可用，仍可查看平面图'}
   }
  }
  function renderOutdoor(){
   for(const tab of root.querySelectorAll('[data-outdoor-filter]'))tab.setAttribute('aria-pressed',String(tab.dataset.outdoorFilter===activeOutdoor));
   outdoorGrid.replaceChildren();outdoorManage.replaceChildren();
   if(activeOutdoor)outdoorManage.append(button('管理已有设施','outdoor-category',activeOutdoor));
   else outdoorManage.append(line('按分类筛选，或直接选择下方设施。','small'));
   for(const [id,entry] of outdoorBuildEntries(activeOutdoor)){
    const card=button('','outdoor-kind',id);card.className='beOutdoorCard';
    if(entry.asset){
     const image=document.createElement('img');image.src=new URL('./assets/furniture/'+entry.asset+'.webp',import.meta.url).href;image.alt='';image.loading='lazy';image.decoding='async';card.append(image);
    }
    card.append(line(entry.name,'strong'),line(outdoorCategories[entry.category],'small'));
    const cost=Object.entries(entry.cost).map(([key,n])=>(items[key]?.name??key)+' ×'+n).join(' · ');
    card.append(line(cost?(entry.size?'':'按长度或面积计费 · ')+cost:'按放置规则建造','small'));
    outdoorGrid.append(card);
   }
  }
  function selectTab(){
   root.querySelector('.beBuildLists').scrollTop=0;
   root.querySelector('[data-decor]').hidden=activeTab!=='decor';
   status.textContent='';
   for(const tab of root.querySelectorAll('[data-build-tab]'))tab.setAttribute('aria-pressed',String(tab.dataset.buildTab===activeTab));
   gallery.hidden=activeTab!=='presets';filter.hidden=gallery.hidden;saved.hidden=activeTab!=='drafts';outdoorPage.hidden=activeTab!=='outdoor';
   if(!gallery.hidden)renderPresets();
   if(!outdoorPage.hidden)renderOutdoor();
  }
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
   const current=state(),homes=root.querySelector('[data-homes]');
   homes.replaceChildren();
   for(const item of [...(current.estates??[]),...current.buildings]){
    const house=furnishingTarget(current,item.id);
    if(!house)continue;
    const suite=villaRooms(house,0).length;
    homes.append(row(house.fixedLayout?'听雨 · 水院':house.plan.name,
     house.fixedLayout?'月白全屋精装 · 含水榭':suite?'按楼层选择房间套装':'此户型支持手动摆放',
     suite?[['一键使用预设','apply-house'],['分房装修','decorate-house']]:[['手动装修','decorate-house']],item.id));
   }
   if(!homes.children.length)homes.append(line('还没有建成的住宅。先建好听雨水院，再选月白全屋精装。'),button('查看听雨水院图纸','find-court'));
   drafts.replaceChildren();existing.replaceChildren();
   for(const plan of current.blueprints){
    drafts.append(row(plan.name,plan.levels.length+' 层',[
     ['打开','open-plan'],['复制','copy-plan'],[confirm==='plan:'+plan.id?'确认删除':'删除','delete-plan'],
    ],plan.id));
   }
   for(const building of current.buildings){
    existing.append(row(building.plan.name,building.plan.levels.length+' 层 · 已建成',[
     ['查看图纸','inspect-plan'],['室内观察','look-house'],['修改或扩建','expand-house'],['移动','move-house'],...(isCanopyVilla(building.plan)?[['建造配套庭院','villa-yard']]:[]),[confirm==='house:'+building.id?'确认拆除':'拆除','delete-house'],
    ],building.id));
   }
   for(const estate of current.estates??[]){
    existing.append(row('听雨 · 水院','专属双层住宅 · 已建成',[
     [confirm==='estate:'+estate.id?'确认拆除':'拆除','delete-estate']
    ],estate.id));
   }
   if(!current.blueprints.length)drafts.append(line('还没有图纸'));
   if(!current.buildings.length&&!current.estates?.length)existing.append(line('还没有建筑'));
  }
  root.addEventListener('click',async event=>{
   const dom=event.target.closest('button');
   if(!dom||savePending)return;
   if(dom.hasAttribute('data-build-back')){release();scene.setPaused(false);return}
   if(dom.hasAttribute('data-moon')){openHomePreview('./moon.html?v=5','月白展厅',signal);return}
   if(dom.hasAttribute('data-find-court')){
    activeRank=rankSelect.value='5';activeTab='presets';
    stopThumbnails?.();stopThumbnails=undefined;gallery.replaceChildren();pictures.clear();selectTab();return;
   }
   if(dom.dataset.decorateHouse||dom.dataset.applyHouse){
    const target=furnishingTarget(state(),dom.dataset.decorateHouse||dom.dataset.applyHouse);
    if(target){release();scene.setPaused(false);openFurniture(target,!!dom.dataset.applyHouse)}
    return;
   }
   if(dom.dataset.buildTab){activeTab=dom.dataset.buildTab;selectTab();return}
   if(dom.hasAttribute('data-outdoor-filter')){activeOutdoor=dom.dataset.outdoorFilter;renderOutdoor();return}
   if(dom.dataset.outdoorKind){const kind=dom.dataset.outdoorKind,entry=outdoorCatalog[kind];if(entry){release();openOutdoor(entry.category,kind)}return}
   if(dom.dataset.outdoorCategory){release();openOutdoor(dom.dataset.outdoorCategory);return}
   if(dom.hasAttribute('data-furniture-craft')){release();scene.setPaused(false);openFurniture();return}
   if(dom.hasAttribute('data-estate-survey')){void surveyEstate();return}
   if(dom.hasAttribute('data-new-plan')){activeTab='drafts';edit(newPlan());return}
   if(dom.dataset.preset){
    const preset=presets.find(item=>item.id===dom.dataset.preset);
    if(preset)detail(preset);
    return;
   }
   if(dom.dataset.deleteEstate){
    const id=dom.dataset.deleteEstate;if(confirm!=='estate:'+id){confirm='estate:'+id;render();return;}
    savePending=true;try{await commit(planEstateRemoval(state(),id),[],{landClear:true});confirm='';render();status.textContent='水院已拆除，地貌已恢复';}catch(e){status.textContent=e.message;}finally{savePending=false;}return;
   }
   const {openPlan,copyPlan,deletePlan,inspectPlan,lookHouse,expandHouse,deleteHouse,moveHouse,villaYard}=dom.dataset;
   const current=state();
   const plan=current.blueprints.find(item=>item.id===(openPlan||copyPlan||deletePlan));
   const building=current.buildings.find(item=>item.id===(lookHouse||expandHouse||deleteHouse||inspectPlan||moveHouse||villaYard));
   if(plan&&openPlan){edit(plan);return}
   if(building&&inspectPlan){edit({...structuredClone(building.plan),id:makeId()});return}
   if(building&&lookHouse){edit(building.plan,building,true);return}
   if(building&&moveHouse){move(building);return}
   if(building&&villaYard){const cost=villaCourtyardCost(building);if(!window.confirm('按房屋朝向建造配套庭院（24×28米范围）。所需：'+Object.entries(cost).map(([key,n])=>(items[key]?.name??key)+' ×'+n).join('、')+'。选址冲突时不会扣除材料。'))return;savePending=true;try{const next=planVillaCourtyard(current,scene.world,building);await commit(next.state,next.events,{landClear:true});render();status.textContent='配套庭院已建造'}catch(error){status.textContent=error.message}finally{savePending=false}return}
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
  render();selectTab();
 }
 function edit(plan,building,observe=false){
  release();setMode('editor');scene.setPaused(true);
  const root=makeRoot('beBuildEditor');
  root.setAttribute('aria-label',observe?'室内观察':'建筑图纸编辑器');
  editor=openBuildingEditor(root,{source:plan,observe,save:saveBlueprint,close:board,signal,
   chooseSite:next=>place(next,building),
  });
 }
 function hasMaterials(cost){
  return Object.entries(cost).every(([id,qty])=>(state().inventory[id]??0)>=qty);
 }
 function materialList(cost){
  const list=document.createElement('span');list.className='beBuildPresetCosts';
  const inventory=state().inventory;
  for(const [id,qty] of Object.entries(cost)){
   const chip=line(items[id].name+' '+(inventory[id]??0)+'/'+qty,'span');
   chip.dataset.short=String((inventory[id]??0)<qty);
   list.append(chip);
  }
  return list;
 }
 function detail(preset){
  release();setMode('editor');scene.setPaused(true);
  const root=makeRoot('beBuildEditor');
  root.setAttribute('aria-label','预设图纸详情');
  editor=openBuildingEditor(root,{source:preset.plan,readOnly:true,close:board,signal,
   direct:preset.previewOnly?undefined:()=>place(preset.plan,undefined,()=>detail(preset)),
   copy:preset.previewOnly||preset.plan.basement?undefined:async()=>{
    const plan=copyBuildingPreset(preset);
    await saveBlueprint(plan);
    if(!root.isConnected||signal.aborted)return;
    activeTab='drafts';edit(plan);
   },
  });
  const materials=line('库存 / 所需','span');materials.className='beBuildDetailStock';
  materials.append(materialList(preset.cost));
  root.querySelector('.beBuildFooter').before(materials);
  if(preset.plan.basement)materials.before(line('地下住宅试用施工 · 仅支持官方图纸，自动局部平整地基。','small'));
 }
 async function surveyEstate(){
  release();setMode('site');
  const root=makeRoot('beBuildPlacement');root.setAttribute('aria-label','听雨水院选址预览');
  root.innerHTML='<div class="beBuildSiteTop"><strong>听雨 · 实地选址</strong><button type="button" data-estate-back>返回</button></div><div data-site-reasons role="status">加载实际建筑…</div><p>拖动岛屿地面调整院落位置。施工后自动生成整体地基；当前为固定结构，家具装修尚未开放。</p><div class="beBuildRotation"><label>朝向 <input data-estate-angle type="range" min="0" max="360" step="1" value="0"></label><span data-estate-degree>0°</span></div><button type="button" data-estate-auto>自动寻找合适地形</button><ul data-estate-cost></ul><button type="button" data-estate-build disabled>确认施工</button>';
  root.querySelector('[data-estate-back]').onclick=board;
  const status=root.querySelector('[data-site-reasons]');
  try{
   const {estateCenter,estateSite,surveyEstateSite,findEstateSite}=await import('./tingyu-estate-site.mjs?v=4');
   if(!root.isConnected||signal.aborted)return;
   const start=enterOverview();
   scene.setPaused(false);scene.setHarvestMode(true);
   scene.focusConstruction(start.x,start.z,Math.max(70,Math.hypot(estateSite[2]-estateSite[0],estateSite[3]-estateSite[1])*1.45));
   placement={root,center:estateCenter,pose:{x:start.x-estateCenter[0],z:start.z-estateCenter[1],angle:0},adjustable:true};
   const submit=root.querySelector('[data-estate-build]'),costs=root.querySelector('[data-estate-cost]');
   let lastError='',searching=false,searchToken=0;
   function repaint(){
    if(placement?.root!==root)return;
    const pose=placement.pose,current=state();
    const report=surveyEstateSite(scene.world,pose,[...current.buildings,...(current.estates??[])]);
    status.dataset.valid=String(!report.errors.length);
    status.textContent='用地 '+report.area.toFixed(1)+'㎡ · 地面高差 '+report.foundationRise.toFixed(2)+'m · 缓坡 '+report.apron+'m · '+(report.errors.length?report.errors.join(' · '):'通过初步选址检查')+(report.clear.length?' · 小型植被 '+report.clear.length+' 株':'')+(current.estates?.length?' · 每座岛暂限一座水院':'')+(lastError?' · '+lastError:'');
    costs.replaceChildren(...Object.entries(estateCost).map(([id,n])=>line(items[id].name+' '+(current.inventory[id]??0)+' / '+n,'li')));
    submit.disabled=searching||savePending||!scene.constructionReady()||!!report.errors.length||!!current.estates?.length||!hasMaterials(estateCost);
    submit.textContent=report.clear.length?'清理小型植被并施工':'确认施工';
    void scene.previewEstateSite({...pose,y:report.y},!report.errors.length).catch(e=>{if(root.isConnected)status.textContent='预览加载失败：'+e.message});
   }
   // Full-plot terrain sampling is bounded and deferred while dragging.
   // A single pending survey always uses the latest pose.
   placement.repaint=()=>{if(searching){searchToken++;searching=false;root.querySelector('[data-estate-auto]').disabled=false;}if(estateSurveyTimer)return;estateSurveyTimer=setTimeout(()=>{estateSurveyTimer=0;repaint()},140);};
   function rotate(angle){
    if(placement?.root!==root)return;
    const pose=placement.pose,old=rotateXZ(...estateCenter,pose.angle),next=rotateXZ(...estateCenter,angle);
    placement.pose={x:pose.x+old[0]-next[0],z:pose.z+old[1]-next[1],angle};
    root.querySelector('[data-estate-degree]').textContent=Math.round(angle/radians)+'°';
    placement.repaint();
   }
   root.querySelector('[data-estate-auto]').onclick=async()=>{
    if(searching||savePending||placement?.root!==root)return;
    const token=++searchToken,button=root.querySelector('[data-estate-auto]');searching=true;button.disabled=true;submit.disabled=true;lastError='';status.textContent='正在分批勘测岛屿地形…';
    try{
     const current=state(),pose=placement.pose,offset=rotateXZ(...estateCenter,pose.angle);
     const found=await findEstateSite(scene.world,{x:pose.x+offset[0],z:pose.z+offset[1]},[...current.buildings,...(current.estates??[])],{cancel:()=>signal.aborted||placement?.root!==root||token!==searchToken});
     if(token!==searchToken||placement?.root!==root)return;
     if(found){placement.pose=found.pose;const degree=Math.round(found.pose.angle/radians);root.querySelector('[data-estate-angle]').value=String(degree);root.querySelector('[data-estate-degree]').textContent=degree+'°';scene.focusConstruction(found.x,found.z,Math.max(70,Math.hypot(estateSite[2]-estateSite[0],estateSite[3]-estateSite[1])*1.45));}
     else lastError='自动勘测未找到可安全施工的候选地块；可清理障碍后重试';
    }catch(e){lastError=e.message;}
    finally{if(token===searchToken&&placement?.root===root){searching=false;button.disabled=false;repaint();}}
   };
   submit.onclick=async()=>{
    if(searching||savePending||placement?.root!==root)return;
    savePending=true;submit.disabled=true;lastError='';
    try{
     const next=planEstateConstruction(state(),scene.world,placement.pose,{clearPlants:true});
     await commit(next.state,next.events,{landClear:true});
     if(!signal.aborted){release();scene.setPaused(false);announce(stage,'听雨水院已建成');}
    }catch(e){lastError=e.message;}
    finally{savePending=false;if(root.isConnected)repaint();}
   };
   root.querySelector('[data-estate-angle]').oninput=e=>rotate(e.target.valueAsNumber*radians);
   scene.setSiteTwist(delta=>{if(placement?.root!==root)return false;const angle=normalizeAngle(placement.pose.angle+delta);root.querySelector('[data-estate-angle]').value=String(angle/radians);rotate(angle);return true;});
   repaint();
  }catch(e){if(root.isConnected)status.textContent='选址预览无法启动：'+e.message;}
 }
 function move(building){place(building.plan,building,board,true)}
 function place(plan,existing,back=()=>edit(plan,existing),moving=false){
  release();setMode('site');
  const start=enterOverview();
  scene.setPaused(false);scene.setHarvestMode(true);
  const layout=describePlan(plan),center=houseCenter(layout),angle=poseAngle(existing);
  const [dx,dz]=rotateXZ(...center,angle);
  const worldFocus=existing?{x:existing.x+dx,z:existing.z+dz}:start;
  scene.focusConstruction(worldFocus.x,worldFocus.z,Math.max(25,Math.hypot(...center)*3.5));
  if(moving)scene.setMovingBuilding(existing.id);
  const adjustable=!existing||moving;
  const root=makeRoot('beBuildPlacement');root.setAttribute('aria-label',moving?'移动建筑':'建筑施工选址');
  root.innerHTML='<div class="beBuildSiteTop"><strong>'+(moving?'移动建筑':'施工位置')+'</strong><button type="button" data-place-back>返回</button></div>'+
   '<div data-site-reasons role="status"></div><ul data-site-cost></ul>'+
   (adjustable&&!plan.basement&&scene.world.terrain.experimental?'<label>地基 <select data-foundation><option value="solid">实体坡地地基</option><option value="stilts">木柱架空地基（浅水／坡地）</option></select></label>':'')+
   (adjustable?'<div class="beBuildRotation"><label>朝向 <input data-angle-slider type="range" min="0" max="360" step="0.1" aria-label="建筑朝向"></label>'+
    '<label><input data-angle-number type="number" min="0" max="360" step="any" aria-label="朝向度数">°</label></div>'+
    '<div class="beBuildRotationOptions"><label><input data-angle-snap type="checkbox">吸附 15°</label>'+
    '<label>双指扭转 <select data-twist-mode><option value="house">建筑</option><option value="camera">镜头</option></select></label></div>':'')+
   '<button type="button" data-make-materials hidden>补产所缺中间材料</button><button type="button" data-start-build></button>';
  const cost=moving?{}:constructionCost(plan,existing?.plan,layout);
  const position=existing?{x:existing.x,z:existing.z,angle,foundation:existing.foundation??'solid'}:{x:start.x-dx,z:start.z-dz,angle,foundation:'solid'};
  placement={plan,existing,layout,center,root,cost,pose:position,adjustable,rawAngle:angle};
  const status=root.querySelector('[data-site-reasons]'),costs=root.querySelector('[data-site-cost]');
  const submit=root.querySelector('[data-start-build]'),produce=root.querySelector('[data-make-materials]');
  const slider=root.querySelector('[data-angle-slider]'),number=root.querySelector('[data-angle-number]'),foundation=root.querySelector('[data-foundation]');
  if(foundation){foundation.value=position.foundation;foundation.onchange=()=>{placement.pose.foundation=foundation.value;repaint()}}
  let saveError='';
  function repaint(){
   if(placement?.root!==root)return;
   const {pose}=placement;
   const inventory=state().inventory;
   const report=placementReport(scene.world,layout,pose,state().buildings,existing?.id);
   if(existing&&!moving){const conflict=renovationError(state(),existing,plan);if(conflict)report.errors.push(conflict)}
   if(existing&&!moving&&report.y>existing.y+.07)report.errors.push('扩建地面高于原地基');
   const missing=!hasMaterials(cost);
   scene.previewHouse(plan,layout,{...pose,y:existing&&!moving?existing.y:report.y},!report.errors.length);
   status.dataset.valid=String(!report.errors.length);
   const notes=report.errors.length?report.errors:[missing?'位置可建造，背包材料不足':'位置可建造'];
   if(!report.errors.length&&report.foundationRise>.88)notes.push('自动适配坡地地基 · 高差 '+report.foundationRise.toFixed(2)+' 米');
   if(report.clear.length)notes.push('确认时会清理 '+report.clear.length+' 株小型植被并回收材料');
   status.textContent=saveError||notes.join(' · ');
   costs.replaceChildren();
   for(const [id,qty] of Object.entries(cost)){
    const item=line(items[id].name+' '+qty+' / 持有 '+(inventory[id]??0),'li');
    if((inventory[id]??0)<qty){item.dataset.short='true';item.textContent+=' · 缺 '+(qty-(inventory[id]??0))}
    costs.append(item);
   }
   if(!Object.keys(cost).length)costs.append(line(moving?'移动无需建筑材料':'本次没有新增材料消耗','li'));
   const materialPlan=planConstructionMaterials(state(),cost);
   produce.hidden=!materialPlan.queue.length;
   produce.disabled=savePending;
   produce.textContent='补产 '+materialPlan.queue.map(q=>items[q.id].name+' ×'+q.quantity+'批').join('、');
   submit.textContent=report.clear.length?(moving?'清理并移动':'清理并施工'):(moving?'确认移动':'开始施工');
   submit.disabled=savePending||!scene.constructionReady()||!!report.errors.length||missing;
   if(slider){
    const degrees=Math.round(pose.angle/radians*100)/100;
    slider.value=String(degrees);
    if(document.activeElement!==number)number.value=String(degrees);
   }
  }
  produce.onclick=async()=>{
   if(savePending)return;
   const result=planConstructionMaterials(state(),cost);
   if(!result.queue.length)return;
   savePending=true;produce.disabled=true;submit.disabled=true;
   try{await commit(result.state,[]);saveError=Object.keys(result.missing).length?'已补产 · 仍缺 '+Object.entries(result.missing).map(([id,qty])=>items[id].name+' '+qty).join('、'):''}
   catch(e){saveError=e.message}
   finally{savePending=false;repaint()}
  };
  placement.repaint=()=>{saveError='';repaint()};
  function queuePaint(){
   if(paintFrame)return;
   paintFrame=requestAnimationFrame(()=>{paintFrame=0;placement?.repaint()});
  }
  function rotate(raw){
   const pose=placement.pose;
   placement.rawAngle=normalizeAngle(raw);
   const snap=root.querySelector('[data-angle-snap]').checked;
   const angle=normalizeAngle(snap?Math.round(placement.rawAngle/(15*radians))*15*radians:placement.rawAngle);
   if(angle===pose.angle)return;
   const [oldX,oldZ]=rotateXZ(...center,pose.angle),[nextX,nextZ]=rotateXZ(...center,angle);
   placement.pose={x:pose.x+oldX-nextX,z:pose.z+oldZ-nextZ,angle,foundation:pose.foundation};queuePaint();
  }
  if(adjustable){
   scene.setSiteTwist(delta=>{
    if(root.querySelector('[data-twist-mode]').value==='camera')return false;
    if(!savePending)rotate(placement.rawAngle+delta);
    return true;
   });
   slider.addEventListener('input',()=>{if(!savePending)rotate(slider.valueAsNumber*radians)});
   number.addEventListener('change',()=>{
    if(!savePending&&Number.isFinite(number.valueAsNumber))rotate(number.valueAsNumber*radians);
    number.value=String(Math.round(placement.pose.angle/radians*100)/100);
   });
   root.querySelector('[data-angle-snap]').addEventListener('change',()=>{if(!savePending)rotate(placement.rawAngle)});
  }
  root.addEventListener('click',async event=>{
   const target=event.target.closest('button');
   if(!target||savePending)return;
   if(target.hasAttribute('data-place-back')){back();return}
   if(target!==submit)return;
   const pose=placement.pose;
   saveError='';savePending=true;repaint();
   try{
    const next=planConstruction(state(),scene.world,plan,pose,{buildingId:existing?.id,moving,clearPlants:true});
    await commit(next.state,next.events,{builtId:moving?undefined:next.building.id,landClear:true});
    if(!signal.aborted){
     release();scene.setPaused(false);
     if(Object.keys(next.gain).length)announce(stage,Object.entries(next.gain).map(([id,qty])=>items[id].name+' +'+qty).join(' · '));
    }
   }catch(error){saveError=error.message}
   finally{savePending=false;if(root.isConnected)repaint()}
  });
  repaint();
 }
 const contacts=new Set();
 function aim(x,y){
  const current=placement;
  if(!current?.adjustable||savePending)return;
  const world=scene.constructionGround(x,y);
  if(!world)return;
  const [dx,dz]=rotateXZ(...current.center,current.pose.angle);
  const next={x:world.x-dx,z:world.z-dz,angle:current.pose.angle,foundation:current.pose.foundation};
  if(Math.hypot(next.x-current.pose.x,next.z-current.pose.z)<.015)return;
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
 return {open:board,move};
}

