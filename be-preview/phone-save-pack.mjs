const poolKeys=new Set(['prompt','source','network','graph','nodes','edges','rules','baseline','candidate','personaDraft','nodeTrial','associationTrial','layeredTrial','raw','parts','stages','free','sticker']);
const poolTag='$bePoolRefV1';
function packDb(data){const pool=[],seen=new Map(),strings=new Map(),objects=new WeakMap();function walk(v,k='',skip=false){if(v===null||typeof v!=='object'&&typeof v!=='string')return v;if(!skip&&poolKeys.has(k)&&(typeof v==='object'||v.length>=256)){const isString=typeof v==='string',known=isString?strings.get(v):objects.get(v);if(known!==undefined)return {[poolTag]:known};
 const raw=isString?null:JSON.stringify(v);if(isString||raw.length>=256){
  const match=isString?undefined:seen.get(raw);
  const id=match??pool.length;
  if(isString)strings.set(v,id);else objects.set(v,id);
  if(match===undefined){if(!isString)seen.set(raw,id);pool.push(null);pool[id]=walk(v,k,true)}
  return {[poolTag]:id}
 }}if(Array.isArray(v))return v.map(x=>walk(x));if(typeof v==='object'){if(Object.hasOwn(v,poolTag))throw Error('保留字段冲突');return Object.fromEntries(Object.entries(v).map(([a,b])=>[a,walk(b,a)]))}return v}const dataPacked=walk(data);return JSON.stringify({format:'be-pool-v1',data:dataPacked,pool})}
export function serializePhoneSnapshot(data){
 const raw=JSON.stringify(data);let packed;
 try{packed=packDb(data)}catch{packed=raw}
 return packed.length<raw.length?packed:raw;
}
// No network or persistent storage in this worker. It only serializes the copied snapshot.
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope){
 globalThis.onmessage=({data:{id,snapshot}})=>{
  try{globalThis.postMessage({id,raw:serializePhoneSnapshot(snapshot)})}
  catch(error){globalThis.postMessage({id,error:String(error.message??error)})}
 };
 globalThis.postMessage({ready:true});
}
export function createSnapshotPacker(){
 let worker=null,ready=false,nextId=0;const jobs=new Map();
 function fail(error){
  worker?.terminate();worker=null;ready=false;
  for(const j of jobs.values()){clearTimeout(j.timer);j.reject(error)}
  jobs.clear();
 }
 try{
  if(typeof Worker!=='undefined'){
   worker=new Worker(new URL('./phone-save-pack.mjs?v=2',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>{
    if(data.ready){ready=true;return}
    const j=jobs.get(data.id);if(!j)return;
    jobs.delete(data.id);clearTimeout(j.timer);
    if(data.error)j.reject(Error(data.error));else if(typeof data.raw==='string')j.resolve(data.raw);else j.reject(Error('存档打包返回无效'));
   };
   worker.onerror=()=>fail(Error('存档打包线程异常，请重试'));
   worker.onmessageerror=()=>fail(Error('存档打包传输失败，请重试'));
  }
 }catch{worker=null}
 return {
  pack(snapshot){
   if(!ready||!worker)return Promise.resolve(serializePhoneSnapshot(snapshot));
   return new Promise((resolve,reject)=>{
    const id=++nextId;
    const timer=setTimeout(()=>fail(Error('存档打包超时，请重试')),60000);
    jobs.set(id,{resolve,reject,timer});
    try{worker.postMessage({id,snapshot})}catch{
     jobs.delete(id);clearTimeout(timer);
     try{resolve(serializePhoneSnapshot(snapshot))}catch(e){reject(e)}
    }
   });
  }
 };
}
