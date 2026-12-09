import {localPoint} from './island-orientation.mjs?v=1';
import {createFrameLoop} from './frame-loop.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {petAppearance,petBreeds} from './pet-breeds.mjs?v=2';
import {dogModelIds,modelKey} from './animal-models.mjs?v=1';
import {createPetResources} from './pet-resources.mjs?v=2';

function previewCanvas(canvas,signal){
 const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'low-power'});
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.03;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.025,45),models=createPetResources();
 scene.background=new THREE.Color('#e7dfce');
 const sky=new THREE.HemisphereLight('#fff0d9','#927f71',2.3);
 const key=new THREE.DirectionalLight('#ffe9cd',2.42);key.position.set(-3,6,3);
 const edge=new THREE.DirectionalLight('#e1efe6',1.17);edge.position.set(4,2,-4);
 scene.add(sky,key,edge);
 const plane=new THREE.PlaneGeometry(18,18),floorMaterial=new THREE.MeshStandardMaterial({color:'#decdb1',roughness:.94});
 const floor=new THREE.Mesh(plane,floorMaterial);floor.rotation.x=-Math.PI/2;floor.position.y=-.014;scene.add(floor);
 const pointers=new Map();
 let yaw=.70,tilt=.28,zoom=1,face=false,pet=null,state='idle',last=0,width=0,height=0;
 const loop=createFrameLoop(draw,()=>pointers.size?30:24);
 const limit=(n,min,max)=>Math.max(min,Math.min(n,max));
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||w===width&&h===height)return;
  width=w;height=h;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,mobile?1.15:1.55,Math.sqrt(510000/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 function draw(now){
  resize();
  const dt=last?Math.min(.055,(now-last)/1000):.04;last=now;
  if(width&&height){
   if(pet){
    const {x,y,z}=pet.extent;
    const diameter=Math.max(x,y,z);
    const radius=diameter*(face?1.21:2.16)*zoom/Math.min(1,camera.aspect+.14);
    const lookY=y*(face?.78:.49),lookZ=face?z*.25:0;
    camera.position.set(Math.sin(yaw)*Math.cos(tilt)*radius,lookY+Math.sin(tilt)*radius,lookZ+Math.cos(yaw)*Math.cos(tilt)*radius);
    camera.lookAt(0,lookY,lookZ);
    pet.animate({dt,speed:state==='walk'?.55:state==='run'?1.1:0,state,preview:true});
   }
   renderer.render(scene,camera);
  }
 }
 function listen(type,fn,options={}){canvas.addEventListener(type,fn,{...options,signal})}
 listen('pointerdown',event=>{
  if(event.button!==0)return;
  pointers.set(event.pointerId,localPoint(canvas,event.clientX,event.clientY));canvas.setPointerCapture(event.pointerId);
 });
 listen('pointermove',event=>{
  const old=pointers.get(event.pointerId);
  if(!old)return;
  const next=localPoint(canvas,event.clientX,event.clientY);pointers.set(event.pointerId,next);
  if(pointers.size===2){
   const other=[...pointers].find(([id])=>id!==event.pointerId)[1];
   const a=Math.hypot(other[0]-old[0],other[1]-old[1]),b=Math.hypot(other[0]-next[0],other[1]-next[1]);
   if(Math.min(a,b)>9)zoom=limit(zoom*a/b,.67,1.8);
   return;
  }
  yaw-=(next[0]-old[0])*.011;tilt=limit(tilt+(next[1]-old[1])*.008,-.16,1.20);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(type,event=>pointers.delete(event.pointerId));
 listen('contextmenu',event=>event.preventDefault());
 listen('wheel',event=>{event.preventDefault();zoom=limit(zoom*Math.exp(event.deltaY*.0014),.67,1.8)},{passive:false});
 listen('keydown',event=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','Home'].includes(event.key))return;
  event.preventDefault();
  if(event.key==='ArrowLeft')yaw+=.23;
  if(event.key==='ArrowRight')yaw-=.23;
  if(event.key==='ArrowUp')tilt=limit(tilt+.15,-.16,1.2);
  if(event.key==='ArrowDown')tilt=limit(tilt-.15,-.16,1.2);
  if(event.key==='+'||event.key==='=')zoom=limit(zoom*.87,.67,1.8);
  if(event.key==='-')zoom=limit(zoom*1.15,.67,1.8);
  if(event.key==='Home'){yaw=.70;tilt=.28;zoom=1}
 });
 function visibility(){
  if(document.hidden)loop.stop();
  else if(loop.start())last=0;
 }
 document.addEventListener('visibilitychange',visibility,{signal});
 visibility();
 return {
  load(row){pet?.dispose();pet=models.load(row);pet.setDistance(0);scene.add(pet.root);return pet},
  pose(next){state=next;canvas.dataset.pose=next},
  face(close){face=close;zoom=1;if(close){yaw=.26;tilt=.10}else{yaw=.70;tilt=.28}},
  dispose(){
   loop.stop();pet?.dispose();models.dispose();plane.dispose();floorMaterial.dispose();
   renderer.dispose();renderer.forceContextLoss();
  },
 };
}
export function openPetPreview(stage,{row,signal,apply,setWorldPaused,confirmLabel=apply?'保存外观':'关闭预览'}){
 const local=new AbortController();
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel bePetPreview';
 dialog.setAttribute('aria-label','动物模型预览');
 dialog.innerHTML='<header><h2>动物外观</h2><button type="button" data-dismiss aria-label="关闭外观预览">×</button></header>'+
  '<div class="bePetPortrait"><canvas tabindex="0" aria-label="实时 3D 宠物，拖动旋转，双指或滚轮缩放"></canvas></div>'+
  '<div class="bePetTools"><div class="bePetPoses" aria-label="预览动作">'+
  '<button type="button" data-pose="idle">待机</button><button type="button" data-pose="walk">行走</button><button type="button" data-pose="run">奔跑</button><button type="button" data-pose="rest">休息</button></div>'+
  '<button type="button" data-face aria-pressed="false">查看面部</button></div>'+
  '<div class="bePetFields" data-look-fields><label>品种<select data-breed></select></label><label>毛色<select data-coat></select></label></div>'+
  '<p role="status" data-note></p><button type="button" data-apply class="bePetApply"></button>';
 const q=selector=>dialog.querySelector(selector);
 const stageCanvas=q('canvas');
 const configs=petBreeds[row.kind];
 let look=petAppearance(row.kind,row.appearance,row.color),preview,working=false,closeFace=false,request=0;
 const label=q('[data-apply]'),note=q('[data-note]'),breed=q('[data-breed]'),coat=q('[data-coat]');
 const motionButtons=[...dialog.querySelectorAll('[data-pose]')];
 label.textContent=confirmLabel;
 label.disabled=Boolean(apply);
 q('[data-look-fields]').hidden=!configs;
 coat.disabled=true;
 if(configs){
  const options=row.kind==='dog'?dogModelIds:['quaternius'];
  if(!row.appearance&&look)look={breed:options[0],coat:0};
  if(look&&!options.includes(look.breed))breed.add(new Option(configs[look.breed].name+'（存档）',look.breed,false,true));
  for(const id of options)breed.add(new Option(row.kind==='cat'?'Quaternius 猫咪':configs[id].name,id,false,id===look.breed));
  coat.add(new Option('资源原始毛色','0'));
 }
 async function redraw(){
  if(!preview)return;
  const ticket=++request;
  for(const button of motionButtons)button.disabled=true;
  label.disabled=Boolean(apply);
  note.textContent='正在载入 3D 模型…';
  stageCanvas.dataset.modelStatus='loading';
  const rig=preview.load({...row,appearance:look});
  const ready=await rig.ready;
  if(local.signal.aborted||ticket!==request)return;
  stageCanvas.dataset.modelStatus=ready?'ready':'error';
  if(!ready){
   note.textContent='无法载入本地 3D 模型。请关闭后重试。';
   return;
  }
  stageCanvas.dataset.animalModel=rig.key;
  const usesAlternate=row.kind==='dog'&&look?.breed!==modelKey({...row,appearance:look});
  note.textContent=usesAlternate?'这个品种的专属模型待补齐。当前展示柴犬，存档品种依然保留。'
   :row.kind==='cat'&&look?.breed!=='quaternius'?'当前展示通用猫咪模型，存档品种依然保留。':'';
  for(const button of motionButtons)button.disabled=!rig.motions.includes(button.dataset.pose);
  label.disabled=false;
  pose('idle');
 }
 function pose(state){
  for(const button of dialog.querySelectorAll('[data-pose]'))button.setAttribute('aria-pressed',String(button.dataset.pose===state));
  preview?.pose(state);
 }
 function dispose(){
  if(local.signal.aborted)return;
  local.abort();preview?.dispose();dialog.remove();
  if(!signal.aborted)setWorldPaused?.(false);
 }
 stage.append(dialog);dialog.showModal();
 setWorldPaused?.(true);
 try{preview=previewCanvas(stageCanvas,local.signal)}
 catch{q('[data-note]').textContent='这台设备暂时无法打开实时 3D 预览。'}
 void redraw();pose('idle');
 dialog.addEventListener('close',dispose,{signal:local.signal,once:true});
 signal.addEventListener('abort',dispose,{signal:local.signal,once:true});
 dialog.addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(!button||working)return;
  if(button.hasAttribute('data-dismiss'))dialog.close();
  if(button.dataset.pose)pose(button.dataset.pose);
  if(button.hasAttribute('data-face')){
   closeFace=!closeFace;preview?.face(closeFace);
   button.setAttribute('aria-pressed',String(closeFace));button.textContent=closeFace?'回到全身':'查看面部';
  }
  if(button.hasAttribute('data-apply')){
   if(!apply){dialog.close();return}
   working=true;label.disabled=breed.disabled=true;
   try{await apply(look);if(!local.signal.aborted)dialog.close()}
   catch(error){if(!local.signal.aborted)q('[data-note]').textContent=error.message}
   finally{working=false;label.disabled=breed.disabled=false}
  }
 },{signal:local.signal});
 dialog.addEventListener('change',event=>{
  if(event.target.matches('[data-breed]')){
   if(look?.breed!==event.target.value)look={breed:event.target.value,coat:0};
   void redraw();
  }
 },{signal:local.signal});
 dialog.addEventListener('cancel',event=>{if(working)event.preventDefault()},{signal:local.signal});
 return {dispose};
}
