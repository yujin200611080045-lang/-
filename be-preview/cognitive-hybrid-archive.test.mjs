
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
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 for(const [start,end] of [['async function beCognitiveChat(','function beFormalReplyPayload('],['async function beEnsureChatVoice(','function chatVoiceInstructions('],['async function beRecoverFastCognition(','function beCommitCognitiveChat(']]){
  assert.doesNotMatch(html.slice(html.indexOf(start),html.indexOf(end)),/await request\(/);
 }
 assert.match(html,/generateSingleChatReply/);assert.match(html,/memory-summary':'cognitive-reflection/);
});
