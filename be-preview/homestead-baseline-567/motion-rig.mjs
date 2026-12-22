import {makePoseSpace,headPenetration,bodyPenetration} from './pose-space.mjs?v=2';
// Original procedural layers for the existing VRM humanoid. All directions are
// model/world-space; no assumption about exporter-local bone rotations.
import * as T from '../park-vendor/three.module.js';
const v=()=>new T.Vector3(),q=()=>new T.Quaternion(),clamp=T.MathUtils.clamp;
export const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export function aimWorld(bone,child,direction,weight=1){
 if(!bone||!child||!bone.parent||direction.lengthSq()<1e-10)return false;
 const from=child.getWorldPosition(v()).sub(bone.getWorldPosition(v()));if(from.lengthSq()<1e-10)return false;
 const delta=q().setFromUnitVectors(from.normalize(),direction.clone().normalize());
 const target=bone.parent.getWorldQuaternion(q()).invert().multiply(bone.getWorldQuaternion(q()).premultiply(delta));
 bone.quaternion.slerp(target,clamp(weight,0,1));bone.updateWorldMatrix(false,true);return true;
}
// Analytic two-link IK. Pole is a world-space elbow/knee direction, not an absolute point.
// Clamp the target to the actual measured reach and avoid singular straight limbs.
export function solveLimb(upper,lower,end,target,pole,weight=1){
 if(!upper||!lower||!end)return {error:Infinity,reach:0};
 upper.updateWorldMatrix(true,true);
 const a=upper.getWorldPosition(v()),b=lower.getWorldPosition(v()),c=end.getWorldPosition(v());
 const l1=a.distanceTo(b),l2=b.distanceTo(c),delta=target.clone().sub(a),want=delta.length();
 if(l1<.0001||l2<.0001||want<.0001)return {error:Infinity,reach:l1+l2};
 const dir=delta.normalize(),length=clamp(want,Math.abs(l1-l2)+.001,l1+l2-.0015);
 const elbowDir=pole.clone().addScaledVector(dir,-pole.dot(dir));if(elbowDir.lengthSq()<1e-6){elbowDir.set(0,1,0).addScaledVector(dir,-dir.y);if(elbowDir.lengthSq()<1e-6)elbowDir.set(1,0,0)}
 elbowDir.normalize();
 const along=(l1*l1-l2*l2+length*length)/(2*length),offset=Math.sqrt(Math.max(0,l1*l1-along*along));
 const joint=a.clone().addScaledVector(dir,along).addScaledVector(elbowDir,offset),goal=a.clone().addScaledVector(dir,length);
 aimWorld(upper,lower,joint.sub(a),weight);
 aimWorld(lower,end,goal.sub(lower.getWorldPosition(v())),weight);
 const actual=end.getWorldPosition(v());return {error:actual.distanceTo(target),reach:l1+l2};
}
// Align a bone's direction AND hinge plane. This removes the uncontrolled
// axial roll produced by two independent shortest-arc rotations.
function planeFrame(direction,normal){const x=direction.clone().normalize(),y=normal.clone().addScaledVector(x,-normal.dot(x)).normalize();if(y.lengthSq()<.001)return null;return q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))}
function aimHinge(bone,child,direction,fromNormal,toNormal,weight){const from=child.getWorldPosition(v()).sub(bone.getWorldPosition(v())),a=planeFrame(from,fromNormal),b=planeFrame(direction,toNormal);if(!a||!b)return aimWorld(bone,child,direction,weight);const delta=b.multiply(a.invert()),goal=bone.parent.getWorldQuaternion(q()).invert().multiply(bone.getWorldQuaternion(q()).premultiply(delta));bone.quaternion.slerp(goal,clamp(weight,0,1));bone.updateWorldMatrix(false,true);return true}
function solveArm(upper,lower,end,target,pole,weight,front){
 upper.updateWorldMatrix(true,true);const a=upper.getWorldPosition(v()),b=lower.getWorldPosition(v()),c=end.getWorldPosition(v()),u=b.clone().sub(a),l=c.clone().sub(b),l1=u.length(),l2=l.length(),d=target.clone().sub(a);
 const dir=d.clone().normalize();if(d.lengthSq()<1e-8)return;const length=clamp(d.length(),Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(2.45)),Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(.12)));
 let elbow=pole.clone().addScaledVector(dir,-pole.dot(dir));if(elbow.lengthSq()<.001)elbow=front.clone().addScaledVector(dir,-front.dot(dir));elbow.normalize();const along=(l1*l1-l2*l2+length*length)/(2*length),joint=a.clone().addScaledVector(dir,along).addScaledVector(elbow,Math.sqrt(Math.max(0,l1*l1-along*along))),goal=a.clone().addScaledVector(dir,length);
 const normal=u.clone().cross(l).normalize(),next=joint.clone().sub(a).cross(goal.clone().sub(joint)).normalize();if(normal.lengthSq()<.01)normal.copy(front);const upperWorld=upper.getWorldQuaternion(q());aimHinge(upper,lower,joint.clone().sub(a),normal,next,weight);const moved=upper.getWorldQuaternion(q()).multiply(upperWorld.invert()),carried=normal.clone().applyQuaternion(moved);aimHinge(lower,end,goal.sub(lower.getWorldPosition(v())),carried,next,weight)
}
export function createMotionRig(root,bones,rest){
 const handRig=Object.fromEntries(['left','right'].map(side=>[side,{upper:bones.get(side+'UpperArm'),lower:bones.get(side+'LowerArm'),hand:bones.get(side+'Hand'),finger:bones.get(side+'MiddleProximal'),tip:bones.get(side+'MiddleIntermediate')}]));
 const legs=['left','right'].map(side=>({upper:bones.get(side+'UpperLeg'),lower:bones.get(side+'LowerLeg'),foot:bones.get(side+'Foot'),toe:bones.get(side+'Toes'),lock:null}));
 const head=bones.get('head'),neck=bones.get('neck'),spine=bones.get('spine'),hip=bones.get('hips');
 const localAxis=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(root.getWorldQuaternion(q()));
 root.updateMatrixWorld(true);
 // Rest-model surface landmarks measured from the actual Mochi face/body mesh (metres).
 const surface={};
 if(head){for(const [k,p] of Object.entries({leftJaw:[.071,.788,.078],rightJaw:[-.071,.788,.078],crown:[0,1.063,-.018],headCenter:[0,.919,-.020]}))surface[k]=head.worldToLocal(root.localToWorld(new T.Vector3(...p)))}
 const space=makePoseSpace(root,bones),poseCache={};
 const hairCrown=new WeakMap();
 function headSurface(k){
  if(!surface[k])return null;
  if(k.endsWith('Jaw')){const actual=space?.jaw(k.slice(0,-3));if(actual)return actual}
  if(k==='crown')for(const attachment of head.children.filter(n=>n.name==='MochiHairAttachment'&&n.visible)){
   let anchor=hairCrown.get(attachment);
   if(!anchor){const base=surface.crown,points=[];attachment.traverse(n=>{if(!n.isMesh||!n.visible)return;const p=n.geometry?.attributes?.position;if(!p)return;for(let i=0;i<p.count;i++){const point=n.getVertexPosition(i,v());n.localToWorld(point);head.worldToLocal(point);if(Math.abs(point.x-base.x)<.10&&Math.abs(point.z-base.z)<.10&&point.y>base.y)points.push(point.y)}});points.sort((a,b)=>a-b);anchor=base.clone();if(points.length)anchor.y=Math.min(base.y+.11,points[Math.floor((points.length-1)*.92)]);hairCrown.set(attachment,anchor)}
   if(anchor.y>surface.crown.y)return head.localToWorld(anchor.clone());
  }
  return head.localToWorld(surface[k].clone());
 }
 const chest=bones.get('upperChest')??bones.get('chest')??spine,torso={};
 if(chest)for(const s of [-1,1])for(const [k,p] of Object.entries({back:[s*.067,.677,-.044],front:[s*.070,.646,.079],forearm:[s*.080,.646,.101]}))torso[k+s]=chest.worldToLocal(root.localToWorld(new T.Vector3(...p)));
 const torsoSurface=(k,s)=>torso[k+s]?chest.localToWorld(torso[k+s].clone()):null;

 const groundY=root.getWorldPosition(v()).y;
 for(const leg of legs){leg.restHeight=(leg.foot?.getWorldPosition(v()).y??groundY)-groundY;leg.restOffset=leg.foot?root.worldToLocal(leg.foot.getWorldPosition(v())):null}
 function settleFeet(floor){root.updateWorldMatrix(true,true);const heights=legs.filter(l=>l.foot).map(l=>l.foot.getWorldPosition(v()).y-l.restHeight);if(heights.length){root.position.y+=floor-Math.min(...heights);root.updateMatrixWorld(true)}}
 const capture=()=>new Map([...bones].map(([k,b])=>[k,b.quaternion.clone()]));
 function mixPose(from,t){if(!from)return;for(const [k,b] of bones){const a=from.get(k);if(a){const next=b.quaternion.clone();b.quaternion.copy(a).slerp(next,t)}}}
 function rotate(name,x,y,z,w=1){
  const b=bones.get(name);if(!b)return;
  // Apply small model-space rotations in the bone parent's orientation.
  const model=root.getWorldQuaternion(q()),parent=b.parent.getWorldQuaternion(q());
  const world=q().setFromEuler(new T.Euler(x*w,y*w,z*w));
  const local=parent.clone().invert().multiply(model).multiply(world).multiply(model.clone().invert()).multiply(parent);
  b.quaternion.premultiply(local);b.updateWorldMatrix(false,true);
 }
 function hand(side){const r=handRig[side];return r?.hand?{wrist:r.hand.getWorldPosition(v()),palm:(r.finger??r.hand).getWorldPosition(v()).lerp((r.tip??r.finger??r.hand).getWorldPosition(v()),.45),shoulder:r.upper.getWorldPosition(v()),reach:r.upper.getWorldPosition(v()).distanceTo(r.lower.getWorldPosition(v()))+r.lower.getWorldPosition(v()).distanceTo(r.hand.getWorldPosition(v()))}:null}
 function contact(side,target,direction,weight=1){
  const r=handRig[side];if(!r?.hand||!r.upper||!r.lower)return {error:Infinity};
  root.updateWorldMatrix(true,true);
  const grip=hand(side),dir=direction.clone().normalize(),length=clamp(grip.wrist.distanceTo(grip.palm),.025,.09);
  const wrist=target.clone().addScaledVector(dir,-length);
  const pole=localAxis(side==='left'?.5:-.5,-1,.12);
  solveArm(r.upper,r.lower,r.hand,wrist,pole,weight,localAxis(0,0,1));
  if(r.finger){const fore=r.hand.getWorldPosition(v()).sub(r.lower.getWorldPosition(v())).normalize(),angle=fore.angleTo(dir);const safe=angle>1.15?fore.clone().lerp(dir,1.15/angle).normalize():dir;aimWorld(r.hand,r.finger,safe,weight)}
  return {error:hand(side).palm.distanceTo(target)};
 }
 // Anatomical palm patch: midpoint of wrist and middle knuckle, not a finger joint.
 function palmFrame(side){
  const r=handRig[side],idx=bones.get(side+'IndexProximal'),little=bones.get(side+'LittleProximal');
  if(!r?.hand||!r.finger||!idx||!little)return null;
  const wrist=r.hand.getWorldPosition(v()),knuckle=r.finger.getWorldPosition(v()),forward=knuckle.clone().sub(wrist).normalize();
  const across=idx.getWorldPosition(v()).sub(little.getWorldPosition(v())).normalize();
  const normal=forward.clone().cross(across).normalize().multiplyScalar(side==='left'?1:-1);
  return {wrist,forward,normal,palm:wrist.clone().lerp(knuckle,.48).addScaledVector(normal,.008)};
 }
 function palmContact(side,target,direction,normal,weight=1,pole=null,refine=true,lockPole=false,anatomical=false){
  const r=handRig[side],frame=palmFrame(side);if(!frame)return {error:Infinity};
  const from=planeFrame(frame.forward,frame.normal),to=planeFrame(direction,normal);if(!from||!to)return {error:Infinity};
  const delta=to.multiply(from.invert()),goal=r.hand.getWorldQuaternion(q()).premultiply(delta);
  const wrist=target.clone().sub(frame.palm.clone().sub(frame.wrist).applyQuaternion(delta));
  const preferred=(pole??localAxis(side==='left'?1:-1,-1,.12)).clone().normalize();
  // Pick a pole that keeps the elbow on the natural outside of the arm
  // while minimizing wrist flexion. Preserve the same two measured limb lengths.
  const a=r.upper.getWorldPosition(v()),b=r.lower.getWorldPosition(v()),c=r.hand.getWorldPosition(v()),l1=a.distanceTo(b),l2=b.distanceTo(c),axis=wrist.clone().sub(a).normalize();
  const reach=clamp(a.distanceTo(wrist),Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(2.45)),Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(.12)));
  const along=(l1*l1-l2*l2+reach*reach)/(2*reach),height=Math.sqrt(Math.max(0,l1*l1-along*along));
  let best=preferred,cost=Infinity;const wish=direction.clone().normalize();
  for(const f of lockPole?[0]:[0,.2,.4,.6,.8,1]){const p=preferred.clone().lerp(wish.clone().negate(),f);p.addScaledVector(axis,-p.dot(axis));if(p.lengthSq()<.001)continue;p.normalize();const fore=axis.clone().multiplyScalar(reach-along).addScaledVector(p,-height).normalize(),bend=fore.angleTo(wish),value=bend+f*.18+Math.max(0,-p.dot(preferred))*.55;if(value<cost){cost=value;best=p}}
  solveArm(r.upper,r.lower,r.hand,wrist,best,weight,localAxis(0,0,1));
  // Transfer axial palm rotation to the forearm (pronation/supination),
  // instead of twisting the wrist joint as if it were a ball joint.
  let wristRoll=0;
  if(anatomical){
   const natural=palmFrame(side),fore=natural.wrist.clone().sub(r.lower.getWorldPosition(v())).normalize();
   const wanted=normal.clone().addScaledVector(fore,-normal.dot(fore)).normalize(),current=natural.normal.clone().addScaledVector(fore,-natural.normal.dot(fore)).normalize();
   if(wanted.lengthSq()>.5&&current.lengthSq()>.5){
    const roll=Math.atan2(fore.dot(current.clone().cross(wanted)),current.dot(wanted)),turn=clamp(roll,-1.40,1.40)*weight;
    wristRoll=Math.abs(roll-turn);
    const rotated=r.lower.getWorldQuaternion(q()).premultiply(q().setFromAxisAngle(fore,turn));
    r.lower.quaternion.copy(r.lower.parent.getWorldQuaternion(q()).invert().multiply(rotated));r.lower.updateWorldMatrix(false,true);
   }
  }
  const local=r.hand.parent.getWorldQuaternion(q()).invert().multiply(goal);r.hand.quaternion.slerp(local,clamp(weight,0,1));r.hand.updateWorldMatrix(false,true);
  const now=palmFrame(side),fore=now.wrist.clone().sub(r.lower.getWorldPosition(v())).normalize();
  const bend=fore.angleTo(now.forward);
  if(refine&&weight>.97&&bend>1.40){const n=normal.clone().normalize(),safe=fore.clone().addScaledVector(n,-fore.dot(n));if(safe.lengthSq()>.01)return palmContact(side,target,direction.clone().normalize().lerp(safe.normalize(),.72),normal,weight,pole,false,lockPole)}
  return {error:now.palm.distanceTo(target),normalDot:now.normal.dot(normal.clone().normalize()),wristBend:bend,wristRoll};
 }
 function localHand(side,x,y,z,weight=1){root.updateWorldMatrix(true,true);return contact(side,root.localToWorld(new T.Vector3(x,y,z)),localAxis(side==='left'?-.12:.12,.15,1),weight)}
 function idle(t,gaze,weight=1){rotate('spine',Math.sin(t*1.8)*.009,0,0,weight);rotate('head',Math.sin(t*.73)*.026,Math.sin(t*.51)*.045,0,weight);
  if(gaze&&head){const d=root.worldToLocal(gaze.clone()).sub(root.worldToLocal(head.getWorldPosition(v())));if(d.lengthSq()>.01){const yaw=clamp(Math.atan2(d.x,d.z),-.5,.5),pitch=clamp(-Math.atan2(d.y,Math.hypot(d.x,d.z)),-.22,.22);rotate('head',pitch,yaw,0,weight*.6)}}}
 function gesture(name,t,weight=1){
  const w=weight;
  if(name==='点头'||name==='摇头'){rotate('head',name==='点头'?Math.sin(t*5)*.17:0,name==='摇头'?Math.sin(t*5)*.24:0,0,w);return}
  if(name==='挥手'){localHand('right',-.22,.79,.12,w);rotate('rightHand',0,0,Math.sin(t*8)*.35,w);return}
  if(name==='摊倒'){localHand('left',.36,.61,.10,w);localHand('right',-.36,.61,.10,w);return}
  if(name==='伸懒腰'){localHand('left',.23,.98,.05,w);localHand('right',-.23,.98,.05,w);rotate('spine',-.08,0,0,w);return}
  if(name==='打哈欠'||name==='揉眼睛'){localHand('right',-.08,name==='打哈欠'?.69:.82,.20,w);rotate('head',.05,0,0,w);return}
  if(['拾取','蹲下','抚摸宠物','浇水','采摘','种植','锄地','除草','挖掘'].includes(name)){
   rotate('spine',.27,0,0,w);rotate('leftUpperLeg',-.48,0,0,w);rotate('rightUpperLeg',-.48,0,0,w);rotate('leftLowerLeg',.58,0,0,w);rotate('rightLowerLeg',.58,0,0,w);localHand('right',-.13,.30+Math.sin(t*5)*.03,.20,w);return
  }
  if(name==='聊天'){localHand('right',-.19,.54+Math.sin(t*3.5)*.035,.17,w);rotate('head',Math.sin(t*1.8)*.06,0,0,w)}
 }
 function footContacts({moving=false,clock=0,ground,weight=1,dt=1/60,stride=0,cycle=0,run=false,gaitWeight=1}={}){
  if(!ground)return;root.updateWorldMatrix(true,true);
  for(let i=0;i<legs.length;i++){const leg=legs[i];if(!leg.foot)continue;
   if(moving&&stride&&leg.restOffset&&leg.upper&&leg.lower){
    const phase=(cycle+i*.5)%1,stance=run?.43:.58;
    const along=phase<stance?stride*(stance/2-phase):stride*stance*(ease((phase-stance)/(1-stance))-.5);
    const lift=phase<stance?0:Math.sin(Math.PI*(phase-stance)/(1-stance))*(run?.10:.055);
    const reach=leg.upper.getWorldPosition(v()).distanceTo(leg.lower.getWorldPosition(v()))+leg.lower.getWorldPosition(v()).distanceTo(leg.foot.getWorldPosition(v()));
    const goal=root.localToWorld(leg.restOffset.clone()).add(localAxis(0,0,clamp(along,-reach*.67,reach*.67)));
    const surface=ground(goal.x,goal.z);if(Number.isFinite(surface)){goal.y=surface+leg.restHeight+lift;solveLimb(leg.upper,leg.lower,leg.foot,goal,localAxis(0,.04,1),.88*gaitWeight);leg.lock=null;continue}
   }
   const f=leg.foot.getWorldPosition(v()),surface=ground(f.x,f.z);if(!Number.isFinite(surface)){leg.lock=null;continue}
   const sole=surface+leg.restHeight,stance=!moving||f.y-sole<.027;
   if(!stance){leg.lock=null;continue}
   if(!leg.lock)leg.lock=f.clone();
   const drift=Math.hypot(f.x-leg.lock.x,f.z-leg.lock.z);
   if(drift>.085)leg.lock.lerp(f,1-Math.exp(-dt*16));
   const influence=moving?Math.max(0,Math.min(1,(.04-(f.y-sole))/.04)):1;
   const goal=new T.Vector3(leg.lock.x,f.y+Math.max(-.035,Math.min(.045,sole-f.y)),leg.lock.z);
   solveLimb(leg.upper,leg.lower,leg.foot,goal,localAxis(0,.1,1),weight*influence*.82)
  }
 }
 function resetFeet(){for(const l of legs)l.lock=null}
 function fingers(side,style,weight=1){const r=handRig[side],index=bones.get(side+'IndexProximal'),little=bones.get(side+'LittleProximal');if(!r?.hand||!index||!little)return;const across=index.getWorldPosition(v()).sub(little.getWorldPosition(v())).normalize(),forward=index.getWorldPosition(v()).sub(r.hand.getWorldPosition(v())).normalize(),palm=forward.clone().cross(across).normalize().multiplyScalar(side==='left'?1:-1);for(const f of ['Thumb','Index','Middle','Ring','Little']){const extend=style==='peace'&&['Index','Middle'].includes(f),bend=extend?0:style==='open'?.04:style==='cup'?.20:style==='hug'?.12:style==='heart'?(['Index','Thumb'].includes(f)?.08:2.1):style==='peace'?.85:style==='clasp'?.48:.19;const list=['Proximal','Intermediate','Distal'].map(k=>bones.get(side+f+k)).filter(Boolean);for(let i=0;i<list.length-1;i++){const b=list[i],c=list[i+1],dir=c.getWorldPosition(v()).sub(b.getWorldPosition(v())).normalize();if(extend&&i===0)dir.addScaledVector(across,f==='Index'?.22:-.20);else dir.addScaledVector(palm,bend);aimWorld(b,c,dir,weight)}}}
 function halfHeart(side,top,bottom,weight=1,outward=localAxis(side==='left'?1:-1,0,0)){const r=handRig[side],index=['IndexProximal','IndexIntermediate','IndexDistal'].map(k=>bones.get(side+k)),thumb=['ThumbMetacarpal','ThumbProximal','ThumbDistal'].map(k=>bones.get(side+k));if(!r?.hand||index.some(x=>!x)||thumb.some(x=>!x))return;const tip=index[2].getWorldPosition(v()),base=index[0].getWorldPosition(v());const curl=outward.clone().multiplyScalar(.60).add(localAxis(0,1,0));solveLimb(index[0],index[1],index[2],top,curl,weight);solveLimb(thumb[0],thumb[1],thumb[2],bottom,outward.clone().add(localAxis(0,-.20,.05)),weight);
  function tipAim(list,dir){const b=list[2],from=b.getWorldPosition(v()).sub(list[1].getWorldPosition(v())).normalize(),delta=q().setFromUnitVectors(from,dir.normalize()),goal=b.parent.getWorldQuaternion(q()).invert().multiply(b.getWorldQuaternion(q()).premultiply(delta));b.quaternion.slerp(goal,weight);b.updateWorldMatrix(false,true)}
  tipAim(index,outward.clone().negate().add(localAxis(0,-.48,0)));tipAim(thumb,outward.clone().negate().multiplyScalar(.7).add(localAxis(0,-.8,0)));return {index:index[2].getWorldPosition(v()).distanceTo(top),thumb:thumb[2].getWorldPosition(v()).distanceTo(bottom)}}
 function armGeometry(side){const h=handRig[side],p=palmFrame(side);if(!h?.upper||!h?.lower||!p)return null;
  const shoulder=h.upper.getWorldPosition(v()),elbow=h.lower.getWorldPosition(v()),wrist=p.wrist,upper=elbow.clone().sub(shoulder).normalize(),fore=wrist.clone().sub(elbow).normalize();
  return {shoulder,elbow,wrist,palm:p.palm,flex:upper.angleTo(fore),wristBend:fore.angleTo(p.forward),upper};
 }
 const measure=()=>({shoulderSpan:hand('left')?.shoulder.distanceTo(hand('right')?.shoulder)??.114,headWidth:.382,torsoDepth:.15,armReach:Math.max(hand('left')?.reach??.23,hand('right')?.reach??.23)});
 return {hand,armGeometry,contact,space,poseCache,bodyPenetration:(side,other=space,fullArm=false)=>bodyPenetration(other,space?.points(side,fullArm?true:'forearm')??[]),headPenetration:(side,other=space,arm=true)=>headPenetration(other,space?.points(side,arm)??[]),settleFeet,palmFrame,palmContact,headSurface,torsoSurface,localHand,halfHeart,measure,idle,gesture,rotate,fingers,footContacts,resetFeet,capture,mixPose,head:()=>head?.getWorldPosition(v())??null,shoulder:side=>hand(side)?.shoulder??null,hips:()=>hip?.getWorldPosition(v())??null};
}
// Mood intensity is bounded and depends on several current dimensions, not affection.
export function expressionFor(state,activity=''){
 const rows=[...state?.mood??[],...state?.emotion??[],...state?.motivation??[]];
 const sum=re=>rows.reduce((n,r)=>n+(re.test((r.label??'')+' '+(r.text??''))?Math.max(0,Number(r.value)||0):0),0);
 if(/睡觉|打哈欠|揉眼睛/.test(activity)||sum(/疲倦|困倦|疲惫/)>45)return {relaxed:.46};
 if(sum(/生气|愤怒|恼怒/)>45)return {angry:.44};
 if(sum(/低落|悲伤|沮丧|难过/)>45)return {sad:.4};
 if(sum(/惊讶|惊喜|吃惊/)>50)return {surprised:.36};
 if(sum(/开心|高兴|愉快|喜悦/)>35||/一起拍照|挥手|双人舞/.test(activity))return {happy:.38};
 if(/拥抱|牵手|摸头|依靠肩膀/.test(activity))return {happy:.20,relaxed:.18};
 if(sum(/困惑|疑惑/)>35)return {relaxed:.22};
 return {relaxed:.07};
}
