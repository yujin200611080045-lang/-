import {redeem} from './gold.mjs?v=2';
import {petBreeds} from './pet-breeds.mjs?v=2';
import {openPetPreview} from './pet-preview.mjs?v=6';
import {outdoorOffers} from './outdoor-market.mjs?v=2';
import {animalMood,giveAnimal,species,supplyTrough,useAnimal} from './animals-state.mjs?v=36';
import {walkingContact} from './walk-contact.mjs?v=2';
import {crops} from './farm-catalog.mjs?v=2';
import {cropStage,rekeyFarm,testSupplies,tileKey,workFarm} from './farm-state.mjs?v=26';
import {outdoorCatalog,outdoorCategories} from './outdoor-catalog.mjs?v=5';
import {commitOutdoor,landUse,outdoorCost,outdoorCollision,outdoorOf,outdoorReport,sampleLine,separation,tilledSize,transformOutdoor} from './outdoor-site.mjs?v=12';
import {fenceRegions,insideRegion} from './outdoor-regions.mjs?v=6';
import {items,spendMaterials} from './harvest.mjs?v=14';
import {makeId} from './build-plan.mjs?v=5';
import {announce} from './build-app.mjs?v=118';

const pathKinds=new Set(['road','fence','farm']);
const at=(p,size)=>({x:Math.floor(p.x/size)*size+size/2,z:Math.floor(p.z/size)*size+size/2});
export function attachOutdoor(stage,{scene,state,commit,signal,openMarket,returnToBuild,onOutdoorActivity=()=>false,enterOverview}){
 const canvas=stage.querySelector('canvas');
 const panel=document.createElement('section');
 panel.className='beBuildPlacement beOutdoorPanel';panel.hidden=true;
 stage.append(panel);
 let category,mode='',draft=null,menuRow=null,segment=-1,moving=false,pan=false,busy=false,stroke=null,pinched=false,raf=0,history=[];
 const pointers=new Set();
 let farmPoint=null,animalId=null,adoptionLook=null;
 const previewAnimal=options=>openPetPreview(stage,{...options,signal,setWorldPaused:scene.setPaused});
 const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal});
 const q=key=>panel.querySelector('[data-'+key+']');
 const rows=()=>outdoorOf(state()).objects;
 function release(){
  mode='';draft=null;menuRow=null;animalId=null;stroke=null;pinched=false;pointers.clear();history=[];
  panel.hidden=true;cancelAnimationFrame(raf);raf=0;
  if(stage.dataset.buildMode==='outdoor')delete stage.dataset.buildMode;
  if(!signal.aborted){scene.previewOutdoor();scene.setHarvestMode(false)}
 }
 function show(next){
  if(!next)return release();
  category=next;
  enterOverview();scene.setPaused(false);scene.setHarvestMode(false);
  stage.dataset.buildMode='outdoor';mode='menu';panel.hidden=false;
  panel.innerHTML='<div class="beBuildSiteTop"><strong></strong><button type="button" data-exit>返回建造</button></div>'+
   '<label>设施 <select data-facility></select></label><div class="beOutdoorActions">'+
   '<button type="button" data-design>开始放置</button><button type="button" data-select>选择已有设施</button>'+
   '<button type="button" data-regions>圈地</button>'+
   (['farm','ranch'].includes(next)?'<button type="button" data-test-kit>' +(openMarket?'金币商店':'领取测试种子与饲料')+'</button>':'')+
   (next==='ranch'?'<button type="button" data-adoption>放养动物</button>':'')+'</div><div data-outdoor-extra></div><p data-message role="status"></p>';
  panel.querySelector('strong').textContent=outdoorCategories[next];
  const options=Object.entries(outdoorCatalog).filter(([,entry])=>entry.category===category);
  for(const [id,entry] of options)q('facility').add(new Option(entry.name,id));
 }
 function edit(kind,existing=null){
  const entry=outdoorCatalog[kind];
  category=entry.category;mode='design';moving=Boolean(existing);menuRow=existing;pan=false;history=[];
  scene.setHarvestMode(true);
  draft=existing?structuredClone(existing):{kind,points:[],angle:0,width:1.4,arch:kind==='archbridge'?.65:kind==='stonebridge'?.42:.20,gates:[],open:[]};
  const path=pathKinds.has(category);
  panel.innerHTML='<div class="beBuildSiteTop"><strong></strong><button type="button" data-cancel>取消</button></div>'+
   '<p data-hint></p><div class="beOutdoorInputs">'+
   (['road','bridge'].includes(category)?'<label>宽度 <input type="number" data-width min=".65" max="3" step=".05" aria-label="设施宽度"> 米</label>':'')+
   (category==='bridge'?'<label>拱高 <input type="number" data-arch min="0" max="1.1" step=".05" aria-label="桥梁拱高"> 米</label>':'')+
   ((!path||moving)?'<label>朝向 <input type="number" data-angle min="0" max="360" step="any" aria-label="设施朝向">°</label>':'')+
   '</div><p data-message role="status"></p><p data-bill></p><div class="beOutdoorActions">'+
   '<button type="button" data-cam aria-pressed="false">移动镜头</button><button type="button" data-undo>撤销</button>'+
   (category==='fence'&&!moving&&kind!=='gate'?'<button type="button" data-close-ring>闭合围栏</button>':'')+
   '<button type="button" data-confirm>确认建造</button></div>';
  panel.querySelector('strong').textContent=(moving?'移动／调整 ':'')+entry.name;
  q('hint').textContent=moving?'点地面移动，或输入角度。':category==='bridge'?'依次点两岸。双指平移和缩放镜头。':kind==='gate'?'沿空缺的围栏边拖出一扇门。':path?'在地面拖动绘制。双指可移动镜头。':'点地面放置，输入角度旋转。';
  if(q('width'))q('width').value=draft.width;
  if(q('arch'))q('arch').value=draft.arch;
  if(q('angle'))q('angle').value=(draft.angle*180/Math.PI).toFixed(1);
  queue();
 }
 function queue(){
  if(raf)return;
  raf=requestAnimationFrame(()=>{raf=0;refresh()});
 }
 function refresh(){
  if(!draft||mode!=='design')return;
  const report=outdoorReport(scene.world,state(),draft,menuRow?.id);
  const cost=moving?{}:outdoorCost(draft),inventory=state().inventory;
  const missing=Object.entries(cost).some(([id,qty])=>(inventory[id]??0)<qty);
  scene.previewOutdoor(draft,!report.error);
  q('message').textContent=report.error||(missing?'材料不足':report.clear.length?'确认时清理 '+report.clear.length+' 株小植被':'可以放置');
  q('bill').textContent=moving?'移动不消耗建筑材料':Object.entries(cost).map(([id,qty])=>items[id].name+' '+qty+' / '+(inventory[id]??0)).join(' · ');
  q('confirm').textContent=moving?'确认移动':report.clear.length?'清理并建造':'确认建造';
  q('confirm').disabled=Boolean(report.error)||missing||busy||stroke!==null;
  q('undo').disabled=!history.length||busy;
 }
 function snapEnd(point){
  let nearest=point,best=.60;
  for(const row of rows()){
   if(outdoorCatalog[row.kind].category!==category)continue;
   for(const candidate of [row.points[0],row.points.at(-1)]){
    const d=separation(candidate,point);
    if(d<best){nearest=candidate;best=d}
   }
  }
  return {...nearest};
 }
 function ground(e){return scene.constructionGround(e.clientX,e.clientY)}
 function record(point,start=false){
  if(!point)return;
  const taken={x:point.x,z:point.z},entry=outdoorCatalog[draft.kind];
  if(moving){draft=transformOutdoor(draft,taken,draft.angle);return queue()}
  if(entry.size){draft={...draft,points:[taken]};return queue()}
  if(category==='bridge'){
   if(start)draft={...draft,points:draft.points.length===1?[...draft.points,taken]:[taken]};
   return queue();
  }
  if(category==='farm'){
   const latest=stroke.last??taken;
   const points=new Map(draft.points.map(p=>[p.x+':'+p.z,p]));
   for(const p of sampleLine(latest,taken,.31)){
    const tile=at(p,tilledSize);
    if(points.size<120)points.set(tile.x+':'+tile.z,tile);
   }
   stroke.last=taken;draft={...draft,points:[...points.values()]};return queue();
  }
  if(draft.kind==='gate'){
   const point=snapEnd(taken);
   draft={...draft,points:start?[point]:[draft.points[0]??point,point]};return queue();
  }
  const prev=draft.points.at(-1),spacing=category==='fence'?.95:.46;
  if(!prev||separation(prev,taken)>spacing){
   const p=start||!prev?snapEnd(taken):taken;
   if(draft.points.length<125)draft={...draft,points:[...draft.points,p]};
   queue();
  }
 }
 function inspect(row,index=-1){
  menuRow=row;segment=index;mode='inspect';panel.hidden=false;
  const entry=outdoorCatalog[row.kind],fence=entry.category==='fence',road=entry.category==='road';
  const gated=segment>=0&&(row.kind==='gate'||row.gates.includes(segment));
  panel.innerHTML='<div class="beBuildSiteTop"><strong></strong><button type="button" data-inspect-back>关闭</button></div>'+
   '<div class="beOutdoorActions"><button type="button" data-move>移动／转向</button><button type="button" data-demolish>拆除</button>'+
   ((road||fence)&&index>=0?'<button type="button" data-sever>删除这一段</button>':'')+
   (fence&&index>=0?gated?'<button type="button" data-toggle>开关栅栏门</button>':'<button type="button" data-gate>此段加装门</button>':'')+
   (['feeder','drinker'].includes(row.kind)?'<button type="button" data-supply>批量补充'+(row.kind==='feeder'?'饲料':'饮水')+'</button>':'')+
   (road?'<select data-replace aria-label="道路材质"></select><button type="button" data-repaint>更换材质</button>':'')+
   '</div><p data-message role="status"></p>';
  panel.querySelector('strong').textContent=entry.name;
  if(road)for(const [id,style] of Object.entries(outdoorCatalog)){
   if(style.category==='road')q('replace').add(new Option(style.name,id,false,id===row.kind));
  }
 }
 function farmPanel(row,point){
  menuRow=row;mode='farm';panel.hidden=false;
  farmPoint=point?row.points.reduce((best,p)=>separation(p,point)<separation(best,point)?p:best,row.points[0]):null;
  const plants=state().outdoor.farm.plants,selected=farmPoint&&plants[tileKey(farmPoint)];
  const stage=selected?cropStage(selected):-1;
  panel.innerHTML='<div class="beBuildSiteTop"><strong>农田</strong><button type="button" data-inspect-back>关闭</button></div>'+
   '<p data-message role="status"></p><label>种子 <select data-seed></select></label>'+
   '<label><input type="checkbox" data-all>整块农田</label><div class="beOutdoorActions">'+
   '<button type="button" data-crop="sow">播种</button><button type="button" data-crop="water">浇水</button>'+
   '<button type="button" data-crop="compost">施肥</button><button type="button" data-crop="harvest">收获</button>'+
   '<button type="button" data-inspect-farm>管理土地</button></div>';
  q('message').textContent=selected?crops[selected.crop].name+' · '+['嫩芽','长叶','挂果','已成熟'][stage]:'选择空地播种，或勾选整块农田。';
  const inventory=state().inventory,test=state().outdoor.farm.test;
  for(const [id,crop] of Object.entries(crops)){
   const key='seed:'+id,qty=(inventory[key]??0)+(test[key]??0);
   q('seed').add(new Option(crop.name+' · '+qty,id));
  }
  q('all').checked=!farmPoint;
 }
 function animalPanel(id){
  const animal=state().outdoor.animals.find(a=>a.id===id);
  if(!animal)return;
  animalId=id;mode='animal';panel.hidden=false;
  const type=species[animal.kind],care=animalMood(animal);
  panel.innerHTML='<div class="beBuildSiteTop"><strong></strong><button type="button" data-inspect-back>关闭</button></div>'+
   '<p data-message role="status"></p><label>名字 <input data-animal-name maxlength="18"></label>'+
   '<div class="beOutdoorActions"><button type="button" data-animal="name">改名</button>'+
   '<button type="button" data-animal="pet">抚摸</button><button type="button" data-animal="feed">喂食</button><button type="button" data-animal="water">补水</button>'+
   (type.product?'<button type="button" data-animal="collect">收集'+items[type.product].name+'</button>':'')+
   '<button type="button" data-appearance>外观</button>'+
   (type.pet?'<button type="button" data-animal="call">呼唤</button><button type="button" data-animal="follow">'+(animal.follow?'停止跟随':'跟随')+'</button>':'')+'</div>';
  panel.querySelector('strong').textContent=animal.name;
  q('animal-name').value=animal.name;
  q('message').textContent=animal.breed+' · '+(care.young?'幼年':'成年')+' · 心情 '+care.mood+' · 饱食 '+Math.round(care.hunger)+' · 水分 '+Math.round(care.water)+(type.product?(care.hunger<45?' · 需要喂食':care.water<45?' · 需要补水':care.young?' · 成年后可收集':''):'');
  const gain=panel.querySelector('[data-animal="collect"]');
  if(gain)gain.disabled=!care.ready;
 }
 function adoption(){
  adoptionLook=null;
  const root=q('outdoor-extra');
  root.innerHTML='<p>'+(openMarket?'牲畜需先购买，猫狗可直接领养':'预览领养')+'</p><label>动物 <select data-species></select></label>'+
   '<label>牧场 <select data-pen></select></label><button type="button" data-preview-adoption>预览外观</button><button type="button" data-adopt>领养到岛上</button>';
  for(const {id} of outdoorOffers.filter(offer=>offer.kind==='animal'))q('species').add(new Option(species[id].name+(openMarket&&!species[id].pet?' · 待放养 '+(state().reservedAnimals?.[id]??0):''),id));
  const marked=outdoorOf(state()).regions;
  q('pen').add(new Option('请选择封闭牧场',''));
  for(const pen of fenceRegions(rows()).filter(p=>marked[p.id]==='pasture'))q('pen').add(new Option(pen.area.toFixed(1)+' 平方米牧场',pen.id));
 }
 function spawnNear(pen){
  const world=scene.world,base=pen?.center??scene.cameraLocation();
  const taken=state().outdoor.animals;
  for(let i=0;i<130;i++){
   const a=i*2.399,d=Math.sqrt(i)*.40,x=base.x+Math.sin(a)*d,z=base.z+Math.cos(a)*d;
   if(pen&&!insideRegion(pen.points,x,z)||taken.some(o=>Math.hypot(x-o.x,z-o.z)<.55))continue;
   const land=world.terrain.sample(x,z);
   if(land.wet<.12||land.shore<.35)continue;
   const contact=walkingContact(world,x,z,land.y);
   if(contact)return {x,z,y:contact.feet};
  }
  throw Error('没有足够的可站立空间');
 }
 function regionList(){
  const root=q('outdoor-extra');
  root.replaceChildren();
  const pens=fenceRegions(rows());
  if(!pens.length){root.textContent='把围栏画成闭合形状，并关上栅栏门。';return}
  for(const pen of pens){
   const label=document.createElement('label');
   label.textContent=pen.area.toFixed(1)+' 平方米 · 建议 '+pen.capacity+' 只 ';
   const select=document.createElement('select');select.dataset.region=pen.id;
   for(const [id,name] of Object.entries(landUse))select.add(new Option(name,id,false,id===(outdoorOf(state()).regions[pen.id]??'yard')));
   label.append(select);root.append(label);
  }
 }
 function putObjects(mutator,cost={}){
  const current=state(),outdoor=outdoorOf(current);
  return commit({...current,inventory:spendMaterials(current.inventory,cost),outdoor:{...outdoor,objects:mutator(outdoor.objects)}},[],{landClear:true});
 }
 function closeInspection(){
  if(stage.dataset.buildMode==='outdoor')show(category||'garden');else release();
 }
 listen(panel,'click',async event=>{
  const button=event.target.closest('button');
  if(!button||busy)return;
  if(button.hasAttribute('data-exit')){release();returnToBuild();return}
  if(button.hasAttribute('data-cancel')){scene.previewOutdoor();show(category);draft=null;return}
  if(button.hasAttribute('data-design'))return edit(q('facility').value);
  if(button.hasAttribute('data-regions'))return regionList();
  if(button.hasAttribute('data-select')){mode='select';q('message').textContent='点岛上的道路、桥、围栏或设施。';return}
  if(button.hasAttribute('data-inspect-back'))return closeInspection();
  if(button.hasAttribute('data-life-action')){const id=menuRow?.id,details=scene.furnitureInteractionPoints(id),name=button.dataset.lifeAction;release();if(details)await onOutdoorActivity(id,name,details);return}
  if(button.hasAttribute('data-life-stop')){scene.characterStopActivity();release();return}
  if(button.hasAttribute('data-appearance')){
   const row=state().outdoor.animals.find(animal=>animal.id===animalId);
   if(!row)return;
   if(!species[row.kind].pet)return previewAnimal({row});
   return previewAnimal({row,apply:async look=>{
    await commit(useAnimal(state(),row.id,'appearance',look),[]);
    animalPanel(row.id);
   }});
  }
  if(button.hasAttribute('data-preview-adoption')){
   const kind=q('species').value;
   if(!species[kind].pet)return previewAnimal({row:{kind}});
   const appearance=adoptionLook?.kind===kind?adoptionLook.look:null;
   return previewAnimal({row:{kind,appearance},confirmLabel:'选用此外观',apply:look=>{
    adoptionLook={kind,look};
    q('message').textContent='已选择 '+petBreeds[kind][look.breed].name;
   }});
  }
  if(button.hasAttribute('data-inspect-farm'))return inspect(menuRow);
  if(button.hasAttribute('data-cam')){
   pan=!pan;button.setAttribute('aria-pressed',String(pan));scene.setHarvestMode(!pan);return;
  }
  if(button.hasAttribute('data-undo')){
   if(history.length)draft=history.pop();
   return queue();
  }
  if(button.hasAttribute('data-close-ring')&&draft?.points.length>2){
   history.push(structuredClone(draft));draft.points.push({...draft.points[0]});return queue();
  }
  if(button.hasAttribute('data-move')){
   if(stage.dataset.buildMode!=='outdoor'){enterOverview();stage.dataset.buildMode='outdoor'}
   return edit(menuRow.kind,menuRow);
  }
  busy=true;
  try{
   if(button.hasAttribute('data-adoption')){busy=false;adoption();return}
   if(button.hasAttribute('data-adopt')){
    const kind=q('species').value;
    const pen=species[kind].pet?null:fenceRegions(rows()).find(p=>p.id===q('pen').value);
    const look=adoptionLook?.kind===kind?adoptionLook.look:null;
    const s=state();
    const next=giveAnimal(openMarket&&!species[kind].pet?redeem(s,kind):s,kind,pen,spawnNear(pen),Date.now(),look);
    await commit(next,[]);
    adoption();
    q('message').textContent=species[kind].name+' 已来到岛上';
   }else if(button.dataset.animal){
    const action=button.dataset.animal;
    const selected=state().outdoor.animals.find(row=>row.id===animalId);
    if(!selected)throw Error('找不到这只动物');
    if(action==='call'){scene.callAnimal(animalId);announce(stage,'它会在第一人称时向你靠近');return}
    await commit(useAnimal(state(),selected.id,action,action==='follow'?!selected.follow:q('animal-name').value),[]);
    if(action==='pet')scene.characterWorkGesture?.('抚摸宠物',selected);
    animalPanel(selected.id);
    if(action==='collect')announce(stage,'已收入背包');
   }else if(button.hasAttribute('data-supply')){
    await commit(supplyTrough(state(),menuRow),[]);
    q('message').textContent='附近动物已补充'+(menuRow.kind==='feeder'?'饲料':'饮水');
   }else if(button.hasAttribute('data-test-kit')){
    if(openMarket){openMarket('农牧',()=>{if(q('species'))adoption()});return}
    await commit(testSupplies(state()),[]);
    q('message').textContent='已领取测试种子和饲料。它们单独存放。';
   }else if(button.dataset.crop){
    const all=q('all').checked,crop=q('seed').value;
    const result=workFarm(state(),{rowId:menuRow.id,point:all?null:farmPoint,action:button.dataset.crop,crop});
    await commit(result.state,[]);
    scene.characterWorkGesture?.(({water:'浇水',sow:'种植',harvest:'拾取'})[button.dataset.crop]??'拾取',farmPoint??menuRow.points[0]);
    farmPanel(menuRow,farmPoint);
    q('all').checked=all;q('seed').value=crop;
    q('message').textContent=button.dataset.crop==='harvest'?'已收获 '+Object.entries(result.gain).map(([id,n])=>crops[id].name+' +'+n).join(' · '):'已处理 '+result.count+' 格';
   }else if(button.hasAttribute('data-confirm')){
    const result=commitOutdoor(scene.world,state(),draft,{replace:moving?menuRow.id:'',bill:!moving});
    await commit(result.state,result.events,{landClear:true});
    release();announce(stage,moving?'设施已移动':'建造完成');
   }else if(button.hasAttribute('data-toggle')){
    const latest=rows().find(row=>row.id===menuRow.id);
    const next={...latest,open:latest.open.includes(segment)?latest.open.filter(i=>i!==segment):[...latest.open,segment]};
    const player=scene.cameraLocation();
    if(player.firstPerson&&latest.open.includes(segment)&&outdoorCollision(scene.world,[next],player.x,player.z,player.feet))throw Error('请先让开栅栏门');
    await putObjects(list=>list.map(row=>row.id===next.id?next:row));
    inspect(next,segment);
   }else if(button.hasAttribute('data-gate')){
    if(separation(menuRow.points[segment],menuRow.points[segment+1])<.78)throw Error('这段太短，请选较长的一段');
    const next={...menuRow,gates:[...menuRow.gates,segment]};
    await putObjects(list=>list.map(row=>row.id===next.id?next:row),{plank:2,branch:1});
    inspect(next,segment);
   }else if(button.hasAttribute('data-sever')){
    const remains=[{points:menuRow.points.slice(0,segment+1),offset:0},{points:menuRow.points.slice(segment+1),offset:segment+1}]
     .filter(part=>part.points.length>=2).map(({points,offset},index)=>({...menuRow,id:index?makeId():menuRow.id,points,
      gates:menuRow.gates.map(i=>i-offset).filter(i=>i>=0&&i<points.length-1),open:menuRow.open.map(i=>i-offset).filter(i=>i>=0&&i<points.length-1)}));
    await putObjects(list=>list.flatMap(row=>row.id===menuRow.id?remains:[row]));closeInspection();
   }else if(button.hasAttribute('data-demolish')){
    if(button.dataset.pending!=='yes'){button.dataset.pending='yes';button.textContent='确认拆除';return}
    if(menuRow.kind==='soil'){
     const current=state(),outdoor=current.outdoor;
     await commit({...current,outdoor:{...outdoor,farm:rekeyFarm(outdoor.farm,menuRow),objects:outdoor.objects.filter(row=>row.id!==menuRow.id)}},[]);
    }else await putObjects(list=>list.filter(row=>row.id!==menuRow.id));
    closeInspection();
   }else if(button.hasAttribute('data-repaint')&&q('replace').value!==menuRow.kind){
    const points=menuRow.points;
    const partial=segment>=0&&points.length>2;
    const next={...menuRow,kind:q('replace').value,points:partial?points.slice(segment,segment+2):points};
    const adjacent=partial?[points.slice(0,segment+1),points.slice(segment+1)].filter(p=>p.length>1)
     .map(points=>({...menuRow,id:makeId(),points})):[];
    await putObjects(list=>list.flatMap(row=>row.id===next.id?[next,...adjacent]:[row]),outdoorCost(next));inspect(next,partial?0:segment);
   }
  }catch(error){if(q('message'))q('message').textContent=error.message}
  finally{busy=false}
 });
 listen(panel,'change',async event=>{
  const field=event.target;
  if(field.matches('[data-species]')){
   adoptionLook=null;
   const pet=species[field.value].pet;
   q('pen').disabled=Boolean(pet);
   return;
  }
  if(field.dataset.region&&!busy){
   const current=state(),outdoor=outdoorOf(current);
   try{await commit({...current,outdoor:{...outdoor,regions:{...outdoor.regions,[field.dataset.region]:field.value}}},[])}
   catch(error){q('message').textContent=error.message}
   return;
  }
  if(!draft||mode!=='design'||!Number.isFinite(field.valueAsNumber))return;
  history.push(structuredClone(draft));
  if(field.hasAttribute('data-angle')){
   const angle=field.valueAsNumber*Math.PI/180;
   draft=draft.points.length?transformOutdoor(draft,draft.points[0],angle):{...draft,angle};
  }else if(field.hasAttribute('data-width'))draft={...draft,width:Math.min(3,Math.max(.65,field.valueAsNumber))};
  else if(field.hasAttribute('data-arch'))draft={...draft,arch:Math.min(1.1,Math.max(0,field.valueAsNumber))};
  queue();
 });
 listen(canvas,'pointerdown',event=>{
  if(event.button!==0||busy)return;
  pointers.add(event.pointerId);
  if(pointers.size>1){
   pinched=true;
   if(stroke?.base)draft=stroke.base;
   stroke=null;queue();return;
  }
  if(pinched)return;
  if(mode==='design'&&!pan){
   const base=structuredClone(draft);
   stroke={id:event.pointerId,base,x:event.clientX,y:event.clientY};
   if(!moving&&pathKinds.has(category))record(ground(event),true);
   canvas.setPointerCapture(event.pointerId);
  }else if(mode==='select'||mode==='farm'||mode==='animal'||!mode&&!stage.dataset.buildMode&&!scene.isHarvesting){
   stroke={id:event.pointerId,x:event.clientX,y:event.clientY};
  }
 });
 listen(canvas,'pointermove',event=>{
  if(stroke?.id!==event.pointerId||pinched||mode!=='design'||pan)return;
  if(moving||pathKinds.has(category))record(ground(event));
 });
 function end(event,complete){
  pointers.delete(event.pointerId);
  if(!pointers.size)pinched=false;
  if(stroke?.id!==event.pointerId)return;
  const current=stroke;
  if(mode==='design'&&current.base){
   if(complete){
    record(ground(event),!pathKinds.has(category));
    if(category==='fence'||category==='road'){
     const last=draft.points.at(-1);
     if(last)draft.points[draft.points.length-1]=snapEnd(last);
    }
    if(draft.points.length!==current.base.points.length||JSON.stringify(draft)!==JSON.stringify(current.base))history.push(current.base);
   }else draft=current.base;
   stroke=null;queue();return;
  }
  stroke=null;
  if(!complete||Math.hypot(current.x-event.clientX,current.y-event.clientY)>8)return;
  if(mode!=='select'){
   const animal=scene.pickAnimal(event.clientX,event.clientY);
   if(animal)return animalPanel(animal.id);
  }
  const hit=scene.pickOutdoor(event.clientX,event.clientY);
  if(!hit?.row)return;
  if(hit.row.kind==='soil')return farmPanel(hit.row,hit.point);
  if(!mode&&!stage.dataset.buildMode){
   const details=scene.furnitureInteractionPoints(hit.row.id);
   if(details?.outdoor){menuRow=hit.row;mode='life';panel.hidden=false;panel.innerHTML='<div class="beBuildSiteTop"><strong></strong><button type="button" data-inspect-back>关闭</button></div><div class="beOutdoorActions" data-activities></div>';panel.querySelector('strong').textContent=outdoorCatalog[hit.row.kind].name;
    for(const name of [...details.actions,'结束活动']){const b=document.createElement('button');b.type='button';b.textContent=name;if(name==='结束活动')b.setAttribute('data-life-stop','');else b.dataset.lifeAction=name;q('activities').append(b)}return}
  }
  if(mode==='select'||outdoorCatalog[hit.row.kind].category==='fence'&&(hit.row.kind==='gate'||hit.row.gates.includes(hit.segment))){
   inspect(hit.row,hit.segment);
  }
 }
 listen(canvas,'pointerup',event=>end(event,true));
 for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,event=>end(event,false));
 signal.addEventListener('abort',()=>{release();panel.remove()},{once:true});
 return {open(category,kind){show(category);if(kind&&outdoorCatalog[kind]?.category===category)edit(kind)},close:release};
}

