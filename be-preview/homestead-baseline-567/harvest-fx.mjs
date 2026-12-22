import * as THREE from '../park-vendor/three.module.js';

const tones={grass:'#a7ba72',fern:'#82a052',moss:'#899853',tree:'#e1b984',stone:'#c9c1a8',shrub:'#92a96c',stump:'#937452',fallen:'#dfbd89',log:'#b89368',flower:'#f5dca8',mushroom:'#e7c892'};
export function createHarvestEffects(plants,reduced,onTreeSettled){
 const geometry=new THREE.BufferGeometry();
 const size=128,positions=new Float32Array(size*3),colors=new Float32Array(size*3);
 const position=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
 const tint=new THREE.BufferAttribute(colors,3).setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',position);geometry.setAttribute('color',tint);
 geometry.setDrawRange(0,0);
 const material=new THREE.PointsMaterial({size:.12,vertexColors:true,transparent:true,opacity:.9,depthWrite:false});
 const points=new THREE.Points(geometry,material);
 points.frustumCulled=false;points.visible=false;
 const effects=new Map(),debris=[];
 const matrix=new THREE.Matrix4(),pivot=new THREE.Matrix4(),unpivot=new THREE.Matrix4(),axis=new THREE.Vector3();
 const pigment=new THREE.Color();
 const hidden=new THREE.Matrix4().makeTranslation(0,-800,0);
 function settle(effect){
  plants.restore(effect.object.id);
  if(effect.fallen){plants.restore(effect.fallen.id);onTreeSettled()}
  effects.delete(effect.object.id);
 }
 function play(events,world){
  for(const event of events){
   const {object,finished}=event;
   const previous=effects.get(object.id);
   if(previous)settle(previous);
   if(reduced){
    plants.restore(object.id);
    if(finished&&object.kind==='tree')onTreeSettled();
    continue;
   }
   const fallen=finished&&object.kind==='tree'?world.objects.get('fallen:'+object.id):null;
   const duration=fallen?.88:object.kind==='stump'?.63:finished?.34:.25;
   effects.set(object.id,{object,fallen,finished,duration,elapsed:0});
   if(fallen)plants.pose(fallen.id,hidden);
   const count=object.kind==='tree'?11:object.kind==='stone'||object.kind==='stump'?9:4;
   const isLow=object.kind!=='tree';
   for(let i=0;i<count&&debris.length<size;i++){
    const angle=Math.random()*Math.PI*2;
    const r=.2+Math.random()*.5,v=.55+Math.random()*1.45;
    debris.push({
     x:object.x+Math.cos(angle)*r,y:object.y+(isLow?.27:.84),z:object.z+Math.sin(angle)*r,
     vx:Math.cos(angle)*v,vy:.42+Math.random()*.98,vz:Math.sin(angle)*v,
     age:0,lifetime:.27+Math.random()*.20,color:tones[object.kind],
    });
   }
  }
 }
 function update(dt){
  if(!effects.size&&!debris.length&&!points.visible)return false;
  for(const effect of effects.values()){
   const {object,fallen,finished,duration}=effect;
   effect.elapsed+=dt;
   const t=Math.min(1,effect.elapsed/duration);
   if(t===1){settle(effect);continue}
   const {x,y,z,angle,kind}=object;
   if(fallen){
    axis.set(Math.sin(fallen.angle),0,-Math.cos(fallen.angle));
    matrix.makeRotationAxis(axis,t*t*1.48);
   }else if(kind==='stump'){
    const pull=Math.max(0,(t-.24)/.76);
    axis.set(Math.sin(angle),0,-Math.cos(angle));
    matrix.makeRotationAxis(axis,Math.sin(t*13)*.15+t*.21);
    matrix.scale(axis.setScalar(1-.90*pull*pull));
    matrix.premultiply(pivot.makeTranslation(0,.69*pull*pull,0));
   }else if(kind==='tree'||kind==='grass'||kind==='fern'||kind==='moss'||kind==='shrub'||kind==='stone'){
    axis.set(Math.sin(angle),0,-Math.cos(angle));
    matrix.makeRotationAxis(axis,Math.sin(t*17)*(1-t)*(kind==='tree'?.038:.16));
    if(finished)matrix.scale(axis.setScalar(1-.96*t*t));
   }else{
    matrix.makeTranslation(0,t*.32,0);
    matrix.scale(axis.setScalar(1-.96*t));
   }
   pivot.makeTranslation(x,y,z);unpivot.makeTranslation(-x,-y,-z);
   matrix.premultiply(pivot).multiply(unpivot);
   plants.pose(object.id,matrix);
   if(fallen)plants.pose(fallen.id,hidden);
  }
  for(let i=debris.length-1;i>=0;i--){
   debris[i].age+=dt;
   if(debris[i].age>=debris[i].lifetime)debris.splice(i,1);
  }
  for(let i=0;i<debris.length;i++){
   const d=debris[i],t=d.age;
   positions[i*3]=d.x+d.vx*t;
   positions[i*3+1]=d.y+d.vy*t-2.4*t*t;
   positions[i*3+2]=d.z+d.vz*t;
   pigment.set(d.color).multiplyScalar(1-.36*t/d.lifetime).toArray(colors,i*3);
  }
  points.visible=debris.length>0;
  if(points.visible){position.needsUpdate=true;tint.needsUpdate=true}
  geometry.setDrawRange(0,debris.length);
  return true;
 }
 function dispose(){geometry.dispose();material.dispose()}
 return {points,play,update,dispose,canPick(object){return !(object.kind==='fallen'&&effects.get(object.parent)?.fallen)}};
}
