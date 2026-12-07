import * as THREE from '../park-vendor/three.module.js';
import {createCamera} from './camera.mjs?v=6';
import {createEnvironment} from './environment.mjs?v=6';
import {terrainGeometry} from './terrain.mjs?v=6';
import {createVegetation} from './vegetation.mjs?v=6';
import {createWater} from './water.mjs?v=6';
import {createWorld} from './world.mjs?v=6';
import {qualityProfiles} from './state.mjs?v=6';
import {addPaint} from './paint.mjs?v=6';
import {createWalkingCamera} from './walk.mjs?v=6';
import {createHarvestEffects} from './harvest-fx.mjs?v=6';
import {createSiteBuildings} from './build-geometry.mjs?v=1';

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
  const built=createSiteBuildings(scene,world);resources.push(built.dispose);
  built.sync(state.buildings);
  world.floorAt=built.floorAt;world.blocksStructure=built.collision;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects=createHarvestEffects(plants,reduced,()=>{renderer.shadowMap.needsUpdate=true});resources.push(effects.dispose);
  scene.add(effects.points);
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),anchor=new THREE.Vector3();
  let harvesting=false,overlay;
  const orbit=createCamera(canvas,world.terrain,reduced,signal,()=>!harvesting);
  const walk=createWalkingCamera(stage,world,signal,()=>!harvesting);
  let camera=orbit,shadowX=Infinity,shadowZ=Infinity;
  let profile=qualityProfiles[state.quality],firstSize=true,dirty=true,lost=false,paused=false,last=0;
  let currentWidth=0,currentHeight=0;
  function resize(){
   const width=stage.clientWidth,height=stage.clientHeight;
   if(!width||!height)return;
   const ratio=Math.min(devicePixelRatio||1,profile.pixelRatio,Math.sqrt(profile.dprPixels/(width*height)));
   renderer.setPixelRatio(ratio);
   renderer.setSize(width,height,false);
   if(width!==currentWidth||height!==currentHeight){
    orbit.resize(width,height,firstSize);
    walk.resize(width,height);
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
   const effectsMoved=effects.update(dt);
   const builtMoved=built.advance(reduced?1:dt);
   if(builtMoved)renderer.shadowMap.needsUpdate=true;
   if(dirty||moved||effectsMoved||builtMoved||!reduced){
    const position=camera.placement();
    plants.update(position,profile);
    if(camera===walk&&profile.shadow&&Math.hypot(shadowX-position.x,shadowZ-position.z)>10){
     shadowX=position.x;shadowZ=position.z;
     renderer.shadowMap.needsUpdate=true;
    }
    environment.update(time.value,world.terrain,profile,reduced);
    renderer.render(scene,camera.camera);
    overlay?.(project);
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
  document.addEventListener('visibilitychange',()=>{if(document.hidden){walk.stop();stop()}else resume()},{signal});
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
  function terrainRay(clientX,clientY){
   if(disposed||lost||paused)return null;
   const bounds=canvas.getBoundingClientRect();
   if(!bounds.width||!bounds.height)return null;
   pointer.set((clientX-bounds.left)/bounds.width*2-1,1-(clientY-bounds.top)/bounds.height*2);
   raycaster.setFromCamera(pointer,camera.camera);
   raycaster.far=camera.camera.far;
   const surface=raycaster.intersectObject(land,false)[0];
   return {surface,bounds};
  }
  function pick(clientX,clientY){
   const hit=terrainRay(clientX,clientY);
   if(!hit)return null;
   const {surface,bounds}=hit;
   if(surface)raycaster.far=Math.min(raycaster.far,surface.distance+.06);
   const object=plants.pick(raycaster,effects.canPick);
   if(object||!surface)return object;
   const {x,z}=surface.point;
   const range=Math.min(.72,surface.distance/bounds.height*9);
   return world.nearby(x,z,range).filter(o=>plants.canPick(o)&&effects.canPick(o)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]??null;
  }
  function ground(clientX,clientY){
   const hit=terrainRay(clientX,clientY);
   if(!hit?.surface)return null;
   const {surface,bounds}=hit;
   const {x,z}=surface.point;
   if(world.terrain.sample(x,z).y<=0)return null;
   return {x,z,radius:THREE.MathUtils.clamp(surface.distance/bounds.height*9,.78,1.43)};
  }
  function project(object,height){
   anchor.set(object.x,object.y+height,object.z).project(camera.camera);
   if(anchor.z<-1||anchor.z>1||Math.abs(anchor.x)>1.04||Math.abs(anchor.y)>1.04)return null;
   return {left:(anchor.x+1)*50,top:(1-anchor.y)*50};
  }
  return {
   world,pick,ground,setQuality,
   setHarvestMode(enabled){harvesting=enabled},
   setOverlay(callback){overlay=callback;dirty=true},
   select(id){plants.select(id);dirty=true},
   previewHouse(plan,layout,pose,valid){
    if(disposed)return;
    built.preview(plan,layout,pose,valid);dirty=true;
   },
   cameraLocation(){return camera.placement()},
   focusConstruction(x,z,distance){orbit.focusPoint(x,z,distance);dirty=true},
   constructionGround(x,y){return terrainRay(x,y)?.surface?.point??null},
   constructionReady(){return !disposed&&!lost},
   apply(state,events,options={}){
    world.setEdits(state.objects);
    built.sync(state.buildings,options.builtId);
    for(const {object} of events)plants.restore(object.id);
    if(events.some(({object,finished})=>object.parent||finished&&object.kind==='tree'))plants.updateDrops();
    effects.play(events,world);
    dirty=true;
   },
   setFirstPerson(value){
    camera=value?walk:orbit;
    orbit.setActive(!value);
    walk.setActive(value);
    environment.setFirstPerson(value);
    water.setFirstPerson(value);
    renderer.shadowMap.needsUpdate=true;
    shadowX=Infinity;shadowZ=Infinity;dirty=true;
   },
   reset(){camera.reset();dirty=true},
   setPaused(value){paused=value;if(value){walk.stop();stop()}else resume()},

  };
 }catch(error){
  dispose();
  throw error;
 }
}
