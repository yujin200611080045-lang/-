import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import * as T from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {attachHairAtHead} from './local-hair.mjs?v=10';
const hashes={"base":"4a411c9ab844df158c295eb85e9ed128cca9b4ec9ab73dd417d0aedd84dde7dd","sailor":"960a35f18aa2c54a7dd8a7e6110a5517578d3780c6b0ad50896da53f9a0bee54","pig":"25fdcb15150f71c23482734ba02aec0b57da615ba8a5b21fc377625176f51f7b"};
function release(root){
 root?.removeFromParent();const gs=new Set(),ms=new Set(),ts=new Set(),ss=new Set();
 root?.traverse(n=>{if(n.isMesh){gs.add(n.geometry);for(const m of [].concat(n.material)){ms.add(m);for(const t of Object.values(m))if(t?.isTexture)ts.add(t)}}if(n.isSkinnedMesh)ss.add(n.skeleton)});
 for(const s of ss)s.dispose();for(const g of gs)g.dispose();for(const m of ms)m.dispose();for(const t of ts){t.dispose();t.source?.data?.close?.()}
}
async function fitLocalMufflerInternal(file,avatar,anchor,kind){
 if(!hashes[kind]||!file||file.size>1024*1024)throw Error('无效围巾资源');
 const bytes=await file.arrayBuffer(),manager=new T.LoadingManager(),urls=new Set();let root,pivot;
 manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error('配饰禁止外部资源');urls.add(url);return url});
 try{
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==hashes[kind])throw Error('围巾校验失败');
  ({scene:root}=await new GLTFLoader(manager).parseAsync(bytes,''));
 }finally{new Uint8Array(bytes).fill(0);for(const u of urls)URL.revokeObjectURL(u)}
 try{
  let meshes=0;const bones=new Set(),fur=new Set(),paw=[],fish=[];
  root.traverse(n=>{if(n.isMesh){meshes++;if(n.material?.name?.startsWith('Muffler_Fur'))fur.add(n.material);if(n.name.includes('nikukyu'))paw.push(n);if(/_pin$|_sakana$/.test(n.name))fish.push(n);n.frustumCulled=false}if(n.isSkinnedMesh)for(const b of n.skeleton.bones)bones.add(b)});
  if(meshes!==6||bones.size!==4||!fur.size||paw.length!==1||fish.length!==2)throw Error('围巾结构异常');
  pivot=attachHairAtHead(root,avatar,anchor);pivot.name='MochiMufflerAttachment_'+kind;pivot.visible=false;
  const original=new Map([...fur].map(m=>[m,m.color.clone()]));
  const swing=[...bones].filter(b=>/MuffBone_[LR]$/.test(b.name)).map((b,i)=>({b,rest:b.quaternion.clone(),phase:i*1.4}));
  const axis=new T.Vector3(1,0,0),q=new T.Quaternion();let time=0,energy=0;
  return {setVisible(v){pivot.visible=Boolean(v)},setLook(look){for(const m of fur){if(look.mochiMufflerColor==='#686363')m.color.copy(original.get(m));else if(/^#[0-9a-f]{6}$/i.test(look.mochiMufflerColor))m.color.set(look.mochiMufflerColor)}for(const n of paw)n.visible=look.mochiMufflerPaw!==false;for(const n of fish)n.visible=look.mochiMufflerFish!==false},tick(dt,moving){time+=Math.max(0,Math.min(.1,dt));energy=T.MathUtils.lerp(energy,moving?1:0,Math.min(1,dt*5));for(const {b,rest,phase} of swing)b.quaternion.copy(rest).multiply(q.setFromAxisAngle(axis,Math.sin(time*4+phase)*(.003+energy*.012)))},dispose(){release(root);pivot.removeFromParent()}};
 }catch(e){release(root);pivot?.removeFromParent();throw e}
}

export function fitLocalMuffler(file,avatar,anchor,kind){return modelDecodeQueue.run(()=>fitLocalMufflerInternal(file,avatar,anchor,kind),{priority:5})}
