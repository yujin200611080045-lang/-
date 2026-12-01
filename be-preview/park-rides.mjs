import * as T from './park-vendor/three.module.js';
import { GLTFLoader } from './park-vendor/GLTFLoader.js';

const loader = new GLTFLoader();
const turn = Math.PI * 2;
const assets = new URL('./park-assets/', import.meta.url);
const paths = ['ferris-wheel', 'carousel', 'roller-coaster', 'theme-park-entrance', 'carnival-booth'];

const vector = xyz => new T.Vector3(...xyz);
const standard = (color, extra = {}) => new T.MeshStandardMaterial({color, roughness: .82, ...extra});

function strip(points, material, radius) {
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length * 2, radius, 6), material);
}

function addCoasterReturn(model, entry, across) {
  const start = entry[0];
  const end = entry.at(-1);
  const knots = [
    end.clone().add(new T.Vector3(-2, 0, 0)), end,
    vector([9.8, 1.4, end.z]), vector([12.4, 2.2, -3.2]),
    vector([12.1, 4.2, -7.1]), vector([7.1, 7.8, -10.8]),
    vector([1.2, 9.7, -12.2]), vector([-5.7, 6.4, -11.7]),
    vector([-11.6, 3.0, -8.4]), vector([-13, 1.7, -4.3]),
    vector([-11.9, 1.35, -1.0]), vector([-9.7, 1.3, start.z]),
    start, start.clone().add(new T.Vector3(2, 0, 0)),
  ];
  const curve = new T.CatmullRomCurve3(knots);
  const rails = [[], []];
  const spine = [];
  const ties = [];
  const count = 220;
  for (let i = 0; i <= count; i++) {
    const t = (1 + (knots.length - 3) * i / count) / (knots.length - 1);
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const cross = new T.Vector3(-tangent.z, 0, tangent.x).normalize();
    rails[0].push(p.clone().addScaledVector(cross, -.45));
    rails[1].push(p.clone().addScaledVector(cross, .45));
    spine.push(p.clone().add(new T.Vector3(0, -.37, 0)));
    if (i > 0 && i < count) {
      entry.push(p);
      across.push(cross);
    }
    if (i > 0 && i < count && i % 3 === 0) ties.push({p, cross});
  }

  const rail = standard(0xd94747);
  const cream = standard(0xe3cc9e);
  const steel = standard(0x40506e);
  model.add(strip(rails[0], rail, .051), strip(rails[1], rail, .051), strip(spine, rail, .082));
  const sleeper = new T.InstancedMesh(new T.BoxGeometry(.085, .11, 1.02), cream, ties.length);
  const form = new T.Object3D();
  for (let i = 0; i < ties.length; i++) {
    const {p, cross} = ties[i];
    form.position.copy(p).add(new T.Vector3(0, -.11, 0));
    form.rotation.y = Math.atan2(cross.x, cross.z);
    form.updateMatrix();
    sleeper.setMatrixAt(i, form.matrix);
  }
  model.add(sleeper);
  const column = new T.CylinderGeometry(.11, .15, 1, 8);
  const foot = new T.BoxGeometry(.57, .18, .57);
  const polePoints = spine.filter((p, i) => i > 0 && i < count && i % 13 === 0);
  const poles = new T.InstancedMesh(column, cream, polePoints.length);
  const bases = new T.InstancedMesh(foot, steel, polePoints.length);
  form.rotation.set(0, 0, 0);
  for (let i = 0; i < polePoints.length; i++) {
    const p = polePoints[i];
    form.position.set(p.x, p.y / 2, p.z);
    form.scale.set(1, p.y, 1);
    form.updateMatrix();
    poles.setMatrixAt(i, form.matrix);
    form.position.y = .087;
    form.scale.y = 1;
    form.updateMatrix();
    bases.setMatrixAt(i, form.matrix);
  }
  model.add(poles, bases);
}

export async function loadRides(scene) {
  const models = await Promise.all(paths.map(name => loader.loadAsync(new URL(name + '.glb', assets).href)));
  const model = i => models[i].scene.children[0];
  const wheel = model(0);
  const carousel = model(1);
  const coaster = model(2);
  wheel.position.set(12, 0, -8);
  wheel.rotation.y = -.28;
  wheel.scale.setScalar(1.43);
  carousel.position.set(-9, 0, -4);
  carousel.rotation.y = .12;
  coaster.position.set(0, 0, -20);
  const entrance = model(3);
  entrance.position.set(0, 0, 20);
  scene.add(wheel, carousel, coaster, entrance);
  const booth = model(4);
  for (const [x,z,yaw] of [[-6,10,.4],[6,10,-.4],[-7.6,5,.47],[7.6,5,-.47],[-13,8,.78],[13,8,-.78]]) {
    const stall = booth.clone(true);
    stall.position.set(x,0,z);
    stall.rotation.y=yaw;
    scene.add(stall);
  }

  const rotor = wheel.getObjectByName('ferris-wheel_rotor');
  const cabins = rotor.children.filter(o => /^park-gondola-\d+$/.test(o.name));
  const platform = carousel.getObjectByName('carousel_spin');
  const cars = coaster.children.filter(o => /^park-car-\d+$/.test(o.name));
  if (cabins.length !== 10 || !platform || cars.length !== 3) throw new Error('游乐设施模型缺少可动部件');

  const route = coaster.userData.ridePath.map(vector);
  const across = coaster.userData.rideAcross.map(vector);
  addCoasterReturn(coaster, route, across);
  const lengths = [0];
  for (let i = 0; i < route.length; i++) {
    lengths.push(lengths.at(-1) + route[i].distanceTo(route[(i + 1) % route.length]));
  }
  const total = lengths.at(-1);
  const point = new T.Vector3();
  const tangent = new T.Vector3();
  const side = new T.Vector3();
  const up = new T.Vector3();
  const base = new T.Matrix4();
  const ahead = new T.Vector3();
  let distance = 3.1;
  let wheelPhase = 0;
  let carouselPhase = 0;
  let selectedCabin = cabins[0];
  let remainingTrack = 0;

  function locate(target, pos) {
    const d = ((target % total) + total) % total;
    let start = 0;
    let end = route.length;
    while (end - start > 1) {
      const middle = (start + end) >> 1;
      if (lengths[middle] > d) end = middle;
      else start = middle;
    }
    const next = (start + 1) % route.length;
    const alpha = (d - lengths[start]) / (lengths[start + 1] - lengths[start]);
    pos.copy(route[start]).lerp(route[next], alpha);
    return start;
  }

  function positionCars() {
    cars.forEach((car, i) => {
      const d = distance - i * 1.2;
      const j = locate(d, point);
      locate(d + .15, ahead);
      locate(d - .15, tangent);
      tangent.subVectors(ahead, tangent).normalize();
      side.copy(across[j]).addScaledVector(tangent, -across[j].dot(tangent)).normalize();
      up.crossVectors(side, tangent).normalize();
      car.position.copy(point);
      car.quaternion.setFromRotationMatrix(base.makeBasis(tangent, up, side));
    });
  }
  positionCars();

  const wheelDuration = 52;
  const carouselDuration = 23;
  function advance(dt, ride, elapsed) {
    wheelPhase -= dt * turn / wheelDuration;
    rotor.rotation.z = wheelPhase;
    for (const cabin of cabins) cabin.rotation.z = -wheelPhase;
    carouselPhase += dt * turn / 13;
    platform.rotation.y = carouselPhase;
    if (ride === 'coaster' || remainingTrack > 0) {
      locate(distance, point);
      const speed = T.MathUtils.clamp(6.8 - .5 * (point.y - 2.0), 3.0, 7.2);
      const section = Math.min(dt * speed, remainingTrack);
      remainingTrack -= section;
      distance += section;
      positionCars();
    }
    if (ride === 'wheel') return Math.min(1, elapsed / wheelDuration);
    if (ride === 'carousel') return Math.min(1, elapsed / carouselDuration);
    if (ride === 'coaster') return 1 - remainingTrack / total;
    return 0;
  }

  const board = {
    wheel: [10.1, -4.8],
    carousel: [-5.1, -3.4],
    coaster: [-5.2, -17.45],
  };
  const world = new T.Quaternion();
  const eye = new T.Vector3();
  const facing = new T.Vector3();

  function begin(id) {
    if (id === 'wheel') {
      // Select the cabin currently closest to the loading platform.
      selectedCabin = cabins.reduce((best, cabin) =>
        cabin.getWorldPosition(eye).y < best.getWorldPosition(facing).y ? cabin : best);
    }
    if (id === 'coaster') {
      if (remainingTrack > 0) distance = 3.1;
      remainingTrack = total;
      positionCars();
    }
  }

  function view(id, camera, yaw, pitch) {
    const v = id === 'wheel' ? selectedCabin : id === 'carousel' ? platform : cars[0];
    const localEye = id === 'wheel' ? [0,-.95,.06] : id === 'carousel' ? [2.37,1.42,.57] : [.06,.94,0];
    camera.position.copy(v.localToWorld(vector(localEye)));
    v.getWorldQuaternion(world);
    if (id === 'wheel') {
      facing.set(-.53, -.13, .84);
    } else if (id === 'carousel') {
      facing.set(.73, -.035,.69).applyQuaternion(world);
    } else {
      facing.set(1,-.075,0).applyQuaternion(world);
    }
    if (id === 'coaster') camera.up.set(0,1,0).applyQuaternion(world);
    else camera.up.set(0,1,0);
    facing.applyAxisAngle(camera.up, yaw);
    const right = new T.Vector3().crossVectors(facing,camera.up).normalize();
    facing.applyAxisAngle(right, pitch);
    camera.lookAt(eye.copy(camera.position).add(facing));
  }

  return {advance, begin, view, board, wheel, platform, coaster};
}
