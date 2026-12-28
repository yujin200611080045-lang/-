import {resizeAvatarTextures,protectFaceAtlas} from './avatar-texture-budget.mjs';
import {markHome} from './startup-diagnostics.mjs?v=3';
import {avatarDiagnostic,stripDiagnosticMorphs} from './avatar-diagnostic-policy.mjs?v=1';
import {shareIdenticalImageSources} from './avatar-identical-images.mjs?v=1';
import {compactIndexedMorphs} from './avatar-index-compact.mjs?v=1';
import {pruneZeroNormalMorphs} from './avatar-zero-normal-morph.mjs?v=1';
import {collectAvatarNodes} from './avatar-node-dependencies.mjs?v=1';
import {verifyMochiFile} from './verified-model-file.mjs?v=1';
import {createSourcePool} from './source-pool.mjs?v=1';
import {avatarGeometryPolicy} from './avatar-geometry-policy.mjs?v=1';
import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import {normalizeSkinMaterials} from './skin-material.mjs';
import {createFaceController} from './face-texture.mjs?v=6';
import {actorWalkSpeed,gaitAdvance,gaitStride} from './locomotion.mjs?v=3';
import {seatedRig,activityArms} from './activity-pose.mjs';
import {createMotionRig,expressionFor,ease} from './motion-rig.mjs?v=10';
import {propPose} from './hand-props.mjs';
import * as T from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {fitLocalMuffler} from './local-muffler.mjs?v=4';
import {fitLocalHair} from './local-hair.mjs?v=12';
import {fitLocalPig} from './local-outfit.mjs?v=2';
import {fitLocalSailor} from './local-sailor.mjs?v=5';

// Exact evaluated local model. Never fetch or bundle the author's model file.
export {MOCHI_SHA256} from './verified-model-file.mjs?v=1';
export function readLocalVrm(bytes){
 const v=new DataView(bytes);
 if(bytes.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.byteLength||v.getUint32(16,true)!==0x4e4f534a)throw Error('需要完整的 VRM 1.0 文件');
 const size=v.getUint32(12,true);if(size>bytes.byteLength-20)throw Error('VRM 文件损坏');
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)));
 const vrm=json.extensions?.VRMC_vrm;
 if(vrm?.specVersion!=='1.0'||!vrm.humanoid?.humanBones)throw Error('需要 VRM 1.0 人形模型');
 if([...json.buffers??[],...json.images??[]].some(x=>x.uri!==undefined))throw Error('仅支持内嵌贴图的本地 VRM，不加载外部资源');
 return {json,vrm};
}
function disposeScene(scene,sharedTextures=false,sourceGeometry=null){
 if(!scene)return;
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 scene.traverse(n=>{if(n.isMesh){geometries.add(n.geometry);for(const m of [].concat(n.material??[])){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}}if(n.isSkinnedMesh)skeletons.add(n.skeleton)});
 const failures=[],images=new Set();const attempt=fn=>{try{fn()}catch(e){failures.push(e)}};
 for(const s of skeletons)attempt(()=>s.dispose());
 for(const g of geometries)if(!sourceGeometry?.has(g))attempt(()=>g.dispose());
 for(const m of materials)attempt(()=>m.dispose());
 if(!sharedTextures){
  for(const t of textures){for(const im of [].concat(t.source?.data??[]))if(typeof im?.close==='function')images.add(im);attempt(()=>t.dispose())}
  for(const im of images)attempt(()=>im.close());
 }
 attempt(()=>scene.removeFromParent());
 if(failures.length)console.warn('麻薯模型资源清理异常（已继续释放）',failures);
}
let motionPromise;
function getMotion(){return motionPromise??=fetch(new URL('./mochi-motion-v1.json?v=1',import.meta.url),{redirect:'error',credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('动作文件加载失败');return r.json()}).catch(e=>{motionPromise=null;throw e})}
async function decodeSource(file,textureBudget){
 if(!file||file.size>32*1024*1024)throw Error('请选择不超过 32 MB 的麻薯 VRM 文件');
 // The file never enters FormData, save data, CacheStorage or a network request.
 const bytes=await file.arrayBuffer();
 const blobUrls=new Set(),manager=new T.LoadingManager();
 manager.setURLModifier(url=>{
  if(!url.startsWith('blob:'))throw Error('本地模型禁止请求外部资源');
  blobUrls.add(url);return url;
 });
 let scene,vrm,motion,nodes;
 markHome('avatar-decode-begin',{bytes:file.size});
 try{
  ({vrm}=readLocalVrm(bytes));
  motion=await getMotion();
  const gltf=await shareIdenticalImageSources(new GLTFLoader(manager),bytes,count=>markHome('avatar-identical-images',{resource:'body',count})).parseAsync(bytes,'');scene=gltf.scene;
  // Inspect exact decoded values before cloning or the first GPU upload.
  markHome('avatar-zero-normal-prune',pruneZeroNormalMorphs(scene));
  markHome('avatar-index-compact',compactIndexedMorphs(scene,(array,itemSize,normalized)=>new T.BufferAttribute(array,itemSize,normalized)));
  nodes=await collectAvatarNodes(gltf.parser,vrm);
  if(textureBudget)markHome('avatar-texture-budget',{resource:'body',...await resizeAvatarTextures(scene,{max:1024,protect:protectFaceAtlas})});
  markHome('avatar-decode-ready',{nodes:nodes.size});
 }catch(error){if(scene)disposeScene(scene);throw error}finally{
  // Release the temporary input buffer and all observed decoder URLs. This is
  // best-effort cleanup, not guaranteed secure deletion of browser memory.
  new Uint8Array(bytes).fill(0);
  for(const url of blobUrls)URL.revokeObjectURL(url);
 }
 return {scene,nodes,vrm,motion};
}
const localSources=createSourcePool(source=>disposeScene(source.scene));
// Mutable geometry retains independent wrappers. Face vertex edits also need private arrays.
function cloneAvatarGeometry(source,mutableFace){
 const g=new T.BufferGeometry();
 g.name=source.name;g.morphTargetsRelative=source.morphTargetsRelative;
 const copy=a=>{
  if(a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute)return a.clone();
  const b=new T.BufferAttribute(a.array,a.itemSize,a.normalized);
  b.name=a.name;b.setUsage(a.usage);b.gpuType=a.gpuType;return b;
 };
 if(source.index)g.setIndex(copy(source.index));
 for(const [key,a] of Object.entries(source.attributes))g.setAttribute(key,mutableFace&&key==='position'?a.clone():copy(a));
 for(const [key,list] of Object.entries(source.morphAttributes))g.morphAttributes[key]=list.map(a=>mutableFace&&key==='position'?a.clone():copy(a));
 for(const group of source.groups)g.addGroup(group.start,group.count,group.materialIndex);
 g.setDrawRange(source.drawRange.start,source.drawRange.count);
 g.boundingBox=source.boundingBox?.clone()??null;g.boundingSphere=source.boundingSphere?.clone()??null;g.userData={...source.userData};
 return g;
}
function checkAvatarRequest(cancelled){if(cancelled?.())throw new DOMException('Avatar load cancelled','AbortError')}
async function acquireSource(file,textureBudget,cancelled){
 checkAvatarRequest(cancelled);
 const key=await verifyMochiFile(file);
 checkAvatarRequest(cancelled);
 const lease=await localSources.acquire(key+':'+(textureBudget?'compact':'original'),()=>modelDecodeQueue.run(()=>decodeSource(file,textureBudget),{priority:10}));
 if(cancelled?.()){lease.release();checkAvatarRequest(cancelled)}
 const source=lease.value;
 let clone;const map=new Map(),materials=new Map(),geometry=new Map(),skeletons=new Set();
 const {privateGeometry,mutableFace,sourceGeometry}=avatarGeometryPolicy(source.scene);
 try{
 clone=source.scene.clone(true);
 const from=[],to=[];source.scene.traverse(n=>from.push(n));clone.traverse(n=>to.push(n));
 from.forEach((n,i)=>map.set(n,to[i]));
 for(const n of from){const c=map.get(n);if(n.isMesh){
   // Immutable geometry is leased from the verified source. Body/face aliases
   // stay private even when another mesh using the same geometry is immutable.
   if(privateGeometry.has(n.geometry)){if(!geometry.has(n.geometry))geometry.set(n.geometry,cloneAvatarGeometry(n.geometry,mutableFace.has(n.geometry)));c.geometry=geometry.get(n.geometry)}else c.geometry=n.geometry;
   const own=m=>{if(!materials.has(m))materials.set(m,m.clone());return materials.get(m)};
   c.material=Array.isArray(n.material)?n.material.map(own):own(n.material);
   if(n.isSkinnedMesh){const skeleton=new T.Skeleton(n.skeleton.bones.map(b=>map.get(b)),n.skeleton.boneInverses.map(m=>m.clone()));skeletons.add(skeleton);c.bind(skeleton,n.bindMatrix.clone())}
  }}
 const nodes=new Map([...source.nodes].map(([id,node])=>[id,map.get(node)]));
 const sourceGeometries=new Map([...geometry].filter(([g])=>mutableFace.has(g)).map(([g,own])=>[own,g]));
 let released=false;return {scene:clone,nodes,vrm:source.vrm,motion:source.motion,sourceGeometries,release(){if(released)return;released=true;try{disposeScene(clone,true,sourceGeometry)}finally{nodes.clear();map.clear();materials.clear();geometry.clear();sourceGeometries.clear();skeletons.clear();lease.release()}}};
 }catch(e){// Dispose only allocations we actually own; unprocessed clone meshes may still alias the source.
  clone?.removeFromParent();try{for(const g of geometry.values())g.dispose();for(const m of materials.values())m.dispose();for(const skeleton of skeletons)skeleton.dispose()}finally{lease.release()}throw e}
}
export async function loadLocalMochi(file,{diagnosticMode='',textureBudget=false,cancelled}={}){
 if(!file||file.size>32*1024*1024)throw Error('请选择不超过 32 MB 的麻薯 VRM 文件');
 const {scene,nodes,vrm,motion,sourceGeometries,release:releaseSource}=await acquireSource(file,textureBudget,cancelled);
 const policy=avatarDiagnostic(diagnosticMode);let stripped=null;
 // Restore original geometry references before releasing the source lease.
 const originalGeometries=new Map();
 const release=()=>{if(stripped){for(const [n,g] of originalGeometries)n.geometry=g;stripped.dispose();originalGeometries.clear();stripped=null}releaseSource()};
 try{
  if(!policy.morph){scene.traverse(n=>{if(n.geometry)originalGeometries.set(n,n.geometry)});stripped=stripDiagnosticMorphs(scene);markHome('avatar-morph-stripped',{geometries:stripped.count})}
  normalizeSkinMaterials(scene);
  const bones=new Map(),rest=new Map(),expr=new Map();
  for(const [name,{node}] of Object.entries(vrm.humanoid.humanBones)){
   const bone=nodes.get(node);
   if(!bone?.isBone)throw Error('缺少骨骼 '+name);
   bones.set(name,bone);rest.set(name,bone.quaternion.clone());
  }
  for(const [name,expression] of Object.entries(vrm.expressions?.preset??{})){
   const binds=[];
   for(const bind of expression.morphTargetBinds??[]){
    const node=nodes.get(bind.node);
    if(!node)continue;node.traverse(n=>{if(n.isMesh&&n.morphTargetInfluences&&bind.index<n.morphTargetInfluences.length)binds.push({mesh:n,index:bind.index,weight:bind.weight})});
   }
   expr.set(name,binds);
  }
  // Pose bounds change during playback; keep this one small character visible.
  scene.traverse(n=>{if(n.isSkinnedMesh)n.frustumCulled=false});
  const hip=bones.get('hips'),hipRest=hip.position.clone();
  const group=new T.Group();group.add(scene);scene.userData.beAvatarResource='body';
  // Source model is already metre-scaled. Do not stretch the body to the original avatar height.
  const height=1.063,radius=.24;
  const r=new T.Quaternion(),a=new T.Quaternion(),b=new T.Quaternion();
  const zero=[0,0,0,1],p2=new T.Vector3();
  let current='idle',target='idle',clock=0,oldClock=0,blend=1,mood={},moodTarget={},expressionTime=0,gestureClock=0;
  function frames(name,t){const c=motion.clips[name],n=c.samples.length-1;const f=((t%c.duration+c.duration)%c.duration)/c.duration*n,i=Math.floor(f);return [c.samples[i],c.samples[i+1]??c.samples[n],f-i]}
  function delta(pair,name,out){return out.fromArray(pair[0].rotations[name]??zero).slerp(r.fromArray(pair[1].rotations[name]??zero),pair[2])}
  function translation(pair,out){return out.fromArray(pair[0].hipsLocalTranslationDelta).lerp(p2.fromArray(pair[1].hipsLocalTranslationDelta),pair[2])}
  const old=new T.Vector3(),next=new T.Vector3();
  const expressionWeight=(pair,name)=>T.MathUtils.lerp(pair[0].expressions[name]??0,pair[1].expressions[name]??0,pair[2]);
  let idleTime=0,shiftAt=15+Math.random()*15,gestureAt=45+Math.random()*45,idleAction=null,lastIdle='';
  let released=false,outfit=null,fitting=false,outfitRequest=0;
  let hairRequest=0,hairColor="#ffffff",hairParts={};const hairs=new Map();
  function updateHairParts(style,asset){return asset.setParts(Object.fromEntries(Object.entries(hairParts).map(([part,choice])=>[part,{...choice,enabled:choice.enabled!==false&&(!choice.style||choice.style===style)}])))}
  function showHair(visible){for(const asset of hairs.values())asset.setVisible(visible)}
  async function wearHair(file,style='platinum'){
   if(released)throw Error("请先加载麻薯");
   const id=++hairRequest;const existing=new Set(group.children);const head=bones.get('head'),headChildren=new Set(head.children);const candidate=await fitLocalHair(file,group,head,style,{textureBudget});for(const n of group.children)if(!existing.has(n))n.userData.beAvatarResource='hair';for(const n of head.children)if(!headChildren.has(n))n.userData.beAvatarResource='hair';
   if(released||id!==hairRequest){candidate.dispose();return false}
   hairs.get(style)?.dispose();hairs.set(style,candidate);candidate.setColor(hairColor);try{await updateHairParts(style,candidate)}catch(e){if(hairs.get(style)===candidate)hairs.delete(style);candidate.dispose();throw e}if(released||id!==hairRequest){if(hairs.get(style)===candidate){hairs.delete(style);candidate.dispose()}return false}candidate.setVisible(!outfit?.hideHair);return true;
  }
  function removeHair(style){hairRequest++;if(style!==undefined){hairs.get(style)?.dispose();hairs.delete(style);return}for(const asset of hairs.values())asset.dispose();hairs.clear()}
  function tintHair(color){hairColor=color;for(const asset of hairs.values())asset.setColor(color)}
  function setHairParts(value){hairParts=value;return Promise.all([...hairs].map(([style,asset])=>updateHairParts(style,asset)))}
  const mufflers=new Map();let mufflerLook={},mufflerKind='base';
  function setMufflerLook(value,kind='base'){mufflerLook=value;mufflerKind=kind;for(const [k,asset] of mufflers){asset.setLook(value);asset.setVisible(Boolean(value.mochiMuffler)&&k===kind)}}
  async function wearMuffler(file,kind){if(released)return false;const existing=new Set(group.children),chest=bones.get('upperChest')||bones.get('chest'),chestChildren=new Set(chest.children);const asset=await fitLocalMuffler(file,group,chest,kind);for(const n of group.children)if(!existing.has(n))n.userData.beAvatarResource='muffler';for(const n of chest.children)if(!chestChildren.has(n))n.userData.beAvatarResource='muffler';if(released){asset.dispose();return false}mufflers.get(kind)?.dispose();mufflers.set(kind,asset);setMufflerLook(mufflerLook,mufflerKind);return true}
  function removeMufflers(){for(const asset of mufflers.values())asset.dispose();mufflers.clear()}
  function customizeAppearance(value){
   scene.traverse(n=>{if(!n.isMesh)return;for(const m of [].concat(n.material??[])){
    if(/_SKIN/.test(m.name)||/Onepiece_00_CLOTH/.test(m.name)&&(!value.mochiClothColor||value.mochiClothColor.toLowerCase()==='#ffffff'))m.color.set(value.mochiSkin);
    else if(/EyeIris/.test(m.name))m.color.set(value.mochiFace?.left?.style!=='original'&&value.mochiFace?.left?.style||value.mochiFace?.right?.style!=='original'&&value.mochiFace?.right?.style?'#ffffff':value.mochiIris);
    else if(/_CLOTH/.test(m.name))m.color.set(value.mochiClothColor);
   }});if(policy.face)faceController.apply(value.mochiFace);
  }
  async function wear(file){
   if(released)throw Error('请先载入麻薯');
   if(outfit)return true;
   if(fitting)throw Error('衣服正在加载，请稍候');
   const id=++outfitRequest;fitting=true;
   try{
    const existing=new Set(group.children);const candidate=await fitLocalPig(file,group);for(const n of group.children)if(!existing.has(n))n.userData.beAvatarResource='clothes';
    if(released||id!==outfitRequest){candidate.dispose();return false}
    outfit=candidate;outfit.hideHair=true;showHair(false);return true;
   }finally{fitting=false}
  }
  async function wearSailor(file,parts={},color='white'){
   if(released||fitting)throw Error("服装正在加载或角色已卸载");
   undress();const id=++outfitRequest;fitting=true;
   try{const existing=new Set(group.children);const candidate=await fitLocalSailor(file,group);for(const n of group.children)if(!existing.has(n))n.userData.beAvatarResource='clothes';if(released||id!==outfitRequest){candidate.dispose();return false}try{candidate.setParts(parts);candidate.setColor(color)}catch(e){candidate.dispose();throw e}outfit=candidate;showHair(true);return true}finally{fitting=false}
  }
  function setSailorParts(parts){outfit?.setParts?.(parts)}
  function setSailorColor(color){outfit?.setColor?.(color)}
  function undress(){outfitRequest++;outfit?.dispose();outfit=null;showHair(true)}
  const poseRest=new Map([...bones].map(([n,b])=>[b,rest.get(n)])),seatRig={hip,legs:[['leftUpperLeg','leftLowerLeg','leftFoot'],['rightUpperLeg','rightLowerLeg','rightFoot']].map(names=>names.map(n=>bones.get(n)))};
  const motionRig=createMotionRig(group,bones,rest);
  const faceController=createFaceController(scene,{sourceGeometries});let facePreview='auto',reaction=0,reactionWeight=0,walkLook=0;
  function tick(dt,moving,distance=0,options={}){
   if(released)return;
   for(const asset of hairs.values())asset.tick(dt,moving);mufflers.get(mufflerKind)?.tick(dt,moving);
   const mode=moving?'walk':'idle';
   if(mode!==target){current=target;oldClock=clock;target=mode;clock=moving?motion.clips.walk.duration*(options.gaitPhase??0):0;blend=0}
   const running=options.running&&moving;
   clock+=moving?gaitAdvance(dt,distance,motion.clips.walk.duration,running)/(options.gaitStrideScale??1):0;
   if(current==='walk')oldClock+=dt;blend=Math.min(1,blend+dt/.25);
   const A=frames(current,oldClock),B=frames(target,clock),mix=ease(blend);
   for(const [name,bone] of bones)bone.quaternion.copy(rest.get(name)).multiply(delta(A,name,a).slerp(delta(B,name,b),mix));
   const offset=translation(A,old).lerp(translation(B,next),mix);
   if(options.onStairs)offset.y*=.16;
   hip.position.copy(hipRest).add(offset);
   if(running){motionRig.rotate('spine',.1,0,0);motionRig.rotate('leftUpperArm',-.12,0,0);motionRig.rotate('rightUpperArm',-.12,0,0)}
   gestureClock+=dt;
   const free=!moving&&!options.activity&&!options.gesture&&!options.poseLocked;
   if(!free){idleTime=0;idleAction=null;shiftAt=15+Math.random()*15;gestureAt=45+Math.random()*45}
   else{
    idleTime+=dt;
    motionRig.rotate('spine',Math.sin(gestureClock*1.5)*.003,0,0);
    if(!idleAction&&idleTime>=gestureAt){
     const tired=expressionFor(options.state).relaxed>.4;
     const choices=(tired?['打哈欠','揉眼睛','伸懒腰']:['伸懒腰','整理头发']).filter(n=>n!==lastIdle);
     lastIdle=choices[Math.floor(Math.random()*choices.length)];
     idleAction={name:lastIdle,t:0,duration:3.2};gestureAt=idleTime+45+Math.random()*45;
    }else if(!idleAction&&idleTime>=shiftAt){idleAction={name:'shift',t:0,duration:3};shiftAt=idleTime+15+Math.random()*15}
    if(idleAction){const s=idleAction;s.t+=dt;const w=ease(Math.min(s.t/.8,(s.duration-s.t)/.8));
     if(s.name==='shift')motionRig.rotate('spine',0,0,.025*w);
     else if(s.name==='整理头发')motionRig.localHand('right',-.22,.89,.12,w*.55);
     else motionRig.gesture(s.name,s.t,w*.65);
     if(s.t>=s.duration)idleAction=null;
    }
   }
   if(options.ground&&!options.activity&&!options.gesture)motionRig.footContacts({moving,clock,ground:options.ground,weight:options.running?.30:.62,dt,gaitWeight:moving?mix:0,stride:moving?gaitStride(distance/Math.max(dt,.001),running)*(options.gaitStrideScale??1):0,cycle:clock/motion.clips.walk.duration,run:running});else motionRig.resetFeet();
   const look=options.walkGaze&&moving?group.worldToLocal(options.walkGaze.clone()):null;const wanted=look?T.MathUtils.clamp(Math.atan2(look.x,look.z),-.34,.34):0;walkLook=T.MathUtils.lerp(walkLook,wanted,Math.min(1,dt*3));if(moving)motionRig.rotate('head',0,walkLook,0);
   reactionWeight=T.MathUtils.lerp(reactionWeight,reaction,dt===0?1:Math.min(1,dt*5));
   const blinkPhase=gestureClock%5.3;const naturalBlink=Math.max(0,1-Math.abs(blinkPhase-4.9)/.12);
   expressionTime+=dt;
   if(expressionTime>.18){expressionTime=0;moodTarget=expressionFor(options.state,options.activity??options.gesture??'')}
   for(const key of Object.keys({...mood,...moodTarget}))mood[key]=T.MathUtils.lerp(mood[key]??0,moodTarget[key]??0,Math.min(1,dt*2.7));
   faceController.clearMorph();for(const [name,binds] of expr)for(const x of binds)x.mesh.morphTargetInfluences[x.index]=0;
   for(const [name,binds] of expr){const previewMap={happy:{happy:.86},laugh:{happy:.95,aa:.35},shy:{happy:.32,sad:.16},angry:{angry:.86},sad:{sad:.83},sleepy:{relaxed:.7,blink:.55},surprised:{surprised:.88,oh:.32},blank:{relaxed:.65},blink:{blink:1},talk:{aa:.5+.42*Math.sin(gestureClock*8)},neutral:{}};const natural=(name==='blink'?naturalBlink:T.MathUtils.lerp(expressionWeight(A,name),expressionWeight(B,name),mix))+(mood[name]??0)+(name==='aa'&&options.gesture==='聊天'?.08*(1+Math.sin(gestureClock*8)):0);const weight=T.MathUtils.clamp(facePreview==='auto'?natural:(previewMap[facePreview]?.[name]??0)+(name==='blink'&&facePreview!=='blink'?naturalBlink:0),0,1);const reacted=T.MathUtils.lerp(weight,name==='happy'?.82:name==='relaxed'?.48:name==='blink'?.40:weight,reactionWeight);for(const x of binds)x.mesh.morphTargetInfluences[x.index]+=reacted*x.weight}
   const blink=facePreview==='blink'?1:Math.max(naturalBlink,.40*reactionWeight);faceController.morph({blink,speaking:facePreview==='talk'||options.gesture==='聊天'});
  }
  tick(0,false);
  return {group,height,radius,speed:actorWalkSpeed,tick,rig:motionRig,prop(name,t,weight=1){return propPose(motionRig,group,name,t,weight)},gesture(name,t,weight=1){motionRig.gesture(name,t,weight)},arms(name,t){return activityArms(group,[['rightUpperArm','rightLowerArm','rightHand'],['leftUpperArm','leftLowerArm','leftHand']].map(row=>row.map(k=>bones.get(k))),name,t)},seat(weight=1,ground=false){return seatedRig(group,seatRig,poseRest,weight,ground)},wear,wearSailor,setSailorParts,setSailorColor,wearMuffler,setMufflerLook,removeMufflers,undress,wearHair,removeHair,tintHair,setHairParts,customizeAppearance,setFacePreview(value){facePreview=value},setPairReaction(value){reaction=Math.max(0,Math.min(1,value||0))},dispose(){if(released)return;released=true;faceController.dispose();removeHair();removeMufflers();undress();release();group.removeFromParent();bones.clear();rest.clear();expr.clear();group.clear()},info:{boneCount:bones.size,expressionCount:expr.size,author:'うさぎごや月支店',name:vrm.meta?.name??'麻薯素体'}};
 }catch(e){release();throw e}
}
