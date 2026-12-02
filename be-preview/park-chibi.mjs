import * as T from './park-vendor/three.module.js';
import {GLTFLoader} from './park-vendor/GLTFLoader.js';

const HEIGHT=1.70;
const HEAD_SCALE=.74;
const PALETTE={
  'Park_Hair':['hairColor','#276d73'],
  'Park_Shirt':['topColor','#61b2c0'],
  'Park_Shorts':['bottomColor','#315655'],
};

export async function loadChibiAsset(url=new URL('./park-assets/qq-cartoon-park.glb.gz',import.meta.url)){
  const response=await fetch(url);
  if(!response.ok||!response.body)throw new Error('Could not load park character');
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const {scene}=await new GLTFLoader().parseAsync(bytes,'');
  return scene;
}

function cloneRig(source){
  const model=source.clone(true);
  const originals=[],copies=[];
  source.traverse(node=>originals.push(node));
  model.traverse(node=>copies.push(node));
  const nodes=new Map(originals.map((node,i)=>[node,copies[i]]));
  const skeletons=new Map();
  for(const original of originals){
    if(!original.isSkinnedMesh)continue;
    const clone=nodes.get(original);
    if(!skeletons.has(original.skeleton)){
      const skeleton=original.skeleton.clone();
      skeleton.bones=original.skeleton.bones.map(bone=>nodes.get(bone));
      skeletons.set(original.skeleton,skeleton);
    }
    clone.bind(skeletons.get(original.skeleton),original.bindMatrix);
    clone.frustumCulled=false;
    clone.material=original.material.clone();
  }
  return model;
}

function partName(node){return node.name.replaceAll(' ','_')}

export function attachChibi(person,source,{companion=false,walkClip}={}){
  const model=cloneRig(source);
  model.updateMatrixWorld(true);
  const bones=new Map(),parts=new Map();
  model.traverse(node=>{
    if(node.isBone)bones.set(partName(node),node);
    if(node.isSkinnedMesh)parts.set(partName(node),node);
  });
  const requireBone=name=>{
    const bone=bones.get(name)||bones.get(name.replaceAll('.',''));
    if(!bone)throw new Error('Missing chibi joint '+name);
    return bone;
  };
  const bind=(bone,joint)=>{
    const boneSpace=bone.getWorldQuaternion(new T.Quaternion());
    return {bone,joint,rest:bone.quaternion.clone(),boneSpace,inverse:boneSpace.clone().invert()};
  };
  const head=requireBone('head'),neck=requireBone('neck');
  const neckRest=neck.quaternion.clone();
  const chest=requireBone('chest');
  const chestRest=chest.position.clone();
  const chestUp=new T.Vector3(0,1,0).applyQuaternion(chest.parent.getWorldQuaternion(new T.Quaternion()).invert());
  const restHead=head.getWorldPosition(new T.Vector3());
  const eye=new T.Group();
  eye.position.copy(head.worldToLocal(restHead.add(new T.Vector3(0,.39,.31))));
  head.add(eye);
  const bindings=[bind(head,person.head),bind(chest,person.hips)];
  const tracks=Object.entries(walkClip?.tracks??{}).map(([name,keys])=>{
    const bone=requireBone(name);
    return {name,bone,rest:bone.quaternion.clone(),keys};
  });
  const handAnchors=[],armBones=[];
  for(const [i,side] of ['R','L'].entries()){
    for(const [name,joint] of [
      ['thigh',person.legs[i]],['shin',person.knees[i]],
      ['upper_arm',person.arms[i]],['forearm',person.elbows[i]],
    ])bindings.push(bind(requireBone(name+'.'+side),joint));
    const upper=requireBone('upper_arm.'+side),lower=requireBone('forearm.'+side),wrist=requireBone('hand.'+side);
    const hand=new T.Group();
    hand.position.y=.085;
    wrist.add(hand);
    handAnchors.push(hand);
    const fingers=['thumb','index','middle','ring','pinky'].map(name=>
      ['01','02','03'].map(segment=>requireBone(name+'.'+segment+'.'+side)));
    const fingerRest=fingers.map(chain=>chain.map(bone=>bone.quaternion.clone()));
    armBones.push({upper,lower,wrist,rest:wrist.quaternion.clone(),hand,fingers,fingerRest});
  }
  const bounds=new T.Box3().setFromObject(model,true);
  const scale=HEIGHT/(bounds.max.y-bounds.min.y);
  const floor=-bounds.min.y*scale;
  // Keep the original model scale and ground level when resizing the head.
  head.scale.multiplyScalar(HEAD_SCALE);
  const recolorable=[];
  if(companion){
    for(const [name,[key,base]] of Object.entries(PALETTE)){
      const mesh=parts.get(name);
      const sourceColor=mesh?.geometry.getAttribute('color');
      if(!sourceColor)continue;
      const original=mesh.geometry;
      const geometry=new T.BufferGeometry();
      geometry.setIndex(original.index);
      for(const [attr,value] of Object.entries(original.attributes))geometry.setAttribute(attr,value);
      geometry.groups=original.groups;
      geometry.boundingBox=original.boundingBox;
      geometry.boundingSphere=original.boundingSphere;
      const color=new T.BufferAttribute(new Uint8Array(sourceColor.count*4),4,true);
      geometry.setAttribute('color',color);
      mesh.geometry=geometry;
      const reference=new T.Color(base);
      const luma=rgb=>rgb.r*.2126+rgb.g*.7152+rgb.b*.0722;
      const referenceLuma=luma(reference);
      const shade=new Float32Array(sourceColor.count);
      for(let i=0;i<shade.length;i++)shade[i]=sourceColor.getX(i)*.2126+sourceColor.getY(i)*.7152+sourceColor.getZ(i)*.0722;
      recolorable.push({key,color,geometry,shade,referenceLuma});
    }
  }
  const desired=new T.Color();
  function setLook(look){
    const skin=parts.get('Park_Skin');
    if(skin)skin.material.color.set(look.skin);
    for(const {key,color,shade,referenceLuma} of recolorable){
      desired.set(look[key]);
      for(let i=0;i<shade.length;i++){
        const light=shade[i];
        const intensity=Math.min(1.48,light/referenceLuma);
        const sheen=T.MathUtils.smoothstep(light,referenceLuma*1.25,.74)*.62;
        color.setXYZW(i,
          Math.min(1,desired.r*intensity*(1-sheen)+sheen),
          Math.min(1,desired.g*intensity*(1-sheen)+sheen),
          Math.min(1,desired.b*intensity*(1-sheen)+sheen),1);
      }
      color.needsUpdate=true;
    }
  }
  const originalHands=person.hands;
  const originalMaterials=new Map();
  person.g.traverse(node=>{
    if(!node.isMesh)return;
    for(const material of [].concat(node.material)){
      if(!originalMaterials.has(material))originalMaterials.set(material,material.visible);
      material.visible=false;
    }
  });
  person.hands=handAnchors;
  person.g.add(model);
  model.scale.setScalar(scale);
  setLook(person.look);

  const q=new T.Quaternion(),next=new T.Quaternion();
  function update(){
    model.position.y=floor+(person.hips.position.y-.63)*.68;
    chest.position.copy(chestRest).addScaledVector(chestUp,(person.hugBreath??0)/scale);
    neck.quaternion.copy(neckRest);
    for(const {wrist,rest} of armBones)wrist.quaternion.copy(rest);
    for(const {bone,rest} of tracks)bone.quaternion.copy(rest);
    for(const {bone,joint,rest,boneSpace,inverse} of bindings){
      q.copy(inverse).multiply(joint.quaternion).multiply(boneSpace);
      bone.quaternion.copy(rest).multiply(q);
    }
    const walking=person.gaitActive?person.gaitWeight??0:0;
    if(!walking||!tracks.length)return;
    const normalized=(person.gaitTime%walkClip.duration)/walkClip.duration;
    for(const {name,bone,rest,keys} of tracks){
      if((person.gaitHand===-1&&name.endsWith('.R')||person.gaitHand===1&&name.endsWith('.L'))&&
         (name.startsWith('upper_arm')||name.startsWith('forearm')||name.startsWith('hand')))continue;
      const frame=normalized*(keys.length-1);
      const i=Math.floor(frame);
      q.fromArray(keys[i]).slerp(next.fromArray(keys[i+1]??keys[0]),frame-i);
      next.copy(rest).multiply(q);
      bone.quaternion.slerp(next,walking);
    }
  }
  const shoulder=new T.Vector3(),elbow=new T.Vector3(),wristPoint=new T.Vector3();
  const line=new T.Vector3(),pole=new T.Vector3(),elbowAim=new T.Vector3(),wristAim=new T.Vector3();
  const currentDirection=new T.Vector3(),wantedDirection=new T.Vector3();
  const world=new T.Quaternion(),delta=new T.Quaternion(),parentInverse=new T.Quaternion();
  const startRotation=new T.Quaternion();
  function aimBone(bone,from,to,goal,amount){
    currentDirection.subVectors(to,from).normalize();
    wantedDirection.subVectors(goal,from).normalize();
    delta.setFromUnitVectors(currentDirection,wantedDirection);
    bone.getWorldQuaternion(world);
    bone.parent.getWorldQuaternion(parentInverse).invert();
    startRotation.copy(bone.quaternion);
    world.premultiply(delta).premultiply(parentInverse);
    bone.quaternion.slerpQuaternions(startRotation,world,amount);
  }
  const fingertip=new T.Vector3(),fingertipAim=new T.Vector3();
  function reachArm(index,target,elbowHint,fingers,amount,extension=.984){
    const {upper,lower,wrist,hand}=armBones[index];
    upper.getWorldPosition(shoulder);
    lower.getWorldPosition(elbow);
    wrist.getWorldPosition(wristPoint);
    const a=elbow.distanceTo(shoulder),b=wristPoint.distanceTo(elbow);
    line.subVectors(target,shoulder);
    if(line.lengthSq()<1e-6)return;
    const distance=T.MathUtils.clamp(line.length(),Math.abs(a-b)+.012,(a+b)*extension);
    line.normalize();
    wristAim.copy(shoulder).addScaledVector(line,distance);
    pole.subVectors(elbowHint,shoulder);
    pole.addScaledVector(line,-pole.dot(line));
    if(pole.lengthSq()<1e-6){
      pole.set(0,1,0).addScaledVector(line,-line.y);
      if(pole.lengthSq()<1e-6)pole.set(1,0,0).addScaledVector(line,-line.x);
    }
    pole.normalize();
    const along=(a*a+distance*distance-b*b)/(2*distance);
    const height=Math.sqrt(Math.max(0,a*a-along*along));
    elbowAim.copy(shoulder).addScaledVector(line,along).addScaledVector(pole,height);
    aimBone(upper,shoulder,elbow,elbowAim,amount);
    lower.getWorldPosition(elbow);
    wrist.getWorldPosition(wristPoint);
    aimBone(lower,elbow,wristPoint,wristAim,amount);
    if(!fingers)return;
    wrist.getWorldPosition(wristPoint);
    hand.getWorldPosition(fingertip);
    fingertipAim.subVectors(fingers,target).add(wristPoint);
    aimBone(wrist,wristPoint,fingertip,fingertipAim,amount*.75);
  }
  const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1);
  const handAxis=new T.Vector3(),armAxis=new T.Vector3();
  function orientWrist(index,desired,amount,limit=1.18){
    const {lower,wrist}=armBones[index];
    wrist.getWorldPosition(wristPoint);
    lower.getWorldPosition(elbow);
    armAxis.subVectors(wristPoint,elbow).normalize();
    handAxis.set(0,1,0).applyQuaternion(desired);
    const angle=armAxis.angleTo(handAxis);
    world.copy(desired);
    if(angle>limit){
      delta.setFromUnitVectors(handAxis,armAxis);
      q.identity().slerp(delta,1-limit/angle);
      world.premultiply(q);
    }
    wrist.parent.getWorldQuaternion(parentInverse).invert();
    wrist.quaternion.slerp(world.premultiply(parentInverse),amount);
  }
  function poseFingers(index,pose,amount){
    const {fingers,fingerRest}=armBones[index];
    fingers.forEach((chain,i)=>chain.forEach((bone,j)=>{
      bone.quaternion.copy(fingerRest[i][j]);
      if(!pose)return;
      bone.quaternion.multiply(q.setFromAxisAngle(axisX,pose[i][j]*amount));
      if(j===0)bone.quaternion.multiply(q.setFromAxisAngle(axisZ,(pose[i][3]??0)*amount));
    }));
  }
  function lookNeck(pitch,yaw){
    neck.quaternion.copy(neckRest).multiply(q.setFromAxisAngle(axisX,pitch))
      .multiply(q.setFromAxisAngle(axisY,yaw));
  }

  update();
  return {model,eye,update,setLook,reachArm,armBones,orientWrist,poseFingers,lookNeck,dispose(){
    model.removeFromParent();
    person.hands=originalHands;
    for(const [material,visible] of originalMaterials)material.visible=visible;
    for(const mesh of parts.values())mesh.material.dispose();
    for(const {geometry} of recolorable)geometry.dispose();
    const skeletons=new Set();
    model.traverse(node=>{if(node.isSkinnedMesh)skeletons.add(node.skeleton)});
    for(const skeleton of skeletons)skeleton.dispose();
  }};
}
