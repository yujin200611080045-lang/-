import {localPoint} from './island-orientation.mjs?v=3';
import * as THREE from '../park-vendor/three.module.js';
import {createBuildAssets,createHouse} from './build-geometry.mjs?v=19';
import {createDetailBudget} from './build-render-budget.mjs?v=1';
import {orthographicBounds} from './interior-camera.mjs?v=1';
import {describePlan} from './build-plan.mjs?v=8';

function createPreviewRenderer(canvas,preserveDrawingBuffer=false){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer});
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.07;
 const scene=new THREE.Scene();
 scene.background=new THREE.Color('#b5dbe0');
 const hemi=new THREE.HemisphereLight('#eef5e3','#a8a284',1.92);
 const sun=new THREE.DirectionalLight('#fff3dc',2.03);
 sun.position.set(-52,86,-22);scene.add(hemi,sun);
 const camera=new THREE.PerspectiveCamera(39,1,.065,500),ortho=new THREE.OrthographicCamera(-1,1,1,-1,.065,500);
 const assets=createBuildAssets({mobile:matchMedia('(pointer:coarse)').matches});
 const outward=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3();
 let house,focus,corners,view={floor:-1,roof:true,walls:true,cutaway:true,style:'natural',projection:'perspective'};
 function usePlan(plan,description=describePlan(plan)){
  house?.dispose();
  house=createHouse(assets,plan,{description,detailBudget:createDetailBudget({mobile:matchMedia('(pointer:coarse)').matches,preview:true})});
  scene.add(house.root);
  const bounds=new THREE.Box3().setFromObject(house.root);
  if(bounds.isEmpty())bounds.set(new THREE.Vector3(-1,0,-1),new THREE.Vector3(1,1,1));
  focus=bounds.getCenter(new THREE.Vector3());
  corners=[];
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
   corners.push(new THREE.Vector3(x,y,z).sub(focus));
  }
 }
 function render(w,h,ratio,yaw,pitch,magnification=1){
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){
   renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  }
  camera.aspect=w/h;camera.updateProjectionMatrix();
  outward.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  right.set(Math.cos(yaw),0,-Math.sin(yaw));up.crossVectors(outward,right);
  const vertical=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*.86;
  const horizontal=vertical*camera.aspect;
  const fit=Math.max(3,...corners.map(point=>point.dot(outward)+Math.max(Math.abs(point.dot(right))/horizontal,Math.abs(point.dot(up))/vertical)));
  camera.position.copy(focus).addScaledVector(outward,fit*magnification);
  camera.lookAt(focus);
  const near=new Set();
  if(view.floor>=0&&view.cutaway){
   if(Math.abs(outward.x)>.12)near.add(outward.x>0?'east':'west');
   if(Math.abs(outward.z)>.12)near.add(outward.z>0?'south':'north');
  }
  house.setView({...view,near,cut:near.size?'cut':'full'});
  if(view.projection==='orthographic'){Object.assign(ortho,orthographicBounds(fit*magnification,camera.fov,camera.aspect));ortho.position.copy(camera.position);ortho.quaternion.copy(camera.quaternion);ortho.updateProjectionMatrix();renderer.render(scene,ortho)}else renderer.render(scene,camera);
 }
 return {
  usePlan,render,
  setView(options){view={...view,...options}},
  dispose(){house?.dispose();assets.dispose();renderer.dispose();renderer.forceContextLoss()},
 };
}

export function renderBuildingThumbnails(presets,cache,onRender){
 const canvas=document.createElement('canvas');
 const preview=createPreviewRenderer(canvas,true);
 let index=0,frame=0;
 const pending=presets.filter(entry=>!cache.has(entry.id));
 function draw(){
  const item=pending[index++];
  try{
   preview.usePlan(item.plan,item.layout);
   preview.render(320,192,1,.62,.50,.86);
   const image=document.createElement('canvas');
   image.width=canvas.width;image.height=canvas.height;
   image.getContext('2d').drawImage(canvas,0,0);
   cache.set(item.id,image);
   onRender(item.id,image);
  }finally{
   if(index<pending.length)frame=requestAnimationFrame(draw);
   else preview.dispose();
  }
 }
 if(pending.length)frame=requestAnimationFrame(draw);
 else preview.dispose();
 return ()=>{cancelAnimationFrame(frame);if(index<pending.length)preview.dispose()};
}

export function mountBuildingPreview(canvas,plan){
 const controller=new AbortController(),{signal}=controller;
 const preview=createPreviewRenderer(canvas);preview.usePlan(plan);
 const pointers=new Map();
 let yaw=-.70,pitch=.55,magnification=1,request=0;
 function draw(){
  request=0;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const ratio=Math.min(devicePixelRatio||1,1.45,Math.sqrt(650000/(w*h)));
  preview.render(w,h,ratio,yaw,pitch,magnification);
 }
 function queue(){if(!request)request=requestAnimationFrame(draw)}
 function listen(type,fn,options){canvas.addEventListener(type,fn,{...options,signal})}
 function zoom(factor){magnification=THREE.MathUtils.clamp(magnification*factor,.45,2.5)}
 listen('pointerdown',e=>{if(e.button===0){pointers.set(e.pointerId,localPoint(canvas,e.clientX,e.clientY));canvas.setPointerCapture(e.pointerId)}});
 listen('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  const point=localPoint(canvas,e.clientX,e.clientY);
  if(pointers.size===2){
   const extra=[...pointers.entries()].find(([id])=>id!==e.pointerId)[1],a=Math.hypot(old[0]-extra[0],old[1]-extra[1]),b=Math.hypot(point[0]-extra[0],point[1]-extra[1]);
   if(Math.min(a,b)>10)zoom(a/b);
  }else{
   yaw-=(point[0]-old[0])*.008;
   pitch=THREE.MathUtils.clamp(pitch+(point[1]-old[1])*.007,.13,1.49);
  }
  pointers.set(e.pointerId,point);queue();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(type,e=>pointers.delete(e.pointerId));
 listen('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.0015));queue()},{passive:false});
 const observer=new ResizeObserver(queue);observer.observe(canvas);queue();
 return {
  setView(options){preview.setView(options);queue()},
  dispose(){controller.abort();observer.disconnect();cancelAnimationFrame(request);preview.dispose()},
 };
}

