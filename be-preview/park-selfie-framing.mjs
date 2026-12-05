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

export function createSelfieFraming(people, avatars, heads) {
  const sample = new T.Vector3(), inverse = new T.Quaternion();

  function target(pair, portrait, lens, point) {
    avatars[0].eye.getWorldPosition(point);
    if (pair) {
      // Center the two viewing angles so the farther face cannot pull the crop off the holder.
      const leadDistance=point.distanceTo(lens);
      point.sub(lens).normalize().lerp(avatars[1].eye.getWorldPosition(sample).sub(lens).normalize(),portrait?.46:.40)
        .normalize().multiplyScalar(leadDistance).add(lens);
    }
    return point;
  }

  function fieldOfView(pair, aspect, lens, orientation, distance) {
    inverse.copy(orientation).invert();
    let tangent = 0;
    for(let i=0;i<(pair?2:1);i++){
      const { head, points }=heads[i];
      head.updateWorldMatrix(true,false);
      for(const point of points){
        sample.copy(point).applyMatrix4(head.matrixWorld).sub(lens).applyQuaternion(inverse);
        if(sample.z>=-.03)continue;
        tangent=Math.max(tangent, Math.abs(sample.x)/(-sample.z*aspect*1.02),
          Math.abs(sample.y)/(-sample.z*1.04));
      }
    }
    const fitted=T.MathUtils.radToDeg(2*Math.atan(tangent));
    // Prefer a tight upper-body crop. The physical phone controls perspective and distance.
    const maximum=pair?(aspect<1?72:66):62;
    return clamp(Math.min(maximum,Math.max(pair?57:49,fitted))-distance*1.5,pair?54:47,maximum);
  }

  return { target, fieldOfView };
}
