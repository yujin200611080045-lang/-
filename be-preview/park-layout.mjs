export const parkBounds = {left:-35.6,right:35.6,back:-40.6,front:29.6};
export const parkSpawn = [0,23];
export const archLocation = [0,27];

export const rideLocations = {
 wheel:[24,-25], carousel:[-13,4], coaster:[0,-26], cups:[17,14],
 tower:[-15,-11], swings:[14,-10], ship:[-28,-12], moon:[-23,-28],
 ring:[-10,14], candy:[9,22], bumper:[-25,16], golf:[29,8],
 striker:[-12,22], bounce:[29,22], garden:[27,-9],
};

export const rideGates = {
 wheel:[22.7,-20.15], carousel:[-8.48,4.56], coaster:[-5.3,-22.9], cups:[17,9.56],
 tower:[-11.66,-11], swings:[9.35,-10], ship:[-28,-6.68], moon:[-23,-23.45],
 ring:[-8.45,14], candy:[7.45,22], bumper:[-19.62,16], golf:[27.8,11.15],
 striker:[-12,20.52], bounce:[28.64,24.74], garden:[27,-4.7],
};

// The rectangles cover moving assemblies as well as their permanent bases.
export const rideFootprints = {
 wheel:[7.8,4], carousel:[3.75,3.75], coaster:[14,7.8], cups:[4,4.20],
 tower:[2.86,2.87], swings:[4.08,4.08], ship:[6.7,4.7], moon:[3.35,3.35],
 ring:[.60,.79], candy:[.91,.91], bumper:[4.73,3.62], golf:[1.21,2.83],
 striker:[.74,.83], bounce:[2.4,2.32], garden:[4.17,3.73],
};

export const boothLocations = [
 [-18,24,.24],[-21,4,.10],[-12,-16,.15],
 [10,15,-.2],[21,24,-.2],[32,1,-.20],
];
export const flowerBeds = [
 [-4.85,23],[4.85,25],[-4.9,10],[4.9,13],
 [-5.1,-3],[5.1,-5],[-8.8,-15],[8.5,-16],
];
export const directions = [
 [-3.62,21,'← 碰碰车和小游戏'],[3.62,17.5,'茶杯和充气城堡 →'],
 [-3.62,1.4,'← 旋转木马'],[3.62,-1.6,'星灯花园和飞椅 →'],
 [-3.62,-13.9,'← 海盗船和月兔飞碟'],[3.62,-15.2,'↑ 过山车　摩天轮 →'],
];
export const lanternRows = [20,15,8,1,-6,-12,-19];
export const pathLamps = [
 ...lanternRows.flatMap(z=>[[-5.05,z],[5.05,z]]),
 [-25,-4.85],[-18,-4.84],[-19,18.35],[-14,16.9],
 [16,-18.25],[24.8,-17.95],[19,-6],[22.3,1.65],[22,11.7],[26.1,15.9],
];

export const fountain = {x:0,z:-5,radius:2.3};

// Each segment joins the promenade to a gate or a district path.
export const walkways = [
 [0,-23,0,29,8.4],
 [-5.3,-22.9,0,-22.9,2.8],
 [-23,-23.45,-23,-18.6,2.8],[-23,-18.6,-8,-18.6,2.8],[-8,-18.6,-8,-11,2.8],
 [-28,-6.68,-28,-3,2.8],[-28,-3,-7,-3,3.4],[-7,-3,-7,4.56,3],
 [-11.66,-11,-7,-11,2.8],[-7,-11,0,-11,3.3],
 [-8.48,4.56,0,4.56,3.4],
 [-19.62,16,-7.4,16,3.5],[-7.4,14,-7.4,19,2.9],[-12,19,0,19,3.4],
 [-12,19,-12,20.52,2.9],[-8.45,14,-7.4,14,2.4],
 [0,-10,9.35,-10,3.4],[8,-20.15,8,-10,3],
 [8,-20.15,22.7,-20.15,3.2],[20.5,-20.15,20.5,-4.7,3],
 [20.5,-4.7,27,-4.7,3.4],
 [0,9.56,17,9.56,3.5],[11,4,11,9.56,3],
 [11,4,24,4,3],[24,-4.7,24,4,3],
 [24,4,24,26,3.4],[24,11.15,27.8,11.15,2.75],
 [24,26,28.64,26,3],[28.64,24.74,28.64,26,2.8],
 [0,22,7.45,22,3.2],
];

export function onWalkway(x,z,padding=0){
 return walkways.some(([x1,z1,x2,z2,width])=>{
  const half=width*.5+padding;
  return x>=Math.min(x1,x2)-half && x<=Math.max(x1,x2)+half &&
    z>=Math.min(z1,z2)-half && z<=Math.max(z1,z2)+half;
 });
}

export function inRideFootprint(id,x,z,padding=0){
 const [cx,cz]=rideLocations[id];
 const [halfX,halfZ]=rideFootprints[id];
 const dz=z-cz+(id==='coaster'?5.5:0);
 return Math.abs(x-cx)<halfX+padding && Math.abs(dz)<halfZ+padding;
}
