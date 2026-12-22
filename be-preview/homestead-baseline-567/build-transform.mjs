export const normalizeAngle=angle=>{
 const full=2*Math.PI;
 return (angle%full+full)%full;
};
export function poseAngle(pose){
 return Number.isFinite(pose?.angle)?normalizeAngle(pose.angle):normalizeAngle((pose?.turn??0)*Math.PI/2);
}
export function rotateXZ(x,z,angle){
 const c=Math.cos(angle),s=Math.sin(angle);
 return [x*c+z*s,z*c-x*s];
}
export function localPoint(pose,x,z){
 return rotateXZ(x-pose.x,z-pose.z,-poseAngle(pose));
}
export function worldPoint(pose,x,z){
 const [dx,dz]=rotateXZ(x,z,poseAngle(pose));
 return [pose.x+dx,pose.z+dz];
}
