import * as T from './park-vendor/three.module.js';

export function parkWalk(start,goal,allowed){
  const direct=(p,q)=>{
    const count=Math.max(1,Math.ceil(p.distanceTo(q)/.26));
    for(let i=1;i<=count;i++){
      const f=i/count;
      if(!allowed(p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f))return false;
    }
    return true;
  };
  if(direct(start,goal))return [goal];
  const grid=.72;
  const nodeKey=(x,z)=>x+','+z;
  const sx=Math.round(start.x/grid),sz=Math.round(start.z/grid);
  const gx=Math.round(goal.x/grid),gz=Math.round(goal.z/grid);
  const h=(x,z)=>Math.hypot(x-gx,z-gz);
  const initial={x:sx,z:sz,cost:0,score:h(sx,sz),previous:null};
  const queue=[initial];
  const best=new Map([[nodeKey(sx,sz),0]]);
  const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while(queue.length){
    queue.sort((a,b)=>b.score-a.score);
    const current=queue.pop();
    if(best.get(nodeKey(current.x,current.z))<current.cost)continue;
    const here=new T.Vector3(current.x*grid,0,current.z*grid);
    if(h(current.x,current.z)<2&&direct(here,goal)){
      const rough=[goal];
      for(let n=current;n?.previous;n=n.previous)rough.push(new T.Vector3(n.x*grid,0,n.z*grid));
      const result=[];
      let origin=start;
      let index=rough.length-1;
      while(index>=0){
        let next=index;
        while(next>0&&direct(origin,rough[next-1]))next--;
        result.push(rough[next]);origin=rough[next];index=next-1;
      }
      return result;
    }
    for(const [dx,dz] of directions){
      const x=current.x+dx,z=current.z+dz;
      if(!allowed(x*grid,z*grid))continue;
      if(dx&&dz&&(!allowed(x*grid,current.z*grid)||!allowed(current.x*grid,z*grid)))continue;
      const key=nodeKey(x,z);
      const cost=current.cost+Math.hypot(dx,dz);
      if((best.get(key)??Infinity)<=cost)continue;
      best.set(key,cost);
      queue.push({x,z,cost,score:cost+h(x,z),previous:current});
    }
  }
  return [];
}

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
  for(const joint of [...person.legs,...person.knees,...person.arms])joint.rotation.set(0,0,0);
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
