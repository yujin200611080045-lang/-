// Diagnostic-only policy; never persisted or applied in ordinary home/wardrobe.
export function avatarDiagnostic(mode=''){
 const single=['avatar-single','avatar-body','avatar-face','avatar-clothes','avatar-no-morph'].includes(mode);
 return {single,face:mode!=='avatar-body'&&mode!=='avatar-clothes',clothes:mode!=='avatar-body'&&mode!=='avatar-face',morph:mode!=='avatar-no-morph'};
}
// Clone only for this diagnostic; the shared source and normal render stay unchanged.
export function stripDiagnosticMorphs(scene){
 const copies=new Map();
 scene.traverse(n=>{const g=n.geometry;if(!g||!Object.values(g.morphAttributes??{}).some(a=>a.length))return;
  if(!copies.has(g)){const c=new g.constructor();c.name=g.name;c.morphTargetsRelative=g.morphTargetsRelative;if(g.index)c.setIndex(g.index.clone());for(const [k,a] of Object.entries(g.attributes??{}))c.setAttribute(k,a.clone());for(const x of g.groups??[])c.addGroup(x.start,x.count,x.materialIndex);if(g.drawRange)c.setDrawRange(g.drawRange.start,g.drawRange.count);c.boundingBox=g.boundingBox?.clone()??null;c.boundingSphere=g.boundingSphere?.clone()??null;copies.set(g,c)}
  n.geometry=copies.get(g);n.morphTargetInfluences=undefined;n.morphTargetDictionary=undefined;
 });
 return {count:copies.size,dispose(){for(const g of copies.values())g.dispose();copies.clear()}};
}
