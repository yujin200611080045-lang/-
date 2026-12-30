import {test} from 'node:test';
import assert from 'node:assert/strict';
import {referenceChatHistory,CognitiveCore} from './cognitive-core.mjs';
const messages=[{role:'user',content:'今天呢'},{role:'assistant',content:'今天打算去练琴🥺'}];
const row={replyId:'r1',user:messages[0].content,role:messages[1].content,pastInnerVoice:'在犹豫',pastUnspokenWords:'有点累'};
const ctx={recentSituations:[row],recentSubjectiveExperiences:[{replyId:'r1',received:row.user,sent:row.role,pastInnerVoice:row.pastInnerVoice}]};
test('reference both recent projections without mutating the stored source',()=>{
 const before=JSON.stringify(ctx);
 const out=referenceChatHistory(ctx,messages);
 assert.equal(JSON.stringify(ctx),before);
 for(const [x] of Object.values(out)){
  assert.match(x.chatRef,/倒数第1条/);
  assert.equal(x.pastInnerVoice,row.pastInnerVoice);
  assert.ok(!JSON.stringify(x).includes(row.role));
 }
 assert.equal(out.recentSituations[0].pastUnspokenWords,row.pastUnspokenWords);
});
test('keep missing, ambiguous, modified, silent and offline evidence',()=>{
 for(const history of [[],messages.slice(1),messages.concat(messages),[messages[0],{role:'assistant',content:row.role+'!'}]])
  assert.deepEqual(referenceChatHistory(ctx,history),ctx);
 for(const variant of [{source:'offline'},{silent:true},{replyId:null}]){
  const source={recentSituations:[{...row,...variant}]};
  assert.deepEqual(referenceChatHistory(source,messages),source);
 }
});
test('live N2 keeps the two JSON protocol and reduces repeated state',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'};
 const prepared=CognitiveCore.prepare(CognitiveCore.enable(null,scope,true),scope,'你好',new Date().toISOString(),0,{liveReply:true});
 if(!prepared)throw Error('missing context');
 prepared.context.recentSituations=[row];
 const out=CognitiveCore.replyPrompt(prepared,{baseVariant:'N2-cn-v1'},messages);
 assert.ok(!out.stateBlock.includes(row.role));
 assert.match(out.stateBlock,/chatRef/);
 for(const key of ['event_update.importance','life_update','shareFeedback','relationship_confirmation','experience_candidates','explicit_signals','<be_cognitive_v1>'])assert.ok(out.protocolBlock.includes(key),key);
 assert.ok(!out.protocolBlock.includes('对方表现出对雨天的负面偏好'));
});
