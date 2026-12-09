import * as T from '../park-vendor/three.module.js';
import {loadAvatarModel,instantiateAvatar,applyAvatarLook,disposeAvatar} from '../avatar-model.mjs?v=04';
import {characterPath} from './character-path.mjs?v=1';
import {walkingContact} from './walk-contact.mjs?v=1';
import {loadLocalMochi} from './local-vrm.mjs?v=4';
const originalDimensions={height:1.70,radius:.24};
export function createCharacter3D(scene,world,changed){
 const group=new T.Group();group.visible=false;scene.add(group);
 let local,request=0,mode='mochi';
 let model,disposed=false,enabled=false,at=null,route=[],look,phase=0,tracks=[],clip,load;
 const active=()=>mode==='mochi'?local:model;
 const dimensions=()=>local?{height:local.height,radius:local.radius}:originalDimensions;
 const shadow=new T.Mesh(new T.CircleGeometry(.24,32),new T.MeshBasicMaterial({color:0x243521,transparent:true,opacity:.18,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;group.add(shadow);
 function initialize(){
  if(load)return;
  load=Promise.all([loadAvatarModel(),fetch(new URL('../park-assets/qq-original-walk.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('walk clip');return r.json()})]).then(([source,animation])=>{
   if(disposed)return;
   model=instantiateAvatar(source);clip=animation;model.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(model,true),scale=originalDimensions.height/(box.max.y-box.min.y);
   model.scale.setScalar(scale);model.position.y=-box.min.y*scale;group.add(model);model.visible=mode==='original';
   const bones=new Map();model.traverse(n=>{if(n.isBone)bones.set(n.name.replaceAll(' ', '_'),n)});
   tracks=Object.entries(clip.tracks).flatMap(([name,keys])=>{const bone=bones.get(name)||bones.get(name.replaceAll('.',''));return bone?[{bone,keys,rest:bone.quaternion.clone()}]:[]});
   applyAvatarLook(model,look);changed();
  }).catch(error=>{console.error('Homestead avatar failed',error);load=null;changed()});
 }
 function enable(value,position){enabled=value;if(value){if(mode==='original')initialize();if(!at){const c=walkingContact(world,position.x,position.z,undefined,dimensions());if(c)at={x:position.x,z:position.z,feet:c.feet}}}else route=[];changed()}
 function go(point){
  if(!enabled||!point||!active())return false;
  if(!at){const c=walkingContact(world,point.x,point.z,undefined,dimensions());if(!c)return false;at={...point,feet:c.feet};changed();return true}
  const next=characterPath(world,at,point,dimensions());if(!next)return false;route=next;changed();return true;
 }
 const q=new T.Quaternion(),nextQ=new T.Quaternion();
 function tick(dt){
  group.visible=Boolean(enabled&&at&&active());if(!group.visible)return false;
  const before=route.length;const speed=local?.speed??1.35;let budget=dt*speed,moving=false,distance=0;
  while(route.length&&budget>0){
   const p=route[0],dx=p.x-at.x,dz=p.z-at.z,d=Math.hypot(dx,dz);
   if(d<.001){at=p;route.shift();continue}
   const advance=Math.min(d,budget),x=at.x+dx*advance/d,z=at.z+dz*advance/d,c=walkingContact(world,x,z,at.feet,dimensions());
   if(!c){route=[];break}
   group.rotation.y=Math.atan2(dx,dz);at={x,z,feet:c.feet};phase+=advance/speed;distance+=advance;moving=true;budget-=advance;if(advance>=d-.001)route.shift();
  }
  group.position.set(at.x,at.feet,at.z);
  if(local){local.tick(dt,moving,distance);return true}
  for(const {bone,rest,keys} of tracks){
   bone.quaternion.copy(rest);
   if(moving){const frame=(phase%clip.duration)/clip.duration*(keys.length-1),i=Math.floor(frame);q.fromArray(keys[i]).slerp(nextQ.fromArray(keys[i+1]??keys[0]),frame-i);bone.quaternion.multiply(q)}
  }
  return Boolean(before||moving);
 }
 async function useLocal(file,position){
  const id=++request;
  const loaded=await loadLocalMochi(file);
  if(disposed||id!==request){loaded.dispose();return null}
  local?.dispose();local=loaded;mode='mochi';group.add(local.group);if(model)model.visible=false;
  route=[];if(!at||!walkingContact(world,at.x,at.z,at.feet,dimensions())){at=null;const c=walkingContact(world,position.x,position.z,undefined,dimensions());if(c)at={x:position.x,z:position.z,feet:c.feet}}
  changed();return local.info;
 }
 function useOriginal(position){
  request++;mode='original';local?.dispose();local=null;if(model)model.visible=true;route=[];
  if(at&&!walkingContact(world,at.x,at.z,at.feet,dimensions()))at=null;
  if(enabled)enable(true,position);changed();
 }
 return {snapshot:()=>({ready:Boolean(enabled&&at&&active()),at:at?{...at}:null}),enable,go,tick,useLocal,useOriginal,async wear(file){if(!local)throw Error('请先加载麻薯');const active=local;const result=await active.wear(file);if(active!==local)return false;changed();return result},undress(){local?.undress();changed()},async wearHair(file){if(!local)throw Error("请先加载麻薯");const active=local;const result=await active.wearHair(file);if(active!==local)return false;changed();return result},removeHair(){local?.removeHair();changed()},tintHair(color){local?.tintHair(color);changed()},setLook(value){look=value;if(model)applyAvatarLook(model,look);changed()},dispose(){disposed=true;request++;local?.dispose();if(model)disposeAvatar(model);group.removeFromParent();shadow.geometry.dispose();shadow.material.dispose()}};
}
