import {gradingSites,gradeElevation} from './basement-grading.mjs?v=3';
import {excavationCells,clipTerrainTriangle} from './basement-excavation.mjs?v=2';
// Spatial bins bound clipping work to terrain faces close to a basement.
export function excavationIndex(cells,size=8){
 const bins=new Map();
 for(const c of cells){
  const a=c.pose.angle??((c.pose.turn??0)*Math.PI/2),co=Math.cos(a),si=Math.sin(a);
  const corners=[[c.x0,c.z0],[c.x0,c.z1],[c.x1,c.z0],[c.x1,c.z1]].map(([x,z])=>[c.pose.x+x*co+z*si,c.pose.z+z*co-x*si]);
  for(let x=Math.floor(Math.min(...corners.map(p=>p[0]))/size);x<=Math.floor(Math.max(...corners.map(p=>p[0]))/size);x++)
   for(let z=Math.floor(Math.min(...corners.map(p=>p[1]))/size);z<=Math.floor(Math.max(...corners.map(p=>p[1]))/size);z++){const k=x+':'+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(c)}
 }
 return triangle=>{const found=new Set();for(let x=Math.floor(Math.min(...triangle.map(p=>p[0]))/size);x<=Math.floor(Math.max(...triangle.map(p=>p[0]))/size);x++)for(let z=Math.floor(Math.min(...triangle.map(p=>p[1]))/size);z<=Math.floor(Math.max(...triangle.map(p=>p[1]))/size);z++)for(const c of bins.get(x+':'+z)??[])found.add(c);return [...found]};
}
// Keep original indexed vertices; append only vertices for clipped faces.
// Source attributes and indices are never mutated.
export function cutTerrainGeometry(THREE,source,buildings,terrain){
 const cuts=excavationCells(buildings),sites=gradingSites(buildings);if(!cuts.length&&!sites.length)return source;
 const query=excavationIndex(cuts),attrs=Object.entries(source.attributes),pos=source.attributes.position,extra=attrs.filter(([k])=>k!=='position');
 const graded=new Float32Array(pos.array);for(let i=0;i<pos.count;i++)graded[i*3+1]=gradeElevation(sites,pos.getX(i),pos.getZ(i),pos.getY(i),terrain);
 const additions=Object.fromEntries(attrs.map(([k])=>[k,[]])),indices=[];
 const read=i=>[pos.getX(i),pos.getZ(i),graded[i*3+1],...extra.flatMap(([,a])=>Array.from(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize)))];
 const append=p=>{const id=pos.count+additions.position.length/3;additions.position.push(p[0],p[2],p[1]);let n=3;for(const [k,a] of extra){additions[k].push(...p.slice(n,n+a.itemSize));n+=a.itemSize}return id};
 const index=source.index.array;
 for(let i=0;i<index.length;i+=3){
  const ids=[index[i],index[i+1],index[i+2]],near=query(ids.map(i=>[pos.getX(i),pos.getZ(i)]));
  if(!near.length){indices.push(...ids);continue}
  const triangle=ids.map(read),clipped=clipTerrainTriangle(triangle,near);
  if(clipped.length===1&&clipped[0]===triangle){indices.push(...ids);continue}
  for(const t of clipped)indices.push(...t.map(append));
 }
 const geometry=new THREE.BufferGeometry();
 for(const [k,a] of attrs){const data=new a.array.constructor(a.array.length+additions[k].length);data.set(k==='position'?graded:a.array);data.set(additions[k],a.array.length);geometry.setAttribute(k,new THREE.BufferAttribute(data,a.itemSize,a.normalized))}
 geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
