import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPhoneRow,readPhoneRow,checkpointPhoneRow,appendPhoneRow,journalEntry,replyJournalEntry,replayJournal,JOURNAL_MAX,JOURNAL_BYTES} from './phone-store.mjs';
import {serializePhoneSnapshot} from './phone-save-pack.mjs';
// Simulate IndexedDB request ordering and commit/abort, including injected write failure.
function fixture(){
 const tables={state:new Map(),journal:new Map()};const operations=[];let failStore=null;
 const conn={transaction(names,mode){
  names=Array.isArray(names)?names:[names];const work=Object.fromEntries(names.map(n=>[n,new Map(tables[n])]));
  let pending=0,aborted=false,completed=false;
  const finish=()=>queueMicrotask(()=>{if(!pending&&!aborted&&!completed){completed=true;if(mode==='readwrite')for(const n of names)tables[n]=work[n];tx.oncomplete?.()}});
  const request=(action,success)=>{const req={};pending++;queueMicrotask(()=>{if(aborted)return;try{req.result=action();req.onsuccess?.()}catch(e){tx.error=e;tx.abort()}finally{pending--;finish()}});return req};
  const tx={abort(){if(aborted)return;aborted=true;queueMicrotask(()=>tx.onabort?.())},objectStore(name){
   assert.ok(names.includes(name));
   return {get(key){operations.push(['get',name,key]);return request(()=>structuredClone(work[name].get(key)))},put(value){operations.push(['put',name,value.id]);return request(()=>{if(failStore===name){failStore=null;throw Error('QuotaExceededError')}work[name].set(value.id,structuredClone(value));return value.id})},delete(key){return request(()=>work[name].delete(key))}};
  }};
  finish();return tx;
 }};
 return {conn,tables,operations,fail:n=>failStore=n};
}
const id='account:A',other='account:B';
const full={cards:[{id:'c',prompt:'角色设定'.repeat(1000)},{id:'other',prompt:'角色设定'.repeat(1000)}],masks:[{id:'m'}],presets:[{id:'p'}],history:[{id:'first',role:'assistant',content:'之前'}],cognitiveHub:{state:{mood:5}},memorySummaries:{a:['keep']}};
const msg=i=>({id:'msg'+i,cid:'c',mid:'m',role:'user',content:'你好'+i,time:'2026-12-12T01:00:00Z',quote:{speaker:'角色',text:'引用'}});
function root(raw){const v=JSON.parse(raw);return v.data??v}
test('migration and append: user bubbles write only journal, reload recovers all data and compacts once',async()=>{
 const f=fixture(),raw=serializePhoneSnapshot(full);f.tables.state.set(id,{id,raw,localRevision:4,cloudRev:0,dirty:false});
 const start=await loadPhoneRow(f.conn,id);assert.equal(start.meta.historyLength,1);assert.equal(start.row.raw,raw);
 f.operations.length=0;
 const a=await appendPhoneRow(f.conn,id,4,1,journalEntry(msg(1)));
 const b=await appendPhoneRow(f.conn,id,5,2,journalEntry(msg(2)));
 assert.equal(a.revision,5);assert.equal(b.revision,6);assert.equal(f.tables.state.get(id).raw,raw);
 assert.ok(f.operations.every(o=>o[1]==='journal'));
 const live=await readPhoneRow(f.conn,id);assert.deepEqual(root(live.raw).history,[...full.history,msg(1),msg(2)]);assert.deepEqual(root(live.raw).cognitiveHub,full.cognitiveHub);assert.deepEqual(root(live.raw).memorySummaries,full.memorySummaries);
 assert.equal((await readPhoneRow(f.conn,other)).raw,null);
 const boot=await loadPhoneRow(f.conn,id);assert.equal(boot.row.localRevision,6);assert.equal(boot.meta.entries.length,0);assert.equal(boot.row.raw,live.raw);
 assert.equal((await loadPhoneRow(f.conn,id)).row.raw,live.raw);
});
test('checkpoint atomically folds or replaces history and backup contains pending messages; stale windows fail',async()=>{
 const f=fixture(),raw=serializePhoneSnapshot(full);await loadPhoneRow(f.conn,id);
 let x=await checkpointPhoneRow(f.conn,id,{raw,localRevision:0,dirty:true},{historyCount:1});
 const a=await appendPhoneRow(f.conn,id,x.row.localRevision,1,journalEntry(msg(1)));
 await assert.rejects(appendPhoneRow(f.conn,id,1,1,journalEntry(msg(2))),/另一个窗口/);
 await assert.rejects(checkpointPhoneRow(f.conn,id,{raw,localRevision:1}),/另一个窗口/);
 const next={...full,history:[...full.history,msg(1),{id:'reply',role:'assistant',content:'回复'}]};
 x=await checkpointPhoneRow(f.conn,id,{raw:serializePhoneSnapshot(next),localRevision:a.revision,dirty:true},{backup:true,historyCount:3});
 assert.equal(x.meta.entries.length,0);assert.deepEqual(root(x.row.raw).history,next.history);
 const back=[...f.tables.state.values()].find(r=>r.id.startsWith('backup:'));
 assert.deepEqual(root(back.raw).history,[...full.history,msg(1)]);
});
test('quota failure preserves previous snapshot and journal; no lost or duplicated messages',async()=>{
 const f=fixture(),raw=JSON.stringify(full);await loadPhoneRow(f.conn,id);
 await checkpointPhoneRow(f.conn,id,{raw,localRevision:0},{historyCount:1});
 f.fail('journal');await assert.rejects(appendPhoneRow(f.conn,id,1,1,journalEntry(msg(1))),/QuotaExceededError/);
 assert.deepEqual(root((await readPhoneRow(f.conn,id)).raw).history,full.history);
 await appendPhoneRow(f.conn,id,1,1,journalEntry(msg(1)));
 f.fail('journal');await assert.rejects(checkpointPhoneRow(f.conn,id,{raw,localRevision:2}),/QuotaExceededError/);
 assert.equal(f.tables.state.get(id).raw,raw);assert.deepEqual(root((await readPhoneRow(f.conn,id)).raw).history,[...full.history,msg(1)]);
});
test('bounded journal rejects invalid entry types and malformed, duplicate or mismatched replay',async()=>{
 const f=fixture(),raw=JSON.stringify(full);await loadPhoneRow(f.conn,id);await checkpointPhoneRow(f.conn,id,{raw,localRevision:0},{historyCount:1});
 for(let i=0;i<JOURNAL_MAX;i++)assert.ok(await appendPhoneRow(f.conn,id,1+i,1+i,journalEntry(msg(i))));
 assert.equal(await appendPhoneRow(f.conn,id,1+JOURNAL_MAX,1+JOURNAL_MAX,journalEntry(msg(99))),null);
 assert.equal(journalEntry({...msg(1),role:'assistant'}),null);assert.equal(journalEntry({...msg(1),content:'a'.repeat(JOURNAL_BYTES)}),null);
 const base=f.tables.state.get(id),meta=f.tables.journal.get(id);
 assert.throws(()=>replayJournal(base,{...meta,baseRevision:999}),/不一致/);
 const bad=journalEntry({...msg(1),id:'first'});
 assert.throws(()=>replayJournal(base,{...meta,revision:2,entries:[bad],bytes:bad.length,historyLength:2}),/重复/);
});
test('real boot bridge falls back to full checkpoint, then appends; failed append forces next full save',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');
 const boot=readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8');
 const code=boot.slice(boot.indexOf(' window.__bePersistData=data=>{'),boot.indexOf(" window.addEventListener('storage'"));
 const f=fixture(),app=structuredClone(full),start=await loadPhoneRow(f.conn,id);
 let packs=0;
 const ctx=vm.createContext({window:{},id,conn:f.conn,localOnly:true,backupBusy:false,history:app.history,app,journalBase:null,journal:start.meta,row:start.row,dataPending:0,pending:0,syncJob:null,dataTail:Promise.resolve(),snapshotPacker:{pack(data){packs++;return Promise.resolve(serializePhoneSnapshot(data))}},appendPhoneRow,journalEntry,JOURNAL_MAX,JOURNAL_BYTES});
 ctx.window.__bePersist=async(raw,count)=>{const r=await checkpointPhoneRow(f.conn,id,{...ctx.row,raw,dirty:true},{historyCount:count});ctx.row=r.row;ctx.journal=r.meta};
 vm.runInContext(code,ctx);
 app.history.push(msg(1));await ctx.window.__bePersistChatAppend(app,msg(1)); // distinct entry reference requires full save
 assert.equal(packs,1);
 const two=msg(2);app.history.push(two);await ctx.window.__bePersistChatAppend(app,two);assert.equal(packs,1);assert.equal(ctx.journal.entries.length,1);
 const three=msg(3);app.history.push(three);f.fail('journal');await assert.rejects(ctx.window.__bePersistChatAppend(app,three),/QuotaExceededError/);
 app.history.pop();assert.equal(ctx.journalBase,null);
 const four=msg(4);app.history.push(four);await ctx.window.__bePersistChatAppend(app,four);
 assert.equal(packs,2);assert.equal(ctx.journal.entries.length,0);
 assert.deepEqual(root((await readPhoneRow(f.conn,id)).raw).history,app.history);
});

test('assistant reply and scoped cognition are atomic journal updates without rewriting the snapshot',async()=>{
 const f=fixture(),scope=JSON.stringify(['c','m']),key=JSON.stringify(['c','m',scope]),otherKey='other-branch';
 const oldHub={version:1,branches:{[key]:{version:4,events:[{id:'old'}],history:[{eventId:'old'}],state:{mood:1}},[otherKey]:{version:2,state:{mood:9}}}};
 const before=oldHub.branches[key],event={id:'ev',branchId:scope},entry={...msg(7),role:'assistant'};
 const after={...before,version:5,state:{mood:2},events:[...before.events,event],history:[...before.history,{replyId:entry.id,eventId:event.id}]};
 const nextHub={...oldHub,branches:{...oldHub.branches,[key]:after}};
 const raw=JSON.stringify({...full,cognitiveHub:oldHub});f.tables.state.set(id,{id,raw,localRevision:3});
 await loadPhoneRow(f.conn,id);
 const delta=replyJournalEntry(entry,{scope,number:1,counter:1,oldHub,nextHub,usage:[{status:'ok'}],archive:{entries:[]},personalEvents:[]});
 assert.ok(delta);f.operations.length=0;
 f.fail('journal');await assert.rejects(appendPhoneRow(f.conn,id,3,1,delta),/QuotaExceededError/);
 assert.equal(root((await readPhoneRow(f.conn,id)).raw).cognitiveHub.branches[key].version,4);
 f.operations.length=0;await appendPhoneRow(f.conn,id,3,1,delta);
 assert.ok(f.operations.every(o=>o[1]==='journal'));
 assert.equal(f.tables.state.get(id).raw,raw);
 const restored=root((await readPhoneRow(f.conn,id)).raw);
 assert.deepEqual(restored.history.at(-1),entry);assert.deepEqual(restored.cognitiveHub,nextHub);
 assert.equal(restored.usage[1][0].status,'ok');
 const compacted=await loadPhoneRow(f.conn,id);assert.equal(compacted.meta.entries.length,0);
 assert.deepEqual(root(compacted.row.raw),restored);
 assert.equal(replyJournalEntry(entry,{scope,number:1,counter:1,oldHub,nextHub:{...nextHub,branches:{...nextHub.branches,[otherKey]:{version:3}}},usage:[],archive:{},personalEvents:[]}),null);
});

test('packed snapshot replay retains pooled raw values and unrelated data',()=>{
 const scope=JSON.stringify(['c','m']),key=JSON.stringify(['c','m',scope]);
 const event={id:'old',audit:{raw:'large raw '.repeat(300)}};
 const before={version:1,events:[event],history:[{eventId:'old'}],state:{}};
 const oldHub={version:1,branches:{[key]:before}},entry={...msg(8),role:'assistant'},added={id:'new',branchId:scope};
 const nextHub={version:1,branches:{[key]:{...before,version:2,events:[event,added],history:[...before.history,{eventId:'new',replyId:entry.id}]}}};
 const raw=serializePhoneSnapshot({...full,cognitiveHub:oldHub});
 const delta=replyJournalEntry(entry,{scope,number:1,counter:1,oldHub,nextHub,usage:[],archive:{},personalEvents:[]});
 const row={raw,localRevision:1};const meta={baseRevision:1,revision:2,historyLength:2,entries:[delta],bytes:delta.length};
 const restored=JSON.parse(replayJournal(row,meta).raw),original=JSON.parse(raw);
 assert.deepEqual((restored.data??restored).cards,(original.data??original).cards);
 assert.deepEqual(restored.pool,original.pool);
 assert.deepEqual((restored.data??restored).cognitiveHub.branches[key].events[0],(original.data??original).cognitiveHub.branches[key].events[0]);
});
