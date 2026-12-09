// Pair movement uses two validated ground tracks, and contact is evaluated on actual bones.
import * as T from '../park-vendor/three.module.js';
import {walkingContact} from './walk-contact.mjs?v=5';
import {ease} from './motion-rig.mjs?v=3';
export const pairActions=['并肩散步','牵手','拥抱'];
const movingAction=n=>n==='并肩散步'||n==='牵手';
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function pairTracks(origin,yaw,spacing,length){
 const forward={x:Math.sin(yaw),z:Math.cos(yaw)},side={x:Math.cos(yaw),z:-Math.sin(yaw)};
 return [0,1].map(i=>[0,length].map(d=>({x:origin.x+side.x*spacing*i+forward.x*d,z:origin.z+side.z*spacing*i+forward.z*d,feet:origin.feet})));
}
export function createPairAnimator({actorFor,world,blocked,changed}){
 let current=null;
 const actors=p=>p.keys.map(actorFor);
 const point=(p,a,b,ignore)=>{const c=walkingContact(world,p.x,p.z,p.feet,a.dimensions());return c&&Math.abs(c.feet-p.feet)<.13&&!blocked(ignore,p.x,p.z,c.feet)?{...p,feet:c.feet}:null};
 function cancel(){if(current){for(const a of actors(current.plan))a?.finishFormation();current.status='failed';changed()}}
 function prepare(keys,name){
  cancel();current=null;if(!pairActions.includes(name))return null;const aa=keys.map(actorFor),ss=aa.map(a=>a?.snapshot());if(ss.some(s=>!s?.ready)||name!=='并肩散步'&&aa.some(a=>!a.rig()))return null;
  const origin=ss[0].at,other=ss[1].at,angle=Math.atan2(other.x-origin.x,other.z-origin.z),walk=movingAction(name),side=walk||name==='依靠肩膀',spacing=Math.max(aa[0].dimensions().radius+aa[1].dimensions().radius+(side?.06:.025),side?.59:.505);
  for(let i=0;i<32;i++){
   const j=side?Math.floor(i/2):i,reverse=side&&i%2===1,bearing=angle+(j===0?0:Math.ceil(j/2)*(j%2?1:-1)*Math.PI/8),yaw=side?bearing-Math.PI/2+(reverse?Math.PI:0):bearing;
   const length=walk?1.2:0,tracks=side?pairTracks(origin,yaw,reverse?-spacing:spacing,length):[[origin,origin],[{x:origin.x+Math.sin(yaw)*spacing,z:origin.z+Math.cos(yaw)*spacing,feet:origin.feet},null]];
   const targets=tracks.map((t,j)=>point(t[0],aa[j],null,keys));if(targets.some(t=>!t))continue;
   // Avoid approaches that cross the stationary partner. Reverse the parallel
   // heading before rotating to another side of the partner.
   let valid=true;for(let k=0;k<=8;k++){const t=k/8,q={x:other.x+(targets[1].x-other.x)*t,z:other.z+(targets[1].z-other.z)*t};if(gap(q,origin)<.46)valid=false}if(!valid)continue;
   if(walk)for(let k=0;k<=10;k++)for(let j=0;j<2;j++){
    const [s,e]=tracks[j],t=k/10,p={x:s.x+(e.x-s.x)*t,z:s.z+(e.z-s.z)*t,feet:targets[j].feet};if(!point(p,aa[j],null,keys))valid=false;
   }
   if(!valid)continue;
   if(!aa[0].go(targets[0])||!aa[1].go(targets[1])){aa.forEach(a=>a.stopActivity(true));continue}
   return {keys,name,targets,yaw,length,tracks,headings:side?[yaw,yaw]:[yaw,yaw+Math.PI]};
  }return null;
 }
 function begin(plan){
  const aa=actors(plan);if(aa.some((a,i)=>!a?.snapshot().ready||a.snapshot().moving||gap(a.snapshot().at,plan.targets[i])>.09))return false;
  current={plan,status:'active',elapsed:0,distance:0,contactFrames:0,visibleFrames:0,gap:null,maxGap:0};changed();return true;
 }
 function step(dt){
  if(current?.status!=='active')return;
  const c=current,p=c.plan,aa=actors(p);if(aa.some(a=>!a?.snapshot().ready)){cancel();return}
  c.elapsed+=dt;
  const distance=p.length?Math.min(p.length,Math.max(0,c.elapsed-.65)*.38):0,advance=distance-c.distance;
  const next=p.targets.map((s,i)=>point({...s,x:s.x+Math.sin(p.yaw)*distance,z:s.z+Math.cos(p.yaw)*distance},aa[i],null,p.keys));
  if(next.some(n=>!n)||aa.some((a,i)=>gap(a.snapshot().at,next[i])>.15)){cancel();return}
  for(let i=0;i<2;i++){aa[i].formation(next[i],p.headings[i],advance,p.name);const t=next[1-i];aa[i].setGaze(!p.length?{x:t.x,y:t.feet+.83,z:t.z}:null)}
  c.distance=distance;
 }
 function pose(camera){
  if(current?.status!=='active')return;
  const c=current,p=c.plan,aa=actors(p),rig=aa.map(a=>a.rig());if(aa.some(a=>!a.group.visible||camera.position.distanceTo(a.group.position)>14)){if(c.elapsed>9)cancel();return}
  c.visibleFrames++;
  let error=0;const weight=ease(Math.min(1,c.elapsed/.55));
  if(p.name==='牵手'||p.name==='依靠肩膀'){
   const hands=rig.map((r,i)=>['left','right'].map(s=>[s,r.hand(s)]).sort((a,b)=>a[1].shoulder.distanceTo(aa[1-i].group.position)-b[1].shoulder.distanceTo(aa[1-i].group.position))[0]);
   const target=hands[0][1].shoulder.clone().lerp(hands[1][1].shoulder,.5).add(new T.Vector3(Math.sin(p.yaw)*.035,-.16,Math.cos(p.yaw)*.035));
   if(p.name==='依靠肩膀')rig[1].rotate('head',0,0,.16*weight);
   for(let i=0;i<2;i++)rig[i].contact(hands[i][0],target,target.clone().sub(hands[i][1].shoulder),weight);
   error=rig[0].hand(hands[0][0]).palm.distanceTo(rig[1].hand(hands[1][0]).palm);
  }else if(p.name==='拥抱'||p.name==='双人舞'){
   if(p.name==='拥抱')for(const r of rig)r.rotate('spine',.12,0,0,weight);
   const entries=rig.map(r=>['left','right'].map(s=>[s,r.hand(s)]));
   for(let i=0;i<2;i++)for(const [side,h] of entries[i]){
    const other=entries[1-i].slice().sort((a,b)=>a[1].shoulder.distanceTo(h.shoulder)-b[1].shoulder.distanceTo(h.shoulder))[0][1];
    const target=p.name==='双人舞'?h.shoulder.clone().lerp(other.shoulder,.5).add(new T.Vector3(0,.035+Math.sin(c.elapsed*2)*.045,0)):h.shoulder.clone().lerp(other.shoulder,.51).add(new T.Vector3(0,-.095,0));
    const r=rig[i].contact(side,target,target.clone().sub(h.shoulder),weight);error=Math.max(error,r.error);
   }
  }else if(p.name==='摸头'){
   const target=rig[1].head()?.add(new T.Vector3(0,.035,0));
   if(!target){cancel();return}const side=['left','right'].sort((a,b)=>rig[0].hand(a).shoulder.distanceTo(target)-rig[0].hand(b).shoulder.distanceTo(target))[0];error=rig[0].contact(side,target,target.clone().sub(rig[0].hand(side).shoulder),weight).error;
  }
  c.gap=error;if(weight>.95&&error<.075)c.contactFrames++;if(weight>.95)c.maxGap=Math.max(c.maxGap,error);
  const duration=movingAction(p.name)?4.0:2.5;
  if(c.elapsed>=duration&&(p.length===0||c.distance>=p.length-.005)){
   if(c.contactFrames>=6&&c.visibleFrames>=8){c.status='completed';aa.forEach(a=>a.finishFormation());changed()}else if(c.elapsed>duration+2)cancel();
  }
 }
 return {prepare,begin,step,pose,cancel,includes:key=>current?.status==='active'&&current.plan.keys.includes(key),progress:()=>current?{status:current.status,elapsed:current.elapsed,distance:current.distance,contactFrames:current.contactFrames,visibleFrames:current.visibleFrames,gap:current.gap,maxGap:current.maxGap}:null};
}
