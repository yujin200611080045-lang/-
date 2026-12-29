import {openHomePreview} from './home-preview.mjs?v=1';
import {moonNames,moonAlternates,moonParts,palette,moonTops,roundTable,topAt} from './moon-style.mjs?v=6';
import {furnitureLinks} from '../phone-shared-furniture.mjs?v=1';
import {furnishingTarget} from './estate-furniture.mjs?v=2';
import {villaRooms,roomBill,arrangeVillaRoom,moonSuite,arrangeMoonSuite,refreshMoonSuite,refitCourt,refitKitchen} from './villa-rooms.mjs?v=11';
import {axisAt,axisIndex,bay,pointAt,cellAt,rectAt,edgeAt} from './build-metric.mjs?v=1';
import {lampSettings} from './light-budget.mjs?v=1';
import {cellPoint,cellSize} from './build-plan.mjs?v=8';
import {localPoint} from './build-transform.mjs?v=1';
import {items as resourceItems} from './harvest.mjs?v=14';
import {furnitureCatalog,furnitureCategories,furnitureMaterials,furniturePresets,thumbUrl} from './furniture-catalog.mjs?v=9';
import {canUseFurniture} from './furniture-view.mjs?v=28';
import {canCraftFurniture,ceilingHeight,craftFurniture,furnitureLayout,furnitureOf,inWarehouse,itemsFor,placementWithChildrenError,planRoomFurnishing,
 itemSpec,resolvedPlacement,returnFurniture,snappedFloor,wallFaces,wallPlacement} from './furniture-state.mjs?v=42';

const rad=Math.PI/180;
const round=value=>Math.round(value*10000)/10000;
function make(tag,text,attrs={}){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
 return node;
}
function button(text,action,attrs={}){return make('button',text,{type:'button','data-furnish-action':action,...attrs})}
function select(name,values,selected){
 const label=make('label',name),field=make('select',null,{'data-furnish-field':name,'aria-label':name});
 for(const [id,title] of values)field.add(new Option(title,id,false,String(id)===String(selected)));
 label.append(field);return label;
}
function checkbox(name,value){
 const label=make('label'),input=make('input',null,{type:'checkbox','data-furnish-field':name});
 input.checked=value;label.append(input,document.createTextNode(name));return label;
}
function plane(ray,height){
 if(Math.abs(ray.dy)<.0001)return null;
 const t=(height-ray.y)/ray.dy;
 return t>0?{x:ray.x+ray.dx*t,z:ray.z+ray.dz*t,t}:null;
}
function defaultAnchor(house,slot){
 if(slot.anchor)return slot.anchor;
 const cells=Object.keys(slot.level.cells).filter(key=>!slot.holes.has(key)&&!slot.level.decks[key]).map(cellPoint);
 if(!cells.length)return {x:0,z:0};
 const [a,b]=[0,1].map(axis=>cells.reduce((sum,cell)=>sum+axisAt(slot.metric,axis?'z':'x',cell[axis]+.5),0)/cells.length);
 return {x:a,z:b};
}

export function createFurnitureApp(stage,{inspecting=false,scene,state,commit,signal,approach,enterOverview,onNotice,onShared=null,onLifeAction=()=>false}){
 const canvas=stage.querySelector('canvas');
 const root=make('section',null,{class:'beFurnish',hidden:'','aria-label':'家具与装修'});
 const toolbar=make('div',null,{class:'beFurnishTools'}),drawer=make('details',null,{class:'beFurnishDrawer'});
 const summary=make('summary','家具目录'),catalogPanel=make('div',null,{class:'beFurnishCatalog'});
 const tools=make('div',null,{class:'beFurnishDraft'}),notice=make('p',null,{role:'status',class:'beFurnishStatus'});
 drawer.open=true;drawer.append(summary,catalogPanel);
 root.append(toolbar,tools,notice,drawer);stage.append(root);
 let houseId=null,floor=0,mode='',tab='warehouse',category='',query='',selection='',draft=null,lastScreen=null,busy=false,drag=null;
 let repeatPlacement=false;
 let grid=false,wall=false,centerSnap=false,edgeSnap=false,positionStep=.01,angleStep=1,undo=[],redo=[],pointer=null;
 const contacts=new Set();
 const selected=new Set();let multi=false;
 const actionPanel=make('section',null,{class:'beHouseActions',hidden:'','aria-label':'家具生活交互'});stage.append(actionPanel);
 let activeFurniture=null,sharedPoint=null;
 function closeActions(){activeFurniture=null;sharedPoint=null;actionPanel.hidden=true;actionPanel.replaceChildren()}
 const nearFurniture=(id,point=sharedPoint)=>{const snap=scene.characterSnapshot(),details=scene.furnitureInteractionPoints(id);return !stage.classList.contains('beHarvFirstPerson')||!!(snap?.at&&((!details&&point&&Math.hypot(point.x-snap.at.x,point.z-snap.at.z)<2.2&&Math.abs(point.y-snap.at.feet)<2.4)||details?.spots.some(s=>Math.hypot(s.entry.x-snap.at.x,s.entry.z-snap.at.z)<2.2&&Math.abs(s.entry.feet-snap.at.feet)<.7)))};
 const proximityTimer=setInterval(()=>{if(activeFurniture&&!nearFurniture(activeFurniture))closeActions()},250);signal.addEventListener('abort',()=>clearInterval(proximityTimer),{once:true});
 const house=()=>furnishingTarget(state(),houseId);
 const currentSlot=()=>furnitureLayout(house())?.levels[floor];
 const getFurniture=()=>furnitureOf(state());
 const buttons=()=>[...root.querySelectorAll('button')];
 function updateStatus(message=''){notice.textContent=message}
 function clearDraft(){
  drag=null;draft=null;lastScreen=null;root.classList.remove('beFurnishInvalid');scene.setFurnitureDrag(false);scene.previewFurniture(null);
 }
 function close(){
  closeActions();if(!mode)return;
  if(scene.constructionReady()){
   clearDraft();
   if(mode==='decorate')scene.exitInterior();
  }
  pointer=null;contacts.clear();houseId=null;mode='';busy=false;root.hidden=true;
  if(stage.dataset.buildMode==='furniture')delete stage.dataset.buildMode;
  delete stage.dataset.inHouse;
 }
 function open(target,index=0,apply=false){
  close();enterOverview();
  floor=index;houseId=target?.id??null;mode=target?'decorate':'craft';tab=target?'warehouse':'craft';selection='';query='';category='';
  undo=[];redo=[];repeatPlacement=false;selected.clear();multi=false;drawer.open=true;root.hidden=false;stage.dataset.buildMode='furniture';
  if(target&&!house()){close();return}
  if(target&&villaRooms(house(),floor).length)tab='presets';
  if(target){stage.dataset.inHouse='true';scene.enterInterior(house(),floor,'cut')}
  updateStatus();render();
  if(apply){
   const whole=root.querySelector('[data-furnish-action="whole"]');
   if(whole?.disabled)updateStatus(whole.textContent);
   else whole?.click();
  }
 }
 function draftCandidate(placement){
  if(!draft||!placement)return false;
  draft={...draft,placement};
  const current=house();
  const rows=getFurniture().items.map(row=>row.id===draft.id?draft:row);
  const local=resolvedPlacement(draft,rows);
  const issue=placementWithChildrenError(draft,current,rows);
  scene.previewFurniture(draft,current,local,!issue);
  root.classList.toggle('beFurnishInvalid',!!issue);
  updateStatus(issue||'预览中 · 确认后保存');
  toolbar.querySelector('[data-furnish-action="confirm"]')?.toggleAttribute('disabled',!!issue||busy);
  return !issue;
 }
 function atSurface(ray,spec,base){
  const rows=itemsFor(getFurniture(),houseId,base.levelId);
  const candidates=[];
  for(const row of rows){
   const model=itemSpec(row),p=row.placement;
   if(!model?.surface||row.id===draft.id)continue;
   if(roundTable(row)){
    for(const top of moonTops){
     const hit=plane(ray,p.y+model.height+top[3]+.004);
     if(!hit)continue;
     const [x,z]=localPoint(p,hit.x,hit.z);
     if(topAt(x,z)===top)candidates.push({x,z,p,id:row.id,t:hit.t});
    }
    continue;
   }
   const hit=plane(ray,p.y+(model.surfaceHeight??model.height)+.004);
   if(!hit)continue;
   const [x,z]=localPoint(p,hit.x,hit.z);
   if(Math.abs(x)>model.width/2||Math.abs(z)>model.depth/2)continue;
   candidates.push({x,z,p,id:row.id,t:hit.t});
  }
  const nearest=candidates.sort((a,b)=>a.t-b.t)[0];
  if(!nearest)return null;
  const place=value=>grid?Math.round(value/positionStep)*positionStep:value;
  return {...base,x:round(place(nearest.x)),z:round(place(nearest.z)),y:0,parentId:nearest.id};
 }
 function atWall(ray,spec,base,slot){
  const faces=wallFaces(slot,{windows:spec.placement==='window'}),rays=[];
  for(const face of faces){
   const horizontal=face.edge.startsWith('h:'),normal=horizontal?ray.dz:ray.dx;
   if(Math.abs(normal)<.001||(ray.dx*face.dx+ray.dz*face.dz)>=-.001)continue;
   const t=((horizontal?face.z:face.x)-(horizontal?ray.z:ray.x))/normal;
   if(t<=0)continue;
   const y=ray.y+ray.dy*t;
   const x=ray.x+ray.dx*t,z=ray.z+ray.dz*t;
   const offset=horizontal?x-face.x:z-face.z;
   if(Math.abs(offset)>(face.length??cellSize)/2+.05||y<slot.y-.10||y>slot.y+slot.level.height+.13)continue;
   rays.push({face,t,offset,y});
  }
  const hit=rays.sort((a,b)=>a.t-b.t)[0];
  return hit?{...base,...wallPlacement(hit.face,spec,slot,hit.offset,hit.y-spec.height/2)}:null;
 }
 function aim(screenX,screenY){
  if(!draft||busy)return false;
  const current=house(),slot=currentSlot(),ray=scene.furnitureRay(screenX,screenY,current);
  if(!slot||!ray)return false;
  lastScreen=[screenX,screenY];
  const spec=itemSpec(draft);
  const base={buildingId:current.id,levelId:slot.level.id,angle:draft.placement?.angle??0,y:slot.y};
  let place;
  if(spec.placement==='surface')place=atSurface(ray,spec,base);
  else if(spec.placement==='wall'||spec.placement==='window')place=atWall(ray,spec,base,slot);
  else{
   const ceiling=spec.placement==='ceiling';
   const hit=plane(ray,ceiling?slot.y+slot.level.height*.88:slot.y);
   if(!hit)return false;
   const snap=value=>grid?Math.round(value/positionStep)*positionStep:value;
   place={...base,x:round(snap(hit.x)),z:round(snap(hit.z))};
   if(ceiling)place.y=round((ceilingHeight(furnitureLayout(current),slot,spec,place)??slot.y+slot.level.height)-spec.height);
   if(spec.placement==='floor'){
    const extent=(model,angle,axis)=>axis==='x'?(Math.abs(Math.cos(angle))*model.width+Math.abs(Math.sin(angle))*model.depth)/2:(Math.abs(Math.sin(angle))*model.width+Math.abs(Math.cos(angle))*model.depth)/2;
    for(const axis of ['x','z']){
     let best=place[axis],distance=.12;
     for(const row of itemsFor(getFurniture(),houseId,slot.level.id)){
      const model=itemSpec(row),p=row.placement;if(row.id===draft.id||model?.placement!=='floor')continue;
      const other=axis==='x'?'z':'x';if(Math.abs(p[other]-place[other])>extent(model,p.angle,other)+extent(spec,place.angle,other)+.5)continue;
      const a=extent(spec,place.angle,axis),b=extent(model,p.angle,axis);
      const targets=[...(centerSnap?[p[axis]]:[]),...(edgeSnap?[p[axis]-b-a,p[axis]+b+a,p[axis]-b+a,p[axis]+b-a]:[])];
      for(const target of targets){const d=Math.abs(target-place[axis]);if(d<distance){distance=d;best=target}}
     }
     place[axis]=round(best);
    }
    if(wall)place=snappedFloor(slot,spec,place);
   }
  }
  if(!place){
   placementReady(false,spec.placement==='surface'?'点选桌面或柜面':'点选需要安装的墙面或窗户');
   return false;
  }
  return draftCandidate(place);
 }
 function placementReady(valid,message){
  root.classList.toggle('beFurnishInvalid',!valid);
  const confirm=toolbar.querySelector('[data-furnish-action="confirm"]');
  if(confirm)confirm.disabled=!valid||busy;
  updateStatus(message);
 }
 function start(row){
  if(!row||!house())return;
  clearDraft();
  draft={...row,materials:{...row.materials}};
  drawer.open=false;
  renderControls();
  if(row.placement){draftCandidate(row.placement);return}
  const spec=itemSpec(row),slot=currentSlot();
  if(['surface','wall','window'].includes(spec.placement)){
   placementReady(false,{surface:'点选桌面或柜面',wall:'点选墙面',window:'点选窗户'}[spec.placement]);return;
  }
  const anchor=defaultAnchor(house(),slot);
  const place={...anchor,buildingId:houseId,levelId:slot.level.id,angle:0,y:slot.y};
  if(spec.placement==='ceiling')place.y=round((ceilingHeight(furnitureLayout(house()),slot,spec,place)??slot.y+slot.level.height)-spec.height);
  draftCandidate(place);
 }
 function renderControls(){
  const row=make('div',null,{class:'beFurnishRow'});
  row.append(make('strong',mode==='decorate'?'室内装修':'家具制作'),button('关闭','close'));
  if(mode==='decorate'){
   const basement=house().plan.levels[0]?.id==='modern-canopy-villa-floor-b1';
   row.append(select('楼层',house().plan.levels.map((level,i)=>[i,basement&&!i?'地下 1 楼':(i+(basement?0:1))+' 楼'+(level.attic?' · 阁楼':'')]),floor),button('第一人称参观','walk'));
  }
  toolbar.replaceChildren(row);
  tools.replaceChildren();tools.hidden=!draft;
  if(mode==='decorate'){
   const actions=make('div',null,{class:'beFurnishRow'});
   const back=button('撤销','undo'),forward=button('重做','redo');
   back.disabled=!undo.length||!!draft;forward.disabled=!redo.length||!!draft;
   actions.append(back,forward);
   if(!draft){actions.append(button(multi?'退出多选':'多选家具','multi'));if(multi){actions.append(make('span','已选 '+selected.size+' 件'));for(const [id,label] of [['x-','←'],['x+','→'],['z-','↑'],['z+','↓'],['spaceX','横向等距'],['spaceZ','纵向等距'],['symX','横向对称'],['symZ','纵向对称']]){const b=button(label,'group:'+id);b.disabled=selected.size<2;actions.append(b)}actions.append(select('移动步长',[[.01,'1 cm'],[.05,'5 cm'],[.1,'10 cm']],positionStep))}}
   if(draft){
    const accept=button('确认','confirm');accept.disabled=!draft.placement||root.classList.contains('beFurnishInvalid');
    actions.append(button('取消','cancel'),accept);
   }
   toolbar.append(actions);
  }
  if(!draft)return;
  const spec=itemSpec(draft);
  tools.append(make('strong',spec.name),checkbox('连续摆放同款',repeatPlacement));
  if(!['wall','window'].includes(spec.placement)){
   const label=make('label','旋转'),angle=make('input',null,{type:'range',min:0,max:360,step:.1,'data-furnish-field':'angle','aria-label':'家具旋转角度'});
   const output=make('output',Math.round((draft.placement?.angle??0)/rad)+'°');
   output.className='beFurnishAngle';
   angle.value=(draft.placement?.angle??0)/rad;
   label.append(angle,output);tools.append(label);
   const exact=make('input',null,{type:'number',step:'.1','aria-label':'精确角度','data-furnish-field':'angleExact'});exact.value=round((draft.placement?.angle??0)/rad);tools.append(exact,select('角度步长',[[1,'1°'],[5,'5°'],[15,'15°']],angleStep),button('−角度','rotate:-1'),button('+角度','rotate:1'));for(const a of [0,90,180,270])tools.append(button(a+'°','cardinal:'+a));
  }
  tools.append(checkbox('网格吸附',grid),checkbox('贴墙吸附',wall),checkbox('中心吸附',centerSnap),checkbox('边缘吸附',edgeSnap));
  if(['floor','ceiling','surface'].includes(spec.placement)){tools.append(select('移动步长',[[.01,'1 cm'],[.05,'5 cm'],[.1,'10 cm']],positionStep));for(const [id,label] of [['x-','←'],['x+','→'],['z-','↑'],['z+','↓']])tools.append(button(label,'nudge:'+id));}
  if(canUseFurniture(spec))tools.append(button(draft.interaction.on?'关闭':'开启','switch'));
  if(getFurniture().items.find(item=>item.id===draft.id)?.placement)tools.append(button('收回仓库','return'));
  const parts=moonParts[spec.id];
  if(parts){
   const choices=[['base','原款'],['moon','月白 · '+(moonNames[spec.id]??spec.name)]];
   if(moonAlternates[spec.id])choices.push(['alternate','月白 · '+moonAlternates[spec.id]]);
   tools.append(select('家具款式',choices,draft.moon?.enabled?(draft.moon.alternate?'alternate':'moon'):'base'));
  }
  if(parts&&draft.moon?.enabled){
   if(spec.id==='coffee-table')tools.append(checkbox('摆放茶具',!!draft.moon.tea));
   const group=make('details',null,{class:'beFurnishMaterials'});group.open=true;
   group.append(make('summary','月白配色'));
   for(const key of parts){
    if(key==='china'&&spec.id==='coffee-table'&&!draft.moon.tea)continue;
    const [label,color]=palette[key],name=make('label',label);
    const input=make('input',null,{type:'color','data-moon-color':key,'aria-label':label+'颜色'});
    input.value=draft.moon[key]??color;name.append(input);group.append(name);
   }
   group.append(button('还原月白配色','reset-moon'));tools.append(group);
  }else if(spec.channels.length){
   const group=make('details',null,{class:'beFurnishMaterials'});
   group.append(make('summary','材质'));
   for(const channel of spec.channels){
    const material=furnitureMaterials[channel],saved=draft.materials[channel];
    const name=make('label',material.name),input=make('input',null,{type:'color','data-furnish-color':channel,'aria-label':material.name+'颜色'});
    input.value=saved?.color??({wood:'#b28b61',fabric:'#b58071',metal:'#b4aaa1',ceramic:'#e8dcca'})[channel];
    name.append(input);group.append(name);
    if(material.textures.length>1)group.append(select(channel,material.textures.map(texture=>[texture,texture]),saved?.texture??'原材质'));
   }
   group.append(button('还原原材质','reset-materials'));tools.append(group);
  }
 }
 function renderCatalog(){
  const tabs=make('div',null,{class:'beFurnishRow beFurnishTabs'});
  const views=mode==='decorate'?[['warehouse','家具仓库'],['craft','制作'],['placed','已摆放'],['presets','预设装修']]:[['craft','制作'],['warehouse','家具仓库']];
  for(const [id,label] of views)tabs.append(button(label,'tab:'+id,{'aria-pressed':String(tab===id)}));
  const gallery=make('button','月白展厅',{type:'button'});
  gallery.onclick=()=>openHomePreview('./moon.html?v=5','月白展厅',signal);
  gallery.style.cssText='color:inherit;white-space:nowrap;padding:8px';tabs.append(gallery);
  const controls=make('div',null,{class:'beFurnishRow beFurnishFilter'});
  if(tab!=='presets'){
   controls.append(select('分类',[['','全部'],...furnitureCategories.map(label=>[label,label])],category));
   const search=make('input',null,{type:'search',placeholder:'搜索家具','aria-label':'搜索家具','data-furnish-field':'search'});
   search.value=query;controls.append(search);
  }
  const list=make('div',null,{class:'beFurnishCards'});
  catalogPanel.replaceChildren(tabs,controls,list);
  renderCards(list);
 }
 function renderCards(list=catalogPanel.querySelector('.beFurnishCards')){
  if(!list)return;
  const storage=getFurniture(),inventory=state().inventory;
  list.replaceChildren();
  if(tab==='presets'){
   const current=house();
   if(current.fixedLayout||villaRooms(current,0).length){
    const {total,pending,cost,missing}=moonSuite(storage,current);
    const needs=Object.entries(cost),short=!inspecting&&needs.some(([k,n])=>(inventory[k]??0)<n);
    const count=Object.values(missing).reduce((a,b)=>a+b,0);
    const card=make('article',null,{class:'beFurnishPreset'});
    card.append(make('strong',current.fixedLayout?'听雨 · 月白全屋精装':'下沉别墅 · 全屋精装'),make('small',(current.fixedLayout?'两层与水榭':'三层含下沉庭院')+' · '+total+' 件'+(inspecting?' · 检查免材料':'')),
     make('small','已就位 '+(total-pending.length)+' 件 · 仓库取用 '+(pending.length-count)+' 件 · 补做 '+count+' 件'));
    if(count&&!inspecting)card.append(make('small',needs.map(([k,n])=>resourceItems[k].name+' '+n+'（有 '+(inventory[k]??0)+'）').join(' · ')));
    const apply=button(!pending.length?'已布置完成':short?'材料不足':'一键使用预设','whole');
    apply.disabled=short||!pending.length||!!draft;
    card.append(apply);
    if(current.fixedLayout){
    try{
     if(refitKitchen(storage,current)){
      const align=button('对齐旧版厨房 · 免费','refit-kitchen');align.disabled=!!draft;card.append(align);
     }
    }catch(error){card.append(make('small',error.message))}
    try{
     if(refitCourt(storage,current)){
      const tidy=button('整理旧版家具 · 免费','refit-court');tidy.disabled=!!draft;card.append(tidy);
     }
    }catch(error){card.append(make('small',error.message))}
    const {count:outdated}=refreshMoonSuite(storage,current);
    if(outdated)card.append(button('旧版精装换月白 · '+outdated+' 件','refresh-moon'));
    }
    list.append(card);
   }
   for(const [index,[name,items]] of villaRooms(current,floor).entries()){
    const {cost,missing}=roomBill(storage,items);
    const needs=Object.entries(cost);
    const enough=inspecting||needs.every(([key,n])=>(inventory[key]??0)>=n);
    const card=make('article',null,{class:'beFurnishPreset'});
    const counts=new Map();
    for(const [id] of items)counts.set(id,(counts.get(id)??0)+1);
    card.append(make('strong',name),make('small',[...counts].map(([id,n])=>(current.fixedLayout?moonNames[id]??furnitureCatalog[id].name:furnitureCatalog[id].name)+(n>1?' × '+n:'')).join(' · ')));
    if(!inspecting&&needs.length){
     const total=Object.values(missing).reduce((a,b)=>a+b,0);
     card.append(make('small','补做 '+total+' 件 · '+needs.map(([k,n])=>resourceItems[k].name+' '+n+'（有 '+(inventory[k]??0)+'）').join(' · ')));
    }
    const apply=button(inspecting?'免材料布置':!enough?'材料不足':needs.length?'制作并布置':'从仓库布置','suite:'+index);
    apply.disabled=!enough||!!draft;
    card.append(button('定位房间','locate:'+index),apply);list.append(card);
   }
   if(current.fixedLayout)return;
   for(const scheme of furniturePresets){
    const owned=scheme.items.every(([model],i)=>inWarehouse(storage,model).length>=scheme.items.slice(0,i+1).filter(entry=>entry[0]===model).length);
    const card=make('article',null,{class:'beFurnishPreset'});
    card.append(make('strong',scheme.name),make('small',scheme.items.map(([id])=>furnitureCatalog[id]?.name??id).join(' · ')));
    const apply=button(owned?'应用布置':'仓库缺少家具','preset:'+scheme.id);apply.disabled=!owned;
    card.append(apply);
    list.append(card);
   }
   return;
  }
  const placed=tab==='placed'?itemsFor(storage,houseId,currentSlot()?.level.id):null;
  const catalog=placed?placed.flatMap(row=>furnitureCatalog[row.modelId]?[[row.id,itemSpec(row)]]:[]):Object.entries(furnitureCatalog);
  const visible=catalog.filter(([,spec])=>(!category||spec.category===category)&&(!query||spec.name.includes(query)||moonNames[spec.id]?.includes(query)||moonAlternates[spec.id]?.includes(query)||spec.id.includes(query.toLowerCase()))&&
   (tab!=='warehouse'||inWarehouse(storage,spec.id).length));
  if(!visible.length){list.append(make('p',tab==='warehouse'?'仓库暂无匹配家具。可以到「制作」里制作。':'没有匹配的家具'));return}
  for(const [id,spec] of visible){
   const image=make('img',null,{src:thumbUrl(spec.id),loading:'lazy',decoding:'async',alt:''});
   const element=make('article',null,{class:'beFurnishCard'});
   const action=button('','item:'+id);
   const finish=placed?.find(r=>r.id===id)?.moon;
   const title=finish?.enabled?(finish.alternate?moonAlternates[spec.id]:moonNames[spec.id])??spec.name:spec.name;
   action.append(image,make('strong',finish?.enabled?'月白 · '+title:title));
   const stocked=inWarehouse(storage,spec.id).length;
   const caption=tab==='craft'?inspecting?'检查免材料':'可制作 '+canCraftFurniture(inventory,spec)+' 件':tab==='warehouse'?'库存 '+stocked:'移动或改色';
   if(placed&&multi)action.setAttribute('aria-pressed',String(selected.has(id)));
   action.append(make('span',placed&&multi?(selected.has(id)?'已选中':'点击选中'):caption));element.append(action);
   if(tab==='warehouse'&&mode==='decorate'){
    const variants=inWarehouse(storage,spec.id);
    if(variants.length>1&&variants.some(row=>(row.moon||Object.keys(row.materials).length))){
     const list=select('实例',variants.map((row,index)=>[row.id,'第 '+(index+1)+' 件'+((row.moon||Object.keys(row.materials).length)?' · 已改色':'')]),selection);
     list.querySelector('select').dataset.variantModel=spec.id;element.append(list);
    }
   }
   if(tab==='craft'&&selection===id){
    const stock=make('dl');
    if(!inspecting)for(const [key,count] of Object.entries(spec.cost))stock.append(make('dt',resourceItems[key].name),make('dd','需 '+count+' · 有 '+(inventory[key]??0)));
    const maximum=inspecting?99:canCraftFurniture(inventory,spec),input=make('input',null,{type:'number',min:1,max:maximum,value:1,'aria-label':'制作数量','data-furnish-count':''});
    const craft=button('制作入库','craft:'+id);craft.disabled=!maximum;
    element.append(stock,input,craft);
   }
   list.append(element);
  }
 }
 function render(){
  if(!mode||mode==='decorate'&&!house()){close();return}
  renderControls();renderCatalog();
 }
 function patch(before,after){
  const items=new Map(before.items.map(row=>[row.id,row]));
  return after.items.filter(row=>items.get(row.id)!==row).map(row=>({id:row.id,before:items.get(row.id),after:row}));
 }
 async function persist(next,record=true){
  const original=getFurniture(),edits=patch(original,next);
  await commit({...state(),furniture:next},[]);
  if(record&&edits.length){undo.push(edits);if(undo.length>30)undo.shift();redo=[]}
 }
 async function history(direction){
  const from=direction==='undo'?undo:redo,to=direction==='undo'?redo:undo;
  const edits=from.at(-1);
  if(!edits)return;
  const byId=new Map(edits.map(row=>[row.id,row[direction==='undo'?'before':'after']]));
  const furniture=getFurniture();
  const next={...furniture,items:furniture.items.map(row=>byId.get(row.id)??row)};
  const check=next.items.filter(row=>byId.has(row.id)&&row.placement);
  for(const row of check){
   const target=furnishingTarget(state(),row.placement.buildingId);
   const warning=placementWithChildrenError(row,target,next.items);
   if(warning)throw Error(warning);
  }
  await persist(next,false);
  from.pop();to.push(edits);
 }
 function settingsMaterial(channel,next){
  const old=draft.materials[channel]??{};
  draft={...draft,materials:{...draft.materials,[channel]:{...old,...next}}};
  if(draft.placement)draftCandidate(draft.placement);
 }
 root.addEventListener('input',event=>{
  if(!mode||busy)return;
  const field=event.target;
  if(field.dataset.furnishField==='search'){query=field.value.trim();renderCards();return}
  if(!draft)return;
  if(field.dataset.moonColor){
   draft={...draft,moon:{...draft.moon,[field.dataset.moonColor]:field.value}};
   if(draft.placement)draftCandidate(draft.placement);return;
  }
  if(field.dataset.furnishColor)settingsMaterial(field.dataset.furnishColor,{color:field.value});
  if(['angle','angleExact'].includes(field.dataset.furnishField)&&field.value!==''&&Number.isFinite(Number(field.value))){
   const angle=((Number(field.value)%360+360)%360)*rad;
   for(const el of tools.querySelectorAll('[data-furnish-field="angle"],[data-furnish-field="angleExact"]'))if(el!==field)el.value=round(angle/rad);
   tools.querySelector('output').value=Math.round(angle/rad)+'°';
   if(draft.placement){
    const next={...draft.placement,angle},spec=itemSpec(draft);
    if(spec.placement==='ceiling'){
     const ceiling=ceilingHeight(furnitureLayout(house()),currentSlot(),spec,next);
     if(ceiling!==null)next.y=round(ceiling-spec.height);
    }
    draftCandidate(next);
   }
  }
 },{signal});
 root.addEventListener('change',event=>{
  if(!mode||busy)return;
  const element=event.target,field=element.dataset.furnishField;
  if(field==='连续摆放同款'){repeatPlacement=element.checked;return}
  if(field==='移动步长'){positionStep=Number(element.value);return}
  if(field==='角度步长'){angleStep=Number(element.value);return}
  if(field==='摆放茶具'&&draft){
   draft={...draft,moon:{...draft.moon,tea:element.checked}};
   renderControls();if(draft.placement)draftCandidate(draft.placement);return;
  }
  if(field==='家具款式'&&draft){
   draft={...draft,moon:{...(draft.modelId==='coffee-table'&&!draft.moon?{tea:true}:{}),...draft.moon,enabled:element.value!=='base',alternate:element.value==='alternate'}};
   renderControls();if(draft.placement)draftCandidate(draft.placement);return;
  }
  if(field==='分类'){category=element.value;renderCards();return}
  if(field==='楼层'){
   clearDraft();selected.clear();floor=Number(element.value);scene.enterInterior(house(),floor,'cut');updateStatus();render();return;
  }
  if(field==='网格吸附')grid=element.checked;
  if(field==='贴墙吸附')wall=element.checked;
  if(field==='中心吸附')centerSnap=element.checked;
  if(field==='边缘吸附')edgeSnap=element.checked;
  if(['网格吸附','贴墙吸附','中心吸附','边缘吸附'].includes(field)&&lastScreen)aim(...lastScreen);
  if(element.dataset.variantModel)selection=element.value;
  if(draft&&Object.hasOwn(furnitureMaterials,field))settingsMaterial(field,{texture:element.value});
 },{signal});
 root.addEventListener('click',async event=>{
  const trigger=event.target.closest('[data-furnish-action]');
  if(!trigger||busy)return;
  const [action,id]=trigger.dataset.furnishAction.split(':');
  if(action==='close'){close();return}
  if(action==='multi'){multi=!multi;selected.clear();if(multi){tab='placed';drawer.open=true}render();return}
  if(action==='locate'){
   const [name,items]=villaRooms(house(),floor)[Number(id)];
   scene.focusFurnishing(house(),floor,items);drawer.open=false;updateStatus(name);return;
  }
  if(action==='walk'){
   const start=scene.indoorWalkPoint(house(),floor);
   if(!start){updateStatus('这一层没有可进入的空地');return}
   close();approach(start);return;
  }
  if(action==='cancel'){clearDraft();updateStatus();render();return}
  if(action==='tab'){tab=id;selection='';renderCatalog();return}
  if(action==='item'){
   if(tab==='placed'){if(multi){const row=getFurniture().items.find(row=>row.id===id);if(row?.placement&&furnitureCatalog[row.modelId]?.placement==='floor'){if(selected.has(id))selected.delete(id);else selected.add(id);render()}else updateStatus('组合操作仅支持落地家具');return}start(getFurniture().items.find(row=>row.id===id));return}
   if(tab==='warehouse'){
    if(mode==='decorate'){
     const rows=inWarehouse(getFurniture(),id);
     start(rows.find(row=>row.id===selection)??rows[0]);
    }else updateStatus('请进入房屋的装修模式摆放家具');
    return;
   }
   selection=id;renderCards();return;
  }
  if(['rotate','cardinal','nudge'].includes(action)&&draft?.placement){
   const next={...draft.placement},spec=itemSpec(draft);
   if(action==='nudge'){const axis=id[0];next[axis]=round(next[axis]+(id[1]==='+'?1:-1)*positionStep)}else next.angle=((action==='cardinal'?Number(id)*rad:next.angle+Number(id)*angleStep*rad)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
   if(spec.placement==='ceiling'){const h=ceilingHeight(furnitureLayout(house()),currentSlot(),spec,next);if(h!==null)next.y=round(h-spec.height)}
   lastScreen=null;draftCandidate(next);renderControls();return;
  }
  if(action==='reset-moon'&&draft){
   draft={...draft,moon:{enabled:true,...(draft.moon.alternate?{alternate:true}:{}),...(draft.modelId==='coffee-table'?{tea:!!draft.moon.tea}:{})}};renderControls();if(draft.placement)draftCandidate(draft.placement);return;
  }
  if(action==='reset-materials'&&draft){
   draft={...draft,materials:{}};renderControls();if(draft.placement)draftCandidate(draft.placement);return;
  }
  if(action==='switch'&&draft){
   draft={...draft,interaction:{...draft.interaction,on:!draft.interaction.on}};renderControls();if(draft.placement)draftCandidate(draft.placement);return;
  }
  const controls=buttons().filter(item=>!item.disabled);controls.forEach(item=>{item.disabled=true});busy=true;
  let failed=false;
  try{
   if(action==='group'&&multi&&!draft){
    const furniture=getFurniture(),rows=itemsFor(furniture,houseId,currentSlot().level.id).filter(row=>selected.has(row.id)&&furnitureCatalog[row.modelId]?.placement==='floor');if(rows.length<2)throw Error('至少选择两件落地家具');
    const symmetric=id.startsWith('sym');const axis=id.endsWith('X')?'x':id.endsWith('Z')?'z':id[0];const ordered=rows.slice().sort((a,b)=>a.placement[axis]-b.placement[axis]);const first=ordered[0].placement[axis],last=ordered.at(-1).placement[axis];const center=(first+last)/2,other=axis==='x'?'z':'x',cross=ordered.reduce((sum,row)=>sum+row.placement[other],0)/ordered.length;
    const edits=new Map(ordered.map((row,i)=>[row.id,{...row,placement:{...row.placement,[axis]:round(id.startsWith('space')||symmetric?first+(last-first)*i/(ordered.length-1):row.placement[axis]+(id[1]==='+'?1:-1)*positionStep),...(symmetric?{[other]:round(cross)}:{})}}]));const next={...furniture,items:furniture.items.map(row=>edits.get(row.id)??row)};for(const row of edits.values()){const issue=placementWithChildrenError(row,house(),next.items);if(issue)throw Error(issue)}await persist(next);updateStatus('组合布局已保存');
   }else if(action==='craft'){
    const input=trigger.parentElement.querySelector('[data-furnish-count]');
    await commit(craftFurniture(state(),id,Number(input.value),inspecting),[]);
    updateStatus('已制作并存入家具仓库');
   }else if(action==='confirm'&&draft?.placement){
    const current=house(),furniture=getFurniture();
    const issue=placementWithChildrenError(draft,current,furniture.items);
    if(issue)throw Error(issue);
    if(!scene.furniturePreviewReady())throw Error('模型正在载入，请稍后确认');
    await persist({...furniture,items:furniture.items.map(row=>row.id===draft.id?draft:row)});
    const modelId=draft.modelId;clearDraft();
    const nextRow=repeatPlacement?inWarehouse(getFurniture(),modelId)[0]:null;
    if(nextRow){start(nextRow);updateStatus('已保存 · 请选择下一件的位置')}else updateStatus(repeatPlacement?'已保存 · 同款库存已用完':'装修已保存');
   }else if(action==='return'&&draft){
    await persist(returnFurniture(getFurniture(),draft.id));
    clearDraft();updateStatus('已收回仓库，附属物也已收回');
   }else if(action==='undo'||action==='redo'){
    await history(action);updateStatus(action==='undo'?'已撤销':'已重做');
   }else if(action==='refit-court'&&!draft){
    const next=refitCourt(getFurniture(),house());
    if(next){await persist(next);updateStatus('已整理旧预设位置的家具，可撤销')}
   }else if(action==='refit-kitchen'&&!draft){
    const next=refitKitchen(getFurniture(),house());
    if(!next)throw Error('厨房已经调整过，保留当前布置');
    await persist(next);updateStatus('厨房已对齐，可撤销');
   }else if(action==='refresh-moon'&&!draft){
    const {count,next}=refreshMoonSuite(getFurniture(),house());
    if(!count||!window.confirm('将预设位置的 '+count+' 件原款换为月白，二楼钢琴换成古琴与琴案。保留已改色和自选款式，不消耗材料。继续吗？'))return;
    await persist(next);updateStatus('已换款 '+count+' 件，可整组撤销');
   }else if(action==='whole'&&!draft){
    const current=house(),source=state();
    const {pending,cost}=moonSuite(source.furniture,current);
    const {stocked,next}=arrangeMoonSuite(source,current,inspecting);
    const bill=Object.entries(cost).map(([k,n])=>resourceItems[k].name+' × '+n).join('、');
    if(!inspecting&&bill&&!window.confirm('全屋布置 '+pending.length+' 件，保留原有摆放。'+(bill?'补做消耗'+bill+'。撤销时家具退回仓库，材料不退回。':'全部取自仓库。')+'继续吗？'))return;
    const edits=patch(stocked.furniture,next.furniture);
    await commit(next,[]);
    undo.push(edits);if(undo.length>30)undo.shift();redo=[];
    multi=false;selected.clear();drawer.open=false;updateStatus('全屋精装 · 新增 '+edits.length+' 件，可逐件调整或整套撤销');
   }else if(action==='suite'&&!draft){
    const current=house(),index=Number(id),source=state();
    const [name,items]=villaRooms(current,floor)[index];
    const {cost}=roomBill(source.furniture,items);
    const {stocked,next}=arrangeVillaRoom(source,current,floor,index,inspecting);
    const bill=Object.entries(cost).map(([k,n])=>resourceItems[k].name+' × '+n).join('、');
    if(!inspecting&&bill&&!window.confirm('布置「'+name+'」需要消耗'+bill+'。撤销时家具会回到仓库，材料不会退回。继续吗？'))return;
    const edits=patch(stocked.furniture,next.furniture);
    await commit(next,[]);
    undo.push(edits);if(undo.length>30)undo.shift();redo=[];
    scene.focusFurnishing(current,floor,items);
    multi=false;selected.clear();drawer.open=false;updateStatus(name+' · 已布置 '+items.length+' 件，可逐件调整或撤销');
   }else if(action==='preset'){
    const next=planRoomFurnishing(getFurniture(),house(),currentSlot().level.id,furniturePresets.find(item=>item.id===id));
    await persist(next);
    clearDraft();updateStatus('已应用预设，可以继续调整家具');
   }
  }catch(error){failed=true;updateStatus(error.message)}
  finally{
   busy=false;
   if(mode&&!signal.aborted){controls.forEach(item=>{item.disabled=false});render();if(!failed&&draft?.placement)draftCandidate(draft.placement)}
  }
 },{signal});
 async function toggleFurniture(row,spec){
  if(busy)return;busy=true;
  try{
   const saved=getFurniture(),next={...row,interaction:{...row.interaction,on:!row.interaction.on}};
   await commit({...state(),furniture:{...saved,items:saved.items.map(item=>item.id===row.id?next:item)}},[]);
   onNotice(spec.name+' · '+(next.interaction.on?'已开启':'已关闭'));
  }catch(error){onNotice(error.message)}finally{busy=false}
 }
 async function interact(hit){
  if(busy)return;
  const row=hit.benchId?hit.row:getFurniture().items.find(item=>item.id===hit.row.id);
  if(!hit.benchId&&!row?.placement)return;
  const links=!hit.benchId&&onShared&&Object.hasOwn(furnitureLinks,row.modelId)?furnitureLinks[row.modelId]:[];
  if(!nearFurniture(row.id,links.length?hit.point:null)){onNotice('请靠近家具后互动');return}
  const spec=itemSpec(row),details=scene.furnitureInteractionPoints(row.id);
  if(!details&&!links.length){if(canUseFurniture(spec))await toggleFurniture(row,spec);return}
  closeActions();activeFurniture=row.id;sharedPoint=hit.point;actionPanel.hidden=false;
  actionPanel.append(make('strong',hit.benchId?'水榭 · 美人靠':spec.name));
  const list=make('div');
  function add(title,fn){const b=make('button',title,{type:'button'});b.onclick=()=>{closeActions();fn()};list.append(b)}
  for(const [label,route] of links)add(label,()=>onShared(route));
  for(const name of details?.actions??[])add(name,()=>onLifeAction(row.id,name,details));
  if(details?.spots.some(spot=>spot.bed))add(details.blanket==='open'?'盖上被子':'掀开被子',async()=>{
   if(busy)return;busy=true;
   try{const saved=getFurniture(),blanket=details.blanket==='open'?'closed':'open';
    await commit({...state(),furniture:{...saved,items:saved.items.map(item=>item.id===row.id?{...item,interaction:{...item.interaction,blanket}}:item)}},[]);
    onNotice(blanket==='open'?'已掀开被子':'已盖上被子');
   }catch(error){onNotice(error.message)}finally{busy=false}
  });
  if(spec.switch==='lamp'){
   add(row.interaction.on?'关灯':'开灯',()=>toggleFurniture(row,spec));
   const settings=lampSettings(row.interaction);
   const brightness=make('input',null,{type:'range',min:'0',max:'2',step:'.1',value:String(settings.brightness),'aria-label':'灯光亮度'});
   const temperature=make('input',null,{type:'range',min:'2200',max:'6500',step:'100',value:String(settings.kelvin),'aria-label':'灯光色温'});
   const tint=make('input',null,{type:'color',value:settings.color??'#ffdda7','aria-label':'灯光颜色'});
   const custom=make('input',null,{type:'checkbox'});custom.checked=Boolean(settings.color);
   for(const [label,input] of [['亮度',brightness],['色温',temperature],['自定义颜色',custom],['颜色',tint]]){const l=make('label',label);l.append(input);actionPanel.append(l)}
   add('保存灯光',async()=>{if(busy)return;busy=true;try{
    const saved=getFurniture(),{color,...old}=row.interaction;const interaction={...old,...lampSettings({brightness:Number(brightness.value),kelvin:Number(temperature.value),...(custom.checked?{color:tint.value}:{})})};
    await commit({...state(),furniture:{...saved,items:saved.items.map(item=>item.id===row.id?{...item,interaction}:item)}},[]);onNotice('灯光已保存');
   }catch(error){onNotice(error.message)}finally{busy=false}});
  }else if(canUseFurniture(spec))add(row.interaction.on?'关闭柜门':'打开柜门',()=>toggleFurniture(row,spec));
  if(details?.actions.length)add('结束／起身',()=>{scene.characterStopActivity();onNotice('已结束当前活动')});
  add('关闭',closeActions);actionPanel.append(list);
 }
 canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  contacts.add(event.pointerId);
  if(contacts.size>1){pointer=null;drag=null;scene.setFurnitureDrag(false);return}
  if(scene.isHarvesting||stage.dataset.buildMode&&mode!=='decorate')return;
  pointer={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  if(mode!=='decorate'||busy)return;
  if(draft){
   drag=event.pointerId;scene.setFurnitureDrag(!event.shiftKey);
   if(!event.shiftKey)aim(event.clientX,event.clientY);
   return;
  }
  const hit=scene.pickFurniture(event.clientX,event.clientY,{buildingId:houseId,levelId:currentSlot()?.level.id});
  if(hit&&multi){if(furnitureCatalog[hit.row.modelId]?.placement==='floor'){if(selected.has(hit.row.id))selected.delete(hit.row.id);else selected.add(hit.row.id);render()}return}
  if(hit&&!event.shiftKey){start(hit.row);drag=event.pointerId;scene.setFurnitureDrag(true)}
 },{signal});
 canvas.addEventListener('pointermove',event=>{
  if(pointer?.id!==event.pointerId)return;
  if(Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>7)pointer.moved=true;
  if(drag===event.pointerId&&!event.shiftKey)aim(event.clientX,event.clientY);
 },{signal});
 canvas.addEventListener('pointerup',event=>{
  contacts.delete(event.pointerId);
  if(drag===event.pointerId){drag=null;scene.setFurnitureDrag(false)}
  if(pointer?.id!==event.pointerId)return;
  const moved=pointer.moved;pointer=null;
  if(mode||moved||stage.dataset.buildMode||scene.isHarvesting||stage.classList.contains('beIslandPhotoMode'))return;
  const hit=scene.pickFurniture(event.clientX,event.clientY);
  if(hit){event.stopImmediatePropagation();void interact(hit)}else closeActions()
 },{signal});
 for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,event=>{
  contacts.delete(event.pointerId);
  if(pointer?.id===event.pointerId)pointer=null;
  if(drag===event.pointerId){drag=null;scene.setFurnitureDrag(false)}
 },{signal});
 canvas.addEventListener('keydown',event=>{if(mode&&draft&&event.key==='Escape'){event.preventDefault();clearDraft();updateStatus();render()}},{signal});
 signal.addEventListener('abort',()=>{root.remove();actionPanel.remove()},{once:true});
 return {open,close,get active(){return !!mode}};
}

