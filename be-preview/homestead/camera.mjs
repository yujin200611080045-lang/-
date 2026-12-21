import {localPoint} from './island-orientation.mjs?v=3';
import * as THREE from '../park-vendor/three.module.js';
import {clamp,exploreRadius,overviewSpan} from './terrain.mjs?v=6';

import {orthographicBounds} from './interior-camera.mjs?v=1';
const defaultElevation=.98;
const fov=39;
const tanFov=Math.tan(fov*Math.PI/360);
const startAngle=.33;
const minRadius=16;
const damp=(current,target,t)=>current+(target-current)*t;
const shortAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

export function createCamera(canvas,terrain,reduced,signal,allowSingle,onTwist){
 const span=terrain.overviewSpan??overviewSpan,radiusLimit=terrain.exploreRadius??exploreRadius;
 const camera=new THREE.PerspectiveCamera(fov,1,.32,terrain.experimental?1500:1100);
 const ortho=new THREE.OrthographicCamera(-1,1,1,-1,.08,camera.far);let projection='perspective';
 const pose={x:0,z:0,radius:165,angle:startAngle,elevation:defaultElevation,focusY:null};
 const goal={...pose};
 const pointers=new Map();
 let maxRadius=165,width=1,height=1,active=true,inside=false,actorFocus=false;
 function radius(value){
  goal.radius=clamp(value,actorFocus?.45:inside?3:minRadius,maxRadius*1.12);
 }
 function constrain(){
  const bound=radiusLimit*Math.min(1,2.1*span/goal.radius);
  const scale=Math.max(1,Math.hypot(goal.x,goal.z)/bound);
  goal.x/=scale;goal.z/=scale;
 }
 function pan(dx,dy){
  const units=2*goal.radius*tanFov/height;
  const x=-dx*units,z=-dy*units/Math.max(.25,Math.sin(goal.elevation));
  const c=Math.cos(goal.angle),s=Math.sin(goal.angle);
  goal.x+=x*c+z*s;
  goal.z+=-x*s+z*c;
  constrain();
 }
 function reset(snap=false){
  if(actorFocus)exitActorFocus();
  Object.assign(goal,{x:0,z:0,radius:maxRadius,angle:startAngle,elevation:defaultElevation,focusY:null});
  if(snap)Object.assign(pose,goal);
 }
 function resize(w,h,initial=false){
  const relative=goal.radius/maxRadius;
  width=w;height=h;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  maxRadius=span/(tanFov*Math.min(1,camera.aspect));
  if(initial)reset(true);
  else{radius(maxRadius*relative);constrain()}
 }
 function update(dt){
  const t=reduced?1:1-Math.exp(-dt*14);
  const angle=shortAngle(pose.angle,goal.angle);
  const changed=Math.max(Math.abs(pose.x-goal.x),Math.abs(pose.z-goal.z),Math.abs(pose.radius-goal.radius),Math.abs(angle),Math.abs(pose.elevation-goal.elevation))>.00017;
  pose.x=damp(pose.x,goal.x,t);pose.z=damp(pose.z,goal.z,t);pose.radius=damp(pose.radius,goal.radius,t);
  pose.angle+=angle*t;
  pose.elevation=damp(pose.elevation,goal.elevation,t);
  const focus=clamp((105-pose.radius)/75);
  const natural=1.5+clamp(terrain.sample(pose.x,pose.z).y,-1,terrain.experimental?60:14)*focus;
  const target=goal.focusY??natural;
  const difference=target-(pose.focusY??natural);
  pose.focusY=(pose.focusY??natural)+difference*t;
  const y=pose.focusY;
  const arm=Math.cos(pose.elevation)*pose.radius;
  camera.position.set(pose.x+Math.sin(pose.angle)*arm,y+Math.sin(pose.elevation)*pose.radius,pose.z+Math.cos(pose.angle)*arm);
  camera.lookAt(pose.x,y,pose.z);
  if(projection==='orthographic'){Object.assign(ortho,orthographicBounds(pose.radius,camera.fov,camera.aspect));ortho.position.copy(camera.position);ortho.quaternion.copy(camera.quaternion);ortho.updateProjectionMatrix();ortho.updateMatrixWorld(true)}
  return changed||Math.abs(difference)>.001;
 }
 function placement(){
  return {x:pose.x,z:pose.z,zoom:pose.radius,facing:Math.round(pose.angle/(Math.PI/4)+8)%8};
 }
 function listen(type,fn,options={}){canvas.addEventListener(type,fn,{...options,signal})}
 const point=event=>localPoint(canvas,event.clientX,event.clientY);
 listen('pointerdown',event=>{
  if(!active||pointers.size===2||event.button!==0)return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId,point(event));
 });
 listen('pointermove',event=>{
  const old=pointers.get(event.pointerId);
  if(!old)return;
  const next=point(event);
  pointers.set(event.pointerId,next);
  if(pointers.size===1){
   if(event.shiftKey&&allowSingle()){
    goal.angle-=(next[0]-old[0])*.008;
    tilt(goal.elevation-(next[1]-old[1])*.005);
   }else if(allowSingle())pan(next[0]-old[0],next[1]-old[1]);
   return;
  }
  const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)[1];
  const a=[old[0]-other[0],old[1]-other[1]],b=[next[0]-other[0],next[1]-other[1]];
  const d1=Math.hypot(...a),d2=Math.hypot(...b);
  if(Math.min(d1,d2)>12){
   radius(goal.radius*d1/d2);
   const twist=shortAngle(Math.atan2(a[1],a[0]),Math.atan2(b[1],b[0]));
   if(!onTwist?.(twist))goal.angle-=twist;
  }
  pan((next[0]-old[0])/2,(next[1]-old[1])/2);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(type,event=>pointers.delete(event.pointerId));
 listen('wheel',event=>{
  if(!active)return;
  event.preventDefault();
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?height:1);
  if(event.shiftKey)goal.angle-=clamp(delta,-130,130)*.006;
  else radius(goal.radius*Math.exp(clamp(delta,-300,300)*.0023));
  constrain();
 },{passive:false});
 listen('keydown',event=>{
  if(!active)return;
  const step=Math.min(width,height)*.085;
  switch(event.key.toLowerCase()){
   case 'arrowleft':pan(step,0);break;
   case 'arrowright':pan(-step,0);break;
   case 'arrowup':pan(0,step);break;
   case 'arrowdown':pan(0,-step);break;
   case 'q':goal.angle-=Math.PI/12;break;
   case 'e':goal.angle+=Math.PI/12;break;
   case '=':case '+':radius(goal.radius*.81);break;
   case '-':radius(goal.radius*1.23);break;
   case 'pageup':tilt(goal.elevation+.10);break;
   case 'pagedown':tilt(goal.elevation-.10);break;
   case 'home':if(!inside)reset();break;
   default:return;
  }
  constrain();
  event.preventDefault();
 });
 function focusPoint(x,z,distance){
  if(actorFocus)exitActorFocus();
  goal.x=x;goal.z=z;radius(distance);constrain();Object.assign(pose,goal);update(1);
 }
 function tilt(value){goal.elevation=clamp(value,.10,1.48)}
 function focusInterior(x,y,z,distance,keepZoom=false,mode='perspective'){
  projection=mode==='orthographic'?'orthographic':'perspective';
  if(actorFocus)exitActorFocus();
  inside=true;goal.x=x;goal.z=z;goal.focusY=y;
  if(!keepZoom){radius(distance);tilt(.88)}
  camera.near=.08;camera.updateProjectionMatrix();update(0);
 }
 function exitInterior(){
  inside=false;projection='perspective';goal.focusY=null;radius(goal.radius);
  camera.near=.32;camera.updateProjectionMatrix();
 }
 function focusActor(x,y,z,distance,angle,elevation){projection='perspective';actorFocus=true;goal.x=x;goal.z=z;goal.focusY=y;goal.angle=angle;goal.elevation=elevation;radius(distance);camera.near=.075;camera.updateProjectionMatrix();Object.assign(pose,goal);update(1)}
 function exitActorFocus(){if(!actorFocus)return;actorFocus=false;goal.focusY=null;camera.near=.32;camera.updateProjectionMatrix();radius(goal.radius)}
 function setActive(value){active=value;pointers.clear()}
 return {camera,get renderCamera(){return projection==='orthographic'?ortho:camera},resize,update,placement,reset,setActive,focusPoint,focusInterior,exitInterior,focusActor,exitActorFocus,tilt};
}
