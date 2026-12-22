import * as THREE from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {animalModels,mapAnimalClips,modelKey} from './animal-models.mjs?v=1';

const models=new Map(),loader=new GLTFLoader();
let contacts,contactUsers=0;

function contactResources(){
 if(contacts)return contacts;
 const width=32,pixels=new Uint8Array(width*width*4);
 for(let y=0;y<width;y++)for(let x=0;x<width;x++){
  const d=Math.hypot((x+.5)/width*2-1,(y+.5)/width*2-1);
  const offset=(y*width+x)*4;
  pixels.set([255,255,255,Math.round(255*Math.max(0,1-d)**2)],offset);
 }
 const map=new THREE.DataTexture(pixels,width,width);
 map.magFilter=map.minFilter=THREE.LinearFilter;
 map.needsUpdate=true;
 const geometry=new THREE.PlaneGeometry(2,2);
 const material=new THREE.MeshBasicMaterial({map,color:'#514832',transparent:true,opacity:.40,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 return contacts={map,geometry,material};
}

function releaseGLTF(scene){
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 scene.traverse(object=>{
  if(!object.isMesh)return;
  geometries.add(object.geometry);
  if(object.skeleton)skeletons.add(object.skeleton);
  for(const material of [].concat(object.material)){
   materials.add(material);
   for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
  }
 });
 for(const skeleton of skeletons)skeleton.dispose();
 for(const geometry of geometries)geometry.dispose();
 for(const material of materials)material.dispose();
 for(const texture of textures){texture.dispose();texture.source.data?.close?.()}
}

function fetchAsset(key){
 const entry={users:0,result:null};
 const config=animalModels[key];
 const url=new URL('./assets/animals/'+key+'.glb',import.meta.url).href;
 entry.promise=loader.loadAsync(url).then(({scene,animations})=>{
  scene.updateMatrixWorld(true);
  const clips=mapAnimalClips(animations,config),bounds=new THREE.Box3().setFromObject(scene,true);
  const size=bounds.getSize(new THREE.Vector3());
  if(!clips.idle||!clips.walk||!(size.y>0)){
   releaseGLTF(scene);
   throw new Error('动物文件缺少有效网格、待机或行走动画');
  }
  scene.traverse(object=>{
   if(!object.isMesh)return;
   for(const mat of [].concat(object.material)){
    if(mat.isMeshStandardMaterial){mat.roughness=Math.max(.75,mat.roughness);mat.metalness=0}
   }
  });
  const scale=config.height/size.y;
  entry.result={scene,clips,scale,center:bounds.getCenter(new THREE.Vector3()),bottom:bounds.min.y,
   extent:size.multiplyScalar(scale)};
  if(!entry.users)releaseGLTF(scene);
  return entry.result;
 });
 models.set(key,entry);
 return entry;
}

function cloneRig(source){
 const clone=source.clone(true),map=new Map();
 function link(a,b){
  map.set(a,b);
  for(let i=0;i<a.children.length;i++)link(a.children[i],b.children[i]);
 }
 link(source,clone);
 source.traverse(object=>{
  if(!object.isSkinnedMesh)return;
  const mesh=map.get(object),rig=object.skeleton;
  mesh.bind(new THREE.Skeleton(rig.bones.map(bone=>map.get(bone)),rig.boneInverses),object.bindMatrix);
 });
 return clone;
}

const poses={sleep:'rest',sit:'sit',lie:'rest',sun:'rest',groom:'rest',stretch:'greet',peck:'eat',
 root:'eat',roll:'rest',flutter:'greet'};

export function createPetResources(){
 const held=new Map(),instances=new Set();
 const contact=contactResources();
 contactUsers++;
 let closed=false;

 function load(row){
  if(closed)throw new Error('动物模型已关闭');
  const root=new THREE.Group(),parts=[],key=modelKey(row),config=animalModels[key];
  const shade=new THREE.Mesh(contact.geometry,contact.material);
  shade.rotation.x=-Math.PI/2;shade.position.y=.017;shade.visible=false;root.add(shade);
  let body,mixer,current,actions,distance=0,dead=false,frameTime=0;
  const height=config?.height??.6;
  const rig={root,parts,height,extent:new THREE.Vector3(height,height,height),status:'loading',key,
   motions:[],setDistance,animate,dispose};
  instances.add(rig);

  function bind(asset){
   if(dead)return false;
   const orientation=new THREE.Group(),offset=new THREE.Group();
   orientation.rotation.y=config.rotation;
   offset.position.set(-asset.center.x*asset.scale,-asset.bottom*asset.scale,-asset.center.z*asset.scale);
   body=cloneRig(asset.scene);
   body.scale.multiplyScalar(asset.scale);
   offset.add(body);orientation.add(offset);root.add(orientation);
   // Uniform scale keeps the proportions from the source model.
   const juvenile=Number.isFinite(row.birth)&&Date.now()-row.birth<43200000?.79:1;
   orientation.scale.setScalar(juvenile);
   rig.extent.copy(asset.extent).multiplyScalar(juvenile);
   if(Math.abs(Math.sin(config.rotation))>.5)[rig.extent.x,rig.extent.z]=[rig.extent.z,rig.extent.x];
   body.traverse(object=>{
    if(!object.isMesh)return;
    object.userData.animal=row.id;
    object.receiveShadow=true;
    if(object.isSkinnedMesh)object.frustumCulled=false;
    parts.push(object);
   });
   const {x,z}=rig.extent;
   shade.scale.set(Math.max(.14,x*.83),Math.max(.24,z*.72),1);
   mixer=new THREE.AnimationMixer(body);
   actions=Object.fromEntries(Object.entries(asset.clips).map(([name,clip])=>[name,mixer.clipAction(clip)]));
   rig.motions=Object.keys(actions);
   rig.status='ready';
   setDistance(distance);
   animate({dt:0,state:'idle',speed:0});
   return true;
  }

  function setDistance(value){
   distance=value;
   root.visible=value<120;
   shade.visible=Boolean(body)&&value<36;
  }

  function animate({dt=0,speed=0,state='idle',greeting=0,preview=false}={}){
   if(!mixer||!root.visible)return;
   const running=state==='run'||state==='follow'&&speed>.87;
   const locomotion=speed>.045;
   const intent=state==='swim'?(actions.swim?'swim':'idle'):locomotion
    ?running&&actions.run?'run':actions.amble&&speed<config.speed.walk*.79?'amble':'walk'
    :greeting>0&&actions.greet?'greet':poses[state]??state;
   const name=actions[intent]?intent:'idle',action=actions[name];
   if(action!==current){
    action.reset().setEffectiveWeight(1).play();
    if(current){current.fadeOut(.17);action.fadeIn(.17)}
    current=action;
   }
   const base=config.speed[name];
   if(base)action.setEffectiveTimeScale(preview?1:Math.max(.08,Math.min(3.8,speed/base)));
   else action.setEffectiveTimeScale(1);
   frameTime+=dt;
   if(preview||distance<24||frameTime>.18){mixer.update(frameTime);frameTime=0}
  }

  function dispose(){
   if(dead)return;
   dead=true;instances.delete(rig);
   if(mixer){mixer.stopAllAction();mixer.uncacheRoot(body)}
   body?.traverse(mesh=>{if(mesh.isSkinnedMesh)mesh.skeleton.dispose()});
   root.removeFromParent();parts.length=0;
  }
  if(!key){rig.status='missing';rig.ready=Promise.resolve(false);return rig}
  let entry=held.get(key);
  if(!entry){
   entry=models.get(key)??fetchAsset(key);
   entry.users++;held.set(key,entry);
  }
  rig.ready=entry.promise.then(bind).catch(error=>{
   if(!dead){rig.status='error';rig.error=error}
   return false;
  });
  return rig;
 }

 return {load,dispose(){
  if(closed)return;
  closed=true;
  for(const instance of instances)instance.dispose();
  for(const [key,entry] of held){
   if(--entry.users)continue;
   if(models.get(key)===entry)models.delete(key);
   if(entry.result)releaseGLTF(entry.result.scene);
  }
  held.clear();
  if(!--contactUsers){
   contact.map.dispose();contact.geometry.dispose();contact.material.dispose();contacts=null;
  }
 }};
}
