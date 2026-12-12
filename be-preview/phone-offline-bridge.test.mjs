import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';
import * as api from './phone-offline.mjs';
const html=fs.readFileSync(new URL('./lab.html',import.meta.url),'utf8'),source=html.slice(html.indexOf('let beOfflineSelection='),html.indexOf('let beCognitiveSelection;'));
let n=0,fail=false,malformed=false,prompts=[];
const db={cards:[{id:'r1',name:'角色甲'},{id:'r2',name:'角色乙'}],masks:[{id:'m1',name:'面具甲',offlineRecords:[{id:'old'}]}],sharedWorldBook:[],cognitiveHub:null};
const context=vm.createContext({db,view:'offlinechat',pending:false,shell:{querySelector:()=>null},window:{__beOffline:api,__beDesktop:{orderedWorldBookEntries:()=>[],worldBookContext:()=>({before:'',after:''})},__beCognitive:{CognitiveCore:{view:()=>({enabled:false})}}},uid:()=>String(++n),
 beRoleClock:()=>null,console,beSaveAppValue:async(m,k,v)=>{m[k]=v},beCognitiveScope:(c,m)=>({roleId:c.id,maskId:m.id}),beCognitiveMaterials:()=>({}),beCognitivePreset:()=>({}),beCognitiveExperiment:()=>1,beCognitiveRelationship:()=>'',beCognitiveMemory:()=>[],chatPersonaContext:c=>c.name,publicChatIdentity:()=>'',experimentBusy:()=>context.pending?'聊天生成':'',
 request:async(p,messages,kind,num,trace,opts)=>{prompts.push(messages);if(fail)throw Error('模拟失败');opts.metrics.finishReason='stop';if(malformed){malformed=false;return '第一段。\n\n第二段。'}return '【标题】\n雨夜\n【题头】\n窗外有雨。\n【正文】\n第一段。\n\n第二段。'}});
vm.runInContext(source+'\nbeOfflinePage=()=>{};beOfflineSelection={cid:"r1",mid:"m1"};',context);
await vm.runInContext('beOfflineSave(db.cards[0],db.masks[0],{range:{min:400,max:900},messages:[]})',context);
await vm.runInContext('beOfflineGenerate("场景一")',context);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,2);assert.match(prompts[0][0].content,/400–900 字/);
assert.equal(db.masks[0].offlineThreads.r1.messages[1].content,'第一段。\n\n第二段。');assert.equal(db.masks[0].offlineThreads.r1.messages[1].title,'雨夜');assert.equal(db.masks[0].offlineThreads.r1.messages[1].epigraph,'窗外有雨。');assert.equal(prompts.length,1);
fail=true;await vm.runInContext('beOfflineGenerate("场景二")',context);assert.equal(db.masks[0].offlineThreads.r1.messages.length,3);
fail=false;malformed=true;await vm.runInContext('beOfflineGenerate(null)',context);assert.equal(db.masks[0].offlineThreads.r1.messages.length,4);assert.match(prompts.at(-1).at(-1).content,/补齐【标题】/);
vm.runInContext('beOfflineSelection={cid:"r2",mid:"m1"};',context);await vm.runInContext('beOfflineGenerate("另一角色")',context);
assert.equal(db.masks[0].offlineThreads.r2.messages.length,2);assert.match(prompts.at(-1)[0].content,/800–1500 字/);assert.equal(db.masks[0].offlineRecords.length,1);assert.equal(context.pending,false);
console.log('PASS: actual lab bridge with simulated storage and model, generation, retry, independent role settings and history, legacy retention');
