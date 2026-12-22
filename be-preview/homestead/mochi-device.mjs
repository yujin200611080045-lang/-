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
function restore(slot,filename,type='model/gltf-binary'){
 return serialize(async()=>{
  const value=await access('readonly',store=>store.get(slot));
  if(!value)return null;
  if(value.version!==1)throw Error('本机模型版本未知，请重新导入');
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:value.iv},value.key,value.sealed);
  try{return new File([bytes],filename,{type})}
  finally{new Uint8Array(bytes).fill(0)}
 });
}
// getKey avoids reading, cloning or decrypting the encrypted payload.
function exists(slot){return serialize(async()=>Boolean(await access('readonly',store=>store.getKey(slot))))}
export const hasPig=()=>exists('pig');
export const hasSailor=()=>exists('candy-sailor');
export const hasFaceTexture=id=>/^face:[a-f0-9]{64}$/.test(id)?exists(id):Promise.resolve(false);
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

// PNG bytes remain in this device vault; the synchronized look carries only an ID.
export async function rememberFaceTexture(file){if(!file||file.size>12*1024*1024)throw Error('请选择不超过12MB的 PNG');const bytes=await file.arrayBuffer();const sig=new Uint8Array(bytes,0,Math.min(8,bytes.byteLength));if(sig.length!==8||[137,80,78,71,13,10,26,10].some((n,i)=>sig[i]!==n))throw Error('只接受真正的 PNG 文件');const image=await createImageBitmap(file);try{if(image.width>4096||image.height>4096||image.width<8||image.height<8)throw Error('PNG 尺寸应为8–4096像素')}finally{image.close()}const id='face:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');new Uint8Array(bytes).fill(0);await remember(file,id);return id}
export const restoreFaceTexture=id=>/^face:[a-f0-9]{64}$/.test(id)?restore(id,'private-eye.png','image/png'):Promise.resolve(null);
