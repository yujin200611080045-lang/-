// Dispose template-owned resources once, including material arrays and image aliases.
export function disposeModelTemplate(root,{closeImages=true}={}){
 if(!root)return;
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set(),images=new Set();
 root.traverse(n=>{
  if(n.skeleton)skeletons.add(n.skeleton);
  if(!n.isMesh)return;
  if(n.geometry)geometries.add(n.geometry);
  for(const m of [].concat(n.material??[])){if(!m)continue;materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}
 });
 for(const s of skeletons)s.dispose();
 for(const g of geometries)g.dispose();
 for(const m of materials)m.dispose();
 for(const t of textures){t.dispose();for(const im of [].concat(t.source?.data??[]))if(im&&typeof im.close==='function')images.add(im)}
 if(closeImages)for(const im of images)im.close();
 root.removeFromParent();
}
