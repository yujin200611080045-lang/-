import {mountIsland} from './scene.mjs?v=7';
import {readIsland} from './state.mjs?v=7';
import {startHarvestUI} from './harvest-ui.mjs?v=7';
import {createBuildingApp} from './build-app.mjs?v=3';
import {attachBuildingInteractions} from './build-interactions.mjs?v=1';

export function startHomestead(stage,{home,save,signal}){
 const dialog=stage.querySelector('dialog'),form=dialog.querySelector('form');
 const settings=stage.querySelector('[data-island-settings]');
 const reset=stage.querySelector('[data-island-reset]');
 const view=stage.querySelector('[data-island-view-switch]');
 const joystick=stage.querySelector('[data-island-walk]');
 const status=stage.querySelector('[data-island-status]');
 const canvas=stage.querySelector('canvas');
 const fields=form.elements,formStatus=form.querySelector('[role="status"]');
 const defaultQuality=matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4?'low':'medium';
 let island=readIsland(home,defaultQuality),world,harvest,building,interactions,saving=false,firstPerson=false;
 function showStatus(message,busy=false){
  status.textContent=message;
  status.hidden=!message;
  reset.disabled=view.disabled=!!message;
  harvest?.setReady(!message);
  if(!busy)stage.removeAttribute('aria-busy');
 }
 fields.roomName.value=home?.name??'';
 fields.note.value=home?.note??'';
 fields.quality.value=island.quality;
 fields.haptics.checked=island.haptics;
 settings.disabled=false;
 settings.onclick=()=>{
  if(saving)return;
  harvest?.clear();interactions?.close();
  formStatus.textContent='';
  dialog.showModal();
  world?.setPaused(true);
 };
 reset.onclick=()=>{harvest?.clear();interactions?.close();world?.reset()};
 for(const type of ['contextmenu','selectstart','dragstart'])canvas.addEventListener(type,event=>event.preventDefault(),{signal});
 view.onclick=()=>{
  if(!world)return;
  firstPerson=!firstPerson;
  interactions?.close();
  harvest?.clear();
  stage.classList.toggle('beHarvFirstPerson',firstPerson);
  world.setFirstPerson(firstPerson);
  view.textContent=firstPerson?'俯视':'第一人称';
  joystick.hidden=!firstPerson;
  reset.title=firstPerson?'回到探索起点':'恢复默认视角';
  reset.setAttribute('aria-label',reset.title);
  canvas.setAttribute('aria-label',firstPerson?'第一人称。左下摇杆移动，拖动画面转头。键盘可用 WASD 和方向键。':'小岛俯视。拖动平移，双指缩放与旋转。也可用方向键、加减键和 Q、E 键。');
  canvas.focus({preventScroll:true});
 };
 form.querySelector('[data-island-cancel]').onclick=()=>dialog.close();
 dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault()},{signal});
 dialog.addEventListener('close',()=>{
  fields.quality.value=island.quality;
  fields.haptics.checked=island.haptics;
  fields.roomName.value=home?.name??'';
  fields.note.value=home?.note??'';
  if(!signal.aborted)world?.setPaused(false);
 },{signal});
 form.onsubmit=async event=>{
  event.preventDefault();
  if(saving)return;
  saving=true;
  const controls=[...form.querySelectorAll('button,input,textarea,select')];
  const next={
   name:fields.roomName.value.trim(),
   note:fields.note.value.trim(),
   island:{...island,quality:fields.quality.value,haptics:fields.haptics.checked},
  };
  controls.forEach(control=>{control.disabled=true});
  try{
   await save(next);
   home=next;
   island=next.island;
   if(!signal.aborted){
    world?.setQuality(island.quality);
    dialog.close();
   }
  }catch(error){formStatus.textContent='保存失败：'+error.message}
  finally{
   saving=false;
   controls.forEach(control=>{control.disabled=false});
  }
 };
 async function commitIsland(next,events,options){
  if(saving)throw new Error('正在保存，请稍候');
  saving=true;
  try{
   const updated={...home,island:next};
   await save(updated);
   home=updated;island=next;
   if(!signal.aborted)world.apply(next,events,options);
  }finally{saving=false}
 }
 try{
  world=mountIsland(stage,island,signal,showStatus);
  building=createBuildingApp(stage,{scene:world,state:()=>island,commit:commitIsland,signal,enterOverview:()=>{
   const location=world.cameraLocation();
   if(firstPerson)view.onclick();
   return location;
  }});
  interactions=attachBuildingInteractions(stage,{scene:world,building,state:()=>island,commit:commitIsland,signal,firstPerson:()=>firstPerson,
   approach:target=>{if(!firstPerson)view.onclick();world.walkTo(target)},
  });
  harvest=startHarvestUI(stage,{scene:world,state:()=>island,commit:commitIsland,signal,openBuild:()=>building.open()});
  canvas.style.visibility='visible';
  showStatus('');
 }catch(error){
  showStatus(error.message);
  console.error(error);
 }
}
