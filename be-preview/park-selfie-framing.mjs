import * as T from './park-vendor/three.module.js';

const up = new T.Vector3(0, 1, 0);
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
  const points = [[], []], shoulder = new T.Vector3(), leadingShoulder = new T.Vector3();
  const right = new T.Vector3(), vertical = new T.Vector3(), outward = new T.Vector3();
  const delta = new T.Vector3(), root = new T.Quaternion();
  const target = new T.Vector3(), lensGoal = new T.Vector3();
  for (let i = 0; i < heads.length; i++) points[i] = [...heads[i].points.map(() => new T.Vector3()),
    new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];

  function fit({ pair, aspect, yaw, pitch, distance }) {
    const count = pair ? 2 : 1;
    people[0].g.getWorldQuaternion(root);
    const elev = .08 + pitch * .34;
    outward.set(Math.sin(yaw) * Math.cos(elev), Math.sin(elev), Math.cos(yaw) * Math.cos(elev))
      .applyQuaternion(root).normalize();
    right.crossVectors(up, outward).normalize();
    vertical.crossVectors(outward, right).normalize();
    let left = Infinity, low = Infinity, rightmost = -Infinity, high = -Infinity, near = -Infinity, far = Infinity;
    for (let i = 0; i < count; i++) {
      const { head } = heads[i], avatar = avatars[i];
      head.updateWorldMatrix(true, false);
      for (const [j, sample] of heads[i].points.entries()) points[i][j].copy(sample).applyMatrix4(head.matrixWorld);
      const bodyEnd = heads[i].points.length;
      for (let j = 0; j < 2; j++) {
        avatar.armBones[j].upper.getWorldPosition(shoulder);
        // Both shoulders and the upper half of the torso belong inside the crop.
        points[i][bodyEnd + j].copy(shoulder);
        points[i][bodyEnd + j + 2].copy(shoulder).lerp(avatar.armBones[1-j].upper.getWorldPosition(leadingShoulder), .20);
        points[i][bodyEnd + j + 2].y -= .19 * people[i].g.scale.x;
      }
      for (const p of points[i]) {
        const x = p.dot(right), y = p.dot(vertical), z = p.dot(outward);
        left = Math.min(left, x); rightmost = Math.max(rightmost, x);
        low = Math.min(low, y); high = Math.max(high, y);
        far = Math.min(far, z); near = Math.max(near, z);
      }
    }
    target.copy(right).multiplyScalar((left + rightmost) / 2)
      .addScaledVector(vertical, (low + high) / 2 + .027)
      .addScaledVector(outward, (near + far) / 2);
    const fov = clamp((pair && aspect < 1 ? 50 : 47) - distance * 2.5, 44, 50);
    const tangent = Math.tan(T.MathUtils.degToRad(fov / 2));
    let reach = 0;
    for (let i = 0; i < count; i++) for (const point of points[i]) {
      delta.subVectors(point, target);
      reach = Math.max(reach, delta.dot(outward) + Math.max(
        Math.abs(delta.dot(right)) / (tangent * aspect * .87),
        Math.abs(delta.dot(vertical)) / (tangent * .84),
        .66 * people[i].g.scale.x
      ));
    }
    reach *= 1.015 + .21 * Math.max(0, distance) + .015 * Math.min(0, distance);
    lensGoal.copy(target).addScaledVector(outward, reach);
    return { lensGoal, outward, vertical, right, fov };
  }

  return { fit };
}
