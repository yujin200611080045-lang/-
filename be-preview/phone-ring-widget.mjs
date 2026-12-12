// Hollow, camera-projected cylindrical photo ribbons. Render only on edits/mount;
// no WebGL context, background animation or persistent browser timer is needed.
export const ringFormats=Object.freeze({
 t:{label:'竖向 · 3 行 × 2 列',span:[2,3]},
 v:{label:'竖向 · 4 行 × 2 列',span:[2,4]},
 s:{label:'方形 · 2 × 2',span:[2,2]},
 l:{label:'大型 · 4 × 4',span:[4,4]},
});
const clamp=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
const validImage=v=>typeof v==='string'&&v.length<=400000&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v)?v:'';
const defaults=[{tilt:35,roll:-25},{tilt:30,roll:17},{tilt:35,roll:-20}];
export function normalizeRingWidget(value={}){
 return {count:Math.round(clamp(value?.count,3,1,3)),bandWidth:clamp(value?.bandWidth,.36,.12,.62),spacing:clamp(value?.spacing,.88,.48,1.45),
  scale:clamp(value?.scale,.94,.55,1),rearOpacity:clamp(value?.rearOpacity,.85,0,1),shade:clamp(value?.shade,.12,0,.4),
  rings:defaults.map((d,i)=>{const a=value?.rings?.[i];return {photo:validImage(a?.photo),tilt:clamp(a?.tilt,d.tilt,10,62),roll:clamp(a?.roll,d.roll,-65,65),phase:clamp(a?.phase,i*35,0,360),
   opacity:clamp(a?.opacity,1,0,1),repeat:Math.round(clamp(a?.repeat,3,1,8)),fit:['cover','contain','stretch'].includes(a?.fit)?a.fit:'cover',ink:/^#[a-f0-9]{6}$/i.test(a?.ink)?a.ink:['#242326','#536482','#242326'][i]}})};
}
const rad=d=>d*Math.PI/180;
const SEGMENTS=72;
// Camera-space mesh, textured around the entire circumference; each segment
// includes both rim vertices and UV coordinates, front and back are both visible.
export function ringMesh(input={},segments=SEGMENTS){
 const a=normalizeRingWidget(input),faces=[];
 const n=Math.max(12,Math.min(120,Math.round(segments)));
 for(let k=0;k<a.count;k++){
  const r=a.rings[k],tx=rad(r.tilt),rz=rad(r.roll),phase=rad(r.phase),cy=(k-(a.count-1)/2)*a.spacing;
  const point=(theta,h)=>{
   const lx=Math.cos(theta),lz=Math.sin(theta),ly=h;
   const y=ly*Math.cos(tx)+lz*Math.sin(tx),z=-ly*Math.sin(tx)+lz*Math.cos(tx);
   const x2=lx*Math.cos(rz)-y*Math.sin(rz),y2=lx*Math.sin(rz)+y*Math.cos(rz)+cy;
   const z2=z+(k-(a.count-1)/2)*.085,scale=6/(6-z2);
   return {x:(x2+(k%2?.035:-.025))*scale,y:y2*scale,z:z2};
  };
  for(let j=0;j<n;j++){
   const t0=phase-j*Math.PI*2/n,t1=phase-(j+1)*Math.PI*2/n,h=a.bandWidth/2;
   const points=[point(t0,-h),point(t1,-h),point(t1,h),point(t0,h)];
   const z=points.reduce((sum,p)=>sum+p.z,0)/4;
   const normalZ=Math.sin((t0+t1)/2)*Math.cos(tx);
   faces.push({ring:k,index:j,points,z,front:normalZ>=0,light:normalZ,uv:[j/n,(j+1)/n]});
  }
 }
 return faces.sort((a,b)=>a.z-b.z||a.ring-b.ring||a.index-b.index);
}
export function ringBounds(mesh){
 const points=mesh.flatMap(f=>f.points);
 return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
}
export function ringWidgetMarkup(){return '<div class="beRingWidgetArt"><img class="beRingWidgetRender" alt="" draggable="false"></div>'}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function texture(r,index,image){
 const c=canvas(1024,192),ctx=c.getContext('2d');if(!ctx)return c;
 if(image){
  const tile=c.width/r.repeat,iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
  for(let i=0;i<r.repeat;i++){
   if(r.fit==='stretch'){ctx.drawImage(image,i*tile,0,tile,c.height);continue}
   const s=r.fit==='contain'?Math.min(tile/iw,c.height/ih):Math.max(tile/iw,c.height/ih);
   const w=iw*s,h=ih*s;
   ctx.save();ctx.beginPath();ctx.rect(i*tile,0,tile,c.height);ctx.clip();ctx.drawImage(image,i*tile+(tile-w)/2,(c.height-h)/2,w,h);ctx.restore();
  }
 }else{
  // Original transparent typographic artwork, designed specifically for a ribbon.
  const title=['SLOW DAYS','DREAM IN COLOR','LITTLE MOMENTS'][index],sub=['a little piece of today','somewhere in between','keep the soft things'][index];
  const tile=c.width/2;
  ctx.fillStyle=r.ink;ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<2;i++){
   ctx.font='800 104px Arial,sans-serif';ctx.fillText(title,i*tile+tile/2,72,tile-18);
   ctx.font='400 36px Georgia,serif';ctx.fillText(sub,i*tile+tile/2,150,tile-24);
  }
 }
 return c;
}
// Map one texture strip onto the actual projected trapezoid. Small strips
// approximate the projective sampling while retaining the curved silhouette.
function drawFace(ctx,tex,face,project,alpha){
 const p=face.points.map(project),[a,b,c,d]=p;
 const ex=(b.x+c.x-a.x-d.x)/2,ey=(b.y+c.y-a.y-d.y)/2;
 const fx=(d.x+c.x-a.x-b.x)/2,fy=(d.y+c.y-a.y-b.y)/2;
 const ox=(a.x+b.x+c.x+d.x)/4-(ex+fx)/2,oy=(a.y+b.y+c.y+d.y)/4-(ey+fy)/2;
 if(Math.abs(ex*fy-ey*fx)<.025||alpha<=0)return;
 const sx=face.uv[0]*tex.width,sw=(face.uv[1]-face.uv[0])*tex.width;
 ctx.save();ctx.globalAlpha=alpha;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.clip();
 ctx.transform(ex,ey,fx,fy,ox,oy);
 // Slightly extend the strip to avoid antialiased pinholes at shared edges.
 ctx.drawImage(tex,sx,0,sw,tex.height,-.06,-.02,1.12,1.04);
 ctx.restore();
 // Shade only the painted texture, never fill transparent PNG areas.
}
const imageCache=new Map();
function loadPhoto(src){
 if(!src)return Promise.resolve(null);
 if(imageCache.has(src))return imageCache.get(src);
 const pending=new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=src});
 imageCache.set(src,pending);while(imageCache.size>9)imageCache.delete(imageCache.keys().next().value);
 return pending;
}
const revisions=new WeakMap();
// Render a compact raster once. The img, rather than a live canvas, also
// survives the existing desktop dragging clone and can go into a preset preview.
export async function renderRingWidget(element,value,format='t',maxPixels=640){
 const target=element?.querySelector?.('.beRingWidgetRender');if(!target)return;
 const rev=(revisions.get(target)||0)+1;revisions.set(target,rev);
 const a=normalizeRingWidget(value),[cols,rows]=(ringFormats[format]??ringFormats.t).span;
 const max=Math.max(160,Math.min(800,maxPixels)),size=max/Math.max(cols,rows),w=Math.round(cols*size),h=Math.round(rows*size);
 const photos=await Promise.all(a.rings.slice(0,a.count).map(r=>loadPhoto(r.photo)));
 if(revisions.get(target)!==rev||!target.isConnected)return;
 const tex=photos.map((img,i)=>texture(a.rings[i],i,img)),mesh=ringMesh(a),bounds=ringBounds(mesh),c=canvas(w,h),ctx=c.getContext('2d');
 if(!ctx)return;
 const scale=Math.min((w-8)/(bounds.right-bounds.left),(h-8)/(bounds.bottom-bounds.top))*a.scale;
 const cx=(bounds.right+bounds.left)/2,cy=(bounds.top+bounds.bottom)/2,project=p=>({x:w/2+(p.x-cx)*scale,y:h/2+(p.y-cy)*scale});
 // Far faces first: the front of each band overlaps the rear of the other bands.
 for(const face of mesh){
  const r=a.rings[face.ring],alpha=r.opacity*(face.front?1:a.rearOpacity)*(1-a.shade*(1-Math.abs(face.light)));
  drawFace(ctx,tex[face.ring],face,project,alpha);
 }
 if(revisions.get(target)===rev&&target.isConnected)target.src=c.toDataURL('image/png');
}
// Preserve alpha for lettering/sticker uploads, unlike the JPEG photo helper.
export async function readRingPhoto(file,{maxSide=1200,maxLength=350000}={}){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('无法读取图片'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('无效图片');
  let scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
  const c=canvas(1,1),ctx=c.getContext('2d');if(!ctx)throw Error('无法处理图片');
  for(let i=0;i<7;i++){
   c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
   let src=c.toDataURL('image/webp',.84);
   if(!/^data:image\/webp;/.test(src))src=c.toDataURL('image/png');
   if(src.length<=maxLength&&validImage(src))return src;
   scale*=Math.min(.82,Math.sqrt(maxLength/src.length)*.91);
  }
  throw Error('图片太大，请先缩小后再试');
 }finally{URL.revokeObjectURL(url)}
}
