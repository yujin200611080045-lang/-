import assert from 'node:assert/strict';
import {CognitiveCore as core,StateStore,reflectionMessages} from './cognitive-core.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'};
let hub=core.enable(null,scope,true);
for(let i=0;i<10;i++){
 const time=new Date(Date.UTC(2026,0,1,0,i)).toISOString();
 const context=core.prepare(hub,scope,'交流',time,i).context;
 hub=core.commit(hub,scope,{id:'e'+i,source:'chat',time,chatIndex:i,replyId:'a'+i,messageIds:['u'+i,'a'+i],observed:[{actor:'mask',text:'我愿意和你聊聊',messageId:'u'+i}],audit:{parse:'ok',context}},{appraisal:'她主动回应',explicit_signals:[{kind:'preference',quote:'我愿意和你聊聊'},{kind:'relationship',quote:'虚构文字'}],event_update:{importance:70}});
}
const plan=core.reflectionPlan(hub,scope);assert.equal(plan.sourceEventIds.length,10);
assert.equal(reflectionMessages(plan).length,2);
const raw=JSON.stringify({summary:'一次持续交流',self_review:{assessment:'learning',insight:'我可以先询问而不是猜测',nextAction:'先询问对方意愿',sourceIds:['e1']},memory_candidate:{text:'对方持续回应交流',basis:'一次对话',sourceIds:['e1','e2']},belief_ops:[{action:'create',scope:'person',text:'她有时愿意交流',basis:'积极回应',confidence:60,sourceIds:['e1']},{action:'create',scope:'self',text:'无根据',basis:'错误引用',sourceIds:['fake']}]});
hub=core.commitReflection(hub,scope,plan,{id:'reflection',time:'2026-01-01T01:00:00Z',raw});
let b=StateStore.read(hub,scope);assert.equal(b.state.beliefs.length,1);assert.equal(b.state.explicitSignals.length,10);assert.equal(b.state.selfReviews.length,1);assert.equal(b.state.selfReviews[0].sourceIds[0],'e1');assert.equal(b.state.memory.length,1);assert.deepEqual(b.state.beliefs[0].evidence[0].sourceIds,['e1']);assert.equal(core.reflectionPlan(hub,scope,true),null);assert.equal(core.commitReflection(hub,scope,plan,{id:'dup',time:new Date().toISOString(),raw}),hub);
const next=core.prepare(hub,scope,'交流',new Date().toISOString(),11);assert.equal(next.context.beliefs.length,1);assert.equal(next.context.selfReviews.length,1);assert.equal(next.context.explicitSignals.length,6);assert.ok(next.instruction.includes('尊重边界'));
assert.equal(StateStore.read(hub,{...scope,branchId:'another'}).state.beliefs.length,0);
hub=core.rewind(hub,scope,4);b=StateStore.read(hub,scope);assert.equal(b.state.beliefs.length,0);assert.equal(b.state.selfReviews.length,0);assert.equal(b.state.explicitSignals.length,4);assert.equal(b.state.memory.length,0);assert.equal(b.history.find(x=>x.reflection).needsRecompute,false);
console.log('PASS: aggregation, source validation, learning, duplicate prevention, recall, branch isolation, rewind');
