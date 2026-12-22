import assert from 'node:assert/strict';
import {relatedMemory,memoryCandidates,archivedMemory,directMemory} from './cognitive-memory.mjs';
import {CognitiveCore as C,StateStore as S,reflectionMessages,compactReplyContext,recentBeforeInput,reflectionEligibility,beliefSourceIds,contextBudget,budgetChatHistory} from './cognitive-core.mjs';
const t=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString(),scope={roleId:'r',maskId:'m',branchId:'b'};
const a={memoryId:'a',text:'一起画画',score:10,sourceIds:['e'],memoryMeta:{}},b={memoryId:'b',text:'一起看书',score:3,sourceIds:['e'],memoryMeta:{}},c={memoryId:'c',text:'旧约定',score:5,memoryMeta:{}};
const events=[0,60].map((n,i)=>({id:'co'+i,time:t(n),memorySelection:[{id:'a',mode:'same-call-evidenced',reportedInfluence:true},{id:'c',mode:'same-call-evidenced',reportedInfluence:true}]})),history=events.map(e=>({eventId:e.id,applied:true}));
let branch={events,history};
assert.equal(relatedMemory([a,b,c],[a],branch,t(120))[0].type,'shared-source');
assert.equal(relatedMemory([a,c],[a],branch,t(120))[0].type,'co-recalled');
// Legacy ID-only and advisory selections cannot establish an evidenced co-use link.
for(const mode of [undefined,'direct','candidate','same-call-evidenced']){
 const old={...branch,events:events.map(e=>({...e,memorySelection:e.memorySelection.map(r=>({id:r.id,mode,reportedInfluence:false}))}))};
 assert.equal(relatedMemory([a,c],[a],old,t(120)).length,0);
}
assert.equal(relatedMemory([a,c],[a],branch,t(30)).length,0);
assert.equal(relatedMemory([a,c],[a],{...branch,history:[history[0],{...history[1],invalidated:true}]},t(120)).length,0);
assert.equal(relatedMemory([a],[a],branch,t(120)).length,0);
assert.equal(memoryCandidates([a,b,c],[a],'seed',branch,t(120))[0].association.anchorId,'a');
let h=C.enable(null,scope,true);
const fb=id=>({sourceEventId:id,assessment:'aligned',quote:'先休息',observation:'暂缓',strategyAssessment:'sound',userQuote:'想休息',strategyReason:'尊重表达'});
const self_review={assessment:'insufficient',insight:'无新认识',sourceIds:[]};
for(let i=0;i<22;i++){
 const id='e'+i,time=t(i+1),context=C.prepare(h,scope,'我想休息',time,i).context;
 context.behaviorDecision={status:'planned',action:'respond',intention:'暂缓',strategy:'尊重空间',evidenceIds:[]};
 h=C.commit(h,scope,{id,source:'chat',chatIndex:i,time,replyId:id+'r',messageIds:[id+'u',id+'r'],observed:[{actor:'mask',text:'我想休息'},{actor:'role',text:'好，先休息'}],audit:{parse:'ok',context}},{event_update:{importance:40}});
}
let plan=C.reflectionPlan(h,scope,true);
h=C.commitReflection(h,scope,plan,{id:'r1',time:t(23),raw:JSON.stringify({summary:'整合',belief_ops:[],self_review,behavior_feedback:[fb('e0')]})});
assert.equal(C.reflectionProgress(h,scope).repairPending,9);
assert.equal(C.reflectionProgress(h,scope).pending,12);
plan=C.reflectionPlan(h,scope,false,Date.parse(t(24)));
assert.equal(plan.reviewOnly,true);
assert.equal(plan.sourceEventIds.length,0);
const before=S.read(h,scope).state;
const next=C.commitReflection(h,scope,plan,{id:'r2',time:t(24),raw:JSON.stringify({summary:'补审',belief_ops:[],behavior_feedback:[fb(plan.requiredBehaviorIds[0])]})});
assert.ok(next!==h);h=next;
assert.equal(C.reflectionProgress(h,scope).repairPending,8);
assert.deepEqual(S.read(h,scope).state.relationships,before.relationships);
assert.equal(C.reflectionProgress(h,scope).pending,12);
plan=C.reflectionPlan(h,scope,false,Date.parse(t(25)));
assert.ok(!plan.reviewOnly);assert.equal(plan.sourceEventIds.length,10);
h=C.commitReflection(h,scope,plan,{id:'r3',time:t(25),raw:JSON.stringify({summary:'整合',belief_ops:[],self_review,behavior_feedback:plan.sourceEventIds.map(fb)})});
assert.equal(C.reflectionProgress(h,scope).pending,2);
assert.equal(C.reflectionPlan(h,scope,false,Date.parse(t(26))).reviewOnly,true);

const repairPlan=C.reflectionPlan(h,scope,false,Date.parse(t(26)));
const failed=C.recordFailure(h,scope,{id:'failure',time:t(26),kind:'经验反思',context:repairPlan,error:'timeout'});
const afterFailure=C.reflectionPlan(failed,scope,false,Date.parse(t(32)));
assert.ok(afterFailure&&!afterFailure.reviewOnly);assert.equal(afterFailure.sourceEventIds.length,2);

 // Consolidation retains old detail without filling direct recall with its summary.
 const original={id:'original',source:'chat',time:t(1),memoryCandidate:{text:'蓝色杯子',basis:'原文'}};
 const summary={id:'summary',source:'reflection',time:t(2),memoryCandidate:{text:'一起买了杯子',sourceIds:['original']}};
 const archiveBranch={events:[original,summary],history:[{eventId:'original',applied:true},{eventId:'summary',applied:true}]};
 assert.equal(archivedMemory(archiveBranch,t(3)).length,1);
 const full=archivedMemory(archiveBranch,t(3),{includeConsolidated:true});
 assert.equal(full.length,2);
 assert.deepEqual(full[0].consolidatedInto,['summary']);
 assert.deepEqual(directMemory(full.map(r=>({...r,lexicalScore:1}))).map(r=>r.eventId),['original']);
 assert.deepEqual(directMemory(full.slice().reverse().map(r=>({...r,lexicalScore:1}))).map(r=>r.eventId),['summary']);
 assert.equal(archivedMemory(archiveBranch,t(1),{includeConsolidated:true})[0].consolidatedInto,undefined);
 assert.equal(archivedMemory({...archiveBranch,history:[archiveBranch.history[0],{...archiveBranch.history[1],invalidated:true}]},t(3),{includeConsolidated:true})[0].consolidatedInto,undefined);
 
// Prompt routing: only eligible modules are requested; mandatory contracts remain.
const prompt=plan=>reflectionMessages(plan)[0].content;
const basePlan={events:[],requiredBehaviorIds:[],prior:{motivationAxes:[]},otherEvidence:[],motivationIntentions:[]};
const ordinary=prompt(basePlan);
for(const name of ['self_review','relationship_delta','mood_delta','belief_ops','latent_ops'])assert.ok(ordinary.includes(name));
for(const name of ['need_profiles','motivation_feedback','other_cognition_ops','behavior_feedback','habit_observations'])assert.ok(!ordinary.includes(name));
assert.ok(prompt({...basePlan,otherOnly:true}).includes('other_cognition_ops'));
assert.ok(!prompt({...basePlan,otherOnly:true}).includes('latent_ops'));
assert.ok(prompt({...basePlan,reviewOnly:true,requiredSelfReview:true,requiredBehaviorIds:['e']}).includes('strategyAssessment'));
assert.ok(!prompt({...basePlan,needPolicy:2,prior:{motivationAxes:[{horizon:'sustained',value:20}]}}).includes('need_profiles'));
assert.ok(!prompt({...basePlan,motivationIntentions:[{status:'pending'}]}).includes('motivation_feedback'));

// Only exact source-backed duplicates may become reply references.
const same='这个是很久以前共同经历的原始记录，包含完整的具体细节';
const promptContext={personality:{original:same,core:[{text:'different'}]},relationships:{confirmedSetting:same,axes:[]},memory:[{id:'m1',summaryRef:'summary:0:2',text:same},{id:'m2',text:same},{id:'m3',summaryRef:'summary:2:4',text:same}],experienceCandidates:[]};
const coverage={persona:same,relationship:same,memory:[{id:'summary:0:2',start:0,end:2,text:same}]};
const reduced=compactReplyContext(promptContext,coverage);
assert.equal(reduced.context.personality.original,undefined);
assert.equal(reduced.context.relationships.confirmedSetting,undefined);
assert.ok(reduced.context.memory[0].textRef);
assert.equal(reduced.context.memory[1].text,same);
assert.equal(reduced.context.memory[2].text,same);
assert.equal(promptContext.memory[0].text,same);
assert.equal(compactReplyContext(promptContext,{}).context.personality.original,same);
assert.equal(compactReplyContext(promptContext,{memory:[{...coverage.memory[0],text:'不同内容'}]}).context.memory[0].text,same);
const recentRows=[{role:'user',content:'以前'},{role:'assistant',content:'回答'},{role:'user',content:'现在'},{role:'user',content:'继续'}];
assert.deepEqual(recentBeforeInput(recentRows,'现在\n继续'),recentRows.slice(0,2));
assert.deepEqual(recentBeforeInput(recentRows,'继续'),recentRows);

// Legacy relationship data is explicitly gated; neither subjective history nor old
// numeric/text factors are relabeled as confirmed relationship facts.
const oldPerson={name:'A',actual:'刚认识',experience:'一起阅读',subjective:'熟悉',feeling:'好感',otherIntent:'推测',factors:{trust:{label:'信任',value:'高',basis:'旧记录'}}};
assert.equal(C.legacyRelationshipMaterial(oldPerson,false),'');
assert.equal(C.legacyRelationshipMaterial(null,true),'');
const legacy=JSON.parse(C.legacyRelationshipMaterial(oldPerson,true));
assert.equal(legacy.configuredBackground.actual,'刚认识');
assert.equal(legacy.configuredBackground.feeling,undefined);
assert.equal(legacy.legacySubjective.feeling,'好感');
assert.equal(legacy.legacyFactors.trust.value,'高');
assert.ok(C.cognitiveReplyStyle.includes('实际经历'));
assert.ok(C.cognitiveReplyStyle.includes('不刻意变化句数'));

// Mechanical eligibility and provenance, without guessing subjective meaning.
const evidenceEvents=[0,60,120].map((n,i)=>({id:'p'+i,time:t(n),observed:[{actor:'role',text:'角色表达'+i},{actor:'mask',text:'用户表达'+i}]}));
const evidencePlan={...basePlan,evidencePolicy:1,needPolicy:2,events:[evidenceEvents[2]],needEvidence:evidenceEvents.slice(0,2),prior:{motivationAxes:[{label:'休息',horizon:'sustained',value:20}]},motivationIntentions:[{id:'i1',status:'pending',label:'休息',time:t(60),eventId:'p1'},{id:'i2',status:'pending',time:t(120)},{id:'i3',status:'satisfied',time:t(0)}],latentCandidates:[]};
assert.equal(reflectionEligibility(evidencePlan).need,true);
assert.deepEqual(reflectionEligibility(evidencePlan).pending.map(r=>r.id),['i1']);
assert.ok(prompt(evidencePlan).includes('need_profiles'));
assert.ok(prompt(evidencePlan).includes('motivation_feedback'));
assert.ok(!prompt(evidencePlan).includes('promotion.eligible'));
assert.ok(prompt({...evidencePlan,latentCandidates:[{id:'l1',status:'aware',promotion:{eligible:true}}]}).includes('promotion.eligible'));
assert.equal(reflectionEligibility({...evidencePlan,needEvidence:[]}).need,false);
const ids=new Set(['p2']);
assert.deepEqual(beliefSourceIds({evidence:[{eventId:'p2',quote:'用户表达2'}]},evidencePlan,ids),['p2']);
assert.equal(beliefSourceIds({evidence:[{eventId:'p2',quote:'虚构表达'}]},evidencePlan,ids),null);
assert.equal(beliefSourceIds({evidence:[{eventId:'p2',quote:'用户表达2',actor:'role'}]},evidencePlan,ids),null);
assert.equal(beliefSourceIds({sourceIds:['unknown'],evidence:[{eventId:'p2',quote:'用户表达2'}]},evidencePlan,ids),null);
assert.equal(beliefSourceIds({evidence:[{eventId:'p1',quote:'用户表达1'}]},evidencePlan,ids),null);
assert.equal(beliefSourceIds({evidence:[{eventId:'p2',quote:'用户表达2'}]},{...evidencePlan,evidencePolicy:0},ids),null);
assert.deepEqual(beliefSourceIds({sourceIds:['p2']},evidencePlan,ids),['p2']);
const ambiguous={...evidencePlan,events:[{...evidenceEvents[2],observed:[{actor:'role',text:'共同词语'},{actor:'mask',text:'共同词语'}]}]};
assert.equal(beliefSourceIds({evidence:[{eventId:'p2',quote:'共同词语'}]},ambiguous,ids),null);
assert.deepEqual(beliefSourceIds({evidence:[{eventId:'p2',quote:'共同词语',actor:'mask'}]},ambiguous,ids),['p2']);

// Soft context limits must not cut the current input or split recent exchanges.
assert.equal(contextBudget('你好').tier,'light');
assert.equal(contextBudget('嗯').tier,'standard');
assert.equal(contextBudget('好',['刚才有误会']).tier,'extended');
assert.equal(contextBudget('你还记得吗').tier,'extended');
const historyRows=Array.from({length:40},(_,i)=>[{role:'user',content:(i===0?'陶艺约定':'普通话题')+'甲'.repeat(1100)},{role:'assistant',content:'乙'.repeat(1100)}]).flat();
historyRows.push({role:'user',content:'陶艺约定'+'丙'.repeat(100)});
const selection=budgetChatHistory(historyRows,'陶艺约定',contextBudget('你好'));
assert.equal(selection.recent.at(-1),historyRows.at(-1));
assert.equal(selection.recent[0].role,'user');
assert.ok(selection.stats.retainedGroups>=13);
assert.ok(selection.stats.omittedGroups>0);
assert.ok(selection.older.some(r=>r.messages[0].content.includes('陶艺约定')));
assert.equal(historyRows.length,81);
const giant=[{role:'user',content:'巨'.repeat(40000)},{role:'assistant',content:'回复'},{role:'user',content:'现在'}];
assert.deepEqual(budgetChatHistory(giant,'现在',contextBudget('你好')).recent,giant);
assert.equal(budgetChatHistory(giant,'现在',contextBudget('你好')).stats.softLimitExceeded,true);

// Role and device clocks use one instant; daylight saving never changes elapsed time.
const clock=C.roleClock({when:'2026-01-02T02:15:00Z',roleZone:'Asia/Shanghai',deviceZone:'America/Los_Angeles',history:[{role:'assistant',time:'2026-01-02T01:00:00Z'},{role:'user',time:'2026-01-02T02:00:00Z'}]});
assert.equal(clock.roleLocal.date,'2026-01-02');
assert.equal(clock.roleLocal.time,'10:15');
assert.equal(clock.playerDeviceLocal.date,'2026-01-01');
assert.equal(clock.playerDeviceLocal.time,'18:15');
assert.equal(clock.differentCalendarDay,true);
assert.equal(clock.lastCompletedMessage.elapsedMinutes,75);
assert.equal(clock.currentInputFirst.elapsedMinutes,15);
assert.equal(C.localRoleTime('2026-03-08T09:59:00Z','America/Los_Angeles').time,'01:59');
assert.equal(C.localRoleTime('2026-03-08T10:01:00Z','America/Los_Angeles').time,'03:01');
assert.equal(C.roleClock({when:'2026-03-08T10:01:00Z',roleZone:'America/Los_Angeles',deviceZone:'UTC',history:[{role:'assistant',time:'2026-03-08T09:59:00Z'}]}).lastRoleReply.elapsedMinutes,2);
assert.equal(C.validRoleZone('invalid/zone'),null);
assert.equal(C.roleClock({when:'2026-01-01T00:00:00Z',roleZone:'invalid/zone',deviceZone:'UTC'}).roleZoneMode,'invalid-fallback');
assert.equal(C.roleClock({when:'2026-01-01T00:00:00Z',deviceZone:'Asia/Tokyo'}).roleZoneMode,'follow-device');
assert.equal(C.roleClock({when:'2026-01-01T00:00:00Z',history:[{role:'user',time:'2027-01-01T00:00:00Z'}]}).currentInputFirst,null);
assert.equal(compactReplyContext({clock},{clock}).context.clock,undefined);
assert.ok(compactReplyContext({clock},{}).context.clock);

// Natural format and source-only language samples.
assert.deepEqual(C.splitNaturalBubbles('等等，你刚才说什么？\n我没听清。\n\n嗯……'),['等等，你刚才说什么？','我没听清。','嗯……']);
assert.deepEqual(C.splitNaturalBubbles('3.14，OK\r\n真的吗？！'),['3.14，OK','真的吗？！']);
const noSample=C.originalLanguageMaterial({profile:{simulated:[{reply:'AI 造的台词'}]}});
assert.match(noSample,/完整阅读并理解全部原始角色人设/);
assert.match(noSample,/明确规定的语言表达要求.*必须落实/);
assert.ok(!noSample.includes('AI 造的台词'));
assert.ok(!noSample.includes('【补充身份资料与例句 · 玩家原文】'));
const rawLanguage='  不使用句末句号。\n例句：嗯……等我一下\n\n'+('生活场景原始要求与例句\n'.repeat(1600))+'\n生气时不使用感叹号。\n例句：随你  ';
const sample=C.originalLanguageMaterial({persona:'角色：你先去吧',examples:rawLanguage,profile:{original:[{reply:'你先去吧'},{reply:'不存在的台词'}],simulated:[{reply:'AI 造的台词'}]},query:'等我'});
assert.ok(rawLanguage.length>3000);
assert.equal(sample.split('【补充身份资料与例句 · 玩家原文】\n')[1],rawLanguage);
assert.ok(!sample.includes('不存在的台词'));
assert.ok(!sample.includes('AI 造的台词'));
assert.ok(!sample.includes('（节选）'));
assert.equal(sample,C.originalLanguageMaterial({examples:rawLanguage,query:'另一话题'}));
assert.match(sample,/专属语言设定优先于通用表达风格/);

// Layout is an ordering experiment, not a rewrite of cognition or history.
const layoutHistory=[{role:'system',content:'稳定设定与协议'},{role:'user',content:'旧消息'},{role:'assistant',content:'原回复'},{role:'user',content:'本轮'}];
const layoutCoverage={layout:'layered-v1',live:'实时资料',languageMaterial:'原始台词',languageBase:'原有语言原则'};
const layoutResult=C.finalizeReplyLayout(layoutHistory,layoutCoverage,'认知状态','行为决策');
assert.deepEqual(layoutResult.slice(0,-1),layoutHistory);
assert.equal(layoutResult.at(-1).role,'system');
assert.equal(layoutResult.at(-1).content,'实时资料\n\n认知状态\n\n行为决策\n\n原始台词\n\n原有语言原则');
assert.equal(layoutHistory.length,4);
assert.equal(C.finalizeReplyLayout(layoutHistory,{...layoutCoverage,layout:'single-v1'}),layoutHistory);
assert.equal(C.finalizeReplyLayout(layoutHistory,undefined),layoutHistory);
assert.equal(C.finalizeReplyLayout(layoutHistory,layoutCoverage).at(-1).content,'实时资料\n\n原始台词\n\n原有语言原则');
assert.deepEqual(C.replyLayoutStats(layoutResult,layoutCoverage).messageRoles,['system','user','assistant','user','system']);
assert.equal(C.replyLayoutStats(layoutResult,layoutCoverage).systemChars.length,2);

// Spatial continuity must sit after the cognitive behavior decision and history,
// including non-layered requests such as rerolls.
for(const layout of ['single-v1','layered-v1']){
 const result=C.finalizeReplyLayout(layoutHistory,{...layoutCoverage,layout,locationPriority:'已抵达巴黎，未发生离开'},'认知状态','旧判断');
 assert.match(result.at(-1).content,/已抵达巴黎，未发生离开$/);
}
assert.doesNotMatch(C.roleClockInstruction(clock),/两地时间/);
