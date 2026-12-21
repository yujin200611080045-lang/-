// Content identity is verified by the caller, never inferred from a filename.
// Keep one source per verified key only while consumers hold leases.
export function createSourcePool(dispose){
 const entries=new Map();
 return {async acquire(key,load){
  let entry=entries.get(key);
  if(!entry){entry={users:0,promise:Promise.resolve().then(load)};entries.set(key,entry)}
  entry.users++;
  let value;
  try{value=await entry.promise}catch(error){entry.users--;if(entries.get(key)===entry)entries.delete(key);throw error}
  let released=false;
  return {value,release(){if(released)return;released=true;if(--entry.users===0){if(entries.get(key)===entry)entries.delete(key);dispose(value)}}};
 }};
}
