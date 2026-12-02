import * as T from './park-vendor/three.module.js';

import {rideLocations,rideGates} from './park-layout.mjs';

const [x,z]=rideLocations.ship;
const scale=.56;
const gate=rideGates.ship;
const plank=new T.BoxGeometry(1,1,1);
const wood=new T.MeshStandardMaterial({color:0xaf8277,roughness:.84});
const gold=new T.MeshStandardMaterial({color:0xecb993,roughness:.75});

export function addPirateShip(scene,model,addSeat){
  const hull=model.getObjectByName('Swinging_Ship');
  model.position.set(x,0,z);
  model.scale.setScalar(scale);

  function step(width,height,depth,localZ,material){
    const mesh=new T.Mesh(plank,material);
    mesh.scale.set(width,height,depth);
    mesh.position.set(0,height*.5,localZ);
    model.add(mesh);
  }
  for(let i=0;i<9;i++)step(2.42,.33+i*.304,.53,6.24-i*.53,i%2?wood:gold);
  scene.add(model);

  const seats=[];
  const cushionY=[-7.03,-7.33,-7.40,-7.40,-7.40,-7.33,-7.03];
  for(let row=0;row<cushionY.length;row++){
    for(const side of [.49,-.49]){
      seats.push(addSeat(hull,'ship',seats.length+1,-3.6+row*1.2,cushionY[row]+.045,side,Math.PI/2,.65,row));
    }
  }

  let time=0;
  function advance(dt){
    time=Math.min(26,time+dt);
    const envelope=T.MathUtils.smoothstep(time,0,6.5)*(1-T.MathUtils.smoothstep(time,19,26));
    hull.rotation.z=Math.sin(time*1.29)*envelope*1.02;
  }
  function approach(seat,side){
    const row=(seat.index-1)>>1;
    const targetX=-3.6+row*1.2;
    const coords=[[side?.52:-.52,0,8.42],[side?.52:-.52,.33,6.24]];
    for(let i=1;i<9;i++)coords.push([side?.52:-.52,.33+i*.304,6.24-i*.53]);
    coords.push([targetX,2.76,1.45],[targetX,2.76,seat.anchor.position.z+.38]);
    return coords.map(point=>model.localToWorld(new T.Vector3(...point)));
  }
  return {
    x,z,gate,seats,radius:3.1,depth:4.53,advance,approach,
    reset(){time=0;hull.rotation.z=0},
  };
}
