// Small, shared brush marks in world space. No runtime texture downloads.
export function addPaint(shader,strength){
 shader.vertexShader=shader.vertexShader
  .replace('#include <common>','#include <common>\nvarying vec3 paintPosition;')
  .replace('#include <project_vertex>',`
   vec4 brushPosition=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    brushPosition=instanceMatrix*brushPosition;
   #endif
   paintPosition=(modelMatrix*brushPosition).xyz;
   #include <project_vertex>`);
 shader.fragmentShader=shader.fragmentShader
  .replace('#include <common>','#include <common>\nvarying vec3 paintPosition;')
  .replace('#include <color_fragment>',`#include <color_fragment>
   vec3 p=paintPosition;
   float smudge=sin(2.7*p.x+sin(3.2*p.z+p.y*.64))*sin(3.8*p.y+5.3*p.z);
   float stipple=sin(14.*p.x+9.*p.y+7.*p.z)*sin(16.*p.z-8.*p.x+13.*p.y);
   float brush=smudge*.60+stipple*.22;
   // Suppress subpixel grain in the overhead view.
   float clarity=1.-smoothstep(75.,205.,distance(cameraPosition,p));
   diffuseColor.rgb*=1.+brush*clarity*${strength.toFixed(2)};
  `);
}
