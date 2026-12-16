// Version 2 keeps bounded, account-scoped chat append records separate from the large snapshot.
// A version-1 client cannot open this database and overwrite a checkpoint it cannot understand.
export const JOURNAL_MAX=32,JOURNAL_BYTES=512*1024;
const emptyRow=()=>({localRevision:0,cloudRev:0,dirty:false,raw:null});
const root=value=>value?.format==='be-pool-v1'?value.data:value;
const bad=message=>{throw Error(message)};
export function historyLength(raw){
 if(!raw)return 0;
 const data=root(JSON.parse(raw));
 if(!Array.isArray(data?.history))bad('主存档聊天记录格式无效');
 return data.history.length;
}
export function journalEntry(entry){
 if(!entry||typeof entry!=='object'||entry.role!=='user'||!['id','cid','mid','content','time'].every(k=>typeof entry[k]==='string'&&entry[k].length)||Object.keys(entry).some(k=>!['id','cid','mid','role','content','time','quote','sticker'].includes(k)))return null;
 if(entry.quote!==undefined&&(!entry.quote||typeof entry.quote.speaker!=='string'||typeof entry.quote.text!=='string'||Object.keys(entry.quote).some(k=>!['speaker','text'].includes(k))))return null;
 if(entry.sticker!==undefined&&(!entry.sticker||typeof entry.sticker.src!=='string'||(entry.sticker.name!==undefined&&typeof entry.sticker.name!=='string')||Object.keys(entry.sticker).some(k=>!['src','name'].includes(k))))return null;
 const raw=JSON.stringify(entry);
 return raw.length<=JOURNAL_BYTES?raw:null;
}
// A reply transaction contains one message, one scoped cognitive append and
// the small per-conversation metadata. Existing user journal records remain readable.
export function replyJournalEntry(entry,{scope,number,oldHub,nextHub,usage,archive,personalEvents,counter}){
 if(entry?.role!=='assistant'||!['id','cid','mid','content','time'].every(k=>typeof entry[k]==='string')||!entry.id||!entry.cid||!entry.mid||scope!==JSON.stringify([entry.cid,entry.mid])||!Number.isSafeInteger(number)||number<1||!Number.isSafeInteger(counter)||counter<number)return null;
 const key=JSON.stringify([entry.cid,entry.mid,scope]),before=oldHub?.branches?.[key],after=nextHub?.branches?.[key];
 let cognitive=null;
 if(oldHub!==nextHub){
  if(!before||!after||oldHub.version!==1||nextHub.version!==1||after.version!==before.version+1||after.events.length!==before.events.length+1||after.history.length!==before.history.length+1||!before.events.every((r,i)=>r===after.events[i])||!before.history.every((r,i)=>r===after.history[i])||after.history.at(-1).replyId!==entry.id||after.history.at(-1).eventId!==after.events.at(-1).id)return null;
  if(Object.keys(nextHub).some(k=>k!=='branches'&&nextHub[k]!==oldHub[k])||Object.keys(nextHub.branches).some(k=>k!==key&&nextHub.branches[k]!==oldHub.branches[k]))return null;
  const {events,history,...fields}=after;
  cognitive={key,version:before.version,event:events.at(-1),row:history.at(-1),fields};
 }
 const value={kind:'reply-v1',entry,scope,number,counter,usage,archive,personalEvents,cognitive};
 const raw=JSON.stringify(value);
 return raw.length<=JOURNAL_BYTES?raw:null;
}
function decodeJournal(raw){
 const v=JSON.parse(raw);
 if(v?.kind!=='reply-v1'){if(journalEntry(v)!==raw)bad('聊天增量格式无效');return {entry:v}}
 const {entry:e,scope,number,counter,cognitive:c}=v;
 if(e?.role!=='assistant'||!['id','cid','mid','content','time'].every(k=>typeof e[k]==='string')||!e.id||!e.cid||!e.mid||scope!==JSON.stringify([e.cid,e.mid])||!Number.isSafeInteger(number)||number<1||!Number.isSafeInteger(counter)||counter<number||!Array.isArray(v.usage)||!Array.isArray(v.personalEvents)||!v.archive||typeof v.archive!=='object')bad('回复增量格式无效');
 if(c!==null&&(!c||c.key!==JSON.stringify([e.cid,e.mid,scope])||!Number.isSafeInteger(c.version)||c.fields?.version!==c.version+1||c.row?.replyId!==e.id||c.row?.eventId!==c.event?.id||typeof c.event?.id!=='string'||c.event.branchId!==scope||Object.hasOwn(c.fields,'events')||Object.hasOwn(c.fields,'history')))bad('认知增量格式无效');
 return v;
}
function applyReply(data,v){
 const {scope,number,counter,cognitive:c}=v;
 if(data.experimentNumbers?.[scope]!==undefined&&data.experimentNumbers[scope]!==number)bad('回复实验编号不一致');
 if(c){
  const old=data.cognitiveHub?.branches?.[c.key];
  if(!old||old.version!==c.version||!Array.isArray(old.events)||!Array.isArray(old.history)||old.events.some(e=>e.id===c.event.id))bad('认知增量版本不一致');
  data.cognitiveHub.branches[c.key]={...c.fields,events:[...old.events,c.event],history:[...old.history,c.row]};
 }
 (data.experimentNumbers??={})[scope]=number;data.experimentCounter=Math.max(data.experimentCounter??0,counter);
 (data.usage??={})[number]=v.usage;(data.cognition??={})[scope]=v.archive;(data.personalEvents??={})[number]=v.personalEvents;
}
function initialMeta(id,row,count=historyLength(row.raw)){
 const revision=row.localRevision||0;
 return {id,baseRevision:revision,revision,historyLength:count,entries:[],bytes:0};
}
export function validateJournal(row,meta){
 if(!meta)bad('聊天增量索引缺失');
 if(!Number.isSafeInteger(meta.baseRevision)||!Number.isSafeInteger(meta.revision)||meta.baseRevision!==(row.localRevision||0)||!Array.isArray(meta.entries)||meta.revision!==meta.baseRevision+meta.entries.length||!Number.isSafeInteger(meta.historyLength)||meta.historyLength<meta.entries.length||!Number.isSafeInteger(meta.bytes)||meta.bytes<0||meta.bytes>JOURNAL_BYTES||meta.entries.length>JOURNAL_MAX)bad('聊天增量索引不一致，原始存档已保留');
 if(meta.entries.reduce((sum,raw)=>sum+(typeof raw==='string'?raw.length:Infinity),0)!==meta.bytes)bad('聊天增量长度校验失败，原始存档已保留');
 return meta;
}
export function replayJournal(row,meta){
 if(!meta)return row;
 validateJournal(row,meta);
 if(!meta.entries.length)return row;
 if(!row.raw)bad('缺少增量对应的主存档');
 const value=JSON.parse(row.raw),data=root(value);
 if(!Array.isArray(data?.history)||data.history.length+meta.entries.length!==meta.historyLength)bad('聊天增量与主存档长度不一致');
 const ids=new Set(data.history.map(x=>x?.id).filter(Boolean));
 for(const raw of meta.entries){
  const record=decodeJournal(raw),entry=record.entry;
  if(ids.has(entry.id))bad('聊天增量记录损坏或重复，原始存档已保留');
  if(record.kind==='reply-v1')applyReply(data,record);
  ids.add(entry.id);data.history.push(entry);
 }
 return {...row,raw:JSON.stringify(value),localRevision:meta.revision,dirty:true};
}
export function nextJournal(meta,expectedRevision,expectedLength,raw){
 if(!meta||meta.revision!==expectedRevision||meta.historyLength!==expectedLength)bad('另一个窗口已保存更新，请重新打开小手机');
 validateJournal({localRevision:meta.baseRevision},meta);
 if(typeof raw!=='string')bad('聊天增量格式无效');decodeJournal(raw);
 if(!meta.baseRevision||meta.entries.length>=JOURNAL_MAX||meta.bytes+raw.length>JOURNAL_BYTES)return null;
 return {...meta,revision:meta.revision+1,historyLength:meta.historyLength+1,entries:[...meta.entries,raw],bytes:meta.bytes+raw.length};
}
// Transaction completion, not request success, is the durability boundary.
function transaction(conn,stores,mode,action){
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction(stores,mode);let value,reason;
  const abort=e=>{reason=e;try{tx.abort()}catch{reject(e)}};
  const done=v=>{value=v};
  const safe=fn=>(...args)=>{try{fn(...args)}catch(e){abort(e)}};
  tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(reason||tx.error||Error('存档写入中止'));
  try{action(tx,done,safe)}catch(e){abort(e)}
 });
}
function readBoth(tx,id,safe,callback){
 const state=tx.objectStore('state'),journal=tx.objectStore('journal');
 const a=state.get(id),b=journal.get(id);let remaining=2;
 const finish=safe(()=>{if(--remaining===0)callback(a.result??emptyRow(),b.result,state,journal)});
 a.onsuccess=finish;b.onsuccess=finish;
}
export function readPhoneRow(conn,id){
 return transaction(conn,['state','journal'],'readonly',(tx,done,safe)=>readBoth(tx,id,safe,(row,meta)=>done(replayJournal(row,meta))));
}
// On open, consolidate any already committed chat entries and initialize metadata for old v1 snapshots.
export function loadPhoneRow(conn,id){
 return transaction(conn,['state','journal'],'readwrite',(tx,done,safe)=>readBoth(tx,id,safe,(row,meta,state,journal)=>{
  const complete=replayJournal(row,meta);
  const next=meta?.entries.length?initialMeta(id,complete,meta.historyLength):(meta??initialMeta(id,row));
  if(meta?.entries.length)state.put({...complete,id});
  if(!meta||meta.entries.length)journal.put(next);
  done({row:complete,meta:next});
 }));
}
export function appendPhoneRow(conn,id,revision,length,raw){
 return transaction(conn,['journal'],'readwrite',(tx,done,safe)=>{
  const journal=tx.objectStore('journal'),req=journal.get(id);
  req.onsuccess=safe(()=>{const next=nextJournal(req.result,revision,length,raw);if(next)journal.put(next);done(next)});
 });
}
export function checkpointPhoneRow(conn,id,next,{backup=false,extraBackup,historyCount}={}){
 return transaction(conn,['state','journal'],'readwrite',(tx,done,safe)=>readBoth(tx,id,safe,(row,meta,state,journal)=>{
  if(meta)validateJournal(row,meta);
  if((meta?.revision??row.localRevision??0)!==next.localRevision)bad('另一个窗口已保存更新，请重新打开小手机');
  if(backup&&row.raw){const complete=replayJournal(row,meta);state.put({...complete,id:'backup:'+id+':'+Date.now()})}
  if(extraBackup)state.put({id:'backup:'+id+':'+Date.now(),raw:extraBackup});
  const complete={...next,id,localRevision:next.localRevision+1};
  const metadata=initialMeta(id,complete,historyCount??historyLength(next.raw));
  state.put(complete);journal.put(metadata);done({row:complete,meta:metadata});
 }));
}
