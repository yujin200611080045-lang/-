import * as T from './park-vendor/three.module.js';
// Two actual place settings in the original room coordinate system.
export function createDiningSettings(palette){
 const group=new T.Group(),parts=[],textures=[],plates=[],cups=[],notes=[];let revision=0,disposed=false;
 const mat=c=>new T.MeshBasicMaterial({color:c});
 function mesh(g,m,x,y,z){const o=new T.Mesh(g,m);o.position.set(x,y,z);group.add(o);parts.push(o);return o}
 const disk=(x,y,z,r,h,c)=>mesh(new T.CylinderGeometry(r,r,h,40),mat(c),x,y,z);
 const box=(x,y,z,w,h,d,c)=>mesh(new T.BoxGeometry(w,h,d),mat(c),x,y,z);
 const accent=palette?.accent||'#d9a9bb';
 for(const side of [-1,1]){
  const x=.26+side*.35,z=.29;
  disk(x,.823,z,.283,.023,'#ddd0c9');disk(x,.839,z,.275,.018,'#faf4ef');
  const rim=mesh(new T.TorusGeometry(.256,.015,8,48),mat('#e9ded5'),x,.853,z);rim.rotation.x=-Math.PI/2;
  disk(x,.851,z,.241,.009,'#fffdf9');
  const food=mesh(new T.PlaneGeometry(.47,.47),new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}),x,.865,z);food.rotation.x=-Math.PI/2;food.visible=false;plates.push(food);
  const cx=x-side*.035,cz=z-.39;disk(cx,.85,cz,.081,.018,'#e2d4ce');
  const cup=disk(cx,.91,cz,.057,.105,accent);cups.push(cup);disk(cx,.966,cz,.047,.006,'#c0a188');
  const handle=mesh(new T.TorusGeometry(.035,.009,8,20),mat(accent),cx+side*.060,.915,cz);handle.rotation.y=Math.PI/2;
  const ux=x+side*.30;box(ux,.835,z+.015,.018,.024,.22,'#b7aca9');for(let j=0;j<3;j++)box(ux+(j-1)*.014,.835,z-.105,.007,.018,.055,'#b7aca9');
  box(x,.823,z+.365,.25,.015,.13,'#ead9d3');
 }
 function clearFood(){for(const p of plates){p.material.map=null;p.material.needsUpdate=true;p.visible=false}for(const t of textures)t.dispose();textures.length=0}
 function load(record,plate,rev){if(!record?.photo)return;const im=new Image();im.onload=()=>{if(disposed||rev!==revision)return;const cv=document.createElement('canvas');cv.width=cv.height=384;const ctx=cv.getContext('2d');if(!ctx)return;const contour=record.cutout!==false&&record.contour?.length>=3?record.contour:null;let x=0,y=0,w=im.naturalWidth,h=im.naturalHeight;
 if(contour){const xs=contour.map(p=>p[0]/1000*w),ys=contour.map(p=>p[1]/1000*h);x=Math.min(...xs);y=Math.min(...ys);w=Math.max(...xs)-x;h=Math.max(...ys)-y}
 if(!(w>0&&h>0))return;const scale=contour?350/Math.max(w,h):384/Math.min(w,h),dx=(384-w*scale)/2,dy=(384-h*scale)/2;ctx.save();ctx.beginPath();if(contour){contour.forEach((p,i)=>{const xx=(p[0]/1000*im.naturalWidth-x)*scale+dx,yy=(p[1]/1000*im.naturalHeight-y)*scale+dy;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)});ctx.closePath()}else ctx.arc(192,192,184,0,Math.PI*2);ctx.clip();ctx.drawImage(im,dx-x*scale,dy-y*scale,im.naturalWidth*scale,im.naturalHeight*scale);ctx.restore();const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;textures.push(t);plate.material.map=t;plate.material.needsUpdate=true;plate.visible=true};im.src=record.photo}
 function update(view){revision++;clearFood();const drink={breakfast:'#e5c5aa',lunch:'#c4d6cf',dinner:'#d7b8b1'}[view.meal]||accent;cups.forEach(c=>c.material.color.set(drink));view.settings.forEach((s,i)=>load(s.record,plates[i],revision))}
 function dispose(){disposed=true;revision++;clearFood();for(const p of parts){p.geometry.dispose();p.material.dispose()}}
 return {group,update,dispose};
}
