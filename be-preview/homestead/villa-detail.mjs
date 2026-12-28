import {Vector3} from '../park-vendor/three.module.js';

// House roots are direct children of the island scene. Use vertical view
// span at the centre, so zooming a distant camera also restores detail.
// No scene traversal, geometry allocation or resource disposal on switches.
export function villaDetail(root,x,y,z,apply){
 const local=new Vector3(x,y,z),world=new Vector3(),eye=new Vector3();
 let distant=false;
 return function updateDetail(camera,full=false){
  let span=0;
  if(!full&&camera?.projectionMatrix){
   const scale=Math.abs(camera.projectionMatrix.elements[5]);
   if(scale>0){
    if(camera.isOrthographicCamera)span=2/scale;
    else if(camera.isPerspectiveCamera){
     world.copy(local).applyQuaternion(root.quaternion).add(root.position);
     camera.getWorldPosition(eye);
     span=2*eye.distanceTo(world)/scale;
    }
   }
  }
  const next=span>(distant?58:72);
  if(next===distant)return false;
  distant=next;apply(distant);return true;
 };
}
