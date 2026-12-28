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
 // Bake perpendicular window falloff once. The nearest parallel partition
 // clips each strip. The packed channels use the same local bounds as AO.
 const n=128,light=new Uint8Array(n*n*4),dx=(x1-x0)/n,dz=(z1-z0)/n;
 const windows=new T.DataTexture(light,n,n);
 windows.minFilter=windows.magFilter=T.LinearFilter;windows.needsUpdate=true;
 // Alpha stores the height of the exposed paving, so the same x/z
 // below a balcony remains dry. Zero means sheltered.
 function expose(rect,y){
  const [a,b,c,d]=rect;
  const l=Math.max(0,Math.ceil((a-x0)/dx-.5)),r=Math.min(n,Math.ceil((c-x0)/dx-.5));
  const t=Math.max(0,Math.ceil((b-z0)/dz-.5)),u=Math.min(n,Math.ceil((d-z0)/dz-.5));
  for(let j=t;j<u;j++)for(let i=l;i<r;i++)light[(j*n+i)*4+3]=Math.round(32+y*20);
  windows.needsUpdate=true;
 }
 const weather={value:new T.Vector4()};
 function setWeather(climate,time){
  const w=weather.value,rain=climate?.raining?1:0;
  const wet=climate?.snowing?0:rain|| (climate?.recentRain ? .32 : 0);
  const autumn=climate?.autumn??0;
  const changed=w.y!==rain||w.z!==wet||w.w!==autumn;
  w.set(Number.isFinite(time)?time:0,rain,wet,autumn);
  return changed;
 }
 const day={value:1};
 function setDaylight(value){
  if(!Number.isFinite(value))return false;
  const next=Math.round(Math.max(0,Math.min(1,value))*100)/100;
  if(next===day.value)return false;
  day.value=next;return true;
 }
 function bake(floor,segments){
  if(floor<0||floor>2)return;
  for(const [a,b,c,d,strength] of segments){
   if(!(strength>0))continue;
   const horizontal=b===d,origin=horizontal?b:a;
   const lo=horizontal?Math.min(a,c):Math.min(b,d),hi=horizontal?Math.max(a,c):Math.max(b,d);
   const step=horizontal?dx:dz,across=horizontal?dz:dx,base=horizontal?x0:z0,side=horizontal?z0:x0;
   for(let i=Math.max(0,Math.ceil((lo-base)/step-.5));i<n;i++){
    const t=base+(i+.5)*step;if(t>=hi)break;
    let start=origin-4.8,end=origin+4.8;
    for(const [u,v,w,h] of segments){
     if(horizontal!==(v===h))continue;
     const m=horizontal?u:v,k=horizontal?w:h,wall=horizontal?v:u;
     if(t<Math.min(m,k)||t>Math.max(m,k))continue;
     if(wall<origin)start=Math.max(start,wall);
     if(wall>origin)end=Math.min(end,wall);
    }
    for(let j=Math.max(0,Math.ceil((start-side)/across-.5));j<n;j++){
     const p=side+(j+.5)*across;if(p>=end)break;
     const q=1-Math.abs(p-origin)/4.8;
     const index=4*(horizontal?j*n+i:i*n+j)+floor;
     light[index]=Math.max(light[index],Math.round(255*strength*q*q));
    }
   }
  }
  windows.needsUpdate=true;
 }
 function exposure(floor,x,z){
  const i=Math.floor((x-x0)/dx),j=Math.floor((z-z0)/dz);
  if(i<0||j<0||i>=n||j>=n||floor<0||floor>2)return 0;
  return light[(j*n+i)*4+floor]/255;
 }
 function dispose(){windows.dispose();map.dispose()}
 return {stamp,map,windows,bake,expose,weather,setWeather,day,setDaylight,exposure,dispose,bounds:new T.Vector4(x0,z0,sx/size,sz/size),floors:new T.Vector3(levels[0],levels[1],levels[2]??1000)};
}

const wood=new Set(['wood','darkWood','deck','walnut','hardwood','pine']);
const roughness={stone:.72,limestone:.69,marble:.36,metal:.38,water:.31,wall:.94,roof:.79};
export function finishSurface(mat,id,atlas,pool){
 const timber=wood.has(id),water=id==='water'||id==='coveredPool';
 mat.roughness=timber?.52:roughness[id]??.83;
 if(id==='metal')mat.metalness=.32;
 if(water){
  const [x,z,endX,endZ]=pool;
  mat.roughness=.31;
  const center=new T.Vector4((x+endX)/2,(z+endZ)/2,2/(endX-x),2/(endZ-z));
  mat.customProgramCacheKey=()=> 'villa-pond-v2';
  mat.onBeforeCompile=s=>{
   s.uniforms.pondWeather=atlas.weather;
   s.uniforms.sheltered={value:id==='coveredPool'?1:0};
   s.uniforms.pondNoise={value:atlas.map};
   s.uniforms.pondBounds={value:center};
   s.vertexShader='varying vec2 pondP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    pondP=(instanceMatrix*vec4(position,1.)).xz;`);
   s.fragmentShader='varying vec2 pondP; uniform vec4 pondWeather; uniform float sheltered; uniform sampler2D pondNoise; uniform vec4 pondBounds;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 q=abs((pondP-pondBounds.xy)*pondBounds.zw);
    float edge=max(q.x,q.y);
    float bank=smoothstep(.55,1.,edge);
    float pavilion=1.-smoothstep(.46,.68,edge);
    float t=pondWeather.x;
    float drift=texture2D(pondNoise,pondP*.005+vec2(.0011,.00043)*t).a;
    float glint=texture2D(pondNoise,pondP*vec2(.009,.082)+drift*.015+vec2(-.0015,.002)*t).a;
    vec3 deep=mix(vec3(.045,.155,.163),vec3(.10,.28,.31),sheltered);
    diffuseColor.rgb=mix(deep,vec3(.21,.39,.33),bank)*(.76+.31*glint+.18*drift-.38*pavilion*(1.-sheltered));
    // One staggered ring per cell. No particle buffer or reflection pass.
    if(pondWeather.y>.5&&sheltered<.5){
     vec2 cell=pondP*1.65;
     vec2 key=floor(cell);
     float tick=t*.71+fract(dot(key,vec2(.357,.713)));
     vec3 seed=fract(vec3(key,floor(tick))*vec3(.1031,.11369,.13787));
     seed+=dot(seed,seed.yzx+19.19);
     vec2 offset=fract((seed.xx+seed.yz)*seed.zy);
     float phase=fract(tick)*1.52;
     float radius=length(fract(cell)-.28-.44*offset);
     float width=min(.065,fwidth(radius));
     float ring=1.-smoothstep(.0,.014+width,abs(radius-(.17+.08*offset.x)*phase));
     float fade=(1.-smoothstep(.32,1.,phase))*smoothstep(.0,.12,phase);
     diffuseColor.rgb+=vec3(.105,.14,.13)*ring*fade;
    }`);
  };
  return mat;
 }
 mat.customProgramCacheKey=()=> 'villa-surface-v3';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{vWeather:atlas.weather,vWindows:{value:atlas.windows},vDay:atlas.day,vDetail:{value:atlas.map},vBounds:{value:atlas.bounds},vFloors:{value:atlas.floors},
   vFinish:{value:new T.Vector2(+timber,+(id==='stone'||id==='limestone'))}});
  s.vertexShader='varying vec3 villaP; varying vec4 villaFace; varying vec2 villaGrain; varying float villaTrim;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   villaP=position;
   villaFace=vec4(0.);
   villaGrain=uv;villaTrim=0.;
   #ifdef USE_INSTANCING
    villaP=(instanceMatrix*vec4(position,1.)).xyz;
    vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 local=position*dims;
    // Only slim overhead beams receive an indirect amber cove light.
    float overhead=step(2.45,villaP.y)*step(dims.y,.24)*step(.9,max(dims.x,dims.z));
    villaTrim=overhead*step(min(dims.x,dims.z),.24)*max(0.,-normal.y);
    float up=step(.95,normal.y);
    float vertical=(1.-abs(normal.y))*step(.65,dims.y);
    villaFace=vec4(local.y+dims.y*.5,dims.y*.5-local.y,vertical,up);
    vec2 plane=abs(normal.x)>.5?local.zy:local.xy;
    villaGrain=abs(normal.y)>.5?villaP.xz:(dims.y>max(dims.x,dims.z)?plane.yx:plane);
   #endif`);
  s.fragmentShader=`
   varying vec3 villaP; varying vec4 villaFace; varying vec2 villaGrain; varying float villaTrim;
   uniform sampler2D vDetail,vWindows; uniform float vDay;
   uniform vec4 vBounds,vWeather;
   uniform vec3 vFloors; uniform vec2 vFinish;
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 grainUV=villaGrain*mix(vec2(.52),vec2(.026,.87),vFinish.x);
   float grain=texture2D(vDetail,grainUV).a-.5;
   float shade=1.+grain*(.105+.15*vFinish.x);
   vec2 joint=1.-smoothstep(vec2(0.),vec2(.32,.58),villaFace.xy);
   shade-=villaFace.z*dot(joint,vec2(.24,.18));
   // Thin highlight just below the upper arris. Fade before it aliases.
   float pixel=max(.001,fwidth(villaFace.y));
   float lip=(1.-smoothstep(.005,.024+pixel,villaFace.y))*(1.-smoothstep(.02,.09,pixel))*villaFace.z;
   shade+=.31*lip;
   float wash=0.,wetPaving=0.;
   if(villaFace.w>.5){
    vec2 mapUV=(villaP.xz-vBounds.xy)*vBounds.zw;
    vec3 ao=texture2D(vDetail,clamp(mapUV,.005,.995)).rgb;
    vec3 nearFloor=1.-smoothstep(vec3(.04),vec3(.2),abs(villaP.y-vFloors));
    vec4 lightMap=texture2D(vWindows,clamp(mapUV,.005,.995));
    wash=dot(nearFloor,lightMap.rgb);
    float surfaceY=(lightMap.a*255.-32.)*.05;
    wetPaving=vWeather.z*step(.1,lightMap.a)*(1.-smoothstep(.04,.12,abs(surfaceY-villaP.y)));
    shade-=wetPaving*(.21+.08*grain);
    shade+=vDay*(.34*wash-.07*dot(nearFloor,vec3(1.)))-.41*dot(nearFloor,ao);
    vec2 grid=villaP.xz*mix(vec2(1.),vec2(.5,4.),vFinish.x);
    vec2 gap=abs(fract(grid+.5)-.5);
    vec2 line=1.-smoothstep(vec2(0.),max(fwidth(grid),vec2(.005)),gap);
    shade-=max(line.y,line.x*vFinish.y)*.105*max(vFinish.x,vFinish.y)*(1.-smoothstep(.04,.17,fwidth(grid.y)));
   }
   diffuseColor.rgb*=shade;
   float dusk=1.-smoothstep(.08,.28,vDay);
   totalEmissiveRadiance+=dusk*vec3(1.,.55,.24)*(.20*wash*wash+.046*lip+.46*villaTrim+.042*joint.y*villaFace.z*vFinish.x);
   totalEmissiveRadiance+=vDay*vec3(.072,.062,.047)*wash;
`).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.34,wetPaving*.82);`);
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

// Existing canopy geometry keeps its silhouette. Shade per vertex, including
// the lower facets, so distant shrubs need no alpha cutout or extra textures.
export function finishLeaves(material,atlas,deciduous=false){
 material.customProgramCacheKey=()=> 'villa-leaves-v1';
 material.onBeforeCompile=s=>{
  s.uniforms.leafWeather=atlas.weather;
  s.uniforms.deciduous={value:+deciduous};
  s.vertexShader='varying vec3 leafTone; uniform vec4 leafWeather; uniform float deciduous;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float variation=fract(dot(instanceMatrix[3].xz,vec2(.733,.367)));
   float tip=smoothstep(-.43,.46,position.y);
   leafTone=mix(vec3(.52,.65,.61),vec3(1.23,1.16,.90),tip)*(.91+.16*variation);
   leafTone*=mix(vec3(1.),vec3(1.38,.74,.48),deciduous*leafWeather.w);
   leafTone*=1.-.13*leafWeather.z;`);
  s.fragmentShader='varying vec3 leafTone;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=leafTone;');
 };
 return material;
}
