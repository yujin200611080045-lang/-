import * as THREE from './park-vendor/three.module.js';
import {createPetResources} from './homestead/pet-resources.mjs?v=2';

// The same local animated assets as Homestead. Rendering is limited to a
// visible preview; hiding or leaving the page releases the animation loop.
export function mountModelPreview(root,row,{onReady=()=>{}}={}){
 const controller=new AbortController(),{signal}=controller;
 root.innerHTML='<canvas aria-label="实时宠物预览，拖动查看不同角度" tabindex="0"></canvas><div class="bePetModelMotions"></div><small role="status">载入本地模型…</small>';
 const canvas=root.querySelector('canvas'),status=root.querySelector('small'),buttons=root.querySelector('.bePetModelMotions');
 let renderer,assets,rig,scene,camera,raf=0,disposed=false,visible=true,ready=false,previous=0,angle=.65,state='idle',pointer=null,drawnSize='';
 let viewport,attachment;
 const add=(el,name,fn,opts={})=>el.addEventListener(name,fn,{...opts,signal});
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;previous=0}
 function dispose(){
  if(disposed)return;disposed=true;stop();controller.abort();viewport?.disconnect();attachment?.disconnect();
  assets?.dispose();renderer?.dispose();renderer?.forceContextLoss();
 }
 function canDraw(){return !disposed&&ready&&root.isConnected&&visible&&!document.hidden}
 function wake(){if(canDraw()&&!raf)raf=requestAnimationFrame(draw)}
 function draw(time){
  raf=0;
  if(!canDraw())return;
  if(previous&&time-previous<48){wake();return}
  const dt=previous?Math.min(.1,(time-previous)/1000):0;previous=time;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w&&h){
   const size=w+'x'+h;
   if(size!==drawnSize){
    drawnSize=size;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25,Math.sqrt(320000/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
   }
   const {x,y,z}=rig.extent,extent=Math.max(x,y,z),distance=extent*2.35/Math.min(1,camera.aspect+.12);
   camera.position.set(Math.sin(angle)*distance,y*.8+distance*.16,Math.cos(angle)*distance);
   camera.lookAt(0,y*.48,0);
   rig.animate({dt,state,speed:state==='walk'?.55:state==='run'?1.1:0,preview:true});
   renderer.render(scene,camera);
  }
  wake();
 }
 try{
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power'});
  renderer.setClearColor(0x000000,0);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(32,1,.025,30);
  const key=new THREE.DirectionalLight(0xffeedc,2.4);key.position.set(-3,6,3);
  const fill=new THREE.DirectionalLight(0xdcedff,1.05);fill.position.set(4,3,-4);
  scene.add(new THREE.HemisphereLight(0xfff0dd,0x847f88,2.25),key,fill);
  assets=createPetResources();rig=assets.load(row);rig.setDistance(0);scene.add(rig.root);
  const labels={idle:'待机',walk:'行走',run:'奔跑',rest:'休息',eat:'吃东西',drink:'喝水',greet:'亲近',sit:'坐下'};
  void rig.ready.then(ok=>{
   if(disposed||!root.isConnected){dispose();return}
   if(!ok){status.textContent='本地模型载入失败。';onReady(false);dispose();return}
   rig.root.scale.setScalar(row.growthScale??1);
   // Fixed framing across ages retains visible growth instead of zooming in.
   status.textContent='';ready=true;onReady(true);
   for(const [id,label] of Object.entries(labels)){
    if(!rig.motions.includes(id))continue;
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.setAttribute('aria-pressed',String(id==='idle'));buttons.append(button);
    add(button,'click',()=>{state=id;for(const b of buttons.children)b.setAttribute('aria-pressed',String(b===button));wake()});
   }
   wake();
  });
  if(typeof IntersectionObserver==='function'){
   viewport=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)wake();else stop()});viewport.observe(canvas);
  }
  attachment=new MutationObserver(()=>{if(!root.isConnected)dispose()});
  attachment.observe(document.body,{childList:true,subtree:true});
  add(document,'visibilitychange',()=>{if(document.hidden)stop();else wake()});
  add(canvas,'pointerdown',e=>{pointer={id:e.pointerId,x:e.clientX};canvas.setPointerCapture(e.pointerId)});
  add(canvas,'pointermove',e=>{if(pointer?.id!==e.pointerId)return;angle-=(e.clientX-pointer.x)*.015;pointer.x=e.clientX});
  for(const n of ['pointerup','pointercancel','lostpointercapture'])add(canvas,n,()=>{pointer=null});
  add(canvas,'keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();angle+=e.key==='ArrowLeft'?.25:-.25});
  add(canvas,'webglcontextlost',e=>{e.preventDefault();status.textContent='3D 预览已暂停，重新进入可重试。';onReady(false);dispose()});
 }catch{
  status.textContent='这台设备暂时无法显示 3D 模型。';onReady(false);dispose();
 }
 return dispose;
}
