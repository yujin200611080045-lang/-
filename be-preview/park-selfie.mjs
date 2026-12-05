import * as T from './park-vendor/three.module.js';
import { createSelfieFraming, measureSelfieHead } from './park-selfie-framing.mjs';

const up=new T.Vector3(0,1,0), turn=Math.PI*2;
const clamp=T.MathUtils.clamp, damp=T.MathUtils.damp;
const fingerRest=Array.from({length:5},()=>[0,0,0,0]);
const grip=[
 [.12,.14,.10,.12],[.17,.31,.28,0],[.22,.37,.29,0],[.26,.39,.31,0],[.30,.41,.33,0],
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
  new T.MeshStandardMaterial({color:0x222537,metalness:.45,roughness:.32}),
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
 const rod=new T.Mesh(new T.CylinderGeometry(.012,.009,1,12),materials[0]);
 rod.name='SelfieExtension';geometries.push(rod.geometry);phone.add(rod);
 const gripBody=new T.Mesh(new T.CylinderGeometry(.021,.021,.13,12),materials[0]);
 gripBody.name='SelfieGrip';geometries.push(gripBody.geometry);phone.add(gripBody);
 const lensFacing=new T.Quaternion().setFromAxisAngle(up,Math.PI);
 const upright=new T.Quaternion(),phoneWorld=new T.Quaternion(),wristRotation=new T.Quaternion();
 const poses=avatars.map(()=>({strength:0,point:new T.Vector3(),pitch:0,yaw:0,roll:0,fingers:fingerRest.map(f=>f.slice())}));
 const rootQ=new T.Quaternion(),v=new T.Vector3(),scratch=new T.Vector3();
 const xAxis=new T.Vector3(),yAxis=new T.Vector3(),zAxis=new T.Vector3(),basis=new T.Matrix4();
 const wristGoal=new T.Vector3(),pole=new T.Vector3(),look=new T.Vector3(),aim=new T.Vector3();
 const leadHead=heads[0].head,mateHead=heads[1].head;
 const hatCenter=new T.Vector3(),mateCenter=new T.Vector3();
 const cameraPoint=new T.Vector3(),silhouette=new T.Vector3(),startArm=new T.Vector3();
 const localEye=new T.Vector3(),theirEye=new T.Vector3(),shared=new T.Vector3();
 const frameScale=new T.Vector3(),rodEnd=new T.Vector3();
 const aspect=()=>settings.portrait?4/5:3/2;
 const observePoints=Array.from({length:5},()=>new T.Vector3());
 function localHeadWidth(i){
  return heads[i].modelWidth*avatars[i].model.scale.x*people[i].g.scale.x;
 }
 let opticalFov=47;
 let active=false,exiting=false,amount=0,grasp=0,hand=0,seated=false,elapsed=0;
 let baseYaw=0,scope='lens',orbiting=false,orbitYaw=-.90,orbitPitch=.30;
 let aimYaw=0,aimPitch=0,height=0,reach=0,phoneRoll=0,desiredHand=0;
 const settings={
  mode:'pair',hand:'right',side:'left',arrangement:'parallel',spacing:.69,portrait:false,
  yaw:0,pitch:0,distance:0,turn:0,
  people:[{gaze:'lens',pose:'relaxed',body:0,head:0},{gaze:'lens',pose:'relaxed',body:0,head:0}],
 };
 const current=()=>settings.mode==='pair';
 const sideSign=()=>settings.side==='left'?1:-1;

 function attach(index){
  phone.position.set(index===0?.019:-.019,.106,0);
  lead.armBones[index].wrist.add(phone);
  if(!orbiting)orbitYaw=index===0?-.82:.82;
 }
 function reset(){
  phone.visible=false;phone.removeFromParent();
  for(const avatar of avatars)for(const index of [0,1])avatar.poseFingers(index,null,0);
  for(const person of people){person.hips.rotation.set(0,0,0);person.head.rotation.set(0,0,0)}
  active=exiting=false;amount=grasp=0;
 }
 function begin(onRide){
  if(active&&!exiting)return;
  active=true;exiting=false;seated=onRide;elapsed=0;scope='lens';orbiting=false;
  baseYaw=you.g.rotation.y;settings.turn=settings.yaw=settings.pitch=0;
  if(!amount){
   you.g.worldToLocal(friend.g.getWorldPosition(v));
   settings.side=v.x<-.06?'right':'left';
   aimYaw=aimPitch=height=reach=0;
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
  if(!current()||exiting)return;
  const headClearance=(localHeadWidth(0)+localHeadWidth(1))*.5+.04;
  const minSpace=headClearance/you.g.scale.x;
  const distance=clamp(settings.spacing,minSpace,Math.max(settings.portrait?.82:1.04,minSpace));
  const offset=settings.arrangement==='stagger'?-.10:settings.arrangement==='angle'?.055:0;
  const lateral=sideSign()*distance;
  const xGoal=lateral*Math.cos(aimYaw)+offset*Math.sin(aimYaw);
  const zGoal=-lateral*Math.sin(aimYaw)+offset*Math.cos(aimYaw);
  const theta=Math.atan2(xGoal,zGoal);
  const p=friend.g.position;
  you.g.worldToLocal(v.copy(p));
  const currentAngle=Math.atan2(v.x,v.z),startRadius=Math.hypot(v.x,v.z);
  const diff=Math.atan2(Math.sin(theta-currentAngle),Math.cos(theta-currentAngle));
  const orbitAngle=currentAngle+clamp(diff,-dt*3,dt*3);
  const radius=damp(startRadius,Math.hypot(xGoal,zGoal)+.105*Math.sin(Math.abs(diff)/2),7,dt);
  you.g.localToWorld(v.set(Math.sin(orbitAngle)*radius,0,Math.cos(orbitAngle)*radius));
  const x=v.x,k=v.z;
  const dx=x-p.x,dz=k-p.z;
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
  for(const [i,person] of people.entries()){
   const into=i===0?sideSign():-sideSign();
   const lean=settings.people[i].pose==='lean'&&current()&&Math.hypot(dx,dz)<.07;
   person.hips.rotation.z=damp(person.hips.rotation.z,lean?-into*.17*amount:0,9,dt);
  }
  const target=you.g.rotation.y+matePrefs.body+
   (settings.arrangement==='angle'?-sideSign()*.19:0);
  friend.g.rotation.y+=Math.atan2(Math.sin(target-friend.g.rotation.y),Math.cos(target-friend.g.rotation.y))*(1-Math.exp(-dt*8));
 }

 function update(dt,onRide,allowed){
  if(!active)return;
  seated=onRide;elapsed+=dt;
  amount=clamp(amount+dt*(exiting?-2.1:1.58),0,1);
  if(exiting&&amount===0){reset();return}
  arrange(dt,allowed);
  aimYaw=damp(aimYaw,clamp(settings.yaw,-.78,.78),8,dt);
  aimPitch=damp(aimPitch,settings.pitch,8,dt);
  height=damp(height,.224+settings.pitch*.17,9,dt);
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
  lens.getWorldPosition(camera.position);
  lens.getWorldQuaternion(phoneWorld);
  camera.quaternion.copy(phoneWorld).multiply(
   upright.setFromAxisAngle(zAxis.set(0,0,1),-phoneRoll)).multiply(lensFacing);
  camera.fov=opticalFov;camera.near=.045;camera.far=96;camera.updateProjectionMatrix();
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
  let distance=2.10;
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

 function holdPhone(blend){
  const sign=hand===0?-1:1,scale=you.g.scale.x;
  const arm=lead.armBones[hand];
  const fit=framing.fit({pair:current(),aspect:aspect(),yaw:aimYaw,pitch:aimPitch,distance:reach});
  opticalFov=fit.fov;
  arm.upper.getWorldPosition(startArm);
  you.g.getWorldQuaternion(rootQ);
  wristGoal.copy(startArm).add(v.set(sign*(.12+.030*Math.abs(aimYaw)),.105+height*.28,.44+reach*.035)
   .multiplyScalar(scale).applyQuaternion(rootQ));
  pole.copy(startArm).add(v.set(sign*.26,-.22,.17).multiplyScalar(scale).applyQuaternion(rootQ));
  lead.reachArm(hand,wristGoal,pole,null,blend,.93);
  arm.wrist.getWorldPosition(cameraPoint);
  yAxis.subVectors(fit.lensGoal,cameraPoint).normalize();
  xAxis.crossVectors(yAxis,scratch.copy(up).applyQuaternion(rootQ)).normalize().multiplyScalar(-sign);
  zAxis.crossVectors(xAxis,yAxis).normalize();
  wristRotation.setFromRotationMatrix(basis.makeBasis(xAxis,yAxis,zAxis));
  lead.orientWrist(hand,wristRotation,blend,.88);

  // The lens is fixed to the handset. A physical extension joins it to the palm,
  // allowing the crop to fit without asking the arm to reach beyond its bones.
  const handOrientation=phone.getWorldQuaternion(upright).invert();
  phoneWorld.setFromRotationMatrix(basis.makeBasis(xAxis.copy(fit.right).negate(),
   yAxis.copy(fit.vertical),zAxis.copy(fit.outward).negate()));
  phoneWorld.multiply(wristRotation.setFromAxisAngle(zAxis.set(0,0,1),phoneRoll));
  handset.quaternion.copy(handOrientation).multiply(phoneWorld);
  phone.getWorldScale(frameScale);
  const lensOffset=v.copy(lens.position).multiply(frameScale).applyQuaternion(phoneWorld);
  handset.position.copy(phone.worldToLocal(aim.copy(fit.lensGoal).sub(lensOffset)));
  rodEnd.set(0,settings.portrait?-.095:-.060,-.012)
   .applyAxisAngle(zAxis.set(0,0,1),-phoneRoll)
   .applyQuaternion(handset.quaternion).add(handset.position);
  rod.position.copy(rodEnd).multiplyScalar(.5);
  rod.scale.y=Math.max(.001,rodEnd.length());
  rod.quaternion.setFromUnitVectors(up,v.copy(rodEnd).normalize());
  gripBody.quaternion.copy(rod.quaternion);
  lead.poseFingers(hand,grip,blend);
  phone.visible=blend>.025;
 }

 function aimHead(i,dt,weight){
  const person=people[i],avatar=avatars[i],prefs=settings.people[i],state=poses[i];
  let pitch=0,yaw=0,roll=0;
  if(prefs.gaze==='lens')lens.getWorldPosition(look);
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
  if(prefs.pose==='tilt')roll=i===0?-.20:.20;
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
 return {settings,begin,close,reset,update,apply,move,zoom,switchView,useLens,inspect,dispose,
  get active(){return active},get scope(){return scope},get seated(){return seated},
  get hand(){return hand},get ready(){return amount>.93&&grasp>.93&&!exiting},
  get orbiting(){return orbiting},set orbiting(value){orbiting=value},
  get aspect(){return aspect()},phone,lens,
 };
}
