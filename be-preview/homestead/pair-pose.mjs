import * as T from '../park-vendor/three.module.js';
import {ease} from './motion-rig.mjs?v=10';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), sides=['left','right'];
const closest=(r,p)=>sides.slice().sort((a,b)=>r.hand(a).shoulder.distanceTo(p)-r.hand(b).shoulder.distanceTo(p))[0];
const opposite=s=>s==='left'?'right':'left';
const axis=(a,x,y,z)=>V(x,y,z).applyQuaternion(a.group.getWorldQuaternion(new T.Quaternion()));
// Cache the solved arm route for the actual partner and relative formation.
// A blocked or unreachable pose must not repeat an exhaustive IK scan at 30 FPS.
const identities=new WeakMap();let nextIdentity=0;
function formationKey(actor,partner){
 const other=partner.rig();
 if(!identities.has(other))identities.set(other,++nextIdentity);
 const local=actor.group.worldToLocal(partner.group.getWorldPosition(V()));
 const heading=actor.group.getWorldQuaternion(new T.Quaternion()).invert().multiply(partner.group.getWorldQuaternion(new T.Quaternion()));
 return {peer:identities.get(other),local,heading};
}
export function cachedRoute(cache,key,formation,settled,fallback,search){
 const saved=cache[key];
 const same=saved?.peer===formation.peer&&saved.local.distanceTo(formation.local)<.025&&saved.heading.angleTo(formation.heading)<.12;
 if(same)return {candidates:[saved.tuple],save:()=>{}};
 if(!settled)return {candidates:[fallback],save:()=>{}};
 return {candidates:search(),save:tuple=>{cache[key]={...formation,tuple}}};
}
// The diagonal rear embrace uses two different anatomical routes. The near
// arm comes around the front; the far arm wraps across the recipient's back.
const rearSeed=side=>side==='right'?[.030,-.053,-.063,-.6,0,-1,-2]:[.041,-.068,0,0,.9,1,.5];
function* rearCandidates(side){
 const [x,y,z,dy,dz,px,pz]=rearSeed(side);
 yield rearSeed(side);
 for(const dx of [0,.012,-.012])for(const h of [0,-.012,.012])for(const depth of [0,side==='right'?-.012:.012])for(const down of [dy,dy-.25])yield [x+dx,y+h,z+depth,down,dz,px,pz];
}
function* hugCandidates(first){yield first;for(const x of [.045,.075,.10,.125,.15])for(const y of [-.07,-.04,-.015,.015,.04])for(const z of [-.04,.02,.055,.10])for(const pz of [-2,-.6,.6,2])yield [x,y,z,pz]}
function* patCandidates(first){yield first;for(const dy of [.005,-.015,.025,-.035,-.05])for(const dz of [.0,-.025,-.05,.025,.05,.08])for(const gap of [.020,.035,.050])for(const py of [-.5,0])yield [dy,dz,gap,py]}
const palm=(a,s,target,forward,normal,w,pole,style='cup')=>{
 const r=a.rig(),e=r.palmContact(s,target,forward,normal,w,pole,style!=='cup',style==='cup'||style==='hug'||style==='pat');r.fingers(s,style==='pat'?'open':style,w);return e.error;
};
export function cheekContact(actor,side,w=1){
 const r=actor.rig(),sign=side==='left'?1:-1;
 const jaw=r.headSurface(side+'Jaw');if(!jaw)return Infinity;
 // Surface is the lower intersection of the measured head shell, not the pivot.
 // Fingers travel out and forward rather than through the cheeks.
 const original=r.capture(),normal=axis(actor,-sign*.16,.98,-.08),direction=axis(actor,sign*.94,-.06,.34),pole=axis(actor,sign*.5,-1,.25);
 let result=Infinity;
 const key='cheek-'+side,start=r.poseCache?.[key]??0;
 for(let j=0;j<9;j++){const i=j===0?start:(j<=start?j-1:j);
  if(j)r.mixPose(original,0);
  const target=jaw.clone().add(axis(actor,sign*(.008+i*.003),-.020-i*.006,.010));
  const error=palm(actor,side,target,direction,normal,w,pole,'cup');
  const penetration=w>.85?r.headPenetration(side):0;result=Math.max(error,penetration*2);
  if(penetration<=.003){if(w>.85&&r.poseCache)r.poseCache[key]=i;return result}
 }
 if(w>.85&&r.headPenetration(side)>.006)r.mixPose(original,0);return result;
}
export function peacePose(a,s,w=1){
 const r=a.rig(),sg=s==='left'?1:-1,h=a.group.worldToLocal(r.head());
 return palm(a,s,a.group.localToWorld(V(sg*.213,h.y+.055,.09)),axis(a,sg*.15,.97,.02),axis(a,0,0,1),w,axis(a,sg,-.8,.12),'peace');
}
export function heartPose(actors,inner,w=1){
 const a=actors[0],b=actors[1]??a,r=a.rig(),cross=actors.length===2?b.group.position.clone().sub(a.group.position).normalize():axis(a,1,0,0);
 const center=actors.length===2?a.group.position.clone().lerp(b.group.position,.5):a.group.position.clone();
 center.y=(a.group.position.y+b.group.position.y)/2+.665;center.add(axis(a,0,0,.15));
 const top=center.clone().add(V(0,.036,0)),bottom=center.clone().add(V(0,-.061,0));const errors=[];
 for(let i=0;i<2;i++){
  const actor=actors[i]??a,side=inner[i],sg=actors.length===2?(i?1:-1):(i?-1:1),dir=cross.clone().multiplyScalar(-sg*.80).add(V(0,.60,.02));
  const target=center.clone().addScaledVector(cross,sg*.078);
  errors.push(palm(actor,side,target,dir,axis(actor,0,0,-1),w,axis(actor,side==='left'?1:-1,-1,.1),'heart'));
  const h=actor.rig().halfHeart(side,top.clone().addScaledVector(cross,sg*.007),bottom.clone().addScaledVector(cross,sg*.007),w,cross.clone().multiplyScalar(sg));if(h)errors.push(h.index,h.thumb);
 }
 return Math.max(...errors);
}
// Back embrace: explicitly route both elbows outside the recipient's waist.
// Search the actual skinned forearm/hand against BOTH torsos; a palm goal alone
// does not establish a safe arm path.
function rearEmbrace(actors,t,w){
 const [front,back]=actors,fr=front.rig(),br=back.rig(),closed=ease((t-.12)/.8),errors=[];
 // The rear head moves beside the front cheek, not into the back of the
 // skull. The initial lateral stance and opposing yaw keep both faces visible.
 const align=t<1?ease(t/.32):ease(w/.22);
 const armWeight=w*w*ease((t-.44)/.45);
 fr.rotate('spine',.047,0,.083,align);fr.rotate('neck',0,0,.197,align);fr.rotate('head',.015,.565,-.129,align);
 br.rotate('spine',.551,0,-.299,align);br.rotate('neck',-.451,0,0,align);br.rotate('head',-.182,-.407,0,align);
 // Let the recipient's near arm bend forward at the shoulder/elbow, not
 // at the wrist. Their far hand retains the relaxed idle articulation.

 for(const side of sides){
  const far=side==='right',s=far?-1:1,original=br.capture();
  let best=Infinity,bestPose=null,bestError=Infinity,bestTuple=null;
  const route=cachedRoute(br.poseCache,'rear-'+side,formationKey(back,front),armWeight>.95&&closed>.99,rearSeed(side),()=>rearCandidates(side));
  for(const tuple of route.candidates){
   const [x,y,z,dy,dz,px,pz]=tuple;br.mixPose(original,0);
   if(far)br.rotate('rightShoulder',0,-.30,.06,armWeight);
   const target=fr.torsoSurface(far?'back':'front',s).add(axis(front,x,y,z));
   const direction=axis(front,-1,dy,dz),normal=axis(front,far?-.25:-.30,0,far?1:-1);
   const open=back.group.localToWorld(V(s*.19,.57,.04));target.lerp(open,1-closed);
   const e=br.palmContact(side,target,direction,normal,armWeight,axis(back,px,-1,pz),false,true,true);
   br.fingers(side,'hug',armWeight);
   const head=armWeight>.8?Math.max(br.headPenetration(side),br.headPenetration(side,fr.space)):0;
   const body=armWeight>.8?Math.max(br.bodyPenetration(side),br.bodyPenetration(side,fr.space,true)):0;
   const bend=e.wristBend??Math.PI,flex=br.armGeometry(side)?.flex??0,roll=e.wristRoll??0,penalty=Math.max(0,.35-flex,flex-2.15,bend-.52,roll-.30),score=e.error+body*8+head*9+penalty*.4+bend*.015;
   if(score<best){best=score;bestPose=br.capture();bestError=Math.max(e.error,body*2,head*2,penalty*.08);bestTuple=tuple}
   if(armWeight<.8||body<=.003&&head<=.003&&e.error<.02&&penalty===0)break;
  }
  if(bestPose){br.mixPose(bestPose,0);route.save(bestTuple)}errors.push(bestError);
 }
 // Move the receiving arm clear before the two torsos close. Solve the
 // final support from the natural base, then blend it with that guard pose.
 const rest=fr.capture(),guardWeight=ease((t-.18)/.32)*ease(w/.60);
 fr.rotate('leftUpperArm',-.55,0,0,guardWeight);fr.rotate('leftLowerArm',-.40,0,0,guardWeight);
 const guard=fr.capture(),supportWeight=ease((t-.94)/.35)*ease((w-.65)/.35);
 if(supportWeight>.001){
  fr.mixPose(rest,0);
  const target=br.hand('left').wrist.clone().add(axis(front,-.008,.030,.070));
  const support=fr.palmContact('left',target,axis(front,0,-1,.8),axis(front,-.2,-.8,-.6),1,axis(front,1,-1,1.5),false,true,true);
  fr.fingers('left','hug',1);
  if(support.error>.025||support.wristBend>.55||support.wristRoll>.30||fr.bodyPenetration('left',br.space,true)>.006||fr.bodyPenetration('left')>.006)fr.mixPose(guard,0);
  else fr.mixPose(guard,supportWeight);
 }
 return Math.max(...errors);
}
function embrace(actors,motion,t,w){
 const errors=[],closed=ease((t-.12)/.8);
 for(let i=0;i<2;i++){const r=actors[i].rig(),cfg=i?[.15,-.16,.03,-.25,-.23]:[.14,-.14,.03,-.23,-.23];
  r.rotate('spine',cfg[0]+Math.sin(t*2+i*.3)*.007,0,cfg[1],w);r.rotate('neck',-.15,0,-.23,w);r.rotate('head',cfg[2],cfg[3],cfg[4],w);
 }
 for(let i=0;i<2;i++){const a=actors[i],b=actors[1-i],r=a.rig(),other=b.rig();
  for(const side of sides){const s=side==='left'?1:-1,original=r.capture();let best=Infinity,bestPose=null,bestError=Infinity,bestTuple=null;
   r.rotate(side+'Shoulder',0,-s*.15,0,w);const start=r.capture();
   const first=side==='left'?[.045,-.04,-.04,i?-.6:-2]:[.075,-.015,.10,-2];
   const route=cachedRoute(r.poseCache,'hug-'+side,formationKey(a,b),w>.95&&closed>.99,first,()=>hugCandidates(first));
   for(const tuple of route.candidates){const [x,y,z,pz]=tuple;r.mixPose(start,0);
    const target=other.torsoSurface('back',-s).add(axis(b,-s*x,y,z));
    target.lerp(a.group.localToWorld(V(s*.235,.63,.035)),1-closed);
    const e=palm(a,side,target,axis(b,s*.70,-.20,-.66),axis(b,s*.22,.28,.92),w,axis(a,s*2,-1.3,pz),'hug');
    const head=w>.85?Math.max(r.headPenetration(side),r.headPenetration(side,other.space)):0;
    const body=w>.85?Math.max(r.bodyPenetration(side),r.bodyPenetration(side,other.space,true)):0;
    const score=e+head*9+body*7+x*.1+Math.abs(z)*.10;
    if(score<best){best=score;bestPose=r.capture();bestError=Math.max(e,head*2,body*2);bestTuple=tuple}
    if(w<.85||head<.003&&body<.003&&e<.025)break;
   }
   r.mixPose(bestPose??original,0);if(bestTuple)route.save(bestTuple);errors.push(bestError);
  }
 }
 return Math.max(...errors);
}
// Conservative surface audit, independent of a hand target's IK residual.
// Torso support planes intentionally overestimate convex regions; their depth is
// diagnostic, not a definitive mesh-intersection verdict.
export const headContactLimit=motion=>['hug','rear-hug'].includes(motion)?.022:.006;
export const patReaction=t=>ease((t-.62)/.5);
export function auditPairSpace(actors){
 const rigs=actors.map(a=>a.rig());if(rigs.some(r=>!r?.space))return null;
 let head=0,body=0;
 for(const r of rigs)for(const side of sides)for(const other of rigs){
  head=Math.max(head,r.headPenetration(side,other.space));
  body=Math.max(body,r.bodyPenetration(side,other.space));
 }
 const heads=Math.max(rigs[0].space.penetration(rigs[1].space.headPoints()),rigs[1].space.penetration(rigs[0].space.headPoints()));
 return {head,body,heads};
}
// This layer runs after actual avatar skeletal evaluation, in measured world-space.
export function applyPairPose(actors,spec,t,w=1,locomotion=false){
 const rigs=actors.map(a=>a.rig());if(rigs.some(r=>!r?.head()||sides.some(s=>!r.hand(s))))return Infinity;
 const motionNow=spec.motion;
 if(motionNow==='rear-hug')return rearEmbrace(actors,t,w);
 if(motionNow==='hug')return embrace(actors,motionNow,t,w);
 if(['peace','heart','cheek-one','cheek-two','pat'].includes(motionNow)){
  const inner=rigs.map((r,i)=>closest(r,actors[1-i].group.position)),outer=inner.map(opposite),errors=[];
  for(let i=0;i<2&&motionNow!=='pat';i++){const r=rigs[i],s=inner[i]==='left'?1:-1;r.rotate('spine',.025,0,-s*.035,w);r.rotate('head',.025,0,-s*(i?.055:.075),w);}
  if(motionNow==='heart'){for(let i=0;i<2;i++){const sg=outer[i]==='left'?1:-1;rigs[i].localHand(outer[i],sg*.155,.47,.065,w)}return heartPose(actors,inner,w)}
  if(motionNow==='peace')for(let i=0;i<2;i++){errors.push(peacePose(actors[i],outer[i],w));const s=inner[i]==='left'?1:-1;rigs[i].localHand(inner[i],s*.155,.47,.065,w)}
  if(motionNow.startsWith('cheek'))for(let i=0;i<2;i++){errors.push(cheekContact(actors[i],outer[i],w));if(motionNow==='cheek-two')errors.push(cheekContact(actors[i],inner[i],w));else{const s=inner[i]==='left'?1:-1;rigs[i].localHand(inner[i],s*.155,.47,.065,w)}}
  if(motionNow==='pat'){
   const a=actors[0],b=actors[1],r=rigs[1],s=inner[0],shift=s==='left'?1:-1;
   // Face-to-face, both feet remain planted. Reach around the near cheek to
   // the upper temple, with a short gentle stroke instead of a static raised hand.
   const ar=a.rig();ar.rotate('spine',.05,0,0,w);ar.rotate('neck',-.04,0,shift*.20,w);ar.rotate('head',-.03,shift*.42,shift*.18,w);r.rotate('head',.015,-shift*.32,-shift*.03,w);
   ar.rotate(s+'Shoulder',0,0,shift*.20,w);
   const prior=ar.capture();let best=Infinity,bestPose=null,bestTuple=null;
   const first=[-.035,.05,.05,0];
   const route=cachedRoute(ar.poseCache,'face-pat-'+s,formationKey(a,b),w>.95,first,()=>patCandidates(first));
   for(const [dy,dz,gap,py] of route.candidates){
    ar.mixPose(prior,0);
    const target=r.space?.sideSurface(-shift,dy,dz)??r.headSurface('headCenter').add(axis(b,-shift*.15,dy,dz));
    const outward=target.clone().sub(r.headSurface('headCenter'));outward.y=0;outward.normalize();target.addScaledVector(outward,gap);target.y+=.008+.009*Math.sin(t*5);
    const error=palm(a,s,target,V(0,1,.05),outward.clone().negate().add(V(0,-.12,0)),w,axis(a,shift,py,.9),'pat');
    const collision=w>.85?Math.max(ar.headPenetration(s),ar.headPenetration(s,r.space)):0;
    const body=w>.85?Math.max(ar.bodyPenetration(s),ar.bodyPenetration(s,r.space,true)):0;
    const score=error+collision*7+body*4;
    if(score<best){best=score;bestPose=ar.capture();bestTuple=[dy,dz,gap,py]}
    if(collision<.003&&body<.003&&error<.025)break;
   }
   if(bestTuple)route.save(bestTuple);
   a.setGaze?.(r.headSurface('headCenter'));b.setGaze?.(ar.headSurface('headCenter'));
   if(bestPose)a.rig().mixPose(bestPose,0);errors.push(best);
  }
  return errors.length?Math.max(...errors):0;
 }
 const height=actors.map(a=>a.dimensions().height), motion=spec.motion, center=actors[0].group.position.clone().lerp(actors[1].group.position,.5);
 const inner=rigs.map((r,i)=>closest(r,actors[1-i].group.position));if(spec.layout==='face'){inner[0]='left';inner[1]='right'}const outer=inner.map(opposite);
 const signs=inner.map(s=>s==='left'?1:-1), errors=[];
 const pull=(i,s,target,style='relaxed',require=false,dir=null)=>{const r=rigs[i],p=r.hand(s);r.fingers?.(s,style,w);const e=r.contact(s,target,dir??target.clone().sub(p.shoulder),w).error;if(require)errors.push(e);return e};
 const local=(i,s,x,y,z,style)=>{const a=actors[i],r=rigs[i],p=r.head();return pull(i,s,a.group.localToWorld(V(x*height[i],a.group.worldToLocal(p.clone()).y+y*height[i],z*height[i])),style,false,style==='peace'?V(0,1,.18):style==='open'?V(0,.8,.35):null)};
 const bend=(r,k,x,y,z)=>r.rotate(k,x,y,z,w);
 for(let i=0;i<2;i++){
  const a=actors[i],r=rigs[i],sg=signs[i],h=height[i];
  const sway=['walk','hand-walk'].includes(motion)?0:Math.sin(t*1.7+i*.7)*.025;
  bend(r,'hips',.015,0,sg*.035);bend(r,'spine',.025,0,-sg*.035+sway);bend(r,'head',.015,0,-sg*.045);
  if(!locomotion&&!['walk','hand-walk','prone'].includes(motion)){bend(r,'leftUpperLeg',-.055,0,.025);bend(r,'rightUpperLeg',-.045,0,-.025);bend(r,'leftLowerLeg',.07,0,0);bend(r,'rightLowerLeg',.065,0,0)}
  if(['tilt','cheek-touch','lean'].includes(motion)){bend(r,'hips',0,0,-sg*.07);bend(r,'spine',0,0,-sg*(motion==='tilt'?.13:.19));bend(r,'head',0,0,-sg*(motion==='tilt'?.22:.23));if(motion==='lean')local(i,outer[i],-sg*.11,-.29,.15,'relaxed')}
  if(motion==='laugh'){bend(r,'spine',.12+Math.sin(t*6+i)*.055,0,sg*.06);bend(r,'head',-.15,0,sg*.10);local(i,outer[i],-sg*.14,-.15,.24,'open')}
  if(motion==='sit'||motion==='lean'){const floor=a.group.position.y;a.group.position.y-=h*.26*w;bend(r,'hips',.12,0,0);for(const s of sides){bend(r,s+'UpperLeg',-1.26,0,s==='left'?.16:-.16);bend(r,s+'LowerLeg',.72,0,0);bend(r,s+'Foot',-.16,0,0)}a.group.updateMatrixWorld(true);const hip=r.hips();if(hip)a.group.position.y+=(floor+h*.10-hip.y)*w;a.group.updateMatrixWorld(true);local(i,outer[i],-sg*.14,-.38,.18,'relaxed');if(motion==='sit')local(i,inner[i],sg*.14,-.38,.18,'relaxed')}
  if(motion==='look'){bend(r,'spine',.06,0,0);bend(r,'head',.07,0,sg*.08);a.setGaze(rigs[1-i].head())}
  if(motion==='jump'){const phase=((t*1.35+i*.10)%1),squat=phase<.22?Math.sin(phase/.22*Math.PI):phase>.77?Math.sin((phase-.77)/.23*Math.PI):0,air=phase>.22&&phase<.77?Math.sin((phase-.22)/.55*Math.PI):0;a.group.position.y+=h*(air*.15-squat*.07)*w;bend(r,'spine',.24*squat-.06*air,0,sg*.05);for(const s of sides){bend(r,s+'UpperLeg',-.48*squat-.17*air,0,0);bend(r,s+'LowerLeg',.85*squat+.30*air,0,0)}a.group.updateMatrixWorld(true);local(i,outer[i],-sg*.27,-.20+air*.28,.15,'open');local(i,inner[i],sg*.20,-.26+air*.24,.12,'open')}
  if(motion==='prone'){a.group.rotation.x=Math.PI/2*w;a.group.position.y+=h*.25*w;a.group.updateMatrixWorld(true);bend(r,'spine',-.04,0,0);bend(r,'head',-.20,0,sg*.06);bend(r,'leftLowerLeg',.22,0,0);bend(r,'rightLowerLeg',.24,0,0);local(i,outer[i],-sg*.13,-.10,.16,'open');local(i,inner[i],sg*.14,-.13,.12,'open')}
  if(motion==='invite-hug'&&t<1.35&&i===0){local(i,'left',.29,-.18,.13,'open');local(i,'right',-.29,-.18,.13,'open')}
 }
 const handMid=(i,s,j,u,offset)=>rigs[i].hand(s).shoulder.clone().lerp(rigs[j].hand(u).shoulder,.5).add(offset);
 const handPair=(style='clasp',dy=-.13,dz=.06)=>{const target=handMid(0,inner[0],1,inner[1],V(0,Math.min(...height)*dy,0));const f=actors[0].group.localToWorld(V(0,0,dz)).sub(actors[0].group.position);target.add(f);for(let i=0;i<2;i++)pull(i,inner[i],target,style,true);errors.push(rigs[0].hand(inner[0]).palm.distanceTo(rigs[1].hand(inner[1]).palm))};
 if(['hands','fingers','spin','hand-walk'].includes(motion))handPair(motion==='fingers'?'clasp':'relaxed',motion==='spin'?.03:-.14,.06);
 if(['side-hug','invite-hug'].includes(motion)&&(motion!=='invite-hug'||t>=1.35)){
  for(let i=0;i<2;i++){const r=rigs[i],partner=rigs[1-i],other=actors[1-i],h=height[i];bend(r,'spine',motion==='rear-hug'?(i===0?.1:.25):.12,0,signs[i]*.045+Math.sin(t*1.8-i*.18)*.035);bend(r,'head',.08,motion==='hug'||motion==='invite-hug'?(i?-.42:.42):0,motion==='rear-hug'?(i?-.18:.12):signs[i]*.11);
   if(motion==='rear-hug'&&i===0){for(const s of sides)local(i,s,s==='left'?.11:-.11,-.30,.17,'relaxed');continue}
   const arms=motion==='side-hug'?[inner[i]]:sides;
   for(const s of arms){const own=r.hand(s).shoulder,near=closest(partner,own),base=partner.hand(near).shoulder.clone(),hip=partner.hips();const target=base.lerp(hip,.45);const lateral=own.clone().sub(actors[i].group.position);lateral.y=0;const toward=actors[i].group.position.clone().sub(other.group.position).normalize();target.addScaledVector(toward,.075);if(motion==='rear-hug'||motion==='hug'||motion==='invite-hug'){const localSide=actors[i].group.localToWorld(V(s==='left'?.13:-.13,0,0)).sub(actors[i].group.position);target.add(localSide)}else{const behind=other.group.localToWorld(V(0,0,-.075)).sub(other.group.position);target.add(behind)}pull(i,s,target,'open',true,target.clone().sub(own))}
  }
 }
 if(motion==='mutual-pat'){const phase=t%4,i=phase<2?0:1,j=1-i,r=rigs[j],sg=signs[j],phaseWeight=Math.min(1,Math.min(phase%2/.30,(2-phase%2)/.30));const old=w;w*=phaseWeight;actors[j].group.position.y-=height[j]*.16*w;for(const side of sides){bend(r,side+'UpperLeg',-.65,0,0);bend(r,side+'LowerLeg',1.05,0,0)}bend(r,'spine',.07,0,-sg*.25);bend(r,'head',.12,0,-sg*.25);bend(rigs[i],'spine',0,0,-signs[i]*.17);actors[j].group.updateMatrixWorld(true);const target=r.head().clone().add(V(0,height[j]*.17+.018*Math.sin(t*7),0));const hand=closest(rigs[i],target);target.lerp(rigs[i].hand(hand).shoulder,.10);pull(i,hand,target,'open',phaseWeight>.9,V(1,0,.2));w=old}
 if(motion==='playful'){const phase=t%2.4,i=phase<1.2?0:1,j=1-i,progress=Math.sin((phase%1.2)/1.2*Math.PI),r=rigs[i],partner=rigs[j],hand=closest(r,actors[j].group.position),other=closest(partner,actors[i].group.position);bend(r,'spine',.08*progress,0,signs[i]*.12*progress);bend(partner,'spine',-.13*progress,0,-signs[j]*.10*progress);local(i,hand,signs[i]*.06,-.16,.28,'open');local(j,other,signs[j]*.14,-.17,.21,'open');bend(partner,'head',-.08,0,signs[j]*.14*progress);bend(r,'head',.06,0,-signs[i]*.08);for(const k of [i,j])for(const side of sides){bend(rigs[k],side+'UpperLeg',-.12*progress,0,side==='left'?.035:-.035);bend(rigs[k],side+'LowerLeg',.20*progress,0,0)}}
 if(motion==='ears'){const i=0,j=1,r=rigs[j],sg=signs[j];actors[j].group.position.y-=height[j]*(motion==='pat'?.16:.20)*w;for(const side of sides){bend(r,side+'UpperLeg',-.65,0,0);bend(r,side+'LowerLeg',1.05,0,0)}bend(r,'spine',.07,0,-sg*.25);bend(r,'head',.12,0,-sg*.25);bend(rigs[i],'spine',0,0,-signs[i]*.17);actors[j].group.updateMatrixWorld(true);const target=r.head().clone().add(V(0,height[j]*(motion==='pat'?.17:.12),0));const s=closest(rigs[i],target);target.lerp(rigs[i].hand(s).shoulder,motion==='ears'?.18:.10);if(motion==='pat')target.y+=.023*Math.sin(t*6);pull(i,s,target,motion==='ears'?'peace':'open',true,motion==='ears'?V(0,1,.1):V(1,0,.2))}
 return errors.length?Math.max(...errors):0;
}
