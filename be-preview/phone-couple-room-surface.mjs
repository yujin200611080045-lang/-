import * as T from './park-vendor/three.module.js';

// Constant-radius rounded solids, with matching analytic normals on face seams.
export function roundedSolid(w,h,d,r=.045){
 const half=[w/2,h/2,d/2];r=Math.max(.0001,Math.min(r,...half.map(v=>v*.98)));
 const inner=half.map(v=>v-r),positions=[],normals=[],indices=[];
 const samples=a=>[...new Set([-a,-a+r*.18,-a+r*.42,-a+r*.70,-a+r,0,a-r,a-r*.70,a-r*.42,a-r*.18,a])].sort((a,b)=>a-b);
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const u=(axis+1)%3,v=(axis+2)%3,us=samples(half[u]),vs=samples(half[v]),offset=positions.length/3;
  for(const vv of vs)for(const uu of us){
   const p=[0,0,0];p[axis]=sign*half[axis];p[u]=uu;p[v]=vv;
   const center=p.map((n,i)=>Math.max(-inner[i],Math.min(inner[i],n)));
   const n=p.map((x,i)=>x-center[i]),length=Math.hypot(...n)||1;
   normals.push(...n.map(x=>x/length));positions.push(...center.map((x,i)=>x+r*n[i]/length));
  }
  for(let j=0;j<vs.length-1;j++)for(let i=0;i<us.length-1;i++){
   const a=offset+j*us.length+i,b=a+1,c=a+us.length,e=c+1;
   if(sign>0)indices.push(a,b,e,a,e,c);else indices.push(a,e,b,a,c,e);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setIndex(indices);g.computeBoundingBox();return g;
}

// Upholstery is a continuously bulging superellipsoid, not an extruded rectangle.
export function paddedSolid(w,h,d,power=3.3){
 const g=new T.SphereGeometry(1,36,24),p=g.attributes.position,n=g.attributes.normal;
 const half=[w/2,h/2,d/2];
 for(let i=0;i<p.count;i++){
  const unit=[p.getX(i),p.getY(i),p.getZ(i)];
  const scale=Math.pow(unit.reduce((sum,v)=>sum+Math.pow(Math.abs(v),power),0),-1/power);
  const q=unit.map(x=>x*scale);
  const grad=q.map((x,k)=>Math.sign(x)*Math.pow(Math.abs(x),power-1)/half[k]);
  const len=Math.hypot(...grad)||1;
  p.setXYZ(i,q[0]*half[0],q[1]*half[1],q[2]*half[2]);
  n.setXYZ(i,grad[0]/len,grad[1]/len,grad[2]/len);
 }
 p.needsUpdate=n.needsUpdate=true;g.computeBoundingBox();return g;
}

export function contactTexture(){
 const size=64,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1,r=Math.min(1,Math.hypot(u,v)),i=(y*size+x)*4;
  data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*Math.pow(1-r*r,3));
 }
 const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

// Local analytic AO and gentle volume light, with independent cast shadow depth.
export function makeRoomMaterial(color,ramp){
 const m=new T.MeshToonMaterial({color,gradientMap:ramp,toneMapped:false});
 m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRoomWorld;');
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoomWorld = (modelMatrix * vec4(transformed,1.0)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRoomWorld;\nfloat roomSpot(vec2 p,vec2 c,vec2 s){vec2 q=(p-c)/s;return exp(-dot(q,q)*2.4);}');
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',[
   'vec3 up = normalize(mat3(viewMatrix)*vec3(0.,1.,0.));',
   'vec3 key = normalize(mat3(viewMatrix)*vec3(-0.48,0.80,0.56));',
   'float ndl = dot(normal,key);',
   'float softBand = smoothstep(-0.32,0.48,ndl);',
   'float form = 0.62 + 0.23*softBand + 0.20*smoothstep(-0.85,1.0,ndl);',
   'float facingUp = max(0.,dot(normal,up));',
   'float floorMask = (1.-smoothstep(0.09,0.16,vRoomWorld.y))*smoothstep(0.55,0.95,facingUp);',
   'float wallMask = (1.-smoothstep(0.02,0.14,min(abs(vRoomWorld.x+1.48),abs(vRoomWorld.z+1.48))))*(1.-smoothstep(0.18,0.75,vRoomWorld.y));',
   'float corner = exp(-max(0.,min(vRoomWorld.x+1.48,vRoomWorld.z+1.48))*9.);',
   'float footprints = 0.13*roomSpot(vRoomWorld.xz,vec2(-1.06,-0.42),vec2(0.46,0.43)) + 0.15*roomSpot(vRoomWorld.xz,vec2(0.61,-1.20),vec2(0.86,0.40)) + 0.09*roomSpot(vRoomWorld.xz,vec2(-1.14,-1.12),vec2(0.24,0.24)) + 0.07*roomSpot(vRoomWorld.xz,vec2(-0.54,-1.0),vec2(0.25,0.20));',
   'float topMask = (1.-smoothstep(0.025,0.075,abs(vRoomWorld.y-0.646)))*smoothstep(0.7,0.98,facingUp);',
   'float topAO = topMask*(0.12*roomSpot(vRoomWorld.xz,vec2(0.28,-1.16),vec2(0.17,0.16))+0.13*roomSpot(vRoomWorld.xz,vec2(0.91,-1.14),vec2(0.17,0.18)));',
   'float ao = clamp(1.-floorMask*(0.085*corner+footprints)-0.075*wallMask-topAO,0.78,1.);',
   'float occlusion = mix(0.90,1.0,getShadowMask());',
   'vec3 tint = mix(vec3(0.985,0.965,1.0),vec3(1.0),softBand);',
   'float glaze = pow(max(0.,dot(normal,normalize(key+vec3(0.,0.,1.)))),14.)*0.065;',
   'outgoingLight = diffuseColor.rgb * form * tint * ao * occlusion + vec3(glaze)*diffuseColor.rgb;',
   '#include <opaque_fragment>'
  ].join('\n'));
 };
 m.customProgramCacheKey=()=> 'couple-soft-volume-local-ao-v1';
 return m;
}
