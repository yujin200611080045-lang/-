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
const raw=JSON.stringify({summary:'一次持续交流',self_review:{assessment:'learning',insight:'我可以先询问而不是猜测',nextAction:'先询问对方意愿',sourceIds:['e1']},memory_candidate:{text:'对方持续回应交流',basis:'一次对话',sourceIds:['e1','e2']},other_cognition_ops:[],belief_ops:[{action:'create',scope:'person',text:'她有时愿意交流',basis:'积极回应',confidence:60,sourceIds:['e1'],evidence:[{eventId:'e1',actor:'mask',quote:'我愿意和你聊聊'}]},{action:'create',scope:'self',text:'无根据',basis:'错误引用',sourceIds:['fake']}]});
hub=core.commitReflection(hub,scope,plan,{id:'reflection',time:'2026-01-01T01:00:00Z',raw});
let b=StateStore.read(hub,scope);assert.equal(b.state.beliefs.length,1);assert.equal(b.state.explicitSignals.length,10);assert.equal(b.state.selfReviews.length,1);assert.equal(b.state.selfReviews[0].sourceIds[0],'e1');assert.equal(b.state.memory.length,1);assert.deepEqual(b.state.beliefs[0].evidence[0].sourceIds,['e1']);assert.equal(core.reflectionPlan(hub,scope,true),null);assert.equal(core.commitReflection(hub,scope,plan,{id:'dup',time:new Date().toISOString(),raw}),hub);
const next=core.prepare(hub,scope,'交流',new Date().toISOString(),11);assert.equal(next.context.beliefs.length,1);assert.equal(next.context.selfReviews.length,1);assert.equal(next.context.explicitSignals.length,6);assert.ok(next.instruction.includes('尊重边界'));
assert.equal(StateStore.read(hub,{...scope,branchId:'another'}).state.beliefs.length,0);
hub=core.rewind(hub,scope,4);b=StateStore.read(hub,scope);assert.equal(b.state.beliefs.length,0);assert.equal(b.state.selfReviews.length,0);assert.equal(b.state.explicitSignals.length,4);assert.equal(b.state.memory.length,0);assert.equal(b.history.find(x=>x.reflection).needsRecompute,false);
console.log('PASS: aggregation, source validation, learning, duplicate prevention, recall, branch isolation, rewind');

// Regression for experiment 067: consistent reviews must still reach the next chat,
 // and the slow axes must receive evidence-bound reflection deltas.
const scope2={roleId:'r',maskId:'m',branchId:'slow'};
let h=core.enable(null,scope2,true);
const time='2026-01-01T00:00:00Z';
const initRow=(label,value)=>({text:label,label,value,kind:'subjective',basis:'fixture',evidence:['persona']});
h=core.initialize(h,scope2,{id:'initial',time,sources:[{id:'persona',type:'角色卡初始关系',text:'起始熟悉程度15，好感浓度45，平静心境20'}],raw:JSON.stringify({relationships:[initRow('熟悉程度',15),initRow('好感浓度',45)],mood:[initRow('平静',20)]})});
const ctx=core.prepare(h,scope2,'交流','2026-01-01T00:01:00Z',0).context;
h=core.commit(h,scope2,{id:'observed',source:'chat',time:'2026-01-01T00:01:00Z',chatIndex:0,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:'我叫小雨',messageId:'u'}],audit:{parse:'ok',context:ctx}},{appraisal:'互通姓名',event_update:{importance:60,closed:true}});
const plan2=core.reflectionPlan(h,scope2,true);
assert.deepEqual(plan2.prior.relationshipAxes.map(x=>x.label),['熟悉程度','好感浓度']);
assert.ok(reflectionMessages(plan2)[0].content.includes('relationship_delta'));
h=core.commitReflection(h,scope2,plan2,{id:'review',time:'2026-01-01T00:02:00Z',raw:JSON.stringify({
 summary:'互通姓名',self_review:{assessment:'consistent',insight:'尊重当前关系',nextAction:'维持自然交流',sourceIds:['observed']},other_cognition_ops:[],belief_ops:[],
 relationship_delta:[{label:'熟悉程度',delta:10,reason:'知道姓名',sourceIds:['observed']},{label:'好感浓度',delta:30,reason:'无证据',sourceIds:['fake']},{label:'恋爱身份',delta:30,reason:'不允许的新维度',sourceIds:['observed']}],
 mood_delta:[{label:'平静',delta:3,reason:'稳定交流',sourceIds:['observed']}]
})});
const slow=StateStore.read(h,scope2);
assert.equal(slow.state.relationships.find(x=>x.label==='熟悉程度').value,18.4);
assert.equal(core.prepare(h,scope2,'你好','2026-01-05T00:00:00Z',1).context.relationships.axes.find(x=>x.label==='熟悉程度').value,18.4);
assert.equal(slow.state.relationships.find(x=>x.label==='好感浓度').value,45);
assert.equal(slow.state.relationships.length,2);
assert.ok(slow.state.mood[0].value>20);
assert.deepEqual(slow.events.at(-1).relationship[0].sourceIds,['observed']);
const next2=core.prepare(h,scope2,'你好','2026-01-01T00:03:00Z',1);
assert.equal(next2.context.selfReviews[0].assessment,'consistent');
assert.equal(next2.context.selfReviews[0].nextAction,'维持自然交流');
assert.ok(next2.context.relationships.axes.find(x=>x.label==='熟悉程度').value>15);
assert.equal(core.reflectionPlan(h,scope2,true),null);
h=core.rewind(h,scope2,0);
const reset=StateStore.read(h,scope2).state;
assert.equal(reset.relationships.find(x=>x.label==='熟悉程度').value,15);
assert.equal(reset.mood[0].value,20);
assert.equal(reset.selfReviews.length,0);
console.log('PASS: consistent review recall, evidence-bound slow axes, identity separation, rewind');

// V142 regression: a night-time gap splits pending conversations; the short tail
// must still be reflected after idle, and historical other-person backlog can drain.
const gapScope={roleId:'r',maskId:'m',branchId:'gap'};
let gap=core.enable(null,gapScope,true);
const gapTime=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString();
for(const [i,minute] of [0,1,960,961,962].entries()){
 const time=gapTime(minute),context=core.prepare(gap,gapScope,'我喜欢画画',time,i).context;
 gap=core.commit(gap,gapScope,{id:'gap'+i,source:'chat',time,chatIndex:i,replyId:'g'+i,messageIds:['u'+i,'g'+i],observed:[{actor:'mask',text:'我喜欢画画'},{actor:'role',text:'原来如此'}],audit:{parse:'ok',context}}, {event_update:{importance:60,closed:true}});
}
let gapPlan=core.reflectionPlan(gap,gapScope,false,Date.parse(gapTime(965)));
assert.deepEqual(gapPlan.sourceEventIds,['gap0','gap1']);
gap=core.commitReflection(gap,gapScope,gapPlan,{id:'gap-reflect',time:gapTime(965),raw:JSON.stringify({summary:'第一段',self_review:{assessment:'insufficient',insight:'本测试没有新自我认知证据',sourceIds:[]},belief_ops:[]})});
assert.equal(core.reflectionPlan(gap,gapScope,false,Date.parse(gapTime(966))),null);
gapPlan=core.reflectionPlan(gap,gapScope,false,Date.parse(gapTime(967)));
assert.deepEqual(gapPlan.sourceEventIds,['gap2','gap3','gap4']);
gap=core.commitReflection(gap,gapScope,gapPlan,{id:'gap-reflect2',time:gapTime(967),raw:JSON.stringify({summary:'第二段',self_review:{assessment:'insufficient',insight:'本测试没有新自我认知证据',sourceIds:[]},belief_ops:[]})});
assert.equal(core.reflectionPlan(gap,gapScope,false,Date.parse(gapTime(971))),null);
assert.equal(core.reflectionPlan(gap,gapScope,false,Date.parse(gapTime(972))).otherOnly,true);
console.log('PASS: split episode tail, idle automatic reflection, historical profile backlog');
