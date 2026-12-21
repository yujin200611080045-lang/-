export const interiorStyles={natural:'岛屿原生',soft:'柔和 3渲2'};
export const normalizeInteriorStyle=value=>value==='soft'?'soft':'natural';
export function attachInteriorStyle(material){
 if(!material||(!material.isMeshStandardMaterial&&!material.isMeshPhysicalMaterial)||material.userData?.interiorStyleControl)return;
 const control={value:0},prior=material.onBeforeCompile,cache=material.customProgramCacheKey;
 const priorKey=cache.call(material);
 material.userData.interiorStyleControl=control;
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.interiorSoft=control;
  shader.fragmentShader='uniform float interiorSoft;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(interiorSoft > 0.0){
    vec3 base = max(diffuseColor.rgb,vec3(0.0));
    vec3 emitted = totalEmissiveRadiance;
    vec3 lit = max(outgoingLight-emitted,vec3(0.0));
    float luma = dot(lit,vec3(0.2126,0.7152,0.0722));
    float baseLuma = max(0.045,dot(base,vec3(0.2126,0.7152,0.0722)));
    float ratio = clamp(luma/baseLuma,0.0,3.0);
    float band = 0.38+0.30*smoothstep(0.32,0.50,ratio)+0.33*smoothstep(0.83,1.08,ratio)+0.18*smoothstep(1.35,1.65,ratio);
    vec3 softBase = mix(base,vec3(0.82,0.79,0.74),0.09);
    vec3 stylized = softBase*band+emitted;
    outgoingLight = mix(outgoingLight,stylized,interiorSoft*0.76);
   }
   #include <opaque_fragment>
  `);
 };
 material.customProgramCacheKey=()=>priorKey+':interior-soft-v1';
 material.needsUpdate=true;
}
export function setInteriorMaterial(material,style){
 if(!material)return;
 attachInteriorStyle(material);
 const control=material.userData?.interiorStyleControl;
 if(control)control.value=normalizeInteriorStyle(style)==='soft'?1:0;
}
export function makeInteriorStyler(root){
 // Building assets share materials across houses; clones are strictly local.
 // Use a weak-keyed lookup and dispose only locally owned clones.
 const originals=new Map(),variants=new Map();let active='natural';
 function set(style){
  const next=normalizeInteriorStyle(style);
  if(next===active)return;active=next;
  if(next==='soft')root.traverse(part=>{
   if(!part.isMesh||part.material===undefined)return;
   const original=part.material;
   originals.set(part,original);
   const variant=m=>{
    if(!m?.isMeshStandardMaterial&&!m?.isMeshPhysicalMaterial)return m;
    if(!variants.has(m)){
     const clone=m.clone();clone.onBeforeCompile=m.onBeforeCompile;clone.customProgramCacheKey=m.customProgramCacheKey;
     delete clone.userData.interiorStyleControl;setInteriorMaterial(clone,'soft');variants.set(m,clone);
    }
    return variants.get(m);
   };
   part.material=Array.isArray(original)?original.map(variant):variant(original);
  });
  else{for(const [part,material] of originals)part.material=material;originals.clear()}
 }
 return {set,dispose(){set('natural');for(const mat of variants.values())mat.dispose();variants.clear()}};
}
