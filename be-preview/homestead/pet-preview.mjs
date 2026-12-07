import * as THREE from '../park-vendor/three.module.js';
import {petAppearance,petBreeds} from './pet-breeds.mjs?v=1';
import {createPetResources} from './pet-resources.mjs?v=1';

function previewCanvas(canvas,signal){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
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
 let yaw=.70,tilt=.28,zoom=1,focus=true,pet=null,state='idle',frame=0,last=0,time=0,width=0,height=0;
 const limit=(n,min,max)=>Math.max(min,Math.min(n,max));
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||w===width&&h===height)return;
  width=w;height=h;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.55,Math.sqrt(510000/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 function draw(now){
  resize();
  const dt=last?Math.min(.055,(now-last)/1000):.04;last=now;time+=dt;
  if(width&&height&&pet){
   const type=pet.profile,radius=(focus?2.57:1.31)*(type.size/.73)*zoom/Math.min(1,camera.aspect+.17);
   const lookY=(focus?.54:type.head[0]-.010)*type.size;
   const z=focus?-.034:type.head[1]*type.size;
   camera.position.set(Math.sin(yaw)*Math.cos(tilt)*radius,lookY+Math.sin(tilt)*radius,z+Math.cos(yaw)*Math.cos(tilt)*radius);
   camera.lookAt(0,lookY,z);
   pet.animate({dt,time,phase:time*9.8,speed:state==='walk'?.56:0,state});
   renderer.render(scene,camera);
  }
  frame=requestAnimationFrame(draw);
 }
 function listen(type,fn,options={}){canvas.addEventListener(type,fn,{...options,signal})}
 listen('pointerdown',event=>{
  if(event.button!==0)return;
  pointers.set(event.pointerId,[event.clientX,event.clientY]);canvas.setPointerCapture(event.pointerId);
 });
 listen('pointermove',event=>{
  const old=pointers.get(event.pointerId);
  if(!old)return;
  const next=[event.clientX,event.clientY];pointers.set(event.pointerId,next);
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
 frame=requestAnimationFrame(draw);
 return {
  load(row){pet?.dispose();pet=null;pet=models.load(row);pet.setDistance(0);scene.add(pet.root);time=0},
  pose(next){state=next;canvas.dataset.pose=next},
  face(close){focus=!close;zoom=1;if(close){yaw=.26;tilt=.10}else{yaw=.70;tilt=.28}},
  dispose(){
   cancelAnimationFrame(frame);pet?.dispose();models.dispose();plane.dispose();floorMaterial.dispose();
   renderer.dispose();renderer.forceContextLoss();
  },
 };
}
export function openPetPreview(stage,{row,signal,apply,confirmLabel='保存外观'}){
 const local=new AbortController();
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel bePetPreview';
 dialog.setAttribute('aria-label',row.kind==='cat'?'猫咪外观':'狗狗外观');
 dialog.innerHTML='<header><h2>宠物外观</h2><button type="button" data-dismiss aria-label="关闭外观预览">×</button></header>'+
  '<div class="bePetPortrait"><canvas tabindex="0" aria-label="实时 3D 宠物，拖动旋转，双指或滚轮缩放"></canvas></div>'+
  '<div class="bePetTools"><div class="bePetPoses" aria-label="预览动作">'+
  '<button type="button" data-pose="idle">待机</button><button type="button" data-pose="walk">行走</button><button type="button" data-pose="sit">坐下</button></div>'+
  '<button type="button" data-face aria-pressed="false">查看面部</button></div>'+
  '<div class="bePetFields"><label>品种<select data-breed></select></label><label>毛色<select data-coat></select></label></div>'+
  '<p role="status" data-note></p><button type="button" data-apply class="bePetApply"></button>';
 const q=selector=>dialog.querySelector(selector);
 const stageCanvas=q('canvas');
 const configs=petBreeds[row.kind];
 let look=petAppearance(row.kind,row.appearance,row.color),preview,working=false,closeFace=false;
 const label=q('[data-apply]');label.textContent=confirmLabel;
 for(const [id,type] of Object.entries(configs))q('[data-breed]').add(new Option(type.name,id,false,id===look.breed));
 function redraw(variants=false){
  const coats=q('[data-coat]');
  if(variants)coats.replaceChildren(...configs[look.breed].coats.map((coat,i)=>new Option(coat.name,i,false,i===look.coat)));
  try{preview?.load({...row,appearance:look});if(preview)q('[data-note]').textContent=''}
  catch{q('[data-note]').textContent='暂时无法渲染此模型'}
 }
 function pose(state){
  for(const button of dialog.querySelectorAll('[data-pose]'))button.setAttribute('aria-pressed',String(button.dataset.pose===state));
  preview?.pose(state);
 }
 function dispose(){
  if(local.signal.aborted)return;
  local.abort();preview?.dispose();dialog.remove();
 }
 stage.append(dialog);dialog.showModal();
 try{preview=previewCanvas(stageCanvas,local.signal)}
 catch{q('[data-note]').textContent='这台设备暂时无法打开实时 3D 预览，仍可选择外观。'}
 redraw(true);pose('idle');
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
   working=true;label.disabled=true;q('[data-breed]').disabled=q('[data-coat]').disabled=true;
   try{await apply(look);if(!local.signal.aborted)dialog.close()}
   catch(error){if(!local.signal.aborted)q('[data-note]').textContent=error.message}
   finally{working=false;label.disabled=false;q('[data-breed]').disabled=q('[data-coat]').disabled=false}
  }
 },{signal:local.signal});
 dialog.addEventListener('change',event=>{
  if(event.target.matches('[data-breed]')){
   look={breed:event.target.value,coat:0};redraw(true);
  }else if(event.target.matches('[data-coat]')){
   look={...look,coat:Number(event.target.value)};redraw();
  }
 },{signal:local.signal});
 dialog.addEventListener('cancel',event=>{if(working)event.preventDefault()},{signal:local.signal});
 return {dispose};
}
