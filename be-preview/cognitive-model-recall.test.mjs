import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
const src=html.slice(html.indexOf('// Model-directed, read-only recall.'),html.indexOf('async function beLogCognitiveFailure('));
const make=new Function('window','request','styleLabAppend','beOnlineMemoryTraces','beSetPrivateChatStatus',src+'\nreturn {beParseModelRecall,beModelRecallEvidence,beGuardedChatRequest};');
const {beParseModelRecall,beModelRecallEvidence}=make();
test('query is an independent, bounded instruction, not an ordinary reply',()=>{
 assert.equal(beParseModelRecall('{"cognition_query":"排练停电"}'),'排练停电');
 assert.equal(beParseModelRecall('{"reply":"你好","innerVoice":"想喝茶"}'),null);
 for(const raw of ['{"cognition_query":""}','{"cognition_query":"x","reply":"x"}','{"cognition_query":"x"','{"cognition_query":1}','{"cognition_query":"'+('a'.repeat(161))+'"}'])assert.throws(()=>beParseModelRecall(raw));
});
test('recall does not resend initially available records',()=>{
 assert.deepEqual(beModelRecallEvidence({memory:[{id:'a',text:'old'},{id:'b',text:'new'},{id:'c',text:'old'}]},{memory:[{id:'a',text:'old'}]}),[{id:'b',text:'new'}]);
 assert.deepEqual(beModelRecallEvidence(null,null),[]);
});
async function run(outputs,{enabled=true,repeat=false,empty=false}={}){
 const sent=[],metrics={},queried=[],unpacked=[];
 const window={__beCognitive:{CognitiveCore:{finalizeReplyLayout:m=>m,replyLayoutStats:()=>({})}},__beChatRepeat:{generateSingleChatReply:async({generate})=>{const result=await generate('');return repeat?generate('avoid repetition'):result}}};
 const request=async(p,outgoing,kind,n,t,opts)=>{sent.push(outgoing[0].content);opts.metrics.apiCalls=(opts.metrics.apiCalls??0)+1;opts.metrics.finishReason='stop';if(!outputs.length)throw Error('too many calls');return outputs.shift()};
 const {beGuardedChatRequest}=make(window,request,(m,i)=>[...m,{role:'system',content:i}],new Map(),()=>{});
 const cog={messages:[{role:'system',content:'original'},{role:'user',content:'hi'}],scope:{roleId:'r',maskId:'m',branchId:'scope'},context:{promptAssembly:{}},recall:enabled?q=>{queried.push(q);return empty?[]:[{id:'id',text:'new memory'}]}:null,unpack:r=>{unpacked.push(r);return {reply:r}}};
 let result,error;try{result=await beGuardedChatRequest({model:'test'},cog,1,null,metrics,[],'hi')}catch(e){error=e}
 return {sent,metrics,queried,unpacked,result,error};
}
test('ordinary chat and disabled cognition remain single-request',async()=>{
 const direct=await run(['{"reply":"hi"}']);assert.equal(direct.sent.length,1);assert.equal(direct.queried.length,0);
 const disabled=await run(['{"reply":"hi"}'],{enabled:false});assert.equal(disabled.sent.length,1);assert.ok(!disabled.sent[0].includes('可选认知查询'));
});
test('optional query only sends final reply to unpack; empty retrieval stays empty',async()=>{
 const recall=await run(['{"cognition_query":"concert"}','{"reply":"memory"}']);
 assert.equal(recall.sent.length,2);assert.deepEqual(recall.queried,['concert']);assert.ok(recall.sent[1].includes('new memory'));assert.deepEqual(recall.unpacked,['{"reply":"memory"}']);
 const empty=await run(['{"cognition_query":"concert"}','{"reply":"hi"}'],{empty:true});assert.equal(empty.metrics.modelRecall.status,'empty');assert.ok(empty.sent[1].includes('"memories":[]'));
});
test('retries cannot start another search and reuse retrieved evidence',async()=>{
 const repeated=await run(['{"cognition_query":"concert"}','{"cognition_query":"another"}']);assert.ok(repeated.error);assert.equal(repeated.sent.length,2);assert.equal(repeated.unpacked.length,0);
 const retry=await run(['{"cognition_query":"concert"}','{"reply":"memory"}','{"reply":"other"}'],{repeat:true});assert.equal(retry.sent.length,3);assert.equal(retry.queried.length,1);assert.ok(retry.sent[2].includes('new memory'));
});
