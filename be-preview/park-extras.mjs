import * as T from './park-vendor/three.module.js';
import {GLTFLoader} from './park-vendor/GLTFLoader.js';
import {poseSeat,sit,stand,movePerson} from './park-walk.mjs?v=03';
import {arena,course,makeCars,driveCars,tees,cup,golfObstacles,makeGolfBall,golfMoving,putt,rollGolf} from './park-games-physics.mjs?v=01';
import {loadStriker,strikerFootprint} from './park-striker.mjs';
import {loadBounceHouse,bounceFootprint} from './park-bounce-house.mjs';
import {extraFootprint as gamesFootprint} from './park-games-physics.mjs?v=01';
export const extraFootprint=(x,z)=>gamesFootprint(x,z)||strikerFootprint(x,z)||bounceFootprint(x,z);

const loader=new GLTFLoader();
const getModel=name=>loader.loadAsync(new URL('./park-assets/'+name+'.glb',import.meta.url).href);
const cube=new T.BoxGeometry(1,1,1);
const ballGeometry=new T.SphereGeometry(1,15,10);
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.81,...extra});
const wood=mat(0x88607a),cream=mat(0xefbc9f),floor=mat(0x5d5c83);
const lamp=new T.MeshBasicMaterial({color:0xffd093});
function place(parent,geometry,material,x,y,z,sx,sy=sx,sz=sx){
  const obj=new T.Mesh(geometry,material);
  obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);parent.add(obj);return obj;
}
function box(parent,material,x,y,z,w,h,d){return place(parent,cube,material,x,y,z,w,h,d)}
function group(parent,x=0,y=0,z=0){
  const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
}
function cam(camera,x,y,z,px,py,pz){
  camera.position.set(x,y,z);camera.lookAt(px,py,pz);
}

async function bumperGame(scene){
  const asset=(await getModel('bumper-car')).scene;
  const root=group(scene,arena.x,.045,arena.z);
  const {halfX,halfZ}=arena;
  box(root,wood,0,.015,0,2*halfX+.15,.12,2*halfZ+.15);
  box(root,floor,0,.086,0,2*halfX-.12,.025,2*halfZ-.12);
  for(const z of [-halfZ,halfZ]){
    box(root,cream,0,.25,z,2*halfX,.20,.09);
    for(let x=-4.2;x<=4.21;x+=1.4)place(root,ballGeometry,lamp,x,.395,z,.062);
  }
  box(root,cream,-halfX,.25,0,.09,.20,2*halfZ);
  for(const z of [-2.34,2.34])box(root,cream,halfX,.25,z,.09,.20,2.23);
  box(root,wood,5.92,.014,0,2.75,.05,2.42);
  const cars=[group(root),group(root)];
  const seats=cars.map((car,index)=>{
    const model=asset.clone(true);
    model.scale.setScalar(.79);car.add(model);
    if(index){
      model.traverse(mesh=>{
        if(!mesh.isMesh||mesh.name.includes('bulb'))return;
        mesh.material=mesh.material.clone();
        mesh.material.color.set(0xffbbb8);
      });
    }
    return {anchor:group(car,0,.355,-.28),scale:.70};
  });
  const pos=new T.Vector3(),rot=new T.Quaternion();
  let bodies=makeCars(),riders=[],elapsed=0,count=0,debounce=0,running=false;
  function sync(){
    for(let i=0;i<2;i++){
      const motion=bodies[i],car=cars[i];
      car.position.set(motion.x,.105,motion.z);
      car.rotation.y=motion.yaw;
    }
  }
  sync();
  function enter(people){
    running=false;elapsed=count=debounce=0;bodies=makeCars();sync();
    riders=people.map((person,index)=>{
      const seat=seats[index];
      poseSeat(person,seat,pos,rot);
      const walkPos=pos.clone();walkPos.y=0;walkPos.z+=index===0?.62:-.60;
      const via=new T.Vector3(arena.x+3.95,0,arena.z+(index===0?.65:-.72));
      const approach=index===0?[via,walkPos]:[via,new T.Vector3(arena.x+.4,0,arena.z-1.48),walkPos];
      return {person,seat,path:approach,start:null,rotation:null,amount:0};
    });
  }
  function step(dt,input,walkPose){
    if(!running){
      let ready=true;
      for(const rider of riders){
        const {person,seat}=rider;
        if(rider.path.length){
          movePerson(person,rider.path,2.9*dt,dt);walkPose(person,true,dt);ready=false;continue;
        }
        if(!rider.start){rider.start=person.g.position.clone();rider.rotation=person.g.quaternion.clone()}
        rider.amount=Math.min(1,rider.amount+dt/.48);
        const t=T.MathUtils.smoothstep(rider.amount,0,1);
        poseSeat(person,seat,pos,rot);
        person.g.position.copy(rider.start).lerp(pos,t);
        person.g.position.y+=Math.sin(t*Math.PI)*.11;
        person.g.quaternion.copy(rider.rotation).slerp(rot,t);
        sit(person,seat,t);
        if(t<1)ready=false;
      }
      running=ready;
      return;
    }
    elapsed+=dt;debounce=Math.max(0,debounce-dt);
    if(driveCars(bodies,input,elapsed,dt)&&debounce===0){count++;debounce=.42}
    sync();
    for(const {person,seat} of riders){
      poseSeat(person,seat,pos,rot);
      person.g.position.copy(pos);person.g.quaternion.copy(rot);
      sit(person,seat);
      for(const elbow of person.elbows)elbow.rotation.x=-.24;
    }
  }
  return {
    id:'bumper',entry:arena.gate,
    blocks:(x,z)=>Math.abs(x-arena.x)<arena.halfX+.16&&Math.abs(z-arena.z)<arena.halfZ+.16,
    enter,step,get running(){return running},get count(){return count},
    camera(camera){
      const y=Math.max(7.8,6.3/camera.aspect);
      cam(camera,arena.x,y,arena.z+Math.max(4.4,y*.48),arena.x,.11,arena.z+.16);
    },
    exit(){riders=[];running=false;bodies=makeCars();sync()},
  };
}

async function golfGame(scene){
  const asset=(await getModel('mini-golf-course')).scene;
  const root=group(scene,course.x,.049,course.z);
  root.add(asset);
  const sails=asset.getObjectByName('mini-golf-course_sails');
  if(!sails)throw new Error('Golf model is missing the windmill sails');
  box(root,wood,-.81,.035,1.05,.34,.07,3.32);
  box(root,wood,.81,.035,1.05,.34,.07,3.32);
  const marker=mat(0xf8ead3,{emissive:0x8b713c,emissiveIntensity:.24});
  const ball=place(root,ballGeometry,marker,0,.152,2.21,.036);
  const aim=group(root);aim.visible=false;
  for(let i=1;i<=5;i++)place(aim,ballGeometry,lamp,0,.144,-i*.088,.020-i*.0017,.008,.020-i*.0017);
  const guide=new T.Mesh(new T.RingGeometry(.052,.063,25),new T.MeshBasicMaterial({color:0xffde82,side:T.DoubleSide}));
  guide.rotation.x=-Math.PI/2;
  guide.position.set(cup.x,.13,cup.z);
  root.add(guide);
  const blocks=[0,1].map((_,i)=>box(root,i?cream:wood,0,.19,0,.2,.14,.1));
  for(const block of blocks)block.visible=false;
  let hole=0,state=makeGolfBall(0),elapsed=0,total=0,angle=0,sinkTime=0,people=[];
  let hitTime=0;
  function showCourse(){
    const obstacles=golfObstacles(hole,elapsed);
    for(let i=0;i<blocks.length;i++){
      const obstacle=obstacles[i],block=blocks[i];
      block.visible=!!obstacle;
      if(obstacle){
        block.position.set(obstacle.x,.18,obstacle.z);
        block.scale.set(obstacle.w,.12,obstacle.d);
      }
    }
    return obstacles;
  }
  function arrangePeople(){
    for(let i=0;i<people.length;i++){
      const person=people[i];
      stand(person);
      person.g.position.set(course.x+(i===0?-.93:.95),0,course.z+state.z+(i===0?0:-.45));
      person.g.rotation.y=(i===0?1:-1)*Math.PI/2;
    }
  }
  function openHole(index){
    hole=index;state=makeGolfBall(hole);sinkTime=0;
    ball.visible=true;ball.position.set(state.x,.152,state.z);
    angle=0;hitTime=0;arrangePeople();showCourse();
  }
  function enter(group){
    people=group;
    elapsed=0;total=0;openHole(0);
  }
  function hit(power){
    if(!putt(state,angle,power))return false;
    hitTime=.48;total++;return true;
  }
  function step(dt){
    elapsed+=dt;
    const obstacles=showCourse();
    rollGolf(state,obstacles,dt);
    if(hitTime>0){
      hitTime=Math.max(0,hitTime-dt);
      people[0].arms[0].rotation.x=-Math.sin(hitTime/.48*Math.PI)*.88;
    }
    if(state.sunk)sinkTime+=dt;
    ball.visible=sinkTime<.24;
    ball.position.set(state.x,.152-Math.min(.1,sinkTime*.43),state.z);
    aim.visible=!golfMoving(state)&&!state.sunk;
    aim.position.set(state.x,0,state.z);
    aim.rotation.y=-angle*Math.PI/180;
  }
  return {
    id:'golf',entry:course.gate,
    blocks:(x,z)=>Math.abs(x-course.x)<.80&&Math.abs(z-course.z)<2.8,
    enter,step,hit,
    aim(value,power){angle=value;aim.scale.z=.55+power*.009},
    get moving(){return golfMoving(state)},get sunk(){return state.sunk},
    get hole(){return hole},get strokes(){return state.strokes},get total(){return total},
    next(){if(state.sunk&&hole<tees.length-1)openHole(hole+1);else if(state.sunk){total=0;openHole(0)}},
    advance(dt){sails.rotation.z-=dt*1.75},
    camera(camera){
      const height=Math.max(5.0,3.0/camera.aspect);
      cam(camera,course.x+1.38,height,course.z+3.15,course.x,.17,course.z-.17);
    },
    exit(){people=[];ball.visible=true;ball.position.set(0,.152,2.21);aim.visible=false;blocks.forEach(b=>{b.visible=false})},
  };
}

export async function loadParkGames(scene){
  const results=await Promise.allSettled([bumperGame(scene),golfGame(scene),loadStriker(scene,getModel),loadBounceHouse(scene,getModel)]);
  const games={};
  for(const result of results){
    if(result.status==='fulfilled')games[result.value.id]=result.value;
    else console.error('Park attraction unavailable',result.reason);
  }
  return games;
}
