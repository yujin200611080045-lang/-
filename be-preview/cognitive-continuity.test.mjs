import assert from 'node:assert/strict';
import {CognitiveCore as core,StateStore,TimeEngine,reflectionMessages} from './cognitive-core.mjs';
import {parseBehaviorDecision} from './cognitive-behavior.mjs';
import {applyLatentOps,latentContext,parseContinuityReflection} from './cognitive-continuity.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'};
const t=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString();
let h=core.enable(null,scope,true);
h=core.initialize(h,scope,{id:'init',time:t(0),sources:[{id:'p',type:'角色原始设定'}],raw:JSON.stringify({motivation:[{label:'交流',value:80,text:'想交流',kind:'subjective',basis:'角色设定',evidence:['p']}]})});
const get=()=>StateStore.read(h,scope).state;
const current=core.prepare(h,scope,'你好',t(480),0).context;
assert.equal(current.motivation[0].value,40);
assert.equal(get().motivation[0].value,80,'time projection should not mutate storage');
assert.equal(TimeEngine.evolve(get(),{elapsedMinutes:480,emotionHalfLife:0,evolutionVersion:7}).motivation[0].value,80,'historical events remain versioned');
const decision=ctx=>parseBehaviorDecision(JSON.stringify({action:'respond',intention:'想获得交流',strategy:'自然分享',evidenceIds:[],motivationLabels:['交流','不存在的动机']}),ctx);
function chat(id,i,minute,user,reply,link=false){
 const ctx=core.prepare(h,scope,user,t(minute),i).context;
 if(link){ctx.behaviorDecision=decision(ctx);assert.deepEqual(ctx.behaviorDecision.motivationLabels,['交流']);}
 h=core.commit(h,scope,{id,source:'chat',time:t(minute),chatIndex:i,replyId:id+'a',messageIds:[id+'u',id+'a'],observed:[{actor:'mask',text:user,messageId:id+'u'},{actor:'role',text:reply,messageId:id+'a'}],audit:{parse:'ok',context:ctx}},{appraisal:'理解本轮互动',event_update:{importance:60,closed:true}});
}
chat('a',0,1,'今天有空吗','我想和你聊聊',true);
assert.equal(get().motivationIntentions.length,1);
const intent=get().motivationIntentions[0];
chat('b',1,2,'可以，一起聊一会儿','我很开心',true);
let plan=core.reflectionPlan(h,scope,true);
assert.ok(reflectionMessages(plan)[0].content.includes('latent_ops'));
const source=(eventId,quote)=>({eventId,quote});
const invalid=parseContinuityReflection({motivation_feedback:[{intentionId:intent.id,outcome:'satisfied',reason:'虚假',evidence:[source('a','今天有空吗')]},{intentionId:intent.id,outcome:'satisfied',reason:'虚假',evidence:[source('b','伪造的句子')]}],latent_ops:[{action:'create',text:'推断',attentionHint:'观察',basis:'虚假',evidence:[source('不存在','伪造')]}]},plan);
assert.deepEqual(invalid,{motivationFeedback:[],latentOps:[]});
const before=get().motivation[0].value;
const raw={summary:'交流反馈',self_review:{assessment:'insufficient',insight:'本测试没有新自我认知证据',sourceIds:[]},behavior_feedback:plan.events.filter(e=>e.behaviorDecision?.status==='planned').map(e=>({sourceEventId:e.id,assessment:'unclear',quote:e.observed.find(r=>r.actor==='role').text,observation:'证据不足',strategyAssessment:'unclear',userQuote:e.observed.find(r=>r.actor==='mask').text,strategyReason:'证据不足'})),belief_ops:[],motivation_feedback:[{intentionId:intent.id,outcome:'satisfied',reason:'对方明确愿意聊',evidence:[source('b','一起聊一会儿')]},{intentionId:get().motivationIntentions[1].id,outcome:'satisfied',reason:'不得用同轮结果',evidence:[source('b','一起聊一会儿')]}],latent_ops:[{action:'create',text:'她也许看重提前说明安排',attentionHint:'留意对方如何安排时间',basis:'用户询问时间',evidence:[source('a','今天有空吗')]}]};
h=core.commitReflection(h,scope,plan,{id:'reflect1',time:t(3),raw:JSON.stringify(raw)});
assert.equal(get().motivationIntentions[0].status,'satisfied');
assert.equal(get().motivationIntentions[1].status,'pending');
assert.ok(get().motivation[0].value<before*.8);
assert.equal(get().subconscious.length,1);
const candidate=get().subconscious[0];
const surfaced=core.prepare(h,scope,'聊天',t(3),2).context.subconscious;
assert.equal(surfaced[0].kind,'attention');
assert.equal(surfaced[0].hypothesis,undefined);
assert.ok(!JSON.stringify(surfaced).includes(candidate.text));
assert.equal(core.commitReflection(h,scope,plan,{id:'duplicate',time:t(3),raw:JSON.stringify(raw)}),h);
chat('c',2,4,'我更喜欢提前约时间','明白');
plan=core.reflectionPlan(h,scope,true);
h=core.commitReflection(h,scope,plan,{id:'reflect2',time:t(5),raw:JSON.stringify({summary:'新证据',self_review:{assessment:'insufficient',insight:'本测试没有新自我认知证据',sourceIds:[]},belief_ops:[],latent_ops:[{action:'support',id:candidate.id,basis:'对方明确表达安排偏好',evidence:[source('c','提前约时间')]}]})});
assert.equal(get().subconscious[0].confidence,43);
assert.ok(get().subconscious[0].evidence.some(e=>e.eventId==='c'));
chat('d',3,6,'其实时间不重要','我之前可能理解错了');
plan=core.reflectionPlan(h,scope,true);
h=core.commitReflection(h,scope,plan,{id:'reflect3',time:t(7),raw:JSON.stringify({summary:'反向证据',self_review:{assessment:'insufficient',insight:'本测试没有新自我认知证据',sourceIds:[]},belief_ops:[],latent_ops:[{action:'challenge',id:candidate.id,basis:'反向表达',evidence:[source('d','时间不重要')]}]})});
assert.equal(get().subconscious[0].status,'contested');
assert.deepEqual(latentContext(get().subconscious),[]);
h=core.rewind(h,scope,2,t(8));
assert.equal(get().subconscious[0].status,'candidate');
assert.equal(get().subconscious[0].confidence,35);
assert.equal(get().motivationIntentions[0].status,'satisfied');
assert.equal(StateStore.read(h,{...scope,branchId:'other'}).state.motivationIntentions.length,0);
h=core.rewind(h,scope,1,t(9));
assert.equal(get().motivationIntentions[0].status,'pending');
assert.equal(get().subconscious.length,0);
console.log('PASS: lazy decay, version compatibility, linked intention, observed later feedback, strict source validation, latent cue isolation, revision and rollback');

// New horizon-aware decay does not rewrite older event replay.
const states={motivation:[{label:'聊天冲动',value:80,horizon:'immediate'},{label:'持续需要',value:80,horizon:'sustained'},{label:'长期目标',value:80,horizon:'goal'}],subconscious:[],emotion:[]};
const after=TimeEngine.evolve(states,{elapsedMinutes:480,evolutionVersion:9,emotionHalfLife:0});
assert.equal(after.motivation[0].value,40);
assert.ok(after.motivation[1].value>75);
assert.equal(after.motivation[2].value,80);
assert.equal(TimeEngine.evolve(states,{elapsedMinutes:480,evolutionVersion:8,emotionHalfLife:0}).motivation[2].value,40);
assert.equal(core.prepare(h,scope,'你好',t(10),3).context.time.evolutionVersion,12);
console.log('PASS: horizon-aware motivation evolution and historical version compatibility');

// V253: evidence can have been integrated in an earlier reflection without feedback.
let backlog=core.enable(null,{...scope,branchId:'backlog'},true);
const bs={...scope,branchId:'backlog'};
backlog=core.initialize(backlog,bs,{id:'back-init',time:t(0),sources:[{id:'p',type:'角色原始设定'}],raw:JSON.stringify({motivation:[{label:'交流',value:80,text:'想交流',kind:'subjective',basis:'角色设定',evidence:['p']}]})});
function backChat(id,index,minute,user,reply,linked=false){
 const context=core.prepare(backlog,bs,user,t(minute),index).context;
 if(linked)context.behaviorDecision=decision(context);
 backlog=core.commit(backlog,bs,{id,source:'chat',time:t(minute),chatIndex:index,replyId:id+'r',messageIds:[id+'u',id+'r'],observed:[{actor:'mask',text:user},{actor:'role',text:reply}],audit:{context,parse:'ok'}},{event_update:{importance:60,closed:true}});
}
const reflectBack=(id,minute,plan,feedback=[])=>{
 const behavior_feedback=plan.events.filter(e=>e.behaviorDecision?.status==='planned').map(e=>({sourceEventId:e.id,assessment:'unclear',quote:e.observed.find(r=>r.actor==='role').text,observation:'证据不足',strategyAssessment:'unclear',userQuote:e.observed.find(r=>r.actor==='mask').text,strategyReason:'证据不足'}));
 backlog=core.commitReflection(backlog,bs,plan,{id,time:t(minute),raw:JSON.stringify({summary:'测试历史反馈',self_review:{assessment:'insufficient',insight:'暂无新认识',sourceIds:[]},belief_ops:[],behavior_feedback,motivation_feedback:feedback})});
};
backChat('old-intent',0,1,'在吗','想一起聊聊',true);
backChat('old-answer',1,2,'好，一起聊','好呀');
let bp=core.reflectionPlan(backlog,bs,true);
reflectBack('old-reflect',3,bp); // model omitted a valid result
backChat('new-turn',2,60,'今天看书了','什么书',true);
bp=core.reflectionPlan(backlog,bs,true);
assert.ok(bp.motivationEvidence.some(e=>e.id==='old-answer'));
assert.ok(!bp.events.some(e=>e.id==='old-answer'));
const oldInt=StateStore.read(backlog,bs).state.motivationIntentions[0];
const feedback={intentionId:oldInt.id,outcome:'satisfied',reason:'明确同意交流',evidence:[source('old-answer','一起聊')]};
const result=parseContinuityReflection({motivation_feedback:[feedback]},bp);
assert.equal(result.motivationFeedback.length,1);
assert.equal(parseContinuityReflection({motivation_feedback:[feedback]},{...bp,motivationConsumed:['交流|old-answer']}).motivationFeedback.length,0);
assert.equal(parseContinuityReflection({motivation_feedback:[{...feedback,evidence:[source('old-answer','伪造')]}]},bp).motivationFeedback.length,0);
const driveBefore=StateStore.read(backlog,bs).state.motivation[0].value;
reflectBack('backfill',61,bp,[feedback]);
assert.equal(StateStore.read(backlog,bs).state.motivationIntentions[0].status,'satisfied');
assert.ok(StateStore.read(backlog,bs).state.motivation[0].value>driveBefore*.95,'old result must not release a new drive');
assert.equal(StateStore.read(core.rewind(backlog,bs,2,t(62)),bs).state.motivationIntentions[0].status,'pending');
console.log('PASS: historical feedback recovery, evidence isolation, single consumption, superseded drive, rewind');
