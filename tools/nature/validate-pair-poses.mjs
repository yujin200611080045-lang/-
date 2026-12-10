import {trialFormation,trialTime,soloTrials,trialWeight} from '../../be-preview/homestead/rehearsal.mjs';
import {pairSpacing} from '../../be-preview/homestead/pair-spacing.mjs';
import fs from 'node:fs';import * as T from '../../be-preview/park-vendor/three.module.js';import {createMotionRig} from '../../be-preview/homestead/motion-rig.mjs';import {applyPairPose,auditPairSpace,headContactLimit} from '../../be-preview/homestead/pair-pose.mjs';import {photoPoses,pairSpec} from '../../be-preview/homestead/pair-catalog.mjs';
const file=fs.readFileSync(process.argv[2]);const j=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));const human=j.extensions.VRMC_vrm.humanoid.humanBones;const motion=JSON.parse(fs.readFileSync(new URL('../../be-preview/homestead/mochi-motion-v1.json',import.meta.url))).clips.idle.samples[0];
// Build the real source skinned meshes in Node (no textures, GPU or redistribution).
const binary=file.subarray(20+file.readUInt32LE(12)+8);
const attr=(i)=>{const a=j.accessors[i],b=j.bufferViews[a.bufferView],count={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType];return new T.BufferAttribute(new C(binary.buffer,binary.byteOffset+(b.byteOffset??0)+(a.byteOffset??0),a.count*count).slice(),count,a.normalized??false)};
function meshes(nodes){for(const [i,n] of j.nodes.entries()){if(n.mesh===undefined)continue;const skin=j.skins[n.skin],inv=attr(skin.inverseBindMatrices),skeleton=new T.Skeleton(skin.joints.map(k=>nodes[k]),skin.joints.map((_,i)=>new T.Matrix4().fromArray(inv.array,i*16)));
 for(const p of j.meshes[n.mesh].primitives){const name=j.materials[p.material].name;if(!/(?:Face|Body)_00_SKIN|Onepiece_00_CLOTH/i.test(name))continue;const g=new T.BufferGeometry();for(const [k,a] of Object.entries({position:'POSITION',skinIndex:'JOINTS_0',skinWeight:'WEIGHTS_0'}))g.setAttribute(k,attr(p.attributes[a]));g.setIndex(attr(p.indices));const mat=new T.MeshBasicMaterial();mat.name=name;const m=new T.SkinnedMesh(g,mat);nodes[i].add(m);m.bind(skeleton,new T.Matrix4())}
}}
function actor(x,z,yaw){const group=new T.Group(),nodes=j.nodes.map(n=>{const o=new T.Bone();if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);return o});j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));for(const n of j.scenes[j.scene??0].nodes)group.add(nodes[n]);meshes(nodes);group.position.set(x,0,z);group.rotation.y=yaw;group.updateMatrixWorld(true);const bones=new Map(Object.entries(human).map(([k,v])=>[k,nodes[v.node]]));const rest=new Map([...bones].map(([k,b])=>[k,b.quaternion.clone()]));const rig=createMotionRig(group,bones,rest);for(const [k,b] of bones){const rot=motion.rotations[k];if(rot)b.quaternion.multiply(new T.Quaternion().fromArray(rot))}group.updateMatrixWorld(true);return {group,rig:()=>rig,dimensions:()=>({height:1.063,radius:.24}),setGaze(){},bones,nodes}};
let failures=0;
for(const name of photoPoses){const spec=pairSpec(name),p=trialFormation({x:0,z:0,feet:0,yaw:0},[{height:1.063,headWidth:.382,torsoDepth:.15},{height:1.063,headWidth:.382,torsoDepth:.15}],{pose:name,heading:0,spacing:1},1.5),aa=p.map(p=>actor(p.x,p.z,p.yaw));const recipientBefore=aa[1].rig().capture(),floorBefore=aa[1].group.position.y;const e=applyPairPose(aa,spec,1.5,1);if(['hug','rear-hug','pat'].includes(spec.motion)){const audit=auditPairSpace(aa);if(audit.heads>(spec.motion==='pat'?.006:.022)||audit.head>.006)throw Error(name+' head collision '+JSON.stringify(audit));if(spec.motion==='pat'&&(aa[1].group.position.y!==floorBefore||[...recipientBefore].some(([k,q])=>!['head','neck'].includes(k)&&!q.equals(aa[1].rig().capture().get(k)))))throw Error('Pat recipient moved/crouched')}if(!Number.isFinite(e)||e>=.025)failures++;if(spec.motion==='rear-hug'){const [front,back]=aa.map(a=>a.rig());for(const side of ['left','right'])if(back.bodyPenetration(side,front.space,true)>.006)failures++;}console.log(name+': '+e.toFixed(3)+' m; mesh '+JSON.stringify(aa.map(a=>({vertices:a.rig().space?.vertices,samples:a.rig().space?.samples,own:['left','right'].map(side=>a.rig().headPenetration(side)),other:['left','right'].map(side=>a.rig().headPenetration(side,aa.find(x=>x!==a).rig().space)),body:['left','right'].map(side=>a.rig().bodyPenetration(side)),otherBody:['left','right'].map(side=>a.rig().bodyPenetration(side,aa.find(x=>x!==a).rig().space))}))))}
if(failures)throw Error(`${failures} pair contacts failed`);
console.log('7 actual VRM skeletal pose checks passed (25 mm contact limit). These checks are not a mesh-collision guarantee.');


import {applyPhotoPose} from '../../be-preview/homestead/photo-poses.mjs';
for(const name of photoPoses){const spec=pairSpec(name),t=spec.motion==='invite-hug'?1.8:1.25,c={pose:name,heading:0,spacing:1,paused:true};const ps=trialFormation({x:0,z:0,feet:0,yaw:0},[1.063,1.063],c,t);const aa=ps.map(p=>actor(p.x,p.z,p.yaw));if(spec.layout==='bed')for(const a of aa){a.group.rotation.x=Math.PI/2;a.group.position.y=.53;a.group.updateMatrixWorld(true)}const e=applyPairPose(aa,spec,t,1);if(!Number.isFinite(e)||e>=.09)throw Error('Rehearsal contact '+name+': '+e);if(trialTime(t,.4,c)!==t)throw Error('Pause drifts');}
for(const name of ['单手托脸','双手捧脸']){
 const a=actor(0,0,0);applyPhotoPose(a,null,name,0,1.5,1,{position:new T.Vector3(0,1,3)},'natural');
 for(const side of name==='双手捧脸'?['left','right']:['right']){
  const p=a.rig().palmFrame(side),jaw=a.rig().headSurface(side+'Jaw');
  if(p.normal.y<.30||p.palm.distanceTo(jaw)>.06||a.rig().headPenetration(side)>.003)throw Error('Jaw palm orientation/position '+name+' '+side);
 }
}
for(const name of soloTrials){const a=actor(0,0,0);applyPhotoPose(a,null,name,0,1,1,{position:new T.Vector3(0,1,3)},'camera');a.rig().gesture(name,1,1);if([...a.bones.values()].some(b=>!b.quaternion.toArray().every(Number.isFinite)))throw Error('Solo pose invalid '+name)}
console.log('7 rehearsal pair contacts and '+soloTrials.length+' actual-skeleton solo poses passed.');
// A rear embrace must put the cheek beside the other cheek, not merely
// satisfy an arm contact or a generic head-volume penetration threshold.
for(const heading of [0,Math.PI/2,Math.PI,-.73]){
 const name='背后拥抱',spec=pairSpec(name),points=trialFormation({x:0,z:0,feet:0,yaw:heading},[{height:1.063,headWidth:.382,torsoDepth:.15},{height:1.063,headWidth:.382,torsoDepth:.15}],{pose:name,heading,spacing:1},1.5);
 const aa=points.map(p=>actor(p.x,p.z,p.yaw)),[front,back]=aa.map(a=>a.rig());
 applyPairPose(aa,spec,1.5,1);
 const delta=aa[0].group.worldToLocal(back.headSurface('headCenter')).sub(aa[0].group.worldToLocal(front.headSurface('headCenter')));
 const cheek=front.space.sideSurface(1,-.065,.075).distanceTo(back.space.sideSurface(-1,-.065,.075));
 const audit=auditPairSpace(aa);
 if(delta.x<.24||Math.abs(delta.z)>.055||Math.abs(delta.y)>.06||cheek>.025||audit.heads>headContactLimit(spec.motion))throw Error('Rear cheek alignment '+JSON.stringify({heading,delta:delta.toArray(),cheek,audit}));
 if(['left','right'].some(side=>Math.max(front.bodyPenetration(side,back.space,true),back.bodyPenetration(side,front.space,true))>.006))throw Error('Rear embrace arm intersects partner torso');
 // Only the rear actor embraces; the recipient keeps hands low.
 const active=[back.armGeometry('left'),back.armGeometry('right')];
 if(active.some(g=>g.flex<.35||g.flex>2.15||g.wristBend>.55||g.elbow.y>g.shoulder.y+.005))throw Error('Rear embrace anatomical joint limit');
 const palms=['left','right'].map(side=>aa[0].group.worldToLocal(back.palmFrame(side).palm));
 if(palms[0].z<.05||palms[1].z>-.05||palms[0].y>.65||palms[1].y>.65)throw Error('Rear embrace lost separate lower-torso routes');
 for(const side of ['left','right']){const g=front.armGeometry(side);if(g.upper.y>-.70||g.wrist.y>g.elbow.y-.045||g.wristBend>.35||g.flex>.40)throw Error('Recipient arm is not relaxed and hanging');}
 console.log('Rear cheek contact '+heading.toFixed(2)+': '+cheek.toFixed(3)+' m; active arm wrist angles '+active.map(g=>(g.wristBend*180/Math.PI).toFixed(1)).join(', ')+'°');

}
// During approach and release the lateral head alignment must precede the
// closing of the torso gap; otherwise the heads can intersect transiently.
for(const t of [0,.15,.3,.45,.5,.6,.7,.75,.8,.9,1,1.05,1.1,1.2,1.35,3.2,3.3,3.4,3.5,3.6,3.75]){
 const pose='背后拥抱',spec=pairSpec(pose),p=trialFormation({x:0,z:0,feet:0,yaw:0},[1.063,1.063],{pose,heading:0,spacing:1},t),aa=p.map(p=>actor(p.x,p.z,p.yaw));
 applyPairPose(aa,spec,t,trialWeight(pose,t));const audit=auditPairSpace(aa);
 if(audit.heads>headContactLimit(spec.motion))throw Error('Rear transition head overlap '+JSON.stringify({t,audit}));
 for(const a of aa)for(const side of ['left','right']){
  const r=a.rig(),g=r.armGeometry(side),other=aa.find(p=>p!==a).rig();
  if(g.wristBend>.65||g.flex>2.20||r.bodyPenetration(side,other.space,true)>.009)throw Error('Rear transition arm joint/torso collision '+JSON.stringify({t,side,wrist:g.wristBend,flex:g.flex,depth:r.bodyPenetration(side,other.space,true)}));
 }
}
console.log('Rear embrace approach/release head, arm and wrist envelope checks passed.');
// Exercise the live arm solver over consecutive frames, with a fresh base
// animation pose each time, as in character-3d.tick. The cached route is safe to
// reuse only for this formation; repeated frames must not rescan the grid.
for(const name of ['面对面拥抱','背后拥抱','摸头']){
 const spec=pairSpec(name),points=trialFormation({x:0,z:0,feet:0,yaw:0},[{height:1.063,headWidth:.382,torsoDepth:.15},{height:1.063,headWidth:.382,torsoDepth:.15}],{pose:name,heading:0,spacing:1},1.5);
 const aa=points.map(p=>actor(p.x,p.z,p.yaw)),base=aa.map(a=>a.rig().capture());
 applyPairPose(aa,spec,1.5,1);
 const routes=aa.flatMap(a=>Object.values(a.rig().poseCache));
 if(!routes.length)throw Error('Missing cached arm route '+name);
 let worst=0;
 for(let frame=0;frame<30;frame++){
  aa.forEach((a,i)=>a.rig().mixPose(base[i],0));
  const error=applyPairPose(aa,spec,1.5+frame/30,1);
  worst=Math.max(worst,error);
  const audit=auditPairSpace(aa);
  if(!Number.isFinite(error)||error>.045||audit.head>.006||audit.heads>headContactLimit(spec.motion))throw Error('Cached pose collision/contact '+name+' '+JSON.stringify({error,audit}));
  if(aa.flatMap(a=>Object.values(a.rig().poseCache)).some((v,i)=>v!==routes[i]))throw Error('Route recalculated in unchanged formation '+name);
 }
 console.log(name+' repeated-frame contact maximum: '+worst.toFixed(3)+' m');
}
const out=process.env.POSE_EXPORT;
if(out){fs.mkdirSync(out,{recursive:true});const n=file.readUInt32LE(12),bin=file.subarray(20+n+8);
 for(const [index,name] of photoPoses.entries()){
  const spec=pairSpec(name),p=trialFormation({x:0,z:0,feet:0,yaw:0},[{height:1.063,headWidth:.382,torsoDepth:.15},{height:1.063,headWidth:.382,torsoDepth:.15}],{pose:name,heading:0,spacing:1},1.5);
  const aa=p.map(p=>actor(p.x,p.z,p.yaw));applyPairPose(aa,spec,1.5,1);
  const g=structuredClone(j);delete g.extensions;delete g.animations;delete g.extensionsRequired;g.extensionsUsed=(g.extensionsUsed??[]).filter(n=>!n.startsWith('VRMC'));g.nodes=[];g.skins=[];g.scenes=[{nodes:[]}];g.scene=0;
  for(const a of aa){const offset=g.nodes.length,so=g.skins.length;for(const [i,nd] of j.nodes.entries()){const x=structuredClone(nd),b=a.nodes[i];delete x.extensions;x.translation=b.position.toArray();x.rotation=b.quaternion.toArray();x.scale=b.scale.toArray();if(x.children)x.children=x.children.map(c=>c+offset);if(x.skin!==undefined)x.skin+=so;g.nodes.push(x)}for(const sk of j.skins){const x=structuredClone(sk);x.joints=x.joints.map(i=>i+offset);if(x.skeleton!==undefined)x.skeleton+=offset;g.skins.push(x)}g.scenes[0].nodes.push(g.nodes.length);g.nodes.push({name:'actor',children:j.scenes[j.scene??0].nodes.map(i=>i+offset),translation:a.group.position.toArray(),rotation:a.group.quaternion.toArray()})}
  const js=Buffer.from(JSON.stringify(g));const padded=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]),h=Buffer.alloc(20),bh=Buffer.alloc(8);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(20+padded.length+8+bin.length,8);h.writeUInt32LE(padded.length,12);h.write('JSON',16);bh.writeUInt32LE(bin.length,0);bh.write('BIN\0',4);fs.writeFileSync(out+'/'+index+'.glb',Buffer.concat([h,padded,bh,bin]));
 }
}
