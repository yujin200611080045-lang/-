import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';
import * as api from './phone-offline.mjs';
const html=fs.readFileSync(new URL('./lab.html',import.meta.url),'utf8'),source=html.slice(html.indexOf('let beOfflineSelection='),html.indexOf('let beCognitiveSelection;'));
let n=0,fail=false,malformed=false,prompts=[],writes=[],alerts=[];
const db={cards:[{id:'r1',name:'角色甲'},{id:'r2',name:'角色乙'}],masks:[{id:'m1',name:'面具甲',offlineRecords:[{id:'old'}]}],sharedWorldBook:[],cognitiveHub:null};
const context=vm.createContext({db,view:'offlinechat',pending:false,shell:{querySelector:()=>null},window:{__beOffline:api,__beDesktop:{orderedWorldBookEntries:()=>[],worldBookContext:()=>({before:'',after:''})},__beCognitive:{CognitiveCore:{view:()=>({enabled:false})}}},uid:()=>String(++n),
 beRoleClock:()=>null,console,beSaveAppValue:async(m,k,v)=>{writes.push(k);m[k]=v},favoritesFor:m=>m.favorites??[],alert:m=>alerts.push(m),beCognitiveScope:(c,m)=>({roleId:c.id,maskId:m.id}),beCognitiveMaterials:()=>({}),beCognitivePreset:()=>({}),beCognitiveExperiment:()=>1,beCognitiveRelationship:()=>'',beCognitiveMemory:()=>[],chatPersonaContext:c=>c.name,publicChatIdentity:()=>'',experimentBusy:()=>context.pending?'聊天生成':'',
 request:async(p,messages,kind,num,trace,opts)=>{prompts.push(messages);if(fail)throw Error('模拟失败');opts.metrics.finishReason='stop';if(malformed){malformed=false;return '第一段。\n\n第二段。'}return '【标题】\n雨夜\n【题头】\n窗外有雨。\n【正文】\n第一段。\n\n第二段。'}});
vm.runInContext(source+'\nbeOfflinePage=()=>{};beOfflineSelection={cid:"r1",mid:"m1"};',context);
await vm.runInContext('beOfflineSave(db.cards[0],db.masks[0],{range:{min:400,max:900},messages:[]})',context);
await vm.runInContext('beOfflineGenerate("场景一")',context);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,2);assert.match(prompts[0][0].content,/400–900 字/);
assert.equal(db.masks[0].offlineThreads.r1.messages[1].content,'第一段。\n\n第二段。');assert.equal(db.masks[0].offlineThreads.r1.messages[1].title,'雨夜');assert.equal(db.masks[0].offlineThreads.r1.messages[1].epigraph,'窗外有雨。');assert.equal(prompts.length,1);
fail=true;await vm.runInContext('beOfflineGenerate("场景二")',context);assert.equal(db.masks[0].offlineThreads.r1.messages.length,3);
fail=false;malformed=true;await vm.runInContext('beOfflineGenerate(null)',context);assert.equal(db.masks[0].offlineThreads.r1.messages.length,4);assert.match(prompts.at(-1).at(-1).content,/补齐【标题】/);
// Earlier chapters can be rerolled without sending the old answer or later turns to the model.
const original=db.masks[0].offlineThreads.r1.messages.slice();
await vm.runInContext('beOfflineGenerate(null,1,db.masks[0].offlineThreads.r1.messages[1])',context);
let rows=db.masks[0].offlineThreads.r1.messages;
assert.equal(rows.length,4);assert.equal(rows[1].id,original[1].id);assert.notEqual(rows[1],original[1]);
assert.equal(rows[2],original[2]);assert.equal(rows[3],original[3]);
assert.deepEqual(Array.from(prompts.at(-1).slice(1),m=>m.content),['场景一']);
const previous=rows[1];fail=true;
await vm.runInContext('beOfflineGenerate(null,1,db.masks[0].offlineThreads.r1.messages[1])',context);
assert.equal(db.masks[0].offlineThreads.r1.messages[1],previous);fail=false;
// Edit all three fields, count only body, and save a complete snapshot to the existing favorites list.
assert.equal(await vm.runInContext('beOfflineChangeReply(1,db.masks[0].offlineThreads.r1.messages[1],"edit",{title:"新标题",epigraph:"新题头",content:"新正文。"})',context),true);
rows=db.masks[0].offlineThreads.r1.messages;
assert.equal(rows[1].title,'新标题');assert.equal(rows[1].epigraph,'新题头');assert.equal(rows[1].words,3);
assert.equal(rows[1].truncated,false);assert.equal(rows[3],original[3]);
await vm.runInContext('beOfflineChangeReply(1,db.masks[0].offlineThreads.r1.messages[1],"favorite")',context);
await vm.runInContext('beOfflineChangeReply(1,db.masks[0].offlineThreads.r1.messages[1],"favorite")',context);
assert.equal(db.masks[0].favorites.length,1);
assert.equal(db.masks[0].favorites[0].parts[0].content,'新标题\n\n新题头\n\n新正文。');
const edited=rows[1];
await vm.runInContext('beOfflineChangeReply(1,db.masks[0].offlineThreads.r1.messages[1],"delete")',context);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,3);
assert.ok(!db.masks[0].offlineThreads.r1.messages.includes(edited));
assert.equal(db.masks[0].offlineThreads.r1.messages[2],original[3]);
assert.equal(db.masks[0].favorites.length,1);assert.equal(db.cognitiveHub,null);
assert.ok(writes.every(key=>['offlineThreads','favorites'].includes(key)));
assert.match(html,/aria-label="线下设置" class="beOfflineMore"/);
assert.match(html,/name="input"[^>]*rows="1"/);
assert.match(html,/>发送<\/button><\/form>/);
// Bound custom preset affects only this thread, generated trace is the exact assembled payload.
db.offlinePresets=[api.cloneOfflinePreset(api.offlineBuiltinPresets()[2],'custom-r1','个人文风')];
db.offlinePresets[0].entries[2].content='独有文风规则';
await vm.runInContext('beOfflineSave(db.cards[0],db.masks[0],{...db.masks[0].offlineThreads.r1,presetId:"custom-r1"})',context);
await vm.runInContext('beOfflineGenerate("再见面")',context);
assert.match(prompts.at(-1)[0].content,/独有文风规则/);
assert.equal(db.masks[0].offlineThreads.r1.presetId,'custom-r1');
const trace=vm.runInContext('beOfflinePromptTraces.get(beOfflineTarget().key)[0]',context);
assert.equal(JSON.stringify(trace.messages),JSON.stringify(prompts.at(-1)));
assert.ok(vm.runInContext('beOfflinePromptTraces.get(beOfflineTarget().key).length<=4',context));
vm.runInContext('beOfflineSelection={cid:"r2",mid:"m1"};',context);await vm.runInContext('beOfflineGenerate("另一角色")',context);
assert.equal(db.masks[0].offlineThreads.r2.messages.length,2);assert.match(prompts.at(-1)[0].content,/800–1500 字/);assert.doesNotMatch(prompts.at(-1)[0].content,/独有文风规则/);assert.equal(db.masks[0].offlineRecords.length,1);assert.equal(context.pending,false);
console.log('PASS: actual lab bridge with simulated storage and model, generation, retry, independent role settings and history, legacy retention');
