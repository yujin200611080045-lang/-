import * as T from './park-vendor/three.module.js';
import {rideGates,rideLocations} from './park-layout.mjs';

const box=new T.BoxGeometry(1,1,1);
const cylinder=new T.CylinderGeometry(1,1,1,40);
const globe=new T.SphereGeometry(1,12,8);
const material=(color,emissive=0)=>new T.MeshStandardMaterial({
 color,roughness:.72,emissive,emissiveIntensity:.9,
});
const brass=material(0xddac79), plum=material(0x5a4e79), cream=material(0xead6bf);
const light=material(0xffd6a3,0xf89158), turquoise=material(0x5dcbcc,0x287984);
const pink=material(0xd986ae), blue=material(0x708cd7);

function mesh(parent,geometry,mat,x,y,z,w,h=w,d=w){
 const node=new T.Mesh(geometry,mat);
 node.position.set(x,y,z);node.scale.set(w,h,d);parent.add(node);
 return node;
}

function bulbRing(parent,count,radius,y){
 const bulbs=new T.InstancedMesh(globe,light,count);
 const form=new T.Object3D();
 form.scale.setScalar(.085);
 for(let i=0;i<count;i++){
  const a=i*Math.PI*2/count;
  form.position.set(radius*Math.cos(a),y,radius*Math.sin(a));
  form.updateMatrix();bulbs.setMatrixAt(i,form.matrix);
 }
 parent.add(bulbs);
}

export function addMoonRide(scene,addSeat){
 const [x,z]=rideLocations.moon;
 const root=new T.Group();root.position.set(x,0,z);scene.add(root);
 mesh(root,cylinder,plum,0,.10,0,3.27,.20,3.27);
 mesh(root,cylinder,brass,0,.214,0,3.17,.068,3.17);
 bulbRing(root,36,3.26,.19);
 mesh(root,box,plum,0,.065,3.45,1.68,.13,.64);
 mesh(root,cylinder,plum,0,2.32,0,.26,4.58,.26);
 mesh(root,cylinder,turquoise,0,3.11,0,.29,.09,.29);

 const header=new T.Group();root.add(header);header.position.y=4.74;
 mesh(header,globe,cream,0,.23,0,.36,.33,.34);
 for(const side of [-1,1]){
  const ear=mesh(header,globe,cream,side*.17,.64,0,.106,.34,.096);
  ear.rotation.z=-side*.18;
  mesh(header,globe,pink,side*.18,.67,.064,.058,.225,.043).rotation.z=-side*.18;
  mesh(header,globe,plum,side*.12,.27,.301,.027);
 }

 const stage=new T.Group();root.add(stage);stage.position.y=.30;
 mesh(stage,cylinder,blue,0,.056,0,2.87,.14,2.87);
 mesh(stage,cylinder,turquoise,0,.064,0,2.89,.035,2.89);
 bulbRing(stage,32,2.88,.11);
 const seats=[];
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2;
  const pod=new T.Group();stage.add(pod);
  pod.position.set(2.14*Math.sin(a),0,2.14*Math.cos(a));
  pod.rotation.y=a;
  const tint=i%2?blue:pink;
  mesh(pod,globe,tint,0,.29,0,.81,.27,.53);
  mesh(pod,box,cream,0,.36,.04,1.33,.11,.69);
  mesh(pod,box,tint,0,.52,-.31,1.47,.42,.16);
  for(const side of [-1,1]){
   mesh(pod,box,tint,side*.72,.51,.03,.12,.36,.66);
   seats.push(addSeat(pod,'moon',seats.length+1,side*.31,.42,.06,0,.65,i));
  }
 }

 let time=0;
 return {
  x,z,gate:rideGates.moon,seats,radius:3.28,
  advance(dt){
   time+=dt;
   const ramp=T.MathUtils.smoothstep(time,0,3.2);
   stage.rotation.y=(stage.rotation.y+dt*ramp*.72)%(Math.PI*2);
   stage.position.y=.30+ramp*(1.68-.90*Math.cos(time*.57));
  },
  reset(){time=0;stage.rotation.y=0;stage.position.y=.30},
 };
}

export function addLanternGarden(scene){
 const [x,z]=rideLocations.garden;
 const root=new T.Group();root.position.set(x,0,z);scene.add(root);
 mesh(root,box,plum,0,.016,0,8.14,.055,7.36);
 mesh(root,box,cream,0,.025,2.42,2.1,.067,3.25);
 mesh(root,cylinder,cream,0,.049,.24,1.66,.073,1.66);
 mesh(root,cylinder,plum,0,.081,.24,1.53,.033,1.53);
 const star=new T.Shape();
 for(let i=0;i<10;i++){
  const a=Math.PI/2+i*Math.PI/5,r=i%2===0?.86:.35;
  const px=r*Math.cos(a),py=r*Math.sin(a);
  if(i===0)star.moveTo(px,py);else star.lineTo(px,py);
 }
 star.closePath();
 const starGeometry=new T.ShapeGeometry(star);
 const mark=mesh(root,starGeometry,light,0,.103,.24,1);
 mark.rotation.x=-Math.PI/2;

 const blocks=[];
 for(const side of [-1,1]){
  const px=side*1.83,pz=1.93;
  mesh(root,cylinder,brass,px,1.18,pz,.087,2.36,.087);
  mesh(root,cylinder,plum,px,.11,pz,.23,.22,.23);
  blocks.push([x+px,z+pz,.23]);
  for(let i=0;i<5;i++){
   const lz=-2.76+i*1.19,lx=side*(3.26+(i%2)*.25);
   mesh(root,cylinder,plum,lx,.47,lz,.044,.94,.044);
   const lantern=mesh(root,globe,i%2?turquoise:light,lx,1.05,lz,.16,.22,.16);
   lantern.rotation.z=side*.12;
   blocks.push([x+lx,z+lz,.20]);
  }
  const benchX=side*2.14,benchZ=-2.60;
  mesh(root,box,brass,benchX,.38,benchZ,1.52,.15,.60);
  mesh(root,box,plum,benchX,.70,benchZ-.28,1.52,.42,.12);
  for(const d of [-.55,.55])mesh(root,box,plum,benchX+d,.17,benchZ,.12,.34,.49);
  blocks.push([x+benchX,z+benchZ,.78]);
 }
 const arch=new T.CatmullRomCurve3([new T.Vector3(-1.83,2.31,1.93),new T.Vector3(-1.18,2.95,1.93),
  new T.Vector3(0,3.26,1.93),new T.Vector3(1.18,2.95,1.93),new T.Vector3(1.83,2.31,1.93)]);
 root.add(new T.Mesh(new T.TubeGeometry(arch,36,.057,8),brass));
 for(let i=0;i<11;i++){
  const p=arch.getPointAt(i/10);
  mesh(root,globe,i%2?turquoise:light,p.x,p.y-.12,p.z,.092,.127,.092);
 }

 for(const [sx,sy,sz,size] of [[-1.08,2.27,-2.7,.48],[.05,2.83,-2.81,.64],[1.35,2.31,-2.7,.45]]){
  mesh(root,cylinder,brass,sx,sy*.45,sz,.041,sy*.90,.041);
  mesh(root,starGeometry,new T.MeshBasicMaterial({color:0xffdda2,side:T.DoubleSide}),sx,sy,sz,size*1.18);
  blocks.push([x+sx,z+sz,.24]);
 }
 return blocks;
}
