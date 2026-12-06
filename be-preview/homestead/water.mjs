import * as THREE from '../park-vendor/three.module.js';
import {extent,segments,pond,pondDistance,stream} from './terrain.mjs?v=5';

const vertex=`
 attribute float floorHeight;
 attribute float current;
 varying vec3 vPoint;
 varying float vDepth;
 varying float vChannel;
 void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  vPoint=world.xyz;
  vDepth=floorHeight;
  vChannel=current;
  gl_Position=projectionMatrix*viewMatrix*world;
 }
`;
const fragment=`
 uniform float time;
 uniform bool sea;
 uniform bool firstPerson;
 uniform vec3 shallowColor;
 uniform vec3 deepColor;
 uniform vec3 foamColor;
 varying vec3 vPoint;
 varying float vDepth;
 varying float vChannel;

 void main(){
  vec2 p=vPoint.xz;
  float depth=max(vDepth,0.);
  float reach=sea?smoothstep(.13,10.,depth):smoothstep(.08,1.45,depth);
  float t=time*(sea?1.:.68);
  float warp=sin(p.x*.11-p.y*.08+t*.16)+.55*sin(p.x*.19+p.y*.13-t*.35);
  float swell=sin(p.x*.47+p.y*.69+t*1.75+warp*1.26);
  float light=sin(p.x*.83-p.y*.24+t*.76+swell*.64+warp*.86);
  float lace=sin(p.x*.39-p.y*.54-t*1.1+sin(p.y*.62+t*.9)*.45+warp*.72);
  vec3 color=mix(shallowColor,deepColor,reach);
  color=mix(color,foamColor,.025*light+.035);
  float shimmer=smoothstep(.82,1.,swell)*smoothstep(-.16,.85,light+warp*.48);
  color=mix(color,foamColor,shimmer*(sea?.081:.23));
  if(!sea){
   float currentWave=sin(vChannel*.70-t*7.+light*.6)*sin(p.x*1.81+p.y*.38);
   color=mix(color,foamColor,smoothstep(.74,1.,currentWave)*.32);
   float mirror=smoothstep(.24,.8,sin(p.x*.29+p.y*.23+lace*.22))*(1.-reach*.52);
   color=mix(color,deepColor,mirror*.21);
  }
  float crest=(depth-.32-.17*swell)*5.8;
  float trailing=(depth-.91-.17*lace)*6.5;
  float stripe=exp(-crest*crest);
  float second=exp(-trailing*trailing);
  float breakUp=smoothstep(-.62,.62,light*.75+lace*.48);
  float foam=sea?(stripe*.65+second*.16)*breakUp:stripe*.17*breakUp;
  color=mix(color,foamColor,foam);
  float alpha=sea?mix(.35,.995,smoothstep(0.,7.9,depth)):mix(.56,.88,reach)*smoothstep(-.02,.55,vPoint.y);
  float distanceToCamera=distance(cameraPosition,vPoint);
  float air=firstPerson?smoothstep(36.,139.,distanceToCamera):smoothstep(685.,1040.,distanceToCamera)*.68;
  color=mix(color,vec3(.468,.698,.731),air);
  gl_FragColor=vec4(color,max(alpha,foam*.92*(sea?1.:smoothstep(-.02,.55,vPoint.y))));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
function surface(mesh,time,sea,firstPerson){
 const material=new THREE.ShaderMaterial({
  vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,
  uniforms:{
   time,sea:{value:sea},firstPerson,
   shallowColor:{value:new THREE.Color(sea?'#8ddbd0':'#92cabb')},
   deepColor:{value:new THREE.Color(sea?'#559fb5':'#498e88')},
   foamColor:{value:new THREE.Color(sea?'#f4f5dc':'#e2eee1')},
  }
 });
 const water=new THREE.Mesh(mesh,material);
 water.renderOrder=sea?1:2;
 return water;
}
function addDepth(geometry,terrain,level){
 const pos=geometry.attributes.position,depth=new Float32Array(pos.count);
 for(let i=0;i<pos.count;i++)depth[i]=level(i)-terrain.sample(pos.getX(i),pos.getZ(i)).y;
 geometry.setAttribute('floorHeight',new THREE.BufferAttribute(depth,1));
}
export function createWater(world,elevations,time){
 const root=new THREE.Group(),firstPerson={value:false};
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
 root.add(surface(ocean,time,true,firstPerson));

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
 function dispose(){
  for(const mesh of root.children){mesh.geometry.dispose();mesh.material.dispose()}
 }
 return {root,dispose,setFirstPerson(value){firstPerson.value=value}};
}
