import * as T from '../park-vendor/three.module.js';
import {ease} from './motion-rig.mjs?v=8';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), sides=['left','right'];
const closest=(r,p)=>sides.slice().sort((a,b)=>r.hand(a).shoulder.distanceTo(p)-r.hand(b).shoulder.distanceTo(p))[0];
const opposite=s=>s==='left'?'right':'left';
const axis=(a,x,y,z)=>V(x,y,z).applyQuaternion(a.group.getWorldQuaternion(new T.Quaternion()));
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
 fr.rotate('spine',-.08,0,-.02,w);fr.rotate('head',.03,-.15,-.43,w);
 br.rotate('spine',.44,0,.02,w);br.rotate('head',-.36,.22,.55,w);
 for(const side of sides){
  const s=side==='left'?1:-1,original=br.capture();
  let best=Infinity,bestPose=null,bestError=Infinity;
  const candidates=[];
  for(const x of [.055,.085,.105])for(const z of [-.085,-.06,-.025])for(const y of [-.025,-.055])for(const pz of [-.65,.25])candidates.push([x,y,z,pz]);
  const key='rear-'+side,delta=back.group.position.distanceTo(front.group.position),cached=br.poseCache?.[key];if(cached&&Math.abs(cached.distance-delta)<.025){candidates.length=0;candidates.push(cached.tuple)}else if(w<.9||closed<.95){candidates.length=0;candidates.push(cached?.tuple??[.085,-.025,-.06,-.65])}
  for(const tuple of candidates){
   const [x,y,z,pz]=tuple;br.mixPose(original,0);
   const target=fr.torsoSurface('front',s).add(axis(front,s*x,y,z));
   const open=back.group.localToWorld(V(s*.22,.57,.05));target.lerp(open,1-closed);
   const e=palm(back,side,target,axis(front,-s*.68,-.12,.72),axis(front,-s*.55,.10,-.82),w,axis(back,s*2.5,-.65,pz),'hug');
   const head=w>.8?Math.max(br.headPenetration(side),br.headPenetration(side,fr.space)):0;
   const body=w>.8?Math.max(br.bodyPenetration(side),br.bodyPenetration(side,fr.space,true)):0;
   const score=e+Math.max(0,body-.002)*7+head*9+(x-.025)*.12+Math.abs(z)*.09;
   if(score<best){best=score;bestPose=br.capture();bestError=Math.max(e,body*2,head*2);if(w>.8&&closed>.99)br.poseCache[key]={tuple,distance:delta}}
   if(w<.8||body<=.003&&head<=.003&&e<.02)break;
  }
  if(bestPose)br.mixPose(bestPose,0);errors.push(bestError);
 }
 // The front actor's own arms stay forward of the body, rather than twisting
 // to chase the rear actor's wrist through the waist.
 // Front actor retains their natural arm pose; no forced wrist chase.
 return Math.max(...errors);
}
function embrace(actors,motion,t,w){
 const rear=motion==='rear-hug',errors=[],closed=ease((t-.12)/.8);
 for(let i=0;i<2;i++){const a=actors[i],r=a.rig();
  const cfg=(rear?(i?[.42,.30,.03,.42,.40]:[.06,-.25,.02,-.12,-.47]):(i?[.375,-.231,.03,-.522,-.446]:[.317,-.326,.03,-.406,-.462]));
  r.rotate('spine',cfg[0]+Math.sin(t*2+i*.3)*.007,0,cfg[1],w);
  r.rotate('head',cfg[2],cfg[3],cfg[4],w);
 }
 for(const i of rear?[1,0]:[0,1]){const a=actors[i],b=actors[1-i],r=a.rig();
  for(const side of sides){const s=side==='left'?1:-1;
   if(!rear||i===1)r.rotate(side+'Shoulder',0,-s*.48,0,w);
   let target,forward,normal;
   if(rear&&i===0){target=b.rig().palmFrame(side).wrist.clone().lerp(b.rig().palmFrame(side).palm,.22).add(axis(a,0,-.008,.018));forward=axis(a,-s*.65,-.35,.15);normal=axis(a,0,0,-1)}
   else if(rear){target=b.rig().torsoSurface('front',s).add(axis(b,0,s>0?.035:.01,-.006));forward=axis(b,-s*.70,-.26,.66);normal=axis(b,-s*.12,.66,-.70)}
   else{target=b.rig().torsoSurface('back',-s);forward=axis(b,s*.70,-.28,-.66);normal=axis(b,0,.66,.70)}
   const open=a.group.localToWorld(V(s*.235,.63,.035));target.lerp(open,1-closed);
   const original=r.capture();let best=Infinity,bestPose=null;
   for(const [dy,dz,py,pz] of [[0,0,-.56,.25],[-.018,.015,-1,.35],[-.035,.022,-1,.6],[-.025,.04,-.8,.9]]){
    r.mixPose(original,0);const goal=target.clone().add(axis(a,0,dy,dz)),e=palm(a,side,goal,forward,normal,w,axis(a,s,py,pz),'hug');
    const collision=w>.85?Math.max(r.headPenetration(side),r.headPenetration(side,b.rig().space)):0,score=e+collision*3;
    if(score<best){best=score;bestPose=r.capture()}
    if(collision<=.003&&e<.03)break;
   }
   if(bestPose)r.mixPose(bestPose,0);errors.push(best);
  }
 }
 return Math.max(...errors);
}
// Conservative surface audit, independent of a hand target's IK residual.
// Torso support planes intentionally overestimate convex regions; their depth is
// diagnostic, not a definitive mesh-intersection verdict.
export function auditPairSpace(actors){
 const rigs=actors.map(a=>a.rig());if(rigs.some(r=>!r?.space))return null;
 let head=0,body=0;
 for(const r of rigs)for(const side of sides)for(const other of rigs){
  head=Math.max(head,r.headPenetration(side,other.space));
  body=Math.max(body,r.bodyPenetration(side,other.space));
 }
 return {head,body};
}
// This layer runs after actual avatar skeletal evaluation, in measured world-space.
export function applyPairPose(actors,spec,t,w=1,locomotion=false){
 const rigs=actors.map(a=>a.rig());if(rigs.some(r=>!r?.head()||sides.some(s=>!r.hand(s))))return Infinity;
 const motionNow=spec.motion;
 if(motionNow==='rear-hug')return rearEmbrace(actors,t,w);
 if(motionNow==='hug')return embrace(actors,motionNow,t,w);
 if(['peace','heart','cheek-one','cheek-two','pat'].includes(motionNow)){
  const inner=rigs.map((r,i)=>closest(r,actors[1-i].group.position)),outer=inner.map(opposite),errors=[];
  for(let i=0;i<2;i++){const r=rigs[i],s=inner[i]==='left'?1:-1;r.rotate('spine',.025,0,-s*.035,w);r.rotate('head',.025,0,-s*(i?.055:.075),w);}
  if(motionNow==='heart'){for(let i=0;i<2;i++){const sg=outer[i]==='left'?1:-1;rigs[i].localHand(outer[i],sg*.155,.47,.065,w)}return heartPose(actors,inner,w)}
  if(motionNow==='peace')for(let i=0;i<2;i++){errors.push(peacePose(actors[i],outer[i],w));const s=inner[i]==='left'?1:-1;rigs[i].localHand(inner[i],s*.155,.47,.065,w)}
  if(motionNow.startsWith('cheek'))for(let i=0;i<2;i++){errors.push(cheekContact(actors[i],outer[i],w));if(motionNow==='cheek-two')errors.push(cheekContact(actors[i],inner[i],w));else{const s=inner[i]==='left'?1:-1;rigs[i].localHand(inner[i],s*.155,.47,.065,w)}}
  if(motionNow==='pat'){
   const a=actors[0],b=actors[1],r=rigs[1],s=inner[0],floor=b.group.position.y;b.group.position.y-=.22*w;for(const side of sides){r.rotate(side+'UpperLeg',-1.24,0,0,w);r.rotate(side+'LowerLeg',2.11,0,0,w);r.rotate(side+'Foot',-.87,0,0,w)}r.settleFeet(floor);
   r.rotate('spine',.22,0,0,w);r.rotate('head',.14,0,.10,w);b.group.updateMatrixWorld(true);
   for(const side of sides){const ss=side==='left'?1:-1;r.localHand(side,ss*.17,.46,.065,w)}const shift=s==='left'?1:-1; a.rig().rotate('spine',.08,0,-shift*.25,w);a.rig().rotate('head',-.04,0,shift*.36,w);const base=r.headSurface('crown'),prior=a.rig().capture();
   let best=Infinity,bestPose=null;
   // Prefer a real crown contact. If the outer suit or hair blocks the arm,
   // search outside/forward elbow paths and preserve the least-penetrating pose.
   for(const [dx,dy,dz,py,pz] of [[.13,.015,.04,-1,.7],[.09,.032,.04,-1,1.5],[.11,.025,.04,-1,.9],[.12,.025,.065,-.5,1],[.13,.04,.065,-1,1.5]]){
    a.rig().mixPose(prior,0);
    const target=base.clone().add(axis(b,-shift*dx+.009*Math.sin(t*4),dy,dz));
    const error=palm(a,s,target,axis(a,shift*.95,.05,.26),axis(a,0,-1,0),w,axis(a,shift*.70,py,pz),'pat');
    const collision=w>.85?Math.max(a.rig().headPenetration(s),a.rig().headPenetration(s,r.space)):0;
    const score=error+collision*3;
    if(score<best){best=score;bestPose=a.rig().capture()}
    if(collision<.003&&error<.025)break;
   }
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
