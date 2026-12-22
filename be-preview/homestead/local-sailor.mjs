import {releaseGeneratedTexture} from './face-resource-policy.mjs?v=1';
import {shareIdenticalImageSources} from './avatar-identical-images.mjs?v=1';
import {markHome} from './startup-diagnostics.mjs?v=3';
import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import * as T from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {SAILOR_COLORS,recolorPixels,hasSailorPalette} from './sailor-palette.mjs?v=1';

// Verified private candidate only. The actual garment is never fetched from a public URL.
export const SAILOR_SHA256='8b358390596f8e8f0b2f3977c048df36c854fe115c095b51eca65c80df69a285';
export const SAILOR_PARTS=['top','bottom','shoes','hat','accessories'];
export function sailorPart(name){
 if(/N00_007_01_Tops/.test(name))return 'top';
 if(/N00_011_04_Bottoms/.test(name))return 'bottom';
 if(/N00_005_01_Shoes|N00_011_03_Bottoms|N00_010_01_Onepiece_00_CLOTH_02/.test(name))return 'shoes';
 if(/Accessory_StrawHat/.test(name))return 'hat';
 if(/N00_000_Hair_00_HAIR/.test(name))return 'accessories';
 return null;
}
function maskFeet(bodyMeshes){
 const saved=[];
 for(const n of bodyMeshes){
  const g=n.geometry,idx=g.index,pos=g.attributes.position;
  if(!idx)throw Error('麻薯身体索引缺失');
  const keep=[];
  for(let i=0;i<idx.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
   if(!(pos.getY(a)<.175&&pos.getY(b)<.175&&pos.getY(c)<.175))keep.push(a,b,c);
  }
  saved.push([g,idx]);g.setIndex(new T.BufferAttribute(new idx.array.constructor(keep),1));
 }
 return ()=>{for(const [g,idx] of saved)g.setIndex(idx)};
}
async function fitLocalSailorInternal(file,avatar){
 if(!file||file.size>8*1024*1024)throw Error('请选择适配后的糖果水手服');
 const bytes=await file.arrayBuffer(),manager=new T.LoadingManager(),urls=new Set();
 manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error('服装禁止请求外部资源');urls.add(url);return url});
 let source;
 try{
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==SAILOR_SHA256)throw Error('文件不是已验收的糖果水手服适配版');
  ({scene:source}=await shareIdenticalImageSources(new GLTFLoader(manager),bytes,count=>markHome('avatar-identical-images',{resource:'sailor',count})).parseAsync(bytes,''));
 }finally{new Uint8Array(bytes).fill(0);for(const url of urls)URL.revokeObjectURL(url)}
 const meshes=[],bodyMeshes=[],extras=[],buckets=new Map(SAILOR_PARTS.map(p=>[p,[]]));
 source.traverse(n=>{if(n.isSkinnedMesh)meshes.push(n)});
 avatar.getObjectByName('Body')?.traverse(n=>{if(n.isSkinnedMesh)bodyMeshes.push(n)});
 const geometry=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 for(const mesh of meshes){geometry.add(mesh.geometry);skeletons.add(mesh.skeleton);for(const mat of [].concat(mesh.material)){materials.add(mat);for(const val of Object.values(mat))if(val?.isTexture)textures.add(val)}}
 let unmask=null,disposed=false;
 const originalMaps=new Map([...materials].map(m=>[m,m.map]));
 const colorMaps=new Map();
 let currentColor='white';
 function dispose(){
  if(disposed)return;disposed=true;unmask?.();unmask=null;for(const mesh of meshes)mesh.removeFromParent();
  for(const bone of extras)bone.removeFromParent();
  for(const maps of colorMaps.values())for(const t of maps.values())releaseGeneratedTexture(t);colorMaps.clear();
  for(const s of skeletons)s.dispose();for(const g of geometry)g.dispose();for(const m of materials)m.dispose();for(const t of textures){t.dispose();t.source?.data?.close?.()}
 }
 try{
  if(!bodyMeshes.length||meshes.length!==10)throw Error('服装或身体网格数量异常');
  const reference=bodyMeshes[0].skeleton;
  const mapped=new Map(reference.bones.map((b,i)=>[b.name,{bone:b,inverse:reference.boneInverses[i]}]));
  if(mapped.size!==59)throw Error('原始麻薯骨骼版本不一致');
  function attach(b,inverse){
   if(mapped.has(b.name))return mapped.get(b.name);
   if(!b.parent?.isBone)throw Error('附加骨骼缺少父骨骼：'+b.name);
   const orig=meshes[0].skeleton;const i=orig.bones.indexOf(b.parent);
   if(i<0)throw Error('附加骨骼父节点未绑定');
   const parent=attach(b.parent,orig.boneInverses[i]).bone;
   const clone=new T.Bone();clone.name=b.name;clone.position.copy(b.position);clone.quaternion.copy(b.quaternion);clone.scale.copy(b.scale);
   parent.add(clone);extras.push(clone);const entry={bone:clone,inverse};mapped.set(b.name,entry);return entry;
  }
  // Map all secondary bones through the intact source hierarchy before rebinding any mesh.
  const rig=meshes[0].skeleton;for(let i=0;i<rig.bones.length;i++)attach(rig.bones[i],rig.boneInverses[i]);
  if(extras.length!==39)throw Error('附加骨骼丢失');
  for(const mesh of meshes){
   const mats=[].concat(mesh.material);if(mats.length!==1)throw Error('服装材质未分离');
   const part=sailorPart(mats[0].name);if(!part)throw Error('未知服装部件：'+mats[0].name);
   const original=mesh.skeleton,pairs=original.bones.map(b=>mapped.get(b.name));
   if(pairs.some(x=>!x))throw Error('服装骨骼未匹配');
   const skel=new T.Skeleton(pairs.map(x=>x.bone),pairs.map(x=>x.inverse.clone()));skeletons.add(skel);
   mesh.bind(skel,mesh.bindMatrix.clone());mesh.removeFromParent();avatar.add(mesh);mesh.frustumCulled=false;buckets.get(part).push(mesh);
  }
  if([...buckets.values()].some(x=>!x.length))throw Error('服装部件不完整');
  function setParts(parts={}){
   if(disposed)return;
   for(const [part,list] of buckets)for(const mesh of list)mesh.visible=parts[part]!==false;
   const shoes=parts.shoes!==false;
   if(shoes&&!unmask)unmask=maskFeet(bodyMeshes);
   if(!shoes&&unmask){unmask();unmask=null}
  }
  function setColor(color='white'){
   if(disposed||color===currentColor)return;
   if(!SAILOR_COLORS.includes(color))throw Error('未知水手服配色');
   let maps=colorMaps.get(color);
   if(color!=='white'&&!maps){
    maps=new Map();
    try{
     for(const [mat,original] of originalMaps){
      if(!original||!hasSailorPalette(color,mat.name))continue;
      const image=original.image,w=image?.width,h=image?.height;
      if(!w||!h)throw Error('本机水手服贴图无法读取');
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
      const pixels=ctx.getImageData(0,0,w,h);recolorPixels(color,mat.name,pixels.data,w,h);ctx.putImageData(pixels,0,0);
      const texture=original.clone();texture.source=new T.Source(canvas);texture.needsUpdate=true;maps.set(mat,texture);
     }
     if(maps.size!==8)throw Error('水手服配色材质不完整');
     colorMaps.set(color,maps);
    }catch(e){for(const t of maps.values())releaseGeneratedTexture(t);throw e}
   }
   for(const [mat,original] of originalMaps){mat.map=maps?.get(mat)??original;mat.needsUpdate=true}
   currentColor=color;
   // Retain only the active generated palette. Original maps remain available.
   for(const [key,oldMaps] of colorMaps)if(key!==color){for(const t of oldMaps.values())releaseGeneratedTexture(t);colorMaps.delete(key)};
  }
  setParts();
  return {hideHair:false,setParts,setColor,dispose,info:{meshCount:meshes.length,addedBones:extras.length}};
 }catch(e){dispose();throw e}
}

export function fitLocalSailor(file,avatar){return modelDecodeQueue.run(()=>fitLocalSailorInternal(file,avatar),{priority:5})}
