// Automatically provision previously fitted resources for the exact user's private
// exported Mochi file, using the existing device vault. No public key or source
// asset is shipped. Browser-side encryption is not DRM.
import {rememberPig,rememberSailor,restorePig,restoreSailor,rememberFaceTexture,restoreFaceTexture} from './mochi-device.mjs?v=7';
const BASE_SHA='47c1868bb9ed8e1dcea777433b601d78d084b03e8bd019a21d03ca018219753e';
const heartKey='be-face-heart-v1';
const spec={heart:{sizes:[376514],keys:['left-irisFile','left-highlightFile','right-irisFile','right-highlightFile']},outfits:{sizes:[460000,460000,460000,460000,460000,460000,231040],keys:['pig','sailor']}};
const encode=s=>new TextEncoder().encode(s);
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export async function openPreparedPacket(baseFile,name,packet){
 const s=spec[name];if(!s||!baseFile||packet.byteLength!==s.sizes.reduce((a,b)=>a+b,0))throw Error('准备好的资源不完整');
 const source=new Uint8Array(await baseFile.arrayBuffer()),prefix=encode('BE:private-user-prepared:mochi:'+name+':v1\0'),material=new Uint8Array(prefix.length+source.length);
 let raw,plain;
 try{if(hex(await crypto.subtle.digest('SHA-256',source))!==BASE_SHA)throw Error('当前素体不是该设备的适配版本');material.set(prefix);material.set(source,prefix.length);raw=new Uint8Array(await crypto.subtle.digest('SHA-256',material));const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);const b=new Uint8Array(packet);plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:encode('BE:prepared:'+name+':v1')},key,b.subarray(12));
 const v=new DataView(plain),n=v.getUint32(0,true);if(n>4096||n+4>plain.byteLength)throw Error('资源表无效');
 const rows=JSON.parse(new TextDecoder().decode(new Uint8Array(plain,4,n)));let offset=n+4;const files={};
 for(const k of s.keys){const len=rows[k];if(!Number.isInteger(len)||len<8||offset+len>plain.byteLength)throw Error('资源长度无效');const png=name==='heart';files[k]=new File([new Uint8Array(plain,offset,len)],k+(png?'.png':'.glb'),{type:png?'image/png':'model/gltf-binary'});offset+=len}
 if(offset!==plain.byteLength)throw Error('资源边界无效');return files
 }finally{source.fill(0);material.fill(0);raw?.fill(0);if(plain)new Uint8Array(plain).fill(0)}
}
async function fetchPrepared(baseFile,name){
 const chunks=await Promise.all(spec[name].sizes.map(async(n,i)=>{const r=await fetch(new URL('../wardrobe-assets/prepared-'+name+'-v1-'+i+'.bin',import.meta.url),{credentials:'same-origin',redirect:'error'});if(!r.ok)throw Error('已适配资源加载失败');const b=new Uint8Array(await r.arrayBuffer());if(b.length!==n)throw Error('资源长度异常');return b}));
 const packet=new Uint8Array(chunks.reduce((n,b)=>n+b.length,0));let pos=0;try{for(const b of chunks){packet.set(b,pos);pos+=b.length}return await openPreparedPacket(baseFile,name,packet.buffer)}finally{packet.fill(0);for(const b of chunks)b.fill(0)}
}
export function preparedHeartIds(){try{const v=JSON.parse(localStorage.getItem(heartKey)||'null');return ['left','right'].every(s=>['irisFile','highlightFile'].every(k=>/^face:[a-f0-9]{64}$/.test(v?.[s]?.[k])))?v:null}catch{return null}}
let pending=null,baseIdentity,installPending=null;
export function installPreparedResources(baseFile){
 if(!baseFile)return Promise.resolve(false);
 if(pending&&baseIdentity===baseFile)return pending;
 baseIdentity=baseFile;
 pending=(async()=>{
  const hash=hex(await crypto.subtle.digest('SHA-256',await baseFile.arrayBuffer()));if(hash!==BASE_SHA)return false;
  if(installPending)return installPending;installPending=(async()=>{
  const oldHeart=preparedHeartIds(),hasHeart=oldHeart&&await Promise.all(['left','right'].flatMap(s=>['irisFile','highlightFile'].map(k=>restoreFaceTexture(oldHeart[s][k]).catch(()=>null)))).then(v=>v.every(Boolean));
  const [pig,sailor]=await Promise.all([restorePig().catch(()=>null),restoreSailor().catch(()=>null)]);
  const work=[];
  if(!hasHeart)work.push((async()=>{const files=await fetchPrepared(baseFile,'heart'),ids={left:{},right:{}};for(const s of ['left','right'])for(const k of ['irisFile','highlightFile'])ids[s][k]=await rememberFaceTexture(files[s+'-'+k]);localStorage.setItem(heartKey,JSON.stringify(ids))})());
  if(!pig||!sailor)work.push((async()=>{const files=await fetchPrepared(baseFile,'outfits');if(!pig)await rememberPig(files.pig);if(!sailor)await rememberSailor(files.sailor)})());
  const results=await Promise.allSettled(work);for(const r of results)if(r.status==='rejected')console.warn('自动准备资源:',r.reason?.message);return results.every(r=>r.status==='fulfilled');
  })();const result=await installPending;if(!result)installPending=null;return result;
 })().catch(e=>{console.warn('自动准备资源:',e.message);return false});
 return pending
}
