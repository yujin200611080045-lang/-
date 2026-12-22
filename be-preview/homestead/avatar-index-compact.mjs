// Compact indexed morph geometry before rendering, without welding vertices,
// changing triangle order, morph target numbering, weights or vertex values.
// Only plain tightly packed CPU attributes are supported; otherwise skip.
export function compactIndexedMorphs(root,makeAttribute){
 const candidates=new Set(),excluded=new Set();const details=[];
 root.traverse(n=>{const g=n.geometry;if(!g)return;if(n.isMesh&&!n.isInstancedMesh&&!g.isInstancedBufferGeometry)candidates.add(g);else excluded.add(g)});
 const valid=(a,count)=>a?.isBufferAttribute===true&&!a.isInterleavedBufferAttribute&&!a.isInstancedBufferAttribute&&!a.isGLBufferAttribute&&!a.isFloat16BufferAttribute&&a.count===count&&Number.isInteger(a.itemSize)&&a.itemSize>0&&ArrayBuffer.isView(a.array)&&!(a.array instanceof DataView)&&a.array.length===count*a.itemSize;
 function copy(a,ids){
  const arr=new a.array.constructor(ids.length*a.itemSize);
  for(let j=0;j<ids.length;j++)for(let k=0;k<a.itemSize;k++)arr[j*a.itemSize+k]=a.array[ids[j]*a.itemSize+k];
  const b=makeAttribute(arr,a.itemSize,a.normalized);b.name=a.name;b.gpuType=a.gpuType;if(a.usage!==undefined)b.setUsage(a.usage);return b;
 }
 let before=0,after=0,changed=0,positionMorphBytesBefore=0,positionMorphBytesAfter=0;
 for(const g of candidates){
  if(excluded.has(g)||!g.morphTargetsRelative||!g.morphAttributes?.position?.length)continue;
  const n=g.attributes?.position?.count,idx=g.index;
  if(!Number.isSafeInteger(n)||n<1||!idx||!valid(idx,idx.count)||idx.itemSize!==1||idx.normalized||!idx.count||idx.count%3!==0||!(idx.array instanceof Uint8Array||idx.array instanceof Uint16Array||idx.array instanceof Uint32Array))continue;
  const attrs=Object.entries(g.attributes),morphs=Object.entries(g.morphAttributes);
  if(!attrs.every(([,a])=>valid(a,n))||!morphs.every(([,list])=>Array.isArray(list)&&list.every(a=>valid(a,n))))continue;
  const flags=new Uint8Array(n);let invalid=false;
  for(const i of idx.array){if(i>=n){invalid=true;break}flags[i]=1}
  if(invalid)continue;
  const ids=[];for(let i=0;i<n;i++)if(flags[i])ids.push(i);
  if(!ids.length)continue;
  before+=n;after+=ids.length;
  const morphSize=g.morphAttributes.position.reduce((s,a)=>s+a.array.byteLength,0);positionMorphBytesBefore+=morphSize;
  // Do not allocate replacement arrays unless savings exceed 10%.
  if(ids.length>=n*.9){after+=n-ids.length;positionMorphBytesAfter+=morphSize;details.push({before:n,after:n,compacted:false});continue}
  const remap=new Uint32Array(n);ids.forEach((i,j)=>{remap[i]=j});
  const newIndex=new idx.array.constructor(idx.count);for(let i=0;i<idx.count;i++)newIndex[i]=remap[idx.array[i]];
  const newAttrs=attrs.map(([k,a])=>[k,copy(a,ids)]);
  const newMorphs=morphs.map(([k,list])=>[k,list.map(a=>copy(a,ids))]);
  const newIdx=makeAttribute(newIndex,1,false);newIdx.name=idx.name;newIdx.gpuType=idx.gpuType;if(idx.usage!==undefined)newIdx.setUsage(idx.usage);
  // Same number and order of indices; groups and draw ranges remain valid.
  // Existing bounds are conservative and remain valid; null bounds stay null.
  for(const [k,a] of newAttrs)g.setAttribute(k,a);
  for(const [k,list] of newMorphs)g.morphAttributes[k]=list;
  g.setIndex(newIdx);changed++;positionMorphBytesAfter+=g.morphAttributes.position.reduce((s,a)=>s+a.array.byteLength,0);details.push({before:n,after:ids.length,compacted:true});
 }
 return {changed,before,after,positionMorphBytesBefore,positionMorphBytesAfter,details};
}
