import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import * as T from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';

// Private fitted candidate. Only the matching local file can activate this mask.
const FITTED_PIG_SHA256='b62373360ea9995cf57c71c3db06d65a569499051c531b4efe13c7dab39409c4';
const covered=(x,y)=>((.385<y&&y<.745&&Math.abs(x)<.145)||(.625<y&&y<.800&&.09<Math.abs(x)&&Math.abs(x)<.281));
export function maskCoveredBody(avatar){
 const root=avatar.getObjectByName('Body');
 if(!root)throw Error('找不到麻薯身体网格');
 const backups=[];
 root.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!mesh.geometry.index)return;
  const g=mesh.geometry,pos=g.attributes.position,old=g.index,kept=[],p=new T.Vector3();
  const hidden=i=>{p.fromBufferAttribute(pos,i);return covered(p.x,p.y)};
  for(let i=0;i<old.count;i+=3){const a=old.getX(i),b=old.getX(i+1),c=old.getX(i+2);if(!(hidden(a)&&hidden(b)&&hidden(c)))kept.push(a,b,c)}
  backups.push([g,old]);g.setIndex(new T.BufferAttribute(new old.array.constructor(kept),1));
 });
 return ()=>{for(const [g,index] of backups)g.setIndex(index)};
}
function release(mesh){
 mesh.removeFromParent();mesh.skeleton?.dispose();mesh.geometry.dispose();
 for(const m of [].concat(mesh.material??[])){for(const v of Object.values(m))if(v?.isTexture){v.dispose();v.source?.data?.close?.()}m.dispose()}
}
async function fitLocalPigInternal(file,avatar){
 if(!file||file.size>16*1024*1024)throw Error('请选择已适配的本地小猪卫衣 GLB');
 const bytes=await file.arrayBuffer(),urls=new Set(),manager=new T.LoadingManager();
 manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error('服装禁止加载外部资源');urls.add(url);return url});
 let src;
 try{
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==FITTED_PIG_SHA256)throw Error('请使用麻薯专用适配版小猪卫衣');
  ({scene:src}=await new GLTFLoader(manager).parseAsync(bytes,''));
 }finally{new Uint8Array(bytes).fill(0);for(const u of urls)URL.revokeObjectURL(u)}
 let sourceMesh,bodyMesh;
 src.traverse(n=>{if(n.isSkinnedMesh)sourceMesh=n});
 avatar.getObjectByName('Body')?.traverse(n=>{if(n.isSkinnedMesh&&!bodyMesh)bodyMesh=n});
 if(!sourceMesh||!bodyMesh){if(sourceMesh)release(sourceMesh);throw Error('服装骨骼或身体网格缺失')}
 try{
  const byName=new Map(bodyMesh.skeleton.bones.map((b,i)=>[b.name,{bone:b,inverse:bodyMesh.skeleton.boneInverses[i]}]));
  const pairing=sourceMesh.skeleton.bones.map(b=>byName.get(b.name));
  if(pairing.some(x=>!x))throw Error('服装骨骼与麻薯不匹配');
  const old=sourceMesh.skeleton;
  const bind=sourceMesh.bindMatrix.clone();
  sourceMesh.bind(new T.Skeleton(pairing.map(x=>x.bone),pairing.map(x=>x.inverse.clone())),bind);
  old.dispose();
  sourceMesh.removeFromParent();avatar.add(sourceMesh);sourceMesh.frustumCulled=false;
  // Body mask is applied only after a verified garment has been fully loaded.
  const unmask=maskCoveredBody(avatar);
  let removed=false;
  return {mesh:sourceMesh,dispose(){if(removed)return;removed=true;unmask();release(sourceMesh)}};
 }catch(e){release(sourceMesh);throw e}
}

export function fitLocalPig(file,avatar){return modelDecodeQueue.run(()=>fitLocalPigInternal(file,avatar),{priority:5})}
