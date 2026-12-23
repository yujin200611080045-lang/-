// Resize only private decoded runtime image sources, before GPU upload.
// Preserve texture transforms, sampler, color space and alpha; never change original files.
export function textureLimit(width,height,max){if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||Math.max(width,height)<=max)return null;const scale=max/Math.max(width,height);return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))]}
export function collectResizeSources(root,extra=[],protect=()=>false){
 const groups=new Map(),protectedImages=new Set();
 const add=(t,keep=false)=>{if(!t?.isTexture||!t.source?.data)return;const im=t.source.data;if(keep||t.isCompressedTexture||t.isDataTexture||t.isVideoTexture||t.isRenderTargetTexture||t.isCubeTexture){protectedImages.add(im);return}if(!groups.has(im))groups.set(im,new Set());groups.get(im).add(t)};
 root?.traverse(n=>{if(n.isMesh)for(const m of [].concat(n.material??[]))for(const [k,t] of Object.entries(m))add(t,protect(m,k))});
 for(const t of extra)add(t);
 return [...groups].filter(([im])=>!protectedImages.has(im));
}
export async function resizeAvatarTextures(root,{max=1024,extra=[],protect=()=>false,resize=defaultResize}={}){
 let changed=0,before=0,after=0;
 for(const [im,textures] of collectResizeSources(root,extra,protect)){
  const size=textureLimit(im.width,im.height,max);if(!size)continue;
  let next;try{next=await resize(im,...size)}catch{continue}
  if(!next||next===im)continue;
  // Every alias of the original image is updated before the original is closed.
  for(const t of textures){t.source.data=next;t.needsUpdate=true}
  before+=im.width*im.height*4;im.close?.();changed++;after+=size[0]*size[1]*4;
 }
 return {changed,before,after};
}
async function defaultResize(image,w,h){
 // Canvas fallback preserves alpha and works on WebKit. Retain a compact bitmap
 // when supported; release the temporary drawing buffer immediately.
 const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');if(!ctx)return null;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,w,h);
 if(typeof createImageBitmap==='function'){try{const bitmap=await createImageBitmap(c);c.width=c.height=1;return bitmap}catch{}}
 return c;
}
export const protectFaceAtlas=m=>/Eye|Face/i.test(m?.name??'');
