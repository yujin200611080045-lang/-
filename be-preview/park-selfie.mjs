import * as T from './park-vendor/three.module.js';
import { createSelfieFraming, measureSelfieHead, selfiePresets } from './park-selfie-framing.mjs?v=06';

const up=new T.Vector3(0,1,0), turn=Math.PI*2;
const clamp=T.MathUtils.clamp, damp=T.MathUtils.damp;
const fingerRest=Array.from({length:5},()=>[0,0,0,0]);
const grip=[
 [.18,.25,.14,.12],[.30,.53,.35,0],[.34,.56,.37,0],[.38,.60,.39,0],[.42,.63,.42,0],
];
const curled=[.93,1.13,.71,0];
const gestures={
 peace:[[.30,.42,.28,.16],[-.15,-.08,-.07,.29],[-.13,-.11,-.07,-.21],curled,curled],
 heart:[[.15,.39,.14,.57],[.39,.77,.48,-.53],curled,curled,curled],
 pairHeart:[[.30,.20,.14,.37],[.30,.50,.41],[.23,.44,.32],[.24,.44,.35],[.35,.45,.37]],
};
export const gazeOptions=[['lens','镜头'],['screen','手机屏幕'],['mate','对方'],['away','别处'],['natural','自然']];
export const poseOptions=[['relaxed','自然'],['peace','比耶'],['heart','单手比心'],['cheek','托腮'],['tilt','歪头'],
 ['wave','挥手'],['lean','靠肩'],['shoulder','搂肩'],['waist','搂腰'],['pairHeart','合比心']];
const pairPoses=new Set(['lean','shoulder','waist','pairHeart']);

export function selfieHand(localMateX){
 // These assets face +Z, so the character's right hand is on -X.
 return localMateX>=0?0:1;
}

export function createParkSelfie(you,friend,lead,mate){
 const people=[you,friend], avatars=[lead,mate];
 const phone=new T.Group(), handset=new T.Group();
 phone.name='SelfieHandMount';handset.name='SelfiePhone';
 phone.add(handset);
 const heads=avatars.map(measureSelfieHead);
 const framing=createSelfieFraming(people,avatars,heads);

 const materials=[
  new T.MeshStandardMaterial({color:0x565d79,metalness:.24,roughness:.32}),
  new T.MeshBasicMaterial({color:0x6b83aa}),
  new T.MeshBasicMaterial({color:0x100e1e}),
  new T.MeshStandardMaterial({color:0xc7b1c9,metalness:.65,roughness:.26}),
 ];
 const geometries=[];
 function part(g,index,x,y,z){
  geometries.push(g);
  const mesh=new T.Mesh(g,materials[index]);mesh.position.set(x,y,z);handset.add(mesh);return mesh;
 }
 part(new T.BoxGeometry(.123,.218,.014),0,0,0,0);
 part(new T.BoxGeometry(.111,.190,.0016),1,0,-.004,.0076);
 part(new T.BoxGeometry(.028,.011,.001),2,0,.088,.0087);
 part(new T.SphereGeometry(.0055,12,6),3,.030,.090,.0087);
 part(new T.SphereGeometry(.016,12,6),3,-.031,.074,-.008);
 part(new T.SphereGeometry(.010,12,6),2,-.032,.075,-.019);
 const lens=new T.Object3D();lens.name='SelfieFrontLens';lens.position.set(.030,.090,.013);handset.add(lens);
 const upright=new T.Quaternion(),wristRotation=new T.Quaternion();
 const poses=avatars.map(()=>({strength:0,point:new T.Vector3(),pitch:0,yaw:0,roll:0,fingers:fingerRest.map(f=>f.slice())}));
 const rootQ=new T.Quaternion(),v=new T.Vector3(),scratch=new T.Vector3();
 const xAxis=new T.Vector3(),yAxis=new T.Vector3(),zAxis=new T.Vector3(),basis=new T.Matrix4();
 const gripPitch=.51,axisX=new T.Vector3(1,0,0),gripTilt=new T.Quaternion().setFromAxisAngle(axisX,-gripPitch);
 const wristGoal=new T.Vector3(),pole=new T.Vector3(),look=new T.Vector3();
 const leadHead=heads[0].head,mateHead=heads[1].head;
 const hatCenter=new T.Vector3(),mateCenter=new T.Vector3();
 const cameraPoint=new T.Vector3(),silhouette=new T.Vector3(),startArm=new T.Vector3();
 const localEye=new T.Vector3(),theirEye=new T.Vector3(),shared=new T.Vector3();
 const lensOffset=new T.Vector3(), elbow=new T.Vector3(), wrist=new T.Vector3();
 const shotPosition=new T.Vector3(), shotOrientation=new T.Quaternion(), extraDistance=new T.Vector3();
 const aspect=()=>settings.portrait?4/5:3/2;
 // The current asset exports each hand as a separate skinned mesh.
 const handMeshes=['AvatarSkin10','AvatarSkin09'].map(name=>lead.model.getObjectByName(name));
 const savedArm=[new T.Quaternion(),new T.Quaternion()];
 const viewShoulder=new T.Vector3(),viewWrist=new T.Vector3(),edgeNormal=new T.Vector3();
 const edgeTarget=new T.Vector3(),edgeCenter=new T.Vector3(),edgeRadius=new T.Vector3();
 const imageElbow=new T.Vector3();
 const observePoints=Array.from({length:5},()=>new T.Vector3());
 function localHeadWidth(i){
  return heads[i].modelWidth*avatars[i].model.scale.x*people[i].g.scale.x;
 }
 let opticalFov=47;
 let active=false,exiting=false,amount=0,grasp=0,hand=0,seated=false,elapsed=0;
 let stanceKey="",stanceTime=0;
 let baseYaw=0,scope='lens',orbiting=false,orbitYaw=-.90,orbitPitch=.30;
 let aimYaw=0,aimPitch=0,aimHeight=0,reach=0,phoneRoll=0,desiredHand=0;
 const settings={
  preset:'gentle',mode:'pair',hand:'right',side:'left',arrangement:'angle',spacing:.66,portrait:false,
  yaw:0,pitch:0,height:0,distance:0,turn:0,
  people:[{gaze:'lens',pose:'relaxed',body:0,head:0},{gaze:'lens',pose:'tilt',body:0,head:0}],
 };
 const current=()=>settings.mode==='pair';
 const sideSign=()=>settings.side==='left'?1:-1;

 function selectPreset(id){
  const preset=selfiePresets[id];
  if(!preset)return;
  settings.preset=id;
  Object.assign(settings,{mode:preset.mode,portrait:preset.portrait,arrangement:preset.arrangement,
   spacing:preset.spacing,yaw:0,pitch:0,height:0,distance:0});
  preset.poses.forEach((pose,i)=>{settings.people[i].pose=pose;settings.people[i].gaze='lens';});
 }
 function attach(index){
  phone.position.set(index===0?.018:-.018,.119,.002);
  phone.rotation.set(gripPitch,0,0);
  lead.armBones[index].wrist.add(phone);
  if(!orbiting)orbitYaw=index===0?-1.02:1.02;
 }
 function reset(){
  phone.visible=false;phone.removeFromParent();
  for(const index of [0,1])lead.setSelfieReach(index);
  for(const avatar of avatars)for(const index of [0,1])avatar.poseFingers(index,null,0);
  for(const person of people){person.hips.rotation.set(0,0,0);person.head.rotation.set(0,0,0)}
  active=exiting=false;amount=grasp=0;
 }
 function begin(onRide){
  if(active&&!exiting)return;
  active=true;exiting=false;seated=onRide;elapsed=0;scope='lens';orbiting=false;
  baseYaw=you.g.rotation.y;settings.turn=settings.yaw=settings.pitch=settings.height=0;
  stanceKey='';
  if(!amount){
   lead.eye.getWorldPosition(shotPosition);
   you.g.worldToLocal(friend.g.getWorldPosition(v));
   settings.side=v.x<-.06?'right':'left';
   aimYaw=aimPitch=aimHeight=reach=0;
   phoneRoll=settings.portrait?0:Math.PI/2;
   poses.forEach(p=>{p.strength=p.pitch=p.yaw=p.roll=0;p.fingers=fingerRest.map(f=>f.slice())});
   hand=current()?selfieHand(v.x):settings.hand==='left'?1:0;
   grasp=1;
   attach(hand);
  }
 }
 function close(){exiting=true}
 function switchView(next){scope=next}
 function move(dx,dy,span){
  if(scope==='inspect'&&orbiting){
   orbitYaw=(orbitYaw-dx*3.1/span)%turn;orbitPitch=clamp(orbitPitch+dy*2/span,-.12,.94);
   return;
  }
  settings.yaw=clamp(settings.yaw-dx*1.9/span,-.78,.78);
  settings.pitch=clamp(settings.pitch-dy*1.65/span,-1,1);
 }
 function zoom(delta){settings.distance=clamp(settings.distance+delta*1.65,-1,1)}
 function arrange(dt,allowed){
  const leadPrefs=settings.people[0],matePrefs=settings.people[1];
  const bodyTurn=settings.turn+leadPrefs.body;
  if(seated){
   you.hips.rotation.y=damp(you.hips.rotation.y,clamp(bodyTurn,-.60,.60)*amount,9,dt);
   friend.hips.rotation.y=damp(friend.hips.rotation.y,matePrefs.body*.66*amount,9,dt);
   return;
  }
  you.g.rotation.y=damp(you.g.rotation.y,baseYaw+bodyTurn,8,dt);
  for(const person of people){
   person.hips.rotation.x=damp(person.hips.rotation.x,0,10,dt);
   person.hips.rotation.y=damp(person.hips.rotation.y,0,10,dt);
   for(const joint of [...person.legs,...person.knees,...person.arms,...person.elbows]){
    const r=joint.rotation;
    r.set(damp(r.x,0,12,dt),damp(r.y,0,12,dt),damp(r.z,0,12,dt));
   }
  }
  if(!current()||exiting){stanceKey='';return}
  const closePose=selfiePresets[settings.preset].close;
  // Camera drag changes the lens and gaze, not the companion's world position.
  const key=[settings.preset,settings.side,settings.arrangement,settings.spacing,settings.portrait,bodyTurn].join('|');
  if(key!==stanceKey){stanceKey=key;stanceTime=2.4}
  if(stanceTime>0){
   stanceTime=Math.max(0,stanceTime-dt);
   placeCompanion(dt,allowed,closePose);
  }
  for(const [i,person] of people.entries()){
   const into=i===0?sideSign():-sideSign();
   const lean=settings.people[i].pose==='lean'&&stanceTime<.45;
   const tilt=lean?.16:closePose?(i===0?.065:.10):0;
   person.hips.rotation.z=damp(person.hips.rotation.z,-into*tilt*amount,9,dt);
  }
  const target=you.g.rotation.y+matePrefs.body+
   (settings.arrangement==='angle'?-sideSign()*(closePose?.30:.19):settings.arrangement==='stagger'?-sideSign()*.15:0);
  friend.g.rotation.y+=Math.atan2(Math.sin(target-friend.g.rotation.y),Math.cos(target-friend.g.rotation.y))*(1-Math.exp(-dt*8));
 }
 function placeCompanion(dt,allowed,closePose){
  const headClearance=(localHeadWidth(0)+localHeadWidth(1))*.5+(closePose?-.023:.012);
  const minSpace=headClearance/you.g.scale.x;
  const distance=clamp(settings.spacing,minSpace,Math.max(settings.portrait?.82:1.04,minSpace));
  const offset=closePose?-.16:settings.arrangement==='stagger'?-.28:settings.arrangement==='angle'?-.09:-.04;
  const lateral=sideSign()*Math.sqrt(Math.max(.25,distance*distance-offset*offset));
  const theta=Math.atan2(lateral,offset);
  const p=friend.g.position;
  you.g.worldToLocal(v.copy(p));
  if(Math.hypot(lateral-v.x,offset-v.z)<.001){stanceTime=0;return}
  const currentAngle=Math.atan2(v.x,v.z),startRadius=Math.hypot(v.x,v.z);
  const diff=Math.atan2(Math.sin(theta-currentAngle),Math.cos(theta-currentAngle));
  const orbitAngle=currentAngle+clamp(diff,-dt*3,dt*3);
  const radius=damp(startRadius,Math.hypot(lateral,offset)+.105*Math.sin(Math.abs(diff)/2),7,dt);
  you.g.localToWorld(v.set(Math.sin(orbitAngle)*radius,0,Math.cos(orbitAngle)*radius));
  const x=v.x,k=v.z;
  leadHead.localToWorld(hatCenter.set(0,.45,0));
  mateHead.localToWorld(mateCenter.set(0,.45,0));
  const vertical=hatCenter.y-mateCenter.y;
  const currentGap=hatCenter.distanceToSquared(mateCenter);
  const clear=(px,pz)=>{
   if(!allowed(px,pz)||Math.hypot(px-you.g.position.x,pz-you.g.position.z)<.57)return false;
   const hx=px-p.x+mateCenter.x-hatCenter.x,hz=pz-p.z+mateCenter.z-hatCenter.z;
   const separation=hx*hx+hz*hz+vertical*vertical;
   return separation>=headClearance*headClearance||separation>currentGap;
  };
  if(clear(x,k))p.set(x,p.y,k);
  else if(clear(p.x,k))p.z=k;
  else if(clear(x,p.z))p.x=x;
 }

 function update(dt,onRide,allowed){
  if(!active)return;
  seated=onRide;elapsed+=dt;
  amount=clamp(amount+dt*(exiting?-2.1:1.58),0,1);
  if(exiting&&amount===0){reset();return}
  arrange(dt,allowed);
  aimYaw=damp(aimYaw,clamp(settings.yaw,-.78,.78),8,dt);
  aimPitch=damp(aimPitch,settings.pitch,8,dt);
  aimHeight=damp(aimHeight,settings.height,8,dt);
  reach=damp(reach,settings.distance,8,dt);
  phoneRoll=damp(phoneRoll,settings.portrait?0:(hand===0?1:-1)*Math.PI/2,10,dt);
  desiredHand=settings.hand==='left'?1:0;
  if(current()){
   you.g.worldToLocal(friend.g.getWorldPosition(v));
   desiredHand=Math.abs(v.x)>.13?selfieHand(v.x):hand;
  }
  grasp=clamp(grasp+dt*(desiredHand===hand?2.6:-4),0,1);
  if(grasp===0&&hand!==desiredHand){hand=desiredHand;attach(hand)}
 }

 // The front lens is a child of the physical phone, which in turn belongs to the wrist.
 function useLens(camera){
  camera.position.copy(shotPosition);
  camera.quaternion.copy(shotOrientation);
  camera.fov=opticalFov;camera.near=.14;camera.far=96;camera.updateProjectionMatrix();
 }
 function inspect(camera){
  const count=current()?2:1;
  for(let i=0;i<count;i++){
   avatars[i].eye.getWorldPosition(observePoints[2*i]);
   observePoints[2*i].y+=.32*people[i].g.scale.x;
   people[i].g.getWorldPosition(observePoints[2*i+1]);
  }
  lens.getWorldPosition(observePoints[2*count]);
  look.set(0,0,0);
  for(let i=0;i<2*count+1;i++)look.add(observePoints[i]);
  look.multiplyScalar(1/(2*count+1));
  you.g.getWorldQuaternion(rootQ);
  const inspectionYaw=aimYaw+orbitYaw;
  zAxis.set(Math.sin(inspectionYaw)*Math.cos(orbitPitch),Math.sin(orbitPitch),Math.cos(inspectionYaw)*Math.cos(orbitPitch))
   .applyQuaternion(rootQ).normalize();
  xAxis.crossVectors(up,zAxis).normalize();
  yAxis.crossVectors(zAxis,xAxis).normalize();
  const tangent=Math.tan(T.MathUtils.degToRad(49/2));
  let distance=1.85;
  for(let i=0;i<2*count+1;i++){
   v.subVectors(observePoints[i],look);
   distance=Math.max(distance,v.dot(zAxis)+Math.max(
    (Math.abs(v.dot(xAxis))+.30)/(tangent*camera.aspect*.84),
    (Math.abs(v.dot(yAxis))+.10)/(tangent*.82)
   ));
  }
  camera.position.copy(look).addScaledVector(zAxis,distance);
  camera.up.copy(up);camera.lookAt(look);camera.fov=49;camera.near=.065;camera.far=96;camera.updateProjectionMatrix();
 }

 // The virtual framing setback can put the real grip in front of the image camera.
 // Reproject only the photographed arm to a frame edge; keep the physical grip for observation.
 function withPhoneView(camera,render){
  const arm=lead.armBones[hand], mesh=handMeshes[hand];
  if(!phone.visible||!mesh){render();return}
  const phoneVisible=phone.visible,handVisible=mesh.visible;
  savedArm[0].copy(arm.upper.quaternion);savedArm[1].copy(arm.lower.quaternion);
  camera.updateMatrixWorld();
  arm.upper.getWorldPosition(viewShoulder).applyMatrix4(camera.matrixWorldInverse);
  arm.lower.getWorldPosition(imageElbow);
  const length=viewShoulder.distanceTo(v.copy(imageElbow).applyMatrix4(camera.matrixWorldInverse))
   +imageElbow.distanceTo(arm.wrist.getWorldPosition(viewWrist));
  viewWrist.applyMatrix4(camera.matrixWorldInverse);
  const halfHeight=Math.tan(T.MathUtils.degToRad(camera.fov*.5));
  const halfWidth=camera.aspect*halfHeight;
  const sign=hand===0?-1:1;
  edgeNormal.set(sign,0,halfWidth*1.065).normalize();
  const sideDeficit=-viewWrist.dot(edgeNormal);
  // A high grip sometimes exits through the top of a vertical frame.
  const topDeficit=-(viewWrist.y+halfHeight*1.065*viewWrist.z)/Math.hypot(1,halfHeight*1.065);
  if(viewWrist.y>0&&topDeficit<sideDeficit*.8)
   edgeNormal.set(0,1,halfHeight*1.065).normalize();

  edgeTarget.copy(viewWrist);
  const deficit=-edgeTarget.dot(edgeNormal);
  if(deficit>0){
   edgeTarget.addScaledVector(edgeNormal,deficit);
   if(edgeNormal.y===0){
    const pitchBias=settings.preset==='full'?.30:settings.preset==='level'?-.20:0;
    edgeTarget.y+=pitchBias*halfHeight*Math.max(.14,-edgeTarget.z);
   }
   // The reachable cross section on the edge plane is a disk centered under the shoulder.
   const radius=length*.974;
   const shoulderFromEdge=viewShoulder.dot(edgeNormal);
   edgeCenter.copy(viewShoulder).addScaledVector(edgeNormal,-shoulderFromEdge);
   const diskRadius=Math.sqrt(Math.max(0,radius*radius-shoulderFromEdge*shoulderFromEdge));
   edgeRadius.subVectors(edgeTarget,edgeCenter).clampLength(0,diskRadius);
   edgeTarget.copy(edgeCenter).add(edgeRadius);
   if(diskRadius===0)edgeTarget.copy(viewShoulder).addScaledVector(edgeNormal,radius);
   lead.reachArm(hand,edgeTarget.applyMatrix4(camera.matrixWorld),imageElbow,null,1,.974);
  }
  phone.visible=false;mesh.visible=false;
  try{render()}
  finally{
   mesh.visible=handVisible;phone.visible=phoneVisible;
   arm.upper.quaternion.copy(savedArm[0]);arm.lower.quaternion.copy(savedArm[1]);
   arm.upper.updateWorldMatrix(true,true);
  }
 }

 function holdPhone(blend){
  const sign=hand===0?-1:1,scale=you.g.scale.x;
  const arm=lead.armBones[hand];
  const preset=selfiePresets[settings.preset];

  // Plan the optical position from the subjects before solving the hand pose.
  const plan=framing.plan({preset,pair:current(),portrait:settings.portrait,hand,seated,yaw:aimYaw,pitch:aimPitch,reach});
  lead.setSelfieReach(1-hand);
  lead.setSelfieReach(hand);
  arm.upper.getWorldPosition(startArm);
  arm.lower.getWorldPosition(elbow);
  arm.wrist.getWorldPosition(wrist);
  const armLength=startArm.distanceTo(elbow)+elbow.distanceTo(wrist);
  you.g.getWorldQuaternion(rootQ);
  handset.position.set(0,settings.portrait?.058:.033,-.010);
  handset.rotation.z=phoneRoll;

  function faceWrist(from){
   zAxis.subVectors(plan.center,from).normalize();
   xAxis.crossVectors(up,zAxis).normalize();
   yAxis.crossVectors(zAxis,xAxis).normalize();
   wristRotation.setFromRotationMatrix(basis.makeBasis(xAxis,yAxis,zAxis)).multiply(gripTilt);
  }
  faceWrist(plan.lens);
  lensOffset.copy(arm.wrist.worldToLocal(lens.getWorldPosition(v)))
   .multiply(arm.wrist.getWorldScale(scratch)).applyQuaternion(wristRotation);
  wristGoal.copy(plan.lens).sub(lensOffset);
  // Keep the elbow outside the body and the grip within the arm's animation reach.
  v.subVectors(wristGoal,startArm).applyQuaternion(upright.copy(rootQ).invert());
  v.x=sign*clamp(sign*v.x,.10*scale,.33*scale);
  const elevated=preset.angle>12 && aimPitch>-.35;
  const high=preset.full||preset.close;
  v.z=clamp(v.z,.34*scale,(elevated?(high?.51:.58):1.2)*scale);
  v.y=clamp(v.y,(elevated?(high?.61:.45):.16)*scale,.78*scale);
  v.y=clamp(v.y+aimHeight*.22*scale,.10*scale,.85*scale);
  wristGoal.copy(startArm).add(v.applyQuaternion(rootQ));
  const needed=wristGoal.distanceTo(startArm)/(armLength*.97);
  lead.setSelfieReach(hand,1+(clamp(needed,1,1.43)-1)*blend);
  pole.copy(startArm).add(v.set(sign*.42,-.25,.12).multiplyScalar(scale).applyQuaternion(rootQ));
  lead.reachArm(hand,wristGoal,pole,null,blend,.974);
  faceWrist(lens.getWorldPosition(cameraPoint));
  lead.orientWrist(hand,wristRotation,blend,1.01);
  lead.poseFingers(hand,grip,blend);
  phone.visible=blend>.025;

  // Only the image camera uses this bounded setback. The phone remains in the palm.
  lens.getWorldPosition(cameraPoint);
  extraDistance.subVectors(plan.lens,cameraPoint);
  const maxSetback=(preset.full?.48:preset.close?.30:.42)*scale;
  if(extraDistance.lengthSq()>maxSetback*maxSetback)extraDistance.setLength(maxSetback);
  shotPosition.copy(cameraPoint).add(extraDistance);
  const image=framing.view(shotPosition);
  shotOrientation.copy(image.orientation);
  opticalFov=image.fov;
 }

 function aimHead(i,dt,weight){
  const person=people[i],avatar=avatars[i],prefs=settings.people[i],state=poses[i];
  let pitch=0,yaw=0,roll=0;
  if(prefs.gaze==='lens')look.copy(shotPosition);
  else if(prefs.gaze==='screen')handset.getWorldPosition(look);
  else if(prefs.gaze==='mate')avatars[1-i].eye.getWorldPosition(look);
  else if(prefs.gaze==='away')person.g.localToWorld(look.set(.79,1.42,1.1));
  if(prefs.gaze!=='natural'&&(current()||prefs.gaze!=='mate')){
   avatar.eye.getWorldPosition(v);
   person.g.getWorldQuaternion(rootQ).invert();
   v.subVectors(look,v).applyQuaternion(rootQ);
   yaw=clamp(Math.atan2(v.x,v.z)-person.hips.rotation.y,-1.12,1.12);
   pitch=clamp(-Math.atan2(v.y,Math.hypot(v.x,v.z)),-.60,.54);
  }
  if(prefs.pose==='tilt')roll=(i===0?-1:1)*sideSign()*.20;
  else if(current()&&selfiePresets[settings.preset].close&&i===1&&prefs.pose==='peace')
   roll=sideSign()*.09;
  if(prefs.pose==='lean'&&current()){
   person.g.worldToLocal(people[1-i].g.getWorldPosition(silhouette));
   if(Math.abs(silhouette.x)>.59&&Math.abs(silhouette.x)<1.35){
    roll=-Math.sign(silhouette.x)*.21;pitch+=.10;
   }
  }
  state.pitch=damp(state.pitch,pitch*weight,11,dt);
  state.yaw=damp(state.yaw,clamp(yaw+prefs.head,-1.19,1.19)*weight,11,dt);
  state.roll=damp(state.roll,roll*weight,10,dt);
  person.head.rotation.set(state.pitch*.76,state.yaw*.76,state.roll);
 }

 function freeArm(i,dt,weight){
  const avatar=avatars[i],person=people[i],state=poses[i];
  let pose=settings.people[i].pose;
  if(!current()&&pairPoses.has(pose))pose='relaxed';
  if(seated&&['shoulder','waist','pairHeart'].includes(pose))pose='relaxed';
  person.g.worldToLocal(people[1-i].g.getWorldPosition(scratch));
  const index=i===0?1-hand:(pose==='pairHeart'||pose==='shoulder'||pose==='waist'?(scratch.x<0?0:1):1);
  const sign=index===0?-1:1;
  const lift={peace:1.31,heart:1.14,wave:1.29};
  let strength=0;
  if(pose==='cheek'||Object.hasOwn(lift,pose)){
   const cheek=pose==='cheek';
   if(cheek){
    const head=i===0?leadHead:mateHead;
    head.localToWorld(v.set(sign*.37,.045,.50));
    person.g.worldToLocal(v);
   }else v.set(sign*(pose==='heart'?.283:.37),lift[pose],.223);
   if(pose==='wave')v.x+=Math.sin(elapsed*7)*.041;
   strength=weight;
  }else if(pose==='pairHeart'){
   lead.eye.getWorldPosition(localEye);
   mate.eye.getWorldPosition(theirEye);
   shared.copy(localEye).lerp(theirEye,.5);
   you.g.getWorldQuaternion(rootQ);
   shared.add(v.set(0,-.20,.22).applyQuaternion(rootQ));
   person.g.worldToLocal(shared);
   v.copy(shared);v.x-=Math.sign(scratch.x)*.068;
   strength=weight;
  }else if(pose==='shoulder'||pose==='waist'){
   const theirSign=scratch.x<0?1:-1;
   people[1-i].g.localToWorld(v.set(theirSign*(pose==='shoulder'?.212:.19),pose==='shoulder'?.935:.805,pose==='shoulder'?.23:.15));
   person.g.worldToLocal(v);
   if(v.lengthSq()>0&&Math.abs(scratch.x)<1)strength=weight;
  }
  state.strength=damp(state.strength,strength,13,dt);
  if(strength){
   if(state.strength<.25||state.point.lengthSq()===0)state.point.copy(v);
   else state.point.lerp(v,1-Math.exp(-dt*12));
  }
  if(state.strength>.003){
   person.g.localToWorld(wristGoal.copy(state.point));
   person.g.localToWorld(pole.set(sign*.40,.93,.04));
   if(pose==='cheek'){
    const head=i===0?leadHead:mateHead;
    head.localToWorld(look.set(sign*.31,.23,.49));
   }else{
    person.g.localToWorld(look.copy(state.point).add(v.set(pose==='peace'?sign*.063:0,
     pose==='waist'?.035:.10,pose==='shoulder'?-.035:.022)));
   }
   avatar.reachArm(index,wristGoal,pole,look,state.strength,.95);
  }
  const fingers=gestures[pose]??fingerRest;
  for(let j=0;j<5;j++)for(let k=0;k<4;k++){
   const angle=(fingers[j][k]??0)*(k===3&&index===1?-1:1);
   state.fingers[j][k]=damp(state.fingers[j][k],angle,15,dt);
  }
  avatar.poseFingers(index,state.fingers,state.strength);
 }

 function apply(dt){
  if(!active)return;
  const weight=T.MathUtils.smoothstep(amount,0,1);
  const blend=weight*T.MathUtils.smoothstep(grasp,0,1);
  for(let i=0;i<2;i++)aimHead(i,dt,i===1&&!current()?0:weight);
  for(let i=0;i<2;i++){
   avatars[i].update();
   avatars[i].lookNeck(poses[i].pitch*.24,poses[i].yaw*.24);
   for(const index of [0,1])avatars[i].poseFingers(index,null,0);
  }
  holdPhone(blend);
  for(let i=0;i<2;i++)freeArm(i,dt,i===1&&!current()?0:weight);
 }
 function dispose(){reset();for(const g of geometries)g.dispose();for(const m of materials)m.dispose()}
 return {settings,selectPreset,begin,close,reset,update,apply,move,zoom,switchView,useLens,inspect,withPhoneView,dispose,
  get active(){return active},get scope(){return scope},get seated(){return seated},
  get hand(){return hand},get ready(){return amount>.93&&grasp>.93&&!exiting},
  get orbiting(){return orbiting},set orbiting(value){orbiting=value},
  get aspect(){return aspect()},phone,lens,
 };
}
