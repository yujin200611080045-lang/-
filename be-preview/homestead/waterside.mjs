import * as THREE from '../park-vendor/three.module.js';
import {watersidePlacements} from './waterside-data.mjs?v=1';
// Compact opaque hand-built meshes: no transparent leaf cards, no per-plant tick.
function geometry(kind){
 const pos=[],cols=[],color=new THREE.Color();
 function tri(a,b,c,pigment){color.set(pigment);for(const p of [a,b,c]){pos.push(...p);cols.push(color.r,color.g,color.b)}}
 function blade(a,h,b,w,pigment){
  const dx=Math.cos(a),dz=Math.sin(a),l=[-.5*w*dz,0,.5*w*dx],r=[.5*w*dz,0,-.5*w*dx];
  const mid=[dx*b*.48,h*.53,dz*b*.48],q=[mid[0]+w*.26*dz,mid[1],mid[2]-w*.26*dx],p=[mid[0]-w*.26*dz,mid[1],mid[2]+w*.26*dx];
  tri(l,r,p,pigment);tri(r,q,p,pigment);tri(p,q,[b*dx,h,b*dz],pigment);
 }
 function disk(x,y,z,r,segments,pigment,arc=Math.PI*2){
  for(let j=0;j<segments;j++){const a=.30+arc*j/segments,b=.30+arc*(j+1)/segments;tri([x,y+.012,z],[x+r*Math.cos(b),y,z+r*Math.sin(b)],[x+r*Math.cos(a),y,z+r*Math.sin(a)],pigment)}
 }
 if(kind==='lily'||kind==='duckweed'){
  const lily=kind==='lily';
  for(let i=0;i<(lily?3:6);i++){const a=i*2.399,r=lily?.29:.12;disk(Math.cos(a)*r,.01+i*.003,Math.sin(a)*r,lily?.26:.075,lily?10:5,i%2?'#709a5d':'#8daf65',lily?5.5:Math.PI*2)}
  if(lily){for(let i=0;i<7;i++){const a=i*Math.PI*2/7,dx=Math.cos(a),dz=Math.sin(a);tri([0,.045,0],[dx*.16-dz*.045,.095,dz*.16+dx*.045],[dx*.23,.16,dz*.23], '#efd9e6');tri([0,.045,0],[dx*.23,.16,dz*.23],[dx*.16+dz*.045,.095,dz*.16-dx*.045],'#fff0ec')}disk(0,.105,0,.054,7,'#e8bd65')}
 }else{
  const tall=kind==='reed'||kind==='cattail',low=kind==='watergrass';
  for(let i=0;i<(tall?6:5);i++)blade(i*2.399,(tall?1.05:low?.35:.62)*(1+.15*(i%3)),tall?.31:.30,tall?.10:.085,i%2?'#819e59':'#5d8c58');
  if(tall)for(let k=0;k<2;k++){const x=(k-.5)*.23,z=k*.13,h=1.12+k*.28;
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5,b=(i+1)*Math.PI*2/5;
    const ring=(y,r,a)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
    const bar=(y0,y1,r,c)=>{tri(ring(y0,r,a),ring(y1,r,a),ring(y1,r,b),c);tri(ring(y0,r,a),ring(y1,r,b),ring(y0,r,b),c)};
    bar(0,h,.023,'#81945d');bar(h-.13,h+.13,kind==='cattail'?.068:.040,kind==='cattail'?'#92704d':'#c2ae74');
   }
  }
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.computeVertexNormals();return geo;
}
export function createWaterside(world,covered=()=>false){
 const root=new THREE.Group(),batches=new Map(),geometries=new Map(),material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),stoneMat=new THREE.MeshLambertMaterial({color:'#a49e84'});
 const placements=watersidePlacements(world.terrain,world.seed).filter(p=>!covered(p)),dummy=new THREE.Object3D(),lowBins=new Map(),lowMeshes=[];
 const position=new THREE.Vector3(),normal=new THREE.Vector3(),normalMatrix=new THREE.Matrix3(),rockColor=new THREE.Color('#a49e84');
 for(const p of placements){const x=Math.floor(p.x/32),z=Math.floor(p.z/32),key=p.kind+':'+x+':'+z;if(!batches.has(key))batches.set(key,{kind:p.kind,x:(x+.5)*32,z:(z+.5)*32,rows:[]});batches.get(key).rows.push(p)}
 for(const batch of batches.values()){
  const {kind,rows}=batch;
  if(!geometries.has(kind))geometries.set(kind,kind==='pebble'?new THREE.IcosahedronGeometry(1,1):geometry(kind));
  const mesh=new THREE.InstancedMesh(geometries.get(kind),kind==='pebble'?stoneMat:material,rows.length);
  for(let i=0;i<rows.length;i++){const p=rows[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.angle,0);dummy.scale.setScalar(p.scale);if(kind==='pebble')dummy.scale.set(.32*p.scale,.14*p.scale,.25*p.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}
  mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false;mesh.visible=false;root.add(mesh);batch.mesh=mesh;
  // In low quality, statically combine very small plants within the same 32m
  // patch, avoiding a draw for every species while retaining every placement.
  const key=batch.x+':'+batch.z;
  if(!lowBins.has(key))lowBins.set(key,{x:batch.x,z:batch.z,pos:[],normal:[],colors:[]});
  const low=lowBins.get(key),g=mesh.geometry,idx=g.index,attr=g.attributes;
  const matrix=new THREE.Matrix4();
  for(let i=0;i<rows.length;i++){
   mesh.getMatrixAt(i,matrix);normalMatrix.getNormalMatrix(matrix);
   for(let j=0;j<(idx?.count??attr.position.count);j++){
    const v=idx?idx.getX(j):j;
    position.fromBufferAttribute(attr.position,v).applyMatrix4(matrix);normal.fromBufferAttribute(attr.normal,v).applyMatrix3(normalMatrix).normalize();
    low.pos.push(position.x,position.y,position.z);low.normal.push(normal.x,normal.y,normal.z);
    low.colors.push(attr.color?.getX(v)??rockColor.r,attr.color?.getY(v)??rockColor.g,attr.color?.getZ(v)??rockColor.b);
   }
  }
 }
 for(const low of lowBins.values()){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(low.pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(low.normal,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(low.colors,3));geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,material);mesh.visible=false;mesh.matrixAutoUpdate=false;root.add(mesh);lowMeshes.push({mesh,x:low.x,z:low.z});
 }
 lowBins.clear();
 let prev=null;
 function update(p,profile){
  if(prev&&Math.hypot(p.x-prev.x,p.z-prev.z,p.zoom-prev.zoom)<2&&prev.firstPerson===p.firstPerson&&prev.profile===profile)return;
  prev={...p,profile};
  const low=profile.density<.6;
  const visible=b=>p.zoom<78&&Math.hypot(b.x-p.x,b.z-p.z)<(p.firstPerson?Math.min(low?29:44,profile.far):p.zoom+17);
  for(const b of batches.values())b.mesh.visible=!low&&visible(b);
  for(const b of lowMeshes)b.mesh.visible=low&&visible(b);
 }
 return {root,update,stats:()=>Object.fromEntries([...new Set(placements.map(p=>p.kind))].map(k=>[k,placements.filter(p=>p.kind===k).length])),dispose(){for(const b of batches.values())b.mesh.dispose();for(const g of geometries.values())g.dispose();for(const b of lowMeshes)b.mesh.geometry.dispose();material.dispose();stoneMat.dispose();root.clear()}};
}
