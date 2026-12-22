export const extent=118;
export const segments=166;
export const overviewSpan=103;
export const exploreRadius=84;
export const pond={x:-14,z:-8,rx:8.6,rz:6.2,level:3.85};
const channel=[
 [-9,-3.9,3.85],[-6,1,3.76],[1,4.8,3.55],[6.2,9.7,3.24],
 [4.5,14.6,2.91],[-1,19.4,2.58],[.5,24.9,2.21],[8.2,28.5,1.68],
 [12.7,33,1.08],[11.3,38.5,.55],[13.8,45,.035],[17.5,53,-.7]
];
export const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,v){
 const t=clamp((v-a)/(b-a));
 return t*t*(3-2*t);
}
export function hash(x,z,seed){
 let n=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(seed|0,2246822519);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967296;
}
export function noise(x,z,seed){
 const i=Math.floor(x),j=Math.floor(z);
 const u=smooth(0,1,x-i),v=smooth(0,1,z-j);
 return mix(mix(hash(i,j,seed),hash(i+1,j,seed),u),mix(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v);
}
function spline(points){
 const result=[];
 const interp=(a,b,c,d,t)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
 for(let i=0;i<points.length-1;i++){
  const [a,b,c,d]=[points[Math.max(0,i-1)],points[i],points[i+1],points[Math.min(i+2,points.length-1)]];
  for(let j=0;j<5;j++){
   const t=j/5;
   result.push([interp(a[0],b[0],c[0],d[0],t),interp(a[1],b[1],c[1],d[1],t),mix(b[2],c[2],t)]);
  }
 }
 result.push(points.at(-1));
 return result;
}
export const stream=spline(channel).map(([x,z,y],index)=>({
 x,z,y,width:1.27+.28*Math.sin(index*.45)**2+.95*smooth(35,55,index)
}));
export function channelAt(x,z){
 let distance2=Infinity,level=0,width=0;
 for(let i=1;i<stream.length;i++){
  const a=stream[i-1],b=stream[i],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
  const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
  if(d<distance2){distance2=d;level=mix(a.y,b.y,t);width=mix(a.width,b.width,t)}
 }
 return {edge:Math.sqrt(distance2)-width,level};
}
export function pondDistance(x,z){
 const angle=Math.atan2((z-pond.z)/pond.rz,(x-pond.x)/pond.rx);
 return (Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz)-1)*7
   - .5*Math.sin(3*angle+.3)-.32*Math.sin(5*angle);
}
const hill=(x,z,cx,cz,w,h)=>h*Math.exp(-((x-cx)**2+(z-cz)**2)/(w*w));
export function createTerrain(seed){
 const phase=hash(7,8,seed)*1.3;
 function coast(x,z){
  const a=Math.atan2(z/.87,x);
  const cape=(34+3.5*Math.sin(2*a-.4)+2.5*Math.cos(4*a+.7))*(1-smooth(.31,.88,Math.sin(a)));
  const radius=51+cape+6.6*Math.sin(3*a+.5+phase)+4.3*Math.cos(5*a-.8)+3.1*Math.sin(7*a+phase)+2*Math.cos(11*a);
  return radius-Math.hypot(x,z/.87)+3.2*(noise(x*.11,z*.11,seed+20)-.5);
 }
 function sample(x,z){
  const shore=coast(x,z);
  const broad=noise(x*.057,z*.057,seed);
  const patch=noise(x*.14,z*.14,seed+33);
  const ridge=clamp(.5-.55*Math.sin(Math.atan2(z,x))+.19*Math.cos(x*.08));
  const rise=smooth(0,22,shore);
  let y=shore<0?Math.max(-13,shore*(.29+.08*ridge)):(.19+.085*ridge)*shore*(1-.65*rise);
  y+=rise*(2.4+broad*2.05+patch*.88+hill(x,z,-30,-21,17,8.2)+hill(x,z,23,-21,17,9.1)+hill(x,z,33,6,12,3.2)+hill(x,z,-28,16,18,2.1));
  const pool=pondDistance(x,z);
  if(pool<3.6){
   const bed=pond.level+clamp(pool*.36,-1.43,1.25);
   y=mix(bed,y,smooth(1.1,3.6,pool));
  }
  let wet=pool;
  if(x>-20&&x<23&&z>-13&&z<56){
   const creek=channelAt(x,z);
   const bed=creek.level+clamp(creek.edge*.48,-.68,1.05);
   const tidalFade=(1-smooth(-5,-1,shore))*(1-smooth(-.18,.65,creek.level));
   y=mix(bed,y,Math.max(tidalFade,smooth(.3,2.6,creek.edge)));
   wet=Math.min(wet,creek.edge);
  }
  return {y,shore,wet,patch,ridge};
 }
 return {sample};
}

export function terrainGeometry(THREE,terrain,shade){
 const e=terrain.extent??extent,n=terrain.segments??segments;
 const mesh=new THREE.PlaneGeometry(2*e,2*e,n,n);
 mesh.rotateX(-Math.PI/2);
 const positions=mesh.attributes.position;
 const colors=new Float32Array(positions.count*3),ecologyMask=new Float32Array(positions.count*2);
 const sand=new THREE.Color('#e6cd9e'),wet=new THREE.Color('#a3b18c');
 const moss=new THREE.Color('#829f65'),grass=new THREE.Color('#b2c988'),earth=new THREE.Color('#b3a078');
 const rock=new THREE.Color('#909286'),color=new THREE.Color();
 const elevations=new Float32Array(positions.count);
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),z=positions.getZ(i),s=terrain.sample(x,z);
  elevations[i]=s.y;positions.setY(i,s.y);
  const grove=shade(x,z);
  const leaf=smooth(.12,.88,s.patch);
  color.copy(moss).lerp(grass,leaf*.72+.20*(1-grove));
  color.multiplyScalar(1-.12*grove);
  const meadow=noise(x*.40,z*.40,73)*.62+noise(x*.16,z*.16,49)*.38;
  color.lerp(earth,smooth(.63,.91,meadow)*.24*(1-grove*.6));
  color.lerp(moss,smooth(.1,.38,meadow)*.38);
  const litter=noise(x*.64,z*.64,197)*.62+noise(x*.22,z*.22,39)*.38;
  color.lerp(earth,smooth(.52,.86,litter)*(.12+.32*grove));
  color.lerp(rock,smooth(.72,.94,s.ridge)*smooth(.66,.9,litter)*.22);
  if(s.wet<2.1)color.lerp(wet,(1-smooth(-.3,2.1,s.wet))*.78);
  if(s.shore<7){
   const bluff=smooth(.55,.94,s.ridge+.17*(s.patch-.5));
   const shoreColor=sand.clone().lerp(rock,bluff*.74);
   color.lerp(shoreColor,1-smooth(2.1,6.5,s.shore+s.patch*1.4));
  }
  if(terrain.experimental){
   // Weathered rock follows the smoothed gradient instead of individual face slopes.
   const cliff=smooth(.53,1.65,s.normalSlope??s.slope);
   const strata=.5+.5*Math.sin(s.y*1.9+x*.08-z*.06+noise(x*.14,z*.14,129)*2.2);
   color.lerp(earth,cliff*.22*(1-strata));
   color.lerp(rock,cliff*(.52+.35*strata)+smooth(38,52,s.y)*.06);
   color.lerp(moss,(.16+cliff*.36)*s.moisture*(1-strata));
   if(s.shore<6)color.lerp(sand,(1-cliff)*.25*(1-smooth(1,6,s.shore)));
   if(s.biome==='riverbank'||s.biome==='wetland')color.lerp(moss,.28+s.moisture*.24);
   if(s.waterLevel!==null)color.lerp(sand,.44).lerp(wet,.33);
   else if(s.wet<4)color.lerp(earth,(1-smooth(.05,4,s.wet))*.25).lerp(moss,(1-smooth(.3,4,s.wet))*.28);
   const snowMask=s.waterLevel===null&&s.shore>.8?(1-smooth(.45,1.65,s.normalSlope??s.slope))*(.55+.45*smooth(.24,.76,litter))*(1-grove*.38):0;
   ecologyMask[2*i]=snowMask;ecologyMask[2*i+1]=s.waterLevel===null&&s.shore>.8?(.45+.55*s.moisture):0;
  }
  color.multiplyScalar(.94+.12*s.patch);
  color.toArray(colors,3*i);
 }
 mesh.computeVertexNormals();
 mesh.setAttribute('color',new THREE.BufferAttribute(colors,3));
 mesh.setAttribute('ecologyMask',new THREE.BufferAttribute(ecologyMask,2));
 return {mesh,elevations};
}
