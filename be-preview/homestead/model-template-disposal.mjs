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
 // A failing disposer must not retain every subsequent GPU/bitmap resource.
 const failures=[];const attempt=fn=>{try{fn()}catch(error){failures.push(error)}};
 for(const s of skeletons)attempt(()=>s.dispose());
 for(const g of geometries)attempt(()=>g.dispose());
 for(const m of materials)attempt(()=>m.dispose());
 for(const t of textures){for(const im of [].concat(t.source?.data??[]))if(im&&typeof im.close==='function')images.add(im);attempt(()=>t.dispose())}
 if(closeImages)for(const im of images)attempt(()=>im.close());
 attempt(()=>root.removeFromParent());
 if(failures.length)throw new AggregateError(failures,'Model template resource cleanup failed');
}
