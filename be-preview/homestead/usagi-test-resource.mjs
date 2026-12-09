// Private test payload: only the exact previously imported source VRM can
// open this packet. It does not contain the source VRM or a public decryption key.
// Browser-side decryption is not DRM: a device that can render it can extract it.
const prefix=new TextEncoder().encode('BE:private-test-asset:mochi:usagi:v1\0');
const aad=new TextEncoder().encode('BE:usagi:five-palette:1');
export async function openUsagiTestPacket(baseFile,packet){
 if(!baseFile||packet.byteLength!==2148404)throw Error('兔耳测试资源不完整');
 const source=new Uint8Array(await baseFile.arrayBuffer());
 const material=new Uint8Array(prefix.length+source.length);
 let rawKey,plain;
 try{
  material.set(prefix);material.set(source,prefix.length);
  rawKey=new Uint8Array(await crypto.subtle.digest('SHA-256',material));
  const key=await crypto.subtle.importKey('raw',rawKey,'AES-GCM',false,['decrypt']);
  const bytes=new Uint8Array(packet);
  plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12),additionalData:aad},key,bytes.subarray(12));
  return new File([plain],'usagi-test.glb',{type:'model/gltf-binary'});
 }finally{source.fill(0);material.fill(0);rawKey?.fill(0);if(plain)new Uint8Array(plain).fill(0)}
}
export async function fetchUsagiTestResource(baseFile){
 const chunks=await Promise.all([0,1,2,3].map(async i=>{
  const url=new URL('../wardrobe-assets/usagi-test-v1-'+i+'.bin',import.meta.url);
  const r=await fetch(url,{credentials:'same-origin',redirect:'error'});
  if(!r.ok)throw Error('兔耳资源下载失败');
  const b=new Uint8Array(await r.arrayBuffer());
  if(b.length!==(i===3?528404:540000))throw Error('兔耳资源分片不完整');
  return b;
 }));
 const packet=new Uint8Array(2148404);let offset=0;
 for(const b of chunks){packet.set(b,offset);offset+=b.length;b.fill(0)}
 try{return await openUsagiTestPacket(baseFile,packet.buffer)}finally{packet.fill(0)}
}
