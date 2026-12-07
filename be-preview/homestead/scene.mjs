import * as THREE from '../park-vendor/three.module.js';
import {createCamera} from './camera.mjs?v=7';
import {createEnvironment} from './environment.mjs?v=6';
import {terrainGeometry} from './terrain.mjs?v=6';
import {createVegetation} from './vegetation.mjs?v=7';
import {createWater} from './water.mjs?v=6';
import {createWorld} from './world.mjs?v=7';
import {qualityProfiles} from './state.mjs?v=8';
import {addPaint} from './paint.mjs?v=6';
import {createWalkingCamera} from './walk.mjs?v=8';
import {createHarvestEffects} from './harvest-fx.mjs?v=7';
import {createSiteBuildings} from './build-geometry.mjs?v=3';
import {coveredPlants} from './build-site.mjs?v=2';
import {blocksDoor,doorOpenAngle,houseBounds} from './build-space.mjs?v=2';
import {describePlan} from './build-plan.mjs?v=3';
import {localPoint,worldPoint} from './build-transform.mjs?v=1';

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
  let buildings=state.buildings;
  world.setCover(coveredPlants(world,buildings));
  const time={value:0};
  const water=createWater(world,elevations,time);resources.push(water.dispose);
  const plants=createVegetation(world,time);resources.push(plants.dispose);
  const environment=createEnvironment(scene,state.seed);resources.push(environment.dispose);
  scene.add(land,water.root,plants.root);
  const built=createSiteBuildings(scene,world);resources.push(built.dispose);
  built.sync(state.buildings);
  world.structureFloors=built.floors;world.blocksStructure=built.collision;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects=createHarvestEffects(plants,reduced,()=>{renderer.shadowMap.needsUpdate=true});resources.push(effects.dispose);
  scene.add(effects.points);
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),anchor=new THREE.Vector3();
  let harvesting=false,overlay,interior,siteTwist;
  const orbit=createCamera(canvas,world.terrain,reduced,signal,()=>!harvesting,delta=>siteTwist?.(delta));
  const walk=createWalkingCamera(stage,world,signal,()=>!harvesting,state.walk);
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
   const elapsed=last?Math.max(0,(now-last)/1000):0;
   const dt=Math.min(.05,elapsed);
   last=now;
   if(!reduced)time.value+=dt;
   const moved=camera.update(camera===walk?Math.min(.25,elapsed):dt);
   const effectsMoved=effects.update(dt);
   const viewChanged=interior&&built.cutaway(interior.id,interior.floor,interior.cut,orbit.camera.position);
   const builtMoved=built.advance(reduced?1:dt);
   if(builtMoved)renderer.shadowMap.needsUpdate=true;
   if(dirty||moved||viewChanged||effectsMoved||builtMoved||!reduced){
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
   const house=built.pick(raycaster);
   if(house)raycaster.far=Math.min(raycaster.far,house.distance);
   const object=plants.pick(raycaster,effects.canPick);
   if(house&&!object)return null;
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
   setWalkSettings(value,resetFov){walk.setSettings(value,resetFov);dirty=true},
   stopWalking(){walk.stop()},
   pickBuilding(x,y){
    const hit=terrainRay(x,y);
    if(!hit)return null;
    if(hit.surface)raycaster.far=Math.min(raycaster.far,hit.surface.distance+.06);
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.4);
    return built.pick(raycaster);
   },
   setSiteTwist(callback){siteTwist=callback},
   setMovingBuilding(id){built.setMoving(id);dirty=true},
   get isHarvesting(){return harvesting},
   setTilt(value){orbit.tilt(value);dirty=true},
   enterInterior(building,floor,cut){
    const layout=describePlan(building.plan),{center,radius}=houseBounds(layout),[x,z]=worldPoint(building,...center);
    const keepZoom=interior?.id===building.id;
    orbit.focusInterior(x,building.y+layout.levels[floor].y+.92,z,Math.max(5.5,radius*.86/(Math.tan(39*Math.PI/360)*Math.min(1,orbit.camera.aspect))),keepZoom);
    interior={id:building.id,floor,cut};dirty=true;
   },
   exitInterior(){
    if(!interior)return;
    interior=null;built.cutaway(null,0,'full',orbit.camera.position);orbit.exitInterior();dirty=true;
   },
   entry(id){return built.entry(id)},
   walkTo(target){walk.reset(target);walk.update(1);dirty=true},
   interaction(building,key){
    const opening=built.opening(building.id,key);
    if(!opening)return null;
    if(camera===walk&&opening.kind==='door'){
     const player=walk.placement(),slot=building.plan.levels[opening.levelIndex];
     const base=building.y+opening.floor;
     const [x,z]=localPoint(building,player.x,player.z);
     if(player.feet<base+slot.height&&player.feet+1.65>base){
      for(let i=0;i<=9;i++)if(blocksDoor(opening.edge,slot.height,doorOpenAngle*i/9,x,z,.18))return {blocked:true};
     }
    }
    return {field:opening.kind==='door'?'doors':'windows'};
   },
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
    const changed=state.buildings!==buildings&&(
     state.buildings.length!==buildings.length||state.buildings.some(next=>{
      const old=buildings.find(item=>item.id===next.id);
      return !old||old.plan!==next.plan||old.x!==next.x||old.z!==next.z||old.y!==next.y||old.angle!==next.angle;
     })
    );
    buildings=state.buildings;
    const updates=changed?world.setCover(coveredPlants(world,buildings)):new Set();
    for(const {object} of events)updates.add(object.id);
    for(const id of updates)plants.restore(id);
    if([...updates].some(id=>world.objects.get(id)?.parent)||events.some(({object,finished})=>finished&&object.kind==='tree'))plants.updateDrops();
    if(changed)walk.revalidate();
    if(!options.landClear)effects.play(events,world);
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
