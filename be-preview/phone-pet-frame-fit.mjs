// One paid image edit, followed by local geometry-only fitting. Never crop
// the left or right edges to fill the phone's fixed-height media slot.
export function petHomeSquareSize(size){
 return ['1024x1536','1536x1024','1792x1024','1024x1792'].includes(size)?'1024x1024':size;
}
export function petFrameRatio(width,height){
 if(!(Number.isFinite(width)&&width>0))return 1.21;
 const h=Number.isFinite(height)&&height>0?height:Math.min(420,Math.max(1,width-68));
 return Math.max(1,Math.min(3,width/h));
}
export function petVerticalCrop(width,height,ratio){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||!Number.isFinite(ratio)||ratio<1)throw Error('宠物参考照尺寸无效');
 const target=Math.max(1,Math.round(width/ratio));
 // A wider-than-requested provider result cannot be fixed by a vertical crop.
 // Keep the paid result intact rather than clipping the bowl or bed.
 if(target>=height)return {x:0,y:0,width,height};
 return {x:0,y:Math.floor((height-target)/2),width,height:target};
}
async function withImage(blob,fn){
 const url=URL.createObjectURL(blob);
 try{
  const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('无法读取参考照片'));image.src=url});
  return await fn(img);
 }finally{URL.revokeObjectURL(url)}
}
const blobFromCanvas=(canvas,type,quality)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('无法保存参考照')),type,quality));
// Give the editor explicit empty top and bottom areas, not reflected or
// blurred copies of the animal. Keep every source pixel at its original aspect.
export function padPetHomeVertically(blob){
 return withImage(blob,async img=>{
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h||w<=h)return blob;
  const side=Math.min(w,1536),scaledHeight=Math.max(1,Math.round(h*side/w));
  const canvas=document.createElement('canvas');canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('无法准备扩展参考照');
  try{ctx.drawImage(img,0,Math.floor((side-scaledHeight)/2),side,scaledHeight);return await blobFromCanvas(canvas,'image/png')}
  finally{canvas.width=canvas.height=1}
 });
}
// Only trim surplus newly generated vertical space. Never crop horizontally.
export function fitPetHomeVertically(blob,ratio){
 return withImage(blob,async img=>{
  const crop=petVerticalCrop(img.naturalWidth,img.naturalHeight,ratio);
  if(crop.height===img.naturalHeight)return blob;
  const scale=Math.min(1,1536/crop.width);
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(crop.width*scale));canvas.height=Math.max(1,Math.round(crop.height*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('无法保存扩展参考照');
  try{ctx.drawImage(img,crop.x,crop.y,crop.width,crop.height,0,0,canvas.width,canvas.height);return await blobFromCanvas(canvas,'image/jpeg',.94)}
  finally{canvas.width=canvas.height=1}
 });
}
