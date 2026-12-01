const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
export const arena={x:-12,z:17,halfX:4.55,halfZ:3.45,gate:[-6.62,17]};
export const course={x:18.2,z:6.4,gate:[17.0,9.55]};
export function extraFootprint(x,z){
  return (Math.abs(x-arena.x)<5.4&&Math.abs(z-arena.z)<4.3)||
    (Math.abs(x-course.x)<1.75&&Math.abs(z-course.z)<3.7);
}
export function makeCars(){
  return [{x:2.0,z:0,yaw:Math.PI/2,vx:0,vz:0},{x:-1.8,z:-.8,yaw:Math.PI/2,vx:0,vz:0}];
}
function drive(car,x,z,dt,speed){
  const response=Math.min(1,dt*(x||z?4.5:2.6));
  car.vx+=(x*speed-car.vx)*response;
  car.vz+=(z*speed-car.vz)*response;
  car.x+=car.vx*dt;
  car.z+=car.vz*dt;
  for(const [axis,velocity,limit] of [['x','vx',arena.halfX-.94],['z','vz',arena.halfZ-.94]]){
    if(Math.abs(car[axis])<=limit)continue;
    car[axis]=clamp(car[axis],-limit,limit);
    car[velocity]*=-.34;
  }
  if(Math.hypot(x,z)>.08){
    const turn=Math.atan2(x,z)-car.yaw;
    car.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*7);
  }
}
export function driveCars(cars,steer,elapsed,dt){
  const [you,mate]=cars;
  drive(you,steer.x,steer.z,dt,4.85);
  const goalX=clamp(you.x+Math.sin(elapsed*1.32)*1.5,-3.35,3.35);
  const goalZ=clamp(you.z+Math.cos(elapsed*.91)*1.32,-2.35,2.35);
  const dx=goalX-mate.x,dz=goalZ-mate.z,denom=Math.max(.48,Math.hypot(dx,dz));
  drive(mate,dx/denom,dz/denom,dt,3.95);
  const gapX=mate.x-you.x,gapZ=mate.z-you.z,dist=Math.hypot(gapX,gapZ);
  if(dist>=1.76)return false;
  const nx=dist?gapX/dist:1,nz=dist?gapZ/dist:0;
  const overlap=(1.76-dist)*.5;
  you.x-=nx*overlap;you.z-=nz*overlap;mate.x+=nx*overlap;mate.z+=nz*overlap;
  for(const car of cars){
    car.x=clamp(car.x,.94-arena.halfX,arena.halfX-.94);
    car.z=clamp(car.z,.94-arena.halfZ,arena.halfZ-.94);
  }
  const approach=(you.vx-mate.vx)*nx+(you.vz-mate.vz)*nz;
  if(approach<=0)return false;
  const kick=approach*.77;
  you.vx-=nx*kick;you.vz-=nz*kick;mate.vx+=nx*kick;mate.vz+=nz*kick;
  return approach>.62;
}

export const tees=[{x:0,z:2.21},{x:-.29,z:2.26},{x:.30,z:2.24}];
export const cup={x:0,z:-2.18};
export function golfObstacles(hole,time){
  if(hole===0)return [];
  if(hole===1)return [{x:-.29,z:1.04,w:.31,d:.15},{x:.29,z:.45,w:.29,d:.15}];
  return [{x:Math.sin(time*2.25)*.30,z:.66,w:.24,d:.13}];
}
export function makeGolfBall(hole){
  return {...tees[hole],vx:0,vz:0,strokes:0,sunk:false};
}
export function golfMoving(ball){return Math.hypot(ball.vx,ball.vz)>.06}
export function putt(ball,angle,power){
  if(golfMoving(ball)||ball.sunk)return false;
  const a=angle*Math.PI/180;
  const speed=clamp(power,1,100)*.079+.12;
  ball.vx=Math.sin(a)*speed;ball.vz=-Math.cos(a)*speed;
  ball.strokes++;
  return true;
}
function rail(ball,key,v,min,max){
  if(ball[key]<min){ball[key]=min;ball[v]=Math.abs(ball[v])*.58}
  if(ball[key]>max){ball[key]=max;ball[v]=-Math.abs(ball[v])*.58}
}
function obstacle(ball,{x,z,w,d}){
  const dx=ball.x-x,dz=ball.z-z,overX=w/2+.034-Math.abs(dx),overZ=d/2+.034-Math.abs(dz);
  if(overX<=0||overZ<=0)return;
  if(overX<overZ){const side=Math.sign(dx)||1;ball.x+=side*overX;if(ball.vx*side<0)ball.vx*=-.62}
  else{const side=Math.sign(dz)||1;ball.z+=side*overZ;if(ball.vz*side<0)ball.vz*=-.62}
}
export function rollGolf(ball,obstacles,dt){
  if(ball.sunk||!golfMoving(ball))return;
  // Windmill pillars leave the original central tunnel open.
  const supports=[{x:-.42,z:-.27,w:.52,d:.79},{x:.42,z:-.27,w:.52,d:.79}];
  const steps=Math.max(1,Math.ceil(dt*240)),step=dt/steps;
  for(let i=0;i<steps;i++){
    ball.x+=ball.vx*step;ball.z+=ball.vz*step;
    rail(ball,'x','vx',-.455,.455);rail(ball,'z','vz',-2.54,2.52);
    for(const block of supports)obstacle(ball,block);
    for(const block of obstacles)obstacle(ball,block);
    if(Math.hypot(ball.x-cup.x,ball.z-cup.z)<.076&&Math.hypot(ball.vx,ball.vz)<1.45){
      Object.assign(ball,{...cup,vx:0,vz:0,sunk:true});return;
    }
    const speed=Math.hypot(ball.vx,ball.vz);
    const decay=Math.max(0,1-step*(.32+.89*speed)/Math.max(speed,.01));
    ball.vx*=decay;ball.vz*=decay;
  }
  if(!golfMoving(ball))ball.vx=ball.vz=0;
}
