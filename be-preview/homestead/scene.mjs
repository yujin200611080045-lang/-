import {createCharacter3D} from './character-3d.mjs?v=6';
import {createFrameLoop} from './frame-loop.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {createCamera} from './camera.mjs?v=7';
import {createEnvironment} from './environment.mjs?v=8';
import {terrainGeometry,extent,segments} from './terrain.mjs?v=6';
import {createNatureVegetation} from './nature.mjs?v=3';
import {createWildlife} from './wildlife.mjs?v=3';
import {createAmbience} from './ambience.mjs';
import {createWater} from './water.mjs?v=6';
import {createWorld} from './world.mjs?v=9';
import {qualityProfiles} from './state.mjs?v=21';
import {addPaint} from './paint.mjs?v=6';
import {createWalkingCamera} from './walk.mjs?v=10';
import {createHarvestEffects} from './harvest-fx.mjs?v=7';
import {createSiteBuildings} from './build-geometry.mjs?v=6';
import {coveredPlants} from './build-site.mjs?v=5';
import {blocksDoor,doorOpenAngle,doorTarget,houseBounds} from './build-space.mjs?v=7';
import {cellKey,cellPoint,cellSize,describePlan} from './build-plan.mjs?v=4';
import {localPoint,rotateXZ,poseAngle,worldPoint} from './build-transform.mjs?v=1';

import {createFurnitureView} from './furniture-view.mjs?v=3';
import {furnitureCollider,furnitureLayout,furnitureOf,furnitureSpots} from './furniture-state.mjs?v=3';
import {createAnimals} from './animals-view.mjs?v=4';
import {createOutdoorView} from './outdoor-view.mjs?v=3';
import {outdoorBoxes,outdoorCollision,outdoorContact,outdoorOf} from './outdoor-site.mjs?v=4';
import {intersectVolumes,objectsInVolumes} from './build-space.mjs?v=7';

export function mountIsland(stage,state,signal,onStatus){
 const canvas=stage.querySelector('canvas');
 const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 let renderer;
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'low-power',alpha:false});
 }catch{
  throw new Error('无法启用实时 3D，请确认浏览器支持 WebGL 后再试。');
 }
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.07;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const resources=[];
 let observer,loop,disposed=false;
 function stop(){loop?.stop()}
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
  world.terrain.surfaceY=(x,z)=>{
   const ix=(x+extent)/(2*extent)*segments,iz=(z+extent)/(2*extent)*segments;
   const a=Math.floor(ix),b=Math.floor(iz);
   if(a<0||b<0||a>=segments||b>=segments)return world.terrain.sample(x,z).y;
   const u=ix-a,v=iz-b,n=b*(segments+1)+a;
   const north=elevations[n],east=elevations[n+1],south=elevations[n+segments+1],corner=elevations[n+segments+2];
   return u+v<1?north+(east-north)*u+(south-north)*v:corner+(south-corner)*(1-u)+(east-corner)*(1-v);
  };
  const landMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  landMaterial.onBeforeCompile=shader=>addPaint(shader,.18);
  const land=new THREE.Mesh(mesh,landMaterial);
  land.receiveShadow=true;
  resources.push(()=>{mesh.dispose();landMaterial.dispose()});
  let buildings=state.buildings,furniture=furnitureOf(state),furnitureBlocks=furnitureCollider(furniture,buildings);
  const coverFor=(houses,facilities)=>new Set([...coveredPlants(world,houses),...objectsInVolumes(world,facilities.flatMap(outdoorBoxes),{covered:true}).map(o=>o.id)]);
  world.setCover(coverFor(buildings,outdoorOf(state).objects));
  const time={value:0};
  const water=createWater(world,elevations,time);resources.push(water.dispose);
  const plants=createNatureVegetation(world,time,()=>{dirty=true;renderer.shadowMap.needsUpdate=true},message=>onStatus(message,true));resources.push(plants.dispose);
  const environment=createEnvironment(scene,state.seed);resources.push(environment.dispose);
  scene.add(land,water.root,plants.root);
  const built=createSiteBuildings(scene,world);resources.push(built.dispose);
  built.sync(state.buildings);
  const furnishing=createFurnitureView(scene,()=>{dirty=true;renderer.shadowMap.needsUpdate=true});resources.push(furnishing.dispose);
  const outdoor=createOutdoorView(scene,world);resources.push(outdoor.dispose);
  let outside=outdoorOf(state).objects;
  outdoor.sync(outside);outdoor.farm(outdoorOf(state).farm);
  world.structureFloors=(x,z)=>[...built.floors(x,z),...outdoorContact(world,outside,x,z)];
  world.blocksStructure=(x,z,feet,head,options)=>built.collision(x,z,feet,head,options?.radius)||outdoorCollision(world,outside,x,z,feet)||
   furnitureBlocks(x,z,feet,head,options?.radius,options?.ignoreFurniture);
  world.petBeds=furnishing.petBeds;
  world.homeEntrances=()=>buildings.map(house=>built.entry(house.id)).filter(Boolean);
  world.outdoorObstacles=boxes=>outside.some(row=>outdoorBoxes(row).some(b=>boxes.some(a=>intersectVolumes(a,b))));
  const animals=createAnimals(scene,world);resources.push(animals.dispose);
  animals.sync(outdoorOf(state));
  const wildlife=createWildlife(scene,world,()=>{dirty=true});resources.push(wildlife.dispose);
  const ambience=createAmbience(world,state.ambience,signal);resources.push(ambience.dispose);
  stage.addEventListener('pointerdown',ambience.start,{signal,passive:true});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects=createHarvestEffects(plants,reduced,()=>{renderer.shadowMap.needsUpdate=true});resources.push(effects.dispose);
  scene.add(effects.points);
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),anchor=new THREE.Vector3();
  let harvesting=false,overlay,interior,siteTwist,furnitureDrag=false;
  const orbit=createCamera(canvas,world.terrain,reduced,signal,()=>!harvesting&&!furnitureDrag,delta=>siteTwist?.(delta));
  const walk=createWalkingCamera(stage,world,signal,()=>!harvesting,state.walk);
  let camera=orbit,shadowX=Infinity,shadowZ=Infinity;
  let profile=qualityProfiles[state.quality],quality=state.quality,firstSize=true,dirty=true,lost=false,paused=false,last=0;
  let lastEcology=-10000;
  let frames=0,windowStart=0,measuredFps=0,adaptTime=0,autoIndex=1;const autoTiers=['low','medium','high'];
  let currentWidth=0,currentHeight=0,currentRatio=0,active=false,lastPlants;
 const character=createCharacter3D(scene,world,()=>{dirty=true});resources.push(character.dispose);
  furnishing.sync(furniture,buildings);
  loop=createFrameLoop(render,()=>dirty||active?profile.activeFps:profile.idleFps);
  function resize(){
   const width=stage.clientWidth,height=stage.clientHeight;
   if(!width||!height)return;
   const ratio=Math.min(devicePixelRatio||1,profile.pixelRatio,mobile?profile.mobileRatio:Infinity,Math.sqrt(profile.dprPixels/(width*height)));
   if(ratio!==currentRatio){renderer.setPixelRatio(ratio);currentRatio=ratio}
   if(width!==currentWidth||height!==currentHeight)renderer.setSize(width,height,false);
   if(width!==currentWidth||height!==currentHeight){
    orbit.resize(width,height,firstSize);
    walk.resize(width,height);
    currentWidth=width;currentHeight=height;firstSize=false;
   }
   dirty=true;
  }
  function applyQuality(next){
   const quality=next;
   profile=qualityProfiles[quality==='auto'?autoTiers[autoIndex]:quality];
   environment.setProfile(profile,renderer);
   lastPlants=undefined;
   resize();
  }
  function setQuality(next){quality=next;autoIndex=mobile?0:1;applyQuality(next)}
  function render(now){
   if(disposed||lost||paused||document.hidden){stop();return}
   const elapsed=last?Math.max(0,(now-last)/1000):0;
   const dt=Math.min(.08,elapsed);
   last=now;
   if(!reduced)time.value+=dt;
   const moved=camera.update(camera===walk?Math.min(.25,elapsed):dt);
   const effectsMoved=effects.update(dt);
   const growing=outdoor.grow();
   if(now-lastEcology>10000){lastEcology=now;for(const id of world.regrowth()){plants.restore(id);dirty=true}}
   if(growing&&profile.shadow)renderer.shadowMap.needsUpdate=true;
   const animalMoved=animals.update(camera.placement());
   wildlife.update(dt,time.value,camera.placement(),profile,reduced);
   ambience.update(camera.placement());
   const viewChanged=interior&&built.cutaway(interior.id,interior.floor,interior.cut,orbit.camera.position);
   const builtMoved=built.advance(reduced?1:dt);
   const characterMoved=character.tick(dt,camera.camera);
   const furnitureMoved=furnishing.tick(reduced?1:dt,camera.placement(),time.value);
   if(builtMoved)renderer.shadowMap.needsUpdate=true;
   active=Boolean(moved||effectsMoved||builtMoved||furnitureMoved||characterMoved);
   if(dirty||characterMoved||moved||growing||animalMoved||viewChanged||effectsMoved||builtMoved||furnitureMoved||!reduced){
    const position=camera.placement();
    if(!lastPlants||position.firstPerson!==lastPlants.firstPerson||
     Math.hypot(position.x-lastPlants.x,position.z-lastPlants.z,position.zoom-lastPlants.zoom)>.35){
     plants.update(position,profile);lastPlants=position;
    }
    if(camera===walk&&profile.shadow&&Math.hypot(shadowX-position.x,shadowZ-position.z)>10){
     shadowX=position.x;shadowZ=position.z;
     renderer.shadowMap.needsUpdate=true;
    }
    environment.update(time.value,world.terrain,profile,reduced,{...position,inside:camera===walk&&world.structureFloors(position.x,position.z).length>0});
    renderer.render(scene,camera.camera);
    if(!windowStart)windowStart=now;frames++;
    if(now-windowStart>=2000){
     measuredFps=frames*1000/(now-windowStart);frames=0;windowStart=now;
     if(quality==='auto'&&!plants.stats().pending&&now-adaptTime>6500){
      const previous=autoIndex;
      if(measuredFps<26)autoIndex=Math.max(0,autoIndex-1);
      else if(measuredFps>34&&active)autoIndex=Math.min(mobile?1:2,autoIndex+1);
      if(autoIndex!==previous){adaptTime=now;applyQuality('auto')}
     }
    }
    overlay?.(project);
    dirty=false;
   }
  }
  function resume(){
   if(disposed||lost||paused||document.hidden)return;
   if(loop.start()){last=0;frames=0;windowStart=0;dirty=true}
  }
  for(const event of ['pointerdown','pointermove','wheel','keydown']){
   stage.addEventListener(event,()=>{dirty=true},{signal,passive:true});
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
  resume();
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
   const facility=outdoor.pick(raycaster);
   if(facility)raycaster.far=Math.min(raycaster.far,facility.distance);
   const object=plants.pick(raycaster,effects.canPick);
   if((house||facility)&&!object)return null;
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
   world,pick,ground,setQuality,setAmbience:ambience.apply,capturePhoto(){return new Promise((resolve,reject)=>{try{const old=currentRatio;renderer.setPixelRatio(Math.min(2.4,Math.sqrt(3200000/(currentWidth*currentHeight))));renderer.setSize(currentWidth,currentHeight,false);renderer.render(scene,camera.camera);canvas.toBlob(blob=>blob?resolve(blob):reject(Error('拍照失败')),'image/png');renderer.setPixelRatio(old);renderer.setSize(currentWidth,currentHeight,false);dirty=true}catch(error){reject(error)}})},renderStats(){return {...plants.stats(),...wildlife.stats(),fps:measuredFps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}},
   characterEnable(value){character.enable(value,camera.placement());dirty=true},
   characterGo(x,y){return character.go(ground(x,y))},
   characterLook(value){character.setLook(value);dirty=true},
   characterLocal(file){return character.useLocal(file,camera.placement())},
   characterOriginal(){character.useOriginal(camera.placement())},
   characterWear(file){return character.wear(file)},
   characterUndress(){character.undress()},
   characterWearHair(file){return character.wearHair(file)},
   characterRemoveHair(){character.removeHair()},
   characterTintHair(color){character.tintHair(color)},
   snapshotAnimals(next){
    const outdoor=outdoorOf(next);
    if(!outdoor.animals.length)return next;
    return {...next,outdoor:{...outdoor,animals:animals.snapshot(outdoor)}};
   },
   callAnimal(id){animals.call(id);dirty=true},
   pickAnimal(x,y){
    const hit=terrainRay(x,y);
    if(!hit)return null;
    if(hit.surface)raycaster.far=Math.min(raycaster.far,hit.surface.distance+.07);
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.4);
    const house=built.pick(raycaster),facility=outdoor.pick(raycaster);
    if(house)raycaster.far=Math.min(raycaster.far,house.distance);
    if(facility)raycaster.far=Math.min(raycaster.far,facility.distance);
    return animals.pick(raycaster);
   },
   previewOutdoor(row,valid){outdoor.preview(row,valid);dirty=true},
   pickOutdoor(x,y){
    const hit=terrainRay(x,y);
    if(!hit)return null;
    if(hit.surface)raycaster.far=Math.min(raycaster.far,hit.surface.distance+.15);
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.4);
    const house=built.pick(raycaster);
    if(house)raycaster.far=Math.min(raycaster.far,house.distance);
    const picked=outdoor.pick(raycaster);
    return picked?{...picked,point:hit.surface?.point}:null;
   },
   setWalkSettings(value,resetFov){walk.setSettings(value,resetFov);dirty=true},
   stopWalking(){walk.stop()},
   pickBuilding(x,y){
    const hit=terrainRay(x,y);
    if(!hit)return null;
    if(hit.surface)raycaster.far=Math.min(raycaster.far,hit.surface.distance+.06);
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.4);
    return built.pick(raycaster);
   },
   pickFurniture(x,y,options={}){
    if(!terrainRay(x,y))return null;
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.2);
    const house=built.pick(raycaster);
    if(house)raycaster.far=Math.min(raycaster.far,house.distance+.025);
    return furnishing.pick(raycaster,options);
   },
   furnitureRay(x,y,house){
    if(!terrainRay(x,y))return null;
    const {origin,direction}=raycaster.ray;
    const [u,v]=localPoint(house,origin.x,origin.z),[dx,dz]=rotateXZ(direction.x,direction.z,-poseAngle(house));
    return {x:u,y:origin.y-house.y,z:v,dx,dy:direction.y,dz};
   },
   furnitureInteractionPoints(id){return furnitureSpots(furniture,buildings,id)},
   previewFurniture(row,house,local,valid){furnishing.preview(row,house,local,valid)},
   furniturePreviewReady(){return furnishing.ready()},
   setFurnitureDrag(value){furnitureDrag=value},
   indoorLocation(){
    if(camera!==walk)return null;
    const {x,z,feet}=walk.placement();
    for(const house of buildings){
     const [u,v]=localPoint(house,x,z),key=cellKey(Math.floor(u/cellSize),Math.floor(v/cellSize));
     const floor=furnitureLayout(house).levels.findIndex(slot=>Math.abs(house.y+slot.y-feet)<.2&&
      Object.hasOwn(slot.level.cells,key)&&!slot.holes.has(key)&&!slot.level.decks[key]);
     if(floor>=0)return {house,floor};
    }
    return null;
   },
   indoorWalkPoint(house,floor){
    const slot=furnitureLayout(house)?.levels[floor];
    if(!slot)return null;
    const desired=house.y+slot.y,yaw=poseAngle(house);
    for(const key of Object.keys(slot.level.cells)){
     if(slot.holes.has(key)||slot.level.decks[key])continue;
     const [i,j]=cellPoint(key);
     for(const [a,b] of [[.5,.5],[.28,.28],[.72,.28],[.28,.72],[.72,.72]]){
      const [x,z]=worldPoint(house,(i+a)*cellSize,(j+b)*cellSize);
      if(world.structureFloors(x,z).some(candidate=>Math.abs(candidate.feet-desired)<.07)&&!world.blocksStructure(x,z,desired,desired+1.65))
       return {x,z,yaw,feet:desired};
     }
    }
    return null;
   },
   setSiteTwist(callback){siteTwist=callback},
   setMovingBuilding(id){built.setMoving(id);furnishing.moving(id);dirty=true},
   get isHarvesting(){return harvesting},
   setTilt(value){orbit.tilt(value);dirty=true},
   enterInterior(building,floor,cut){
    const layout=describePlan(building.plan),{center,radius}=houseBounds(layout),[x,z]=worldPoint(building,...center);
    const keepZoom=interior?.id===building.id;
    orbit.focusInterior(x,building.y+layout.levels[floor].y+.92,z,Math.max(5.5,radius*.86/(Math.tan(39*Math.PI/360)*Math.min(1,orbit.camera.aspect))),keepZoom);
    interior={id:building.id,floor,cut};furnishing.cutaway(interior);dirty=true;
   },
   exitInterior(){
    if(!interior)return;
    interior=null;built.cutaway(null,0,'full',orbit.camera.position);orbit.exitInterior();furnishing.cutaway(null);dirty=true;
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
      for(let i=0;i<=9;i++)if(blocksDoor(opening.edge,slot.height,doorTarget(opening.wall)*i/9,x,z,.18,opening.wall))return {blocked:true};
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
    const nextFurniture=furnitureOf(state),furnitureChanged=nextFurniture!==furniture;
    buildings=state.buildings;furniture=nextFurniture;
    if(changed||furnitureChanged)furnitureBlocks=furnitureCollider(furniture,buildings);
    furnishing.sync(furniture,buildings);
    const outsideChanged=outdoorOf(state).objects!==outside;
    outdoor.farm(outdoorOf(state).farm);
    animals.sync(outdoorOf(state));
    if(outsideChanged){outside=outdoorOf(state).objects;outdoor.sync(outside);renderer.shadowMap.needsUpdate=true}
    const updates=changed||outsideChanged?world.setCover(coverFor(buildings,outside)):new Set();
    for(const {object} of events)updates.add(object.id);
    for(const id of updates)plants.restore(id);
    if([...updates].some(id=>world.objects.get(id)?.parent)||events.some(({object,finished})=>finished&&object.kind==='tree'))plants.updateDrops();
    if(changed||outsideChanged||furnitureChanged)walk.revalidate();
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
   setPaused(value){paused=value;ambience.sleep(value);if(value){walk.stop();stop()}else resume()},

  };
 }catch(error){
  dispose();
  throw error;
 }
}

