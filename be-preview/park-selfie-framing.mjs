import * as T from './park-vendor/three.module.js';

const clamp = T.MathUtils.clamp;
const supportDirections = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
  if (x || y || z) supportDirections.push(new T.Vector3(x, y, z));
}

// Cache support points in head space once, from the actual skin, ears and crown.
export function measureSelfieHead(avatar) {
  const head = avatar.model.getObjectByName('head');
  head.updateWorldMatrix(true, true);
  const inverse = head.matrixWorld.clone().invert();
  const points = supportDirections.map(() => new T.Vector3());
  const support = supportDirections.map(() => -Infinity);
  const point = new T.Vector3();
  let lo = Infinity, hi = -Infinity;
  avatar.model.traverse(mesh => {
    const name = mesh.material?.name;
    if (!mesh.isMesh || (!/^AvatarSkin0[023]$/.test(mesh.name) && name !== 'AvatarCrownInk')) return;
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
      const x = point.x;
      lo = Math.min(lo, x); hi = Math.max(hi, x);
      point.applyMatrix4(inverse);
      for (let j = 0; j < support.length; j++) {
        const value = point.dot(supportDirections[j]);
        if (value > support[j]) {
          support[j] = value;
          points[j].copy(point);
        }
      }
    }
  });
  const scale = avatar.model.getWorldScale(new T.Vector3()).x;
  return { head, points, modelWidth: (hi - lo) / scale };
}

export const selfiePresets = {
  level: { label:'自然平视半身', mode:'solo', portrait:false, angle:4, yaw:0, fov:49, spacing:.65, arrangement:'parallel', shoulders:.28, poses:['relaxed','relaxed'] },
  gentle: { label:'轻度俯拍双人', mode:'pair', portrait:false, angle:20, yaw:.06, fov:52, spacing:.66, arrangement:'angle', shoulders:.24, poses:['relaxed','tilt'] },
  full: { label:'高举全身俯拍', mode:'solo', portrait:true, angle:50, yaw:.12, fov:55, spacing:.69, arrangement:'angle', shoulders:.25, full:true, poses:['relaxed','peace'] },
  close: { label:'亲密近景', mode:'pair', portrait:false, angle:35, yaw:.02, fov:57, spacing:.64, arrangement:'angle', shoulders:.095, poses:['tilt','peace'], close:true },
  stagger: { label:'斜后错位', mode:'pair', portrait:false, angle:27, yaw:.15, fov:52, spacing:.70, arrangement:'stagger', shoulders:.23, poses:['relaxed','peace'] },
};
const up = new T.Vector3(0,1,0);

export function createSelfieFraming(people, avatars, heads) {
  const samples=heads.map(h=>Array.from({length:h.points.length+6},()=>new T.Vector3()));
  const center = new T.Vector3(), lens = new T.Vector3(), outward = new T.Vector3();
  const right = new T.Vector3(), vertical = new T.Vector3(), sample = new T.Vector3();
  const actorYaw = new T.Euler(0,0,0), matrix = new T.Matrix4();
  const aim = new T.Vector3(), oriented = new T.Quaternion(), inverse = new T.Quaternion();
  const box = new T.Box3();
  let selected = [], nominalFov=52, full=false, tight=false, aspect=1.5, gripSide=1;

  function plan({preset,pair,yaw,pitch,reach,portrait,hand,seated}) {
    full=Boolean(preset.full&&!seated);tight=Boolean(preset.close);
    aspect=portrait?4/5:3/2;gripSide=hand===0?-1:1;
    nominalFov=clamp(preset.fov-2*reach,44,60);
    selected=samples.slice(0,pair?2:1);
    for (const [i,group] of selected.entries()) {
      const {head,points}=heads[i];
      head.updateWorldMatrix(true,false);
      for(const [j,point] of points.entries())group[j].copy(point).applyMatrix4(head.matrixWorld);
      for(let side=0;side<2;side++){
        const shoulder=group[points.length+side];
        avatars[i].armBones[side].upper.getWorldPosition(shoulder);
        shoulder.x+=(side?1:-1)*.075*people[i].g.scale.x;
        group[points.length+side+2].copy(shoulder).y-=preset.shoulders*people[i].g.scale.x;
        group[points.length+side+4].copy(group[points.length+side+2]);
        if(full)people[i].g.localToWorld(group[points.length+side+4].set(side?.19:-.19,.055,.10));
      }
    }
    const azimuth=preset.yaw*(hand===0?1:-1)+yaw*.68;
    const elev=T.MathUtils.degToRad(clamp(preset.angle+pitch*20,-10,62));
    outward.set(Math.sin(azimuth)*Math.cos(elev),Math.sin(elev),Math.cos(azimuth)*Math.cos(elev))
      .applyEuler(actorYaw.set(0,people[0].g.rotation.y,0));
    right.crossVectors(up,outward).normalize();
    vertical.crossVectors(outward,right).normalize();
    box.makeEmpty();
    for(const group of selected)for(const p of group)
      box.expandByPoint(sample.set(p.dot(right),p.dot(vertical),p.dot(outward)));
    box.getCenter(sample);
    center.copy(right).multiplyScalar(sample.x).addScaledVector(vertical,sample.y)
      .addScaledVector(outward,sample.z);
    const margin=tight?1.03:.91;
    const tangent=Math.tan(T.MathUtils.degToRad(nominalFov/2));
    let distance=0;
    for(const group of selected)for(const p of group){
      sample.subVectors(p,center);
      distance=Math.max(distance,sample.dot(outward)+Math.max(
        Math.abs(sample.dot(right))/(tangent*aspect*margin),
        Math.abs(sample.dot(vertical))/(tangent*margin), .45
      ));
    }
    lens.copy(center).addScaledVector(outward,distance*(1+reach*.13))
      .addScaledVector(right,(hand===0?-1:1)*(preset.close?.075:.10)*people[0].g.scale.x);
    return { lens, center };
  }

  function view(position) {
    aim.copy(center);
    const scale=people[0].g.scale.x;
    if(full)aim.addScaledVector(vertical,.14*scale);
    if(tight)aim.addScaledVector(right,.065*gripSide*scale);
    matrix.lookAt(position,aim,up);
    oriented.setFromRotationMatrix(matrix);
    inverse.copy(oriented).invert();
    let tangent=0;
    for(const group of selected)for(const p of group){
      sample.copy(p).sub(position).applyQuaternion(inverse);
      const depth=Math.max(.14,-sample.z);
      tangent=Math.max(tangent,Math.abs(sample.x)/(depth*aspect*(tight?1.04:.93)),
        Math.abs(sample.y)/(depth*(tight?1.04:.92)));
    }
    const needed=T.MathUtils.radToDeg(Math.atan(tangent)*2);
    return { orientation:oriented, fov:clamp(Math.max(nominalFov,needed),44,full?68:64) };
  }
  return {plan,view};
}
