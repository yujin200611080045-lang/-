import {createSharedAvatar} from './shared-avatar.mjs?v=1';
import {seatedRig,activityArms,createActivityProp} from './activity-pose.mjs';
import * as T from '../park-vendor/three.module.js';
import {loadAvatarModel,instantiateAvatar,applyAvatarLook,disposeAvatar} from '../avatar-model.mjs?v=04';
import {characterPath} from './character-path.mjs?v=2';
import {walkingContact} from './walk-contact.mjs?v=5';
import {loadLocalMochi} from './local-vrm.mjs?v=18';
const originalDimensions={height:1.70,radius:.24};
export function createCharacter3D(scene,world,changed,{peerBlocked=()=>false}={}){
 const group=new T.Group();group.visible=false;scene.add(group);
 let local,shared,action=null,actionResult=null,afterExit=null,rig,rigRest=new Map(),request=0,mode='mochi';
 let animationDebt=0,animationDistance=0,blockedTime=0,gesture=null,prop=null,propName='';
 function clearProp(){if(prop){prop.userData.dispose();prop.removeFromParent();prop=null;propName=''}}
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
   const bones=new Map();model.traverse(n=>{if(n.isBone){bones.set(n.name.replaceAll(' ', '_'),n);rigRest.set(n,n.quaternion.clone())}});rig={hip:bones.get("pelvis"),arms:["R","L"].map(s=>["upper_arm","forearm","hand"].map(k=>bones.get(k+"."+s))),legs:["L","R"].map(side=>["thigh","shin","foot"].map(k=>bones.get(k+"."+side)))};
   tracks=Object.entries(clip.tracks).flatMap(([name,keys])=>{const bone=bones.get(name)||bones.get(name.replaceAll('.',''));return bone?[{bone,keys,rest:bone.quaternion.clone()}]:[]});
   applyAvatarLook(model,look);changed();
  }).catch(error=>{console.error('Homestead avatar failed',error);load=null;changed()});
 }
 function enable(value,position){enabled=value;if(value){if(mode==='original')initialize();if(!at){const c=walkingContact(world,position.x,position.z,undefined,dimensions());if(c)at={x:position.x,z:position.z,feet:c.feet}}}else {route=[];stopActivity(true)}changed()}
 function go(point){
  if(!enabled||!point||!active())return false;
  if(action?.phase==='active'||action?.phase==='exit'){afterExit=point;stopActivity();return true}
  stopActivity(true);
  if(!at){const c=walkingContact(world,point.x,point.z,undefined,dimensions());if(!c)return false;at={...point,feet:c.feet};changed();return true}
  const next=characterPath(world,at,point,dimensions());if(!next)return false;route=next;changed();return true;
 }
 function stopActivity(immediate=false){clearProp();gesture=null;if(!action){route=[];afterExit=null;return}if(action){
  if(!immediate&&action.phase==='active'){action.phase='exit';action.elapsed=0;action.fromPosition=group.position.clone();action.fromTilt=group.rotation.x;route=[];changed();return}
  if(!immediate&&action.phase==='exit')return;
  actionResult={name:action.name,phase:'ended',id:action.id};action=null;route=[];group.rotation.x=0;shadow.visible=true;if(immediate)afterExit=null;changed()
 }}
 function activity(id,name,details){
  if(!enabled||!active()||!at||!details?.actions.includes(name))return false;
  if(action?.phase==='active'||action?.phase==='exit')return false;
  stopActivity(true);
  for(const spot of details.spots){
   if(spot.mode==='lie'&&dimensions().height>spot.depth-.1)continue;
   const entry=walkingContact(world,spot.entry.x,spot.entry.z,spot.entry.feet,dimensions());
   if(!entry||Math.abs(entry.feet-spot.entry.feet)>.12||Math.hypot(spot.entry.x-at.x,spot.entry.z-at.z)>22)continue;
   if(spot.mode!=='stand'){
    const points=spot.mode==='lie'?[-.36,0,.36].map(k=>[spot.x+Math.sin(spot.facing)*dimensions().height*k,spot.z+Math.cos(spot.facing)*dimensions().height*k]):[[spot.x,spot.z]];
    if(points.some(([x,z])=>world.blocksStructure?.(x,z,spot.y+.025,spot.y+(spot.mode==='lie'?.42:dimensions().height*.65),{radius:dimensions().radius,ignoreFurniture:details.seatId??id})))continue;
   }
   const path=characterPath(world,at,spot.entry,{...dimensions(),step:.20,maxNodes:8000});if(!path)continue;
   route=path;action={id,name,spot,seatId:details.seatId??id,phase:'approach',elapsed:0,duration:Math.min(details.durationSeconds??60,480)};actionResult=null;changed();return true;
  }return false;
 }
 const q=new T.Quaternion(),nextQ=new T.Quaternion();
 function tick(dt,camera){
  group.visible=Boolean(enabled&&at&&active());if(!group.visible)return false;
  const before=route.length;const speed=local?.speed??1.35;let budget=dt*speed,moving=false,distance=0;
  while(route.length&&budget>0){
   const p=route[0],dx=p.x-at.x,dz=p.z-at.z,d=Math.hypot(dx,dz);
   if(d<.001){at=p;route.shift();continue}
   const advance=Math.min(d,budget),x=at.x+dx*advance/d,z=at.z+dz*advance/d,c=walkingContact(world,x,z,at.feet,dimensions());
   if(!c){route=[];break}
   if(peerBlocked(x,z,c.feet)){blockedTime+=dt;if(blockedTime>1.3){route=[];blockedTime=0}break}blockedTime=0;
   group.rotation.y=Math.atan2(dx,dz);at={x,z,feet:c.feet};phase+=advance/speed;distance+=advance;moving=true;budget-=advance;if(advance>=d-.001)route.shift();
  }
  if(action&&action.phase==='approach'&&!route.length){
   if(Math.hypot(at.x-action.spot.entry.x,at.z-action.spot.entry.z)>.34){stopActivity()}else {action.phase='active';action.elapsed=0;actionResult={id:action.id,name:action.name,phase:'active'};changed()}
  }
  if(action?.phase==='exit'){
   action.elapsed+=dt;const t=Math.min(1,action.elapsed/.42);group.position.copy(action.fromPosition).lerp(new T.Vector3(at.x,at.feet,at.z),t);group.rotation.x=action.fromTilt*(1-t);
   if(t>=1){const target=afterExit;stopActivity(true);if(target)go(target)}
   return true;
  }
  group.position.set(at.x,at.feet,at.z);group.rotation.x=0;shadow.visible=true;
  const range=camera?camera.position.distanceTo(group.position):0;
  const projection=camera?group.position.clone().add(new T.Vector3(0,.5,0)).project(camera):null;
  group.visible=range<78&&(!projection||Math.abs(projection.x)<1.3&&Math.abs(projection.y)<1.4&&projection.z>-1&&projection.z<1);
  if(!group.visible){animationDebt=0;animationDistance=0;clearProp();if(action?.phase==='active'){action.elapsed+=dt;if(action.elapsed>=action.duration)stopActivity(true)}return moving||before>0}
  animationDebt+=dt;animationDistance+=distance;const animate=range<14||animationDebt>=(range<30?.12:.32);

  if(animate&&local)local.tick(animationDebt,moving,animationDistance);
  else if(animate&&!local)
  for(const {bone,rest,keys} of tracks){
   bone.quaternion.copy(rest);
   if(moving){const frame=(phase%clip.duration)/clip.duration*(keys.length-1),i=Math.floor(frame);q.fromArray(keys[i]).slerp(nextQ.fromArray(keys[i+1]??keys[0]),frame-i);bone.quaternion.multiply(q)}
  }
  if(animate){animationDebt=0;animationDistance=0}
  if(action?.phase==='active'){
   const {spot}=action;action.elapsed+=dt;const t=Math.min(1,action.elapsed/.42);
   if(action.elapsed>=action.duration){stopActivity();return true}
   group.rotation.y=spot.facing;
   if(spot.mode==='lie'){group.rotation.x=-Math.PI/2*t;shadow.visible=false;group.position.set(T.MathUtils.lerp(at.x,spot.x+Math.sin(spot.facing)*dimensions().height*.46,t),T.MathUtils.lerp(at.feet,spot.y+.12,t),T.MathUtils.lerp(at.z,spot.z+Math.cos(spot.facing)*dimensions().height*.46,t))}
   else if(spot.mode==='sit'){if(animate||!Number.isFinite(action.hip)){action.hip=local?local.seat():seatedRig(model,rig,rigRest)*model.scale.y+model.position.y}const hip=action.hip;if(Number.isFinite(hip)){shadow.visible=false;group.position.set(T.MathUtils.lerp(at.x,spot.x,t),T.MathUtils.lerp(at.feet,spot.y-hip+.06,t),T.MathUtils.lerp(at.z,spot.z,t))}}
   const name=action.name;
   if(animate&&['阅读','学习','用餐','共同用餐','烹饪'].includes(name)){
    const hands=local?local.arms(name,action.elapsed):activityArms(model,rig?.arms,name,action.elapsed);
    if(hands.length){if(propName!==name){clearProp();propName=name;prop=createActivityProp(name);group.add(prop)}
     const p=hands[0].clone();if(hands.length>1&&['阅读','学习'].includes(name))p.lerp(hands[1],.5);
     group.updateMatrixWorld(true);prop.position.copy(group.worldToLocal(p));prop.position.z+=.05;prop.position.y+=.025;prop.rotation.x=['阅读','学习'].includes(name)?-.28:0;
    }
   }
   return true;
  }
  if(gesture){gesture.elapsed+=dt;if(gesture.elapsed>=gesture.duration)gesture=null;else if(!moving){if(local)local.arms(gesture.name,gesture.elapsed);else activityArms(model,rig?.arms,gesture.name,gesture.elapsed);return true}}
  return Boolean(local||before||moving);
 }
 async function useLocal(file,position){
  const id=++request;
  const loaded=await loadLocalMochi(file);
  if(disposed||id!==request){loaded.dispose();return null}
  stopActivity(true);shared?.dispose();local?.dispose();local=loaded;shared=createSharedAvatar(local,file,changed);void shared.apply(look).catch(e=>console.warn(e));mode='mochi';group.add(local.group);if(model)model.visible=false;
  route=[];if(!at||!walkingContact(world,at.x,at.z,at.feet,dimensions())){at=null;const c=walkingContact(world,position.x,position.z,undefined,dimensions());if(c)at={x:position.x,z:position.z,feet:c.feet}}
  changed();return local.info;
 }
 function useOriginal(position){
  request++;stopActivity(true);mode='original';shared?.dispose();shared=null;local?.dispose();local=null;if(model)model.visible=true;route=[];
  if(at&&!walkingContact(world,at.x,at.z,at.feet,dimensions()))at=null;
  if(enabled)enable(true,position);changed();
 }
 return {group,gesture(name,duration=3){gesture={name,elapsed:0,duration};changed()},face(point){if(at&&point)group.rotation.y=Math.atan2(point.x-at.x,point.z-at.z)},snapshot:()=>({ready:Boolean(enabled&&at&&active()),at:at?{...at}:null,moving:!!route.length,prop:propName||null,gesture:gesture?.name??null,appearance:shared?.snapshot()??null,activity:action?{id:action.id,name:action.name,phase:action.phase,spot:action.spot,seatId:action.seatId}:actionResult}),activity,stopActivity,available:()=>shared?.available()??Promise.resolve([]),enable,go,tick,useLocal,useOriginal,async wear(file){if(!local)throw Error('请先加载麻薯');const active=local;const result=await active.wear(file);if(active!==local)return false;changed();return result},undress(){local?.undress();changed()},async wearHair(file){if(!local)throw Error("请先加载麻薯");const active=local;const result=await active.wearHair(file);if(active!==local)return false;changed();return result},removeHair(){local?.removeHair();changed()},tintHair(color){local?.tintHair(color);changed()},setLook(value){look=value;if(model)applyAvatarLook(model,look);if(shared)return shared.apply(look).catch(e=>console.warn("共享外观加载失败",e.message));changed()},dispose(){disposed=true;request++;clearProp();shared?.dispose();local?.dispose();if(model)disposeAvatar(model);group.removeFromParent();shadow.geometry.dispose();shadow.material.dispose()}};
}
