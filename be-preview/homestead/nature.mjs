import {landscapeView,landscapeLayerVisible} from './landscape-view.mjs';
import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import {disposeModelTemplate} from './model-template-disposal.mjs?v=1';
import {groundPlantHeight,landscapeTreeHeight} from './plant-scale.mjs?v=2';
import {trimLeafCards} from './leaf-card-trim.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {createVegetation} from './vegetation.mjs?v=17';
import {hash} from './terrain.mjs?v=6';
import {ecologyClimate} from './ecology.mjs?v=4';
import {bounds as sourceBounds} from './assets/nature/bounds.mjs';

const variants={
 tree:['CommonTree_3','CommonTree_5','Pine_5','TwistedTree_2'],
 shrub:['Bush_Common','Bush_Common_Flowers'],
 fern:['Fern_1','Plant_1_Big'],
 grass:['Grass_Common_Short','Grass_Wispy_Short'],
 flower:['Flower_3_Group','Flower_4_Group'],
 stone:['Rock_Medium_1','Rock_Medium_2','Rock_Medium_3'],
 moss:['Clover_1'], mushroom:['Mushroom_Common','Mushroom_Laetiporus'],
 log:['DeadTree_1'],
};
const height={tree:6.1,shrub:1.0,fern:.68,grass:.56,flower:.46,stone:.87,moss:.16,mushroom:.45,log:3.45};
const small=new Set(['grass','fern','flower','moss','mushroom']);
const lodModels=new Set(['CommonTree_3','CommonTree_5','Pine_5','TwistedTree_2','DeadTree_1','Bush_Common','Bush_Common_Flowers','Mushroom_Laetiporus','Grass_Common_Short','Grass_Wispy_Short','Flower_3_Group','Flower_4_Group','Fern_1','Plant_1_Big','Clover_1','Mushroom_Common']);
const farModels=new Set(['CommonTree_3','CommonTree_5','Pine_5','TwistedTree_2','DeadTree_1','Bush_Common','Bush_Common_Flowers']);
const url=name=>new URL('./assets/nature/'+name+'.gltf',import.meta.url).href;
const hidden=new THREE.Matrix4().makeTranslation(0,-800,0);
const priority=o=>hash(Math.round(o.x*100),Math.round(o.z*100),83);
const assetFor=o=>variants[o.kind]?.[o.variant%variants[o.kind].length];
export function createNatureVegetation(world,time,changed=()=>{},report=()=>{},options={}){
 const root=new THREE.Group(),drops=createVegetation(world,time,true),overhead=new THREE.Group(),walking=new THREE.Group();
 root.add(drops.root,overhead,walking);
 const loader=new GLTFLoader(),materials=new Map(),textures=new Map(),geometries=new Set(),sourceMaterials=new Set(),sourceTextures=new Set(),handles=new Map(),poses=new Map(),pending=new Set();
 const regions=new Map(),rows=new Map(),assetCache=new Map(),draws=[];
 const resident=new Set();let evictions=0;
 const regionEpoch=new WeakMap();
 const dummy=new THREE.Object3D(),matrix=new THREE.Matrix4(),growthScale=new THREE.Vector3(),climate=ecologyClimate(world.seed),tint=new THREE.Color(),warm=new THREE.Color('#ffe8a0');
 let trim={cards:0,areaBefore:0,areaAfter:0};
 let diagnostic={},disposed=false,selection=null,lastCamera,lastProfile,success=0,failed=0;
 function meshFor(object,group){
  const name=assetFor(object);if(!name)return;
  if(!group.has(name))group.set(name,[]);
  group.get(name).push(object);
 }
 for(const chunk of world.chunks.values()){
  const cell=options.chunkSize||15,x=Math.floor(chunk.x/cell),z=Math.floor(chunk.z/cell),key=x+':'+z;
  if(!regions.has(key))regions.set(key,{x:(x+.5)*cell,z:(z+.5)*cell,rows:new Map(),group:new THREE.Group(),built:new Set(),draws:[]});
  const region=regions.get(key);
  for(const o of chunk.objects)if(!o.parent){meshFor(o,rows);meshFor(o,region.rows)}
 }
 for(const region of regions.values()){region.group.visible=false;region.group.matrixAutoUpdate=false;walking.add(region.group)}
 function materialFor(source){
  const key=source.name;
  if(materials.has(key))return materials.get(key);
  const foliage=/Leaves|Pine|Grass|Flowers/i.test(key);
  // Leaf cards use vertex-lit, opaque alpha masks, not the full per-pixel PBR light loop.
  const material=foliage?new THREE.MeshBasicMaterial({name:key,map:source.map,color:source.color.clone(),vertexColors:source.vertexColors,side:THREE.DoubleSide,alphaTest:source.alphaTest?(/Flowers/i.test(key)?.22:.17):0,transparent:false,depthWrite:true}):source.clone();
  if(foliage){material.color.multiplyScalar(/Pine/.test(key)?1.45:/Leaves_NormalTree|Leaves_TwistedTree/.test(key)?1.24:1.06);if(key==='Grass')material.color.setRGB(.71,.92,.49)}
  else{material.roughness=.96;material.metalness=0;if(/Bark|Rocks/i.test(key)){material.side=THREE.FrontSide;material.alphaTest=0}}

  for(const prop of ['map','normalMap','alphaMap']){
   const tex=material[prop];if(!tex)continue;
   const name=tex.name||key+':'+prop;
   if(textures.has(name))material[prop]=textures.get(name);
   else textures.set(name,tex);
  }
  if(foliage){
   material.onBeforeCompile=shader=>{
    shader.uniforms.islandTime=time;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float islandTime;\nattribute float plantHeight;\nvarying float vLeafLight;')
     .replace('#include <begin_vertex>',`#include <begin_vertex>
       #ifdef USE_INSTANCING
       vec3 anchor=instanceMatrix[3].xyz;
       float gust=sin(islandTime*1.45+anchor.x*.16+anchor.z*.21);
       transformed.x+=gust*.035*max(0.0,position.y);
       transformed.z+=gust*.018*max(0.0,position.y);
       vec3 n=normalize(mat3(instanceMatrix)*normal);
       float sunDot=dot(n,normalize(vec3(-.48,.85,-.24)));
       vLeafLight=(.72+.38*max(0.,sunDot)+.20*max(0.,-sunDot))*(.86+.23*smoothstep(.14,.92,plantHeight));
       #else
       vLeafLight=1.;
       #endif`);
   };
   material.customProgramCacheKey=()=> 'homestead-vertex-lit-foliage-v3';
   // Neutral soft backlighting preserves the actual cutout texture and avoids black undersides.
   material.onBeforeCompile=((wind)=>shader=>{wind(shader);shader.fragmentShader=shader.fragmentShader
     .replace('#include <common>','#include <common>\nvarying float vLeafLight;')
     .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vLeafLight;')})(material.onBeforeCompile);
  }
  materials.set(key,material);return material;
 }
 async function load(name){
  if(assetCache.has(name))return assetCache.get(name);
  const task=modelDecodeQueue.run(()=>loader.loadAsync(url(name)),{priority:-3,cancelled:()=>disposed}).then(gltf=>{
   if(disposed){disposeModelTemplate(gltf.scene);return null}
   gltf.scene.updateMatrixWorld(true);
   const box=sourceBounds[name.replace(/_(lod|far)$/,'')];
   const bounds=box?new THREE.Box3(new THREE.Vector3(...box[0]),new THREE.Vector3(...box[1])):new THREE.Box3().setFromObject(gltf.scene);
   const size=bounds.getSize(new THREE.Vector3());
   const center=bounds.getCenter(new THREE.Vector3());const parts=[];
   gltf.scene.traverse(node=>{
    if(!node.isMesh)return;
    sourceMaterials.add(node.material);for(const value of Object.values(node.material))if(value?.isTexture)sourceTextures.add(value);
    // Source glTF is split into primitives by GLTFLoader. Keep original UVs and normals.
    const geometry=node.geometry.clone().applyMatrix4(node.matrixWorld);
    geometry.translate(-center.x,-bounds.min.y,-center.z);
    if(!options.disableTrim){const result=trimLeafCards(geometry,node.material.name);for(const k of Object.keys(trim))trim[k]+=result[k]}
    if(/Leaves|Pine|Grass|Flowers/i.test(node.material.name)){const pos=geometry.attributes.position;geometry.setAttribute('plantHeight',new THREE.BufferAttribute(Float32Array.from({length:pos.count},(_,i)=>Math.max(0,Math.min(1,pos.getY(i)/size.y))),1))}
    geometries.add(geometry);parts.push({geometry,material:materialFor(node.material)});
    node.geometry.dispose();
   });
   if(!parts.length||!(size.y>0))throw Error('Invalid source mesh '+name);
   success++;return {parts,size};
  }).catch(error=>{if(!disposed){failed++;report('自然素材加载失败：'+name,error)}return null});
  assetCache.set(name,task);return task;
 }
 function updateHandle(h,id){
  const growth=world.plantGrowth(id);
  const base=growth<1?matrix.copy(h.base).scale(growthScale.setScalar(growth)):h.base;
  h.mesh.setMatrixAt(h.index,poses.has(id)?new THREE.Matrix4().multiplyMatrices(poses.get(id),base):world.isActive(world.objects.get(id))?base:hidden);
  h.mesh.instanceMatrix.needsUpdate=true;
  h.mesh.setColorAt(h.index,tint.copy(h.color).lerp(warm,id===selection? .28:0));
  h.mesh.instanceColor.needsUpdate=true;
 }
 function createBatch(name,asset,items,group,records,tier){
  if(!asset||disposed||!items.length)return;
  const list=items.slice().sort((a,b)=>priority(a)-priority(b));
  for(const part of asset.parts){
   const mesh=new THREE.InstancedMesh(part.geometry,part.material,list.length);
   mesh.userData.ids=list.map(o=>o.id);mesh.matrixAutoUpdate=false;
   for(let i=0;i<list.length;i++){
    const o=list[i],size=asset.size;
    let scale=['grass','fern','flower'].includes(o.kind)?groundPlantHeight(o.kind,o.scale,o.variant)/size.y:(o.kind==='tree'&&world.terrain.horizontal?landscapeTreeHeight(o.variant,o.scale):height[o.kind]*o.scale)/size.y;
    dummy.position.set(o.x,o.y-.04,o.z);dummy.rotation.set(0,o.angle,0);dummy.scale.setScalar(scale);
    if(o.kind==='tree')dummy.scale.x=dummy.scale.z=scale*(world.terrain.horizontal?1.18:1.43);
    if(o.kind==='grass'){dummy.position.y=o.y;dummy.scale.x=dummy.scale.z=scale*1.06}
    if(o.kind==='moss')dummy.scale.x=dummy.scale.z=Math.min(scale,1.1*o.scale/Math.max(size.x,size.z));
    if(o.kind==='log'){dummy.rotation.set(0,o.angle,Math.PI/2,'YXZ');dummy.position.y+=.36*o.scale;dummy.scale.setScalar(scale*.75)}
    dummy.updateMatrix();
    const tone=.91+priority(o)*.09;
    const color=new THREE.Color(tone,tone,.94+.06*priority(o));
    if(o.kind==='flower'&&climate.season==='autumn')color.multiply(new THREE.Color('#eace9f'));
    if(o.kind==='flower'&&climate.season==='spring')color.multiply(new THREE.Color('#ffe7ef'));
    if(o.kind==='flower'&&climate.season==='winter')color.multiply(new THREE.Color('#d3e2ff'));
    const h={mesh,index:i,base:dummy.matrix.clone(),color};
    if(!handles.has(o.id))handles.set(o.id,[]);
    handles.get(o.id).push(h);mesh.setMatrixAt(i,h.base);mesh.setColorAt(i,h.color);
   }
   mesh.computeBoundingSphere();
   for(let i=0;i<list.length;i++){const id=list[i].id;const h=handles.get(id).at(-1);if(h.mesh===mesh)updateHandle(h,id)}
   mesh.castShadow=false;mesh.receiveShadow=!mesh.material.isMeshBasicMaterial;group.add(mesh);
   records.push({mesh,name,kind:list[0].kind,size:list.length,tier});
  }
 }
 function tierFor(name,wanted){
  if(!lodModels.has(name))return 'both';
  if(wanted==='far'&&!farModels.has(name))return 'low';
  return wanted;
 }
 function loadInto(group,records,built,name,items,wanted){
  const tier=tierFor(name,wanted),key=name+':'+tier;
  if(built.has(key))return;built.add(key);
  const epoch=regionEpoch.get(group)??0;
  const job=load(tier==='low'?name+'_lod':tier==='far'?name+'_far':name).then(asset=>{
   if(disposed||(regionEpoch.get(group)??0)!==epoch)return;createBatch(name,asset,items,group,records,tier);if(lastCamera)update(lastCamera,lastProfile);changed();
  });
  pending.add(job);job.finally(()=>pending.delete(job));
 }
 const overviewBuilt=new Set();
 function releaseRegion(region){
  regionEpoch.set(region.group,(regionEpoch.get(region.group)??0)+1);
  for(const {mesh} of region.draws){
   for(const id of mesh.userData.ids){const prior=handles.get(id);if(!prior)continue;const keep=prior.filter(h=>h.mesh!==mesh);if(keep.length)handles.set(id,keep);else handles.delete(id)}
   mesh.removeFromParent();mesh.dispose();
  }
  // Geometry, material and texture templates belong to the shared asset cache.
  region.draws.length=0;region.built.clear();region.detail=false;region.medium=false;region.group.visible=false;resident.delete(region);evictions++;
 }
 function applyQuality(records,distance,profile,walk,wanted){
  const available=new Map();
  for(const r of records){if(!available.has(r.name))available.set(r.name,new Set());available.get(r.name).add(r.tier)}
  for(const {mesh,name,kind,size,tier} of records){
   const near=distance<15,desired=tierFor(name,wanted.get(name)??'low'),options=available.get(name);
   const use=options.has(desired)?desired:['both','low','far','high'].find(t=>options.has(t));
   mesh.castShadow=Boolean(profile.shadow&&kind==='tree'&&walk&&near);
   mesh.visible=!(diagnostic.hideFoliage&&mesh.material.alphaTest>0&&!/Bark/i.test(mesh.material.name))&&tier===use&&(!small.has(kind)||distance<(world.terrain.horizontal?Math.min(profile.far,32):profile.far));
   const ratio=small.has(kind)?(walk&&near?1:walk&&distance<29?Math.max(kind==='fern'||kind==='flower'||kind==='moss'?.82:.72,profile.density):profile.density*(distance<36?.55:.18)):1;
   mesh.count=Math.min(size,Math.ceil(size*ratio));
  }
 }
 function update(camera,profile){
  if(disposed)return;lastCamera=camera;lastProfile=profile;const expanded=Boolean(world.terrain.horizontal),view=landscapeView(camera,profile),walk=expanded?view.local:Boolean(camera.firstPerson);
  drops.update(camera,profile);overhead.visible=!walk;walking.visible=walk;
  if(!walk){
   const wanted=new Map();
   for(const [name,items] of rows){
    const tier=camera.zoom<65&&profile.density>.65?'low':'far';
    wanted.set(name,tier);loadInto(overhead,draws,overviewBuilt,name,items,tier);
   }
   applyQuality(draws,camera.zoom*.48,profile,false,wanted);
  }else{
   const cell=options.chunkSize||15,loadRadius=profile.far+8,releaseRadius=loadRadius+Math.max(24,cell*2);
   const ordered=[];
   // Only enumerate cells inside the current view radius, not the entire island.
   for(let i=Math.floor((camera.x-loadRadius)/cell);i<=Math.floor((camera.x+loadRadius)/cell);i++)for(let j=Math.floor((camera.z-loadRadius)/cell);j<=Math.floor((camera.z+loadRadius)/cell);j++){
    const region=regions.get(i+':'+j);if(!region)continue;const d=Math.hypot(camera.x-region.x,camera.z-region.z);if(d<loadRadius)ordered.push([region,d]);
   }
   for(const region of resident){const d=Math.hypot(camera.x-region.x,camera.z-region.z);region.group.visible=d<loadRadius;if(d>releaseRadius)releaseRegion(region)}
   ordered.sort((a,b)=>a[1]-b[1]);
   for(const [region,d] of ordered){
    region.group.visible=true;resident.add(region);
    const detail=d<(region.detail?17:12)||profile.density>.65&&d<(region.detail?25:20);region.detail=detail;
    const medium=d<(region.medium?35:28);region.medium=medium;
    const wanted=new Map();
    for(const [name,items] of region.rows){
     if(expanded&&!landscapeLayerVisible(items[0].kind,d,view))continue;
     const tier=detail&&(!small.has(items[0].kind)||profile.density>.6)?'high':medium?'low':'far';
     wanted.set(name,tier);loadInto(region.group,region.draws,region.built,name,items,tier);
    }
    applyQuality(region.draws,d,profile,true,wanted);
   }
  }
 }
 function select(id){const before=selection;selection=id;for(const key of [before,id])for(const h of handles.get(key)??[])updateHandle(h,key);drops.select(id)}
 function pose(id,value){if(value)poses.set(id,value.clone());else poses.delete(id);for(const h of handles.get(id)??[])updateHandle(h,id);drops.pose(id,value)}
 function restore(id){poses.delete(id);for(const h of handles.get(id)??[])updateHandle(h,id);drops.restore(id)}
 function canPick(o){return world.isActive(o)&&(drops.canPick(o)||(handles.get(o.id)??[]).some(h=>h.index<h.mesh.count&&h.mesh.visible&&h.mesh.parent.visible&&h.mesh.parent.parent.visible)||o.kind==='grass'&&lastCamera?.firstPerson&&Math.hypot(lastCamera.x-o.x,lastCamera.z-o.z)<7)}
 function pick(raycaster,canSelect){
  const targets=[];root.traverseVisible(node=>{if(node.isInstancedMesh&&node.count&&node.userData.ids?.length)targets.push(node)});
  for(const hit of raycaster.intersectObjects(targets,false)){
   const o=world.objects.get(hit.object.userData.ids[hit.instanceId]);
   if(world.isActive(o)&&canSelect(o))return o;
  }
  return null;
 }
 function dispose(){
  if(disposed)return;disposed=true;drops.dispose();
  for(const geo of geometries)geo.dispose();
  for(const mat of [...materials.values(),...sourceMaterials])mat.dispose();
  const images=new Set();
  for(const tex of new Set([...textures.values(),...sourceTextures])){tex.dispose();for(const im of [].concat(tex.source?.data??[]))if(im&&typeof im.close==='function')images.add(im)}
  for(const im of images)im.close();
  root.traverse(node=>{if(node.isInstancedMesh)node.dispose()});
  for(const region of regions.values()){region.group.clear();region.rows.clear();region.draws.length=0;region.built.clear()}
  resident.clear();overhead.clear();walking.clear();root.clear();root.removeFromParent();
  for(const index of [materials,textures,handles,poses,regions,rows,assetCache])index.clear();
  for(const set of [geometries,sourceMaterials,sourceTextures,overviewBuilt,pending])set.clear();draws.length=0;lastCamera=null;lastProfile=null;
 }
 function renderStats(){const tiers={};let batches=0,instances=0,alphaBatches=0;root.traverseVisible(n=>{if(!n.isInstancedMesh)return;batches++;instances+=n.count;if(n.material.alphaTest>0)alphaBatches++});for(const records of [draws,...[...regions.values()].map(r=>r.draws)])for(const r of records){if(!r.mesh.visible||!r.mesh.parent.visible||!r.mesh.parent.parent.visible)continue;tiers[r.tier]=(tiers[r.tier]??0)+r.mesh.count}return {batches,instances,alphaBatches,tiers}}
 return {root,update,select,pose,restore,canPick,pick,renderStats,setDiagnostic(flags){diagnostic=flags;if(lastCamera)update(lastCamera,lastProfile)},updateDrops:drops.updateDrops,dispose,stats:()=>({loaded:success,failed,pending:pending.size,trim:{...trim},chunkSize:options.chunkSize||15,residentRegions:resident.size,evictedRegions:evictions})};
}
