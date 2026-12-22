// Relative morph normals that are exactly zero add nothing to the base normal.
 // Keep target count, order, positions, weights, and expression bindings intact.
export function pruneZeroNormalMorphs(root){
 const checked=new WeakMap(),geometries=new Set();let removedGeometries=0,removedSlots=0;
 function zero(a){
  if(!a||a.itemSize!==3||!Number.isSafeInteger(a.count)||a.count<=0||typeof a.getX!=='function'||typeof a.getY!=='function'||typeof a.getZ!=='function')return false;
  if(checked.has(a))return checked.get(a);
  let result=true;
  for(let i=0;i<a.count;i++){if(a.getX(i)!==0||a.getY(i)!==0||a.getZ(i)!==0){result=false;break}}
  checked.set(a,result);return result;
 }
 root.traverse(n=>{const g=n.geometry;if(!n.isMesh||!g||geometries.has(g))return;geometries.add(g);
  const a=g.morphAttributes,position=a?.position,normal=a?.normal,vertices=g.attributes?.position?.count;
  // Do not change absolute morphs, normals-only morphs, mixed normal data,
  // color morph packing, malformed arrays, or geometry already used by a renderer.
  if(!g.morphTargetsRelative||!Array.isArray(position)||!position.length||!Array.isArray(normal)||normal.length!==position.length||a.color!==undefined||!Number.isSafeInteger(vertices)||vertices<=0)return;
  if(!position.every(p=>p?.count===vertices)||!normal.every(p=>p?.count===vertices&&zero(p)))return;
  delete a.normal;removedGeometries++;removedSlots+=normal.length;
 });
 return {removedGeometries,removedSlots};
}
