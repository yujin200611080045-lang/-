import assert from 'node:assert/strict';
import {CognitiveCore as core,StateStore,reflectionMessages} from './cognitive-core.mjs';
import {parseOtherOps} from './cognitive-other.mjs';
import {behaviorMessages,parseBehaviorDecision} from './cognitive-behavior.mjs';
const scope={roleId:'a',maskId:'b',branchId:'a-b'},time='2026-12-10T00:00:00Z';
let hub=core.enable(null,scope,true);
function chat(id,index,user,reply){
 const context=core.prepare(hub,scope,user,time,index).context;
 hub=core.commit(hub,scope,{id,source:'chat',time,chatIndex:index,replyId:id+'r',messageIds:[id+'u',id+'r'],observed:[{actor:'mask',text:user,messageId:id+'u'},{actor:'role',text:reply,messageId:id+'r'}],audit:{context,parse:'ok'}},{appraisal:'日常沟通',event_update:{closed:true,importance:60}});
}
function reflect(id,plan,ops){
 hub=core.commitReflection(hub,scope,plan,{id,time,raw:JSON.stringify({summary:'了解日常',self_review:{assessment:'insufficient',insight:'本测试没有新自我认知证据',sourceIds:[]},belief_ops:[],other_cognition_ops:ops})});
}
chat('e1',0,'我喜欢看科幻剧','我喜欢跑步');
let plan=core.reflectionPlan(hub,scope,true);
const create={action:'create',category:'interest',topic:'科幻剧',text:'对方说喜欢看科幻剧',kind:'reported',confidence:99,basis:'一次自述，不代表固定爱好',evidence:[{eventId:'e1',quote:'我喜欢看科幻剧'}]};
assert.equal(parseOtherOps([{...create,evidence:[{eventId:'e1',quote:'我喜欢跑步'}]}],plan).length,0);
assert.equal(parseOtherOps([{...create,evidence:[{eventId:'fake',quote:'我喜欢看科幻剧'}]}],plan).length,0);
assert.equal(parseOtherOps([{...create,kind:'inferred'}],plan)[0].confidence,60);
reflect('ref1',plan,[create]);
let state=StateStore.read(hub,scope).state;
assert.equal(state.otherProfile.length,1);
assert.equal(state.otherProfile[0].confidence,85);
assert.deepEqual(state.otherReviewedEventIds,['e1']);
const id=state.otherProfile[0].id;
let ctx=core.prepare(hub,scope,'最近看了什么剧',time,1).context;
assert.equal(ctx.otherProfile[0].id,id);
const prompt=JSON.parse(behaviorMessages(ctx,'看剧')[1].content);
assert.ok(prompt.allowedEvidenceIds.includes('P1'));
assert.deepEqual(parseBehaviorDecision(JSON.stringify({action:'respond',intention:'讨论兴趣',strategy:'询问新观剧体验',evidenceIds:['P1']}),ctx).evidenceIds,[id]);
chat('e2',1,'我现在其实不太爱看科幻剧了','原来如此');
plan=core.reflectionPlan(hub,scope,true);
reflect('ref2',plan,[{action:'revise',id,text:'最近对科幻剧的兴趣降低',kind:'reported',confidence:80,basis:'本人说明兴趣变化',evidence:[{eventId:'e2',quote:'不太爱看科幻剧了'}]}]);
state=StateStore.read(hub,scope).state;
assert.equal(state.otherProfile[0].text,'最近对科幻剧的兴趣降低');
assert.equal(state.otherProfile[0].revisions.length,1);
assert.equal(StateStore.read(hub,{...scope,maskId:'other'}).state.otherProfile.length,0);
hub=core.rewind(hub,scope,1);
assert.equal(StateStore.read(hub,scope).state.otherProfile[0].text,'对方说喜欢看科幻剧');
assert.deepEqual(StateStore.read(hub,scope).state.otherReviewedEventIds,['e1']);
// An older state with already-reflected chat has no profile; manual historical mining is isolated.
hub=core.enable(null,scope,true);
chat('old',0,'我每天画画','真的吗');
plan=core.reflectionPlan(hub,scope,true);
hub=core.commitReflection(hub,scope,plan,{id:'legacy',time,raw:JSON.stringify({summary:'旧版反思',self_review:{assessment:'insufficient',insight:'本测试没有新自我认知证据',sourceIds:[]},belief_ops:[]})});
assert.equal(core.reflectionPlan(hub,scope,false),null);
plan=core.reflectionPlan(hub,scope,true);
assert.equal(plan.otherOnly,true);assert.ok(reflectionMessages(plan)[0].content.includes('other_cognition_ops'));
const before=StateStore.read(hub,scope).state;
reflect('old-profile',plan,[{...create,topic:'画画',text:'对方说每天画画',category:'habits',evidence:[{eventId:'old',quote:'我每天画画'}]}]);
state=StateStore.read(hub,scope).state;
assert.equal(state.otherProfile[0].topic,'画画');
for(const k of ['emotion','mood','relationships','selfReviews','memory','beliefs'])assert.deepEqual(state[k],before[k]);
assert.equal(core.reflectionPlan(hub,scope,true),null);
console.log('PASS: other-person evidence, confidence caps, actual recall, decision sources, revision, scope, rewind, isolated historical bootstrap');

// Communication is a distinct topic; a single joke is not a stable trait.
const jokePlan={otherEvidence:[{id:'j',messages:['我刚才是在开玩笑']}],otherProfile:[]};
const jokeOp={action:'create',category:'communication',topic:'玩笑澄清',text:'这一次明确澄清是在开玩笑',kind:'observed',confidence:90,basis:'对方直接澄清',evidence:[{eventId:'j',quote:'我刚才是在开玩笑'},{eventId:'j',quote:'开玩笑'}]};
const joke=parseOtherOps([jokeOp],jokePlan)[0];
assert.equal(joke.confidence,60);
assert.equal(joke.evidence.length,1);
assert.equal(joke.category,'communication');


// Equivalent new claims reinforce evidence without inventing a second impression.
const prior={id:'prior',category:'interest',topic:'绘画',text:'我知道她喜欢画画',kind:'reported',confidence:65,status:'active',evidence:[{eventId:'old',quote:'喜欢画画'}],revisions:[]};
const plan2={otherProfile:[prior],otherEvidence:[{id:'new',messages:['我还是很喜欢画画']}]};
const same={action:'create',category:'interest',topic:'画画',text:'我知道她喜欢画画',kind:'reported',basis:'新的自述',confidence:80,evidence:[{eventId:'new',quote:'喜欢画画'}]};
const supported=parseOtherOps([same],plan2);
assert.equal(supported[0].action,'support');assert.equal(supported[0].id,'prior');
assert.equal(parseOtherOps([same,{...same,topic:'绘画'}],plan2).length,1);
assert.equal(parseOtherOps([{...same,text:'她不喜欢画画'}],plan2)[0].action,'create');
assert.equal(parseOtherOps([{...same,kind:'inferred'}],plan2)[0].action,'create');
assert.equal(parseOtherOps([same],{...plan2,otherProfile:[{...prior,status:'resolved'}]})[0].action,'create');
assert.equal(parseOtherOps([same,{...same,topic:'美术'}],{...plan2,otherProfile:[]}).length,1);
