// Original hand-painted style atlas layers for the exact evaluated Mochi UV.
// No third-party artwork or original model texture is included in the build.
import * as T from '../park-vendor/three.module.js';
import {originalFaceGeometry,fullyClearedHighlight} from './face-resource-policy.mjs?v=1';
import {normalizeFace,eyeShapeScale} from '../face-look.mjs?v=2';
import {restoreFaceTexture} from './mochi-device.mjs?v=7';
const slots={iris:/EyeIris/,highlight:/EyeHighlight/,white:/EyeWhite/,line:/FaceEyeline/,brow:/FaceBrow/,skin:/Face_00_SKIN/,mouth:/FaceMouth/};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const original=m=>m?.map?.image;
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mix=(a,b,t)=>'#'+rgb(a).map((x,i)=>Math.round(x+(rgb(b)[i]-x)*t).toString(16).padStart(2,'0')).join('');
const sideNames=['right','left']; // glTF x<0 = character right, left UV island.
function path(ctx,commands){ctx.beginPath();for(const [fn,...v] of commands)ctx[fn](...v)}
const outline=[['moveTo',0,-122],['bezierCurveTo',65,-126,105,-92,107,-19],['bezierCurveTo',115,54,78,113,22,124],['bezierCurveTo',-44,135,-99,99,-107,37],['bezierCurveTo',-118,-32,-98,-91,-44,-114],['bezierCurveTo',-26,-122,-12,-123,0,-122],['closePath']];
function oval(ctx,x,y,w,h,angle=0){ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,Math.PI*2)}
function fill(ctx,c){ctx.fillStyle=c;ctx.fill()}
function heart(ctx){path(ctx,[['moveTo',0,49],['bezierCurveTo',-12,31,-54,5,-55,-22],['bezierCurveTo',-56,-58,-15,-65,0,-35],['bezierCurveTo',16,-65,57,-57,55,-22],['bezierCurveTo',54,6,14,36,0,49],['closePath']])}
function star(ctx){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?25:53;ctx[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}ctx.closePath()}
function localCrop(ctx,img,e,x,y,w,h,fit=true){
 if(!img)return false;
 // Explicit crop for source UV atlases, then preserve pixel aspect ratio.
 const side=e.importSide==='single'?1:.5,offset=e.importSide==='right'?.5:0;
 const sx=img.width*(offset+e.cropX*side),sy=img.height*e.cropY,sw=img.width*e.cropW*side,sh=img.height*e.cropH;
 const scale=fit?Math.min(w/sw,h/sh):1,dw=fit?sw*scale:w,dh=fit?sh*scale:h;
 ctx.drawImage(img,sx,sy,sw,sh,x+(w-dw)/2,y+(h-dh)/2,dw,dh);return true
}
function jelly(ctx,e,images){
 const dark=mix(e.iris,'#39252f',.65),mid=mix(e.iris,'#90617b',.25),pale=mix(e.iris,'#fff0d9',.74);
 ctx.save();path(ctx,outline);ctx.clip();
 const g=ctx.createLinearGradient(-38,-132,22,127);g.addColorStop(0,dark);g.addColorStop(.29,mid);g.addColorStop(.60,e.iris);g.addColorStop(.92,pale);g.addColorStop(1,mix(e.iris,'#f9c9c2',.5));fill(ctx,g);
 // Hand-drawn translucent wash and an irregular lower rim.
 path(ctx,[['moveTo',-110,28],['bezierCurveTo',-62,102,32,127,110,33],['lineTo',110,140],['lineTo',-110,140],['closePath']]);fill(ctx,'#fff0da35');
 path(ctx,[['moveTo',-99,57],['bezierCurveTo',-66,103,31,124,91,60],['bezierCurveTo',65,111,-21,139,-72,101],['closePath']]);fill(ctx,'#fff5e64d');
 const shade=ctx.createLinearGradient(0,-124,0,3);shade.addColorStop(0,'#281b2b80');shade.addColorStop(1,'#281b2b00');ctx.fillStyle=shade;ctx.fillRect(-110,-124,220,128);
 for(let i=0;i<23;i++){const a=.16+i*2.399963,rad=69+18*Math.sin(i*1.8),x=Math.cos(a)*rad,y=Math.sin(a)*rad*1.18;ctx.globalAlpha=.06+.04*(i%3);oval(ctx,x,y,2+i%4,4+(i%4),a);fill(ctx,i%2?'#fff2db':'#563946')}
 ctx.globalAlpha=1;ctx.restore();path(ctx,outline);ctx.strokeStyle=mix(e.line,e.iris,.30);ctx.lineWidth=3.5;ctx.stroke();
}
function pupil(ctx,e,images){
 ctx.save();ctx.translate(e.pupilX*138,e.pupilY*145);ctx.scale(e.pupilSize,e.pupilSize);
 if(!localCrop(ctx,images[e.pupilFile],e,-60,-70,120,140)){
  if(e.pupilShape==='heart')heart(ctx);else if(e.pupilShape==='star')star(ctx);else oval(ctx,0,-11,42,55,-.08);
  if(e.pupilShape!=='none'){const g=ctx.createLinearGradient(0,-60,0,55);g.addColorStop(0,mix(e.pupil,'#160f18',.35));g.addColorStop(1,e.pupil);fill(ctx,g)}
 }
 ctx.restore();
}
function shine(ctx,e,images){
 if(e.highlight==='none'&&!images[e.highlightFile])return;
 ctx.save();ctx.globalAlpha=e.highlightOpacity;ctx.translate(e.highlightX*140,e.highlightY*145);ctx.scale(e.highlightSize,e.highlightSize);
 const heartMask=e.style==='local'&&e.source==='heart'&&images[e.highlightFile];
 if(!localCrop(ctx,images[e.highlightFile],e,...(heartMask?[-114,-143,228,286]:[-103,-120,206,240]))){
  if(e.highlight==='sparkle'){ctx.save();ctx.translate(-42,-57);ctx.scale(.55,.55);star(ctx);fill(ctx,'#fffdf9');ctx.restore()}
  else if(e.highlight==='oval'){oval(ctx,-43,-63,27,19,-.5);fill(ctx,'#fffdf9')}
  else {path(ctx,[['moveTo',-73,-59],['bezierCurveTo',-68,-83,-34,-98,-24,-79],['bezierCurveTo',-12,-56,-38,-39,-58,-43],['bezierCurveTo',-69,-44,-77,-48,-73,-59],['closePath']]);fill(ctx,'#fffdf9')}
  oval(ctx,49,46,12,9,-.5);fill(ctx,'#fff8f2');oval(ctx,31,63,4.5,4,0);fill(ctx,'#fff8f2b0');
 }
 ctx.restore();
}
function createMap(m,c){const t=new T.CanvasTexture(c);t.flipY=m.map.flipY;t.colorSpace=m.map.colorSpace;t.wrapS=m.map.wrapS;t.wrapT=m.map.wrapT;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=2;return t}
const redrawCanvases=new WeakMap();
function imageCopy(m){const im=original(m);let c=redrawCanvases.get(m);if(!c||c.width!==im.width||c.height!==im.height)c=canvas(im.width,im.height);const ctx=c.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(im,0,0);return [c,ctx]}
function drawIris(m,face,images){
 const [c,ctx]=imageCopy(m);for(let i=0;i<2;i++){const e=face[sideNames[i]];if(e.style==='original')continue;const cx=i===0?257:765,cy=260;
  ctx.clearRect(i*512,0,512,512);ctx.save();ctx.translate(cx,cy);
  if(e.style==='local'&&images[e.irisFile])localCrop(ctx,images[e.irisFile],e,...(e.source==='heart'?[-114,-143,228,286]:[-114,-130,228,260]));else if(e.style==='local'){ctx.restore();ctx.drawImage(original(m),i*512,0,512,512,i*512,0,512,512);continue}else jelly(ctx,e,images);
  if(e.style==='local'&&e.localTint==='on'){ctx.save();ctx.globalCompositeOperation='source-atop';ctx.globalAlpha=.40;ctx.fillStyle=e.iris;ctx.fillRect(-114,-130,228,260);ctx.restore()}
  if(images[e.nuanceFile]){ctx.save();ctx.globalAlpha=e.nuanceOpacity;ctx.globalCompositeOperation='source-atop';localCrop(ctx,images[e.nuanceFile],e,-114,-130,228,260);ctx.restore()}
  if(e.style==='jelly'||e.pupilFile||e.pupilShape!=='round')pupil(ctx,e,images);
  shine(ctx,e,images);
  if(e.style==='jelly'&&e.lowerLash){ctx.strokeStyle=e.line;ctx.lineWidth=3;ctx.lineCap='round';ctx.globalAlpha=.5;path(ctx,[['moveTo',-55,109],['quadraticCurveTo',-32,123,-13,122]]);ctx.stroke();ctx.globalAlpha=1}
  ctx.restore()
 }return c
}
function drawHighlight(m,face,images){const im=original(m);if(fullyClearedHighlight(im.width,im.height,sideNames.map(s=>face[s]),images)){const old=redrawCanvases.get(m);return old?.width===1&&old?.height===1?old:canvas(1,1)}const [c,ctx]=imageCopy(m);for(let i=0;i<2;i++){let e=face[sideNames[i]];if(e.style==='jelly'||e.style==='local'&&images[e.irisFile])ctx.clearRect(i*512,0,512,512)}return c}
function tintHalf(ctx,im,i,color,scale=1,cy=100,lashes='soft',image=null,e=null){
 const w=im.width/2,h=im.height,tmp=canvas(w,h),t=tmp.getContext('2d');
 if(image&&e)localCrop(t,image,e,0,0,w,h);else{t.translate(0,cy);t.scale(1,scale);t.translate(0,-cy);t.drawImage(im,i*w,0,w,h,0,0,w,h)}
 if(lashes==='little'){t.globalCompositeOperation='destination-in';t.fillStyle='#fff';t.fillRect(15,0,w-30,h)}
 t.globalCompositeOperation='source-in';t.fillStyle=color;t.fillRect(0,0,w,h);
 ctx.clearRect(i*w,0,w,h);if(lashes!=='none')ctx.drawImage(tmp,i*w,0);tmp.width=tmp.height=1
}
function drawLine(m,face,images){const [c,ctx]=imageCopy(m),im=original(m);for(let i=0;i<2;i++){const e=face[sideNames[i]];if(e.style==='original')continue;tintHalf(ctx,im,i,e.line,e.lineWidth,99,e.lashes,images[e.lineFile],e)}return c}
function drawWhite(m,face){const [c,ctx]=imageCopy(m);for(let i=0;i<2;i++){const e=face[sideNames[i]];if(e.style==='original')continue;ctx.save();ctx.globalCompositeOperation='source-atop';ctx.globalAlpha=.32;ctx.fillStyle=e.white;ctx.fillRect(i*512,0,512,512);ctx.restore()}return c}
function drawBrow(m,face,images){
 const [c,ctx]=imageCopy(m),b=face.brow;if(b.style==='original')return c;
 ctx.clearRect(0,0,c.width,c.height);for(let i=0;i<2;i++){const cx=i===0?276:748;ctx.save();ctx.translate(cx,137+b.position*90);ctx.rotate((i===0?1:-1)*b.angle*Math.PI/180);ctx.scale(b.length,b.thickness);
 if(b.style==='local'&&images[b.file])localCrop(ctx,images[b.file],{cropX:0,cropY:0,cropW:1,cropH:1,importSide:'single'},-170,-19,340,38);
 else {path(ctx,b.style==='straight'?[['moveTo',-158,2],['quadraticCurveTo',-8,-16,158,-3],['quadraticCurveTo',-10,1,-158,5],['closePath']]:[['moveTo',-158,5],['bezierCurveTo',-81,-7,59,-17,158,-2],['bezierCurveTo',61,-8,-64,2,-158,5],['closePath']]);fill(ctx,b.color)}
 ctx.restore()}return c
}
function drawSkin(m,face){
 const [c,ctx]=imageCopy(m),cheek=face.cheek;if(cheek.style==='original'&&cheek.decoration==='none'&&face.nose==='original')return c;
 // Only the original small blush islands are edited; facial surface and mouth
 // UV remain the original model, including every expression morph target.
 const sample=ctx.getImageData(512,550,1,1).data,skin='rgb('+[sample[0],sample[1],sample[2]].join(',')+')';
 if(cheek.style!=='original'){for(const x of [325,697]){const g=ctx.createRadialGradient(x,704,45,x,704,152);g.addColorStop(0,skin);g.addColorStop(.63,skin);g.addColorStop(1,skin.replace('rgb','rgba').replace(')',',0)'));ctx.fillStyle=g;ctx.fillRect(x-155,549,310,310);if(cheek.style==='blush'){ctx.save();ctx.translate(x,704);ctx.scale(1,.57);const q=ctx.createRadialGradient(0,0,0,0,0,108*cheek.range);q.addColorStop(0,cheek.color+Math.round(cheek.opacity*255).toString(16).padStart(2,'0'));q.addColorStop(1,cheek.color+'00');ctx.fillStyle=q;ctx.fillRect(-140,-140,280,280);ctx.restore()}}}
 if(face.nose!=='original'){ctx.fillStyle=skin;oval(ctx,512,674,34,25);ctx.fill();if(face.nose==='tiny'){oval(ctx,512,674,11,6,-.05);fill(ctx,'#eab6aa')}}
 if(cheek.decoration==='freckles'){ctx.fillStyle='#a972627f';for(const x of [345,677])for(let i=0;i<5;i++){oval(ctx,x+Math.cos(i*2.4)*40,694+Math.sin(i*2.4)*17,3+i%2,3,0);ctx.fill()}}
 if(cheek.decoration==='tear-mole'){oval(ctx,687,680,5,5);fill(ctx,'#6e494b')}
 return c
}

function meshSlots(scene){const out={};scene.traverse(n=>{if(!n.isMesh)return;for(const m of [].concat(n.material??[])){for(const [k,re] of Object.entries(slots))if(re.test(m.name)&&m.map?.image)out[k]={m,n,originalMap:m.map}}});return out}
function getReferenced(geometry){const idx=geometry.index,ids=new Set();if(idx)for(let i=0;i<idx.count;i++)ids.add(idx.getX(i));else for(let i=0;i<geometry.attributes.position.count;i++)ids.add(i);return [...ids]}
function eyeGeometry(components,face,geo,sourceGeometries){
 for(const name of ['iris','highlight','white','line']){
  const n=components[name]?.n;if(!n)continue;const g=n.geometry;if(!geo.has(g)){const {base,morph}=originalFaceGeometry(g,sourceGeometries?.get(g));geo.set(g,{base,morph,ids:getReferenced(g)})}
  const {base,morph,ids}=geo.get(g),positions=g.attributes.position;
  for(const i of ids){const x=base.getX(i),y=base.getY(i),z=base.getZ(i);const e=face[x<0?'right':'left'],dir=x<0?-1:1,cx=dir*.063,cy=.865;
   const {x:baseX,y:sy}=eyeShapeScale(e),sx=baseX*(e.style==='local'&&e.source==='heart'&&['iris','highlight'].includes(name)?1.12:1),a=e.style==='original'?0:e.tilt*Math.PI/180*dir,cs=Math.cos(a),sn=Math.sin(a),dx=(x-cx)*sx,dy=(y-cy)*sy;
   const nx=cx+dx*cs-dy*sn+dir*(e.style==='original'?0:e.spacing*.1),ny=cy+dx*sn+dy*cs;
   positions.setXYZ(i,nx,ny,z);for(let j=0;j<morph.length;j++){const p=morph[j],v=g.morphAttributes.position[j],mx=p.getX(i)*sx,my=p.getY(i)*sy;v.setXYZ(i,mx*cs-my*sn,mx*sn+my*cs,p.getZ(i))}
  }
  positions.needsUpdate=true;for(const p of g.morphAttributes.position??[])p.needsUpdate=true;
 }
}
export function createFaceController(scene,{sourceGeometries}={}){
 const components=meshSlots(scene),textures=new Map(),images={},imagePromises=new Map(),geo=new Map();let face=normalizeFace(),signature='',geomSignature='',generation=0,disposed=false,redrawTimer=null;
 function resetMap(k){const slot=components[k];if(!slot)return;const old=textures.get(k);if(old){const image=old.image;old.dispose();if(image?.tagName==='CANVAS')image.width=image.height=1}textures.delete(k);redrawCanvases.delete(slot.m);slot.m.map=slot.originalMap;slot.m.needsUpdate=true}
 function update(k,c){const slot=components[k];if(!slot)return;let t=textures.get(k);if(t){const old=t.image;t.image=c;t.needsUpdate=true;if(old!==c&&old?.tagName==='CANVAS')old.width=old.height=1}else{t=createMap(slot.m,c);textures.set(k,t)}redrawCanvases.set(slot.m,c);slot.m.map=t;slot.m.toneMapped=false;slot.m.needsUpdate=true}
 function draw(){if(disposed)return;
  const active=sideNames.some(side=>face[side].style!=='original');
  for(const [k,fn] of [['iris',drawIris],['highlight',drawHighlight],['line',drawLine],['white',drawWhite]])if(components[k])active?update(k,fn(components[k].m,face,images)):resetMap(k);
  if(components.brow)face.brow.style==='original'?resetMap('brow'):update('brow',drawBrow(components.brow.m,face,images));
  if(components.skin){const changed=face.cheek.style!=='original'||face.cheek.decoration!=='none'||face.nose!=='original';changed?update('skin',drawSkin(components.skin.m,face)):resetMap('skin')}
  const gsig=JSON.stringify(sideNames.map(k=>{const e=face[k];return [e.style,e.source,e.shape,e.size,e.width,e.height,e.spacing,e.tilt]}));if((active||geo.size)&&gsig!==geomSignature){eyeGeometry(components,face,geo,sourceGeometries);geomSignature=gsig}
 }
 // Always read immutable source maps, not a preceding paint pass.
 
 function redraw(){for(const s of Object.values(components))s.m.map=s.originalMap;const actual=face;face={...face};for(const k of sideNames)if(face[k].style==='local'&&!images[face[k].irisFile])face[k]={...face[k],style:'original'};draw();face=actual}
 function scheduleRedraw(){if(disposed||redrawTimer!==null)return;redrawTimer=setTimeout(()=>{redrawTimer=null;if(!disposed)redraw()},0)}
 function apply(value){const next=normalizeFace(value),key=JSON.stringify(next);if(key===signature)return;signature=key;face=next;const id=++generation;
  // Geometry/texture default is strictly untouched for old saves.
  redraw();const refs=new Set([...sideNames.flatMap(s=>['irisFile','nuanceFile','pupilFile','highlightFile','lineFile'].map(k=>face[s][k])),face.brow.file].filter(Boolean));
  for(const ref of Object.keys(images))if(!refs.has(ref)){images[ref].close?.();delete images[ref]}
  for(const ref of refs)if(!images[ref]&&!imagePromises.has(ref)){const p=restoreFaceTexture(ref).then(f=>f?createImageBitmap(f):null).then(img=>{imagePromises.delete(ref);if(disposed||!JSON.stringify(face).includes(ref)){img?.close();return}if(img)images[ref]=img;if(generation===id||JSON.stringify(face).includes(ref))scheduleRedraw()}).catch(()=>imagePromises.delete(ref));imagePromises.set(ref,p)}
 }
 function morph(options={}){
  // Use the source rig's per-eye/mouth morphs rather than detached overlays.
  const blink=Math.max(0,Math.min(1,options.blink??0));
  for(const [k,{n}] of Object.entries(components)){if(!n.morphTargetInfluences)continue;const d=n.morphTargetDictionary??{},a=n.morphTargetInfluences;
   const set=(name,v)=>{if(d[name]!==undefined)a[d[name]]=Math.max(a[d[name]]??0,v)};
   if(['iris','highlight','white','line','skin'].includes(k)){
    
    for(const [e,suffix] of [[face.left,'L'],[face.right,'R']])if(e.style!=='original'){if(e.shape==='half')set('Fcl_EYE_Close_'+suffix,.30*(1-blink));else if(e.shape==='smile')set('Fcl_EYE_Joy_'+suffix,.72*(1-blink))}
   }
   if((k==='skin'||k==='mouth')&&!options.speaking){if(face.mouth==='smile')set('Fcl_MTH_Up',.6);else if(face.mouth==='pout')set('Fcl_MTH_Down',.6);else if(face.mouth==='small')set('Fcl_MTH_Small',.75)}
  }
 }
 function clearMorph(){for(const {n} of Object.values(components)){const d=n.morphTargetDictionary??{},a=n.morphTargetInfluences;if(a)for(const k of ['Fcl_EYE_Close_L','Fcl_EYE_Close_R','Fcl_EYE_Joy_L','Fcl_EYE_Joy_R','Fcl_MTH_Up','Fcl_MTH_Down','Fcl_MTH_Small'])if(d[k]!==undefined)a[d[k]]=0}}
 return {apply,morph,clearMorph,dispose(){if(disposed)return;disposed=true;if(redrawTimer!==null)clearTimeout(redrawTimer);redrawTimer=null;for(const [k] of textures)resetMap(k);for(const [key,img] of Object.entries(images)){img.close?.();delete images[key]}imagePromises.clear();geo.clear()}};
}
