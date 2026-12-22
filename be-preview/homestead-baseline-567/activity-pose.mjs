import * as T from '../park-vendor/three.module.js';
// Aim the existing leg bones using their real world axes rather than assuming
// identical VRM / original bone-local coordinate conventions.
export function seatedRig(root,rig,rest,weight=1,ground=false){
 if(!rig?.hip)return null;
 root.updateMatrixWorld(true);
 const aim=(bone,child,direction)=>{
  if(!bone||!child)return;
  const a=bone.getWorldPosition(new T.Vector3()),b=child.getWorldPosition(new T.Vector3());
  if(a.distanceToSquared(b)<1e-8)return;
  const target=direction.clone().applyQuaternion(root.getWorldQuaternion(new T.Quaternion())).normalize();
  const delta=new T.Quaternion().setFromUnitVectors(b.sub(a).normalize(),target);
  const q=bone.getWorldQuaternion(new T.Quaternion()).premultiply(delta);
  bone.quaternion.slerp(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),weight);bone.updateMatrixWorld(true);
 };
 for(const [thigh,shin,foot] of rig.legs){
  for(const b of [thigh,shin,foot])if(b&&rest.get(b))b.quaternion.slerp(rest.get(b),weight);
  root.updateMatrixWorld(true);
  const side=Math.sign(root.worldToLocal(thigh.getWorldPosition(new T.Vector3())).x)||1;
  aim(thigh,shin,ground?new T.Vector3(side*.7,-.12,.68):new T.Vector3(0,0,1));aim(shin,foot,ground?new T.Vector3(-side*.8,-.13,.32):new T.Vector3(0,-1,.05));
  if(foot&&rest.get(foot))foot.quaternion.copy(rest.get(foot));
 }
 root.updateMatrixWorld(true);
 return root.worldToLocal(rig.hip.getWorldPosition(new T.Vector3())).y;
}

// Reuse the existing arm and hand bones. Targets are expressed in avatar space,
// not hard-coded VRM local Euler angles.
export function activityArms(root,arms,name,t=0){
 if(!arms?.length)return [];
 root.updateMatrixWorld(true);
 const result=[];
 const aim=(b,c,dir)=>{
  if(!b||!c)return;
  const a=b.getWorldPosition(new T.Vector3()),v=c.getWorldPosition(new T.Vector3()).sub(a);
  if(v.lengthSq()<1e-8)return;
  const target=new T.Vector3(...dir).applyQuaternion(root.getWorldQuaternion(new T.Quaternion())).normalize();
  const q=b.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromUnitVectors(v.normalize(),target));
  b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));b.updateMatrixWorld(true)
 };
 for(const [upper,lower,hand] of arms){
  if(!upper||!lower||!hand)continue;
  const sign=Math.sign(root.worldToLocal(upper.getWorldPosition(new T.Vector3())).x)||1;
  if(name==='挥手'&&result.length===0){
   aim(upper,lower,[sign*.65,.2,.38]);aim(lower,hand,[sign*(.18+Math.sin(t*7)*.37),.9,.20]);
  }else if(['阅读','学习','用餐','共同用餐','烹饪','制作咖啡','烘焙','浇水'].includes(name)){
   aim(upper,lower,[sign*.35,-.65,.65]);aim(lower,hand,[-sign*.5,name.includes('用餐')?.58:name==='浇水'?.23+.12*Math.sin(t*3):.32+.13*Math.sin(t*2),.8]);
  }
  result.push(hand.getWorldPosition(new T.Vector3()));
 }
 return result;
}
export function createActivityProp(name){
 const root=new T.Group(),mat=(color)=>new T.MeshStandardMaterial({color,roughness:.85});
 const box=(w,h,d,x,y,z,color)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color));o.position.set(x,y,z);root.add(o);return o};
 if(['阅读','学习'].includes(name)){
  box(.18,.012,.13,0,0,0,0x8d6850);
  box(.083,.012,.119,-.045,.009,0,0xf2e5cf);box(.083,.012,.119,.045,.009,0,0xf2e5cf);
  for(const sign of [-1,1])for(let i=0;i<4;i++)box(.053,.0007,.0018,sign*.046,.016,-.038+i*.018,0xc6baab)
 }else if(name.includes('用餐')){
  box(.012,.014,.15,0,0,.045,0xc3c5bc);for(let i=-1;i<=1;i++)box(.0024,.009,.033,i*.006,0,.128,0xd6d7ce)
 }else if(name==='烹饪'){
  box(.025,.018,.19,0,0,.055,0x8d6344);box(.06,.014,.08,0,0,.18,0xb68a61)
 }
 root.userData.dispose=()=>root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
 return root;
}
