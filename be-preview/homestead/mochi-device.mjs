// Local-only device vault. No network, sync or export path; the CryptoKey is
// non-extractable but same-origin code can still use it. Not DRM.
const DB='be-mochi-device-v1',STORE='vault',KEY='mochi';
let pending=Promise.resolve();
function openVault(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};
  req.onerror=()=>reject(req.error??Error('本机存储不可用'));
  req.onblocked=()=>reject(Error('本机存储被占用'));
  req.onsuccess=()=>resolve(req.result);
 });
}
async function access(mode,action){
 const db=await openVault();
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,mode);let value;
   tx.oncomplete=()=>resolve(value);
   tx.onerror=tx.onabort=()=>reject(tx.error??Error('本机存储失败'));
   const req=action(tx.objectStore(STORE));
   req.onsuccess=()=>{value=req.result};
  });
 }finally{db.close()}
}
function serialize(work){
 const next=pending.then(work,work);pending=next.catch(()=>{});return next;
}
function remember(file,slot){
 return serialize(async()=>{
  const bytes=await file.arrayBuffer();
  try{
   const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);
   await access('readwrite',store=>store.put({version:1,key,iv,sealed},slot));
  }finally{new Uint8Array(bytes).fill(0)}
 });
}
function restore(slot,filename){
 return serialize(async()=>{
  const value=await access('readonly',store=>store.get(slot));
  if(!value)return null;
  if(value.version!==1)throw Error('本机模型版本未知，请重新导入');
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:value.iv},value.key,value.sealed);
  try{return new File([bytes],filename,{type:'model/gltf-binary'})}
  finally{new Uint8Array(bytes).fill(0)}
 });
}
function forget(slot){
 return serialize(()=>access('readwrite',store=>store.delete(slot)));
}

export const rememberMochi=async file=>{await remember(file,KEY);try{await navigator.storage?.persist?.()}catch{}};
export const restoreMochi=()=>restore(KEY,'もちもち素体.vrm');
export const forgetMochi=()=>forget(KEY);
export const rememberPig=file=>remember(file,'pig');
export const restorePig=()=>restore('pig','麻薯小猪卫衣-试穿版.glb');
export const forgetPig=()=>forget('pig');

export const rememberHair=file=>remember(file,'platinum-hair');
export const restoreHair=()=>restore('platinum-hair','麻薯铂金短发-试装版.glb');
export const forgetHair=()=>forget('platinum-hair');

export const rememberSailor=file=>remember(file,'candy-sailor');
export const restoreSailor=()=>restore('candy-sailor','麻薯糖果水手服-适配版.glb');

export const rememberUsagi=file=>remember(file,'usagi-hair');
export const restoreUsagi=()=>restore('usagi-hair','麻薯兔耳双辫-五色适配.glb');
