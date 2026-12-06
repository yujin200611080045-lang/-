import * as THREE from '../park-vendor/three.module.js';
import {createCamera} from './camera.mjs?v=2';
import {createEnvironment} from './environment.mjs?v=2';
import {terrainGeometry} from './terrain.mjs?v=2';
import {createVegetation} from './vegetation.mjs?v=2';
import {createWater} from './water.mjs?v=2';
import {createWorld} from './world.mjs?v=2';
import {qualityProfiles} from './state.mjs?v=2';
import {addPaint} from './paint.mjs?v=2';

export function mountIsland(stage,state,signal,onStatus){
 const canvas=stage.querySelector('canvas');
 let renderer;
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'default',alpha:false});
 }catch{
  throw new Error('无法启用实时 3D，请确认浏览器支持 WebGL 后再试。');
 }
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.07;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const resources=[];
 let observer,frame=0,disposed=false;
 function stop(){cancelAnimationFrame(frame);frame=0}
 function dispose(){
  if(disposed)return;
  disposed=true;stop();observer?.disconnect();
  for(const release of resources.reverse())release();
  renderer.dispose();
  renderer.forceContextLoss();
 }
 signal.addEventListener('abort',dispose,{once:true});
 try{
  const world=createWorld(state),scene=new THREE.Scene();
  const {mesh,elevations}=terrainGeometry(THREE,world.terrain,world.shade);
  const landMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  landMaterial.onBeforeCompile=shader=>addPaint(shader,.18);
  const land=new THREE.Mesh(mesh,landMaterial);
  land.receiveShadow=true;
  resources.push(()=>{mesh.dispose();landMaterial.dispose()});
  const time={value:0};
  const water=createWater(world,elevations,time);resources.push(water.dispose);
  const plants=createVegetation(world,time);resources.push(plants.dispose);
  const environment=createEnvironment(scene,state.seed);resources.push(environment.dispose);
  scene.add(land,water.root,plants.root);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const camera=createCamera(canvas,world.terrain,reduced,signal);
  let profile=qualityProfiles[state.quality],firstSize=true,dirty=true,lost=false,paused=false,last=0;
  let currentWidth=0,currentHeight=0;
  function resize(){
   const width=stage.clientWidth,height=stage.clientHeight;
   if(!width||!height)return;
   const ratio=Math.min(devicePixelRatio||1,profile.pixelRatio,Math.sqrt(profile.dprPixels/(width*height)));
   renderer.setPixelRatio(ratio);
   renderer.setSize(width,height,false);
   if(width!==currentWidth||height!==currentHeight){
    camera.resize(width,height,firstSize);
    currentWidth=width;currentHeight=height;firstSize=false;
   }
   dirty=true;
  }
  function setQuality(quality){
   profile=qualityProfiles[quality];
   environment.setProfile(profile,renderer);
   resize();
  }
  function render(now){
   frame=0;
   if(disposed||lost||paused||document.hidden)return;
   const dt=last?Math.min(.05,(now-last)/1000):0;
   last=now;
   if(!reduced)time.value+=dt;
   const moved=camera.update(dt);
   if(dirty||moved||!reduced){
    plants.update(camera.placement(),profile);
    environment.update(time.value,world.terrain,profile,reduced);
    renderer.render(scene,camera.camera);
    dirty=false;
   }
   frame=requestAnimationFrame(render);
  }
  function resume(){
   if(frame||disposed||lost||paused||document.hidden)return;
   last=0;
   frame=requestAnimationFrame(render);
  }
  canvas.addEventListener('webglcontextlost',event=>{
   event.preventDefault();lost=true;stop();onStatus('3D 画面已暂停，正在等待浏览器恢复。',true);
  },{signal});
  canvas.addEventListener('webglcontextrestored',()=>{
   lost=false;dirty=true;renderer.shadowMap.needsUpdate=true;onStatus('');resume();
  },{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else resume()},{signal});
  window.addEventListener('pagehide',event=>{
   if(event.persisted)stop();
   else dispose();
  },{signal});
  window.addEventListener('pageshow',resume,{signal});
  observer=new ResizeObserver(resize);
  observer.observe(stage);
  setQuality(state.quality);
  camera.update(1);
  render(performance.now());
  return {
   setQuality,
   reset(){camera.reset();dirty=true},
   setPaused(value){paused=value;if(value)stop();else resume()},
  };
 }catch(error){
  dispose();
  throw error;
 }
}
