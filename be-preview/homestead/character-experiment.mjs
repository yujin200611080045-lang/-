import * as THREE from '../park-vendor/three.module.js';
import {characterPath} from './character-path.mjs?v=1';
import {walkingContact} from './walk-contact.mjs?v=1';
const atlasUrl=new URL('./assets/character/rig-front.webp',import.meta.url).href;
// Distinct painted pieces from the original transparent atlas; each is rotated at its joint.
const rects={head:[20,0,325,330],torso:[360,15,250,332],upperL:[718,49,145,269],upperR:[966,49,151,269],foreL:[85,389,180,224],foreR:[390,389,177,220],handL:[684,404,122,190],handR:[1024,404,121,190],thighL:[70,635,178,306],thighR:[400,635,190,306],shinL:[688,647,150,272],shinR:[996,647,145,272],bootL:[48,982,187,256],bootR:[390,982,190,256]};
export function createCharacterExperiment(scene,world,changed){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=768;const ctx=canvas.getContext('2d');
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.06,depthTest:true,depthWrite:false,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.8,1.2),material);mesh.visible=false;scene.add(mesh);
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(.24,32),new THREE.MeshBasicMaterial({color:0x243521,transparent:true,opacity:.20,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,.65,1);shadow.visible=false;scene.add(shadow);
 const image=new Image();let loaded=false,enabled=false,at=null,route=[],phase=0,clock=0,wave=0,disposed=false;
 image.onload=()=>{if(disposed)return;loaded=true;changed()};image.src=atlasUrl;
 function piece(name,x,y,w,h){ctx.drawImage(image,...rects[name],x,y,w,h)}
 function limb(x,y,angle,draw){ctx.save();ctx.translate(x,y);ctx.rotate(angle);draw();ctx.restore()}
 function paint(moving){
  if(!loaded)return;ctx.clearRect(0,0,512,768);
  const stride=moving?Math.sin(phase)*.32:0,breathe=Math.sin(clock*2.1)*2;
  for(const [side,sign] of [['L',-1],['R',1]]){
   limb(256+sign*55,458,sign*stride,()=>{
    piece('thigh'+side,-45,-12,90,139);
    limb(0,112,Math.max(0,-sign*stride)*.75,()=>{piece('shin'+side,-44,-12,88,124);limb(0,94,-sign*stride*.36,()=>piece('boot'+side,-50,-5,100,105))})
   });
  }
  for(const [side,sign] of [['L',-1],['R',1]]){
   limb(256+sign*84,299+breathe,-sign*.14-sign*stride*.75+(side==='R'?wave*-1.4:0),()=>{
    piece('upper'+side,-39,-9,78,111);
    limb(sign*5,86,sign*.10+(side==='R'?wave*Math.sin(clock*8)*.35:0),()=>{piece('fore'+side,-36,-7,72,94);piece('hand'+side,-22,74,44,57)})
   });
  }
  piece('torso',155,258+breathe,202,225);
  piece('head',116,16+breathe,280,280);
  texture.needsUpdate=true;
 }
 function enable(value,position){
  enabled=value;
  if(value&&!at){const feet=walkingContact(world,position.x,position.z,undefined,{height:1.2,radius:.18})?.feet;
   if(Number.isFinite(feet))at={x:position.x,z:position.z,feet};
  }
  if(!value)route=[];changed();
 }
 function go(point){
  if(!enabled||!point||!loaded)return false;
  if(!at){const contact=walkingContact(world,point.x,point.z,undefined,{height:1.2,radius:.18});if(!contact)return false;at={...point,feet:contact.feet};changed();return true}
  const next=characterPath(world,at,point);if(!next)return false;route=next;changed();return true;
 }
 function tick(dt,camera){
  if(!enabled||!at||!loaded){mesh.visible=shadow.visible=false;return false}
  mesh.visible=shadow.visible=true;clock+=dt;
  let budget=dt*1.35,moving=false;
  while(route.length&&budget>0){
   const p=route[0],d=Math.hypot(p.x-at.x,p.z-at.z);
   if(d<.001){at=p;route.shift();continue}
   const advance=Math.min(d,budget),x=at.x+(p.x-at.x)*advance/d,z=at.z+(p.z-at.z)*advance/d;
   const c=walkingContact(world,x,z,at.feet,{height:1.2,radius:.18});
   if(!c){route=[];break}at={x,z,feet:c.feet};phase+=advance*10;moving=true;budget-=advance;if(advance>=d-.001)route.shift();
  }
  mesh.position.set(at.x,at.feet+.6,at.z);mesh.rotation.y=Math.atan2(camera.position.x-at.x,camera.position.z-at.z);
  shadow.position.set(at.x,at.feet+.015,at.z);wave=Math.max(0,wave-dt*.8);paint(moving);return true;
 }
 return {enable,go,tick,wave(){wave=1},dispose(){disposed=true;mesh.removeFromParent();shadow.removeFromParent();mesh.geometry.dispose();shadow.geometry.dispose();material.dispose();shadow.material.dispose();texture.dispose()}};
}
