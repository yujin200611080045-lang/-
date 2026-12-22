import * as THREE from '../park-vendor/three.module.js';
// Retain the exact terrain topology and shared vertex buffers; only split the
// index lists for independent frustum culling. The source remains raycastable.
export function chunkSurface(geometry,material,tile=24){
 const root=new THREE.Group(),positions=geometry.attributes.position,bins=new Map(),index=geometry.index.array;
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2];
  const x=(positions.getX(a)+positions.getX(b)+positions.getX(c))/3,z=(positions.getZ(a)+positions.getZ(b)+positions.getZ(c))/3;
  const key=Math.floor(x/tile)+':'+Math.floor(z/tile);
  let bin=bins.get(key);if(!bin)bins.set(key,bin=[]);bin.push(a,b,c);
 }
 const point=new THREE.Vector3();
 for(const list of bins.values()){
  const geo=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(geometry.attributes))geo.setAttribute(name,attribute);
  geo.setIndex(list);const box=new THREE.Box3();
  for(const i of list)box.expandByPoint(point.fromBufferAttribute(positions,i));
  geo.boundingBox=box;geo.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
  const mesh=new THREE.Mesh(geo,material);mesh.matrixAutoUpdate=false;root.add(mesh);
 }
 return {root,dispose(){for(const mesh of root.children)mesh.geometry.dispose();root.clear()}};
}
