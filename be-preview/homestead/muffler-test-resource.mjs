// Only the previously saved exact source VRM can open this test packet.
// The browser can extract rendered data; this is not DRM.
const prefix=new TextEncoder().encode('BE:private-test-asset:mochi:muffler:v2\0');
const aad=new TextEncoder().encode('BE:muffler:three-fit:2');
const lengths=[329188,329720,329692],size=lengths.reduce((a,b)=>a+b,0)+12+28;
export async function openMufflerTestPacket(baseFile,packet){
 if(!baseFile||packet.byteLength!==size)throw Error('围巾测试资源不完整');
 const source=new Uint8Array(await baseFile.arrayBuffer()),material=new Uint8Array(prefix.length+source.length);
 let rawKey,plain;
 try{
  material.set(prefix);material.set(source,prefix.length);
  rawKey=new Uint8Array(await crypto.subtle.digest('SHA-256',material));
  const key=await crypto.subtle.importKey('raw',rawKey,'AES-GCM',false,['decrypt']);
  const b=new Uint8Array(packet);plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:aad},key,b.subarray(12));
  const view=new DataView(plain),files={};let offset=12;
  for(const [i,kind] of ['base','sailor','pig'].entries()){
   if(view.getUint32(i*4,true)!==lengths[i])throw Error('围巾适配数据异常');
   files[kind]=new File([new Uint8Array(plain,offset,lengths[i])],'muffler-'+kind+'.glb',{type:'model/gltf-binary'});offset+=lengths[i];
  }
  return files;
 }finally{source.fill(0);material.fill(0);rawKey?.fill(0);if(plain)new Uint8Array(plain).fill(0)}
}
export async function fetchMufflerTestResource(baseFile){
 const segments=await Promise.all([0,1,2].map(async i=>{
  const r=await fetch(new URL('../wardrobe-assets/muffler-test-v2-'+i+'.bin',import.meta.url),{credentials:'same-origin',redirect:'error'});
  if(!r.ok)throw Error('围巾资源下载失败');
  return new Uint8Array(await r.arrayBuffer());
 }));
 const b=new Uint8Array(segments.reduce((n,s)=>n+s.byteLength,0));let offset=0;
 try{for(const s of segments){b.set(s,offset);offset+=s.byteLength}return await openMufflerTestPacket(baseFile,b.buffer)}
 finally{b.fill(0);for(const s of segments)s.fill(0)}
}
