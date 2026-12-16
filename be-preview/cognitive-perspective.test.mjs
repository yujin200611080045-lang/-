import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as core,StateStore,reflectionMessages,replayMessages} from './cognitive-core.mjs';
import {initializationMessages} from './cognitive-initialization.mjs';
import {roleFoundationMessages} from './cognitive-ownership.mjs';
import {behaviorMessages} from './cognitive-behavior.mjs';
import {offlinePrompt,offlineSummaryMessages,offlineSharedRepairMessages,offlineRecoveryMessages} from './phone-offline.mjs';

const scope={roleId:'r',maskId:'m',branchId:'b'};
const date='2026-01-01T00:00:00Z';
test('every cognitive model route uses the role perspective without rewriting source material',()=>{
 const hub=core.enable(null,scope,true);
 const prepared=core.prepare(hub,scope,'我喜欢雨天',date,0);
 const prior={events:[],prior:{},requiredBehaviorIds:[]};
 const chapter={id:'a',content:'她说，我喜欢雨天。',time:date,role:'assistant'};
 const inputs=[{id:'u',content:'我喜欢雨天',time:date,role:'user'}];
 const rows=[{id:'a',chapter,inputs}];
 const routes=[
  prepared.instruction,
  initializationMessages([{id:'p',type:'角色原始设定',text:'他喜欢画画'}],date)[0].content,
  roleFoundationMessages('他喜欢画画')[0].content,
  replayMessages(prepared.context,[], '旧心声')[0].content,
  behaviorMessages(prepared.context,'我喜欢雨天')[0].content,
  behaviorMessages(prepared.context,'我喜欢雨天',[],{advisoryOnly:true})[0].content,
  reflectionMessages(prior)[0].content,
  reflectionMessages({...prior,reviewOnly:true})[0].content,
  reflectionMessages({...prior,otherOnly:true})[0].content,
  offlineSummaryMessages(rows)[0].content,
  offlineSharedRepairMessages(rows,{})[0].content,
  offlineRecoveryMessages(prepared.context,chapter,inputs)[0].content,
  offlinePrompt({messages:inputs,cognition:prepared.context,commitCognition:true})[0].content,
 ];
 for(const prompt of routes){
  assert.match(prompt,/角色本人的第一人称/);
  assert.match(prompt,/引文、quote、原文证据、证据ID、数值、枚举、标签/);
  assert.match(prompt,/不能把玩家自述当作我的经历/);
 }
 assert.ok(offlinePrompt({messages:inputs,commitCognition:false})[0].content.includes('sharedEvent.text 用角色自己的第一人称'));
 assert.ok(offlineSummaryMessages(rows)[0].content.includes('作者层剧情摘要'));
 assert.equal(JSON.parse(offlineSummaryMessages(rows)[1].content).待整理的剩余轮次[0].player,'我喜欢雨天');
});
test('first-person reflection is persisted as authored, remains attributable, and is recalled',()=>{
 let hub=core.enable(null,scope,true);
 const observed=[{actor:'mask',text:'我喜欢雨天',messageId:'u'},{actor:'role',text:'我记住了',messageId:'a'}];
 const context=core.prepare(hub,scope,'我喜欢雨天',date,0).context;
 hub=core.commit(hub,scope,{id:'e',source:'chat',time:date,chatIndex:0,replyId:'a',messageIds:['u','a'],observed,audit:{parse:'ok',context}},
  {appraisal:'我得知了她喜欢雨天',event_update:{importance:70,closed:true}});
 const plan=core.reflectionPlan(hub,scope,true);
 const memory='我记得她告诉我她喜欢雨天。';
 const insight='我可以记住她的具体喜好，不必猜测。';
 hub=core.commitReflection(hub,scope,plan,{id:'r1',time:'2026-01-01T00:01:00Z',raw:JSON.stringify({summary:'我了解了她的一个喜好。',belief_ops:[],memory_candidate:{text:memory,basis:'我听见她明确这样说',sourceIds:['e']},self_review:{assessment:'learning',insight,nextAction:'我会结合她的自述理解她',sourceIds:['e']},relationship_delta:[],mood_delta:[],behavior_feedback:[{sourceEventId:'e',assessment:'unclear',quote:'我记住了',observation:'我表示记住了她的喜好',strategyAssessment:'unclear',userQuote:'我喜欢雨天',strategyReason:'我没有足够证据评价结果'}]})});
 const branch=StateStore.read(hub,scope);
 assert.equal(branch.state.memory[0].text,memory);
 assert.equal(branch.state.selfReviews[0].insight,insight);
 assert.equal(branch.events.find(e=>e.id==='e').observed[0].text,'我喜欢雨天');
 assert.equal(branch.events.find(e=>e.id==='e').observed[0].actor,'mask');
 assert.ok(core.prepare(hub,scope,'雨天','2026-01-01T00:02:00Z',1).context.memory.some(r=>r.text===memory));
});
