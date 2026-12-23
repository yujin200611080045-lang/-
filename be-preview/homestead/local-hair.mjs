import {resizeAvatarTextures} from './avatar-texture-budget.mjs';
import {createHairPaletteCache} from './hair-palette-cache.mjs?v=1';
import {markHome} from './startup-diagnostics.mjs?v=3';
import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import * as T from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';

// Exact fitted local resource. No model data or external network paths.
export const FITTED_HAIR_SHA256='5da2c52f4f025f931b68ae5e58b2b389b97a9c3b17c5b080c99d6c7bcb859057';
export const PARTS_HAIR_SHA256='d515d0b98cf7dd6d6d4462d73ef2d8f01287a9c1e829f8dc553d21c704a51432';
export const USAGI_SHA256='8595faa3b5331a186816dc48ac38cb1e1bc05b64109a0297d4dd54f2f01b5ee7';
const V125_PARTS_SHA256='28caf99f5dc9e9e398fb5319bb13aeadf7aaee49307c4686450bd1c0c0b60430';
const V124_PARTS_SHA256='6c4192b0a6a0b91f4dd406aee629afbf2cc75bdbfa0b6a251459387c1c7e612f';
const V123_PARTS_SHA256='34971eb0bd7f46c9f2939dfed085e297a4bced3a592641231fb5e9a3367d5b0d'
const V122_PARTS_SHA256='e75f12c3fd00f48fe303dad4ab19da903893d73a7edf8f8bbe95c7939ccd18b5';
const PREVIOUS_PARTS_SHA256='b311f9f72c2a157737fb56805de466e4a1eeb01b30049305698ec990419df3b6';
const LEGACY_PARTS_SHA256='ef9070dd5dc136e2422a22da43fcb3b5f3d797306992adb77fc7de5d12046213';
function release(root,extraTextures=[]){
 root?.removeFromParent();
 const geometries=new Set(),materials=new Set(),textures=new Set(extraTextures),skeletons=new Set(),images=new Set();
 root?.traverse(n=>{if(n.isMesh){geometries.add(n.geometry);for(const m of [].concat(n.material??[])){materials.add(m);for(const x of Object.values(m))if(x?.isTexture)textures.add(x)}}if(n.isSkinnedMesh)skeletons.add(n.skeleton)});
 for(const s of skeletons)s.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures){t.dispose();if(t.source?.data)images.add(t.source.data)}for(const image of images)image.close?.()
}
export function attachHairAtHead(root,avatar,head){
 let body;
 avatar.getObjectByName('Body')?.traverse(n=>{if(!body&&n.isSkinnedMesh)body=n});
 const i=body?.skeleton.bones.indexOf(head)??-1;
 if(i<0)throw Error('找不到麻薯头部绑定骨骼');
 // Model-space rest mesh attaches without snapping to head's origin while the avatar is animated.
 const pivot=new T.Group();pivot.name='MochiHairAttachment';
 body.skeleton.boneInverses[i].decompose(pivot.position,pivot.quaternion,pivot.scale);
 head.add(pivot);pivot.add(root);
 return pivot;
}
async function fitLocalHairInternal(file,avatar,head,style='platinum',{textureBudget=false}={}){
 if(!file||file.size>8*1024*1024)throw Error('请选择已适配的麻薯发型 GLB');
 const bytes=await file.arrayBuffer(),urls=new Set(),manager=new T.LoadingManager();
 manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error('发型禁止请求外部资源');urls.add(url);return url});
 let root,pivot,usagi=false,paletteCache=null,decodePalette=null;const palettes=new Map(),originalTextures=new Set();
 try{
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  usagi=hash===USAGI_SHA256;
  if((style==='usagi')!==usagi)throw Error('发型与文件不匹配');
  if(!usagi&&hash!==FITTED_HAIR_SHA256&&hash!==PARTS_HAIR_SHA256&&hash!==LEGACY_PARTS_SHA256&&hash!==PREVIOUS_PARTS_SHA256&&hash!==V122_PARTS_SHA256&&hash!==V123_PARTS_SHA256&&hash!==V124_PARTS_SHA256&&hash!==V125_PARTS_SHA256)throw Error('请选择已适配的铂金短发试装版');
  const gltf=await new GLTFLoader(manager).parseAsync(bytes,'');root=gltf.scene;
  if(usagi){
   const list=gltf.parser.json.extras?.mochiHairPalettes;
   const names=['white','pink','black','gold','blue'],parser=gltf.parser,json=parser.json;
   if(!names.every(name=>Number.isInteger(list?.[name])))throw Error('发型原色缺失');
   const whiteDef=json.textures[list.white],white=await parser.getDependency('texture',list.white);
   if(!white)throw Error('发型白色原图缺失');
   white.colorSpace=T.SRGBColorSpace;palettes.set('white',white);
   root.traverse(n=>{if(n.isMesh)for(const m of [].concat(n.material??[]))for(const t of Object.values(m))if(t?.isTexture)originalTextures.add(t)});
   originalTextures.add(white);
   const blobs=new Map(),loader=parser.textureLoader;
   // The audited GLB has plain embedded PNGs using the same sampler.
   // Any unexpected texture configuration falls back to the original path.
   const compatible=names.every(name=>{const t=json.textures[list[name]],im=json.images[t?.source];return t&&t.sampler===whiteDef.sampler&&!t.extensions&&im&&im.mimeType==='image/png'&&Number.isInteger(im.bufferView)&&im.uri===undefined&&!im.extensions});
   if(compatible){
    for(const name of names)if(name!=='white'){
     const im=json.images[json.textures[list[name]].source];
     blobs.set(name,new Blob([await parser.getDependency('bufferView',im.bufferView)],{type:im.mimeType}));
    }
    // Keep only compressed image blobs and the loader, never the GLTF parser.
    decodePalette=(name,cancelled)=>modelDecodeQueue.run(async()=>{
     if(cancelled())throw new DOMException('Palette cancelled','AbortError');
     const url=URL.createObjectURL(blobs.get(name));
     try{
      const decoded=await loader.loadAsync(url);const texture=white.clone();
      if(loader.isImageBitmapLoader)texture.source=new T.Source(decoded);
      else{texture.source=decoded.source;decoded.dispose()}
      if(textureBudget)markHome('avatar-texture-budget',{resource:'hair-palette',...await resizeAvatarTextures(null,{max:1024,extra:[texture]})});
      texture.needsUpdate=true;return texture;
     }finally{URL.revokeObjectURL(url);urls.delete(url)}
    },{priority:5,cancelled});
   }else for(const name of names)if(name!=='white'){const tex=await parser.getDependency('texture',list[name]);if(!tex)throw Error('发型原色缺失');tex.colorSpace=T.SRGBColorSpace;palettes.set(name,tex);originalTextures.add(tex)}

  }
  if(textureBudget)markHome('avatar-texture-budget',{resource:'hair',...await resizeAvatarTextures(root,{max:1024,extra:[...originalTextures,...palettes.values()]})});
 }catch(e){release(root,[...originalTextures,...palettes.values()]);throw e}finally{new Uint8Array(bytes).fill(0);for(const u of urls)URL.revokeObjectURL(u)}
 try{
  const rigs=new Set(),materials=new Set(),parts=new Map();let meshes=0;
  root.traverse(n=>{if(n.isSkinnedMesh){meshes++;n.frustumCulled=false;for(const b of n.skeleton.bones)rigs.add(b);for(const m of [].concat(n.material)){materials.add(m);const match=m.name.match(usagi?/^Usagi_(front|middle|back)$/:/^Platinum_(front|middle|back)$/);if(match)parts.set(match[1],{mesh:n,material:m})}}});
  if(usagi?!(meshes===3&&parts.size===3&&rigs.size===34):!(((meshes===1&&parts.size===0)||(meshes===3&&parts.size===3))&&rigs.size===25))throw Error('发型骨骼数量不匹配');
  pivot=attachHairAtHead(root,avatar,head);
  const swing=[...rigs].filter(b=>b.parent?.isBone&&/front|side|back|braidring|kesaki/i.test(b.name)).map((b,i)=>({b,rest:b.quaternion.clone(),phase:i*.71}));
  const axis=new T.Vector3(0,0,1),q=new T.Quaternion();
  let time=0,energy=0,removed=false;
  if(decodePalette)paletteCache=createHairPaletteCache({white:palettes.get('white'),names:['white','pink','black','gold','blue'],load:decodePalette,release:t=>{t.dispose();t.source?.data?.close?.()},assign:maps=>{for(const [key,map] of maps){const m=parts.get(key)?.material;if(m&&m.map!==map){m.map=map;m.needsUpdate=true}}}});
  return {
   setColor(color){if(/^#[0-9a-f]{6}$/i.test(color))for(const m of materials)m.color.set(color)},
   setVisible(v){pivot.visible=Boolean(v)},
   setParts(settings){const desired=new Map();for(const [key,{mesh,material}] of parts){const choice=settings[key];if(choice){mesh.visible=choice.enabled!==false;if(/^#[0-9a-f]{6}$/i.test(choice.color))material.color.set(choice.color)}if(usagi){const palette=mesh.visible?(choice?.palette??'white'):'white';desired.set(key,palette);if(!paletteCache){const map=palettes.get(palette)||palettes.get('white');if(material.map!==map){material.map=map;material.needsUpdate=true}}}}return paletteCache?.select(desired).then(ok=>{if(ok)markHome('avatar-hair-palettes',{decoded:paletteCache.count()});return ok})},
   tick(dt,moving){dt=Math.max(0,Math.min(dt,.1));time+=dt;energy=T.MathUtils.lerp(energy,moving?1:0,1-Math.exp(-dt*6));for(const {b,rest,phase} of swing)b.quaternion.copy(rest).multiply(q.setFromAxisAngle(axis,Math.sin(time*4+phase)*(.004+energy*.014)))},
   dispose(){if(removed)return;removed=true;if(paletteCache){for(const {material} of parts.values())material.map=palettes.get('white');paletteCache.dispose()}release(root,[...originalTextures,...palettes.values()]);palettes.clear();originalTextures.clear();decodePalette=null;pivot.removeFromParent()}
  };
 }catch(e){paletteCache?.dispose();release(root,[...originalTextures,...palettes.values()]);pivot?.removeFromParent();throw e}
}

export function fitLocalHair(file,avatar,head,style,options){return modelDecodeQueue.run(()=>fitLocalHairInternal(file,avatar,head,style,options),{priority:5})}
