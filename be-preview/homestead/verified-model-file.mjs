import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
const checks=new WeakMap(),keys=new WeakMap();
export const MOCHI_SHA256='47c1868bb9ed8e1dcea777433b601d78d084b03e8bd019a21d03ca018219753e';
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export function verifyMochiFile(file){
 if(!file||file.size>32*1024*1024)return Promise.reject(Error('请选择不超过 32 MB 的麻薯 VRM 文件'));
 let pending=checks.get(file);
 if(!pending){
  pending=modelDecodeQueue.run(async()=>{const bytes=await file.arrayBuffer();try{const hash=hex(await crypto.subtle.digest('SHA-256',bytes));if(hash!==MOCHI_SHA256)throw Error('文件与已验收的麻薯素体版本不一致');return hash}finally{new Uint8Array(bytes).fill(0)}},{priority:10});
  checks.set(file,pending);pending.catch(()=>{if(checks.get(file)===pending)checks.delete(file)});
 }
 return pending;
}
// Cache only non-exportable CryptoKeys per immutable File and domain, not raw bytes.
export async function preparedKey(file,prefix){
 await verifyMochiFile(file);
 let map=keys.get(file);if(!map){map=new Map();keys.set(file,map)}
 const domain=hex(prefix);
 let pending=map.get(domain);
 if(!pending){
  pending=modelDecodeQueue.run(async()=>{
   const material=new Uint8Array(await new Blob([prefix,file]).arrayBuffer());
   let raw;
   try{raw=new Uint8Array(await crypto.subtle.digest('SHA-256',material));return await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])}
   finally{material.fill(0);raw?.fill(0)}
  },{priority:8});
  map.set(domain,pending);pending.catch(()=>{if(map.get(domain)===pending)map.delete(domain)});
 }
 return pending;
}
