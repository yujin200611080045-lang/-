import {stairAt,followStair} from './stair-motion.mjs?v=1';
import {localPoint} from './island-orientation.mjs?v=3';
import * as THREE from '../park-vendor/three.module.js';
import {clamp,pond} from './terrain.mjs?v=6';

import {cameraProbe} from './avatar-navigation.mjs?v=4';
import {walkingContact} from './walk-contact.mjs?v=5';
import {actorPace,paceMultipliers} from './locomotion.mjs?v=3';
import {readWalkSettings,verticalFov,walkDefaults} from './walk-settings.mjs?v=2';
const keyActions=new Map([
 ['w','forward'],['arrowup','forward'],['s','back'],['arrowdown','back'],
 ['a','left'],['d','right'],['arrowleft','turnLeft'],['arrowright','turnRight'],
]);
// The start point is local to the movement zone, so forced rotation and
// actual landscape use the same direction mapping.
export function inStickZone(x,y,width,height){return width>0&&height>0&&x>=0&&y>=0&&x<=width&&y<=height}
export function floatingStickAxes(x,y,origin,radius){
 const dx=(x-origin[0])/radius,dy=(y-origin[1])/radius;
 const length=Math.hypot(dx,dy),gain=clamp((length-.12)/.88,0,1)**1.45;
 return length?[dx/length*gain,-dy/length*gain]:[0,0];
}
export function createWalkingCamera(stage,world,signal,allowSingle,initialSettings){
 const canvas=stage.querySelector('canvas');
 const joystick=stage.querySelector('[data-island-walk]');
 const stick=joystick.querySelector('[data-walk-stick]'),knob=stick.querySelector('span');
 let stickOrigin=null,stickRadius=1;
 const camera=new THREE.PerspectiveCamera(walkDefaults.fov,1,.12,154);
 const keys=new Set(),look=new THREE.Vector3(),lookPointers=new Map();
 let active=false,movePointer,axisX=0,axisY=0,dirty=true,third=false,actor=null,running=false,paceMode='walk',distance=3.4,arm=3.4,manualMoving=false;
 const target=new THREE.Vector3(),direction=new THREE.Vector3(),lifted=new THREE.Vector3();let boomCache=null,stairLift=null;
 let x,y,z,feet,yaw=.12,pitch=-.065,mode='outside';
 let settings=readWalkSettings(initialSettings),requestedFov=settings.fov;
 let pendingX=0,pendingY=0;
 let vx=0,vz=0,pace=settings.speed,gait=0,bob=0;
 const walkable=(x,z)=>walkingContact(world,x,z)!==null;
 function initialPosition(){
  if(world.terrain.experimental){
   const lake=world.terrain.lakes.find(l=>l.id==='main-lake');
   for(let r=0;r<14;r+=1)for(let i=0;i<32;i++){
    const a=i*Math.PI/16,x=lake.x+Math.cos(a)*(lake.rx+2+r),z=lake.z+Math.sin(a)*(lake.rz+2+r),s=world.terrain.sample(x,z);
    if(s.wet>1&&s.wet<9&&s.slope<.6&&walkable(x,z)&&!world.obstructsView(x,z))return {x,z,yaw:Math.atan2(lake.x-x,z-lake.z)};
   }
  }
  // Find a natural stretch of bank with a view across the pond, leaving all vegetation intact.
  for(let r=0;r<14;r+=.61){
   for(let i=0;i<12;i++){
    const a=i*2.399,px=pond.x+Math.cos(a)*r,pz=pond.z+9.55+Math.sin(a)*r;
    const site=world.terrain.sample(px,pz);
    if(site.wet<.75||!walkable(px,pz)||world.obstructsView(px,pz))continue;
    const heading=Math.atan2(pond.x-px,pz-pond.z);
    const dx=Math.sin(heading),dz=-Math.cos(heading);
    let view=true;
    for(let distance=.8;distance<5.5;distance+=.8){
     const tx=px+dx*distance,tz=pz+dz*distance;
     if(world.obstructsView(tx,tz)||world.terrain.sample(tx,tz).y>site.y+.71){view=false;break}
    }
    if(view)return {x:px,z:pz,yaw:heading};
   }
  }
  return {x:-8,z:9,yaw:.12};
 }
 const spawn=initialPosition();
 function reset(target=spawn){
  boomCache=null;stairLift=null;
  ({x,z}=target);yaw=Number.isFinite(target.yaw)?target.yaw:.12;
  const land=world.terrain.sample(x,z).y;
  const contact=walkingContact(world,x,z,target.feet??land);
  feet=contact?.feet??land;mode=contact?.mode??'outside';
  y=(contact?.visualFeet??feet)+settings.eyeHeight;
  pace=actorPace(settings.speed,mode,Boolean(actor?.snapshot().ready));gait=0;bob=0;
  pitch=third?.25:-.10;arm=distance;requestedFov=settings.fov;updateFov();
  stop();
 }
 function resize(width,height){
  if(movePointer!==undefined&&Math.abs(camera.aspect-width/height)>.0001)centerStick();
  camera.aspect=width/height;
  updateFov();
 }
 function updateFov(){
  camera.fov=verticalFov(requestedFov,camera.aspect);
  camera.updateProjectionMatrix();dirty=true;
 }
 function setSettings(value,resetFov=false){
  const next=readWalkSettings(value);
  if(resetFov||next.fov!==settings.fov)requestedFov=next.fov;
  settings=next;
  updateFov();
 }
 function rotate(dx,dy){
  yaw+=dx*.00305*settings.sensitivity;pitch=clamp(pitch+(third?1:-1)*dy*.00275*settings.sensitivity,third?-.18:-1.28,third?1.15:1.25);
  dirty=true;
 }
 function step(px,pz){
  const next=actor?.snapshot().ready?actor.drive(px,pz,running||keys.has('run')):walkingContact(world,px,pz,feet);
  if(!next){if(!actor?.snapshot().ready&&world.requestRouteDoor){const possible=walkingContact(world,px,pz,feet,{routeDoors:true});if(possible)world.requestRouteDoor(px,pz,possible.feet,possible.feet+1.65,.18);}return false;}
  x=px;z=pz;feet=next.feet;mode=next.mode;
  return true;
 }
 function advance(dt,right,forward){
  const target=actorPace(settings.speed,mode,Boolean(actor?.snapshot().ready))*paceMultipliers[running||keys.has('run')?'run':paceMode];
  pace+=(target-pace)*(1-Math.exp(-dt*6));
  const length=Math.max(1,Math.hypot(right,forward));
  const dx=(Math.cos(yaw)*right+Math.sin(yaw)*forward)*pace/length;
  const dz=(Math.sin(yaw)*right-Math.cos(yaw)*forward)*pace/length;
  const response=right||forward?7:12;
  const factor=1-Math.exp(-dt*response);
  const a=dx*dt+(vx-dx)*factor/response,b=dz*dt+(vz-dz)*factor/response;
  vx+=(dx-vx)*factor;vz+=(dz-vz)*factor;
  const beforeX=x,beforeZ=z;
  if(Math.hypot(a,b)>.00001&&!step(x+a,z+b)){
   if(!a||!step(x+a,z))vx=0;
   if(!b||!step(x,z+b))vz=0;
  }
  if(Math.hypot(vx,vz)<.012&&!right&&!forward)vx=vz=0;
  return Math.hypot(x-beforeX,z-beforeZ);
 }
 function update(dt){
  if(pendingX||pendingY){rotate(pendingX,pendingY);pendingX=pendingY=0}
  const snap=actor?.snapshot();
  if(snap?.ready&&snap.at){const p=snap.at;if(Math.hypot(p.x-x,p.z-z)>.00001||Math.abs(p.feet-feet)>.001){x=p.x;z=p.z;feet=p.feet;mode=walkingContact(world,x,z,feet,{height:.2,radius:.05})?.mode??mode;dirty=true}}
  const turn=Number(keys.has('turnRight'))-Number(keys.has('turnLeft'));
  const right=axisX+Number(keys.has('right'))-Number(keys.has('left'));
  const forward=axisY+Number(keys.has('forward'))-Number(keys.has('back'));
  const steps=Math.max(1,Math.ceil(dt*60)),slice=dt/steps;
  if(right||forward){if(!manualMoving){manualMoving=true;actor?.begin?.()}}else if(manualMoving&&!vx&&!vz){manualMoving=false;actor?.endDrive()}
  let travelled=0;
  if(dt&&(turn||right||forward||vx||vz)){
   for(let i=0;i<steps;i++){
    if(turn){yaw+=turn*.825*settings.sensitivity*slice;dirty=true}
    if(right||forward||vx||vz)travelled+=advance(slice,right,forward);
   }
  }
  const stair=stairAt(world,x,z,feet);
  const rise=(stair?.visualFeet??feet)+settings.eyeHeight-y;
  if(stair)y=followStair(y,stair.visualFeet+settings.eyeHeight,dt);
  else y+=rise*(1-Math.exp(-dt*13));
  gait+=travelled*9;
  const sway=settings.bob&&dt&&mode!=='stairs'?Math.sin(gait)*Math.min(.016,travelled/dt*.014):0;
  const nextBob=bob+(sway-bob)*(1-Math.exp(-dt*16));
  const eye=y+nextBob;
  const c=Math.cos(pitch);
  if(third){
   const height=actor?.dimensions()?.height??1.15;
   target.set(x,y-settings.eyeHeight+Math.max(.55,height*.76),z);
   direction.set(-Math.sin(yaw)*c,Math.sin(pitch),Math.cos(yaw)*c).normalize();
   const preferred=mode==='outside'?distance:Math.min(distance,2.25);
   const cacheKey=[x,target.y,z,yaw,pitch,preferred,height];let safe;
   if(boomCache&&cacheKey.every((v,i)=>Math.abs(v-boomCache.key[i])<.002)){safe=boomCache.safe;direction.copy(boomCache.direction)}
   else{const probe=cameraProbe(world,target,preferred);safe=probe(direction,preferred);if(!stair&&safe<Math.min(1.5,preferred*.58)){
    for(const [offset,a] of [[0,Math.max(pitch,.68)],[.35,pitch],[-.35,pitch],[.7,Math.max(pitch,.40)],[-.7,Math.max(pitch,.40)]]){
     lifted.set(-Math.sin(yaw+offset)*Math.cos(a),Math.sin(a),Math.cos(yaw+offset)*Math.cos(a));const candidate=probe(lifted,preferred);
     if(candidate>safe+.15){safe=candidate;direction.copy(lifted)}if(safe>Math.min(preferred-.1,2.6))break;
    }}boomCache={key:cacheKey,safe,direction:direction.clone()}}

   if(safe<arm)arm=safe;else arm+=Math.min(1,dt*9)*(safe-arm);
   // Keep the user's azimuth on stairs. When a landing shortens the boom,
   // ease its vertical offset independently and check the adjusted ray.
   const lift=direction.y*arm;
   if((stair||stairLift!==null)&&dt>0){
    const from=stairLift??lift;
    const next=lift+(from-lift)*Math.exp(-dt*10);
    camera.position.copy(direction).multiplyScalar(arm);
    if(Math.abs(next-lift)>.003){
     camera.position.y=next;
     const length=camera.position.length();
     camera.position.normalize();
     const clearance=cameraProbe(world,target,length+.20)(camera.position,length+.20);
     camera.position.multiplyScalar(Math.min(length,clearance));
     if(Math.abs(camera.position.y-from)>.0001)dirty=true;
    }
    stairLift=stair||Math.abs(next-lift)>.003?camera.position.y:null;
    camera.position.add(target);
   }else camera.position.copy(target).addScaledVector(direction,arm);
   camera.lookAt(target);
  }else{
   camera.position.set(x,eye,z);
   look.set(x+Math.sin(yaw)*c,eye+Math.sin(pitch),z-Math.cos(yaw)*c);camera.lookAt(look);
  }
  const changed=dirty||travelled>.00001||Math.abs(rise)>.001||Math.abs(nextBob-bob)>.0001;
  bob=nextBob;dirty=false;
  return changed;
 }
 function placement(){
  return {x,z,feet,zoom:third?arm:0,firstPerson:!third,thirdPerson:third,yaw,facing:Math.round(yaw/(Math.PI/4)+8)%8};
 }
 function centerStick(){
  const pointer=movePointer;axisX=0;axisY=0;movePointer=undefined;stickOrigin=null;
  delete joystick.dataset.active;knob.style.transform='';
  if(pointer!==undefined&&canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
 }
 function stop(){pendingX=pendingY=0;keys.clear();lookPointers.clear();centerStick();vx=vz=0;manualMoving=false;actor?.endDrive()}
 function setActive(value){active=value;stop();dirty=true}
 function revalidate(){
  boomCache=null;
  if(actor?.snapshot().ready)return;
  if(!walkingContact(world,x,z,feet))reset();
 }
 function setMode(value,pose){
  const next=value==='third';const changed=next!==third;third=next;
  if(pose){reset(pose)}
  else if(changed){pitch=third?.25:-.10;arm=distance;dirty=true}
 }
 function bindActor(value){actor=value}
 function setRunning(value){paceMode=typeof value==='string'&&value in paceMultipliers?value:value?'run':'walk';running=paceMode==='run';dirty=true}

 function listen(element,type,handler){element.addEventListener(type,handler,{signal})}
 listen(canvas,'pointerdown',event=>{
  if(!active||event.button!==0)return;
  if(movePointer===undefined&&!joystick.hidden&&getComputedStyle(joystick).visibility==='visible'){
   const [x,y]=localPoint(joystick,event.clientX,event.clientY);
   if(inStickZone(x,y,joystick.clientWidth,joystick.clientHeight)){
    movePointer=event.pointerId;stickOrigin=[x,y];stick.style.left=x+'px';stick.style.top=y+'px';
    joystick.dataset.active='true';stickRadius=Math.max(1,stick.clientWidth*.35);
    canvas.setPointerCapture(event.pointerId);return;
   }
  }
  if(lookPointers.size===2)return;
  canvas.setPointerCapture(event.pointerId);
  lookPointers.set(event.pointerId,localPoint(canvas,event.clientX,event.clientY));
 });
 listen(canvas,'pointermove',event=>{
  if(event.pointerId===movePointer){moveStick(event);return}
  const before=lookPointers.get(event.pointerId);
  if(!before)return;
  const after=localPoint(canvas,event.clientX,event.clientY);
  lookPointers.set(event.pointerId,after);
  const dx=after[0]-before[0],dy=after[1]-before[1];
  if(lookPointers.size===1){
   if(allowSingle()){pendingX+=dx;pendingY+=dy;}
   return;
  }
  const other=[...lookPointers.entries()].find(([id])=>id!==event.pointerId)[1];
  const ax=before[0]-other[0],ay=before[1]-other[1],bx=after[0]-other[0],by=after[1]-other[1];
  const d1=Math.hypot(ax,ay),d2=Math.hypot(bx,by);
  let twist=0;
  if(Math.min(d1,d2)>12){
   if(third){distance=clamp(distance*d1/d2,.8,6);dirty=true}else{requestedFov=clamp(requestedFov*d1/d2,44,64);updateFov()}
   twist=Math.atan2(ax*by-ay*bx,ax*bx+ay*by);
  }
  pendingX+=dx*.5-twist*112;pendingY+=dy*.5;
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  listen(canvas,type,event=>{lookPointers.delete(event.pointerId);if(event.pointerId===movePointer)centerStick()});
 }
 function moveStick(event){
  if(!stickOrigin)return;
  const [x,y]=localPoint(joystick,event.clientX,event.clientY);
  [axisX,axisY]=floatingStickAxes(x,y,stickOrigin,stickRadius);
  knob.style.transform='translate('+axisX*stickRadius+'px,'+(-axisY*stickRadius)+'px)';
 }
 listen(canvas,'keydown',event=>{
  if(!active)return;
  const key=event.key.toLowerCase();
  if(key==='home'){if(third){distance=3.4;pitch=.25;dirty=true}else if(!actor?.snapshot().ready)reset();event.preventDefault();return}
  if(key==='shift'){keys.add('run');event.preventDefault();return}
  const action=keyActions.get(key);
  if(!action)return;
  keys.add(action);event.preventDefault();
 });
 listen(canvas,'keyup',event=>keys.delete(event.key.toLowerCase()==='shift'?'run':keyActions.get(event.key.toLowerCase())));
 listen(canvas,'wheel',event=>{if(active&&third){distance=clamp(distance+event.deltaY*.004,.8,6);dirty=true;event.preventDefault()}});
 listen(canvas,'blur',()=>keys.clear());
 listen(window,'blur',stop);
 reset();
 return {camera,resize,update,placement,reset,setActive,stop,revalidate,setSettings,setMode,bindActor,setRunning,arm:()=>third?arm:0};
}
