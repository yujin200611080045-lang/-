// Geometry identity belongs to the source lease unless a consumer can edit it.
export function avatarGeometryPolicy(root){
 const privateGeometry=new Set(),mutableFace=new Set(),sourceGeometry=new Set();
 root.traverse(n=>{
  if(!n.isMesh||!n.geometry)return;
  const g=n.geometry;sourceGeometry.add(g);
  if([].concat(n.material??[]).some(m=>/EyeIris|EyeHighlight|EyeWhite|FaceEyeline/.test(m?.name??''))){mutableFace.add(g);privateGeometry.add(g)}
  if(n.isSkinnedMesh){for(let p=n;p;p=p.parent){if(p.name==='Body'){privateGeometry.add(g);break}if(p===root)break}}
  if(n.isInstancedMesh||g.isInstancedBufferGeometry)privateGeometry.add(g);
 });
 return {privateGeometry,mutableFace,sourceGeometry};
}
