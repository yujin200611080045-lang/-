import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C,StateStore as S,reflectionMessages,validateFastDelta} from './cognitive-core.mjs';
import {parseRelationshipSnapshot} from './cognitive-relationship.mjs';
const scope={roleId:'role',maskId:'me',branchId:'private'},other={...scope,maskId:'other',branchId:'else'};
const time=n=>new Date(Date.UTC(2026,11,16,0,n)).toISOString();
const seed={id:'seed',time:time(0),stage:'刚认识',values:{familiarity:12,trust:-15,affection:68},feeling:'我暂时还不太了解这个人。'};
const values=h=>Object.fromEntries(S.read(h,scope).state.relationships.map(a=>[a.label,a.value]));
function turn(h,i, extra={},observed=[{actor:'mask',text:'你好',messageId:'u'+i},{actor:'role',text:'很高兴见到你',messageId:'a'+i}]){
 const context=C.prepare(h,scope,'交流',time(i),i).context;
 return C.commit(h,scope,{id:'e'+i,source:'chat',time:time(i),chatIndex:i,replyId:'a'+i,messageIds:['u'+i,'a'+i],observed,audit:{parse:'ok',context}},{event_update:{importance:70,closed:true},...extra});
}
test('creation seeds a private relationship baseline, independently of scores and other masks',()=>{
 let h=C.seedRelationship(null,scope,seed);
 assert.equal(S.read(h,scope).enabled,true);
 assert.deepEqual(values(h),{'熟悉程度':12,'信任':-15,'好感浓度':68});
 assert.equal(C.relationshipSummary(S.read(h,scope).state).confirmed.stage,'刚认识');
 assert.equal(S.read(h,other).state.relationships.length,0);
 assert.throws(()=>C.seedRelationship(h,scope,seed));
 assert.throws(()=>C.seedRelationship(null,scope,{...seed,values:{...seed.values,affection:101}}));
 const row={text:'猜测初始好感',label:'好感',value:95,kind:'subjective',basis:'设定',evidence:['persona']};
 h=C.initialize(h,scope,{id:'init',time:time(0),sources:[{id:'persona',type:'角色原始设定'}],raw:JSON.stringify({relationships:[row]})});
 assert.deepEqual(values(h),{'熟悉程度':12,'信任':-15,'好感浓度':68});
 h=turn(h,1,{relationship_feeling:'和她说话还挺轻松的。',relationship_stage:'有点想进一步认识她'});
 let r=C.relationshipSummary(S.read(h,scope).state);
 assert.equal(r.feeling,'和她说话还挺轻松的。');assert.equal(r.perceivedStage,'有点想进一步认识她');assert.equal(r.confirmed.stage,'刚认识');
 assert.equal(C.prepare(h,scope,'你好',time(2),2).context.relationships.current.feeling,r.feeling);
 h=C.rewind(h,scope,1);r=C.relationshipSummary(S.read(h,scope).state);
 assert.equal(r.feeling,seed.feeling);assert.equal(r.perceivedStage,'');assert.deepEqual(values(h),{'熟悉程度':12,'信任':-15,'好感浓度':68});
});
test('reflection only accepts confirmed identity with exact quotes from both sides, and cannot overwrite newer feelings',()=>{
 let h=C.seedRelationship(null,scope,seed);
 h=turn(h,1,{relationship_feeling:'我对她有点好感。'},[{actor:'mask',text:'我们正式成为恋人好吗？'},{actor:'role',text:'好，我们正式成为恋人。'}]);
 h=turn(h,2,{relationship_feeling:'相处起来还是有点紧张。',relationship_stage:'正在适应新关系'});
 const plan=C.reflectionPlan(h,scope,true);
 const confirmed={stage:'恋人',evidence:[{actor:'mask',eventId:'e1',quote:'我们正式成为恋人好吗？'},{actor:'role',eventId:'e1',quote:'好，我们正式成为恋人。'}]};
 assert.equal(parseRelationshipSnapshot({confirmed:{...confirmed,evidence:[confirmed.evidence[0]]},sourceIds:['e1']},plan),null);
 assert.equal(parseRelationshipSnapshot({confirmed:{...confirmed,evidence:[confirmed.evidence[0],{...confirmed.evidence[1],quote:'伪造原话'}]},sourceIds:['e1']},plan),null);
 assert.equal(parseRelationshipSnapshot({feeling:'伪造',sourceIds:['other']},plan),null);
 assert.ok(reflectionMessages(plan)[0].content.includes('relationship_snapshot'));
 const data={summary:'确认了关系',belief_ops:[],self_review:{assessment:'consistent',insight:'我愿意主动表达想法',sourceIds:['e1']},behavior_feedback:[{sourceEventId:'e1',assessment:'aligned',quote:'好，我们正式成为恋人。',observation:'明确答复',nextAdjustment:'照常相处',strategyAssessment:'sound',userQuote:'我们正式成为恋人好吗？',strategyReason:'回应了问题'},{sourceEventId:'e2',assessment:'aligned',quote:'很高兴见到你',observation:'回应',nextAdjustment:'照常相处',strategyAssessment:'sound',userQuote:'你好',strategyReason:'回应了问候'}],relationship_delta:[{label:'好感浓度',delta:10,reason:'她明确表达了想和我交往',sourceIds:['e1']}],mood_delta:[],relationship_snapshot:{feeling:'我很开心。',perceivedStage:'刚开始交往',confirmed,sourceIds:['e1']}};
 h=C.commitReflection(h,scope,plan,{id:'r1',time:time(3),raw:JSON.stringify(data)});
 const result=C.relationshipSummary(S.read(h,scope).state);
 assert.equal(result.confirmed.stage,'恋人');assert.equal(result.feeling,'相处起来还是有点紧张。');assert.equal(result.perceivedStage,'正在适应新关系');assert.ok(values(h)['好感浓度']>68);
 h=C.rewind(h,scope,1);assert.equal(C.relationshipSummary(S.read(h,scope).state).confirmed.stage,'刚认识');
});
test('optional fast feeling fields do not turn into scores or identity mutations',()=>{
 const d=validateFastDelta({relationship_feeling:'我有些犹豫',relationship_stage:'尚在了解',relationship_delta:[{label:'好感浓度',delta:20,reason:'不应写入'}],confirmed:{stage:'恋人'},event_update:{importance:20}});
 assert.equal(d.relationship_feeling,'我有些犹豫');assert.equal(d.relationship_stage,'尚在了解');assert.equal(d.relationship_delta,undefined);assert.equal(d.confirmed,undefined);
});

test('explicit mutual confirmation is saved with normal reply and rewinds cleanly',()=>{
 let h=C.seedRelationship(null,scope,seed);
 const observed=[{actor:'mask',text:'我们正式成为恋人好吗？'},{actor:'role',text:'好，我们正式成为恋人。'}];
 h=turn(h,1,{relationship_confirmation:{stage:'恋人',maskQuote:'我们正式成为恋人好吗？',roleQuote:'好，我们正式成为恋人。'}},observed);
 let r=C.relationshipSummary(S.read(h,scope).state);assert.equal(r.confirmed.stage,'恋人');assert.equal(r.confirmed.origin,'turn');assert.equal(r.development,null);
 assert.equal(C.prepare(h,scope,'早上好',time(2),2).context.relationships.current.confirmedIdentity,'恋人');
 assert.equal(C.relationshipSummary(S.read(h,other).state).confirmed,null);
 h=turn(h,2,{relationship_confirmation:{stage:'已分开',maskQuote:'分手',roleQuote:'不存在的回复'}},[{actor:'mask',text:'分手'},{actor:'role',text:'我没听清楚'}]);
 assert.equal(C.relationshipSummary(S.read(h,scope).state).confirmed.stage,'恋人');
 h=C.rewind(h,scope,1);assert.equal(C.relationshipSummary(S.read(h,scope).state).confirmed.stage,'刚认识');
});
test('historical explicit agreement can be recovered during existing reflection without overriding more recent identity',()=>{
 const old={id:'old',time:time(1),source:'chat',observed:[{actor:'mask',text:'我们正式成为恋人好吗？'},{actor:'role',text:'好，我们正式成为恋人。'}]};
 const plan={sourceEventIds:['new'],events:[{id:'new',time:time(5),source:'chat',observed:[{actor:'mask',text:'早上好'}]}],relationshipEvidence:[old],prior:{}};
 const proposal={sourceIds:['new'],confirmed:{stage:'恋人',evidence:[{actor:'mask',eventId:'old',quote:'我们正式成为恋人好吗？'},{actor:'role',eventId:'old',quote:'好，我们正式成为恋人。'}]}};
 const result=parseRelationshipSnapshot(proposal,plan);assert.equal(result.confirmed.stage,'恋人');assert.equal(result.confirmed.time,old.time);
 assert.equal(parseRelationshipSnapshot(proposal,{...plan,prior:{relationshipSnapshot:{confirmed:{stage:'已分开',time:time(3)}}}}),null);
});
