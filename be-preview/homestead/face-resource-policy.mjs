// The leased source is immutable; the editable geometry must own its position arrays.
function independent(a,b){return !!a&&!!b&&a.count===b.count&&a.itemSize===b.itemSize&&a!==b&&a.array&&b.array&&a.array.buffer!==b.array.buffer}
export function originalFaceGeometry(g,source){
 const position=g.attributes.position,morph=g.morphAttributes.position??[],p=source?.attributes?.position,ms=source?.morphAttributes?.position??[];
 const shared=independent(position,p)&&morph.length===ms.length&&morph.every((a,i)=>independent(a,ms[i]));
 return {base:shared?p:position.clone(),morph:shared?ms:morph.map(a=>a.clone()),shared};
}
// drawHighlight clears two exact 512x512 halves; only this case is wholly transparent.
export function fullyClearedHighlight(width,height,eyes,images){
 return width===1024&&height===512&&eyes.length===2&&eyes.every(e=>e.style==='jelly'||(e.style==='local'&&!!images[e.irisFile]));
}
export function releaseGeneratedTexture(t){
 const image=t.image;t.dispose();if(image?.tagName==='CANVAS')image.width=image.height=1;
}
