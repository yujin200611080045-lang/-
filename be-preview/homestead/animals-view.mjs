import {createPetResources} from './pet-resources.mjs?v=2';
import * as THREE from '../park-vendor/three.module.js';
import {animalMood,species} from './animals-state.mjs?v=25';
import {insideRegion,fenceRegions} from './outdoor-regions.mjs?v=5';
import {walkingContact} from './walk-contact.mjs?v=5';
import {channelAt,pond,pondDistance} from './terrain.mjs?v=6';
import {worldPoint} from './build-transform.mjs?v=1';

const radius=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createAnimals(scene,world,petAssets=createPetResources()){
 const root=new THREE.Group();
 scene.add(root);
 const live=new Map();
 let pens=[],rows=[],lastRows,last=Date.now()/1000,lastTrail=null,trail=[],called=new Set(),trailIndex=0;
 const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
 function build(row){
  const model=petAssets.load(row),y=row.y??world.terrain.sample(row.x,row.z).y;
  model.root.position.set(row.x,y,row.z);root.add(model.root);
  return {row,shape:model.root,model,x:row.x,y,z:row.z,yaw:0,target:null,state:'rest',next:0,draw:0};
 }
 function remove(actor){actor?.model.dispose()}
 function sync(outdoor){
  rows=outdoor.objects;
  if(lastRows!==rows){lastRows=rows;pens=fenceRegions(rows,true)}
  const ids=new Set(outdoor.animals.map(row=>row.id));
  for(const [id,a] of live)if(!ids.has(id)){remove(a);live.delete(id)}
  for(const row of outdoor.animals){
   const existing=live.get(row.id);
   if(!existing||row.color!==existing.row.color||row.kind!==existing.row.kind||
   row.appearance?.breed!==existing.row.appearance?.breed||row.appearance?.coat!==existing.row.appearance?.coat){
    const motion=existing&&{x:existing.x,y:existing.y,z:existing.z,yaw:existing.yaw,target:existing.target,state:existing.state,next:existing.next,trailIndex:existing.trailIndex};
    remove(existing);const actor=build(row);
    if(motion)Object.assign(actor,motion);
    actor.shape.position.set(actor.x,actor.y,actor.z);actor.shape.rotation.y=actor.yaw;
    live.set(row.id,actor);
   }else{
    if(!existing.row.follow&&row.follow)existing.next=0;
    existing.row=row;
   }
  }
 }
 function contact(animal,x,z,feet){
  const type=species[animal.row.kind];
  if(!type.pet){
   const pen=pens.find(p=>p.id===animal.row.pen);
   if(!pen||!insideRegion(pen.points,x,z))return null;
  }
  const land=world.terrain.sample(x,z);
  if(animal.row.kind==='duck'&&land.wet<-.12&&land.shore>1){
   const y=world.terrain.experimental?world.terrain.waterAt(x,z)?.level:pondDistance(x,z)<0?pond.level:channelAt(x,z).level;
   if(Number.isFinite(y))return {feet:y-.14,mode:'swim'};
  }
  return walkingContact(world,x,z,feet,type.pet?{height:animal.row.kind==='cat'?.45:.59,radius:.15,ignoreFurniture:animal.bedId}:undefined);
 }
 function routeContact(animal,p){
  const distance=radius(animal,p);
  if(distance>7)return false;
  let feet=animal.y;
  const divisions=Math.max(1,Math.ceil(distance/.13));
  for(let n=1;n<=divisions;n++){
   const t=n/divisions,hit=contact(animal,animal.x+(p.x-animal.x)*t,animal.z+(p.z-animal.z)*t,feet);
   if(!hit)return false;
   feet=hit.feet;
  }
  return !Number.isFinite(p.y)||Math.abs(feet-p.y)<.34;
 }
 function bedStep(animal,destination){
  if(routeContact(animal,destination))return destination;
  const size=.39,stepKey=(x,z)=>x+','+z,start={i:0,j:0,x:animal.x,z:animal.z,y:animal.y,g:0};
  const open=[start],visited=new Map([[stepKey(0,0),0]]);
  for(let steps=0;steps<290&&open.length;steps++){
   open.sort((a,b)=>(b.g+radius(b,destination))-(a.g+radius(a,destination)));
   const node=open.pop();
   if(radius(node,destination)<.57&&Math.abs(node.y-destination.y)<.33&&node.first)return node.first;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const i=node.i+dx,j=node.j+dz,key=stepKey(i,j),g=node.g+size;
    if(Math.abs(i)>17||Math.abs(j)>17||(visited.get(key)??Infinity)<=g)continue;
    const x=animal.x+i*size,z=animal.z+j*size;
    const link=contact(animal,(x+node.x)/2,(z+node.z)/2,node.y),hit=link&&contact(animal,x,z,link.feet);
    if(!hit)continue;
    visited.set(key,g);
    const next={i,j,x,z,y:hit.feet,g,first:node.first??{x,z,y:hit.feet}};
    open.push(next);
   }
  }
  return null;
 }
 function target(animal,player,now){
  const row=animal.row,type=species[row.kind],local=new Date(now*1000).getHours();
  const night=local>=21||local<6;
  const area=pens.find(p=>p.id===row.pen);
  const nearby=rows.filter(o=>Math.hypot(o.points[0].x-animal.x,o.points[0].z-animal.z)<27&&
   (type.pet||area&&insideRegion(area.points,o.points[0].x,o.points[0].z)));
  const care=animalMood(row,now*1000);
  animal.next=now+3+Math.random()*5;
  if(type.pet&&(row.follow||called.has(row.id))&&player.firstPerson){
   animal.bedId=null;
   const close=radius(animal,player);
   if(close<1&&Math.abs(animal.y-player.feet)<.35){called.delete(row.id);animal.state='sit';return null}
   animal.state='follow';animal.next=now+.55;
   const goal={x:player.x,z:player.z,y:player.feet};
   if(routeContact(animal,goal)){animal.trailIndex=trail.at(-1)?.index??0;return goal}
   const forward=trail.filter(p=>p.index>(animal.trailIndex??0)&&radius(animal,p)<4.5)
    .sort((a,b)=>b.index-a.index);
   for(const crumb of forward.slice(0,16)){
    if(!routeContact(animal,crumb))continue;
    animal.trailIndex=crumb.index-1;return crumb;
   }
   return animal.target&&radius(animal,animal.target)>.28?animal.target:null;
  }
  if(type.pet&&(night||animal.bedId||Math.random()<.17)){
   const bed=world.petBeds?.().filter(candidate=>radius(animal,candidate)<7&&Math.abs(animal.y-candidate.y)<1.1&&
    ![...live.values()].some(other=>other!==animal&&other.bedId===candidate.id))
    .sort((a,b)=>(b.id===animal.bedId)-(a.id===animal.bedId)||radius(animal,a)-radius(animal,b))[0];
   if(bed){
    animal.bedId=bed.id;
    if(radius(animal,bed)<.23){animal.y=bed.restY;animal.state='sleep';animal.next=now+(night?24:9);return null}
    const point=bedStep(animal,radius(animal,bed.entry)<.5||radius(animal,bed)<.52?bed:bed.entry);
    if(point){animal.state='return';animal.next=now+(radius(animal,point)<.7?.85:2.1);return point}
   }
  }
  animal.bedId=null;
  const shelter=nearby.filter(o=>o.kind===type.shell).sort((a,b)=>radius(animal,a.points[0])-radius(animal,b.points[0]))[0];
  if(night&&shelter){
   const p=shelter.points[0],frame={...p,angle:shelter.angle};
   const depth={barn:2.7,sheepfold:2.3,pigsty:2.2,coop:1.8,duckhouse:1.85,kennel:1.2}[shelter.kind];
   const outside=worldPoint(frame,0,depth/2+.42);
   const near=radius(animal,{x:outside[0],z:outside[1]})<.55;
   animal.state=radius(animal,p)<.8?'sleep':'return';
   return animal.state==='sleep'?null:near||routeContact(animal,p)?p:{x:outside[0],z:outside[1]};
  }
  if(night){animal.state='sleep';return null}
  const trough=nearby.find(o=>o.kind===(care.water<care.hunger?'drinker':'feeder'));
  if(trough&&(care.hunger<72||care.water<72)&&Math.random()<.70){
   const p=trough.points[0],a=Math.atan2(animal.z-p.z,animal.x-p.x),where={x:p.x+Math.cos(a)*1.06,z:p.z+Math.sin(a)*1.06};
   animal.state=radius(animal,where)<.43?(trough.kind==='drinker'?'drink':'eat'):'walk';
   return animal.state==='walk'?where:null;
  }
  if(row.kind==='duck'){
   for(let i=0;i<7;i++){
    const a=Math.random()*Math.PI*2,p={x:animal.x+Math.sin(a)*2.25,z:animal.z+Math.cos(a)*2.25};
    if(contact(animal,p.x,p.z,undefined)?.mode==='swim'){animal.state='swim';return p}
   }
  }
  if(row.kind==='cat'&&Math.random()<.22){
   if(player.firstPerson&&radius(animal,player)<4&&routeContact(animal,{x:player.x,z:player.z,y:player.feet})){
    animal.state='walk';return {x:player.x,z:player.z,y:player.feet};
   }
   const spot=world.homeEntrances?.().find(point=>radius(animal,point)<15&&contact(animal,point.x,point.z,undefined));
   if(spot){animal.state='sun';return spot}
  }
  if(Math.random()<.37){
   const choices={cow:['eat'],sheep:['eat'],pig:['root','roll'],cat:['groom','stretch','sleep'],dog:['sit','lie'],chicken:['peck','flutter'],duck:['rest']};
   const actions=choices[row.kind]??['rest','eat'];animal.state=actions[Math.floor(Math.random()*actions.length)];
   return null;
  }
  const herd=row.kind==='sheep'?[...live.values()].find(other=>other!==animal&&other.row.kind===row.kind&&other.row.pen===row.pen&&radius(animal,other)>1.2):null;
  const base=herd??(Math.random()<.46&&area?area.center:animal);
  for(let i=0;i<10;i++){
   const a=Math.random()*Math.PI*2,d=1.2+Math.random()*3.6;
   const point={x:base.x+Math.cos(a)*d,z:base.z+Math.sin(a)*d};
   if(type.pet&&Math.hypot(point.x-row.originX,point.z-row.originZ)>25)continue;
   if(contact(animal,point.x,point.z,undefined)){
    animal.state='walk';return point;
   }
  }
  animal.state='rest';return null;
 }
 function update(player,now=Date.now()/1000){
  const dt=Math.min(.10,Math.max(0,now-last));last=now;
  if(player.firstPerson&&(!lastTrail||radius(player,lastTrail)>.37||Math.abs(lastTrail.y-player.feet)>.23)){
   lastTrail={x:player.x,z:player.z,y:player.feet,index:++trailIndex};
   trail.push(lastTrail);if(trail.length>65)trail.shift();
  }
  let dirty=false;
  for(const animal of live.values()){
   const distance=radius(animal,player)+player.zoom*.32;
   if(now<animal.draw)continue;
   const cadence=distance>54?.38:distance>25?.14:.035;
   const elapsed=Math.min(.24,Math.max(dt,animal.at?now-animal.at:dt));
   animal.at=now;animal.draw=now+cadence;
   if(now>animal.next)animal.target=target(animal,player,now);
   let stride=0;
   const dest=animal.target;
   if(dest&&radius(animal,dest)>.14){
    const heading=Math.atan2(dest.x-animal.x,dest.z-animal.z);
    const step=Math.min(radius(animal,dest),(animal.state==='follow'?1.26:.42)*elapsed);
    const others=[...live.values()].filter(other=>other!==animal&&radius(other,animal)<1.55);
    for(const bias of [0,.55,-.55,1.1,-1.1]){
     const x=animal.x+Math.sin(heading+bias)*step,z=animal.z+Math.cos(heading+bias)*step;
     if(others.some(o=>Math.hypot(o.x-x,o.z-z)<.37&&Math.hypot(o.x-x,o.z-z)<radius(o,animal)))continue;
     const surface=contact(animal,x,z,animal.y);
     if(!surface)continue;
     if(surface.mode==='swim')animal.state='swim';
     animal.x=x;animal.z=z;animal.y+=(surface.feet-animal.y)*.55;stride=step;
     animal.yaw+=angle(animal.yaw,heading+bias)*(1-Math.exp(-elapsed*6));
     break;
    }
    if(!stride&&animal.next-now>1.0)animal.next=now+.35;
   }
   const {row}=animal,speed=stride/Math.max(.016,elapsed),t=now-row.pet/1000;
   animal.shape.position.set(animal.x,animal.y,animal.z);animal.shape.rotation.y=animal.yaw;
   animal.model.setDistance(distance);
   animal.model.animate({dt:elapsed,speed,state:animal.state,greeting:row.pet>row.birth&&t>=0&&t<.45?t/.45:0});
   if(distance<120)dirty=true;
  }
  return dirty;
 }
 function pick(ray){
  root.updateMatrixWorld(true);
  const hit=ray.intersectObjects([...live.values()].flatMap(a=>a.shape.visible?a.model.parts:[]),false)[0];
  return hit?{id:hit.object.userData.animal,distance:hit.distance}:null;
 }
 function snapshot(outdoor){
  return outdoor.animals.map(row=>{
   const actor=live.get(row.id);
   return actor?{...row,x:actor.x,z:actor.z,y:actor.y}:row;
  });
 }
 function call(id){called.add(id);const actor=live.get(id);if(actor)actor.next=0}
 function dispose(){
  for(const actor of live.values())remove(actor);
  petAssets.dispose();root.removeFromParent();
 }
 return {sync,update,pick,snapshot,call,dispose};
}
