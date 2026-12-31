import {readPhoneSource} from './phone-core-source-fixture.mjs';

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CognitiveCore as C} from './cognitive-core.mjs';
import {memoryRanges,hybridHistory,archivePlan,parseEpisodeArchive} from './memory-summary.mjs';
import {generateSingleChatReply} from './chat-repeat-guard.mjs';
const rows=Array.from({length:540},(_,i)=>[{id:'u'+i,role:'user',content:i===0?'宇宙土豆警长':('普通日常 '+i)},{id:'a'+i,role:'assistant',content:i===0?'哈哈土豆警长出动':'今天好啊 '+i}]).flat();
const modelHistory=rows=>rows.map(({role,content})=>({role,content}));
test('historical joke is retrievable beyond 500 rounds, even without summary',()=>{
 const w=memoryRanges(rows,[],500),r=hybridHistory(w,'宇宙土豆警长',C.contextBudget('宇宙土豆警长'),C,modelHistory,'a');
 assert.ok(r.older.some(x=>x.start===0&&x.messages[0].content==='宇宙土豆警长'));
 assert.ok(r.recent.length<=1000);assert.ok(r.recentStart>=w.cutoff);
 assert.ok(r.recent.at(-1).content.includes('539'));
});
test('archive is source-backed, contiguous and leaves recent original records intact',()=>{
 const w=memoryRanges(rows,[],500),plan=archivePlan(w,w.cutoff);
 assert.ok(plan);assert.equal(plan.start,0);assert.equal(plan.end,40);
 const valid={memory_archive:[{start:0,end:2,text:'我和对方玩土豆警长的梗。',whyRemembered:'很逗'},{start:2,end:40,text:'之后聊日常。'}]};
 const entries=parseEpisodeArchive(valid,plan);assert.deepEqual(entries[0].sourceIds,['u0','a0']);assert.equal(entries[0].whyRemembered,'很逗');
 assert.throws(()=>parseEpisodeArchive({memory_archive:[{start:1,end:40,text:'漏了'}]},plan));
 assert.throws(()=>parseEpisodeArchive({memory_archive:[{start:0,end:2,text:'遗漏了'}]},plan));
 assert.equal(rows[0].content,'宇宙土豆警长');
 const next=archivePlan(memoryRanges(rows,entries,500),w.cutoff);assert.equal(next.start,40);
 const recall=hybridHistory(memoryRanges(rows,entries,500),'宇宙土豆警长',C.contextBudget('宇宙土豆警长'),C,modelHistory,'a');
 assert.ok(recall.older.some(r=>r.start===0));assert.ok(!recall.summaries.some(r=>r.start===0));
});
test('duplicate and missing cognition do not produce another chat API request',async()=>{
 let calls=0;const content='这是一条重复的历史角色回复，内容足够长，应该触发重复检测而不是额外请求。',metrics={};
 const result=await generateSingleChatReply({history:[{role:'assistant',content}],latest:'继续',metrics,generate:async()=>{calls++;return {reply:content}}});
 assert.equal(calls,1);assert.equal(result.reply,content);assert.equal(metrics.repeatGuard.status,'detected-no-retry');
 const html=readPhoneSource();
 for(const [start,end] of [['async function beCognitiveChat(','function beFormalReplyPayload('],['async function beEnsureChatVoice(','function chatVoiceInstructions('],['async function beRecoverFastCognition(','function beCommitCognitiveChat(']]){
  assert.doesNotMatch(html.slice(html.indexOf(start),html.indexOf(end)),/await request\(/);
 }
 assert.match(html,/generateSingleChatReply/);assert.match(html,/memory-summary':'cognitive-reflection/);
});


import vm from 'node:vm';
import * as M from './memory-summary.mjs';
const reflectionSource=()=>{const html=readPhoneSource();return html.slice(html.indexOf('const beReflectionRetries='),html.indexOf('let beReflectionStatusCache'))+html.slice(html.indexOf('async function beReflectCognition('),html.indexOf('// Fair and bounded discovery'))};
function jointFixture({omitCoverage=false,badMemory=false,badReflection=false,badSave=false,chatDuring=false,chatBefore=false,editSource=false}={}){
 const c={id:'r',prompt:'角色'},m={id:'m',prompt:''},key=JSON.stringify(['r','m']),scope={roleId:'r',maskId:'m',branchId:key};
 const branchKey=JSON.stringify(['r','m',key]);
 const event={id:'e',source:'chat'};
 const initialBranch={enabled:true,version:0,events:[event],history:[{eventId:'e',version:0}],settings:{}};
 const db={cards:[c],masks:[m],memorySummaries:{},cognitiveHub:{branches:{[branchKey]:initialBranch},version:0}};
 let calls=0,saves=0;
 const core={...C,reflectionPlan:hub=>hub.version===0?{sourceEventIds:['e'],version:0}:null,commitReflection:(hub,scope,plan,{raw})=>{if(!JSON.parse(raw).summary)throw Error('反思格式无效');return {...hub,version:1}}};
 const localRows=rows.map(r=>({...r}));
 const box={db,window:{__beCognitive:{CognitiveCore:core,reflectionMessages:()=>[{role:'system',content:'反思 JSON'}]},__beMemorySummary:M,__beModelTasks:{wake(){}}},experimentBusy:()=>false,beReflectionActive:new Map(),beChatJobs:new Map(),beChatSending:new Set(),beOfflineSending:null,beReflectionLastAttempt:new Map(),beReflectionBatchLimit:new Map(),beMemorySummaryJobs:new Set(),beReflectionRuntime:new Map(),beReflectionRunning:false,beReflectionManual:false,beCognitiveTarget:()=>({c,m}),beCognitivePreset:()=>({url:'https://example.test',model:'mock'}),memoryWindow:()=>memoryRanges(localRows,db.memorySummaries[key]??[],500),chatMessageModelContent:r=>r.content,chatModelHistory:modelHistory,historyFor:()=>localRows,beCognitiveVoiceGuide:()=>'',beCognitiveExperiment:()=>1,uid:()=> 'id',beLogCognitiveFailure:async()=>{},beChatMutation:fn=>fn(),save:async()=>{saves++;if(badSave)throw Error('storage')},request:async(p,messages,kind,n,meta,opts)=>{
  calls++;opts.beforeStart();opts.metrics.apiCalls=1;
  const input=JSON.parse(messages.at(-1).content),[start,end]=input.范围;
  assert.equal(messages.filter(r=>r.role==='system').length,1);
  if(chatDuring){box.beChatJobs.set(key,{});db.cognitiveHub={...db.cognitiveHub,version:2,branches:{[branchKey]:{...initialBranch,version:2}}};localRows.push({id:'new-user',role:'user',content:'新消息'})}
  if(editSource)localRows[0].content='已修改原文';
  return JSON.stringify({...(!badReflection?{summary:'成功',reviewed_event_ids:omitCoverage?[]:['e'],memory_candidates:[],social_edges:[]}:{}),memory_archive:[{start:badMemory?start+1:start,end,text:'我记得我们的日常。'}]});
 },console};
 if(chatBefore)box.beChatJobs.set(key,{});
 const run=vm.runInNewContext(reflectionSource()+'\nbeReflectCognition',box);
 return {run:()=>run(scope,true),db,key,get calls(){return calls},get saves(){return saves}};
}
test('joint archive invokes one API, commits both or only independently valid side',async()=>{
 const both=jointFixture();await both.run();assert.equal(both.calls,1);assert.equal(both.saves,1);assert.equal(both.db.cognitiveHub.version,1);assert.ok(both.db.memorySummaries[both.key].length);
 const memoryFailed=jointFixture({badMemory:true});await assert.rejects(memoryFailed.run(),/归档/);assert.equal(memoryFailed.calls,1);assert.equal(memoryFailed.db.cognitiveHub.version,1);assert.equal(memoryFailed.db.memorySummaries[memoryFailed.key],undefined);
 const cogFailed=jointFixture({badReflection:true});await assert.rejects(cogFailed.run(),/认知/);assert.equal(cogFailed.calls,1);assert.equal(cogFailed.db.cognitiveHub.version,0);assert.ok(cogFailed.db.memorySummaries[cogFailed.key].length);
 const quota=jointFixture({badSave:true});await assert.rejects(quota.run(),/storage/);assert.equal(quota.db.cognitiveHub.version,0);assert.equal(quota.db.memorySummaries[quota.key],undefined);
});

test('same-role chat before and during archive does not discard unchanged historical source',async()=>{
 const inFlight=jointFixture({chatDuring:true});await inFlight.run();assert.equal(inFlight.db.cognitiveHub.version,2);assert.ok(inFlight.db.memorySummaries[inFlight.key].length);assert.equal(inFlight.calls,1);
 const before=jointFixture({chatBefore:true});await before.run();assert.equal(before.db.cognitiveHub.version,1); // An active chat alone does not invalidate unchanged evidence.assert.ok(before.db.memorySummaries[before.key].length);
 const edited=jointFixture({editSource:true});await edited.run();assert.equal(edited.db.memorySummaries[edited.key],undefined);assert.equal(edited.db.cognitiveHub.version,1);
});

test('missing event coverage keeps the valid archive without consuming reflection sources',async()=>{
 const fixture=jointFixture({omitCoverage:true});
 await assert.rejects(fixture.run(),/漏处理/);
 assert.equal(fixture.db.cognitiveHub.version,0);
 assert.ok(fixture.db.memorySummaries[fixture.key].length);
});
