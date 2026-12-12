import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';
import * as api from './phone-offline.mjs';
const html=fs.readFileSync(new URL('./lab.html',import.meta.url),'utf8'),source=html.slice(html.indexOf('let beOfflineSelection='),html.indexOf('let beCognitiveSelection;'));
let n=0,fail=false,malformed=false,prompts=[],writes=[],alerts=[],online=[],nextResponse=null;
const db={cards:[{id:'r1',name:'角色甲'},{id:'r2',name:'角色乙'}],masks:[{id:'m1',name:'面具甲',offlineRecords:[{id:'old'}]}],sharedWorldBook:[],cognitiveHub:null};
const context=vm.createContext({db,view:'offlinechat',pending:false,shell:{querySelector:()=>null},window:{__beOffline:api,__beDesktop:{orderedWorldBookEntries:()=>[],worldBookContext:()=>({before:'',after:''})},__beCognitive:{CognitiveCore:{view:()=>({enabled:false})}}},uid:()=>String(++n),
 memoryWindow:()=>({recentHistory:online}),chatMessageModelContent:r=>r.content,beRoleClock:()=>null,console,beSaveAppValue:async(m,k,v)=>{writes.push(k);m[k]=v},favoritesFor:m=>m.favorites??[],alert:m=>alerts.push(m),beCognitiveScope:(c,m)=>({roleId:c.id,maskId:m.id}),beCognitiveMaterials:()=>({}),beCognitivePreset:()=>({}),beCognitiveExperiment:()=>1,beCognitiveRelationship:()=>'',beCognitiveMemory:()=>[],chatPersonaContext:c=>c.name,publicChatIdentity:()=>'',experimentBusy:()=>context.pending?'聊天生成':'',
 request:async(p,messages,kind,num,trace,opts)=>{prompts.push(messages);if(fail)throw Error('模拟失败');opts.metrics.finishReason='stop';if(nextResponse!==null){const response=nextResponse;nextResponse=null;return response}if(malformed){malformed=false;return '第一段。\n\n第二段。'}return '【标题】\n雨夜\n【题头】\n窗外有雨。\n【正文】\n第一段。\n\n第二段。'}});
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

// Completed online context is read by actual offline generation, and the online assembly
// helper reads only the same role/mask's offline episodes. Unfinished input never leaks.
online=[{id:'online-q',role:'user',content:'我们约好周六去植物园',time:'2025-01-01'},{id:'online-a',role:'assistant',content:'我带相机去植物园',time:'2025-01-01'},{id:'online-pending',role:'user',content:'尚未回答的秘密',time:'2025-01-02'}];
vm.runInContext('beOfflineSelection={cid:"r1",mid:"m1"};',context);
await vm.runInContext('beOfflineGenerate("植物园见面")',context);
assert.match(prompts.at(-1)[0].content,/此前线上交流/);
assert.match(prompts.at(-1)[0].content,/我带相机去植物园/);
assert.doesNotMatch(prompts.at(-1)[0].content,/尚未回答的秘密/);
const readOnline=()=>vm.runInContext('beOnlineExperienceContext(db.cards[0],db.masks[0],"植物园",new Date())',context);
assert.match(readOnline(),/植物园见面/);
assert.match(readOnline(),/此前线下相处/);
assert.doesNotMatch(vm.runInContext('beOnlineExperienceContext(db.cards[1],db.masks[0],"植物园",new Date())',context),/植物园见面/);
assert.equal(vm.runInContext('beOnlineExperienceContext(db.cards[0],{id:"other"},"植物园",new Date())',context),'');
const lastIndex=db.masks[0].offlineThreads.r1.messages.length-1;
await vm.runInContext('beOfflineChangeReply('+lastIndex+',db.masks[0].offlineThreads.r1.messages['+lastIndex+'],"edit",{title:"独立题头标题",epigraph:"题头不能进入经历",content:"植物园里的兰花"})',context);
assert.match(readOnline(),/植物园里的兰花/);assert.doesNotMatch(readOnline(),/题头不能进入经历/);
await vm.runInContext('beOfflineChangeReply('+lastIndex+',db.masks[0].offlineThreads.r1.messages['+lastIndex+'],"delete")',context);
assert.doesNotMatch(readOnline(),/植物园里的兰花/);
await vm.runInContext('beOfflineGenerate("下次一起喝茶")',context);
const rangeBefore=db.masks[0].offlineThreads.r1.range,presetBefore=db.masks[0].offlineThreads.r1.presetId;
context.pending=true;assert.equal(await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],true)',context),false);context.pending=false;
assert.equal(await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],true)',context),true);
let cleared=db.masks[0].offlineThreads.r1;
assert.equal(cleared.messages.length,0);assert.ok(cleared.remembered.length);
assert.deepEqual(cleared.range,rangeBefore);assert.equal(cleared.presetId,presetBefore);
assert.match(readOnline(),/下次一起喝茶/);
assert.equal(vm.runInContext('beOfflinePromptTraces.has(beOfflineTarget().key)',context),false);
await vm.runInContext('beOfflineGenerate("新的篇章")',context);
assert.match(prompts.at(-1)[0].content,/此前线下相处/);
assert.match(prompts.at(-1)[0].content,/下次一起喝茶/);
assert.equal(await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context),true);
cleared=db.masks[0].offlineThreads.r1;
assert.equal(cleared.messages.length,0);assert.equal(cleared.remembered.length,0);assert.equal(readOnline(),'');
assert.equal(db.masks[0].offlineThreads.r2.messages.length,2);assert.equal(db.masks[0].favorites.length,1);assert.equal(db.cognitiveHub,null);
assert.match(html,/const sharedOffline=beOnlineExperienceContext/);
assert.match(html,/data-offline-clear/);
console.log('PASS: cross-mode context, source edits and deletion, history clear with retain/forget, role and mask isolation');

// New chapters carry only the preceding accepted scene state. Metadata is not in memory, favorites or visible text.
const scene=(body,state)=>'【标题】\n夜\n【题头】\n静静地。\n【正文】\n'+body+'\n【场景状态】\n'+JSON.stringify(state);
nextResponse=scene('他终于放下了手里的杯子，情绪逐渐平复。',{current:'杯子已放下，心情平静',resolved:['结束此前的焦躁'],pending:['把杯子洗净']});
await vm.runInContext('beOfflineGenerate("我去休息")',context);
let firstState=db.masks[0].offlineThreads.r1.messages.at(-1);
assert.equal(firstState.sceneState.current,'杯子已放下，心情平静');
assert.doesNotMatch(firstState.content,/场景状态/);
nextResponse=scene('他洗完杯子，关了灯。',{current:'客厅灯已关',resolved:['杯子已洗净'],pending:[]});
await vm.runInContext('beOfflineGenerate("我已经睡着了")',context);
assert.match(prompts.at(-1)[0].content,/结束此前的焦躁/);
assert.equal(db.masks[0].offlineThreads.r1.messages.at(-1).sceneState.current,'客厅灯已关');
assert.doesNotMatch(readOnline(),/场景状态/);
await vm.runInContext('beOfflineChangeReply(1,db.masks[0].offlineThreads.r1.messages[1],"edit",{title:"夜",epigraph:"静静地。",content:"他把杯子放进柜子里。"})',context);
assert.equal(db.masks[0].offlineThreads.r1.messages.at(-1).sceneState,undefined);
nextResponse=scene('他坐回了沙发。',{current:'坐在沙发上',resolved:[],pending:[]});
await vm.runInContext('beOfflineGenerate(null,1,db.masks[0].offlineThreads.r1.messages[1])',context);
assert.doesNotMatch(prompts.at(-1)[0].content,/客厅灯已关/);
assert.equal(db.masks[0].offlineThreads.r1.messages[1].sceneState.current,'坐在沙发上');
assert.equal(db.masks[0].offlineThreads.r1.messages.at(-1).sceneState,undefined);
console.log('PASS: accepted scene state is carried into next actual request, rerolls/edits invalidate stale state');

// The actual request bridge carries the same event ID through quiet chapters without extra requests.
await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
const callsBefore=prompts.length;
nextResponse=scene('他把书放在桌上，答应等她醒了问航班。',{current:'她正在休息',resolved:['已放下书'],pending:[],events:{open:[{origin:'等她醒后问航班',pending:'尚未确认航班时间',trigger:'她醒来',evidence:'答应等她醒了问航班'}],change:[]}});
await vm.runInContext('beOfflineGenerate("我准备休息")',context);
const opened=api.offlineEventLedger(db.masks[0].offlineThreads.r1.messages).active[0];
assert.ok(opened);assert.equal(opened.id,'e2-1');
for(let i=0;i<3;i++){
 nextResponse=scene('他安静地读书。',{current:'她仍在休息',resolved:[],pending:[],events:{open:[],change:[]}});
 await vm.runInContext('beOfflineGenerate("继续休息")',context);
 assert.match(prompts.at(-1)[0].content,/尚未确认航班时间/);
}
nextResponse=scene('他确认了航班时间，记下九点。',{current:'航班已确认',resolved:['已确认航班'],pending:[],events:{open:[],change:[{id:opened.id,status:'resolved',evidence:'记下九点'}]}});
await vm.runInContext('beOfflineGenerate("航班九点")',context);
assert.equal(prompts.length-callsBefore,5);
let eventThread=db.masks[0].offlineThreads.r1;
assert.equal(api.offlineEventLedger(eventThread.messages).active.length,0);
assert.equal(api.offlineEventLedger(eventThread.messages).closed[0].status,'resolved');
assert.doesNotMatch(readOnline(),/尚未确认航班时间|e2-1/);
nextResponse=scene('他没有问航班，继续读书。',{current:'他读书',resolved:[],pending:[],events:{open:[],change:[]}});
await vm.runInContext('beOfflineGenerate(null,9,db.masks[0].offlineThreads.r1.messages[9])',context);
assert.equal(api.offlineEventLedger(db.masks[0].offlineThreads.r1.messages).active[0].id,opened.id);
await vm.runInContext('beOfflineChangeReply(1,db.masks[0].offlineThreads.r1.messages[1],"delete")',context);
assert.equal(api.offlineEventLedger(db.masks[0].offlineThreads.r1.messages).active.length,0);
console.log('PASS: actual bridge event lifecycle, one request per chapter, reroll/delete and shared-memory isolation');
