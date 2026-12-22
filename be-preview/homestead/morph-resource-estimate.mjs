// Mirrors Three r160 WebGL2 morph texture dimensions. This is potential
// allocation per geometry, not measured GPU residency; hidden meshes may
// never be uploaded. CPU staging and GPU texture each have this payload.
export function morphTextureBytes(geometry,maxTextureSize,isWebGL2=true){
 if(!isWebGL2||!(maxTextureSize>0))return 0;
 const morph=geometry?.morphAttributes??{},targets=(morph.position||morph.normal||morph.color)?.length??0;
 const stride=morph.color?3:morph.normal?2:morph.position?1:0;
 const texels=(geometry?.attributes?.position?.count??0)*stride;
 if(!targets||!texels)return 0;
 const width=Math.min(texels,maxTextureSize),height=Math.ceil(texels/maxTextureSize);
 return width*height*4*4*targets;
}
