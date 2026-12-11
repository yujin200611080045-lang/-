import assert from 'node:assert/strict';
import {CognitiveCore as C,StateStore as S} from './cognitive-core.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'},t=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString();
let h=C.enable(null,scope,true);
h=C.initialize(h,scope,{id:'init',time:t(0),sources:[{id:'p',type:'设定'}],raw:JSON.stringify({relationships:[{label:'信任',value:20,text:'初始',kind:'subjective',basis:'设定',evidence:['p']}]})});
const get=()=>S.read(h,scope),fb=id=>({sourceEventId:id,assessment:'aligned',quote:'先休息',observation:'暂缓',strategyAssessment:'sound',userQuote:'想休息',strategyReason:'尊重表达'});
const self_review={assessment:'insufficient',insight:'无新认识',sourceIds:[]};
for(let i=0;i<22;i++){
 const id='e'+i,time=t(i+1),context=C.prepare(h,scope,'我想休息',time,i).context;
 context.behaviorDecision={status:'planned',action:'respond',intention:'暂缓',strategy:'尊重空间',evidenceIds:[]};
 h=C.commit(h,scope,{id,source:'chat',chatIndex:i,time,replyId:id+'r',messageIds:[id+'u',id+'r'],observed:[{actor:'mask',text:'我想休息'},{actor:'role',text:'好，先休息'}],audit:{parse:'ok',context}},{emotion_delta:[{label:'平静',delta:2,reason:'自然交流'}],event_update:{importance:40}});
}
const saved=get();
assert.equal(saved.history.filter(r=>r.snapshot).length,3);
assert.equal(saved.history.length,22);
for(let i=0;i<22;i++){const rewind=S.read(C.rewind(h,scope,i,t(30)),scope);assert.deepEqual(rewind.state,S.read(C.rewind(S.write(h,scope,{...saved,history:saved.history.map(r=>({...r,snapshot:undefined}))}),scope,i,t(30)),scope).state);}
let plan=C.reflectionPlan(h,scope,true,null,10);
const raw={summary:'整合',belief_ops:[],self_review,behavior_feedback:[fb('e0')],relationship_delta:[{label:'信任',delta:3,reason:'实际回应',sourceIds:['e0']}]};
h=C.commitReflection(h,scope,plan,{id:'reflect1',time:t(24),raw:JSON.stringify(raw)});
assert.equal(C.reflectionProgress(h,scope).processed,10);
assert.equal(C.reflectionProgress(h,scope).repairPending,9);
assert.equal(get().state.behaviorFeedback.length,1);
assert.equal(get().events.at(-1).reviewCoverage.missingBehaviorIds.length,9);
assert.equal(get().events.at(-1).selfReviewedEventIds.length,10);
for(let k=0;k<2;k++){plan=C.reflectionPlan(h,scope,true);h=C.commitReflection(h,scope,plan,{id:'reflect'+(k+2),time:t(25+k),raw:JSON.stringify({summary:'整合',belief_ops:[],self_review,behavior_feedback:plan.sourceEventIds.map(fb),relationship_delta:[]})});}
const before=get().state;
plan=C.reflectionPlan(h,scope,true);
assert.equal(plan.reviewOnly,true);
assert.ok(!plan.requiredBehaviorIds.includes('e0'));
assert.equal(plan.requiredSelfReview,false);
h=C.commitReflection(h,scope,plan,{id:'repair1',time:t(28),raw:JSON.stringify({summary:'部分补审',belief_ops:[],behavior_feedback:[fb(plan.requiredBehaviorIds[0])],relationship_delta:[{label:'信任',delta:30,reason:'不可重复',sourceIds:[plan.reviewEventIds[0]]}]})});
assert.equal(C.reflectionProgress(h,scope).repairPending,8);
assert.deepEqual(get().state.relationships,before.relationships);
assert.equal(get().state.selfReviews.length,before.selfReviews.length);
assert.equal(C.commitReflection(h,scope,plan,{id:'duplicate',time:t(28),raw:JSON.stringify(raw)}),h);
plan=C.reflectionPlan(h,scope,true);
assert.throws(()=>C.commitReflection(h,scope,plan,{id:'bad',time:t(29),raw:JSON.stringify({summary:'无进展',belief_ops:[]})}),/有效行为/);
h=C.commitReflection(h,scope,plan,{id:'repair2',time:t(29),raw:JSON.stringify({summary:'完成补审',belief_ops:[],behavior_feedback:plan.requiredBehaviorIds.map(fb)})});
assert.equal(C.reflectionProgress(h,scope).repairPending,0);
assert.equal(get().state.behaviorFeedback.length,22);
assert.deepEqual(get().state.relationships,before.relationships);
const final=get(),stripped=S.write(h,scope,{...final,history:final.history.map(r=>({...r,snapshot:undefined}))});
for(let i=0;i<22;i++){assert.deepEqual(S.read(C.rewind(h,scope,i,t(40)),scope).state,S.read(C.rewind(stripped,scope,i,t(40)),scope).state);}
console.log('PASS: partial coverage, repair isolation, sparse checkpoint equivalence');
