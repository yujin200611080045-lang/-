import * as T from './park-vendor/three.module.js';

import {rideLocations,rideGates} from './park-layout.mjs';

const towerBase = .70;
const swingScale = .74;
const turn = Math.PI * 2;
const swingRadius = 2.57;
const deckAngle = Math.PI / 12;
const features = {
  tower: {x:rideLocations.tower[0],z:rideLocations.tower[1],radius:2.76,gate:rideGates.tower},
  swings: {x:rideLocations.swings[0],z:rideLocations.swings[1],radius:2.87,gate:rideGates.swings},
};

const ease = (time,start,end) => T.MathUtils.smoothstep(time,start,end);

export function addTowerAndSwings(scene, models, addSeat) {
  const extras = {};
  if (models.tower) {
    const model = models.tower;
    const gondola = model.getObjectByName('drop-tower_gondola');
    model.position.set(features.tower.x,0,features.tower.z);
    gondola.position.y = towerBase;
    scene.add(model);
    const seats = [];
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI / 2;
      for (const shift of [-.64,.64]) {
        const x = Math.cos(yaw) * shift + Math.sin(yaw) * 1.54;
        const z = -Math.sin(yaw) * shift + Math.cos(yaw) * 1.54;
        seats.push(addSeat(gondola,'tower',seats.length+1,x,.23,z,yaw,.73,side));
      }
    }
    let time = 0;
    extras.tower = {
      ...features.tower, seats, model,
      advance(dt) {
        time = Math.min(17,time + dt);
        gondola.position.y = towerBase + 11.75 * ease(time,0,6.2)
          - 8.90 * Math.pow(T.MathUtils.clamp((time-7.7)/1.34,0,1),1.75)
          - 1.24 * ease(time,9.04,9.63) + .73 * ease(time,9.63,10.7)
          - 2.34 * ease(time,10.95,13.6);
      },
      reset() {time=0;gondola.position.y=towerBase},
    };
  }
  if (models.swings) {
    const model = models.swings;
    const rotor = model.getObjectByName('swing-ride_spin');
    model.position.set(features.swings.x,0,features.swings.z);
    model.scale.setScalar(swingScale);
    scene.add(model);
    const chairs = [];
    const seats = [];
    for (let i = 0; i < 12; i++) {
      const angle = deckAngle + i * turn / 12;
      const chair = rotor.getObjectByName('swing-chair-'+(i+1));
      const x = Math.sin(angle)*swingRadius;
      const z = Math.cos(angle)*swingRadius;
      chairs.push({chair,axis:new T.Vector3(-Math.cos(angle),0,Math.sin(angle))});
      seats.push(addSeat(chair,'swings',i+1,x-chair.position.x,-4.01,z-chair.position.z,angle+Math.PI/2,.59,i));
    }
    let time = 0;
    extras.swings = {
      ...features.swings, seats, model,
      advance(dt) {
        time += dt;
        const speed = ease(time,0,4) * (1-ease(time,17,23));
        rotor.rotation.y = (rotor.rotation.y+dt*speed*1.22)%turn;
        for (const {chair,axis} of chairs) chair.quaternion.setFromAxisAngle(axis,.44*speed);
      },
      reset() {
        time=0;
        for (const {chair} of chairs) chair.quaternion.identity();
      },
    };
  }
  return extras;
}

export function extraRideApproach(ride, seat, side) {
  const end = seat.anchor.getWorldPosition(new T.Vector3());
  const [x,z] = ride.gate;
  const start = Math.atan2(x-ride.x,z-ride.z);
  const finish = Math.atan2(end.x-ride.x,end.z-ride.z);
  const sweep = Math.atan2(Math.sin(finish-start),Math.cos(finish-start));
  const segments = Math.max(1,Math.ceil(Math.abs(sweep)/.55));
  const radius = ride.radius + .16 + side*.12;
  const deck = seat.id==='tower'?.48:.32;
  const path=[new T.Vector3(x,0,z)];
  for(let i=0;i<=segments;i++){
    const a=start+sweep*i/segments;
    path.push(new T.Vector3(ride.x+Math.sin(a)*radius,0,ride.z+Math.cos(a)*radius));
  }
  path.push(new T.Vector3(end.x+Math.sin(finish)*.39,deck,end.z+Math.cos(finish)*.39));
  return path;
}
