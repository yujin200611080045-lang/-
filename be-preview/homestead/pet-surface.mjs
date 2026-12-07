import * as THREE from '../park-vendor/three.module.js';

export const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,x){
 const t=clamp((x-a)/(b-a));return t*t*(3-2*t);
}

function ellipse(x,y,z,{cx,cy,cz,rx,ry,rz,tilt=0}){
 const c=Math.cos(tilt),s=Math.sin(tilt),dy=y-cy,dz=z-cz;
 x-=cx;y=dy*c-dz*s;z=dy*s+dz*c;
 const a=Math.hypot(x/rx,y/ry,z/rz),b=Math.hypot(x/(rx*rx),y/(ry*ry),z/(rz*rz));
 return b>1e-8?a*(a-1)/b:-Math.min(rx,ry,rz);
}
export function joinedField(volumes,grain){
 return (x,y,z)=>{
  let amount=Infinity;
  for(const volume of volumes){
   const next=ellipse(x,y,z,volume),blend=volume.blend??.08;
   const gap=Math.max(blend-Math.abs(amount-next),0)/blend;
   amount=Math.min(amount,next)-gap*gap*blend*.25;
  }
  if(grain)amount+=grain*.011*Math.sin(12*x+5*z)*Math.sin(13*y-3*z)*Math.sin(15*z+2*x);
  return amount;
 };
}
export function skinAttributes(geometry,weights){
 const positions=geometry.getAttribute('position');
 const indices=new Uint16Array(positions.count*4),factors=new Float32Array(indices.length);
 for(let i=0;i<positions.count;i++){
  const influences=weights(positions.getX(i),positions.getY(i),positions.getZ(i));
  const total=influences.reduce((sum,entry)=>sum+entry[1],0);
  for(const [k,[id,weight]] of influences.entries()){
   indices[i*4+k]=id;factors[i*4+k]=weight/total;
  }
 }
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
 geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(factors,4));
}
const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tetrahedra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
export function sculpt(field,bounds,step,pigment){
 const from=bounds[0],to=bounds[1];
 const n=from.map((value,i)=>Math.max(1,Math.ceil((to[i]-value)/step)));
 const stride=n[0]+1,plane=stride*(n[1]+1),size=plane*(n[2]+1);
 const values=new Float32Array(size);
 const point=id=>[from[0]+id%stride*step,from[1]+Math.floor(id/stride)%(n[1]+1)*step,from[2]+Math.floor(id/plane)*step];
 for(let i=0;i<size;i++)values[i]=field(...point(i));
 const positions=[],normals=[],colors=[],indices=[],vertices=new Map(),color=new THREE.Color();
 function edge(a,b){
  const lo=Math.min(a,b),hi=Math.max(a,b),key=lo*size+hi;
  if(vertices.has(key))return vertices.get(key);
  const A=point(a),B=point(b),t=values[a]/(values[a]-values[b]),[x,y,z]=A.map((value,i)=>lerp(value,B[i],t));
  const e=.0025,nx=field(x+e,y,z)-field(x-e,y,z),ny=field(x,y+e,z)-field(x,y-e,z),nz=field(x,y,z+e)-field(x,y,z-e);
  const length=Math.hypot(nx,ny,nz)||1,index=positions.length/3;
  positions.push(x,y,z);normals.push(nx/length,ny/length,nz/length);
  pigment(color,x,y,z,nx/length,ny/length,nz/length);colors.push(color.r,color.g,color.b);
  vertices.set(key,index);return index;
 }
 function triangle(a,b,c){
  const offset=a*3,u=b*3,v=c*3;
  const x=positions[u]-positions[offset],y=positions[u+1]-positions[offset+1],z=positions[u+2]-positions[offset+2];
  const dx=positions[v]-positions[offset],dy=positions[v+1]-positions[offset+1],dz=positions[v+2]-positions[offset+2];
  const outer=(y*dz-z*dy)*normals[offset]+(z*dx-x*dz)*normals[offset+1]+(x*dy-y*dx)*normals[offset+2];
  indices.push(a,outer>0?b:c,outer>0?c:b);
 }
 for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++){
  const id=i+j*stride+k*plane,cube=corners.map(([x,y,z])=>id+x+y*stride+z*plane);
  const sign=cube.map(index=>values[index]<0);
  if(sign.every(Boolean)||!sign.some(Boolean))continue;
  for(const tetra of tetrahedra){
   const inside=[],outside=[];
   for(const index of tetra)(sign[index]?inside:outside).push(cube[index]);
   if(inside.length===1)triangle(...outside.map(value=>edge(inside[0],value)));
   if(outside.length===1)triangle(...inside.map(value=>edge(outside[0],value)));
   if(inside.length===2){
    const [a,b]=inside,[c,d]=outside;
    const ac=edge(a,c),ad=edge(a,d),bc=edge(b,c),bd=edge(b,d);
    triangle(ac,ad,bc);triangle(bc,ad,bd);
   }
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setIndex(indices);
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 return geometry;
}
export function sweep(path,radius,pigment,segments=30,sides=14){
 const curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)),false,'centripetal');
 const frames=curve.computeFrenetFrames(segments,false),positions=[],colors=[],indices=[],color=new THREE.Color();
 for(let i=0;i<=segments;i++){
  const t=i/segments,p=curve.getPointAt(t),[r,h]=radius(t);
  for(let j=0;j<sides;j++){
   const angle=j/sides*Math.PI*2;
   const radial=frames.normals[i].clone().multiplyScalar(Math.cos(angle));
   radial.addScaledVector(frames.binormals[i],Math.sin(angle)*h);
   const at=p.clone().addScaledVector(radial,r);
   positions.push(at.x,at.y,at.z);
   pigment(color,t,angle,radial);colors.push(color.r,color.g,color.b);
   if(i){const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides,c=i*sides+j,d=i*sides+(j+1)%sides;indices.push(a,b,c,b,d,c)}
  }
 }
 for(const end of [0,segments]){
  const t=end/segments,p=curve.getPointAt(t),c=positions.length/3;
  positions.push(p.x,p.y,p.z);pigment(color,t,0,frames.normals[end]);colors.push(color.r,color.g,color.b);
  for(let j=0;j<sides;j++){
   const a=end*sides+j,b=end*sides+(j+1)%sides;
   if(end)indices.push(c,a,b);else indices.push(c,b,a);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setIndex(indices);
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
 return geometry;
}
export function lens(width,height,depth){
 const indices=[],vertices=[0,0,depth];const rings=5,sides=28;
 for(let ring=1;ring<=rings;ring++)for(let j=0;j<sides;j++){
  const angle=Math.PI*2*j/sides,t=ring/rings;
  vertices.push(width*t*Math.cos(angle),height*t*Math.sin(angle),depth*Math.sqrt(Math.max(0,1-t*t)));
  const a=1+(ring-1)*sides+j,b=1+(ring-1)*sides+(j+1)%sides;
  if(ring===1)indices.push(0,a,b);else indices.push(a-sides,a,b,b,b-sides,a-sides);
 }
 const geometry=new THREE.BufferGeometry();geometry.setIndex(indices);
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
 return geometry;
}
