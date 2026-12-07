import * as THREE from '../park-vendor/three.module.js';
import {clamp,exploreRadius,overviewSpan} from './terrain.mjs?v=6';

const elevation=.98;
const fov=39;
const tanFov=Math.tan(fov*Math.PI/360);
const startAngle=.33;
const minRadius=16;
const damp=(current,target,t)=>current+(target-current)*t;
const shortAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

export function createCamera(canvas,terrain,reduced,signal,allowSingle){
 const camera=new THREE.PerspectiveCamera(fov,1,.32,1100);
 const pose={x:0,z:0,radius:165,angle:startAngle};
 const goal={...pose};
 const pointers=new Map();
 let maxRadius=165,width=1,height=1,active=true;
 function radius(value){
  goal.radius=clamp(value,minRadius,maxRadius*1.12);
 }
 function constrain(){
  const bound=exploreRadius*Math.min(1,2.1*overviewSpan/goal.radius);
  const scale=Math.max(1,Math.hypot(goal.x,goal.z)/bound);
  goal.x/=scale;goal.z/=scale;
 }
 function pan(dx,dy){
  const units=2*goal.radius*tanFov/height;
  const x=-dx*units,z=-dy*units/Math.sin(elevation);
  const c=Math.cos(goal.angle),s=Math.sin(goal.angle);
  goal.x+=x*c+z*s;
  goal.z+=-x*s+z*c;
  constrain();
 }
 function reset(snap=false){
  Object.assign(goal,{x:0,z:0,radius:maxRadius,angle:startAngle});
  if(snap)Object.assign(pose,goal);
 }
 function resize(w,h,initial=false){
  const relative=goal.radius/maxRadius;
  width=w;height=h;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  maxRadius=overviewSpan/(tanFov*Math.min(1,camera.aspect));
  if(initial)reset(true);
  else{radius(maxRadius*relative);constrain()}
 }
 function update(dt){
  const t=reduced?1:1-Math.exp(-dt*14);
  const angle=shortAngle(pose.angle,goal.angle);
  const changed=Math.max(Math.abs(pose.x-goal.x),Math.abs(pose.z-goal.z),Math.abs(pose.radius-goal.radius),Math.abs(angle))>.00017;
  pose.x=damp(pose.x,goal.x,t);pose.z=damp(pose.z,goal.z,t);pose.radius=damp(pose.radius,goal.radius,t);
  pose.angle+=angle*t;
  const focus=clamp((105-pose.radius)/75);
  const y=1.5+clamp(terrain.sample(pose.x,pose.z).y,-1,14)*focus;
  const arm=Math.cos(elevation)*pose.radius;
  camera.position.set(pose.x+Math.sin(pose.angle)*arm,y+Math.sin(elevation)*pose.radius,pose.z+Math.cos(pose.angle)*arm);
  camera.lookAt(pose.x,y,pose.z);
  return changed;
 }
 function placement(){
  return {x:pose.x,z:pose.z,zoom:pose.radius,facing:Math.round(pose.angle/(Math.PI/4)+8)%8};
 }
 function listen(type,fn,options={}){canvas.addEventListener(type,fn,{...options,signal})}
 const point=event=>[event.clientX,event.clientY];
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
   if(allowSingle())pan(next[0]-old[0],next[1]-old[1]);
   return;
  }
  const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)[1];
  const a=[old[0]-other[0],old[1]-other[1]],b=[next[0]-other[0],next[1]-other[1]];
  const d1=Math.hypot(...a),d2=Math.hypot(...b);
  if(Math.min(d1,d2)>12){
   radius(goal.radius*d1/d2);
   goal.angle-=shortAngle(Math.atan2(a[1],a[0]),Math.atan2(b[1],b[0]));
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
   case 'home':reset();break;
   default:return;
  }
  constrain();
  event.preventDefault();
 });
 function focusPoint(x,z,distance){
  goal.x=x;goal.z=z;radius(distance);constrain();Object.assign(pose,goal);update(1);
 }
 function setActive(value){active=value;pointers.clear()}
 return {camera,resize,update,placement,reset,setActive,focusPoint};
}
