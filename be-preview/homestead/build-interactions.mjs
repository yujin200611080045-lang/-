import {planEstateDoor} from './tingyu-estate-lifecycle.mjs?v=2';
import {announce} from './build-app.mjs?v=93';

export function attachBuildingInteractions(stage,{scene,state,commit,building,signal,firstPerson,approach,decorate}){
 const canvas=stage.querySelector('canvas');
 let subject=null,mode='',busy=false,press=null,floor=0,cut='cut';
 const contacts=new Set();
 const panel=document.createElement('section');
 panel.className='beHouseActions';panel.hidden=true;
 panel.setAttribute('aria-label','房屋交互');
 const cameraControl=document.createElement('details');
 cameraControl.className='beHouseCamera';
 cameraControl.innerHTML='<summary aria-label="镜头角度">镜头角度</summary><label>俯仰 <input type="range" min="6" max="84" value="56" aria-label="镜头俯仰角"></label>';
 stage.append(cameraControl,panel);
 function close(){
  press=null;subject=null;mode='';panel.hidden=true;cameraControl.open=false;
  delete stage.dataset.inHouse;
  if(!signal.aborted){scene.exitInterior();scene.restoreEstateView?.();}
 }
 function showEstate(estate){
  subject=estate;floor=0;mode='estate';panel.hidden=false;
  panel.innerHTML='<strong>听雨 · 水院</strong><div><button type="button" data-estate-first>一楼剖视</button><button type="button" data-estate-second>二楼剖视</button><button type="button" data-house-decorate>装修</button><button type="button" data-estate-entry>前往院门</button></div><button type="button" aria-label="关闭" data-house-close>×</button>';
 }
 async function toggleEstate(hit){
  if(busy||!hit.key)return;
  const current=state(),e=current.estates?.find(r=>r.id===hit.estate.id);if(!e)return;
  if(!scene.estateInteraction(e.id,hit.key)){announce(stage,'先让开门扇再操作');return;}
  busy=true;try{await commit(planEstateDoor(current,e.id,hit.key,!e.doors?.[hit.key]),[]);}catch(error){if(!signal.aborted)announce(stage,error.message);}finally{busy=false;}
 }
 function showHouse(house){
  subject=house;mode='menu';panel.hidden=false;
  panel.innerHTML='<strong></strong><div><button type="button" data-house-inside>室内观察</button><button type="button" data-house-decorate>装修</button><button type="button" data-house-entry>走到门口</button><button type="button" data-house-move>移动建筑</button></div><button type="button" aria-label="关闭房屋菜单" data-house-close>×</button>';
  panel.querySelector('strong').textContent=house.plan.name;
  panel.querySelector('[data-house-entry]').disabled=!scene.entry(house.id);
 }
 function interior(){
  mode='inside';floor=0;cut='cut';stage.dataset.inHouse='true';
  cameraControl.querySelector('input').value='50';
  panel.innerHTML='<div><label>楼层 <select data-house-floor></select></label>'+
   '<label>墙体 <select data-house-cut><option value="cut">隐藏遮挡墙</option><option value="half">半高墙</option><option value="full">完整墙</option></select></label></div>'+
   '<button type="button" data-house-decorate>装修</button><button type="button" data-house-close>退出室内</button>';
  const levels=panel.querySelector('[data-house-floor]');
  const basement=subject.plan.levels[0]?.id==='modern-canopy-villa-floor-b1';
  subject.plan.levels.forEach((level,i)=>levels.add(new Option(basement&&!i?'地下 1 楼':(i+(basement?0:1))+' 楼'+(level.attic?' · 阁楼':''),i)));
  scene.enterInterior(subject,floor,cut);
 }
 async function toggle(hit){
  if(busy||!hit.key)return;
  const latest=state();
  const house=latest.buildings.find(item=>item.id===hit.building.id);
  if(!house)return;
  const result=scene.interaction(house,hit.key);
  if(!result)return;
  if(result.blocked){announce(stage,'先让开门扇再操作');return}
  const openings={...house[result.field]};
  if(openings[hit.key])delete openings[hit.key];else openings[hit.key]=true;
  const next={...house,[result.field]:openings};
  busy=true;
  try{
   await commit({...latest,buildings:latest.buildings.map(item=>item.id===house.id?next:item)},[]);
   if(subject?.id===house.id)subject=next;
  }catch(error){if(!signal.aborted)announce(stage,error.message)}
  finally{busy=false}
 }
 function listen(target,type,handler){target.addEventListener(type,handler,{signal})}
 listen(cameraControl,'input',event=>scene.setTilt(event.target.valueAsNumber*Math.PI/180));
 listen(panel,'click',event=>{
  const target=event.target.closest('button'),house=subject;
  if(!target||!house)return;
  if(target.hasAttribute('data-house-close'))close();
  else if(target.hasAttribute('data-estate-first'))scene.observeEstate(house.id,floor=0);
  else if(target.hasAttribute('data-estate-second'))scene.observeEstate(house.id,floor=1);
  else if(target.hasAttribute('data-estate-entry')){const entry=scene.entry(house.id);if(entry){close();approach(entry);}}
  else if(target.hasAttribute('data-house-inside'))interior();
  else if(target.hasAttribute('data-house-decorate')){const selected=mode==='inside'||mode==='estate'?floor:0;close();decorate(house,selected)}
  else if(target.hasAttribute('data-house-entry')){
   const entry=scene.entry(house.id);
   if(entry){close();approach(entry)}
  }else if(target.hasAttribute('data-house-move')){close();building.move(house)}
 });
 listen(panel,'change',event=>{
  if(mode!=='inside')return;
  if(event.target.hasAttribute('data-house-floor'))floor=Number(event.target.value);
  if(event.target.hasAttribute('data-house-cut'))cut=event.target.value;
  scene.enterInterior(subject,floor,cut);
 });
 listen(canvas,'pointerdown',event=>{
  if(event.button!==0)return;
  contacts.add(event.pointerId);
  if(contacts.size>1){press=null;return}
  if(!stage.dataset.buildMode&&!scene.isHarvesting)press={id:event.pointerId,x:event.clientX,y:event.clientY};
 });
 listen(canvas,'pointermove',event=>{
  if(press?.id===event.pointerId&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>7)press=null;
 });
 listen(canvas,'pointerup',event=>{
  contacts.delete(event.pointerId);
  if(press?.id!==event.pointerId)return;
  press=null;
  if(stage.dataset.buildMode||scene.isHarvesting||stage.classList.contains('beIslandPhotoMode'))return;
  const hit=scene.pickBuilding(event.clientX,event.clientY);
  if(hit?.estate){if(hit.key)void toggleEstate(hit);else if(!firstPerson())showEstate(hit.estate);return;}
  if(hit?.key)void toggle(hit);
  else if(!firstPerson()&&mode!=='inside'){
   if(hit)showHouse(hit.building);
   else if(mode==='menu')close();
  }
 });
 for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,event=>{
  contacts.delete(event.pointerId);
  if(press?.id===event.pointerId)press=null;
 });
 listen(window,'blur',()=>{contacts.clear();press=null});
 listen(stage,'click',event=>{
  if(event.target.closest('[data-tab]')&&mode)close();
 });
 signal.addEventListener('abort',()=>{panel.remove();cameraControl.remove()},{once:true});
 return {close};
}

