import {chunkSurface} from './surface-chunks.mjs';
import * as THREE from '../park-vendor/three.module.js';
import {pond,pondDistance,stream} from './terrain.mjs?v=6';

const vertex=`
 uniform float time;
 uniform bool sea;
 attribute float floorHeight;
 attribute float current;
 attribute float cascade;
 varying vec3 vPoint;
 varying float vDepth;
 varying float vChannel;
 varying vec3 vRipples;
 varying float vCascade;
 void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  vPoint=world.xyz;
  vDepth=floorHeight;
  vChannel=current;vCascade=cascade;
  float t=time*(sea?.46:.70);
  vec2 p=world.xz;
  float bend=sin(p.x*.067+p.y*.102+t*.27);
  float wave=sin(p.x*.22+p.y*.31+t*.61+bend*1.6);
  vRipples=vec3(bend,wave,sin(p.x*.51-p.y*.17-t*.83+wave*.75));
  gl_Position=projectionMatrix*viewMatrix*world;
 }
`;
const fragment=`
 uniform float time;
 uniform bool sea;
 uniform bool firstPerson;
 uniform float waterLight;
 uniform float ice;
 uniform float rain;
 uniform vec3 shallowColor;
 uniform vec3 deepColor;
 uniform vec3 foamColor;
 varying vec3 vPoint;
 varying float vDepth;
 varying float vChannel;
 varying vec3 vRipples;
 varying float vCascade;

 void main(){
  vec2 p=vPoint.xz;
  float depth=max(vDepth,0.);
  if(vDepth<-.025)discard;
  float reach=sea?smoothstep(.06,8.,depth):smoothstep(.025,2.45,depth);
  float t=time*(sea?.46:.70);
  // Low-frequency, nonparallel ripples with varying wavelength; no tiled rows of glints.
  // Broad waves are interpolated from vertices; only near water gets a fine ripple.
  float bend=vRipples.x,wave=vRipples.y,crossWave=vRipples.z;
  float detail=firstPerson?sin(p.x*.93+p.y*.57+t*.36+bend*1.7):0.;
  float d2=dot(cameraPosition-vPoint,cameraPosition-vPoint);
  float clarity=firstPerson?1.-smoothstep(500.,10000.,d2):.12;
  vec3 color=mix(shallowColor,deepColor,reach);
  if(sea){
   // Pale sandy turquoise shallows are shaded directly rather than alpha blending the full ocean.
   color=mix(vec3(.69,.66,.44),color,smoothstep(0.,1.38,depth));
   if(vDepth<-.025)discard;
  }
  float glint=smoothstep(.59,.98,wave*.52+crossWave*.35+detail*.13)*clarity;
  color=mix(color,foamColor,.035*glint+.018+(.010*wave+.010*crossWave)*clarity);
  if(!sea){
   float flow=sin(vChannel*.82-t*(5.2+vCascade*3.)+crossWave*.6);
   color=mix(color,foamColor,smoothstep(.74,.99,flow)*.085*clarity);
  }
  float crest=1.-smoothstep(.08,.28,abs(depth-.24-wave*.075));
  float foam=crest*smoothstep(-.35,.65,crossWave+bend*.33)*(sea?.37:.105);
  foam=max(foam,vCascade*(.26+.58*smoothstep(-.15,.85,crossWave+wave*.3)));
  color=mix(color,foamColor,foam);
  if(!sea){
   float shallows=1.-smoothstep(.09,.68,depth);
   color=mix(color,vec3(.52,.67,.48),shallows*.22);
   float iceEdge=ice*shallows*(1.-vCascade)*smoothstep(-.65,.60,bend);
   color=mix(color,vec3(.69,.80,.82),iceEdge*.73);
   color=mix(color,foamColor,rain*clarity*max(0.,detail*.35+crossWave*.35-.38)*.17);
  }
  if(!sea&&vCascade>.01)color=mix(color,vec3(.69,.87,.84),vCascade*smoothstep(.35,.85,crossWave)*.14);
  // Approximate sky reflection at grazing angles without an extra render pass.
  float grazing=1.-clamp(abs(cameraPosition.y-vPoint.y)/sqrt(max(d2,.01)),0.,1.);
  color=mix(color,vec3(.54,.77,.78),grazing*grazing*.12);
  float air=firstPerson?smoothstep(1296.,19321.,d2):smoothstep(469225.,1081600.,d2)*.68;
  color=mix(color,vec3(.468,.698,.731),air);
  color *= waterLight;
  float alpha=sea?1.:mix(.57,.86,reach)*smoothstep(-.02,.55,vPoint.y);
  gl_FragColor=vec4(color,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
function surface(mesh,time,sea,firstPerson){
 if(!mesh.attributes.cascade)mesh.setAttribute('cascade',new THREE.BufferAttribute(new Float32Array(mesh.attributes.position.count),1));
 const material=new THREE.ShaderMaterial({
  vertexShader:vertex,fragmentShader:fragment,transparent:!sea,depthWrite:sea,
  uniforms:{
   time,sea:{value:sea},firstPerson,waterLight:{value:1},ice:{value:0},rain:{value:0},
   shallowColor:{value:new THREE.Color(sea?'#a1dfd3':'#b5ded0')},
   deepColor:{value:new THREE.Color(sea?'#68aec0':'#397d86')},
   foamColor:{value:new THREE.Color(sea?'#f4f5dc':'#e2eee1')},
  }
 });
 const water=new THREE.Mesh(mesh,material);
 water.renderOrder=sea?0:2;
 return water;
}
function addDepth(geometry,terrain,level){
 const pos=geometry.attributes.position,depth=new Float32Array(pos.count);
 for(let i=0;i<pos.count;i++)depth[i]=level(i)-terrain.sample(pos.getX(i),pos.getZ(i)).y;
 geometry.setAttribute('floorHeight',new THREE.BufferAttribute(depth,1));
}
export function createWater(world,elevations,time){
 const root=new THREE.Group(),firstPerson={value:false};
 const extent=world.terrain.extent??118,segments=world.terrain.segments??166;
 const ocean=new THREE.PlaneGeometry(extent*2,extent*2,segments,segments).rotateX(-Math.PI/2);
 const oceanPosition=ocean.attributes.position;
 const oceanDepth=Float32Array.from(elevations,y=>-y);
 // Stretch the perimeter into open water without adding tessellation beyond the coast.
 for(let i=0;i<oceanPosition.count;i++){
  const x=oceanPosition.getX(i),z=oceanPosition.getZ(i);
  if(Math.abs(x)>extent-.01||Math.abs(z)>extent-.01){
   if(Math.abs(x)>extent-.01)oceanPosition.setX(i,Math.sign(x)*780);
   if(Math.abs(z)>extent-.01)oceanPosition.setZ(i,Math.sign(z)*780);
   oceanDepth[i]=11;
  }
 }
 const seaFaces=[],seaIndex=ocean.index.array;
 for(let i=0;i<seaIndex.length;i+=3){
  const a=seaIndex[i],b=seaIndex[i+1],c=seaIndex[i+2];
  if(Math.max(oceanDepth[a],oceanDepth[b],oceanDepth[c])>=0)seaFaces.push(a,b,c);
 }
 ocean.setIndex(seaFaces);
 ocean.setAttribute('floorHeight',new THREE.BufferAttribute(oceanDepth,1));
 ocean.setAttribute('current',new THREE.BufferAttribute(new Float32Array(elevations.length),1));
 const oceanSurface=surface(ocean,time,true,firstPerson);
 const oceanChunks=chunkSurface(ocean,oceanSurface.material,28);
 oceanChunks.root.visible=false;root.add(oceanSurface,oceanChunks.root);

 let spray=null,sprayGeo=null,sprayMat=null,sprayData=null,foamRings=null,ringGeo=null,ringMat=null,inlandSurface=null,inlandChunks=null,fallPools=[],lastFx=-Infinity;
 if(world.terrain.experimental){
  const {ys,levels,edges,flows,shores,side,step}=world.terrain.grid;
  const positions=new Float32Array(ys.length*3),depth=new Float32Array(ys.length),cascade=new Float32Array(ys.length),indices=[];
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const k=j*side+i,x=i*step-extent,z=j*step-extent;
   const valid=Number.isFinite(levels[k])&&levels[k]>.03&&shores[k]>-.5;
   const level=valid?levels[k]:ys[k]-.3;
   positions.set([x,level+.025,z],k*3);depth[k]=valid?edges[k]>.12?Math.min(level-ys[k],.12-edges[k]):level-ys[k]:-.3;
   if(valid){const info=world.terrain.hydrology(x,z);if(info?.kind==='river'){
    const f=world.terrain.falls.find(f=>Math.hypot(f.x-x,f.z-z)<f.width+2);
    if(f&&f.id.startsWith(info.id+'-'))cascade[k]=Math.max(0,1-Math.hypot(f.x-x,f.z-z)/(f.width+2));
   }}
  }
  for(let j=0;j<side-1;j++)for(let i=0;i<side-1;i++){
   const k=j*side+i;
   for(const tri of [[k,k+side,k+1],[k+side,k+side+1,k+1]])if(tri.some(v=>depth[v]>.015))indices.push(...tri);
  }
  const inland=new THREE.BufferGeometry();
  inland.setAttribute('position',new THREE.BufferAttribute(positions,3));inland.setAttribute('floorHeight',new THREE.BufferAttribute(depth,1));inland.setAttribute('current',new THREE.BufferAttribute(flows,1));inland.setAttribute('cascade',new THREE.BufferAttribute(cascade,1));inland.setIndex(indices);inland.computeBoundingSphere();
  inlandSurface=surface(inland,time,false,firstPerson);inlandChunks=chunkSurface(inland,inlandSurface.material,48);
  inlandChunks.root.visible=false;
  for(const part of inlandChunks.root.children)part.renderOrder=2;
  root.add(inlandSurface,inlandChunks.root);
  fallPools=world.terrain.falls.map(f=>({...f,pool:world.terrain.waterAt(f.b.x,f.b.z)})).filter(f=>f.pool);
  sprayGeo=new THREE.BufferGeometry();sprayData=new Float32Array(world.terrain.falls.length*10*3);sprayGeo.setAttribute('position',new THREE.BufferAttribute(sprayData,3));
  // Small, soft round droplets; no billboard texture or high-overdraw fog volume.
  sprayMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},
   vertexShader:'void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(105./max(1.,-p.z),1.,8.);gl_Position=projectionMatrix*p;}',
   fragmentShader:'void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.92,.99,.98,(1.-smoothstep(.12,.5,r))*.55);}'});
  spray=new THREE.Points(sprayGeo,sprayMat);spray.frustumCulled=false;spray.visible=false;root.add(spray);
  ringGeo=new THREE.RingGeometry(.84,1,20).rotateX(-Math.PI/2);
  ringMat=new THREE.MeshBasicMaterial({color:'#dbf3e9',transparent:true,opacity:.32,depthWrite:false});
  foamRings=new THREE.InstancedMesh(ringGeo,ringMat,world.terrain.falls.length*2);foamRings.frustumCulled=false;foamRings.renderOrder=3;foamRings.visible=false;root.add(foamRings);
 }else{
 const pool=new THREE.PlaneGeometry(pond.rx*2.35,pond.rz*2.5,34,32).rotateX(-Math.PI/2).translate(pond.x,pond.level,pond.z);
 addDepth(pool,world.terrain,()=>pond.level);
 // The banks clip against the terrain depth. A coarse mask keeps the pool out of adjacent low ground.
 const poolPos=pool.attributes.position;
 const indices=pool.index.array,filtered=[];
 for(let i=0;i<indices.length;i+=3){
  const ids=indices.subarray(i,i+3);
  if(ids.some(index=>pondDistance(poolPos.getX(index),poolPos.getZ(index))<.24))filtered.push(...ids);
 }
 pool.setIndex(filtered);
 pool.setAttribute('current',new THREE.BufferAttribute(new Float32Array(poolPos.count),1));
 root.add(surface(pool,time,false,firstPerson));

 const points=[],flow=[],triangles=[];
 const columns=6;
 let traveled=0;
 for(let i=0;i<stream.length;i++){
  const a=stream[Math.max(0,i-1)],b=stream[i],c=stream[Math.min(stream.length-1,i+1)];
  const length=Math.hypot(c.x-a.x,c.z-a.z);
  if(i)traveled+=Math.hypot(b.x-a.x,b.z-a.z);
  if(i>0&&b.y<-.25)break;
  for(let j=0;j<=columns;j++){
   const distance=(j/columns*2-1)*(b.width+.19);
   points.push(b.x+distance*(c.z-a.z)/length,b.y+.016,b.z-distance*(c.x-a.x)/length);
   flow.push(traveled);
   if(i&&j){
    const q=i*(columns+1)+j;
    triangles.push(q-columns-2,q-1,q,q-columns-2,q,q-columns-1);
   }
  }
 }
 const creek=new THREE.BufferGeometry();
 creek.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 creek.setAttribute('current',new THREE.Float32BufferAttribute(flow,1));
 creek.setIndex(triangles);
 addDepth(creek,world.terrain,i=>points[i*3+1]);
 root.add(surface(creek,time,false,firstPerson));
 }
 const stamp=new THREE.Object3D();let climateKey=null;
 function update(position,profile,reduced,preview){
  const climate=preview??world.climate?.();
  if(climate&&world.terrain.experimental&&climate!==climateKey){climateKey=climate;for(const m of [oceanSurface,inlandSurface].filter(Boolean)){
   const u=m.material.uniforms;u.waterLight.value=.38+.62*climate.daylight;u.ice.value=climate.snow*.88;u.rain.value=climate.raining?1:0;
  }}
  if(!spray)return;
  const active=!reduced&&position.zoom<65;
  if(!active){spray.visible=foamRings.visible=false;lastFx=-Infinity;return}
  if(time.value-lastFx<.067)return;lastFx=time.value;
  let n=0,rings=0;const count=profile.density>.65?10:5;
  for(const f of fallPools){
   if(Math.hypot(f.b.x-position.x,f.b.z-position.z)>32)continue;
   const pool=f.pool;
   for(let i=0;i<2;i++){
    const t=(time.value*.48+i*.5)%1,r=.3+t*Math.min(1.2,f.width*.6);
    stamp.position.set(f.b.x,pool.level+.055,f.b.z);stamp.scale.set(r,1,r);stamp.updateMatrix();foamRings.setMatrixAt(rings++,stamp.matrix);
   }
   for(let i=0;i<count;i++){
    const t=(time.value*.65+i/count)%1,a=i*2.399,r=.35+t*1.2;
    sprayData.set([f.b.x+Math.cos(a)*r,pool.level+.1+Math.sin(t*Math.PI)*1.2,f.b.z+Math.sin(a)*r],n*3);n++;
   }
  }
  spray.visible=n>0;foamRings.visible=rings>0;
  sprayGeo.setDrawRange(0,n);foamRings.count=rings;
  // No waterfall in range: do not upload empty effects buffers. When visible,
  // upload only the populated prefix, not the full island-wide allocation.
  if(n){const attribute=sprayGeo.attributes.position;attribute.clearUpdateRanges();attribute.addUpdateRange(0,n*3);attribute.needsUpdate=true}
  if(rings){const attribute=foamRings.instanceMatrix;attribute.clearUpdateRanges();attribute.addUpdateRange(0,rings*16);attribute.needsUpdate=true}
 }
 function dispose(){
  foamRings?.dispose();inlandChunks?.dispose();oceanChunks.dispose();ocean.dispose();oceanSurface.material.dispose();sprayGeo?.dispose();sprayMat?.dispose();
  for(const mesh of root.children){if(mesh.isMesh&&mesh!==oceanSurface){mesh.geometry.dispose();mesh.material.dispose()}}
 }
 return {root,dispose,update,setFirstPerson(value){firstPerson.value=value;oceanSurface.visible=!value;oceanChunks.root.visible=value;if(inlandSurface){inlandSurface.visible=!value;inlandChunks.root.visible=value}}};
}
