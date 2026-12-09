import * as T from '../park-vendor/three.module.js';
// Aim the existing leg bones using their real world axes rather than assuming
// identical VRM / original bone-local coordinate conventions.
export function seatedRig(root,rig,rest){
 if(!rig?.hip)return null;
 root.updateMatrixWorld(true);
 const aim=(bone,child,direction)=>{
  if(!bone||!child)return;
  const a=bone.getWorldPosition(new T.Vector3()),b=child.getWorldPosition(new T.Vector3());
  if(a.distanceToSquared(b)<1e-8)return;
  const target=direction.clone().applyQuaternion(root.getWorldQuaternion(new T.Quaternion())).normalize();
  const delta=new T.Quaternion().setFromUnitVectors(b.sub(a).normalize(),target);
  const q=bone.getWorldQuaternion(new T.Quaternion()).premultiply(delta);
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));bone.updateMatrixWorld(true);
 };
 for(const [thigh,shin,foot] of rig.legs){
  for(const b of [thigh,shin,foot])if(b&&rest.get(b))b.quaternion.copy(rest.get(b));
  root.updateMatrixWorld(true);
  aim(thigh,shin,new T.Vector3(0,0,1));aim(shin,foot,new T.Vector3(0,-1,.05));
  if(foot&&rest.get(foot))foot.quaternion.copy(rest.get(foot));
 }
 root.updateMatrixWorld(true);
 return root.worldToLocal(rig.hip.getWorldPosition(new T.Vector3())).y;
}
