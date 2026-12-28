import * as T from '../park-vendor/three.module.js';

// Local-space contact map. One channel per storey, alpha holds a repeatable
// grain field. Keep the map independent of the camera, doors and island pose.
const size=256;
export function contactMap(levels,rect){
 const [x0,z0,x1,z1]=rect,sx=size/(x1-x0),sz=size/(z1-z0);
 const pixels=new Uint8Array(size*size*4);
 let seed=861;
 for(let i=3;i<pixels.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  pixels[i]=seed>>>24;
 }
 function stamp(x,y,z,w,h,d){
  if(h<.65||Math.min(w,d)>.65)return;
  const floor=levels.findIndex(f=>Math.abs(y-h*.5-f)<.24);
  if(floor<0||floor>2)return;
  const dx=w*.5,dz=d*.5,reach=.78;
  const left=Math.max(0,Math.floor((x-dx-reach-x0)*sx)),right=Math.min(size,Math.ceil((x+dx+reach-x0)*sx));
  const top=Math.max(0,Math.floor((z-dz-reach-z0)*sz)),bottom=Math.min(size,Math.ceil((z+dz+reach-z0)*sz));
  for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
   const a=Math.max(0,Math.abs((i+.5)/sx+x0-x)-dx);
   const b=Math.max(0,Math.abs((j+.5)/sz+z0-z)-dz);
   const k=(j*size+i)*4+floor,falloff=Math.max(0,1-Math.sqrt(a*a+b*b)/reach);
   pixels[k]=Math.max(pixels[k],Math.round(255*falloff*falloff));
  }
 }
 const map=new T.DataTexture(pixels,size,size);
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;
 return {stamp,map,bounds:new T.Vector4(x0,z0,sx/size,sz/size),floors:new T.Vector3(levels[0],levels[1],levels[2]??1000)};
}

const wood=new Set(['wood','darkWood','deck','walnut','hardwood','pine']);
const roughness={stone:.72,limestone:.69,marble:.36,metal:.38,water:.31,wall:.94,roof:.79};
export function finishSurface(mat,id,atlas,pool){
 const timber=wood.has(id),water=id==='water';
 mat.roughness=timber?.52:roughness[id]??.83;
 if(id==='metal')mat.metalness=.32;
 if(water){
  const [x,z,endX,endZ]=pool;
  const center=new T.Vector4((x+endX)/2,(z+endZ)/2,2/(endX-x),2/(endZ-z));
  mat.customProgramCacheKey=()=> 'villa-pond-v1';
  mat.onBeforeCompile=s=>{
   s.uniforms.pondNoise={value:atlas.map};
   s.uniforms.pondBounds={value:center};
   s.vertexShader='varying vec2 pondP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    pondP=(instanceMatrix*vec4(position,1.)).xz;`);
   s.fragmentShader='varying vec2 pondP; uniform sampler2D pondNoise; uniform vec4 pondBounds;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 q=abs((pondP-pondBounds.xy)*pondBounds.zw);
    float edge=max(q.x,q.y);
    float bank=smoothstep(.55,1.,edge);
    float pavilion=1.-smoothstep(.46,.68,edge);
    float drift=texture2D(pondNoise,pondP*.005).a;
    float glint=texture2D(pondNoise,pondP*vec2(.009,.082)+drift*.015).a;
    diffuseColor.rgb=mix(vec3(.045,.155,.163),vec3(.21,.39,.33),bank)*(.78+.25*glint+.18*drift-.38*pavilion);`);
  };
  return mat;
 }
 mat.customProgramCacheKey=()=> 'villa-surface-v1';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{vDetail:{value:atlas.map},vBounds:{value:atlas.bounds},vFloors:{value:atlas.floors},
   vFinish:{value:new T.Vector2(+timber,+(id==='stone'||id==='limestone'))}});
  s.vertexShader='varying vec3 villaP; varying vec4 villaFace; varying vec2 villaGrain;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   villaP=position;
   villaFace=vec4(0.);
   villaGrain=uv;
   #ifdef USE_INSTANCING
    villaP=(instanceMatrix*vec4(position,1.)).xyz;
    vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 local=position*dims;
    float up=step(.95,normal.y);
    float vertical=(1.-abs(normal.y))*step(.65,dims.y);
    villaFace=vec4(local.y+dims.y*.5,dims.y*.5-local.y,vertical,up);
    vec2 plane=abs(normal.x)>.5?local.zy:local.xy;
    villaGrain=abs(normal.y)>.5?villaP.xz:(dims.y>max(dims.x,dims.z)?plane.yx:plane);
   #endif`);
  s.fragmentShader=`
   varying vec3 villaP; varying vec4 villaFace; varying vec2 villaGrain;
   uniform sampler2D vDetail;
   uniform vec4 vBounds;
   uniform vec3 vFloors; uniform vec2 vFinish;
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 grainUV=villaGrain*mix(vec2(.52),vec2(.026,.87),vFinish.x);
   float grain=texture2D(vDetail,grainUV).a-.5;
   float shade=1.+grain*(.105+.15*vFinish.x);
   vec2 joint=1.-smoothstep(vec2(0.),vec2(.32,.58),villaFace.xy);
   shade-=villaFace.z*dot(joint,vec2(.24,.18));
   if(villaFace.w>.5){
    vec2 mapUV=(villaP.xz-vBounds.xy)*vBounds.zw;
    vec3 ao=texture2D(vDetail,clamp(mapUV,.005,.995)).rgb;
    vec3 nearFloor=1.-smoothstep(vec3(.04),vec3(.2),abs(villaP.y-vFloors));
    shade-=.41*dot(nearFloor,ao);
    vec2 grid=villaP.xz*mix(vec2(1.),vec2(.5,4.),vFinish.x);
    vec2 gap=abs(fract(grid+.5)-.5);
    vec2 line=1.-smoothstep(vec2(0.),max(fwidth(grid),vec2(.005)),gap);
    shade-=max(line.y,line.x*vFinish.y)*.105*max(vFinish.x,vFinish.y)*(1.-smoothstep(.04,.17,fwidth(grid.y)));
   }
   diffuseColor.rgb*=shade;
`);
 };
 return mat;
}

// A grazing-angle tint, with no reflection pass or extra transparent pane.
export function finishGlass(mat){
 mat.customProgramCacheKey=()=> 'villa-glass-v1';
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 villaEye,villaN;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   villaEye=-mvPosition.xyz;
   vec3 paneN=normal;
   #ifdef USE_INSTANCING
    paneN=mat3(instanceMatrix)*paneN;
   #endif
   villaN=normalMatrix*paneN;`);
  s.fragmentShader='varying vec3 villaEye,villaN;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 eyeDir=normalize(villaEye);
   float rim=1.-min(1.,abs(dot(eyeDir,normalize(villaN))));
   float sky=smoothstep(-.34,.24,-dot(eyeDir,viewMatrix[1].xyz));
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.32,.51,.44),vec3(.81,.91,.99),sky),.6);
   diffuseColor.a+=.21*rim*rim;`);
 };
 return mat;
}
