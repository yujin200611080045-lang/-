import {createPetResources} from './pet-resources.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {animalMood,species} from './animals-state.mjs?v=2';
import {insideRegion,fenceRegions} from './outdoor-regions.mjs?v=2';
import {walkingContact} from './walk-contact.mjs?v=2';
import {channelAt,pond,pondDistance} from './terrain.mjs?v=6';
import {worldPoint} from './build-transform.mjs?v=1';

const radius=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createAnimals(scene,world,petAssets=createPetResources()){
 const root=new THREE.Group();
 scene.add(root);
 const solid=new THREE.SphereGeometry(1,12,8),low=new THREE.SphereGeometry(1,7,5),materials=new Map(),live=new Map();
 const contactGeometry=new THREE.CircleGeometry(1,14);
 const contactMaterial=new THREE.MeshBasicMaterial({color:'#63593b',transparent:true,opacity:.16,depthWrite:false});
 let pens=[],rows=[],lastRows,last=(Date.now()/1000),lastTrail=null,trail=[],called=new Set(),trailIndex=0;
 const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
 const mat=color=>{
  if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.93}));
  return materials.get(color);
 };
 function build(row){
  const type=species[row.kind],color=type.colors[row.color],shape=new THREE.Group();
  if(type.pet){
   const pet=petAssets.load(row),y=row.y??world.terrain.sample(row.x,row.z).y;
   pet.root.position.set(row.x,y,row.z);root.add(pet.root);
   return {row,shape:pet.root,pet,meshes:pet.parts,x:row.x,y,z:row.z,yaw:0,target:null,state:'rest',next:0,draw:0,phase:1};
  }
  const meshes=[],limbs=[],eyes=[];
  function add(parent,shade,x,y,z,w,h,d){
   const mesh=new THREE.Mesh(solid,mat(shade));
   mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.receiveShadow=true;
   mesh.userData.animal=row.id;parent.add(mesh);meshes.push(mesh);return mesh;
  }
  const bird=['duck','chicken'].includes(row.kind);
  const body=add(shape,color,0,.49,-.055,bird?.39:.42,bird?.38:.38,bird?.55:.65);
  const head=new THREE.Group();head.position.set(0,bird?.83:.66,bird?.26:.53);shape.add(head);
  add(head,color,0,.037,0,bird?.23:.31,bird?.23:.29,bird?.24:.29);
  for(const side of [-1,1]){
   const eye=add(head,'#3c3730',side*(bird?.19:.235),.098,.137,.036,.045,.036);eyes.push(eye);
   if(!bird){
    const ear=add(head,type.muzzle,side*.21,.227,-.065,.105,.105,.07);
    ear.rotation.z=side*.9;
   }
   if(row.kind==='cow')add(head,'#c7b697',side*.19,.30,-.09,.052,.11,.057);
   if(row.kind==='sheep')for(let j=0;j<4;j++)add(shape,j%2?color:'#d7cbb1',side*.32,.52+j%2*.20,-.49+j*.25,.21,.235,.26);
   if(bird){
    const wing=add(shape,color,side*.30,.52,-.10,.14,.22,.39);limbs.push(wing);
   }
   for(const z of bird?[.027]:[-.37,.36]){
    const leg=add(shape,bird?type.muzzle:'#8b7561',side*.225,.19,z,.096,.209,.10);limbs.push(leg);
    if(bird)add(shape,type.muzzle,side*.22,.046,z+.065,.102,.043,.17);
   }
  }
  add(head,type.muzzle,0,bird?-.013:-.075,bird?.22:.23,bird?.142:.212,bird?.061:.126,bird?.16:.137);
  if(row.kind==='pig')add(head,'#926e65',0,-.044,.342,.05,.038,.022);
  if(row.kind==='cow')for(const [x,z] of [[.26,-.37],[-.29,-.1],[.16,.36]])add(shape,'#8e7560',x,.68,z,.154,.145,.24);
  if(row.kind==='chicken')add(head,'#b8745c',0,.261,-.03,.066,.135,.097);
  const tail=new THREE.Group();tail.position.set(0,.66,-.52);shape.add(tail);
  const tip=add(tail,color,0,.055,-.118,.072,.07,.16);tip.rotation.x=row.kind==='cow'?.88:-.48;
  const shade=new THREE.Mesh(contactGeometry,contactMaterial);
  shade.rotation.x=-Math.PI/2;shade.position.y=.044;shade.scale.set(.43,.62,1);
  shape.add(shade);
  shape.scale.setScalar(type.size);
  const y=row.y??world.terrain.sample(row.x,row.z).y;
  shape.position.set(row.x,y,row.z);
  root.add(shape);
  return {row,shape,meshes,limbs,eyes,head,body,tail,x:row.x,y,z:row.z,yaw:0,target:null,state:'rest',next:0,draw:0,phase:1};
 }
 function remove(actor){if(actor?.pet)actor.pet.dispose();else actor?.shape.removeFromParent()}
 function sync(outdoor){
  rows=outdoor.objects;
  if(lastRows!==rows){lastRows=rows;pens=fenceRegions(rows,true)}
  const ids=new Set(outdoor.animals.map(row=>row.id));
  for(const [id,a] of live)if(!ids.has(id)){remove(a);live.delete(id)}
  for(const row of outdoor.animals){
   const existing=live.get(row.id);
   if(!existing||row.color!==existing.row.color||row.kind!==existing.row.kind||
   row.appearance?.breed!==existing.row.appearance?.breed||row.appearance?.coat!==existing.row.appearance?.coat){
    const motion=existing&&{x:existing.x,y:existing.y,z:existing.z,yaw:existing.yaw,target:existing.target,state:existing.state,next:existing.next,phase:existing.phase,trailIndex:existing.trailIndex};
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
   const y=pondDistance(x,z)<0?pond.level:channelAt(x,z).level;
   return {feet:y-.14,mode:'swim'};
  }
  return walkingContact(world,x,z,feet);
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
 function target(animal,player,now){
  const row=animal.row,type=species[row.kind],local=new Date(now*1000).getHours();
  const night=local>=21||local<6;
  const area=pens.find(p=>p.id===row.pen);
  const nearby=rows.filter(o=>Math.hypot(o.points[0].x-animal.x,o.points[0].z-animal.z)<27&&
   (type.pet||area&&insideRegion(area.points,o.points[0].x,o.points[0].z)));
  const care=animalMood(row,now*1000);
  animal.next=now+3+Math.random()*5;
  if(type.pet&&(row.follow||called.has(row.id))&&player.firstPerson){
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
   const actions=choices[row.kind];animal.state=actions[Math.floor(Math.random()*actions.length)];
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
   const phase=animal.phase+=stride*16;
   if(animal.pet){
    const {row}=animal,speed=stride/Math.max(.016,elapsed),t=now-row.pet/1000;
    animal.shape.position.set(animal.x,animal.y,animal.z);animal.shape.rotation.y=animal.yaw;
    animal.pet.setDistance(distance);
    animal.pet.animate({time:now%5233,dt:elapsed,phase,speed,state:animal.state,poseNow:now*1000,
     greeting:row.pet>row.birth&&t>=0&&t<.58?t/.58:0,
     sampleFoot:distance<16?(dx,dz)=>{
      const [x,z]=worldPoint({x:animal.x,z:animal.z,angle:animal.yaw},dx,dz);
      const surface=walkingContact(world,x,z,animal.y);
      return surface?Math.max(-.16,Math.min(.16,surface.feet-animal.y)):0;
     }:null,
    });
    if(distance<120)dirty=true;
    continue;
   }
   const sleepy=['sleep','sit','lie','sun'].includes(animal.state);
   const lowHead=['eat','drink','peck','root'].includes(animal.state);
   animal.shape.position.set(animal.x,animal.y-(sleepy?.10*species[animal.row.kind].size:0),animal.z);
   animal.shape.rotation.y=animal.yaw;
   animal.shape.rotation.z=animal.state==='roll'?Math.sin(now*2)*.72:0;
   animal.body.scale.z=animal.state==='stretch'?.72:['duck','chicken'].includes(animal.row.kind)?.55:.65;
   animal.head.rotation.x=(lowHead?.59:sleepy?.17:0)+Math.sin(now*2.3+phase)*.055;
   animal.head.rotation.y=animal.state==='groom'?Math.sin(now*5)*.44:Math.sin(now*1.1+phase)*.11;
   animal.tail.rotation.y=Math.sin(now*3+phase)*.33;
   animal.body.scale.y=.38+.012*Math.sin(now*3+phase);
   animal.limbs.forEach((leg,i)=>{
    leg.rotation.x=stride?Math.sin(phase+i*Math.PI)*.34:0;
    leg.rotation.z=animal.state==='flutter'&&i%2===0?Math.sin(now*21+i)*.54:0;
   });
   for(const eye of animal.eyes)eye.scale.y=sleepy||Math.sin(now*2.27+phase)>.991?.008:.045;
   for(const mesh of animal.meshes)mesh.geometry=distance>27?low:solid;
   if(distance<120)dirty=true;
  }
  return dirty;
 }
 function pick(ray){
  root.updateMatrixWorld(true);
  const hit=ray.intersectObjects([...live.values()].flatMap(a=>a.meshes.filter(mesh=>mesh.visible)),false)[0];
  return hit?{id:hit.object.userData.animal,distance:hit.distance}:null;
 }
 function snapshot(outdoor){
  return outdoor.animals.map(row=>{
   const actor=live.get(row.id);
   return actor?{...row,x:actor.x,z:actor.z,y:actor.y}:row;
  });
 }
 function call(id){called.add(id);const actor=live.get(id);if(actor)actor.next=0}
 function dispose(){for(const actor of live.values())if(actor.pet)actor.pet.dispose();petAssets.dispose();solid.dispose();low.dispose();contactGeometry.dispose();contactMaterial.dispose();for(const m of materials.values())m.dispose();root.removeFromParent()}
 return {sync,update,pick,snapshot,call,dispose};
}
