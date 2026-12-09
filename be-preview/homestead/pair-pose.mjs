import * as T from '../park-vendor/three.module.js';
import {ease} from './motion-rig.mjs?v=5';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), sides=['left','right'];
const closest=(r,p)=>sides.slice().sort((a,b)=>r.hand(a).shoulder.distanceTo(p)-r.hand(b).shoulder.distanceTo(p))[0];
const opposite=s=>s==='left'?'right':'left';
export function cheekContact(actor,side,w=1){
 const r=actor.rig(),h=r.head(),g=actor.group,H=actor.dimensions().height,sign=side==='left'?1:-1;
 if(!h||!r.hand(side))return Infinity;
 const local=g.worldToLocal(h.clone());
 // Mochi's head pivot is near the neck; lower cheek is just above it and
 // close to the front jaw. Use a palm-facing-up target, not an extended arm.
 const target=g.localToWorld(V(sign*.125*H,local.y-.045*H,.104*H));
 const direction=V(sign*.48,.85,.16).applyQuaternion(g.getWorldQuaternion(new T.Quaternion())).normalize();
 r.fingers?.(side,'open',w);
 return r.contact(side,target,direction,w).error;
}
// This layer runs after actual avatar skeletal evaluation, in measured world-space.
export function applyPairPose(actors,spec,t,w=1,locomotion=false){
 const rigs=actors.map(a=>a.rig());if(rigs.some(r=>!r?.head()||sides.some(s=>!r.hand(s))))return Infinity;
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
  if(motion==='peace'){bend(r,'hips',0,0,-sg*.035);bend(r,'spine',0,.08*sg,-sg*.09);local(i,outer[i],-sg*.22,.035,.10,'peace')}
  if(motion==='heart'){bend(r,'spine',.02,0,-sg*.045);bend(r,'head',.03,0,-sg*.06)}
  if(motion==='cheek-one'||motion==='cheek-two'){bend(r,'spine',.04,0,-sg*(i?.045:.08));bend(r,'head',.08,0,-sg*(i?.08:.13));errors.push(cheekContact(a,outer[i],w));if(motion==='cheek-two')errors.push(cheekContact(a,inner[i],w))}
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
 if(motion==='heart'){
  const center=handMid(0,inner[0],1,inner[1],V(0,-.055,0)),front=actors[0].group.localToWorld(V(0,0,1)).sub(actors[0].group.position).normalize(),cross=actors[1].group.position.clone().sub(actors[0].group.position).normalize();center.addScaledVector(front,.145);
  const top=center.clone().add(V(0,.062,0)),bottom=center.clone().add(V(0,-.044,0));
  for(let i=0;i<2;i++){const sign=i?-1:1,near=inner[i],dir=V(0,.84,0).addScaledVector(cross,sign*.42).addScaledVector(front,.12),palm=center.clone().addScaledVector(cross,-sign*.052);pull(i,near,palm,'relaxed',true,dir);const h=rigs[i].halfHeart?.(near,top,bottom,w);if(h)errors.push(h.index,h.thumb);local(i,outer[i],-signs[i]*.12,-.27,.13,'relaxed')}
 }
 if(['hug','side-hug','rear-hug','invite-hug'].includes(motion)&&(motion!=='invite-hug'||t>=1.35)){
  for(let i=0;i<2;i++){const r=rigs[i],partner=rigs[1-i],other=actors[1-i],h=height[i];bend(r,'spine',motion==='rear-hug'?(i===0?.1:.25):.12,0,signs[i]*.045+Math.sin(t*1.8-i*.18)*.035);bend(r,'head',.08,motion==='hug'||motion==='invite-hug'?(i?-.42:.42):0,motion==='rear-hug'?(i?-.18:.12):signs[i]*.11);
   if(motion==='rear-hug'&&i===0){for(const s of sides)local(i,s,s==='left'?.11:-.11,-.30,.17,'relaxed');continue}
   const arms=motion==='side-hug'?[inner[i]]:sides;
   for(const s of arms){const own=r.hand(s).shoulder,near=closest(partner,own),base=partner.hand(near).shoulder.clone(),hip=partner.hips();const target=base.lerp(hip,.45);const lateral=own.clone().sub(actors[i].group.position);lateral.y=0;const toward=actors[i].group.position.clone().sub(other.group.position).normalize();target.addScaledVector(toward,.075);if(motion==='rear-hug'||motion==='hug'||motion==='invite-hug'){const localSide=actors[i].group.localToWorld(V(s==='left'?.13:-.13,0,0)).sub(actors[i].group.position);target.add(localSide)}else{const behind=other.group.localToWorld(V(0,0,-.075)).sub(other.group.position);target.add(behind)}pull(i,s,target,'open',true,target.clone().sub(own))}
  }
 }
 if(motion==='mutual-pat'){const phase=t%4,i=phase<2?0:1,j=1-i,r=rigs[j],sg=signs[j],phaseWeight=Math.min(1,Math.min(phase%2/.30,(2-phase%2)/.30));const old=w;w*=phaseWeight;actors[j].group.position.y-=height[j]*.16*w;for(const side of sides){bend(r,side+'UpperLeg',-.65,0,0);bend(r,side+'LowerLeg',1.05,0,0)}bend(r,'spine',.07,0,-sg*.25);bend(r,'head',.12,0,-sg*.25);bend(rigs[i],'spine',0,0,-signs[i]*.17);actors[j].group.updateMatrixWorld(true);const target=r.head().clone().add(V(0,height[j]*.17+.018*Math.sin(t*7),0));const hand=closest(rigs[i],target);target.lerp(rigs[i].hand(hand).shoulder,.10);pull(i,hand,target,'open',phaseWeight>.9,V(1,0,.2));w=old}
 if(motion==='playful'){const phase=t%2.4,i=phase<1.2?0:1,j=1-i,progress=Math.sin((phase%1.2)/1.2*Math.PI),r=rigs[i],partner=rigs[j],hand=closest(r,actors[j].group.position),other=closest(partner,actors[i].group.position);bend(r,'spine',.08*progress,0,signs[i]*.12*progress);bend(partner,'spine',-.13*progress,0,-signs[j]*.10*progress);local(i,hand,signs[i]*.06,-.16,.28,'open');local(j,other,signs[j]*.14,-.17,.21,'open');bend(partner,'head',-.08,0,signs[j]*.14*progress);bend(r,'head',.06,0,-signs[i]*.08);for(const k of [i,j])for(const side of sides){bend(rigs[k],side+'UpperLeg',-.12*progress,0,side==='left'?.035:-.035);bend(rigs[k],side+'LowerLeg',.20*progress,0,0)}}
 if(motion==='pat'||motion==='ears'){const i=0,j=1,r=rigs[j],sg=signs[j];actors[j].group.position.y-=height[j]*(motion==='pat'?.16:.20)*w;for(const side of sides){bend(r,side+'UpperLeg',-.65,0,0);bend(r,side+'LowerLeg',1.05,0,0)}bend(r,'spine',.07,0,-sg*.25);bend(r,'head',.12,0,-sg*.25);bend(rigs[i],'spine',0,0,-signs[i]*.17);actors[j].group.updateMatrixWorld(true);const target=r.head().clone().add(V(0,height[j]*(motion==='pat'?.17:.12),0));const s=closest(rigs[i],target);target.lerp(rigs[i].hand(s).shoulder,motion==='ears'?.18:.10);if(motion==='pat')target.y+=.023*Math.sin(t*6);pull(i,s,target,motion==='ears'?'peace':'open',true,motion==='ears'?V(0,1,.1):V(1,0,.2))}
 return errors.length?Math.max(...errors):0;
}
