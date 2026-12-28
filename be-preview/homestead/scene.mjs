import {furnitureSites} from './estate-furniture.mjs?v=2';
import {createEstateScene} from './tingyu-estate-scene.mjs?v=11';
import {estateVolumes,readEstates} from './tingyu-estate-lifecycle.mjs?v=3';
import {recoveryProfile} from './home-recovery.mjs';
import {gradingSites,gradeElevation} from './basement-grading.mjs?v=4';
import {excavationCells,excavationAt} from './basement-excavation.mjs?v=3';
import {cutTerrainGeometry} from './basement-terrain-mesh.mjs?v=4';
import {axisAt,axisIndex,bay,pointAt,cellAt,rectAt,edgeAt} from './build-metric.mjs?v=1';
import {markHome} from './startup-diagnostics.mjs?v=3';
import {morphTextureBytes} from './morph-resource-estimate.mjs?v=1';
import {releaseSceneResources} from './resource-cleanup.mjs?v=1';
import {outdoorActivityPoints} from './outdoor-life.mjs?v=1';
import {powerProfile,createCadence} from './power-policy.mjs?v=1';
import {photoJournal} from './photo-diagnostics.mjs?v=2';
import {photoBudget,captureFrame,snapshotFrame} from './photo-budget.mjs?v=2';
import {trialTime,trialFormation,flatTrialOrigin,trialWeight} from './rehearsal.mjs?v=11';
import {seasonPreview} from './ecology.mjs?v=4';
import {environmentPreview,readEnvironmentPreview} from './environment-preview.mjs?v=1';
import {localPoint as screenPoint} from './island-orientation.mjs?v=3';
import {createAdaptation,adaptResolution} from './quality-adaptation.mjs?v=1';
import {chunkSurface} from './surface-chunks.mjs';
import {createRenderProfiler} from './render-profiler.mjs?v=4';
import {safeActorPose,readActorPose,cameraArm,peerBlocksStep} from './avatar-navigation.mjs?v=5';
import {createCharacter3D} from './character-3d.mjs?v=136';
import {createPairAnimator} from './pair-animation.mjs?v=15';
import {applyPairPose,patReaction} from './pair-pose.mjs?v=14';
import {pairSpec} from './pair-catalog.mjs?v=5';
import {renderPhotoDepth} from './photo-depth.mjs?v=2';
import {applyPhotoPose} from './photo-poses.mjs?v=14';
import {createFrameLoop} from './frame-loop.mjs?v=2';
import * as THREE from '../park-vendor/three.module.js';
import {createCamera} from './camera.mjs?v=14';
import {createEnvironment} from './environment.mjs?v=15';
import {terrainGeometry,pondDistance,channelAt,overviewSpan} from './terrain.mjs?v=11';
import {walkingContact} from './walk-contact.mjs?v=6';
import {resourceSummary} from './diagnostic-suite.mjs?v=1';
import {createNatureVegetation} from './nature.mjs?v=9';
import {createVegetation} from './vegetation.mjs?v=21';
import {createWildlife} from './wildlife.mjs?v=9';
import {createAmbience} from './ambience.mjs?v=4';
import {createWater} from './water.mjs?v=13';
import {createWaterside} from './waterside.mjs?v=2';
import {createWorld} from './world.mjs?v=17';
import {qualityProfiles} from './state.mjs?v=45';
import {createWalkingCamera} from './walk.mjs?v=105';
import {createHarvestEffects} from './harvest-fx.mjs?v=7';
import {createSiteBuildings} from './build-geometry.mjs?v=73';
import {coveredPlants} from './build-site.mjs?v=13';
import {blocksDoor,doorOpenAngle,doorTarget,houseBounds,siteVolumes,localVolumes} from './build-space.mjs?v=40';
import {cellKey,cellPoint,cellSize,describePlan} from './build-plan.mjs?v=21';
import {localPoint,rotateXZ,poseAngle,worldPoint} from './build-transform.mjs?v=1';

import {createFurnitureView} from './furniture-view.mjs?v=28';
import {furnitureCollider,furnitureLayout,furnitureOf,furnitureSpots} from './furniture-state.mjs?v=40';
import {createAnimals} from './animals-view.mjs?v=7';
import {createOutdoorView} from './outdoor-view.mjs?v=11';
import {outdoorBoxes,outdoorCollision,outdoorContact,outdoorOf} from './outdoor-site.mjs?v=11';
import {intersectVolumes,objectsInVolumes} from './build-space.mjs?v=40';

export function mountIsland(stage,state,parentSignal,onStatus,options={}){
 if(parentSignal.aborted)throw new DOMException('Island startup aborted','AbortError');
 const lifetime=new AbortController(),signal=lifetime.signal;
 const canvas=stage.querySelector('canvas');
 const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 let renderer;
 try{
  markHome('webgl-create',{recovery:!!options.recoveryMode});renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile,powerPreference:options.recoveryMode?'low-power':'high-performance',alpha:false});
 }catch{
  throw new Error('无法启用实时 3D，请确认浏览器支持 WebGL 后再试。');
 }
 markHome('webgl-ready');renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.07;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const resources=[];
 let sample=null;
 let profiler=createRenderProfiler(renderer,options.diagnostics===true);
 resources.push(()=>profiler?.dispose());
 let diagnosticCheckpoint=false;
 const measure=(name,fn)=>{
  if(!diagnosticCheckpoint)return profiler?profiler.measure(name,fn):fn();
  markHome('step:'+name+':begin');
  try{const value=profiler?profiler.measure(name,fn):fn();markHome('step:'+name+':end');return value}catch(e){markHome('step:'+name+':error');throw e}
 };
 let observer,loop,disposed=false;
 function stop(){loop?.stop()}
 function dispose(){
  if(disposed)return;
  disposed=true;
  parentSignal.removeEventListener('abort',dispose);
  markHome('scene-dispose-begin',{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures});
  try{options.beforeDispose?.()}catch{markHome('scene-pose-save-error')}
  lifetime.abort();
  const failures=releaseSceneResources(resources,renderer,{stop,observer});
  canvas.width=canvas.height=1;
  markHome('scene-dispose-done',{failures:failures.length,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures});
 }
 parentSignal.addEventListener('abort',dispose,{once:true});
 try{
  if(options.experimental&&(state.estates?.length||state.buildings.length||Object.keys(state.objects??{}).length||outdoorOf(state).objects.length||outdoorOf(state).animals.length||Object.keys(outdoorOf(state).farm.plants??{}).length||furnitureOf(state).items.some(f=>f.placement)))throw Error('原创测试岛不可载入已有建设存档');
  markHome('world-create');const world=createWorld(state,{experimental:options.experimental===true}),scene=new THREE.Scene();
  const extent=world.terrain.extent??118,segments=world.terrain.segments??166;
  markHome('terrain-geometry',{segments});const {mesh,elevations}=terrainGeometry(THREE,world.terrain,world.shade);
  world.terrain.surfaceY=(x,z)=>{
   const ix=(x+extent)/(2*extent)*segments,iz=(z+extent)/(2*extent)*segments;
   const a=Math.floor(ix),b=Math.floor(iz);
   if(a<0||b<0||a>=segments||b>=segments)return world.terrain.sample(x,z).y;
   const u=ix-a,v=iz-b,n=b*(segments+1)+a;
   const north=elevations[n],east=elevations[n+1],south=elevations[n+segments+1],corner=elevations[n+segments+2];
   return u+v<1?north+(east-north)*u+(south-north)*v:corner+(south-corner)*(1-u)+(east-corner)*(1-v);
  };
  const groundTexture=new THREE.TextureLoader().load(new URL('./assets/nature/ground-detail.png',import.meta.url).href,()=>{dirty=true});
  groundTexture.wrapS=groundTexture.wrapT=THREE.RepeatWrapping;groundTexture.repeat.set(45,45);groundTexture.colorSpace=THREE.SRGBColorSpace;
  const landMaterial=new THREE.MeshLambertMaterial({vertexColors:true,map:groundTexture});
  const groundSnow={value:world.climate().snow},groundWet={value:world.climate().moisture};
  if(world.terrain.experimental){landMaterial.onBeforeCompile=shader=>{
   shader.uniforms.groundSnow=groundSnow;shader.uniforms.groundWet=groundWet;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 ecologyMask; uniform float groundSnow; uniform float groundWet;')
    .replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb *= 1.0-groundWet*ecologyMask.y*.16; vColor.rgb=mix(vColor.rgb,vec3(.78,.85,.84),smoothstep(.15,.85,groundSnow*ecologyMask.x)*.95);');
  };landMaterial.customProgramCacheKey=()=> 'temperate-ground-v1'}

  const land=new THREE.Mesh(mesh,landMaterial);land.receiveShadow=true; // unchanged raycast surface
  let displayGeometry=mesh;
  if(world.terrain.experimental){
   // Ocean is opaque. Never submit the offshore seabed which is wholly hidden
   // by it; keep the full original geometry for terrain raycasts and collision.
   displayGeometry=new THREE.BufferGeometry();for(const [key,value] of Object.entries(mesh.attributes))displayGeometry.setAttribute(key,value);
   const index=mesh.index.array,visible=[];
   for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2];if(Math.max(elevations[a],elevations[b],elevations[c])>-.5)visible.push(a,b,c)}
   displayGeometry.setIndex(visible);displayGeometry.computeBoundingSphere();
   resources.push(()=>baseDisplayGeometry.dispose());
  }
  const baseDisplayGeometry=displayGeometry;
  let estates=readEstates(state.estates);
  const terrainStructures=houses=>[...houses,...estates];
  let excavation=excavationCells(terrainStructures(state.buildings)),grading=gradingSites(terrainStructures(state.buildings));
  world.gradedElevation=(x,z,natural)=>gradeElevation(grading,x,z,natural,world.terrain);
  const excavationSignature=cells=>JSON.stringify(cells.map(c=>[c.buildingId,c.pose.x,c.pose.z,c.pose.y,poseAngle(c.pose),c.key,c.x0,c.x1,c.z0,c.z1,c.bottom]));
  const gradingSignature=houses=>JSON.stringify(gradingSites(houses).filter(g=>g.flush).map(g=>[g.pose.id,g.pose.x,g.pose.y,g.pose.z,poseAngle(g.pose),g.apron,g.cells]));
  let cutSignature=excavationSignature(excavation)+gradingSignature(terrainStructures(state.buildings));
  world.excavationAt=(x,z)=>excavation.length?excavationAt(excavation,x,z):null;
  let cutGeometry=cutTerrainGeometry(THREE,mesh,terrainStructures(state.buildings),world.terrain);
  land.geometry=cutGeometry;
  displayGeometry=cutGeometry===mesh?baseDisplayGeometry:cutGeometry;
  const landDisplay=world.terrain.experimental?new THREE.Mesh(displayGeometry,landMaterial):land;landDisplay.receiveShadow=true;
  let landChunks=chunkSurface(displayGeometry,landMaterial,24);
  for(const part of landChunks.root.children)part.receiveShadow=true;
  resources.push(()=>{landChunks.dispose();if(cutGeometry!==mesh)cutGeometry.dispose();mesh.dispose();landMaterial.dispose();groundTexture.dispose()});
  let buildings=state.buildings,sites=furnitureSites(buildings,estates),furniture=furnitureOf(state),furnitureBlocks=furnitureCollider(furniture,sites);
  const coverFor=(houses,facilities)=>new Set([...coveredPlants(world,houses),...objectsInVolumes(world,estateVolumes({estates}),{covered:true}).map(o=>o.id),...objectsInVolumes(world,facilities.flatMap(outdoorBoxes),{covered:true}).map(o=>o.id)]);
  markHome('cover-build');world.setCover(coverFor(buildings,outdoorOf(state).objects));markHome('cover-done');
  const resourceOwners=new WeakMap();
  const labelRoot=(root,name)=>{if(root)resourceOwners.set(root,name)};
  const labelAdded=(before,name)=>{for(const root of scene.children)if(!before.has(root))labelRoot(root,name)};
  labelRoot(landDisplay,'terrain');labelRoot(landChunks.root,'terrain');
  function refreshExcavation(houses){
   const nextCells=excavationCells(houses),signature=excavationSignature(nextCells)+gradingSignature(houses);
   if(signature===cutSignature)return;
   const next=cutTerrainGeometry(THREE,mesh,houses,world.terrain);
   excavation=nextCells;grading=gradingSites(houses);cutSignature=signature;
   if(next===mesh&&cutGeometry===mesh)return;
   const previous=cutGeometry,oldChunks=landChunks;
   const nextDisplay=next===mesh?baseDisplayGeometry:next;
   const nextChunks=chunkSurface(nextDisplay,landMaterial,24);
   nextChunks.root.visible=oldChunks.root.visible;
   for(const part of nextChunks.root.children)part.receiveShadow=true;
   cutGeometry=next;displayGeometry=nextDisplay;land.geometry=next;landDisplay.geometry=nextDisplay;
   landChunks=nextChunks;labelRoot(nextChunks.root,'terrain');scene.add(nextChunks.root);
   oldChunks.root.removeFromParent();oldChunks.dispose();if(previous!==mesh)previous.dispose();
   renderer.shadowMap.needsUpdate=true;dirty=true;
  }
  const time={value:0};
  const water=createWater(world,elevations,time);labelRoot(water.root,'water');resources.push(water.dispose);
  let shores=null;
  function rebuildShores(houses,facilities){
   if(!world.terrain.experimental)return;
   if(shores){shores.dispose();shores.root.removeFromParent()}
   const volumes=[...estateVolumes({estates}),...houses.flatMap(h=>siteVolumes(describePlan(h.plan),h,localVolumes(describePlan(h.plan),h,world.terrain))),...facilities.flatMap(outdoorBoxes)];
   const covered=p=>volumes.some(v=>{const [x,z]=localPoint(v,p.x,p.z);return Math.abs(x)<v.hw+.35&&Math.abs(z)<v.hd+.35});
   shores=createWaterside(world,covered);labelRoot(shores.root,'vegetation');scene.add(shores.root);
  }
  rebuildShores(buildings,outdoorOf(state).objects);resources.push(()=>shores?.dispose());
  markHome('vegetation-create');const plants=options.externalNature?createNatureVegetation(world,time,()=>{dirty=true;renderer.shadowMap.needsUpdate=true},message=>onStatus(message,true),{chunkSize:options.chunkSize,disableTrim:options.disableTrim}):createVegetation(world,time,false,{mobile});resources.push(plants.dispose);labelRoot(plants.root,'vegetation');
  const beforeEnvironment=new Set(scene.children);
  const environment=createEnvironment(scene,state.seed,world.terrain.experimental===true);resources.push(environment.dispose);labelAdded(beforeEnvironment,'environment');
  landChunks.root.visible=false;scene.add(landDisplay,landChunks.root,water.root,plants.root);
  markHome('buildings-create');const built=createSiteBuildings(scene,world);resources.push(built.dispose);
  let estateGhost=null,estateGhostRequest=0,estateModule=null;
  function clearEstateGhost(){estateGhostRequest++;if(estateGhost){estateGhost.dispose();estateGhost=null;if(!disposed)dirty=true;}}
  resources.push(clearEstateGhost);
  async function previewEstateSite(pose,valid){
   if(!pose){clearEstateGhost();return;}
   const request=++estateGhostRequest;
   if(!estateGhost){
    estateModule??=import('./tingyu-watercourt-model.mjs?v=20');
    let module;try{module=await estateModule;}catch(error){estateModule=null;throw error;}
    if(disposed||request!==estateGhostRequest)return;
    estateGhost=module.createTingyu();scene.add(estateGhost.root);
    estateGhost.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
   }
   estateGhost.root.position.set(pose.x,pose.y,pose.z);estateGhost.root.rotation.y=pose.angle;
   estateGhost.root.userData.siteValid=valid;dirty=true;
  }
  const beforeBuildings=new Set(scene.children);built.sync(state.buildings);labelAdded(beforeBuildings,'buildings');markHome('buildings-done');
  const estateScene=createEstateScene(scene,{onAdd:root=>labelRoot(root,'buildings')});resources.push(estateScene.dispose);estateScene.sync(estates);
  function pickStructure(ray){const legacy=built.pick(ray),fixed=estateScene.pick(ray);return fixed&&(!legacy||fixed.distance<legacy.distance)?fixed:legacy;}
  markHome('furniture-view-create');const beforeFurniture=new Set(scene.children);const furnishing=createFurnitureView(scene,()=>{dirty=true;renderer.shadowMap.needsUpdate=true});resources.push(furnishing.dispose);labelAdded(beforeFurniture,'furniture');
  const beforeOutdoor=new Set(scene.children);const outdoor=createOutdoorView(scene,world,()=>{dirty=true;renderer.shadowMap.needsUpdate=true});resources.push(outdoor.dispose);labelAdded(beforeOutdoor,'outdoor');
  let outside=outdoorOf(state).objects;
  outdoor.sync(outside);outdoor.farm(outdoorOf(state).farm);
  world.structureFloors=(x,z)=>[...built.floors(x,z),...estateScene.floors(x,z),...outdoorContact(world,outside,x,z)];
  world.blocksStructure=(x,z,feet,head,options)=>estateScene.collision(x,z,feet,head,options?.radius,options?.routeDoors===true&&Boolean(world.requestRouteDoor),options?.ignoreFurniture)||built.collision(x,z,feet,head,options?.radius,options?.routeDoors===true&&Boolean(options&&world.requestRouteDoor))||outdoorCollision(world,outside,x,z,feet,options?.radius,options?.ignoreFurniture)||
   furnitureBlocks(x,z,feet,head,options?.radius,options?.ignoreFurniture);
  // Opening requests are emitted only by an actor blocked at the next route step.
  if(options.onRouteDoor)world.requestRouteDoor=(x,z,feet,head,radius)=>{
   const door=estateScene.routeDoor(x,z,feet,head,radius)??built.routeDoor(x,z,feet,head,radius);
   return !!door&&(door.opening||options.onRouteDoor(door.id,door.key));
  };
  world.petBeds=furnishing.petBeds;
  world.homeEntrances=()=>[...buildings.map(house=>built.entry(house.id)),...estates.map(e=>estateScene.entry(e.id))].filter(Boolean);
  world.outdoorObstacles=boxes=>estateVolumes({estates}).some(b=>boxes.some(a=>intersectVolumes(a,b)))||outside.some(row=>outdoorBoxes(row).some(b=>boxes.some(a=>intersectVolumes(a,b))));
  markHome('animals-create');const beforeAnimals=new Set(scene.children);const animals=createAnimals(scene,world);resources.push(animals.dispose);labelAdded(beforeAnimals,'animals');
  animals.sync(outdoorOf(state));
  const wildlife=createWildlife(scene,world,()=>{dirty=true});resources.push(wildlife.dispose);labelRoot(wildlife.root,'wildlife');
  const ambience=createAmbience(world,state.ambience,signal);resources.push(ambience.dispose);
  stage.addEventListener('pointerdown',ambience.start,{signal,passive:true});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects=createHarvestEffects(plants,reduced,()=>{renderer.shadowMap.needsUpdate=true});resources.push(effects.dispose);
  scene.add(effects.points);labelRoot(effects.points,'effects');
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),anchor=new THREE.Vector3();
  const brushGeometry=new THREE.BufferGeometry(),brushMaterial=new THREE.LineBasicMaterial({color:'#fff0b2',depthTest:false,transparent:true,opacity:.95});
  const brush=new THREE.LineLoop(brushGeometry,brushMaterial);brush.visible=false;brush.renderOrder=20;scene.add(brush);resources.push(()=>{brushGeometry.dispose();brushMaterial.dispose()});
  let harvesting=false,overlay,interior,siteTwist,furnitureDrag=false;
  const orbit=createCamera(canvas,world.terrain,reduced,signal,()=>!harvesting&&!furnitureDrag,delta=>siteTwist?.(delta));
  const walk=createWalkingCamera(stage,world,signal,()=>!harvesting,state.walk);
  let captureInFlight=false,photoEncoding=false,photoPressure=photoJournal.pressure(),initialReady=false,rehearsal=null,trialRequest=0,photo=null,photoClock=0,bedPair=null,hands=null,handBlend=0;const photoFill=new THREE.HemisphereLight(0xfff5e7,0xcbdadd,0);scene.add(photoFill);const photoRim=new THREE.DirectionalLight(0xffe9cf,0);photoRim.position.set(-4,6,-3);scene.add(photoRim);
  let camera=orbit,viewMode='overview',shadowX=Infinity,shadowZ=Infinity;
  let powerSaving=state.powerSaving??mobile,profile=qualityProfiles[state.quality],quality=state.quality,firstSize=true,dirty=true,lost=false,paused=false,last=0;
  const shelteredSound=position=>!!interior||!!(camera===walk&&(built.daylightAt(position)??estateScene.daylightAt(position)));
  let lastEcology=-10000,previewClimate=null,previewSeason=null,visualOverride=readEnvironmentPreview(); 
  function refreshEnvironmentPreview(){previewClimate=environmentPreview(world.seed,previewSeason,visualOverride);return previewClimate??world.climate();}
  let frames=0,activeFrames=0,windowStart=0,measuredFps=0,adaptation=createAdaptation(),autoIndex=1;const autoTiers=['low','medium','high'];
  let currentWidth=0,currentHeight=0,currentRatio=0,renderScale=1,active=false,lastPlants;
 const petCadence=createCadence(),wildCadence=createCadence(),environmentCadence=createCadence();let lastShadow=-Infinity;
 const economy=()=>mobile&&powerSaving&&!sample;
 const fixedPhoto=()=>Boolean(rehearsal||photo&&!photo.travel);
 const guests=new Map(),guestRequests=new Map();
 let primaryKey='primary';
 const allActors=()=>[[primaryKey,character],...guests.entries()];
 const blocked=(key,x,z,feet,from=null)=>allActors().some(([k,a])=>{if(k===key)return false;const p=a.snapshot();if(!p.ready)return false;const q=p.activity?.phase==='active'&&p.activity?.spot?.mode!=='stand'?p.activity.spot:p.at;return q&&peerBlocksStep(q,{x,z,feet},pair.clearance(key,k),from)});
 markHome('character-create');const character=createCharacter3D(scene,world,()=>{dirty=true;resume()},{player:true,textureBudget:mobile,diagnosticMode:options.diagnosticMode,peerBlocked:(x,z,feet,from)=>blocked(primaryKey,x,z,feet,from)});
 resources.push(()=>{endTrial();character.dispose();for(const actor of guests.values())actor.dispose();guests.clear();guestRequests.clear()});
 const playerBinding={snapshot:character.snapshot,dimensions:character.dimensions,drive:character.drive,endDrive:character.endDrive,begin:()=>{character.stopActivity(true);if(pair.includes(primaryKey))pair.cancel();options.onManualMove?.()}};if(options.playerControl)walk.bindActor(playerBinding);
 const actorFor=key=>key===primaryKey?character:guests.get(key);
 const pair=createPairAnimator({actorFor,world,changed:()=>{dirty=true},blocked:(keys,x,z,feet)=>allActors().some(([k,a])=>{const p=a.snapshot();return !keys.includes(k)&&p.ready&&Math.abs(p.at.feet-feet)<1.1&&Math.hypot(p.at.x-x,p.at.z-z)<.46})});
 const usablePosition=(key,preferred)=>{const origins=[preferred,character.snapshot().at,spawnPoint].filter(Boolean);
  for(const p of origins){for(let i=0;i<45;i++){const r=i===0?0:.65+Math.floor((i-1)/8)*.75,a=i*2.399963,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,c=walkingContact(world,x,z,p.feet);
    if(c&&(!Number.isFinite(p.feet)||Math.abs(c.feet-p.feet)<.42)&&!blocked(key,x,z,c.feet))return {x,z,feet:c.feet,yaw:p.yaw??0}}}return null};
 const freeSpots=(key,id,details)=>{const others=allActors().filter(([k])=>k!==key).map(([,a])=>a.snapshot().activity).filter(a=>a&&['approach','active','exit'].includes(a.phase));
   return details.spots.filter(p=>!others.some(a=>a.spot&&(a.id===id&&a.name==='躺下'&&details.modelId==='sofa'||Math.abs(a.spot.y-p.y)<.65&&Math.hypot(a.spot.x-p.x,a.spot.z-p.z)<.38||a.seatId===id&&p.mode==='stand')));
 };
 const activityDetails=id=>id?estateScene.benchActivity(id)??furnitureSpots(furniture,sites,id,furnitureBlocks)??outdoorActivityPoints(outside.find(row=>row.id===id),world.terrain):null;
 function actFor(key,id,name){
   const actor=actorFor(key);let details=activityDetails(id);if(!details||!actor)return false;
   if(name==='躺下'&&details.modelId==='sofa'){
     const [a,b]=details.spots;
     if(freeSpots(key,id,details).length!==2)return false;
     details={...details,spots:[{...a,x:(a.x+b.x)/2,z:(a.z+b.z)/2,facing:a.facing+Math.PI/2,mode:'lie',depth:a.width}]};
   }
   if(['dining-table','desk'].includes(details.modelId)){
     const p=details.spots[0],chairId=details.modelId==='desk'?'desk-chair':'dining-chair';
     const chairs=furniture.items.filter(r=>r.modelId===chairId&&r.placement?.buildingId===details.buildingId&&r.placement?.levelId===details.levelId)
      .map(r=>({id:r.id,data:furnitureSpots(furniture,sites,r.id,furnitureBlocks)})).filter(r=>r.data&&Math.hypot(r.data.spots[0].x-p.x,r.data.spots[0].z-p.z)<1.7);
     for(const c of chairs)if(actor.activity(id,name,{...details,seatId:c.id,spots:freeSpots(key,c.id,c.data)}))return true;
     if(name==='共同用餐')return false;
   }
   return actor.activity(id,name,{...details,spots:freeSpots(key,id,details)});
 }

  markHome('furniture-sync');furnishing.sync(furniture,sites);markHome('furniture-sync-return');
  let traceFrame=0,traceLast=0,traceResourcesAt=-Infinity;
  // Estimate unique visible/hidden scene allocations without reading pixels or GPU buffers.
  // This is a lower-bound inventory, not process memory or exact GPU residency.
  function traceResourceBytes(){
   const textures=new Set(),geometries=new Set(),attributes=new Set(),materials=new Set();
   let geometryBytes=0,textureBytes=0,unknownTextures=0,maxTextureSide=0,morphBytes=0,morphGeometries=0;
   const usage=Object.create(null),textureOwners=new Map(),attributeOwners=new Map(),morphOwners=new Map(),avatarTextures=new Map();let category='other',avatarPart='other';
   function record(map,key,bytes){let item=map.get(key);if(!item){item={bytes,owners:new Set()};map.set(key,item)}item.owners.add(category)}
   function addAttribute(a){const data=a?.data?.array??a?.array;if(!data)return;record(attributeOwners,data,data.byteLength??0);if(!attributes.has(data)){attributes.add(data);geometryBytes+=data.byteLength??0}}
   function addTexture(t){if(!t?.isTexture)return;if(textures.has(t)){record(textureOwners,t,0);if(category==='characters'){const item=avatarTextures.get(t);if(item)item.parts.add(avatarPart)}return}textures.add(t);
    const images=Array.isArray(t.image)?t.image:[t.image];
    let bytes=0,known=true;
    for(const im of images){const w=im?.width??im?.videoWidth,h=im?.height??im?.videoHeight;if(!(w>0&&h>0)){known=false;continue}maxTextureSide=Math.max(maxTextureSide,w,h);
     if(t.isCompressedTexture||t.isCompressedArrayTexture||t.isData3DTexture||t.isDataArrayTexture||t.isDepthTexture||t.isRenderTargetTexture){known=false;continue}
     if(im.data?.byteLength)bytes+=im.data.byteLength;else if(t.type===THREE.UnsignedByteType)bytes+=w*h*4;else {known=false;continue}
    }
    if(!known)unknownTextures++;
    const estimate=bytes*(t.generateMipmaps?4/3:1);textureBytes+=estimate;record(textureOwners,t,estimate);if(category==='characters')avatarTextures.set(t,{bytes:estimate,parts:new Set([avatarPart]),canvas:t.image?.tagName==='CANVAS',source:t.source});
   }
   const actorRoots=new Set(allActors().map(([,a])=>a.group));
   const actorCount=allActors().filter(([,a])=>a.snapshot().ready).length;
   scene.traverse(o=>{
    category='other';avatarPart='other';for(let n=o;n&&n!==scene;n=n.parent){if(avatarPart==='other'&&n.userData?.beAvatarResource)avatarPart=n.userData.beAvatarResource;if(actorRoots.has(n)){category='characters';break}if(resourceOwners.has(n)){category=resourceOwners.get(n);break}}
    const g=o.geometry;if(g){if(!geometries.has(g)){geometries.add(g);const bytes=morphTextureBytes(g,renderer.capabilities.maxTextureSize,renderer.capabilities.isWebGL2);if(bytes){morphBytes+=bytes;morphGeometries++;record(morphOwners,g,bytes)}}else if(morphOwners.has(g))record(morphOwners,g,0);addAttribute(g.index);for(const a of Object.values(g.attributes??{}))addAttribute(a);for(const list of Object.values(g.morphAttributes??{}))for(const a of list)addAttribute(a)}
    if(o.isInstancedMesh){addAttribute(o.instanceMatrix);addAttribute(o.instanceColor)}
    addTexture(o.skeleton?.boneTexture);
    for(const m of [].concat(o.material??[])){if(!m)continue;materials.add(m);for(const v of Object.values(m))addTexture(v);for(const u of Object.values(m.uniforms??{}))addTexture(u?.value)}
   });
   category='environment';addTexture(scene.background);addTexture(scene.environment);
   for(const [map,suffix] of [[attributeOwners,'GeometryMiB'],[textureOwners,'TextureMiB'],[morphOwners,'PotentialMorphTextureMiB']])for(const {bytes,owners} of map.values()){const key=(owners.size===1?[...owners][0]:'shared')+suffix;usage[key]=(usage[key]??0)+bytes/1048576}
   let avatarCanvasBytes=0;const avatarSources=new Set();for(const item of avatarTextures.values()){const part=item.parts.size===1?[...item.parts][0]:'shared';const key='avatar_'+part+'_textureMiB';usage[key]=(usage[key]??0)+item.bytes/1048576;if(item.canvas)avatarCanvasBytes+=item.bytes;if(item.source)avatarSources.add(item.source)}
   return {...usage,actorCount,avatarCanvasTextureMiB:avatarCanvasBytes/1048576,avatarTextureObjects:avatarTextures.size,avatarTextureSources:avatarSources.size,sceneTextures:textures.size,sceneMaterials:materials.size,geometryMiB:geometryBytes/1048576,estimatedTextureMiB:textureBytes/1048576,potentialMorphTextureMiB:morphBytes/1048576,potentialMorphStagingMiB:morphBytes/1048576,morphGeometries,unknownTextures,maxTextureSide};
  }
  loop=createFrameLoop(render,()=>{const fps=dirty||active?profile.activeFps:profile.idleFps;return mobile&&camera!==walk&&!fixedPhoto()&&!sample?Math.min(fps,dirty||active?24:12):fps});
  function resize(){
   if(disposed||lost)return;
   const width=canvas.clientWidth,height=canvas.clientHeight;
   if(!width||!height||captureInFlight)return;
   const ratio=Math.min(fixedPhoto()?Math.max(1.4,devicePixelRatio||1):devicePixelRatio||1,profile.pixelRatio,mobile?profile.mobileRatio:Infinity,Math.sqrt(profile.dprPixels/(width*height)))*(fixedPhoto()?1:renderScale);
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
   const normal=qualityProfiles[quality==='auto'?autoTiers[autoIndex]:quality];profile=recoveryProfile(powerProfile(normal,{mobile,saving:powerSaving,fixedPhoto:fixedPhoto(),pressure:photoPressure}),!!options.recoveryMode&&!fixedPhoto());
   environment.setProfile(profile,renderer);
   lastPlants=undefined;
   resize();
  }
  function setQuality(next,saving=powerSaving){quality=next;powerSaving=!!saving;autoIndex=mobile?0:1;renderScale=1;adaptation=createAdaptation();applyQuality(next);loop?.wake()}
  let diagnosticAt=-Infinity;
  function render(now){
   if(disposed||lost||paused||document.hidden||captureInFlight||options.deferFirstFrame&&!initialReady){stop();return}
   const cpuStart=profiler?performance.now():0;

   diagnosticCheckpoint=false; // sampled frame checkpoints are sufficient; avoid per-step storage churn
   const flags=options.recoveryMode||options.diagnosticMode==='no-wildlife'?{...profiler?.flags,skipWildlife:true,hideWildlife:true}:profiler?.flags??{};
   const elapsed=last?Math.max(0,(now-last)/1000):0;
   const dt=Math.min(.25,elapsed);
   last=now;
   if(!reduced)time.value+=dt;
   const moved=flags.skipCamera?false:measure("camera/collision",()=>camera.update(dt));
   // Camera pose is stable after its update for this frame. Share snapshots
   // across consumers instead of allocating the same placement repeatedly.
   const position=camera.placement();
   const ecologyPosition=camera===walk?{...position,firstPerson:true}:position;
   const effectsMoved=measure("harvest",()=>effects.update(dt));
   const growing=flags.skipEcology?false:measure("farm",()=>outdoor.grow());
   if(!flags.skipEcology&&now-lastEcology>10000){lastEcology=now;for(const id of world.regrowth()){plants.restore(id);dirty=true}const climate=refreshEnvironmentPreview();if(plants.setClimate?.(climate))dirty=true;groundSnow.value=climate.snow;groundWet.value=climate.moisture}
   if(growing&&profile.shadow)renderer.shadowMap.needsUpdate=true;
   const petStep=petCadence(dt,economy()?.10:0,dirty),wildStep=wildCadence(dt,economy()?.10:0,dirty);
   const animalMoved=flags.skipAnimals||petStep===null?false:measure("pets",()=>animals.update(position));
   if(!flags.skipWildlife&&wildStep!==null)measure("wildlife",()=>wildlife.update(wildStep,time.value,ecologyPosition,profile,reduced));
   wildlife.root.visible=!flags.hideWildlife;
   const viewChanged=interior&&measure('cutaway',()=>built.cutaway(interior.id,interior.floor,interior.cut,orbit.camera.position));
   const builtMoved=measure("construction",()=>{const legacy=built.advance(reduced?1:dt),fixed=estateScene.advance(reduced?1:dt);return legacy||fixed;});
   const villaClimate=previewClimate??world.climate(),daylight=villaClimate.daylight;
   measure('ambience',()=>ambience.update(position,villaClimate,shelteredSound));
   if(estateScene.setDaylight(daylight,villaClimate,time.value))dirty=true;
   if(measure('windowLighting',()=>built.windowLighting(furniture,daylight,villaClimate,time.value)))dirty=true;
   const characterMoved=flags.skipAnimals?false:measure("character",()=>{if(rehearsal){if(rehearsal.ready&&(!rehearsal.config.paused||dirty||!rehearsal.hasPose)){for(const [,a] of allActors())a.group.visible=false;tickTrial(dt);rehearsal.hasPose=true}return !rehearsal.config.paused}pair.step(dt);const animationBudget={economy:economy(),forcePose:fixedPhoto()||Boolean(hands||bedPair)};let moved=character.tick(dt,camera.camera,animationBudget);for(const guest of guests.values())moved=guest.tick(dt,camera.camera,animationBudget)||moved;pair.pose(camera.camera);if(bedPair){const aa=bedPair.map(actorFor);if(aa.every(a=>a?.snapshot().activity?.phase==='active'&&a.rig())){for(const a of aa){const spot=a.snapshot().activity.spot;const progress=Math.min(1,Math.abs(a.group.rotation.x)/(Math.PI/2));a.group.rotation.set(Math.PI/2*progress,spot.facing+Math.PI,0,'YXZ');a.group.position.y+=a.dimensions().height*.10*progress;a.group.updateMatrixWorld(true)}applyPairPose(aa,pairSpec('两人一起趴在床上'),photoClock,1)}else if(aa.some(a=>!a?.snapshot().activity||a.snapshot().activity.phase==='ended'))bedPair=null}
    if(hands){if(photo?.travel||!photo)photoClock+=dt;const aa=hands.map(actorFor);if(aa.every(a=>a?.rig()&&a.group.visible)){const near=Math.abs(aa[0].group.position.y-aa[1].group.position.y)<.22&&aa[0].group.position.distanceTo(aa[1].group.position)<1.0;handBlend+=(Number(near)-handBlend)*Math.min(1,dt*5);if(handBlend>.02)applyPairPose(aa,pairSpec('牵手看镜头'),photoClock,handBlend,true)}}
    
    if(photo&&!photo.free&&!photo.travel){photoClock=photo.freeze?Math.min(1.25,photoClock+dt):photoClock+dt;const list=photo.keys.map(actorFor).filter(Boolean);for(const [i,a] of list.entries()){a.setPhotoExpression(photo.expressions[i]||'auto');const gaze=Array.isArray(photo.gaze)?photo.gaze[i]:photo.gaze;if(gaze!=='natural')a.setGaze(gaze==='partner'&&list[1-i]?list[1-i].rig()?.head():camera.camera.position);if(list.length===1)applyPhotoPose(a,null,photo.pose,i,photoClock,Math.min(1,photoClock/.55),camera.camera,gaze)}}
    if(viewMode==='first'&&options.playerControl)character.group.visible=false;else if(viewMode==='third'&&walk.arm()<.28)character.group.visible=false;return moved});
   const outdoorMotion=measure('outdoorActivity',()=>outdoor.animateActivity(allActors(),dt));
   const furnitureMoved=measure("furniture",()=>furnishing.tick(reduced?1:dt,position,time.value,new Set(allActors().map(([,actor])=>actor.snapshot().activity).filter(a=>a?.phase==='active'&&a.spot?.bed).map(a=>a.id)),outdoor.lightCandidates(daylight,position),interior,daylight));
   if(builtMoved||viewChanged)renderer.shadowMap.needsUpdate=true;
   active=Boolean(outdoorMotion||moved||effectsMoved||builtMoved||furnishing.activeMotion()||characterMoved||fixedPhoto()&&!rehearsal&&!photo?.freeze);
   if(dirty||outdoorMotion||characterMoved||moved||growing||animalMoved||viewChanged||effectsMoved||builtMoved||furnitureMoved||!reduced){
    if(!lastPlants||position.firstPerson!==lastPlants.firstPerson||position.thirdPerson!==lastPlants.thirdPerson||
     Math.hypot(position.x-lastPlants.x,position.z-lastPlants.z,position.zoom-lastPlants.zoom)>.35){
     measure("vegetationLOD",()=>plants.update(ecologyPosition,profile));lastPlants=position;
    }
    if(camera===walk&&profile.shadow&&Math.hypot(shadowX-position.x,shadowZ-position.z)>10){
     shadowX=position.x;shadowZ=position.z;
     renderer.shadowMap.needsUpdate=true;
    }
    if(environmentCadence(dt,economy()?.08:0,dirty)!==null){const room=camera===walk?(built.daylightAt(position)??estateScene.daylightAt(position)):null;measure("environment",()=>environment.update(time.value,world.terrain,profile,reduced,{...ecologyPosition,climate:previewClimate,inside:!!room,windowExposure:room?.exposure,villaInterior:room?.villa,photoTarget:fixedPhoto()?(rehearsal?.origin??character.snapshot().at):null}));
    measure('water',()=>water.update?.(ecologyPosition,profile,reduced,previewClimate));}
    if(shores){measure('waterside',()=>shores.update(ecologyPosition,profile));shores.root.visible=!flags.hidePlants&&!flags.hideWaterside}
    plants.root.visible=!flags.hidePlants;water.root.visible=!flags.hideWater;landDisplay.visible=!flags.hideLand&&camera!==walk;landChunks.root.visible=!flags.hideLand&&camera===walk;
    if(flags.refreshShadows||(fixedPhoto()&&profile.shadow&&(!economy()||now-lastShadow>=400))){renderer.shadowMap.needsUpdate=true;lastShadow=now}
    profiler?.begin(now);
    profiler?.record("cpuUpdate",performance.now()-cpuStart);
    const traceSample=traceFrame<3||now-traceLast>=(options.diagnosticMode?1000:3000);
    const traceStart=traceSample?performance.now():0;
    if(traceSample)measure('traceStorage',()=>markHome('frame-submit',{frame:traceFrame,width:canvas.width,height:canvas.height,viewMode,overview:camera!==walk}));
    built.updateDetail(camera.camera,Boolean(photo));
    estateScene.updateDetail(camera.camera,Boolean(photo));
    const shadowRefresh=renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate;
    profiler?.record("shadowRefresh",Number(shadowRefresh));
    // GPU timer encloses rendering only, not diagnostic storage or resource traversal.
    profiler?.beginGPU();
    try{measure("renderSubmit",()=>renderer.render(scene,camera.camera))}finally{profiler?.endGPU()}
    if(traceSample){traceLast=now;const vegetation=plants.renderStats?.();markHome('frame-done',{frame:traceFrame,ms:performance.now()-traceStart,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,programs:renderer.info.programs?.length??0,vegetationTriangles:vegetation?.triangles??0,compactOverview:vegetation?.compactOverview??false,overviewTrees:vegetation?.overviewTreeCount??0})}
    if(traceSample&&now-traceResourcesAt>=(options.diagnosticMode?.startsWith('avatar-')?3000:10000)){traceResourcesAt=now;try{measure('resourceAudit',()=>markHome('resource-estimate',traceResourceBytes()))}catch{markHome('resource-estimate-error')}}
    traceFrame++;
    profiler?.record("cpuFrame",performance.now()-cpuStart);
    if(profiler){for(const [k,v] of Object.entries({drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,width:canvas.width,height:canvas.height,dpr:currentRatio}))profiler.record(k,v)}
    if(sample){
     const pos=position,avatar=character.snapshot();
     sample.camera+=Math.hypot(pos.x-sample.last.x,pos.z-sample.last.z);
     sample.rotation+=camera.camera.quaternion.angleTo(sample.lastRotation);sample.lastRotation.copy(camera.camera.quaternion);
     if(avatar.at&&sample.avatarLast)sample.avatar+=Math.hypot(avatar.at.x-sample.avatarLast.x,avatar.at.z-sample.avatarLast.z);
     sample.last=pos;sample.avatarLast=avatar.at;
    }
    if(!windowStart)windowStart=now;frames++;if(active)activeFrames++;
    if(now-windowStart>=2000){
     measuredFps=frames*1000/(now-windowStart);const activeWindow=activeFrames>=frames*.85;frames=activeFrames=0;windowStart=now;
     if(activeWindow&&!photo&&!rehearsal&&!options.fixedResolution&&options.diagnosticMode!=='fixed-quality'&&(quality==='auto'||mobile&&(quality==='low'||quality==='medium'))&&!plants.stats().pending){
      const next=adaptResolution(adaptation,now,measuredFps,renderScale,{target:profile.activeFps,allowTier:quality==='auto'&&!economy(),tier:autoIndex,maxTier:mobile?1:2});
      if(next.tier!==autoIndex){autoIndex=next.tier;renderScale=next.scale;applyQuality(quality)}
      else if(next.scale!==renderScale){renderScale=next.scale;resize()}
     }
    }
    measure('overlay',()=>overlay?.(project));
    profiler?.record('cpuFrameWithOverlay',performance.now()-cpuStart);
    if(profiler)profiler.record('scheduledFps',active?profile.activeFps:profile.idleFps);
    dirty=false;
   }
  }
  function resume(){
   if(disposed||lost||paused||document.hidden||options.deferFirstFrame&&!initialReady)return;
   if(loop.start()){last=0;frames=activeFrames=0;windowStart=0;dirty=true}
  }
  for(const event of ['pointerdown','pointermove','wheel','keydown']){
   stage.addEventListener(event,()=>{dirty=true;loop.wake()},{signal,passive:true});
  }
  canvas.addEventListener('webglcontextlost',event=>{
   if(disposed)return;
   markHome('webgl-context-lost',{width:canvas.width,height:canvas.height});
   event.preventDefault();photoJournal.event('context-lost',{width:canvas.width,height:canvas.height});if(sample)sample.contextLost=true;lost=true;photoPressure=true;stop();onStatus('3D 画面已暂停，正在等待浏览器恢复。',true);
  },{signal});
  canvas.addEventListener('webglcontextrestored',()=>{
   if(disposed)return;
   markHome('webgl-context-restored');
   lost=false;dirty=true;applyQuality(quality);renderer.shadowMap.needsUpdate=true;onStatus('');resume();
  },{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(sample)sample.interrupted=true;walk.stop();stop()}else resume()},{signal});
  window.addEventListener('pagehide',event=>{
   photoJournal.event('page-hide',{persisted:event.persisted});walk.stop();stop();
   // Safari can return to the same document after sharing a photo. Only the
   // app's abort signal owns renderer disposal; pageshow resumes the island.
  },{signal});
  window.addEventListener('pageshow',resume,{signal});
  observer=new ResizeObserver(resize);
  observer.observe(stage);observer.observe(canvas);
  setQuality(state.quality);
  camera.update(1);
  resume();
  function terrainRay(clientX,clientY){
   if(disposed||lost||paused)return null;
   const bounds=canvas.getBoundingClientRect();
   if(!bounds.width||!bounds.height)return null;
   const [px,py]=screenPoint(canvas,clientX,clientY);pointer.set(px/canvas.clientWidth*2-1,1-py/canvas.clientHeight*2);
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
   const house=pickStructure(raycaster);
   if(house)raycaster.far=Math.min(raycaster.far,house.distance);
   const facility=outdoor.pick(raycaster);
   if(facility)raycaster.far=Math.min(raycaster.far,facility.distance);
   const object=plants.pick(raycaster,effects.canPick);
   if((house||facility)&&!object)return null;
   if(object||!surface)return object;
   const {x,z}=surface.point;
   const range=Math.min(.72,surface.distance/canvas.clientHeight*9);
   return world.nearby(x,z,range).filter(o=>plants.canPick(o)&&effects.canPick(o)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]??null;
  }
  function ground(clientX,clientY){
   const hit=terrainRay(clientX,clientY);
   if(!hit?.surface)return null;
   const {surface,bounds}=hit;
   const {x,z}=surface.point;
   if(world.terrain.sample(x,z).y<=0)return null;
   return {x,z,radius:THREE.MathUtils.clamp(surface.distance/canvas.clientHeight*9,.78,1.43)};
  }
  function project(object,height){
   anchor.set(object.x,object.y+height,object.z).project(camera.camera);
   if(anchor.z<-1||anchor.z>1||Math.abs(anchor.x)>1.04||Math.abs(anchor.y)>1.04)return null;
   return {left:(anchor.x+1)*50,top:(1-anchor.y)*50};
  }
  function waterDistance(x,z){if(world.terrain.experimental)return world.terrain.waterDistance(x,z);return Math.min(Math.abs(pondDistance(x,z)),Math.abs(channelAt(x,z).edge),Math.abs(world.terrain.sample(x,z).shore))}
  function sampleContext(){
   const p=camera.placement(),avatar=character.snapshot(),near=buildings.filter(b=>Math.hypot(b.x-p.x,b.z-p.z)<15);
   const ids=new Set(near.map(b=>b.id));
   return {...p,firstPerson:viewMode==='first',thirdPerson:viewMode==='third',atSpawn:Math.hypot(p.x-spawnPoint.x,p.z-spawnPoint.z)<2,overview:camera===orbit&&Math.hypot(p.x,p.z)<2&&p.zoom>=(world.terrain.overviewSpan??overviewSpan)/(Math.tan(39*Math.PI/360)*Math.min(1,orbit.camera.aspect))-2,
    trees:world.nearby(p.x,p.z,12,'tree').length,waterDistance:waterDistance(p.x,p.z),
    nearBuildings:near.length,nearFurniture:furniture.items.filter(f=>ids.has(f.placement?.buildingId)).length,avatarReady:avatar.ready,avatarAt:avatar.at,
    quality,profile:{...profile},renderScale,ratio:currentRatio,nativeDpr:devicePixelRatio||1,buffer:[canvas.width,canvas.height],lod:plants.renderStats(),assets:plants.stats()};
  }
  const spawnPoint=walk.placement();
  function prepareScenario(id){
   if(id==='overview'){orbit.reset(true);orbit.update(1);dirty=true;return true}
   if(id==='spawn'){walk.bindActor(null);walk.reset();walk.update(1);dirty=true;return true}
   if(id!=='forest'&&id!=='water')return true;
   let best=null,score=-Infinity;
   for(let x=-(world.terrain.exploreRadius??65);x<=(world.terrain.exploreRadius??65);x+=3)for(let z=-(world.terrain.exploreRadius??65);z<=(world.terrain.exploreRadius??65);z+=3){
    const tile=world.terrain.sample(x,z);if(tile.y<.5||tile.shore<.5||!walkingContact(world,x,z))continue;
    const trees=world.nearby(x,z,12,'tree').length,water=waterDistance(x,z);
    const value=id==='forest'?trees+Math.min(water,10)*.1:water<4?10-water+Math.min(trees,8)*.1:-Infinity;
    if(value>score){score=value;best={x,z,yaw:.12}}
   }
   if(!best)return false;walk.bindActor(null);walk.reset(best);walk.update(1);dirty=true;return true;
  }
  function endTrial(){trialRequest++;if(!rehearsal)return;const old=rehearsal;rehearsal=null;if(old.floor){old.floor.removeFromParent();old.floor.geometry.dispose();old.floor.material.dispose()}for(const a of old.owned)a.dispose();for(const a of old.borrowed)a.endPreview();for(const [,a] of allActors())a.group.visible=a.snapshot().ready;dirty=true;resume()}
  function frameTrial(){if(!rehearsal)return;const {origin,config,actors}=rehearsal,h=Math.max(...actors.map(a=>a.dimensions().height));orbit.camera.fov=config.fov;orbit.camera.updateProjectionMatrix();orbit.focusActor(origin.x,origin.feet+h*(pairSpec(config.pose)?.motion==='prone'?config.height*.5:config.height),origin.z,Math.max(.8,config.distance),config.angle,config.elevation);dirty=true}
  function tickTrial(dt){const r=rehearsal;if(!r?.ready)return;const {actors,config,origin}=r;r.time=trialTime(r.time,dt,config);const points=trialFormation(origin,actors.map(a=>({ ...a.dimensions(),...a.rig()?.measure?.()})),config,r.time);
   for(const [i,a] of actors.entries()){const p=points[i];a.setPairReaction?.(pairSpec(config.pose)?.motion==='pat'&&i===1?patReaction(r.time)*trialWeight(config.pose,r.time):0);a.previewPose(p,p.yaw,config.paused?0:dt*config.speed,config.pose,config.expressions[i]??'auto');a.group.visible=true;if(config.gaze[i]==='camera')a.setGaze(camera.camera.position);else if(config.gaze[i]==='partner'&&actors[1-i])a.setGaze(actors[1-i].rig()?.head());else a.setGaze(null)}
   const spec=pairSpec(config.pose);if(actors.length===2&&spec){applyPairPose(actors,spec,r.time,trialWeight(config.pose,r.time))}else{const a=actors[0];applyPhotoPose(a,null,config.pose,0,r.time,trialWeight(config.pose,r.time),camera.camera,config.gaze[0])}
  }
  return {
   async startRehearsal(config,looks,file){endTrial();if(!character.rig())throw Error('请先在角色设置加载麻薯素体');const token=++trialRequest;const actual=character.snapshot().at;if(!actual)throw Error('人物尚未加载');let origin=flatTrialOrigin(world,[actual,spawnPoint],character.dimensions()),floor=null;
    if(!origin){origin={...actual,feet:Math.max(actual.feet,world.terrain.sample(actual.x,actual.z).y)+12};floor=new THREE.Mesh(new THREE.CircleGeometry(2.5,48),new THREE.MeshStandardMaterial({color:0xb4c8b3,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.set(origin.x,origin.feet-.015,origin.z);floor.receiveShadow=true;scene.add(floor)}
    const borrowed=[character],owned=[],actors=[character];character.beginPreview();rehearsal={actors,borrowed,owned,floor,config:{...config},origin:{...origin,yaw:character.snapshot().yaw},time:0,ready:false};
    try{if(looks.length===2){const existing=actorFor(config.partner);if(existing&&existing!==character&&existing.rig()){existing.beginPreview();borrowed.push(existing);actors.push(existing)}else{if(!file)throw Error('请先加载麻薯素体');if(mobile&&allActors().filter(([,a])=>a.snapshot().ready).length>=3)throw Error('当前已加载多位人物，请选择岛上已有角色试演，避免手机内存不足');const a=createCharacter3D(scene,world,()=>{dirty=true;resume()},{player:true});owned.push(a);await a.useLocal(file,actual,{deferLook:true});if(token!==trialRequest)return false;await a.setLook(looks[1],{strict:true});if(token!==trialRequest)return false;a.enable(true,actual);a.beginPreview();actors.push(a)}}
     if(token!==trialRequest)return false;rehearsal.ready=true;frameTrial();resume();return true
    }catch(e){if(token===trialRequest)endTrial();throw e}},
   configureRehearsal(config){if(!rehearsal)return;const old=rehearsal.config;rehearsal.config={...config};if(old.pose!==config.pose)rehearsal.time=0;if(Number.isFinite(config.seek)&&config.seek!==old.seek)rehearsal.time=config.seek;frameTrial()},
   endRehearsal(){endTrial();if(photo)applyQuality(quality)},
   readyFrame(){if(disposed)return false;initialReady=true;if(lost)return false;const p=character.snapshot();if(viewMode!=='overview'&&p.ready){walk.setMode(viewMode,{...p.at,yaw:Math.PI-p.yaw});camera.update(1)}else camera.update(1);initialReady=true;dirty=true;lastPlants=undefined;render(performance.now());resume();return true},
   standingPose(key){const a=actorFor(key),s=a?.snapshot();if(!s?.ready)return null;return safeActorPose(world,[{...s.at,yaw:s.yaw},spawnPoint],a.dimensions())},
   dispose,world,pick,ground,setQuality,setPowerSaving(value){if(powerSaving!==!!value)setQuality(quality,value)},prepareScenario,sampleContext,watersideStats:()=>shores?.stats()??{},
   qualityState:()=>({quality,autoIndex,renderScale,adaptation:{...adaptation}}),
   restoreQualityState(saved){if(!saved)return;({quality,autoIndex,renderScale,adaptation}=saved);adaptation={...adaptation,last:performance.now()};applyQuality(quality)},
   startPerformanceSample(){if(sample)return false;if(profiler)profiler.dispose();profiler=createRenderProfiler(renderer,true);const start=sampleContext();sample={start,at:performance.now(),camera:0,avatar:0,rotation:0,lastRotation:camera.camera.quaternion.clone(),last:camera.placement(),avatarLast:character.snapshot().at};profiler.reset();return true},
   finishPerformanceSample(){if(!profiler||!sample)return null;const end=sampleContext(),p=profiler.stats();const result={...p,start:sample.start,end,powerSaving,resourceEstimate:(()=>{try{return traceResourceBytes()}catch{return null}})(),motion:{camera:sample.camera,avatar:sample.avatar,rotationRadians:sample.rotation},interrupted:!!sample.interrupted,contextLost:!!sample.contextLost,resources:resourceSummary(sample.at,performance.now(),performance.getEntriesByType('resource')),...plants.renderStats(),buffer:[canvas.width,canvas.height],quality,ratio:currentRatio,nativeDpr:devicePixelRatio||1,renderScale,shadows:renderer.shadowMap.enabled,fps:measuredFps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};sample=null;if(options.playerControl)walk.bindActor(playerBinding);if(!options.diagnostics){profiler.dispose();profiler=null}return result},
   diagnostics:profiler?{avatarTarget:point=>character.go(point),stats:()=>({...profiler.stats(),...plants.renderStats(),buffer:[canvas.width,canvas.height],quality,ratio:currentRatio,renderScale,shadows:renderer.shadowMap.enabled}),set(flags={}){profiler.reset(flags);renderScale=flags.resolutionScale??1;resize();plants.setDiagnostic(flags);environment.setProfile({...profile,shadow:flags.hideShadows?0:profile.shadow},renderer);lastPlants=undefined;dirty=true;frames=0;windowStart=0},}:undefined,setAmbience:ambience.apply,async capturePhoto(){if(captureInFlight||photoEncoding)throw Error('正在保存上一张照片');if(disposed||lost||rehearsal)throw Error('当前画面不可拍摄，请稍候');if(!mobile)resize();if(photo)camera.update(.05);
    const budget=photoBudget({width:currentWidth,height:currentHeight,mobile,memory:navigator.deviceMemory,depth:photo?.depth,maxTexture:renderer.capabilities.maxTextureSize,pressure:photoPressure});captureInFlight=true;photoEncoding=true;let still;
    try{
     // Render/copy in this synchronous task. Never stop the real-time loop
     // for the asynchronous encoder or IndexedDB; no second WebGL target on mobile.
     const pixels=canvas.width*canvas.height,depth=budget.depth&&!mobile&&!photoPressure&&pixels<=1400000;
     if(profile.shadow)renderer.shadowMap.needsUpdate=true;
     photoJournal.mark('render',{width:canvas.width,height:canvas.height,pixels,depth,requestedDepth:budget.depth,textureCount:renderer.info.memory.textures,geometryCount:renderer.info.memory.geometries});
     if(depth){const p=photo.keys.map(actorFor).filter(Boolean).map(a=>a.group.position.clone().add(new THREE.Vector3(0,a.dimensions().height*.6,0)).applyMatrix4(camera.camera.matrixWorldInverse));const focus=p.length?p.reduce((n,v)=>n-v.z,0)/p.length:3;try{renderPhotoDepth(renderer,scene,camera.camera,focus,photo.depth)}catch(e){renderer.render(scene,camera.camera)}}else renderer.render(scene,camera.camera);
     photoJournal.mark('readback',{api:'bounded-canvas-copy',format:budget.format});
     still=snapshotFrame(canvas,{mobile,pressure:photoPressure,filter:photo?.filter});
     photoJournal.mark('release',{resource:'live-render',width:still.width,height:still.height});
     captureInFlight=false;dirty=true;resume();
     photoJournal.mark('encode',{width:still.width,height:still.height});
     const blob=await captureFrame(still,budget.format,budget.quality);photoJournal.mark('encoded',{bytes:blob.size});return blob;
    }catch(e){photoPressure=true;throw e}finally{if(still)still.width=still.height=1;photoJournal.mark('release',{resource:'photo-buffer'});captureInFlight=false;photoEncoding=false;if(!disposed){dirty=true;resume()}}},renderStats(){return {powerSaving,frameBudget:{active:profile.activeFps,idle:profile.idleFps,pixels:profile.dprPixels,shadows:profile.shadow},playerAnimation:character.motionStats(),characters:allActors().filter(([,a])=>a.snapshot().ready).length,...plants.stats(),...wildlife.stats(),fps:measuredFps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}},
   characterEnable(value){const saved=readActorPose(state.characterPosition),p=character.snapshot().at??saved??spawnPoint;
    if(value){const pos=safeActorPose(world,[p,spawnPoint],character.dimensions(),(x,z,feet)=>blocked(primaryKey,x,z,feet));if(pos)character.enable(true,pos);else return false}else character.enable(false,p);dirty=true;return true},
   setCharacterPosition(pos){const p=safeActorPose(world,[pos,spawnPoint],character.dimensions(),(x,z,feet)=>blocked(primaryKey,x,z,feet));return p&&character.place(p,true)},
   locateActor(key){const actor=actorFor(key),a=actor?.snapshot();if(!a?.ready)return false;
    const target={x:a.at.x,y:a.at.feet+actor.dimensions().height*.70,z:a.at.z};let best={distance:0,angle:a.yaw,elevation:.28};
    for(const elevation of [.28,.62,1.02])for(let i=0;i<8;i++){const angle=a.yaw+i*Math.PI/4,direction={x:Math.sin(angle)*Math.cos(elevation),y:Math.sin(elevation),z:Math.cos(angle)*Math.cos(elevation)},distance=cameraArm(world,target,direction,3.4);if(distance>best.distance)best={distance,angle,elevation};if(distance>3.2)break}
    orbit.focusActor(target.x,target.y,target.z,best.distance,best.angle,best.elevation);dirty=true;return true},
   setRunning(value){walk.setRunning(value);dirty=true},
   seasonState(){return {current:world.climate().season,preview:previewSeason}},
   setSeasonPreview(season){previewSeason=seasonPreview(world.seed,season)?season:null;const c=refreshEnvironmentPreview();plants.setClimate?.(c);groundSnow.value=c.snow;groundWet.value=c.moisture;dirty=true;lastPlants=undefined;return c.season},
   environmentState(){return {...visualOverride}},
   setEnvironmentPreview(value){visualOverride=readEnvironmentPreview({...visualOverride,...value});const c=refreshEnvironmentPreview();plants.setClimate?.(c);groundSnow.value=c.snow;groundWet.value=c.moisture;dirty=true;lastPlants=undefined;loop.wake();return {...visualOverride}},
   getViewMode(){return viewMode},

   characterGo(x,y,options){if(pair.includes(primaryKey))pair.cancel();return character.go(ground(x,y),options)},
   travelPoint(point){if(!character.snapshot().ready)return false;const p=safeActorPose(world,[point],character.dimensions(),(x,z,feet)=>blocked(primaryKey,x,z,feet));if(!p||Math.hypot(p.x-point.x,p.z-point.z)>2)return false;if(pair.includes(primaryKey))pair.cancel();character.stopActivity(true);return character.place(p,true)},
   characterGoPoint(point){if(pair.includes(primaryKey))pair.cancel();return character.go(point)},
   characterSnapshot(){return character.snapshot()},
   characterActivity(id,name){
    if(!['双人野餐','玩跷跷板'].includes(name))return actFor(primaryKey,id,name);
    const p=character.snapshot().at,partner=allActors().filter(([key,a])=>key!==primaryKey&&a.snapshot().ready&&!a.snapshot().moving&&(!a.snapshot().activity||a.snapshot().activity.phase==='ended')).sort(([,a],[,b])=>Math.hypot(a.snapshot().at.x-p.x,a.snapshot().at.z-p.z)-Math.hypot(b.snapshot().at.x-p.x,b.snapshot().at.z-p.z))[0];
    if(!partner||!actFor(primaryKey,id,name))return false;
    if(!actFor(partner[0],id,name)){character.stopActivity(true);return false}return true;
   },
   setPrimaryIdentity(key){primaryKey=key||'primary'},
   async addResident(key,look,file,position,mode='mochi'){
    if(disposed||key===primaryKey||guests.has(key)||guestRequests.has(key))return false;
    const token={};guestRequests.set(key,token);const pos=usablePosition(key,position);if(!pos){guestRequests.delete(key);return false}
    const actor=createCharacter3D(scene,world,()=>{dirty=true},{textureBudget:mobile,diagnosticMode:options.diagnosticMode,peerBlocked:(x,z,feet,from)=>blocked(key,x,z,feet,from)});
    guests.set(key,actor);await actor.setLook(look);try{
     if(mode==='original'){actor.useOriginal(pos);actor.enable(true,pos)}else{if(!file)throw Error('本机人物素体尚未准备好');await actor.useLocal(file,pos,{deferLook:true});if(disposed||guestRequests.get(key)!==token)return false;if(!await actor.setLook(look,{strict:true}))throw Error('角色服装未同步');if(disposed||guestRequests.get(key)!==token)return false;actor.enable(true,pos)}
     return true;
    }catch(e){if(guests.get(key)===actor){actor.dispose();guests.delete(key)}throw e}finally{if(guestRequests.get(key)===token)guestRequests.delete(key)}
   },
   removeResident(key){guestRequests.delete(key);const a=guests.get(key);if(a){a.dispose();guests.delete(key);dirty=true}},
   actorKeys(){return allActors().map(([key])=>key)},
   actorSnapshot(key){return actorFor(key)?.snapshot()??null},
   actorLook(key,look){return actorFor(key)?.setLook(look,{strict:true})},
   actorAvailable(key){return actorFor(key)?.available()??Promise.resolve([])},
   companionHands(keys){hands=keys;if(!keys)handBlend=0},
   actorWalkGaze(key,point){actorFor(key)?.setWalkGaze(point)},
   photoBed(keys){
    if(keys.length!==2)return false;
    const snap=actorFor(keys[0])?.snapshot();if(!snap?.ready)return false;
    const beds=furniture.items.filter(r=>r.modelId==='double-bed'&&r.placement).map(r=>({id:r.id,details:furnitureSpots(furniture,sites,r.id,furnitureBlocks)})).filter(r=>r.details?.spots.length>=2&&Math.hypot(r.details.spots[0].entry.x-snap.at.x,r.details.spots[0].entry.z-snap.at.z)<4);
    for(const b of beds){if(actFor(keys[0],b.id,'躺下')){if(actFor(keys[1],b.id,'躺下')){bedPair=keys;return true;}actorFor(keys[0]).stopActivity()}}return false;
   },
   photoConfigure(config){
    if(!config){endTrial();pair.cancel();bedPair=null;for(const [,a] of allActors()){a.setPhotoExpression('auto');a.setGaze(null)}photo=null;renderer.toneMappingExposure=1.07;photoFill.intensity=0;photoRim.intensity=0;applyQuality(quality);orbit.camera.fov=39;orbit.camera.updateProjectionMatrix();dirty=true;return}
    const list=config.keys.map(actorFor).filter(a=>a?.snapshot().ready);if(!list.length)return false;
    if(photo?.pose!==config.pose)photoClock=0;
    for(const k of photo?.keys??[])if(!config.keys.includes(k)){actorFor(k)?.setPhotoExpression('auto');actorFor(k)?.setGaze(null)}const entering=!photo,travelChanged=Boolean(photo?.travel)!==Boolean(config.travel);photo=config;renderer.toneMappingExposure=.96;photoFill.intensity=.14+(config.fill??0)*.65;photoRim.intensity=.18+(config.fill??0)*.35;photoRim.color.set(config.filter==='cool'?0xcfe4ff:config.filter==='warm'?0xffd3a0:0xffeee0);if(entering||travelChanged)applyQuality(quality);
    if(config.travel){for(const a of list){a.setPhotoExpression('auto');a.setGaze(null)}dirty=true;return true}
    const points=list.map(a=>a.snapshot().activity?.phase==='active'?{...a.snapshot().activity.spot,feet:a.snapshot().activity.spot.y}:a.snapshot().at);
    const center=points.reduce((p,q)=>({x:p.x+q.x/points.length,z:p.z+q.z/points.length,y:p.y+q.feet/points.length}),{x:0,y:0,z:0});
    const spread=Math.max(...points.map(p=>Math.hypot(p.x-center.x,p.z-center.z)));
    const height=Math.max(...list.map(a=>a.dimensions().height));
    const target={x:center.x,y:center.y+height*config.height,z:center.z};
    orbit.camera.fov=config.fov;orbit.camera.updateProjectionMatrix();
    const a=config.angle,e=config.elevation,direction={x:Math.sin(a)*Math.cos(e),y:Math.sin(e),z:Math.cos(a)*Math.cos(e)};
    const ideal=Math.max(config.distance,(spread+height*(config.framing==='close'?.27:config.framing==='half'?.39:.52))/Math.tan(config.fov*Math.PI/360)/Math.min(1,orbit.camera.aspect));
    const dist=cameraArm(world,target,direction,ideal);
    orbit.focusActor(target.x,target.y,target.z,dist,a,e);if(list.length===1&&(Array.isArray(config.gaze)?config.gaze[0]:config.gaze)!=='natural')list[0].faceYaw(a);pair.freeze(config.freeze)
    dirty=true;return true;
   },
   actorGo(key,point,options){if(pair.includes(key))pair.cancel();return actorFor(key)?.go(point,options)??false},
   preparePair(keys,name,options){return pair.prepare(keys,name,options)},beginPair(plan){return pair.begin(plan)},pairProgress(){return pair.progress()},pairFailure(){return pair.failure()},cancelPair(){pair.cancel();bedPair=null},
   releasePhotoMovement(){pair.cancel();bedPair=null;hands=null;walk.stop();character.stopActivity(true);character.endDrive();if(options.playerControl)walk.bindActor(playerBinding);paused=false;ambience.sleep(false);dirty=true;resume();loop.wake()},
   actorSetState(key,state){actorFor(key)?.setState(state)},actorWeather(key,rain){actorFor(key)?.setWeather(rain)},characterGesture(name,duration){return character.gesture(name,duration)},
   characterWorkGesture(name,p){const s=character.snapshot();if(s.ready&&!s.moving&&(!s.activity?.phase||s.activity.phase==='ended')&&p&&Math.hypot(s.at.x-p.x,s.at.z-p.z)<1.6){character.face(p);return character.gesture(name,1.5)}return false},
   actorGesture(key,name,duration){actorFor(key)?.gesture(name,duration);dirty=true},
   actorFace(key,point){const actor=actorFor(key);actor?.face(point);actor?.setGaze({...point,y:(point.feet??0)+.83});dirty=true},
   actorActivity(key,id,name){return actFor(key,id,name)},
   actorStop(key,immediate=false){if(bedPair?.includes(key))bedPair=null;if(pair.includes(key))pair.cancel();actorFor(key)?.stopActivity(immediate)},
   actorPoint(key,preferred){return usablePosition(key,preferred)},
   pickActor(x,y){const ray=new THREE.Raycaster(),[px,py]=screenPoint(canvas,x,y);ray.setFromCamera(new THREE.Vector2(px/canvas.clientWidth*2-1,1-py/canvas.clientHeight*2),camera.camera);let best=null,dist=Infinity;for(const [key,a] of guests){if(!a.group.visible)continue;const sphere=new THREE.Sphere(a.group.position.clone().add(new THREE.Vector3(0,.55,0)),.64),point=ray.ray.intersectSphere(sphere,new THREE.Vector3());if(point){const d=point.distanceToSquared(ray.ray.origin);if(d<dist){dist=d;best=key}}}return best},
   characterStopActivity(){character.stopActivity()},
   characterAvailable(){return character.available()},
   characterLook(value){dirty=true;return character.setLook(value)},
   async characterLocal(file){const before=character.snapshot(),saved=readActorPose(state.characterPosition),info=await character.useLocal(file,before.ready?before.at:saved??spawnPoint,{deferLook:true});if(info&&!before.ready&&saved){const p=safeActorPose(world,[saved,spawnPoint],character.dimensions(),(x,z,feet)=>blocked(primaryKey,x,z,feet));if(p)character.place(p,true)}dirty=true;resume();return info},
   characterOriginal(){character.useOriginal(character.snapshot().at??readActorPose(state.characterPosition)??spawnPoint)},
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
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.4+walk.arm());
    const house=pickStructure(raycaster),facility=outdoor.pick(raycaster);
    if(house)raycaster.far=Math.min(raycaster.far,house.distance);
    if(facility)raycaster.far=Math.min(raycaster.far,facility.distance);
    return animals.pick(raycaster);
   },
   previewOutdoor(row,valid){outdoor.preview(row,valid);dirty=true},
   pickOutdoor(x,y){
    const hit=terrainRay(x,y);
    if(!hit)return null;
    if(hit.surface)raycaster.far=Math.min(raycaster.far,hit.surface.distance+.15);
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.4+walk.arm());
    const house=pickStructure(raycaster);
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
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.4+walk.arm());
    const structure=pickStructure(raycaster);
    return structure?.benchId?null:structure;
   },
   pickFurniture(x,y,options={}){
    if(!terrainRay(x,y))return null;
    if(camera===walk)raycaster.far=Math.min(raycaster.far,4.2+walk.arm());
    const house=pickStructure(raycaster);
    if(house)raycaster.far=Math.min(raycaster.far,house.distance+.025);
    const item=furnishing.pick(raycaster,options);
    if(!item&&!options.buildingId&&house?.benchId)return {...house,row:{id:house.benchId,modelId:'bench'}};
    return item;
   },
   furnitureRay(x,y,house){
    if(!terrainRay(x,y))return null;
    const {origin,direction}=raycaster.ray;
    const [u,v]=localPoint(house,origin.x,origin.z),[dx,dz]=rotateXZ(direction.x,direction.z,-poseAngle(house));
    return {x:u,y:origin.y-house.y,z:v,dx,dy:direction.y,dz};
   },
   furnitureInteractionPoints(id){return activityDetails(id)},
   previewFurniture(row,house,local,valid){furnishing.preview(row,house,local,valid)},
   furniturePreviewReady(){return furnishing.ready()},
   setFurnitureDrag(value){furnitureDrag=value},
   indoorLocation(){
    if(camera!==walk)return null;
    const {x,z,feet}=walk.placement();
    for(const house of sites){
     if(house.fixedLayout){
      const [u,v]=localPoint(house,x,z);
      const floor=house.fixedLayout.levels.findIndex(s=>Math.abs(house.y+s.y-feet)<.2&&s.supports(u,v));
      if(floor>=0)return {house,floor};
      continue;
     }
     const [u,v]=localPoint(house,x,z),key=cellAt(house.plan.metric,u,v);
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
    if(slot.supports){
     for(let z=slot.anchor.z;z>=-1;z-=.8)for(let u=0;u<6;u+=.8){
      const [x,v]=worldPoint(house,u,z);
      if(slot.supports(u,z)&&!world.blocksStructure(x,v,desired,desired+1.65))return {x,z:v,yaw,feet:desired};
     }
     return null;
    }
    for(const key of Object.keys(slot.level.cells)){
     if(slot.holes.has(key)||slot.level.decks[key])continue;
     const [i,j]=cellPoint(key);
     for(const [a,b] of [[.5,.5],[.28,.28],[.72,.28],[.28,.72],[.72,.72]]){
      const [x,z]=worldPoint(house,...pointAt(slot.metric,i+a,j+b));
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
    const layout=building.fixedLayout??describePlan(building.plan);
    const {center,radius}=building.fixedLayout?{center:[0,floor?7:12],radius:22}:houseBounds(layout);
    const [x,z]=worldPoint(building,...center);
    estateScene.setView(building.fixedLayout?building.id:null,floor);
    const keepZoom=interior?.id===building.id;
    orbit.focusInterior(x,building.y+layout.levels[floor].y+.92,z,Math.max(5.5,radius*.86/(Math.tan(39*Math.PI/360)*Math.min(1,orbit.camera.aspect))),keepZoom);
    interior={id:building.id,floor,cut};furnishing.cutaway(interior);dirty=true;
   },
   focusFurnishing(house,floor,points){
    if(interior?.id!==house.id||!points.length)return;
    const xs=points.map(p=>p[1]),zs=points.map(p=>p[2]);
    const width=Math.max(...xs)-Math.min(...xs),depth=Math.max(...zs)-Math.min(...zs);
    const [x,z]=worldPoint(house,Math.min(...xs)+width/2,Math.min(...zs)+depth/2);
    const radius=Math.hypot(width,depth)*.5+1.6;
    orbit.focusInterior(x,house.y+furnitureLayout(house).levels[floor].y+.55,z,
     Math.max(6,radius/(Math.tan(orbit.camera.fov*Math.PI/360)*Math.min(1,orbit.camera.aspect))));
    orbit.tilt(1.32);dirty=true;
   },
   exitInterior(){
    if(!interior)return;
    interior=null;estateScene.setView(null,0);built.cutaway(null,0,'full',orbit.camera.position);orbit.exitInterior();furnishing.cutaway(null);dirty=true;
   },
   entry(id){return built.entry(id)??estateScene.entry(id)},
   estateOutsideEntry(id){return estateScene.outsideEntry(id)},
   walkTo(target){if(options.playerControl&&character.snapshot().ready){const p=safeActorPose(world,[{...target,yaw:character.snapshot().yaw},spawnPoint],character.dimensions(),(x,z,feet)=>blocked(primaryKey,x,z,feet));if(p)character.place(p,true)}walk.reset(target);walk.update(1);dirty=true},
   estateInteraction(id,key){
    const actors=allActors().map(([,a])=>{const p=a.snapshot();return p.ready&&p.at?{...p.at,...a.dimensions()}:null;}).filter(Boolean);
    if(camera===walk)actors.push({...walk.placement(),height:1.65,radius:.18});
    return estateScene.canToggle(id,key,actors);
   },
   observeEstate(id,floor){
    const record=estates.find(e=>e.id===id);if(!record)return;
    estateScene.setView(id,floor);furnishing.cutaway({id,floor});dirty=true;
   },
   restoreEstateView(){estateScene.setView(null,0);furnishing.cutaway(interior);dirty=true;},
   interaction(building,key){
    const opening=built.opening(building.id,key);
    if(!opening)return null;
    if(camera===walk&&opening.kind==='door'){
     const player=walk.placement(),slot=building.plan.levels[opening.levelIndex];
     const base=building.y+opening.floor;
     const [x,z]=localPoint(building,player.x,player.z);
     if(player.feet<base+slot.height&&player.feet+1.65>base){
      for(let i=0;i<=9;i++)if(blocksDoor(opening.edge,slot.height,doorTarget(opening.wall)*i/9,x,z,.18,opening.wall,building.plan.metric))return {blocked:true};
     }
    }
    return {field:opening.kind==='door'?'doors':'windows'};
   },
   setHarvestMode(enabled){harvesting=enabled},
   setOverlay(callback){overlay=callback;dirty=true},
   select(id){plants.select(id);dirty=true},
   previewEstateSite,
   previewHouse(plan,layout,pose,valid){
    if(disposed)return;
    built.preview(plan,layout,pose,valid);dirty=true;
   },
   cameraLocation(){return camera.placement()},
   focusConstruction(x,z,distance){orbit.focusPoint(x,z,distance);dirty=true},
   constructionGround(x,y){return terrainRay(x,y)?.surface?.point??null},
   constructionReady(){return !disposed&&!lost},
   terrainBrush(p){brush.visible=!!p;if(p){const points=[];for(let i=0;i<64;i++){const a=i*Math.PI/32,x=p.x+Math.cos(a)*p.radius,z=p.z+Math.sin(a)*p.radius;points.push(new THREE.Vector3(x,world.terrain.sample(x,z).y+.13,z))}brushGeometry.setFromPoints(points);brushGeometry.computeBoundingSphere()}dirty=true},
   apply(state,events,options={}){
    world.setEdits(state.objects);
    built.sync(state.buildings,options.builtId);
    const nextEstates=readEstates(state.estates),estateGeometryChanged=JSON.stringify(estates.map(({doors,...e})=>e))!==JSON.stringify(nextEstates.map(({doors,...e})=>e));
    const estateStateChanged=JSON.stringify(estates)!==JSON.stringify(nextEstates);
    estates=nextEstates;if(estateStateChanged){if(estateGeometryChanged)clearEstateGhost();estateScene.sync(estates);renderer.shadowMap.needsUpdate=true;}
    const changed=state.buildings!==buildings&&(
     state.buildings.length!==buildings.length||state.buildings.some(next=>{
      const old=buildings.find(item=>item.id===next.id);
      return !old||old.plan!==next.plan||old.x!==next.x||old.z!==next.z||old.y!==next.y||old.angle!==next.angle||old.foundation!==next.foundation;
     })
    );
    const nextFurniture=furnitureOf(state),furnitureChanged=nextFurniture!==furniture;
    const furnitureGeometryChanged=furnitureChanged&&(
     nextFurniture.items.length!==furniture.items.length||nextFurniture.items.some(row=>{
      const before=furniture.items.find(item=>item.id===row.id);
      return !before||before.modelId!==row.modelId||!!before.moon?.enabled!==!!row.moon?.enabled||JSON.stringify(before.placement)!==JSON.stringify(row.placement);
     }));
    if(changed||estateGeometryChanged)refreshExcavation(terrainStructures(state.buildings));
    if(estateGeometryChanged||buildings!==state.buildings)sites=furnitureSites(state.buildings,estates);
    buildings=state.buildings;furniture=nextFurniture;
    if(changed||estateGeometryChanged||furnitureGeometryChanged){character.stopActivity(true);for(const a of guests.values())a.stopActivity(true);furnitureBlocks=furnitureCollider(furniture,sites);}
    furnishing.sync(furniture,sites);
    const outsideChanged=outdoorOf(state).objects!==outside;
    outdoor.farm(outdoorOf(state).farm);
    animals.sync(outdoorOf(state));
    if(outsideChanged){outside=outdoorOf(state).objects;outdoor.sync(outside);renderer.shadowMap.needsUpdate=true}
    const updates=changed||estateGeometryChanged||outsideChanged?world.setCover(coverFor(buildings,outside)):new Set();
    for(const {object} of events)updates.add(object.id);
    for(const id of updates)plants.restore(id);
    if([...updates].some(id=>world.objects.get(id)?.parent)||events.some(({object,finished})=>finished&&object.kind==='tree'))plants.updateDrops();
    if(changed||estateGeometryChanged||outsideChanged){rebuildShores(buildings,outside);lastPlants=undefined}
    if(changed||estateGeometryChanged||outsideChanged||furnitureGeometryChanged){walk.revalidate();const st=character.snapshot();if(st.ready&&!walkingContact(world,st.at.x,st.at.z,st.at.feet,character.dimensions())){const p=safeActorPose(world,[{...st.at,yaw:st.yaw},spawnPoint],character.dimensions());if(p)character.place(p,true)}}
    if(!options.landClear)effects.play(events,world);
    dirty=true;
   },
   setViewMode(value){
    const next=['overview','first','third'].includes(value)?value:'overview';
    const before=viewMode,walking=next!=='overview',wasWalking=before!=='overview';
    if(options.playerControl)walk.bindActor(playerBinding);if(next===before)return;
    if(walking)estateScene.setView(null,0);
    if(interior&&walking){interior=null;estateScene.setView(null,0);built.cutaway(null,0,'full',orbit.camera.position);orbit.exitInterior();furnishing.cutaway(null)}
    const pose=character.snapshot();
    if(walking){orbit.exitActorFocus();if(!wasWalking&&pose.ready)walk.setMode(next,{...pose.at,yaw:Math.PI-pose.yaw});else walk.setMode(next)}
    else if(wasWalking&&pose.ready)orbit.focusPoint(pose.at.x,pose.at.z,18);
    viewMode=next;camera=walking?walk:orbit;orbit.setActive(!walking);walk.setActive(walking);
    environment.setFirstPerson(walking);water.setFirstPerson(walking);
    camera.update(.05);renderer.shadowMap.needsUpdate=true;shadowX=Infinity;shadowZ=Infinity;lastPlants=undefined;dirty=true;loop.wake();
   },
   setFirstPerson(value){this.setViewMode(value?'first':'overview')},
   reset(){if(viewMode!=='overview'&&options.playerControl&&character.snapshot().ready){const p=character.snapshot();walk.setMode(viewMode,{...p.at,yaw:Math.PI-p.yaw});walk.update(.05)}else camera.reset();dirty=true},
   setPaused(value){paused=value;ambience.sleep(value);if(value){walk.stop();stop()}else resume()},

  };
 }catch(error){
  markHome('scene-error');dispose();
  throw error;
 }
}

