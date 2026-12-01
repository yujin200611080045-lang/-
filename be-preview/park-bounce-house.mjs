import * as T from './park-vendor/three.module.js';
import {stand} from './park-walk.mjs?v=03';

const x=12.9,z=3.1,scale=.88;
const center=-.409;
const entry=[x+center*scale,z+2.74];
const lanes=[-.69,0,.69];
const laneName=['左','中','右'];
const totalStars=12;
const floor=.51;
const arc=time=>time<.58?Math.sin(Math.PI*time/.58)*.64:0;

export const bounceFootprint=(px,pz)=>Math.abs(px-x)<2.65&&Math.abs(pz-z)<2.55;

export async function loadBounceHouse(scene,getModel){
  const asset=(await getModel('bounce-house')).scene;
  asset.position.set(x,.04,z);
  asset.scale.setScalar(scale);
  scene.add(asset);

  const outline=new T.Shape();
  for(let i=0;i<10;i++){
    const a=Math.PI/2+i*Math.PI/5;
    const r=i%2?.075:.163;
    if(i===0)outline.moveTo(r*Math.cos(a),r*Math.sin(a));
    else outline.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  outline.closePath();
  const star=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.05,bevelEnabled:false}),
    new T.MeshBasicMaterial({color:0xffe18d}));
  star.visible=false;
  asset.add(star);
  const dots=lanes.map((offset,i)=>{
    const color=[0xf6b9dc,0xffd298,0xaee8ef][i];
    const mark=new T.Mesh(new T.RingGeometry(.15,.195,22),
      new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.55}));
    mark.rotation.x=-Math.PI/2;
    mark.position.set(center+offset,floor+.004,-.05);
    mark.visible=false;
    asset.add(mark);
    return mark;
  });
  const castPoint=new T.Vector3();
  const cameraPoint=new T.Vector3();
  let people=[],route=[],index=0,elapsed=0,jumpTime=1,mateTime=1,target=0,position=0;
  let caught=0,combo=0,best=0,resolved=false,finished=false;
  const duration=()=>1.44-Math.floor(index/4)*.19;
  const dropHeight=()=>2.00-1.15*T.MathUtils.clamp(elapsed/duration(),0,1);
  function takeTurn(){
    const current=route.at(-1);
    const pick=current===undefined?Math.floor(Math.random()*3):(current+1+Math.floor(Math.random()*2))%3;
    route.push(pick);
  }
  function reset(){
    route=[];
    for(let i=0;i<totalStars;i++)takeTurn();
    index=caught=combo=best=0;
    elapsed=-.8;jumpTime=mateTime=1;target=position=0;
    resolved=finished=false;
    updatePeople();
    updateStar();
  }
  function positionPerson(person,localX,localZ,lift){
    asset.localToWorld(castPoint.set(center+localX,floor+lift,localZ));
    person.g.position.copy(castPoint);
    person.g.rotation.y=0;
    person.g.scale.setScalar(person.look.height/100*.72);
    for(let i=0;i<2;i++){
      person.legs[i].rotation.x=-lift*.50;
      person.knees[i].rotation.x=lift*.82;
      person.arms[i].rotation.x=-lift*.84;
      person.arms[i].rotation.z=(i?1:-1)*lift*.61;
    }
  }
  function updatePeople(){
    if(!people.length)return;
    positionPerson(people[0],position,.04,arc(jumpTime));
    positionPerson(people[1],1.12,-.81,arc(mateTime)*.76);
  }
  function updateStar(){
    const lane=route[index];
    star.visible=elapsed>=0&&!resolved&&!finished;
    star.position.set(center+(lanes[lane]??0),dropHeight(),.39);
    star.rotation.y=elapsed*2.4;
    for(let i=0;i<dots.length;i++){
      dots[i].visible=people.length>0&&!finished;
      dots[i].material.opacity=star.visible&&i===lane?1:.31;
    }
  }
  function step(dt){
    if(finished)return;
    elapsed+=dt;jumpTime+=dt;mateTime+=dt;
    position=T.MathUtils.lerp(position,target,Math.min(1,dt*15));
    const lift=arc(jumpTime);
    if(elapsed>=0&&!resolved&&lift>.19&&
      Math.abs(position-lanes[route[index]])<.25&&Math.abs(dropHeight()-(1.24+lift))<.245){
      resolved=true;
      caught++;combo++;best=Math.max(combo,best);mateTime=0;
    }
    if(elapsed>=duration()){
      if(!resolved)combo=0;
      index++;
      finished=index>=totalStars;
      elapsed=-.24;resolved=false;
    }
    updatePeople();updateStar();
  }
  return {
    id:'bounce',entry,
    blocks:(px,pz)=>Math.abs(px-x)<2.16&&Math.abs(pz-z)<2.22,
    enter(group){people=group;for(const person of people)stand(person);reset()},
    exit(){people=[];star.visible=false;for(const dot of dots)dot.visible=false},
    replay:reset,step,
    jump(lane){
      if(finished||elapsed<0||jumpTime<.56||!Number.isInteger(lane)||lane<0||lane>=lanes.length)return false;
      target=lanes[lane];jumpTime=0;return true;
    },
    get finished(){return finished},
    get label(){
      if(finished)return '接到 '+caught+'／'+totalStars+' 颗 · 最高 '+best+' 连击';
      const falling=elapsed>=0&&!resolved?' · '+laneName[route[index]]+'道落星':'';
      return caught+'／'+totalStars+' 颗 · '+combo+' 连击'+falling;
    },
    camera(camera){
      camera.position.copy(asset.localToWorld(cameraPoint.set(center,1.55,2.12)));
      camera.up.set(0,1,0);
      camera.lookAt(asset.localToWorld(cameraPoint.set(center,1.36,-.11)));
    },
  };
}
