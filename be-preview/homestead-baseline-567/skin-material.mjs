// The source VRM contains a skin-coloured Onepiece outer shell over the limbs.
// The source VRM declares KHR_materials_unlit on both skin slots. Match their
// display transform, retain the source textures (including blush) and user tint.
export function normalizeSkinMaterials(scene){
 const materials=new Set();
 scene.traverse(n=>{if(n.isMesh)for(const m of [].concat(n.material??[]))if(/(?:Face|Body)_00_SKIN|Onepiece_00_CLOTH/i.test(m.name))materials.add(m)});
 for(const m of materials){if(m.map)m.map.colorSpace='srgb';m.toneMapped=false;m.needsUpdate=true}
 return materials;
}
