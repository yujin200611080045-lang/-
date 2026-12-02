import * as T from './park-vendor/three.module.js';
import { GLTFLoader } from './park-vendor/GLTFLoader.js';
import {addPirateShip} from './park-pirate-ship.mjs?v=02';
import {addTowerAndSwings,extraRideApproach} from './park-tower-swings.mjs?v=02';

import {rideLocations,rideGates,archLocation,boothLocations} from './park-layout.mjs';
import {addMoonRide} from './park-attractions.mjs';

const loader = new GLTFLoader();
const turn = Math.PI * 2;
const assets = new URL('./park-assets/', import.meta.url);
const paths = ['ferris-wheel', 'carousel', 'roller-coaster', 'theme-park-entrance', 'carnival-booth', 'teacups', 'ring-toss', 'cotton-candy-machine'];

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
  const load = name => loader.loadAsync(new URL(name + '.glb', assets).href);
  const extraLoading = Promise.allSettled(['drop-tower','swing-ride','swinging-ship-ride'].map(load));
  const models = await Promise.all(paths.map(load));
  const model = i => models[i].scene.children[0];
  const wheel = model(0);
  const carousel = model(1);
  const coaster = model(2);
  const place = (node,[x,z],y=0) => node.position.set(x,y,z);
  place(wheel,rideLocations.wheel);
  wheel.rotation.y = -.28;
  wheel.scale.setScalar(1.43);
  place(carousel,rideLocations.carousel);
  carousel.rotation.y = .12;
  place(coaster,rideLocations.coaster);
  const cups = model(5);
  place(cups,rideLocations.cups);
  cups.rotation.y=Math.PI;
  cups.scale.setScalar(.59);
  const cupsDeck=cups.getObjectByName('Cup_Ride_Turntable');
  const ring=model(6), candy=model(7);
  place(ring,rideLocations.ring,.033);
  ring.rotation.y=Math.PI/2;
  place(candy,rideLocations.candy,.033);
  candy.rotation.y=-Math.PI/2;
  const entrance = model(3);
  place(entrance,archLocation);
  scene.add(wheel, carousel, coaster, entrance, cups, ring, candy);
  const booth = model(4);
  for (const [x,z,yaw] of boothLocations) {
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
  const stationDistance = 3.1;
  let distance = stationDistance;
  let wheelPhase = 0;
  let carouselPhase = 0;
  let cupsPhase = 0;
  let activeCabin = cabins[0];
  let coasterStopping = false;
  let coasterParked = false;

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
  const {wheel:wheelGate,carousel:carouselGate,coaster:coasterGate,cups:cupsGate}=rideGates;
  const board={wheel:wheelGate,carousel:carouselGate,coaster:coasterGate,cups:cupsGate};

  function addSeat(node, id, index, x, y, z, yaw, scale, pair) {
    const anchor = new T.Object3D();
    anchor.position.set(x, y, z);
    anchor.rotation.y = yaw;
    node.add(anchor);
    return {anchor, id, index, scale, pair};
  }

  const [tower,swings,ship] = await extraLoading;
  for (const result of [tower,swings,ship]) {
    if (result.status === 'rejected') console.error('Park ride unavailable',result.reason);
  }
  const extraRides = addTowerAndSwings(scene,{tower:tower.value?.scene,swings:swings.value?.scene},addSeat);
  if(ship.value)extraRides.ship=addPirateShip(scene,ship.value.scene,addSeat);
  extraRides.moon=addMoonRide(scene,addSeat);
  for (const [id,ride] of Object.entries(extraRides)) {
    board[id] = ride.gate;
  }

  const wheelSeats = cabins.map((cabin, n) => [-.36,.36].map((x,i)=>
    addSeat(cabin, 'wheel', i+1, x, -1.52, -.08, 0, .72, n)));
  const coasterSeats = cars.flatMap((car, n) => [.245,-.245].map((z,i)=>
    addSeat(car, 'coaster', n*2+i+1, -.04, .53, z, Math.PI/2, .66, n)));
  const cupSeats=[];
  for(let i=0;i<6;i++){
    const angle=i*turn/6;
    const radial=vector([Math.cos(angle),0,Math.sin(angle)]);
    const tangent=vector([-Math.sin(angle),0,Math.cos(angle)]);
    for(const shift of [-.44,.44]){
      const cushion=radial.clone().multiplyScalar(3.54).addScaledVector(tangent,shift);
      cupSeats.push(addSeat(cupsDeck,'cups',cupSeats.length+1,cushion.x,.83,cushion.z,
        Math.atan2(-radial.x,-radial.z),.64,i));
    }
  }
  const carouselSeats = [];
  // Each group of three repeats around the roundabout. The facing vector
  // points from the molded backrest toward the middle of its seat cushion.
  const carouselSeatsInQuarter = [
    {x:2.46,y:.88,z:-.74,front:[-.08,-.21],scale:.67},
    {x:1.20,y:1.09,z:-2.27,front:[-.265,-.105],scale:.67},
    {x:.68,y:.47,z:-1.475,front:[-.27,-.115],scale:.63},
  ];
  for(let kind=0;kind<carouselSeatsInQuarter.length;kind++){
    const {x,y,z,front,scale}=carouselSeatsInQuarter[kind];
    for(let quarter=0;quarter<4;quarter++){
      const a=quarter*Math.PI/2;
      const c=Math.cos(a),s=Math.sin(a);
      const index=kind===2?9+quarter:quarter*2+kind+1;
      carouselSeats.push(addSeat(platform,'carousel',index,x*c+z*s,y,-x*s+z*c,
        Math.atan2(front[0],front[1])+a,scale,index));
    }
  }
  carouselSeats.sort((a,b)=>a.index-b.index);

  // The train platform and the wheel ramp carry the riders from the path to the seat.
  const deckMaterial=standard(0xa88479);
  const edgeMaterial=standard(0xe4bb91);
  const step=new T.BoxGeometry(1,1,1);
  function platformBox(parent,x,y,z,sx,sy,sz,material=deckMaterial){
    const o=new T.Mesh(step,material);
    o.position.set(x,y,z);
    o.scale.set(sx,sy,sz);
    parent.add(o);
  }
  platformBox(coaster,-5.1,.56,1.465,4.32,1.12,.65);
  for(let i=0;i<6;i++){
    const h=(i+1)*.185;
    platformBox(coaster,-5.23,h/2,3.08-i*.242,1.6,h,.245,i%2?deckMaterial:edgeMaterial);
  }
  for(let i=0;i<5;i++){
    const h=(i+1)*.088;
    platformBox(wheel,0,h/2,2.76-i*.218,1.46,h,.221,i%2?deckMaterial:edgeMaterial);
  }

  function setWheel(angle) {
    wheelPhase = ((angle % turn) + turn) % turn;
    rotor.rotation.z = wheelPhase;
    for (const cabin of cabins) cabin.rotation.z = -wheelPhase;
  }

  function advance(dt, stopped, seated) {
    extraRides[seated]?.advance(dt);
    if (stopped !== 'wheel') setWheel(wheelPhase - dt * turn / wheelDuration);
    if (stopped !== 'carousel') {
      carouselPhase = (carouselPhase + dt * turn / 13) % turn;
      platform.rotation.y = carouselPhase;
    }
    if(stopped!=='cups'){
      cupsPhase=(cupsPhase+dt*turn/18)%turn;
      cupsDeck.rotation.y=cupsPhase;
    }
    if (stopped === 'coaster' || coasterParked) return;
    locate(distance, point);
    const speed = T.MathUtils.clamp(6.8 - .5 * (point.y - 2), 3, 7.2);
    if (coasterStopping) {
      const approach = (stationDistance - distance + total) % total;
      const step = Math.min(speed, Math.max(.7, Math.sqrt(7 * approach))) * dt;
      if (approach <= step) {
        distance = stationDistance;
        coasterParked = true;
      } else {
        distance = (distance + step) % total;
      }
    } else {
      distance = (distance + speed * dt) % total;
    }
    positionCars();
  }

  function requestStation(id) {
    if(id==='coaster')coasterStopping=true;
  }

  function releaseStation() {
    coasterStopping=false;
    coasterParked=false;
  }

  function isReady(id) {
    return id!=='coaster'||coasterParked;
  }

  const pointA=new T.Vector3();
  const pointB=new T.Vector3();
  function prepare(id) {
    extraRides[id]?.reset();
    if (id === 'wheel') {
      activeCabin = cabins.reduce((best, cabin) =>
        cabin.getWorldPosition(pointA).y < best.getWorldPosition(pointB).y ? cabin : best);
      const angle = Math.atan2(activeCabin.position.y, activeCabin.position.x);
      setWheel(-Math.PI/2-angle);
    }
    return isReady(id);
  }

  function seats(id) {
    if(extraRides[id])return extraRides[id].seats;
    if(id==='wheel')return wheelSeats[cabins.indexOf(activeCabin)];
    if(id==='cups')return cupSeats;
    return id==='carousel'?carouselSeats:coasterSeats;
  }

  function companion(id, selected) {
    const others=seats(id).filter(s=>s!==selected);
    if(id==='swings')return others.find(s=>s.index===selected.index%12+1);
    if(id!=='carousel')return others.find(s=>s.pair===selected.pair);
    selected.anchor.getWorldPosition(pointA);
    return others.reduce((best,s)=>s.anchor.getWorldPosition(pointB).distanceToSquared(pointA)<
      best.anchor.getWorldPosition(pointB).distanceToSquared(pointA)?s:best);
  }

  function approach(id, seat, side) {
    if(id==='ship')return extraRides.ship.approach(seat,side);
    if(extraRides[id])return extraRideApproach(extraRides[id],seat,side);
    if (id==='wheel') {
      const x=side?.31:-.31;
      return [[x,0,2.9],[x,.44,1.76],[x,.46,.92],[x,.70,.26]].map(v=>wheel.localToWorld(vector(v)));
    }
    if (id==='coaster') {
      const pos=seat.anchor.getWorldPosition(new T.Vector3());
      return [[-5.22+side*.35,0,3.23],[-5.22+side*.35,1.12,1.45],
        [pos.x-coaster.position.x,1.12,1.46]].map(v=>coaster.localToWorld(vector(v)));
    }
    if(id==='cups'){
      const goal=cups.worldToLocal(seat.anchor.getWorldPosition(new T.Vector3()));
      const start=Math.PI/2, end=Math.atan2(goal.z,goal.x);
      const sweep=Math.atan2(Math.sin(end-start),Math.cos(end-start));
      const segments=Math.max(1,Math.ceil(Math.abs(sweep)/.40));
      const path=[cups.localToWorld(vector([0,0,7.45])),cups.localToWorld(vector([0,.35,6]))];
      for(let i=0;i<=segments;i++){
        const angle=start+sweep*i/segments;
        path.push(cups.localToWorld(vector([5.57*Math.cos(angle),.35,5.57*Math.sin(angle)])));
      }
      path.push(cups.localToWorld(vector([goal.x*.75,.41,goal.z*.75])));
      return path;
    }
    const local=carousel.worldToLocal(seat.anchor.getWorldPosition(new T.Vector3()));
    const from=.15;
    const to=Math.atan2(local.z,local.x);
    const sweep=Math.atan2(Math.sin(to-from),Math.cos(to-from));
    const num=Math.max(1,Math.ceil(Math.abs(sweep)/.31));
    const radius=3.04;
    const path=[carousel.localToWorld(vector([3.75,0,.57]))];
    for(let i=0;i<=num;i++){
      const a=from+sweep*i/num;
      path.push(carousel.localToWorld(vector([Math.cos(a)*radius,.29,Math.sin(a)*radius])));
    }
    return path;
  }

  return {advance, prepare, requestStation, releaseStation, isReady, seats, companion, approach, board, resetExtra:id=>extraRides[id]?.reset(), wheel, platform, coaster, cups, ring, candy};
}
