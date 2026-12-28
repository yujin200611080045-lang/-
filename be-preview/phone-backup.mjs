// Account-scoped, local-only portable backup. No token, login state or device vault.
import {stripExportCredentials} from './cognitive-export.mjs?v=5';
export const backupFormat='be-phone-backup-v1';
export const backupLimit=128*1024*1024;
export const archiveStores=Object.freeze({
 'be-network-library':{store:'versions',key:'key'},
 'be-dia-trace':{store:'requests',key:'id'},
 'be-public-language':{store:'sources',key:'id'},
 'be-public-knowledge':{store:'index',key:'id'}
});
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const fail=msg=>{throw Error(msg)};
const root=x=>x?.format==='be-pool-v1'?x.data:x;
export function validateMain(raw){
 if(typeof raw!=='string'||!raw.length||raw.length>backupLimit)fail('主存档大小或格式无效');
 const value=JSON.parse(raw),data=root(value);
 if(!obj(data)||!Array.isArray(data.cards)||!data.cards.length||!Array.isArray(data.presets)||!data.presets.length||!Array.isArray(data.history))fail('不是有效的小手机主存档');
 for(const list of [data.cards,data.presets,...(data.masks===undefined?[]:[data.masks])]){
  if(!Array.isArray(list)||!list.length||new Set(list.map(r=>r?.id)).size!==list.length||list.some(r=>!obj(r)||typeof r.id!=='string'||!r.id))fail('角色、面具或预设标识无效');
 }
 let expanded=0,chars=0;
 function visit(x,stack=[],depth=0){
  if(++expanded>3000000||depth>120)fail('存档结构过大或过深');
  if(typeof x==='string'){chars+=x.length;if(chars>backupLimit*2)fail('解包后的存档过大');return}
  if(!x||typeof x!=='object')return;
  if(own(x,'$bePoolRefV1')){
   const i=x.$bePoolRefV1;if(value.format!=='be-pool-v1'||!Array.isArray(value.pool)||!Number.isInteger(i)||i<0||i>=value.pool.length||stack.includes(i))fail('存档索引损坏');
   visit(value.pool[i],[...stack,i],depth+1);return;
  }
  for(const y of Object.values(x))visit(y,stack,depth+1);
 }
 if(value.format==='be-pool-v1'&&!Array.isArray(value.pool))fail('存档索引损坏');
 visit(data);return value;
}
export function portableMain(raw,deviceRaw,secrets=[]){
 const original=validateMain(raw),source=root(original);
 const known=[...secrets,...source.presets.map(p=>p.savedKey)].filter(x=>typeof x==='string'&&x.length>=8);
 const value=stripExportCredentials(original,known),data=root(value);
 const old=deviceRaw?root(validateMain(deviceRaw)):null;
 for(const p of data.presets){
  delete p.savedKey;delete p.rememberKey;
  const prior=old?.presets.find(r=>r.id===p.id&&r.url===p.url);
  if(prior?.rememberKey&&prior.savedKey){p.savedKey=prior.savedKey;p.rememberKey=true}
 }
 const result=JSON.stringify(value);validateMain(result);return result;
}
function cleanArchive(name,rows,secrets=[]){
 const spec=own(archiveStores,name)?archiveStores[name]:null;
 if(!spec||!Array.isArray(rows)||rows.length>100000)fail('备份档案列表无效');
 const ids=new Set();
 return rows.map(row=>{
  if(!obj(row)||!['string','number'].includes(typeof row[spec.key])||!String(row[spec.key]).length||ids.has(row[spec.key]))fail('备份档案标识无效或重复');
  ids.add(row[spec.key]);
  const r=stripExportCredentials(row,secrets);if(r[spec.key]!==row[spec.key])fail('档案标识包含凭证，未导出');
  return r;
 });
}
async function digest(s){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function createBackup({accountId,main,archives={},secrets=[],createdAt=new Date().toISOString()}){
 if(typeof accountId!=='string'||!accountId)fail('账号标识缺失');
 const known=[...secrets,...root(validateMain(main)).presets.map(p=>p.savedKey)].filter(x=>typeof x==='string'&&x.length>=8);
 const cleanMain=portableMain(main,undefined,known);
 const payload={accountId,createdAt,main:cleanMain,archives:Object.fromEntries(Object.keys(archiveStores).map(n=>[n,cleanArchive(n,archives[n]??[],known)]))};
 const body=JSON.stringify(payload);if(body.length>backupLimit)fail('备份过大，请先使用主存档备份');
 const result=JSON.stringify({format:backupFormat,checksum:await digest(body),payload});
 if(new TextEncoder().encode(result).byteLength>backupLimit)fail('备份超过128MB，请先使用主存档备份');
 return result;
}
export async function readBackup(raw,accountId){
 if(typeof raw!=='string'||raw.length>backupLimit)fail('备份超过大小限制');
 const value=JSON.parse(raw);
 if(value?.format!==backupFormat)return {main:portableMain(raw),archives:{},legacy:true};
 const p=value.payload;
 if(!obj(p)||p.accountId!==accountId)fail('此备份不属于当前账号，请登录原账号后恢复');
 if(!obj(p.archives)||Object.keys(p.archives).some(n=>!own(archiveStores,n))||Object.keys(archiveStores).some(n=>!own(p.archives,n)))fail('备份档案清单无效');
 if(await digest(JSON.stringify(p))!==value.checksum)fail('备份校验失败，文件可能损坏');
 return {main:portableMain(p.main),archives:Object.fromEntries(Object.entries(p.archives).map(([n,rows])=>[n,cleanArchive(n,rows)])),createdAt:p.createdAt,legacy:false};
}
function openArchive(name,spec){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(name,1);let rejected=false;
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(spec.store))req.result.createObjectStore(spec.store,{keyPath:spec.key})};
  req.onsuccess=()=>{if(rejected)req.result.close();else resolve(req.result)};
  req.onerror=()=>reject(req.error??Error('档案库打开失败'));
  req.onblocked=()=>{rejected=true;reject(Error('档案库正在被其他窗口使用'))};
 });
}
async function transaction(name,spec,mode,action){
 const db=await openArchive(name,spec);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(spec.store,mode);let value;
  tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(tx.error??Error('档案操作失败'));
  try{action(tx.objectStore(spec.store),v=>value=v)}catch(e){try{tx.abort()}catch{}reject(e)}
 })}finally{db.close()}
}
export async function readArchives(auxName){
 const result={};
 for(const [name,spec] of Object.entries(archiveStores)){
  result[name]=await transaction(auxName(name),spec,'readonly',(store,done)=>{const req=store.getAll();req.onsuccess=()=>done(req.result)});
 }
 return result;
}
// Append missing records only, never replace current records or clear any archive.
// If any store fails, the caller must not replace the main save.
export async function restoreArchives(archives,auxName){
 const result={added:0,retained:0},pending=[];
 // Check all destination schemas before committing the first independent database.
 for(const [name,rows] of Object.entries(archives)){
  if(!own(archiveStores,name)||!Array.isArray(rows))fail('未知档案库或档案列表无效');
  if(!rows.length)continue;
  const spec=archiveStores[name],dbName=auxName(name);
  await transaction(dbName,spec,'readonly',store=>{
   if(store.keyPath!==spec.key)fail('本机档案库结构不兼容：'+name);
  });
  pending.push({dbName,spec,rows});
 }
 try{
  for(const {dbName,spec,rows} of pending){
   const counts=await transaction(dbName,spec,'readwrite',(store,done)=>{
    const counts={added:0,retained:0};done(counts);
    let i=0;
    // Bound outstanding requests without leaving the active transaction.
    function next(){
     if(i>=rows.length)return;
     const row=rows[i++],req=store.getKey(row[spec.key]);
     req.onsuccess=()=>{
      try{
       if(req.result!==undefined)counts.retained++;
       else{store.add(row);counts.added++}
       next();
      }catch{store.transaction.abort()}
     };
    }
    for(let k=0;k<Math.min(rows.length,64);k++)next();
   });
   result.added+=counts.added;result.retained+=counts.retained;
  }
 }catch(error){
  throw Error('主存档未替换，已补充 '+result.added+' 条独立档案。可重试，已有记录会保留。'+error.message,{cause:error});
 }
 return result;
}
