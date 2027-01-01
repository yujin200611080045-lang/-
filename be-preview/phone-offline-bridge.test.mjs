import {readPhoneSource} from './phone-core-source-fixture.mjs';
import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';
import * as api from './phone-offline.mjs';
import {offlineWorldBookContext} from './phone-desktop.mjs';
const html=readPhoneSource();
const source=[
 ['const onlinePresetEntries=', 'const beTraitCompactConfig='],
 ['function beGomokuMemory(', 'function beOpenGomoku('],
 ['function beCreativeMemory(', 'function beCreativeChatGate('],
 ['function beRoleProfileData(', 'const beMomentDay='],
 ['function beAnonymousRows(', 'function beAnonymousPrompt('],
 ['const bePendingGroupWrites=', 'async function beSendGroup('],
 ['let beOfflineSelection=', 'let beCognitiveSelection;']
].map(([from,to])=>{
 const start=html.indexOf(from),end=html.indexOf(to,start);
 assert.ok(start>=0&&end>start,from);
 return html.slice(start,end);
}).join('\n');
let n=0,fail=false,malformed=false,prompts=[],writes=[],alerts=[],online=[],fullOnline=null,nextResponse=null,recoveryResponses=[];
const db={cards:[{id:'r1',name:'角色甲'},{id:'r2',name:'角色乙'}],masks:[{id:'m1',name:'面具甲',offlineRecords:[{id:'old'}]}],sharedWorldBook:[],cognitiveHub:null};
const context=vm.createContext({db,view:'offlinechat',pending:false,shell:{querySelector:()=>null},window:{__beOffline:api,__beDesktop:{offlineWorldBookContext,orderedWorldBookEntries:()=>[],worldBookContext:()=>({before:'',after:''})},__beCognitive:{CognitiveCore:{view:()=>({enabled:false})}}},uid:()=>String(++n),
 memoryWindow:()=>({recentHistory:online,...(fullOnline?{history:fullOnline}:{})}),chatMessageModelContent:r=>r.content,beRoleClock:()=>null,console,beSaveAppValue:async(m,k,v)=>{writes.push(k);m[k]=v},beSaveScopedValue:async(m,k,v)=>{writes.push(k);m[k]=v},beChatMutation:async f=>f(),favoritesFor:m=>m.favorites??[],alert:m=>alerts.push(m),beCognitiveScope:(c,m)=>({roleId:c.id,maskId:m.id}),beCognitiveMaterials:()=>({}),beCognitivePreset:()=>({}),beCognitiveExperiment:()=>1,beCognitiveRelationship:()=>'',beCognitiveMemory:()=>[],chatPersonaContext:c=>c.name,languageEnabled:c=>c.languageEnabled!==false,languageOriginal:c=>c.languageExamples??'',resolveChatPlaceholders:(v,c)=>v.replace('{{char}}',c.name),chatMaskProfile:()=>({}),publicChatIdentity:()=>'',bePersonaPeerIdentity:()=>'',beInitialRelationshipPrompt:()=>'',beCommissionInstruction:()=>'',experimentBusy:()=>context.pending?'聊天生成':'',
 request:async(p,messages,kind,num,trace,opts)=>{prompts.push(messages);if(fail)throw Error('模拟失败');opts.metrics.finishReason='stop';if(recoveryResponses.length){const response=recoveryResponses.shift();if(response instanceof Error)throw response;return response}if(nextResponse!==null){const response=nextResponse;nextResponse=null;return response}if(malformed){malformed=false;return '第一段。\n\n第二段。'}return '【标题】\n雨夜\n【题头】\n窗外有雨。\n【正文】\n第一段。\n\n第二段。'}});
vm.runInContext(source+'\nbeOfflinePage=()=>{};beOfflineSelection={cid:"r1",mid:"m1"};',context);
await vm.runInContext('beOfflineSave(db.cards[0],db.masks[0],{range:{min:400,max:900},messages:[]})',context);
await vm.runInContext('beOfflineGenerate("场景一")',context);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,2);assert.match(prompts[0][0].content,/400–900 字/);
assert.equal(db.masks[0].offlineThreads.r1.messages[1].content,'第一段。\n\n第二段。');assert.equal(db.masks[0].offlineThreads.r1.messages[1].title,'雨夜');assert.equal(db.masks[0].offlineThreads.r1.messages[1].epigraph,'窗外有雨。');assert.equal(prompts.length,1);
fail=true;await vm.runInContext('beOfflineGenerate("场景二")',context);assert.equal(db.masks[0].offlineThreads.r1.messages.length,3);
fail=false;malformed=true;const badStart=prompts.length;
await vm.runInContext('beOfflineGenerate(null)',context);
assert.equal(prompts.length-badStart,1);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,3);
await vm.runInContext('beOfflineGenerate(null)',context);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,4);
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
nextResponse='【标题】\n见面\n【题头】\n花\n【正文】\n他在植物园等待。\n【场景状态】\n'+JSON.stringify({current:'植物园',perceptions:[{source:'input',kind:'heard',quote:'植物园见面'},{source:'body',kind:'self',quote:'他在植物园等待'}]});
await vm.runInContext('beOfflineGenerate("植物园见面")',context);
assert.match(prompts.at(-1)[0].content,/此前线上交流/);
assert.match(prompts.at(-1)[0].content,/我带相机去植物园/);
assert.doesNotMatch(prompts.at(-1)[0].content,/尚未回答的秘密/);
const readOnline=(query='植物园')=>vm.runInContext('beOnlineExperienceContext(db.cards[0],db.masks[0],'+JSON.stringify(query)+',new Date())',context);
assert.match(readOnline(),/植物园见面/);
assert.match(readOnline(),/此前线下相处/);
assert.doesNotMatch(vm.runInContext('beOnlineExperienceContext(db.cards[1],db.masks[0],"植物园",new Date())',context),/植物园见面/);
assert.equal(vm.runInContext('beOnlineExperienceContext(db.cards[0],{id:"other"},"植物园",new Date())',context),'');
const lastIndex=db.masks[0].offlineThreads.r1.messages.length-1;
await vm.runInContext('beOfflineChangeReply('+lastIndex+',db.masks[0].offlineThreads.r1.messages['+lastIndex+'],"edit",{title:"独立题头标题",epigraph:"题头不能进入经历",content:"植物园里的兰花"})',context);
assert.doesNotMatch(readOnline(),/植物园里的兰花/);assert.doesNotMatch(readOnline(),/题头不能进入经历/);
await vm.runInContext('beOfflineChangeReply('+lastIndex+',db.masks[0].offlineThreads.r1.messages['+lastIndex+'],"delete")',context);
assert.doesNotMatch(readOnline(),/植物园里的兰花/);
nextResponse='【标题】\n茶\n【题头】\n茶香。\n【正文】\n他点头。\n【场景状态】\n'+JSON.stringify({current:'约好喝茶',perceptions:[{source:'input',kind:'heard',quote:'下次一起喝茶'}]});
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
assert.match(html,/const sharedOffline=\[beOnlineExperienceContext/);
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

// Real cognition core through the production bridge: atomic persistence, scope isolation and rollback.
const {CognitiveCore:core}=await import('./cognitive-core.mjs');
const scope={roleId:'r1',maskId:'m1',branchId:'r1-m1'};
context.window.__beCognitive.CognitiveCore=core;
context.beCognitiveScope=(c,m)=>({roleId:c.id,maskId:m.id,branchId:c.id+'-'+m.id});
let atomicWrites=0,failAtomic=false;
context.save=async()=>{atomicWrites++;if(failAtomic)throw Error('模拟持久化失败')};
db.cognitiveHub=core.enable(null,scope,true);
db.masks[0].offlineThreads.r1={range:{min:400,max:900},messages:[]};
vm.runInContext('beOfflineSelection={cid:"r1",mid:"m1"};',context);
const cognition={appraisal:'对于相处感到开心',appraisalEvidence:'他看着兰花笑了。',emotion_delta:[{label:'开心',delta:15,reason:'他看着兰花笑了。'}],event_update:{importance:90,closed:true}};
const reply=scene('他看着兰花笑了。',{current:'一起赏花',resolved:[],pending:[],perceptions:[{source:'input',kind:'heard',quote:'一起看兰花'},{source:'body',kind:'self',quote:'他看着兰花笑了。'}],behavior:{action:'respond',intention:'响应邀请',reason:'喜欢赏花',motives:['虚构标签'],deferred:[],quote:'他看着兰花笑了。'},cognition});
nextResponse=reply;
const count=prompts.length;
await vm.runInContext('beOfflineGenerate("一起看兰花")',context);
assert.equal(prompts.length,count+1);
assert.match(prompts.at(-1)[0].content,/本篇即时认知变化/);
let chapter=db.masks[0].offlineThreads.r1.messages.at(-1),branch=core.view(db.cognitiveHub,scope);
assert.equal(atomicWrites,1);
assert.equal(branch.events.length,1);
assert.equal(branch.events[0].offlineChapterId,chapter.id);
assert.equal(branch.history[0].applied,true);
assert.equal(branch.events[0].observed[1].text,'他看着兰花笑了。');
assert.equal(branch.events[0].audit.offlineBehavior.status,'quoted-self-report');
assert.deepEqual(branch.events[0].audit.offlineBehavior.motives,[]);
assert.match(prompts.at(-1)[0].content,/【认知与行动】/);
assert.ok(!Object.hasOwn(chapter,'cognitiveDelta')&&!Object.hasOwn(chapter.sceneState,'cognition'));
assert.ok(branch.state.emotion.length);
assert.equal(core.reflectionPlan(db.cognitiveHub,scope,true).events[0].source,'offline');
assert.equal(core.view(db.cognitiveHub,{...scope,maskId:'different'}).events.length,0);
const oldHub=db.cognitiveHub;
failAtomic=true;nextResponse=reply;
await vm.runInContext('beOfflineGenerate("再看一会")',context);
assert.equal(db.cognitiveHub,oldHub);
assert.equal(db.masks[0].offlineThreads.r1.messages.at(-1).role,'user');
failAtomic=false;nextResponse=reply;
await vm.runInContext('beOfflineGenerate(null)',context);
branch=core.view(db.cognitiveHub,scope);
assert.equal(branch.history.filter(r=>!r.invalidated).length,2);
assert.equal(await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],true)',context),true);
assert.equal(core.view(db.cognitiveHub,scope).history.filter(r=>!r.invalidated).length,2);
assert.equal(await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context),true);
assert.equal(core.view(db.cognitiveHub,scope).history.filter(r=>!r.invalidated).length,0);
assert.deepEqual(core.view(db.cognitiveHub,scope).state.emotion,[]);
console.log('PASS: real shared cognition, only one model call, atomic failure rollback, retain/forget');
// Full production-path check: the manuscript is intact, but private text is not sent to the hub.
const privateInput='我其实没有那么喜欢他，只是笑着答应了他的邀请。';
nextResponse=scene('他听见答应后笑了。她心里打算离开。',{current:'邀请已答应',resolved:[],pending:[],perceptions:[
 {source:'input',kind:'seen',quote:'没有那么喜欢他'},
 {source:'input',kind:'seen',quote:'笑着答应了他的邀请'},
 {source:'body',kind:'self',quote:'她心里打算离开'},
 {source:'body',kind:'self',quote:'他听见答应后笑了。'}],
 cognition:{appraisal:'觉得邀请被接受',appraisalEvidence:'笑着答应了他的邀请',emotion_delta:[{label:'开心',delta:7,reason:'笑着答应了他的邀请'}],event_update:{importance:30,closed:true}}});
await vm.runInContext('beOfflineGenerate('+JSON.stringify(privateInput)+')',context);
branch=core.view(db.cognitiveHub,scope);
const observed=branch.events.at(-1).observed;
assert.deepEqual(observed.map(r=>r.text),['笑着答应了他的邀请','他听见答应后笑了。']);
assert.doesNotMatch(readOnline(),/没有那么喜欢|打算离开/);
assert.match(db.masks[0].offlineThreads.r1.messages.at(-2).content,/没有那么喜欢/);
assert.match(db.masks[0].offlineThreads.r1.messages.at(-1).content,/打算离开/);
console.log('PASS: private thoughts remain readable but cannot enter online excerpts or shared cognition');

// Actual prompt bridge injects long-plot layers without promoting author information to online evidence.
await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
const longRows=[];
for(let i=1;i<=40;i++){
 const body=i===4?'桌边有一把蓝色雨伞。她心里想把钥匙藏起来。':'他在窗边读书。';
 longRows.push({id:'long-u'+i,role:'user',content:'继续'+i,time:new Date(2026,0,i).toISOString()},
 {id:'long-a'+i,role:'assistant',content:body,time:new Date(2026,0,i,1).toISOString(),sceneState:{current:'在屋内',recap:[{summary:i===4?'蓝色雨伞在桌边，作者层的藏钥匙私想':'静静读书',source:'body',quote:body}],perceptions:i===4?[{source:'body',kind:'seen',quote:'桌边有一把蓝色雨伞。'}]:[]}});
}
db.masks[0].offlineThreads.r1={range:{min:400,max:900},messages:longRows};
nextResponse=scene('他走到窗边。',{current:'窗边',recap:[{summary:'走到窗边',source:'body',quote:'他走到窗边。'}],perceptions:[{source:'body',kind:'self',quote:'他走到窗边。'}]});
const beforeLong=prompts.length;
await vm.runInContext('beOfflineGenerate("那把蓝色雨伞放在哪里？")',context);
assert.equal(prompts.length,beforeLong+1);
const longPrompt=prompts[beforeLong];
assert.match(longPrompt[0].content,/分层剧情记忆/);
assert.match(longPrompt[0].content,/蓝色雨伞/);
assert.match(longPrompt[0].content,/不能作为人物知情/);
assert.equal(longPrompt.slice(1).length,29);
assert.doesNotMatch(readOnline(),/藏钥匙|藏起来/);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,82);
assert.equal(db.masks[0].offlineThreads.r1.messages.at(-1).sceneState.recap[0].summary,'走到窗边');
console.log('PASS: 40-chapter real prompt bridge uses bounded narrative memory and separate cognitive evidence');

// A completed 20-round block invokes the summary model with matching worldbook, not the chat model.
const desktop=await import('./phone-desktop.mjs');
context.window.__beDesktop=desktop;
db.sharedWorldBook=[{title:'常驻生活设定',body:'每日读书',keywords:'',enabled:true,position:'before'}];
db.cards[0].worldBook=[{title:'雨伞设定',body:'蓝色雨伞',keywords:'雨伞',enabled:true,position:'after'}];
nextResponse=JSON.stringify({status:'ok',summary:'第一组二十轮的总结，作者层私想不可视为角色知情。'});
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],true)',context),true);
const summaryPayload=JSON.parse(prompts.at(-1)[1].content);
assert.equal(summaryPayload.待整理的20轮.length,20);
assert.match(summaryPayload.世界书.设定前,/每日读书/);
assert.match(summaryPayload.世界书.设定后,/蓝色雨伞/);
assert.equal(db.masks[0].offlineThreads.r1.summaries.length,1);
assert.deepEqual(Array.from(db.masks[0].offlineThreads.r1.summaries[0].worldBookTitles),['常驻生活设定','雨伞设定']);
assert.equal(db.masks[0].offlineThreads.r1.messages.length,82);
assert.doesNotMatch(readOnline(),/第一组二十轮/);
const summarized=vm.runInContext('beOfflineBuildPrompt(db.cards[0],db.masks[0],beOfflineTarget().thread)',context);
assert.match(summarized[0].content,/第一组二十轮/);
nextResponse=JSON.stringify({status:'ok',summary:'第二组总结'});
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],true)',context),true);
assert.equal(db.masks[0].offlineThreads.r1.summaries.length,2);
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],true)',context),false);
await vm.runInContext('beOfflineChangeReply(1,beOfflineTarget().thread.messages[1],"edit",{title:"",epigraph:"",content:"修订篇章"})',context);
assert.equal(db.masks[0].offlineThreads.r1.summaries.length,0);
assert.match(html,/id="beOfflineSummaryPanel"/);
console.log('PASS: actual offline summary bridge, worldbook, 20-round batches, memory isolation and edit invalidation');

// Original speech is always included with persona, independently of the retired language switch, and is not repeated.
db.cards[0].languageExamples='{{char}}：先等等。';
const rolePrompt=()=>vm.runInContext('beOfflineBuildPrompt(db.cards[0],db.masks[0],beOfflineTarget().thread)',context)[0].content;
assert.match(rolePrompt(),/【人物原始对话示例｜仅供人物语言参考】\n角色甲：先等等。/);
assert.match(rolePrompt(),/【人物一致性】/);
db.cards[0].languageEnabled=false;
assert.match(rolePrompt(),/角色甲：先等等。/);
db.cards[0].languageEnabled=true;
context.chatPersonaContext=()=> '原始设定，角色甲：先等等。';
assert.doesNotMatch(rolePrompt(),/【人物原始对话示例/);
console.log('PASS: offline character voice retains original samples without duplicate persona content');

// End meeting closes the scene before summary, persists failure and retries only unprocessed rounds.
await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
db.cognitiveHub=core.enable(null,scope,true);
context.chatPersonaContext=()=> '角色甲';
nextResponse=scene('他看着兰花笑了。',{current:'旧场景兰花',resolved:['已经赏花'],perceptions:[{source:'input',kind:'heard',quote:'一起看兰花'},{source:'body',kind:'self',quote:'他看着兰花笑了。'}],cognition});
await vm.runInContext('beOfflineGenerate("一起看兰花")',context);
const completeRows=db.masks[0].offlineThreads.r1.messages.slice();
let reflectionCalls=0;
context.beReflectCognition=async()=>{reflectionCalls++;throw Error('模拟认知失败')};
fail=true;
assert.equal(await vm.runInContext('beOfflineEndMeeting(db.cards[0],db.masks[0])',context),false);
let ended=db.masks[0].offlineThreads.r1;
assert.equal(ended.sceneEnds.length,1);assert.equal(ended.sceneEnds[0].endIndex,2);
assert.equal(ended.sceneEnds[0].cognitionStatus,'failed');assert.equal(reflectionCalls,1);
assert.equal(ended.summaries.length,0);assert.ok(ended.summaryError);assert.deepEqual(ended.messages,completeRows);
fail=false;nextResponse=JSON.stringify({status:'ok',summary:'一起看兰花，此次见面结束。'});
context.beReflectCognition=async()=>{
 reflectionCalls++;
 const plan=core.reflectionPlan(db.cognitiveHub,scope,true);
 assert.equal(plan.events[0].source,'offline');
 assert.doesNotMatch(JSON.stringify(plan),/此次见面结束/);
 const raw=JSON.stringify({summary:'共同赏花',self_review:{assessment:'insufficient',insight:'无新自我认知',sourceIds:[]},belief_ops:[],other_cognition_ops:[]});
 const next=core.commitReflection(db.cognitiveHub,scope,plan,{id:'end-reflection-'+reflectionCalls,time:new Date().toISOString(),raw});
 assert.notEqual(next,db.cognitiveHub);db.cognitiveHub=next;return true;
};
assert.equal(await vm.runInContext('beOfflineEndMeeting(db.cards[0],db.masks[0])',context),true);
ended=db.masks[0].offlineThreads.r1;
assert.equal(ended.sceneEnds.length,1);assert.equal(ended.sceneEnds[0].cognitionStatus,'completed');
assert.equal(ended.summaries.length,1);assert.equal(ended.summaries[0].sourceIds.length,1);assert.equal(ended.summaryError,'');
assert.equal(JSON.parse(prompts.at(-1)[1].content).待整理的剩余轮次.length,1);
const callsAfterEnd=prompts.length;await vm.runInContext('beOfflineEndMeeting(db.cards[0],db.masks[0])',context);
assert.equal(prompts.length,callsAfterEnd);
nextResponse=scene('他走进了咖啡馆。',{current:'咖啡馆',perceptions:[]});
await vm.runInContext('beOfflineGenerate("今天在咖啡馆见面")',context);
assert.match(prompts.at(-1)[0].content,/此前篇章已归档，不等于双方已经分别/);
assert.deepEqual(Array.from(prompts.at(-1).slice(1),m=>m.content),['今天在咖啡馆见面']);
assert.match(prompts.at(-1)[0].content,/一起看兰花/);
assert.match(prompts.at(-1)[0].content,/〔已归档〕/);
assert.doesNotMatch(prompts.at(-1)[0].content.split('【场景连续性】').at(-1),/旧场景兰花/);
assert.match(html,/data-offline-end/);
console.log('PASS: close, failed summary and reflection, retry, successful source-bound tail, new meeting');

// A written chapter with missing fast metadata is retained and can be repaired independently.
await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
db.cognitiveHub=core.enable(null,scope,true);
nextResponse=scene('他看着兰花笑了。',{current:'赏花'});
await vm.runInContext('beOfflineGenerate("【对白】一起看兰花")',context);
let first=db.masks[0].offlineThreads.r1.messages.at(-1);
assert.equal(first.cognitionTracked,true);
assert.equal(first.experienceCaptured,true);
assert.equal(vm.runInContext('beOfflineCognitionPending(db.cards[0],db.masks[0]).length',context),1);
const firstPending=core.view(db.cognitiveHub,scope);
assert.equal(firstPending.history.at(-1).applied,false);
assert.ok(firstPending.events.at(-1).messageIds.includes(first.id));
assert.match(readOnline('一起看兰花'),/一起看兰花/);
assert.equal(firstPending.events.at(-1).observed[0].text,'一起看兰花');

const secondBody='他看着兰花笑了。';
nextResponse=reply;await vm.runInContext('beOfflineGenerate("一起看兰花")',context);
const stored=db.masks[0].offlineThreads.r1.messages.map(r=>r.content),oldRecoveryHub=db.cognitiveHub;
const recoveryRaw=JSON.stringify({perceptions:[{source:'input',kind:'heard',quote:'一起看兰花'},{source:'body',kind:'self',quote:secondBody}],cognition});
context.setTimeout=fn=>fn();
const replayStart=prompts.length;
recoveryResponses=[recoveryRaw,Error('HTTP 500 upstream error: do request failed'),Error('HTTP 500 upstream error: do request failed')];
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0])',context),false);
assert.equal(prompts.length-replayStart,3);assert.deepEqual(prompts.at(-1),prompts.at(-2));
assert.equal(db.cognitiveHub,oldRecoveryHub);
assert.deepEqual(db.masks[0].offlineThreads.r1.messages.map(r=>r.content),stored);
assert.match(db.masks[0].offlineThreads.r1.cognitionError,/HTTP 500.*前 1 项已核对，尚未提交/);
assert.doesNotMatch(db.masks[0].offlineThreads.r1.cognitionError,/upstream error/);
const resumeStart=prompts.length;recoveryResponses=[recoveryRaw];
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0])',context),true);
assert.equal(prompts.length-resumeStart,1);
assert.equal(vm.runInContext('beOfflineCognitionPending(db.cards[0],db.masks[0]).length',context),0);
assert.deepEqual(db.masks[0].offlineThreads.r1.messages.map(r=>r.content),stored);
let live=core.view(db.cognitiveHub,scope).history.filter(r=>!r.invalidated&&r.offlineChapterId);
assert.equal(live.length,2);
assert.equal(live[0].offlineChapterId,first.id);
assert.equal(db.masks[0].offlineThreads.r1.cognitionError,'');
assert.equal(db.masks[0].offlineThreads.r1.messages[1].sceneState.current,'赏花');
assert.equal(db.masks[0].offlineThreads.r1.messages[1].cognitionPerceptions.length,2);
const repairedHub=db.cognitiveHub,callCount=prompts.length;
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0])',context),true);
assert.equal(prompts.length,callCount);
assert.equal(db.cognitiveHub,repairedHub);
// Title-only changes preserve the cognition history; body editing requires a fresh interpretation.
await vm.runInContext('beOfflineChangeReply(1,beOfflineTarget().thread.messages[1],"edit",{title:"新题",epigraph:"花",content:"他看着兰花笑了。"})',context);
assert.equal(db.cognitiveHub,repairedHub);
await vm.runInContext('beOfflineChangeReply(1,beOfflineTarget().thread.messages[1],"edit",{title:"新题",epigraph:"花",content:"他看着兰花笑了。后来坐下。"})',context);
assert.equal(vm.runInContext('beOfflineCognitionPending(db.cards[0],db.masks[0]).length',context),2);
recoveryResponses=[recoveryRaw,recoveryRaw];
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0])',context),true);
assert.equal(vm.runInContext('beOfflineCognitionPending(db.cards[0],db.masks[0]).length',context),0);
assert.equal(db.masks[0].offlineThreads.r1.messages[1].content,'他看着兰花笑了。后来坐下。');
assert.equal(db.masks[0].offlineThreads.r1.messages[3].content,secondBody);
console.log('PASS: missing cognition recovered, atomic rollback on partial failure, chronological replay, title-only edit and body edit');
await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
db.cognitiveHub=core.enable(null,scope,true);
const originalBody='他接过花，笑着说：“谢谢。”';
const firstRaw=scene(originalBody,{current:'接过花'});
const quick=JSON.stringify({perceptions:[{source:'input',kind:'seen',quote:'我把兰花递给他'},{source:'body',kind:'self',quote:'他接过花'}],cognition:{appraisal:'收到花',appraisalEvidence:'N2',emotion_delta:[],motivation_delta:[],event_update:{importance:25,closed:true}}});
const quickStart=prompts.length;recoveryResponses=[firstRaw,quick];
await vm.runInContext('beOfflineGenerate("我把兰花递给他")',context);
assert.equal(prompts.length-quickStart,1);
assert.equal(db.masks[0].offlineThreads.r1.messages.at(-1).cognitionRecovery,'pending');
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0],true)',context),true);
const quickThread=db.masks[0].offlineThreads.r1,quickBranch=core.view(db.cognitiveHub,scope);
assert.equal(prompts.length-quickStart,2);
assert.equal(quickThread.messages.at(-1).content,originalBody);
assert.equal(quickThread.messages.at(-1).cognitionRecovery,'complete');
assert.equal(quickBranch.history.filter(r=>!r.invalidated&&!r.discarded).length,1);
assert.equal(quickBranch.history.at(-1).applied,true);
assert.equal(vm.runInContext('beOfflineCognitionPending(db.cards[0],db.masks[0]).length',context),0);
assert.match(readOnline('我把兰花递给他'),/我把兰花递给他/);
console.log('PASS: explicit recovery after durable source capture; no prose regeneration or duplicate state');


await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
db.cognitiveHub=core.enable(null,scope,true);
const t0='2026-12-01T00:00:00Z',t1='2026-12-01T00:01:00Z',t2='2026-12-01T00:02:00Z';
const u1={role:'user',id:'mix-u1',time:t0,content:'一起看兰花'},a1={role:'assistant',id:'mix-a1',time:t0,content:secondBody,cognitionTracked:true};
const u2={role:'user',id:'mix-u2',time:t2,content:'一起看兰花'},a2={role:'assistant',id:'mix-a2',time:t2,content:secondBody,cognitionTracked:true,sceneState:{current:'赏花',perceptions:[{source:'body',kind:'self',quote:secondBody}]}};
db.masks[0].offlineThreads.r1={range:{min:400,max:900},messages:[u1,a1,u2,a2]};
const onlineU={role:'user',id:'mix-online-u',time:t1,content:'你好'},onlineA={role:'assistant',id:'mix-online-a',time:t1,content:'你好呀'};
context.historyFor=()=>[onlineU,onlineA];context.unansweredBubbles=rows=>rows.filter(r=>r.role==='user');
context.beCognitiveObserved=(queued,row)=>[...queued.map(r=>({actor:'mask',messageId:r.id,text:r.content})),{actor:'role',messageId:row.id,text:row.content}];
const {replayMessages,parseCognitivePayload}=await import('./cognitive-core.mjs');
context.window.__beCognitive.replayMessages=replayMessages;context.window.__beCognitive.parseCognitivePayload=parseCognitivePayload;
vm.runInContext(html.slice(html.indexOf('function beCommitCognitiveChat('),html.indexOf('// Cross-App adapters')),context);
db.cognitiveHub=core.commit(db.cognitiveHub,scope,{id:'original-online',source:'chat',time:t1,chatIndex:1,replyId:onlineA.id,messageIds:[onlineU.id,onlineA.id],observed:context.beCognitiveObserved([onlineU],onlineA),audit:{parse:'ok'}},{event_update:{importance:35,closed:true}});
const mixBodyOnly=JSON.stringify({perceptions:[{source:'body',kind:'self',quote:secondBody}],cognition});
recoveryResponses=[recoveryRaw,JSON.stringify({appraisal:'回应问候',event_update:{importance:20,closed:true}}),mixBodyOnly];
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0])',context),true);
const mixed=core.view(db.cognitiveHub,scope),liveMixed=mixed.history.filter(r=>!r.invalidated);
assert.deepEqual(liveMixed.map(r=>r.offlineChapterId??r.replyId),['mix-a1','mix-online-a','mix-a2']);
assert.ok(!mixed.history.some(r=>r.needsRecompute));
assert.equal(db.masks[0].offlineThreads.r1.messages[1].content,secondBody);
console.log('PASS: actual mixed replay preserves original offline and online turn order');

// Restore only scene metadata, even when cognition was not enabled.
await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
db.cognitiveHub=null;
nextResponse=scene('他把杯子放在桌上，坐回沙发。',{current:'杯子放桌上，坐回沙发'});
await vm.runInContext('beOfflineGenerate("休息一会")',context);
nextResponse='【标题】\n安静\n【题头】\n静静地。\n【正文】\n他合上书，安静地坐着。';
await vm.runInContext('beOfflineGenerate("我也坐下了")',context);
let sceneThread=db.masks[0].offlineThreads.r1;
const beforeScene=sceneThread.messages.map(r=>r.content);
assert.equal(api.offlineSceneRecoveryRows(sceneThread).length,1);
const sceneRaw=JSON.stringify({current:'书已合上，两人坐着',resolved:['已经合上书'],pending:['安静休息'],events:{open:[],change:[]},evidence:'他合上书，安静地坐着。'});
nextResponse=JSON.stringify({current:'他离开了',resolved:[],pending:[],events:{open:[],change:[]},evidence:'虚构离开'});
assert.equal(await vm.runInContext('beOfflineRecoverScene(db.cards[0],db.masks[0])',context),false);
assert.ok(db.masks[0].offlineThreads.r1.sceneStateError);
assert.equal(db.masks[0].offlineThreads.r1.messages.at(-1).sceneState,undefined);
nextResponse=sceneRaw;
assert.equal(await vm.runInContext('beOfflineRecoverScene(db.cards[0],db.masks[0])',context),true);
sceneThread=db.masks[0].offlineThreads.r1;
assert.deepEqual(sceneThread.messages.map(r=>r.content),beforeScene);
assert.equal(sceneThread.messages.at(-1).sceneState.current,'书已合上，两人坐着');
assert.equal(sceneThread.sceneStateError,'');
assert.equal(db.cognitiveHub,null);
const callsAfterScene=prompts.length;
assert.equal(await vm.runInContext('beOfflineRecoverScene(db.cards[0],db.masks[0])',context),true);
assert.equal(prompts.length,callsAfterScene);
nextResponse=scene('他继续坐着。',{current:'两人仍在休息'});
await vm.runInContext('beOfflineGenerate("继续休息")',context);
assert.match(prompts.at(-1)[0].content,/已经合上书/);
console.log('PASS: independent scene recovery, evidence validation, no prose or cognitive mutation, next chapter continuity');
context.longThread={range:{min:800,max:1500},messages:Array.from({length:24},(_,i)=>[{role:'user',id:'u'+i,content:'第'+i+'轮'},{role:'assistant',id:'a'+i,content:'他继续看书。'.repeat(450)+(i===0?'把蓝色陶瓷钥匙放到窗台。':'')+'他合上书。'.repeat(100)}]).flat().concat({role:'user',id:'last',content:'蓝色陶瓷钥匙在哪里？'}),sceneEnds:[],summaries:[],remembered:[]};
const adaptivePrompt=vm.runInContext('beOfflineBuildPrompt(db.cards[0],db.masks[0],longThread)',context);
assert.match(adaptivePrompt[0].content,/把蓝色陶瓷钥匙放到窗台/);
assert.ok(!adaptivePrompt.slice(1).some(r=>r.content.includes('把蓝色陶瓷钥匙放到窗台')));
assert.equal(adaptivePrompt.at(-1).content,'蓝色陶瓷钥匙在哪里？');
assert.equal(adaptivePrompt.slice(1).reduce((n,r)=>n+r.content.length,0)<=20000,true);
console.log('PASS: actual long-form prompt uses same history cutoff as author-side recall');

const badReport='由于安全规范的限制，我无法直接处理这些内容，也不能为您进行总结。';
const retryRows=Array.from({length:12},(_,i)=>[{role:'user',id:'retry-u'+i,content:'读书'+i},{role:'assistant',id:'retry-a'+i,content:'一同读书。',time:new Date(2026,0,i+1).toISOString()}]).flat();
db.masks[0].offlineThreads.r1={range:{min:800,max:1500},messages:retryRows,sceneEnds:[],summaries:[{sourceIds:['offline:retry-a0','offline:retry-a1'],text:'一同开始读书。'},{sourceIds:Array.from({length:10},(_,i)=>'offline:retry-a'+(i+2)),text:badReport}]};
context.window.__beDesktop=desktop;
assert.equal(vm.runInContext('beOfflineTarget().thread.summaries.length',context),1);
nextResponse=badReport;
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],true)',context),false);
let retryThread=db.masks[0].offlineThreads.r1;
assert.equal(retryThread.summaries.length,1);
assert.equal(retryThread.summaryAutoPaused,true);
assert.equal(api.offlineSummaryRepairProgress(retryThread).retry,10);
assert.deepEqual(retryThread.messages,retryRows);
assert.doesNotMatch(JSON.stringify(retryThread),/由于安全规范/);
assert.equal(JSON.parse(prompts.at(-1)[1].content).待整理的剩余轮次.length,10);
assert.doesNotMatch(JSON.stringify(prompts.at(-1)[1].content),/无法直接处理/);
const beforeRetry=prompts.length;
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],false)',context),false);
assert.equal(prompts.length,beforeRetry);
nextResponse=JSON.stringify({status:'ok',summary:'接下来十轮一起读书，后来休息。'});
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],true)',context),true);
retryThread=db.masks[0].offlineThreads.r1;
assert.equal(retryThread.summaries.length,2);
assert.equal(retryThread.summaryAutoPaused,false);
assert.equal(retryThread.summaryError,'');
assert.equal(api.offlineSummaryRepairProgress(retryThread).retry,0);
assert.equal(api.offlineSummaryProgress(retryThread).pending,0);
assert.deepEqual(retryThread.messages,retryRows);
console.log('PASS: legacy rejected summary is removed, original 10-round batch retried, failed retry stays pending, successful replacement');
const editExpected=retryThread.summaries[1],unchangedHub=db.cognitiveHub;
context.summaryExpected=editExpected;
assert.equal(await vm.runInContext('beOfflineChangeSummary(db.cards[0],db.masks[0],summaryExpected,"edit","手动修订为一起阅读。")',context),true);
let editThread=db.masks[0].offlineThreads.r1;
assert.equal(editThread.summaries[1].text,'手动修订为一起阅读。');
assert.deepEqual(editThread.summaries[1].sourceIds,editExpected.sourceIds);
assert.equal(editThread.summaries[1].userEdited,true);assert.deepEqual(editThread.messages,retryRows);
assert.equal(db.cognitiveHub,unchangedHub);
await assert.rejects(vm.runInContext('beOfflineChangeSummary(db.cards[0],db.masks[0],summaryExpected,"delete")',context),/已变化/);
context.summaryExpected=editThread.summaries[1];
assert.equal(await vm.runInContext('beOfflineChangeSummary(db.cards[0],db.masks[0],summaryExpected,"delete")',context),true);
editThread=db.masks[0].offlineThreads.r1;
assert.equal(editThread.summaries.length,1);assert.deepEqual(editThread.messages,retryRows);
assert.equal(db.cognitiveHub,unchangedHub);
assert.equal(api.offlineSummaryProgress(editThread).manualPending,10);
assert.equal(api.offlineSummaryBatch(editThread,{includeDeleted:false}),null);
assert.equal(api.offlineSummaryBatch(editThread).length,10);
assert.match(html,/data-summary-edit/);assert.match(html,/data-summary-delete/);
nextResponse=JSON.stringify({status:'ok',summary:'重新整理后的十轮经历。'});
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],true)',context),true);
assert.equal(api.offlineSummaryProgress(db.masks[0].offlineThreads.r1).manualPending,0);
console.log('PASS: summary edit/delete persistence, stale edit protection, explicit re-summary only');

db.cognitiveHub=core.enable(null,scope,true);
const prefixRows=Array.from({length:3},(_,i)=>[{role:'user',id:'prefix-u'+i,content:'一起看兰花',time:new Date(2026,11,1,0,i).toISOString()},{role:'assistant',id:'prefix-a'+i,content:secondBody,time:new Date(2026,11,1,0,i).toISOString(),cognitionTracked:true,cognitionPerceptions:[{source:'input',kind:'heard',quote:'一起看兰花'}]}]).flat();
db.masks[0].offlineThreads.r1={range:{min:800,max:1500},messages:prefixRows};
const fresh={perceptions:[{source:'body',kind:'self',quote:secondBody}],cognition:{...cognition,appraisalEvidence:'N1'}};
recoveryResponses=[JSON.stringify({...fresh,cognition:{...fresh.cognition,appraisalEvidence:'完全不存在'}}),JSON.stringify(fresh),Error('第二篇测试失败')];
const prefixPromptStart=prompts.length;
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0])',context),false);
assert.equal(prompts.length-prefixPromptStart,3);
assert.match(prompts[prefixPromptStart+1][0].content,/上次引用未通过校验/);
assert.deepEqual(core.view(db.cognitiveHub,scope).history.filter(r=>!r.invalidated&&r.offlineChapterId).map(r=>r.offlineChapterId),['prefix-a0']);
assert.equal(vm.runInContext('beOfflineCognitionPending(db.cards[0],db.masks[0]).length',context),2);
assert.match(db.masks[0].offlineThreads.r1.cognitionError,/第 2 \/ 3 项.*已保存前 1 项/);
assert.deepEqual(db.masks[0].offlineThreads.r1.messages.map(r=>r.content),prefixRows.map(r=>r.content));
recoveryResponses=[JSON.stringify(fresh),JSON.stringify(fresh)];
assert.equal(await vm.runInContext('beOfflineRecoverCognition(db.cards[0],db.masks[0])',context),true);
assert.deepEqual(core.view(db.cognitiveHub,scope).history.filter(r=>!r.invalidated&&r.offlineChapterId).map(r=>r.offlineChapterId),['prefix-a0','prefix-a1','prefix-a2']);
assert.equal(vm.runInContext('beOfflineCognitionPending(db.cards[0],db.masks[0]).length',context),0);
assert.equal(db.masks[0].offlineThreads.r1.cognitionError,'');
console.log('PASS: citation correction and safe chronological checkpoint, resume without duplicate cognition');

// Old plot-only summaries can be migrated without rewriting the story, repairing
// cognition, or admitting private author-only narration into online chat.
const oldMemoryRows=Array.from({length:10},(_,i)=>[{role:'user',id:'mem-u'+i,content:'一起出门',time:new Date(2026,10,1,i).toISOString()},{role:'assistant',id:'mem-a'+i,content:i===0?'他买了桂花糕。她心里想着不再见面。':i===9?'他挥手道别。':'他在路边等车。',time:new Date(2026,10,1,i).toISOString()}]).flat();
const oldMemorySummary={sourceIds:Array.from({length:10},(_,i)=>'offline:mem-a'+i),text:'一起出门；她心里想着不再见面。',endTime:oldMemoryRows.at(-1).time};
db.masks[0].offlineThreads.r1={range:{min:800,max:1500},messages:oldMemoryRows,summaries:[oldMemorySummary],sceneEnds:[{id:'mem-end',endIndex:20}]};
const oldMemoryHub=db.cognitiveHub;
assert.match(readOnline(),/此前的见面没有明确结束依据/);
assert.match(readOnline(),/不能由此断定此刻正在同一个房间/);
assert.doesNotMatch(readOnline(),/桂花糕|心里想着不再见面/);
nextResponse=JSON.stringify({status:'ok',sharedEvents:[{text:'一起出门时买了桂花糕，后来挥手道别。',sourceIds:['offline:mem-a0','offline:mem-a9']}],sharedEvidence:[{id:'offline:mem-a0',perceptions:[{source:'body',kind:'self',quote:'他买了桂花糕。'},{source:'body',kind:'seen',quote:'她心里想着不再见面。'}]},{id:'offline:mem-a9',perceptions:[{source:'body',kind:'self',quote:'他挥手道别。'}]}]});
assert.equal(await vm.runInContext('beOfflineRepairSharedMemory(db.cards[0],db.masks[0])',context),true);
const migrated=db.masks[0].offlineThreads.r1;
assert.equal(migrated.summaries[0].text,oldMemorySummary.text);
assert.equal(db.cognitiveHub,oldMemoryHub);
assert.deepEqual(migrated.messages,oldMemoryRows);
assert.equal(api.offlineSharedRepairBatches(migrated).length,0);
assert.match(api.offlineOnlineMemory(migrated,'桂花糕'),/已总结的共同记忆/);
assert.match(api.offlineOnlineMemory(migrated,'桂花糕'),/一起出门时买了桂花糕，后来挥手道别/);
assert.equal(api.offlineSharedRepairBatches({...migrated,summaries:migrated.summaries.map(({sharedEvents,...r})=>r)}).length,1);
assert.match(readOnline('桂花糕'),/桂花糕/);
assert.match(readOnline('挥手道别'),/挥手道别/);
assert.doesNotMatch(readOnline('桂花糕'),/不再见面/);
assert.equal(api.offlineOnlineMemory(migrated,'桂花糕',Date.parse('2026-10-01')),'');
assert.equal(api.offlineOnlineMemory(api.clearOfflineHistory(migrated,false),'桂花糕'),'');
assert.match(api.offlineOnlineMemory(api.clearOfflineHistory(migrated,true),'桂花糕'),/桂花糕/);
assert.match(html,/补整线上记忆（保留总结）/);
console.log('PASS: legacy summary evidence migration, online recall on relevant queries, cutoff, no cognition mutation or private narration');
// New summary responses save shared evidence in the same request.
db.masks[0].offlineThreads.r1={range:{min:800,max:1500},messages:oldMemoryRows,sceneEnds:[{id:'mem-end',endIndex:20}]};
nextResponse=JSON.stringify({status:'ok',summary:'一同出门后道别。',sharedEvents:[{text:'出门时买了桂花糕。',sourceIds:['offline:mem-a0']}],sharedEvidence:[{id:'offline:mem-a0',perceptions:[{source:'body',kind:'self',quote:'他买了桂花糕。'}]}]});
const newSummaryCalls=prompts.length;
assert.equal(await vm.runInContext('beOfflineSummarize(db.cards[0],db.masks[0],true)',context),true);
assert.equal(prompts.length,newSummaryCalls+1);
assert.equal(db.masks[0].offlineThreads.r1.summaries[0].sharedEvidence.length,1);
assert.match(readOnline('桂花糕'),/桂花糕/);
console.log('PASS: new summary automatically supplies online recall without a second model call');

// Production prompt bridge: events in an ongoing meeting reach chat without
// waiting for the summary threshold, and flow back on the next visit.
await vm.runInContext('beOfflineClearHistory(db.cards[0],db.masks[0],false)',context);
for(let i=0;i<4;i++){
 const quote='他收好第'+i+'张明信片。';
 nextResponse=scene(quote,{current:'整理明信片',perceptions:[{source:'body',kind:'self',quote}],sharedEvent:{text:'第'+i+'张明信片已经收好。',quotes:[quote]},cognition:{appraisal:'',appraisalEvidence:'',emotion_delta:[],motivation_delta:[],event_update:{importance:20,closed:true}}});
 const count=prompts.length;
 await vm.runInContext('beOfflineGenerate("继续整理")',context);
 assert.equal(prompts.length,count+1);
}
assert.equal(db.masks[0].offlineThreads.r1.summaries.length,0);
const generic=vm.runInContext('beOnlineExperienceContext(db.cards[0],db.masks[0],"早安",new Date())',context);
for(let i=0;i<4;i++)assert.match(generic,new RegExp('第'+i+'张明信片已经收好'));
const timeline=vm.runInContext('beSharedExperienceTimeline(db.cards[0],db.masks[0])',context);
assert.equal(timeline.filter(r=>r.source==='offline').length,4);
assert.ok(timeline.every((r,i)=>i===0||Date.parse(timeline[i-1].time)<=Date.parse(r.time)));
console.log('PASS: real bridge injects four unsummarized events with one request per chapter');

// Ending a chapter, even with no long-term summary, must not create a physical
// departure. A later explicit online statement is included as newer evidence.
{
 const q='两人在巴黎公寓的客厅里坐着。',t='2026-12-05T10:00:00Z';
 db.masks[0].offlineThreads.r1={messages:[{role:'user',id:'loc-u',content:'我来巴黎找你',time:t},{role:'assistant',id:'loc-a',content:q,time:t,sceneState:{current:'两人在巴黎公寓客厅',perceptions:[{source:'body',kind:'seen',quote:q}],presence:{status:'together',roleLocation:'巴黎公寓',otherLocation:'巴黎公寓',quotes:[q]}}}]};
 const before=readOnline();
 db.masks[0].offlineThreads.r1=api.offlineCloseScene(db.masks[0].offlineThreads.r1,'loc-end','2026-12-05T11:00:00Z');
 assert.equal(readOnline(),before);
 assert.match(readOnline(),/最后确认在同一现场/);
 assert.match(readOnline(),/巴黎公寓/);
 const later=vm.runInContext('beOnlineExperienceContext(db.cards[0],db.masks[0],"晚上好",new Date(),[],[],[{role:"user",content:"我已经回国了",time:"2026-12-06T12:00:00Z"}])',context);
 assert.match(later,/我已经回国了/);
 const next=vm.runInContext('beOfflineBuildPrompt(db.cards[0],db.masks[0],{...db.masks[0].offlineThreads.r1,messages:[...db.masks[0].offlineThreads.r1.messages,{role:"user",id:"loc-u2",content:"我坐在他旁边",time:"2026-12-05T11:01:00Z"}]})',context);
 assert.match(next[0].content,/篇章已归档，不等于双方已经分别/);
 assert.match(next[0].content,/巴黎公寓/);
}
console.log('PASS: real prompt bridge retains co-presence after ending and reads subsequent real location evidence');

// Existing chapters without metadata still establish a visit. A successful
// save serializes the independent state even if summary/cognition is pending.
{
 const t='2026-12-05T10:00:00Z';
 await vm.runInContext('beOfflineSave(db.cards[0],db.masks[0],{messages:[{id:"old-u",role:"user",content:"我去找他",time:"'+t+'"},{id:"old-a",role:"assistant",content:"他接过行李。",time:"'+t+'"}],summaryError:"失败",cognitionError:"失败"})',context);
 assert.equal(db.masks[0].offlineThreads.r1.presenceState.visit,'ongoing');
 const archived=api.offlineCloseScene(db.masks[0].offlineThreads.r1,'archive','2026-12-05T11:00:00Z');
 db.masks[0].offlineThreads.r1=archived;
 const visit=vm.runInContext('beCurrentVisitState(db.cards[0],db.masks[0],[{role:"assistant",content:"你那边已经很晚了",time:"2026-12-05T12:00:00Z"}],new Date())',context);
 assert.equal(visit.visit,'ongoing');
 assert.equal(visit.room,'unknown');
 assert.match(readOnline(),/不自行假定已经分别或异地/);
 assert.match(readOnline(),/若当前具体所在位置未知，保持未知/);
 assert.match(html,/locationPriority=hasOffline\?\[window\.__beOffline\.offlinePresenceInstruction\(visitState,sentAt\.getTime\(\)\)/);
}

// The real online/offline helpers read the same complete source snapshot,
// even after an online turn is removed from the normal recent-history window.
{
 const t=i=>'2026-12-10T10:0'+i+':00Z';
 const q='他收到了那张车票。';
 db.masks[0].offlineThreads.r1={messages:[{role:'user',id:'tl-u',content:'我来啦',time:t(2)},{role:'assistant',id:'tl-a',content:q,time:t(3),sceneState:{current:'收车票',perceptions:[{source:'body',kind:'self',quote:q}]}}]};
 fullOnline=[{role:'user',id:'tl-old-u',content:'我们约好看演出',time:t(0)},{role:'assistant',id:'tl-old-a',content:'我带演出票。',time:t(1)},{role:'assistant',id:'tl-new-a',content:'别忘了外套。',time:t(4)}];
 online=[fullOnline.at(-1)];
 const snapshot=vm.runInContext('beExperienceSnapshot(db.cards[0],db.masks[0])',context);
 assert.deepEqual(Array.from(snapshot.rows,r=>r.id),['online:tl-old-a','offline:tl-a','online:tl-new-a']);
 const on=vm.runInContext('beOnlineExperienceContext(db.cards[0],db.masks[0],"演出",new Date(),[{role:"assistant",content:"别忘了外套。"}])',context);
 assert.match(on,/统一经历时间线/);assert.match(on,/我带演出票/);assert.match(on,/他收到了那张车票/);
 assert.doesNotMatch(on,/别忘了外套/);
 const off=vm.runInContext('beOfflineBuildPrompt(db.cards[0],db.masks[0],db.masks[0].offlineThreads.r1)',context)[0].content;
 assert.match(off,/统一经历时间线/);assert.match(off,/我带演出票/);assert.match(off,/别忘了外套/);
 const reroll=vm.runInContext('beOnlineExperienceContext(db.cards[0],db.masks[0],"演出",new Date("2026-12-10T10:03:30Z"))',context);
 assert.doesNotMatch(reroll,/别忘了外套/);
 fullOnline=null;online=[];
}
console.log('PASS: V312 both actual prompt paths use full chronological source ledger');
