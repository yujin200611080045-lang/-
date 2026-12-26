import {bedMotion} from './bed-motion.mjs';
import {gaitAdvance} from './locomotion.mjs?v=3';
import {createSharedAvatar} from './shared-avatar.mjs?v=12';
import {seatedRig,activityArms,createActivityProp} from './activity-pose.mjs?v=4';
import {createHandProp,propKind} from './hand-props.mjs';
import {ease} from './motion-rig.mjs?v=10';
import * as T from '../park-vendor/three.module.js';
import {loadAvatarModel,instantiateAvatar,applyAvatarLook,disposeAvatar} from '../avatar-model.mjs?v=04';
import {characterPath} from './character-path.mjs?v=7';
import {safeActorPose} from './avatar-navigation.mjs?v=4';
import {walkingContact} from './walk-contact.mjs?v=5';
import {loadLocalMochi} from './local-vrm.mjs?v=51';
const originalDimensions={height:1.70,radius:.24};
const seatedPoint=(spot,mochi)=>{const front=mochi?Math.min(.25,Math.max(0,(spot.depth??.5)*.31)):0;return {x:spot.x+Math.sin(spot.facing)*front,z:spot.z+Math.cos(spot.facing)*front}};
export function createCharacter3D(scene,world,changed,{peerBlocked=()=>false,player=false,diagnosticMode='',textureBudget=false}={}){
 const group=new T.Group();group.visible=false;group.rotation.order='YXZ';scene.add(group);
 let local,shared,action=null,actionResult=null,afterExit=null,rig,rigRest=new Map(),request=0,mode='mochi';
 let paceFactor=1,doorWait=0,visualY=null,stairBlend=false;
 let animatedFrames=0,tickFrames=0,simSeconds=0,travelled=0;let animationDebt=0,animationDistance=0,blockedTime=0,gesture=null,prop=null,propName='',yaw=0,run=false,external=null,mental=null,gaze=null,pairAction=null,weatherRain=false,walkGaze=null;
 function clearProp(){if(prop){prop.userData.dispose();prop.removeFromParent();prop=null;propName=''}}
 let model,disposed=false,enabled=false,at=null,route=[],look,phase=0,tracks=[],clip,load,loadError='',manual=false;
 const active=()=>mode==='mochi'?local:model;
 const dimensions=()=>local?{height:local.height,radius:local.radius}:originalDimensions;
 const shadow=new T.Mesh(new T.CircleGeometry(.24,32),new T.MeshBasicMaterial({color:0x243521,transparent:true,opacity:.18,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;group.add(shadow);
 function releaseOriginal(){if(model)disposeAvatar(model);model=null;rig=null;rigRest.clear();tracks=[];clip=null;load=null}
 function initialize(){
  if(load||model)return;loadError='';const token=request;
  load=Promise.all([loadAvatarModel(),fetch(new URL('../park-assets/qq-original-walk.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('walk clip');return r.json()})]).then(([source,animation])=>{
   if(disposed||mode!=='original'||token!==request)return;
   model=instantiateAvatar(source);clip=animation;model.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(model,true),scale=originalDimensions.height/(box.max.y-box.min.y);
   model.scale.setScalar(scale);model.position.y=-box.min.y*scale;group.add(model);model.visible=mode==='original';
   const bones=new Map();model.traverse(n=>{if(n.isBone){bones.set(n.name.replaceAll(' ', '_'),n);rigRest.set(n,n.quaternion.clone())}});rig={hip:bones.get("pelvis"),arms:["R","L"].map(s=>["upper_arm","forearm","hand"].map(k=>bones.get(k+"."+s))),legs:["L","R"].map(side=>["thigh","shin","foot"].map(k=>bones.get(k+"."+side)))};
   tracks=Object.entries(clip.tracks).flatMap(([name,keys])=>{const bone=bones.get(name)||bones.get(name.replaceAll('.',''));return bone?[{bone,keys,rest:bone.quaternion.clone()}]:[]});
   applyAvatarLook(model,look);changed();
  }).catch(error=>{if(disposed||mode!=='original'||token!==request)return;console.error('Homestead avatar failed',error);loadError=error.message||'备用素体加载失败';load=null;changed()});
 }
 function place(position,force=false){
  const p=safeActorPose(world,[force?null:at,position],dimensions(),peerBlocked);
  if(!p)return false;
  if(!at||force){yaw=Number.isFinite(position?.yaw)?position.yaw:p.yaw;group.rotation.y=yaw}
  at={x:p.x,z:p.z,feet:p.feet};visualY=p.feet;stairBlend=false;group.position.set(at.x,at.feet,at.z);changed();return true;
 }
 function enable(value,position){enabled=value;if(value){if(mode==='original')initialize();if(!at||!walkingContact(world,at.x,at.z,at.feet,dimensions()))place(position)}else {route=[];stopActivity(true)}changed()}
 // Direct control shares the same position, collision contact and animation as navigation.
 function drive(x,z,running=false){
  if(!enabled||!active()||!at)return null;
  if(action?.phase==='active'||action?.phase==='exit'){if(action.phase==='active')stopActivity();return null}
  const contact=walkingContact(world,x,z,at.feet,dimensions());
  if(!contact){const possible=world.requestRouteDoor&&walkingContact(world,x,z,at.feet,{...dimensions(),routeDoors:true});if(possible)world.requestRouteDoor(x,z,possible.feet,possible.feet+dimensions().height,dimensions().radius);return null;}
  if(peerBlocked(x,z,contact.feet,at))return null;
  if(!manual){stopActivity(true);manual=true}
  const dx=x-at.x,dz=z-at.z,d=Math.hypot(dx,dz);if(d>.000001)yaw=Math.atan2(dx,dz);
  const travelled=(external?.distance??0)+d;at={x,z,feet:contact.feet};run=running;external={distance:travelled,yaw};changed();return contact;
 }
 function endDrive(){manual=false;run=false}
 function go(point,options={}){
  if(!enabled||!point||!active())return false;manual=false;
  if(action?.phase==='active'||action?.phase==='exit'){afterExit={point,options};stopActivity();return true}
  stopActivity(true);
  if(!at){const c=walkingContact(world,point.x,point.z,undefined,dimensions());if(!c)return false;at={...point,feet:c.feet};changed();return true}
  const next=characterPath(world,at,point,{...dimensions(),blocked:options.avoidPeers?peerBlocked:undefined,routeDoors:!!world.requestRouteDoor});if(!next)return false;route=next;run=options.run===true;paceFactor=Math.max(.45,Math.min(1.4,options.pace??1));changed();return true;
 }
 function stopActivity(immediate=false){doorWait=0;local?.setPairReaction(0);clearProp();gesture=null;pairAction=null;external=null;run=false;if(!action){route=[];afterExit=null;return}if(action){
  if(!immediate&&action.phase==='active'){action.phase='exit';action.elapsed=0;action.fromPosition=group.position.clone();action.fromTilt=group.rotation.x;action.fromPose=local?.rig.capture();route=[];changed();return}
  if(!immediate&&action.phase==='exit')return;
  actionResult={name:action.name,phase:'ended',id:action.id};action=null;route=[];group.rotation.x=0;shadow.visible=true;if(immediate)afterExit=null;changed()
 }}
 function activity(id,name,details){manual=false;
  if(!enabled||!active()||!at||!details?.actions.includes(name))return false;
  if(action?.phase==='active'||action?.phase==='exit')return false;
  stopActivity(true);
  for(const original of details.spots){
   const candidates=(original.entries??[original.entry]).slice().sort((a,b)=>name==='向后摊倒'&&(a===original.entry||b===original.entry)?Number(b===original.entry)-Number(a===original.entry):Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z));
   for(const candidate of candidates){
   const spot={...original,entry:candidate,exit:candidate};
   if(spot.mode==='lie'&&dimensions().height>spot.depth-.1)continue;
   const entry=walkingContact(world,spot.entry.x,spot.entry.z,spot.entry.feet,dimensions());
   if(!entry||peerBlocked(spot.entry.x,spot.entry.z,entry.feet)||Math.abs(entry.feet-spot.entry.feet)>.12||Math.hypot(spot.entry.x-at.x,spot.entry.z-at.z)>22)continue;
   if(spot.mode!=='stand'){
    const points=spot.mode==='lie'?[-.36,0,.36].map(k=>[spot.x+Math.sin(spot.facing)*dimensions().height*k,spot.z+Math.cos(spot.facing)*dimensions().height*k]):[[seatedPoint(spot,Boolean(local)).x,seatedPoint(spot,Boolean(local)).z]];
    if(points.some(([x,z])=>world.blocksStructure?.(x,z,spot.y+.025,spot.y+(spot.mode==='lie'?.42:dimensions().height*.65),{radius:dimensions().radius,ignoreFurniture:details.seatId??id})))continue;
   }
   const path=characterPath(world,at,spot.entry,{...dimensions(),step:.20,maxNodes:8000,routeDoors:!!world.requestRouteDoor});if(!path)continue;
   route=path;action={id,name,spot,seatId:details.seatId??id,phase:'approach',elapsed:0,duration:Math.min(details.durationSeconds??60,480)};actionResult=null;changed();return true;
  }}return false;
 }
 function mountProp(name,time,weight){
  if(!local||!propKind(name))return false;
  const data=local.prop(name,time,weight);if(!data)return false;
  if(propName!==name){clearProp();propName=name;prop=createHandProp(data.kind);local.group.add(prop)}
  prop.position.copy(data.position);prop.rotation.set(data.tilt,0,0);prop.userData.flip?.(time);return true
 }
 function formation(point,heading,dist,name){if(!at||!active())return false;at={...point};route=[];external={distance:dist,yaw:heading};yaw=heading;pairAction=name;return true}
 function finishFormation(){external=null;pairAction=null;gaze=null;local?.setPairReaction(0)}
 const q=new T.Quaternion(),nextQ=new T.Quaternion();
 function tick(dt,camera,{economy=false,forcePose=false}={}){
  group.visible=Boolean(enabled&&at&&active());if(!group.visible)return false;
  tickFrames++;simSeconds+=dt;const before=route.length;const speed=(local?.speed??1.35)*(run?2.04:1)*(!manual&&route.length?paceFactor:1);let budget=dt*speed,moving=Boolean(external?.distance>0),distance=external?.distance??0;if(external){yaw=external.yaw;external=null}
  while(route.length&&budget>0){
   const p=route[0],dx=p.x-at.x,dz=p.z-at.z,d=Math.hypot(dx,dz);
   if(d<.001){at=p;route.shift();continue}
   const advance=Math.min(d,budget),x=at.x+dx*advance/d,z=at.z+dz*advance/d,c=walkingContact(world,x,z,at.feet,dimensions());
   if(!c){
    const possible=world.requestRouteDoor&&walkingContact(world,x,z,at.feet,{...dimensions(),routeDoors:true});
    if(possible&&doorWait<5&&world.requestRouteDoor(x,z,possible.feet,possible.feet+dimensions().height,dimensions().radius)){doorWait+=dt;break}
    doorWait=0;route=[];break
   }
   doorWait=0;
   if(peerBlocked(x,z,c.feet)){blockedTime+=dt;if(blockedTime>1.3){route=[];blockedTime=0}break}blockedTime=0;
   yaw=Math.atan2(dx,dz);at={x,z,feet:c.feet};distance+=advance;moving=true;budget-=advance;if(advance>=d-.001)route.shift();
  }
  const turnError=Math.atan2(Math.sin(yaw-group.rotation.y),Math.cos(yaw-group.rotation.y));group.rotation.y+=turnError*(1-Math.exp(-dt*12));
  if(action&&action.phase==='approach'&&!route.length){
   if(Math.hypot(at.x-action.spot.entry.x,at.z-action.spot.entry.z)>.34){stopActivity()}else {action.phase='active';action.elapsed=0;action.startYaw=group.rotation.y;actionResult={id:action.id,name:action.name,phase:'active'};changed()}
  }
  if(action?.phase==='exit'){
   action.elapsed+=dt;const t=ease(action.elapsed/.58);group.position.copy(action.fromPosition).lerp(new T.Vector3(at.x,at.feet,at.z),t);group.rotation.x=action.fromTilt*(1-t);if(local){local.tick(dt,false,0,{state:mental});local.rig.mixPose(action.fromPose,t)}
   if(t>=1){const target=afterExit;stopActivity(true);if(target)go(target.point,target.options)}
   return true;
  }
  const stair=world.structureFloors?.(at.x,at.z)?.find(s=>s.mode==='stairs'&&Number.isFinite(s.visualFeet)&&Math.abs(s.feet-at.feet)<.02);
  if(stair){stairBlend=true;visualY=stair.visualFeet;}else if(stairBlend&&Number.isFinite(visualY)&&Math.abs(at.feet-visualY)<.25){visualY+=(at.feet-visualY)*(1-Math.exp(-dt*18));if(Math.abs(at.feet-visualY)<.005){visualY=at.feet;stairBlend=false;}}else{visualY=at.feet;stairBlend=false;}
  group.position.set(at.x,visualY,at.z);group.rotation.x=0;shadow.visible=true;shadow.position.y=.015+at.feet-visualY;
  const range=camera?camera.position.distanceTo(group.position):0;
  const projection=camera?group.position.clone().add(new T.Vector3(0,.5,0)).project(camera):null;
  group.visible=range<78&&(!projection||Math.abs(projection.x)<1.3&&Math.abs(projection.y)<1.4&&projection.z>-1&&projection.z<1);
  if(!group.visible&&!player&&!pairAction){animationDebt=0;animationDistance=0;clearProp();if(action?.phase==='active'){action.elapsed+=dt;if(action.elapsed>=action.duration)stopActivity(true)}return moving||before>0}
  animationDebt+=dt;animationDistance+=distance;const interactive=Boolean(moving||before||pairAction||gesture||forcePose||action?.phase==='active'&&action.elapsed<1.8);const animate=interactive&&(player||range<14||forcePose||pairAction)||(!economy&&(player||range<14))||animationDebt>=(range<14?.075:range<30?.12:.32);

  if(animate&&local)local.tick(animationDebt,moving,animationDistance,{running:run,gaitPhase:player?0:.29,gaitStrideScale:player?1:1.035,walkGaze,activity:action?.phase==='active'?action.name:pairAction,gesture:gesture?.name,gaze,state:mental,ground:(x,z)=>walkingContact(world,x,z,at.feet,{height:.1,radius:.015})?.feet});
  else if(animate&&!local){
   if(moving)phase+=gaitAdvance(animationDebt,animationDistance,clip?.duration??1.2,run);
  for(const {bone,rest,keys} of tracks){
   bone.quaternion.copy(rest);
   if(moving){const frame=(phase%clip.duration)/clip.duration*(keys.length-1),i=Math.floor(frame);q.fromArray(keys[i]).slerp(nextQ.fromArray(keys[i+1]??keys[0]),frame-i);bone.quaternion.multiply(q)}
  }
  }
  travelled+=distance;if(animate){animatedFrames++;animationDebt=0;animationDistance=0}
  if(action?.phase==='active'){
   const {spot}=action;action.elapsed+=dt;const t=ease(action.elapsed/.55);
   if(action.elapsed>=action.duration){stopActivity();return true}
   yaw=spot.facing;group.rotation.y+=Math.atan2(Math.sin(yaw-group.rotation.y),Math.cos(yaw-group.rotation.y))*(1-Math.exp(-dt*12));
   if(spot.mode==='lie'){
    const motion=bedMotion(action.elapsed,action.name==='向后摊倒'),progress=spot.bed?motion.travel:t;
    const heading=spot.facing;
    if(spot.bed){
     const start=action.startYaw??heading;
     const away=action.name==='向后摊倒'?Math.atan2(at.x-spot.x,at.z-spot.z):heading;
     const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
     group.rotation.y=start+delta(start,away)*motion.turn+delta(away,heading)*motion.travel;
    }
    group.rotation.x=-Math.PI/2*(spot.bed?motion.tilt:t);shadow.visible=false;
    group.position.set(T.MathUtils.lerp(at.x,spot.x+Math.sin(heading)*dimensions().height*.46,progress),T.MathUtils.lerp(at.feet,spot.y+.10,progress)+(spot.bed?motion.lift:0),T.MathUtils.lerp(at.z,spot.z+Math.cos(heading)*dimensions().height*.46,progress));
    if(animate&&local&&spot.bed&&action.name==='向后摊倒')local.gesture('摊倒',action.elapsed,motion.arms);
   }
   else if(spot.mode==='sit'){if(animate||!Number.isFinite(action.hip)){action.hip=local?local.seat(t,spot.ground):seatedRig(model,rig,rigRest,t,spot.ground)*model.scale.y+model.position.y}const hip=action.hip,seat=seatedPoint(spot,Boolean(local));if(Number.isFinite(hip)){shadow.visible=false;group.position.set(T.MathUtils.lerp(at.x,seat.x,t),T.MathUtils.lerp(at.feet,spot.y-hip+.06,t),T.MathUtils.lerp(at.z,seat.z,t))}}
   const name=action.name;
   if(animate&&['制作咖啡','烘焙','浇水'].includes(name)){if(local)local.arms(name,action.elapsed);else activityArms(model,rig?.arms,name,action.elapsed)}
   if(animate){if(!mountProp(name,action.elapsed,t)&&!local&&['阅读','学习','用餐','共同用餐','烹饪'].includes(name)){
    const hands=activityArms(model,rig?.arms,name,action.elapsed);if(hands.length){if(propName!==name){clearProp();propName=name;prop=createActivityProp(name);group.add(prop)}const p=hands[0].clone();if(hands.length>1&&['阅读','学习'].includes(name))p.lerp(hands[1],.5);group.updateMatrixWorld(true);prop.position.copy(group.worldToLocal(p));prop.position.z+=.05;prop.position.y+=.025}
   }}
   return moving||before>0||action.elapsed<1.8||Math.abs(turnError)>.02;
  }
  if(!gesture&&!pairAction&&moving&&weatherRain&&!world.structureFloors(at.x,at.z).length){if(animate)mountProp('撑伞',phase,1);return true}
  if(propName==='撑伞'&&!gesture)clearProp();
  if(gesture){gesture.elapsed+=dt;if(gesture.elapsed>=gesture.duration){gesture=null;clearProp()}else if(animate&&(!moving||gesture.name==='撑伞')){const w=ease(Math.min(gesture.elapsed/.25,(gesture.duration-gesture.elapsed)/.28));if(local){local.gesture(gesture.name,gesture.elapsed,w);mountProp(gesture.name,gesture.elapsed,w)}else activityArms(model,rig?.arms,gesture.name,gesture.elapsed);return true}}
  return Boolean(before||moving||pairAction||Math.abs(turnError)>.02);
 }
 async function useLocal(file,position,{deferLook=false}={}){
  if(disposed)return null;
  const id=++request;
  const cancelled=()=>disposed||id!==request;
  let loaded;
  try{loaded=await loadLocalMochi(file,{diagnosticMode,textureBudget,cancelled})}
  catch(error){if(cancelled())return null;throw error}
  if(cancelled()){loaded.dispose();return null}
  stopActivity(true);shared?.dispose();local?.dispose();local=loaded;shared=createSharedAvatar(local,file,changed,{diagnosticMode});mode='mochi';loadError='';group.add(local.group);releaseOriginal();
  route=[];if(!at||!walkingContact(world,at.x,at.z,at.feet,dimensions())){at=null;place(position)}
  if(!deferLook){const applied=await shared.apply(look);if(disposed||id!==request)return null;if(!applied)throw Error('角色装扮尚未同步')}changed();return local.info;
 }
 function useOriginal(position){
  request++;stopActivity(true);mode='original';shared?.dispose();shared=null;local?.dispose();local=null;if(model)model.visible=true;else load=null;route=[];
  if(at&&!walkingContact(world,at.x,at.z,at.feet,dimensions()))at=null;
  if(enabled)enable(true,position);changed();
 }
 let previewSaved=null;
 function beginPreview(){if(previewSaved)return;previewSaved={position:group.position.clone(),rotation:group.quaternion.clone(),visible:group.visible,pose:local?.rig.capture(),gaze,propVisible:prop?.visible};if(prop)prop.visible=false}
 function previewPose(point,heading,dt,name,expression){if(!local)return;group.position.set(point.x,point.feet,point.z);group.rotation.set(0,heading,0);group.visible=true;local.setFacePreview(expression);local.tick(dt,false,0,{poseLocked:true,activity:name,state:mental});group.updateMatrixWorld(true)}
 function endPreview(){if(!previewSaved)return;const p=previewSaved;previewSaved=null;group.position.copy(p.position);group.quaternion.copy(p.rotation);group.visible=p.visible;local?.rig.mixPose(p.pose,0);local?.setFacePreview('auto');local?.setPairReaction(0);gaze=p.gaze;if(prop)prop.visible=p.propVisible??true;changed()}
 return {motionStats:()=>({tickFrames,animatedFrames,simSeconds,travelled}),group,beginPreview,previewPose,endPreview,rig:()=>local?.rig??null,setPhotoExpression:value=>local?.setFacePreview(value),setPairReaction:value=>local?.setPairReaction(value),setWalkGaze:p=>{walkGaze=p?new T.Vector3(p.x,p.y,p.z):null},dimensions,formation,finishFormation,setState(state){mental=state},setWeather(raining){weatherRain=Boolean(raining)},setGaze(p){gaze=p?new T.Vector3(p.x,p.y,p.z):null},gesture(name,duration=3){if(!enabled||!active())return false;gesture={name,elapsed:0,duration};changed();return true},face(point){if(at&&point)yaw=Math.atan2(point.x-at.x,point.z-at.z)},faceYaw(value){yaw=value},snapshot:()=>({ready:Boolean(enabled&&at&&active()),mode,loading:mode==='original'&&!model&&!!load,error:loadError,at:at?{...at}:null,moving:!!route.length||Boolean(external?.distance),yaw,pair:pairAction,prop:propName||null,gesture:gesture?.name??null,appearance:shared?.snapshot()??null,activity:action?{id:action.id,name:action.name,phase:action.phase,spot:action.spot,seatId:action.seatId}:actionResult}),activity,stopActivity,place,drive,endDrive,available:()=>shared?.available()??Promise.resolve([]),enable,go,tick,useLocal,useOriginal,async wear(file){if(!local)throw Error('请先加载麻薯');const active=local;const result=await active.wear(file);if(active!==local)return false;changed();return result},undress(){local?.undress();changed()},async wearHair(file){if(!local)throw Error("请先加载麻薯");const active=local;const result=await active.wearHair(file);if(active!==local)return false;changed();return result},removeHair(){local?.removeHair();changed()},tintHair(color){local?.tintHair(color);changed()},setLook(value,{strict=false}={}){look=value;if(model)applyAvatarLook(model,look);if(shared){const result=shared.apply(look);return strict?result:result.catch(e=>{console.warn('共享外观加载失败',e.message);return false})}changed();return Promise.resolve(true)},dispose(){if(disposed)return;disposed=true;enabled=false;request++;clearProp();shared?.dispose();local?.dispose();if(model)disposeAvatar(model);group.removeFromParent();shadow.geometry.dispose();shadow.material.dispose();group.clear();shared=null;local=null;model=null;rig=null;rigRest.clear();tracks=[];clip=null;load=null;route=[];action=null;actionResult=null;afterExit=null;previewSaved=null;external=null;at=null}};
}
