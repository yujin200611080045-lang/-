import {mountIsland} from './scene.mjs?v=2';
import {readIsland} from './state.mjs?v=2';

export function startHomestead(stage,{home,save,signal}){
 const dialog=stage.querySelector('dialog'),form=dialog.querySelector('form');
 const settings=stage.querySelector('[data-island-settings]');
 const reset=stage.querySelector('[data-island-reset]');
 const status=stage.querySelector('[data-island-status]');
 const canvas=stage.querySelector('canvas');
 const fields=form.elements,formStatus=form.querySelector('[role="status"]');
 const defaultQuality=matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4?'low':'medium';
 let island=readIsland(home,defaultQuality),world,saving=false;
 function showStatus(message,busy=false){
  status.textContent=message;
  status.hidden=!message;
  reset.disabled=!!message;
  if(!busy)stage.removeAttribute('aria-busy');
 }
 fields.roomName.value=home?.name??'';
 fields.note.value=home?.note??'';
 fields.quality.value=island.quality;
 settings.disabled=false;
 settings.onclick=()=>{
  formStatus.textContent='';
  dialog.showModal();
  world?.setPaused(true);
 };
 reset.onclick=()=>world?.reset();
 form.querySelector('[data-island-cancel]').onclick=()=>dialog.close();
 dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault()},{signal});
 dialog.addEventListener('close',()=>{
  fields.quality.value=island.quality;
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
   island:{...island,quality:fields.quality.value},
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
 try{
  world=mountIsland(stage,island,signal,showStatus);
  canvas.style.visibility='visible';
  showStatus('');
 }catch(error){
  showStatus(error.message);
  console.error(error);
 }
}
