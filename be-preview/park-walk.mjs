import * as T from './park-vendor/three.module.js';

export function poseSeat(person,seat,position,rotation){
  seat.anchor.getWorldQuaternion(rotation);
  seat.anchor.getWorldPosition(position);
  position.add(new T.Vector3(0,-.62*seat.scale*person.look.height/100,0).applyQuaternion(rotation));
}

export function sit(person,seat,amount=1){
  const scale=person.look.height/100;
  person.g.scale.setScalar(scale*T.MathUtils.lerp(1,seat.scale,amount));
  person.hips.position.y=.63;
  person.legs.forEach((leg,i)=>{
    leg.rotation.x=-1.28*amount;
    leg.rotation.z=(i?1:-1)*.07*amount;
    person.knees[i].rotation.x=1.14*amount;
  });
  person.arms.forEach((arm,i)=>{
    arm.rotation.x=(-.44-i*.04)*amount;
    arm.rotation.z=(i?1:-1)*.10*amount;
  });
}

export function stand(person){
  person.g.scale.setScalar(person.look.height/100);
  for(const joint of [...person.legs,...person.knees,...person.arms,...person.elbows])joint.rotation.set(0,0,0);
  person.head.rotation.set(0,0,0);
  person.g.rotation.set(0,person.g.rotation.y,0);
}

export function movePerson(person,path,step,dt){
  if(!path.length)return false;
  const position=person.g.position;
  const delta=new T.Vector3().subVectors(path[0],position);
  if(delta.length()<step){
    position.copy(path.shift());
    return true;
  }
  delta.setLength(step);
  position.add(delta);
  const target=Math.atan2(delta.x,delta.z);
  const gap=Math.atan2(Math.sin(target-person.g.rotation.y),Math.cos(target-person.g.rotation.y));
  if(Math.hypot(delta.x,delta.z)>.001)person.g.rotation.y+=gap*Math.min(1,dt*13);
  return true;
}
