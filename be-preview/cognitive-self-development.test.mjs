import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDevelopmentOps,evolveSelfDevelopment,developmentPlan,recallSelfDevelopment,developmentStage,parseDevelopmentChecks,applyDevelopmentChecks,developmentVerificationSummary} from './cognitive-self-development.mjs';
import {CognitiveCore as C,StateStore as S,reflectionMessages,roleCognitionContext} from './cognitive-core.mjs';
const event=(id,day,quote,source='offstage')=>({id,source,time:new Date(Date.UTC(2026,11,1+day)).toISOString(),observed:[{actor:'role',text:quote}]});
const plan=(rows,e)=>({developmentPolicy:1,sourceEventIds:[e.id],events:[e],selfDevelopment:developmentPlan({selfDevelopment:rows}),beliefs:[]});
const proof=e=>({eventId:e.id,quote:e.observed.find(o=>o.actor==='role').text,kind:'behavior',context:'creation'});
const apply=(rows,e,op)=>evolveSelfDevelopment(rows,{id:'ref-'+e.id,time:e.time,developmentOps:parseDevelopmentOps([{reason:'新的经历',...op,evidence:[proof(e)]}],plan(rows,e))});
test('personal interest grows from independent role experiences, without user affirmation',()=>{
 const a=event('a',0,'我开始拍摄街头照片'),b=event('b',1,'我完成了一组黑白摄影'),c=event('c',3,'我独自去公园拍照'),d=event('d',4,'我发现自己不再喜欢摄影');
 let rows=apply([],a,{action:'create',category:'interest',topic:'摄影',current:'逐渐喜欢摄影'});
 assert.equal(rows[0].stage,'exploring');
 const id=rows[0].id;rows=apply(rows,b,{action:'support',id});assert.equal(rows[0].stage,'forming');
 rows=apply(rows,c,{action:'support',id});assert.equal(rows[0].stage,'stable');
 assert.equal(recallSelfDevelopment({selfDevelopment:rows},'晚安')[0].id,id);
 assert.equal(recallSelfDevelopment({selfDevelopment:[{...rows[0],beliefIds:['belief']}],beliefs:[{id:'belief',status:'contested'}]},'摄影').length,0);
 rows=apply(rows,d,{action:'challenge',id});assert.equal(rows[0].stage,'contested');assert.equal(recallSelfDevelopment({selfDevelopment:rows},'摄影').length,0);
 const e=event('e',6,'我开始把摄影当成记录工作而非爱好');
 rows=apply(rows,e,{action:'revise',id,current:'摄影是记录工作的工具'});assert.equal(rows[0].stage,'exploring');assert.equal(rows[0].evidence.length,1);assert.ok(rows[0].revisions.some(r=>r.stage==='contested'));
});
test('reject invented evidence, user-only praise, repeated event and repair-only growth',()=>{
 const a=event('a',0,'我今天去拍照了'),item={action:'create',category:'interest',topic:'摄影',current:'喜欢摄影',reason:'实际选择',evidence:[proof(a)]};
 assert.equal(parseDevelopmentOps([{...item,evidence:[{...proof(a),quote:'从未说过'}]}],plan([],a)).length,0);
 assert.equal(parseDevelopmentOps([item],{...plan([],a),reviewOnly:true}).length,0);
 assert.equal(parseDevelopmentOps([item],{...plan([],a),events:[{...a,observed:[{actor:'mask',text:a.observed[0].text}]}]}).length,0);
 const rows=apply([],a,item),id=rows[0].id;
 assert.equal(parseDevelopmentOps([{action:'support',id,reason:'重复',evidence:[proof(a)]}],plan(rows,a)).length,0);
 assert.equal(developmentStage('trait',Array.from({length:5},()=>({...proof(a),time:a.time}))), 'exploring');
 assert.equal(developmentStage('interest',[0,2,4].map((day,i)=>({...proof(a),kind:'expression',time:event('x'+i,day,'自述').time}))), 'emerging');
 const chat={...a,source:'chat'};
 assert.equal(parseDevelopmentOps([item],plan([],chat))[0].evidence[0].kind,'expression');
});
test('real reflection stores a developmental event, exposes it to context and rewinds it with original evidence',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-15T10:00:00Z',later='2026-12-15T10:05:00Z';
 let hub=C.enable(null,scope,true);
 const context=C.prepare(hub,scope,'摄影',time,0).context;
 hub=C.commit(hub,scope,{id:'event',source:'chat',time,chatIndex:0,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:'最近有什么新爱好？'},{actor:'role',text:'我最近对摄影产生了兴趣。'}],audit:{parse:'ok',context}},{appraisal:'我发现自己有了新兴趣',event_update:{importance:40,closed:true}});
 const p=C.reflectionPlan(hub,scope,true);assert.ok(p);assert.match(reflectionMessages(p)[0].content,/self_development_ops/);
 hub=C.commitReflection(hub,scope,p,{id:'ref',time:later,raw:JSON.stringify({summary:'新兴趣',belief_ops:[],self_review:{assessment:'insufficient',insight:'尚需继续观察',sourceIds:[]},relationship_delta:[],mood_delta:[],self_development_ops:[{action:'create',category:'interest',topic:'摄影',current:'我最近对摄影产生了兴趣',reason:'新兴趣',evidence:[{eventId:'event',quote:'我最近对摄影产生了兴趣。',kind:'expression',context:'creation'}]}]})});
 const state=S.read(hub,scope).state;assert.equal(state.selfDevelopment[0].stage,'emerging');
 const ctx=C.prepare(hub,scope,'摄影兴趣',later,1,{liveReply:true}).context;
 assert.ok(ctx.selfDevelopment.some(r=>r.current.includes('摄影')));
 assert.ok(roleCognitionContext(ctx).selfDevelopment.length);
 const nextTime='2026-12-15T11:00:00Z',checkedAt='2026-12-15T11:05:00Z',id=state.selfDevelopment[0].id;
 hub=C.commit(hub,scope,{id:'later-event',source:'chat',time:nextTime,chatIndex:1,replyId:'a2',messageIds:['u2','a2'],observed:[{actor:'mask',text:'你最近还喜欢摄影吗'},{actor:'role',text:'我还是很喜欢摄影。'}],audit:{parse:'ok',context:ctx}},{appraisal:'仍然感兴趣',event_update:{importance:40,closed:true}});
 const follow=C.reflectionPlan(hub,scope,true);assert.ok(follow);assert.match(reflectionMessages(follow)[0].content,/self_development_checks/);
 hub=C.commitReflection(hub,scope,follow,{id:'follow-ref',time:checkedAt,raw:JSON.stringify({summary:'兴趣自述',belief_ops:[],self_review:{assessment:'insufficient',insight:'仍需观察实际行为',sourceIds:[]},relationship_delta:[],mood_delta:[],self_development_checks:[{id,eventId:'later-event',quote:'我还是很喜欢摄影。',situationQuote:'你最近还喜欢摄影吗',kind:'expression',result:'consistent',context:'creation',reason:'在后续交流中仍明确表达兴趣'}]})});
 const updated=S.read(hub,scope).state.selfDevelopment[0];
 assert.equal(updated.verification[0].presented,true);assert.equal(developmentVerificationSummary(updated).expressions,1);assert.equal(updated.stage,'emerging');
 const rewound=S.read(C.rewind(hub,scope,1,checkedAt),scope).state.selfDevelopment[0];
 assert.equal(rewound.verification.length,0);
 assert.equal(S.read(C.rewind(hub,scope,0,checkedAt),scope).state.selfDevelopment.length,0);
});

test('later behavior checks separate actual performance, self-report, and provision of context',()=>{
 const a=event('start',0,'我想试着表达自己的想法');
 let rows=apply([],a,{action:'create',category:'trait',topic:'表达分歧',current:'更愿意直接表达不同意见'});
 const row=rows[0],id=row.id;
 const make=(eid,day,quote,source='chat')=>({...event(eid,day,quote,source),observed:[{actor:'mask',text:'都听我的安排就好'},{actor:'role',text:quote}],presentedSelfDevelopment:[{id,current:row.current}]});
 const check=(state,e,result,kind='behavior',context='relationship')=>{
  const p=plan(state,e),v={id,eventId:e.id,quote:e.observed.at(-1).text,situationQuote:'都听我的安排就好',kind,result,context,reason:'与当前倾向对照'};
  return applyDevelopmentChecks(state,{developmentChecks:parseDevelopmentChecks([v],p)});
 };
 const b=make('b',1,'算了我还是不说了'),c=make('c',2,'你决定就行我不想争'),d=make('d',3,'我已经决定要勇敢一点'),e=make('e',4,'我不太同意这个安排'),f=make('f',5,'我希望这次我们一起决定');
 rows=check(rows,b,'inconsistent');assert.equal(developmentVerificationSummary(rows[0]).needsReview,false);
 rows=check(rows,c,'inconsistent');assert.equal(developmentVerificationSummary(rows[0]).needsReview,true);
 assert.equal(recallSelfDevelopment({selfDevelopment:rows},'表达分歧').length,0);
 rows=check(rows,d,'consistent','expression');assert.equal(developmentVerificationSummary(rows[0]).expressions,1);assert.equal(developmentVerificationSummary(rows[0]).needsReview,true);
 rows=check(rows,e,'consistent');rows=check(rows,f,'consistent');assert.equal(developmentVerificationSummary(rows[0]).needsReview,false);
 assert.equal(developmentVerificationSummary(rows[0]).provided,5);
 assert.equal(rows[0].stage,row.stage); // validation cannot independently raise maturity
 const repeated=check(rows,f,'consistent');assert.equal(repeated[0].verification.length,5);
 const before=make('older',0,'我不愿意表达');assert.equal(check(rows,before,'inconsistent')[0].verification.length,5);
 const g=make('g',6,'我想换一种方式面对分歧');
 const revised=apply(rows,g,{action:'revise',id,current:'我会先考虑情境再表达不同意见'});assert.equal(revised[0].verification.length,0);assert.equal(revised[0].revisions.at(-1).verificationIds.length,5);
});
test('only actual role quotes and a genuine online situation can be checked',()=>{
 const a=event('a',0,'我最近喜欢上摄影'),rows=apply([],a,{action:'create',category:'interest',topic:'摄影',current:'逐渐喜欢摄影'});
 const id=rows[0].id,e={...event('b',1,'我今天去拍照了','chat'),observed:[{actor:'mask',text:'今天做了什么'},{actor:'role',text:'我今天去拍照了'}]};
 const p=plan(rows,e),v={id,eventId:e.id,quote:'我今天去拍照了',situationQuote:'今天做了什么',kind:'behavior',result:'consistent',context:'social',reason:'自述活动'};
 assert.equal(parseDevelopmentChecks([v],p)[0].kind,'expression');
 assert.equal(parseDevelopmentChecks([{...v,situationQuote:'不存在的情境'}],p).length,0);
 assert.equal(parseDevelopmentChecks([{...v,quote:'今天做了什么'}],p).length,0);
 assert.equal(parseDevelopmentChecks([v],{...p,reviewOnly:true}).length,0);
});
