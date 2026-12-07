import * as THREE from '../park-vendor/three.module.js';
import {clamp,pond} from './terrain.mjs?v=6';

import {eyeHeight,walkingSurface} from './walk-contact.mjs?v=1';
const speed=4.9;
const keyActions=new Map([
 ['w','forward'],['arrowup','forward'],['s','back'],['arrowdown','back'],
 ['a','left'],['d','right'],['arrowleft','turnLeft'],['arrowright','turnRight'],
]);
export function createWalkingCamera(stage,world,signal,allowSingle){
 const canvas=stage.querySelector('canvas');
 const joystick=stage.querySelector('[data-island-walk]');
 const knob=joystick.querySelector('span');
 const camera=new THREE.PerspectiveCamera(59,1,.075,154);
 const keys=new Set(),look=new THREE.Vector3(),lookPointers=new Map();
 let active=false,movePointer,axisX=0,axisY=0,dirty=true;
 let x,y,z,feet,yaw=.12,pitch=-.065;
 const walkable=(x,z)=>walkingSurface(world,x,z)!==null;
 function initialPosition(){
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
  ({x,z,yaw}=target);
  const land=world.terrain.sample(x,z).y;
  feet=walkingSurface(world,x,z,land)??land;
  y=feet+eyeHeight;
  pitch=-.125;camera.fov=59;camera.updateProjectionMatrix();dirty=true;
  stop();
 }
 function resize(width,height){
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  dirty=true;
 }
 function rotate(dx,dy){
  yaw+=dx*.0061;pitch=clamp(pitch-dy*.0055,-1.21,1.15);
  dirty=true;
 }
 function step(px,pz){
  const next=walkingSurface(world,px,pz,feet);
  if(next===null)return false;
  x=px;z=pz;feet=next;
  return true;
 }
 function update(dt){
  const turn=Number(keys.has('turnRight'))-Number(keys.has('turnLeft'));
  if(turn){yaw+=turn*1.65*dt;dirty=true}
  const right=axisX+Number(keys.has('right'))-Number(keys.has('left'));
  const forward=axisY+Number(keys.has('forward'))-Number(keys.has('back'));
  let moving=false;
  if(dt&&(right||forward)){
   const unit=speed*dt/Math.max(1,Math.hypot(right,forward));
   const dx=(Math.cos(yaw)*right+Math.sin(yaw)*forward)*unit;
   const dz=(Math.sin(yaw)*right-Math.cos(yaw)*forward)*unit;
   const steps=Math.ceil(Math.hypot(dx,dz)/.071);
   for(let i=0;i<steps;i++){
    const a=dx/steps,b=dz/steps;
    if(step(x+a,z+b)){moving=true;continue}
    if(a&&step(x+a,z))moving=true;
    if(b&&step(x,z+b))moving=true;
   }
  }
  const targetHeight=feet+eyeHeight;
  const rise=targetHeight-y;
  y+=rise*(1-Math.exp(-dt*17));
  camera.position.set(x,y,z);
  const c=Math.cos(pitch);
  look.set(x+Math.sin(yaw)*c,y+Math.sin(pitch),z-Math.cos(yaw)*c);
  camera.lookAt(look);
  const changed=dirty||moving||Math.abs(rise)>.001;
  dirty=false;
  return changed;
 }
 function placement(){
  return {x,z,feet,zoom:0,firstPerson:true,facing:Math.round(yaw/(Math.PI/4)+8)%8};
 }
 function centerStick(){
  axisX=0;axisY=0;movePointer=undefined;
  knob.style.transform='';
 }
 function stop(){keys.clear();lookPointers.clear();centerStick()}
 function setActive(value){active=value;stop();dirty=true}
 function revalidate(){
  if(walkingSurface(world,x,z,feet)===null)reset();
 }
 function listen(element,type,handler){element.addEventListener(type,handler,{signal})}
 listen(canvas,'pointerdown',event=>{
  if(!active||lookPointers.size===2||event.button!==0)return;
  canvas.setPointerCapture(event.pointerId);
  lookPointers.set(event.pointerId,[event.clientX,event.clientY]);
 });
 listen(canvas,'pointermove',event=>{
  const before=lookPointers.get(event.pointerId);
  if(!before)return;
  const after=[event.clientX,event.clientY];
  lookPointers.set(event.pointerId,after);
  const dx=after[0]-before[0],dy=after[1]-before[1];
  if(lookPointers.size===1){
   if(allowSingle())rotate(dx,dy);
   return;
  }
  const other=[...lookPointers.entries()].find(([id])=>id!==event.pointerId)[1];
  const ax=before[0]-other[0],ay=before[1]-other[1],bx=after[0]-other[0],by=after[1]-other[1];
  const d1=Math.hypot(ax,ay),d2=Math.hypot(bx,by);
  let twist=0;
  if(Math.min(d1,d2)>12){
   camera.fov=clamp(camera.fov*d1/d2,31,77);
   camera.updateProjectionMatrix();
   twist=Math.atan2(ax*by-ay*bx,ax*bx+ay*by);
  }
  rotate(dx*.5-twist*112,dy*.5);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  listen(canvas,type,event=>lookPointers.delete(event.pointerId));
  listen(joystick,type,event=>{if(event.pointerId===movePointer)centerStick()});
 }
 function moveStick(event){
  const box=joystick.getBoundingClientRect(),radius=box.width*.35;
  const dx=(event.clientX-box.left-box.width/2)/radius;
  const dy=(event.clientY-box.top-box.height/2)/radius;
  const length=Math.hypot(dx,dy),divisor=Math.max(1,length);
  const gain=length<.12?0:1;
  axisX=dx/divisor*gain;axisY=-dy/divisor*gain;
  knob.style.transform='translate('+axisX*radius+'px,'+(-axisY*radius)+'px)';
 }
 listen(joystick,'pointerdown',event=>{
  if(!active||movePointer!==undefined||event.button!==0)return;
  event.preventDefault();
  joystick.setPointerCapture(event.pointerId);
  movePointer=event.pointerId;moveStick(event);
 });
 listen(joystick,'pointermove',event=>{if(event.pointerId===movePointer)moveStick(event)});
 listen(canvas,'keydown',event=>{
  if(!active)return;
  const key=event.key.toLowerCase();
  if(key==='home'){reset();event.preventDefault();return}
  const action=keyActions.get(key);
  if(!action)return;
  keys.add(action);event.preventDefault();
 });
 listen(canvas,'keyup',event=>keys.delete(keyActions.get(event.key.toLowerCase())));
 listen(canvas,'blur',()=>keys.clear());
 listen(window,'blur',stop);
 reset();
 return {camera,resize,update,placement,reset,setActive,stop,revalidate};
}
