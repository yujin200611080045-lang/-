import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as core} from './cognitive-core.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'},a='2026-12-01T00:00:00Z',b='2026-12-01T00:01:00Z',c='2026-12-01T00:02:00Z';
const delta={appraisal:'因共同经历感到开心',emotion_delta:[{label:'开心',delta:15,reason:'共同赏花'}],event_update:{importance:90,closed:true}};
const offline=(id,when=a)=>({id:'event-'+id,offlineChapterId:id,source:'offline',time:when,witnessRoleId:'r',maskId:'m',branchId:'b',access:'participated',messageIds:['u-'+id,id],observed:[{actor:'mask',messageId:'u-'+id,text:'我喜欢兰花'},{actor:'role',messageId:id,text:'一起赏花真开心'}],audit:{parse:'ok',perceptionVersion:1}});
const chat={id:'chat-event',source:'chat',time:b,chatIndex:1,replyId:'chat-a',messageIds:['chat-u','chat-a'],observed:[{actor:'mask',text:'回家吧'},{actor:'role',text:'好'}],audit:{parse:'ok'}};
test('shared state, audit, scope, reflection, historical read, deduplication',()=>{
 let hub=core.enable(null,scope,true);
 hub=core.commit(hub,scope,offline('chapter'),delta);
 assert.equal(core.commit(hub,scope,{...offline('chapter'),id:'duplicate'},delta),hub);
 assert.equal(core.commit(hub,scope,{...offline('wrong'),maskId:'other'},delta),hub);
 assert.ok(core.view(hub,scope).state.emotion.length);
 assert.equal(core.prepare(hub,scope,'兰花',b,0).context.recentSituations[0].source,'offline');
 const plan=core.reflectionPlan(hub,scope,true);
 assert.equal(plan.events[0].source,'offline');
 assert.deepEqual(plan.otherEvidence[0].messages,['我喜欢兰花']);
 assert.deepEqual(core.offlineContext(hub,scope,'兰花',a,{}, {historical:true,chapterId:'chapter'}).recentSituations,[]);
 assert.ok(core.offlineContext(hub,scope,'兰花',b,{}).recentSituations.length);
 hub=core.commit(hub,scope,chat,{event_update:{importance:35,closed:true}});
 const corrected=core.invalidateOffline(hub,scope,['chapter'],c);
 const state=core.view(corrected,scope);
 assert.deepEqual(state.state.emotion,[]);
 assert.equal(state.history[0].discarded,true);
 assert.equal(state.history[1].needsRecompute,true);
 assert.equal(state.events[1].observed[0].text,'回家吧');
 assert.deepEqual(core.prepare(corrected,scope,'兰花',c,2).context.recentSituations,[]);
});
test('invalid fast data stays as evidence without altering state; chat rewind invalidates downstream chapters',()=>{
 let hub=core.enable(null,scope,true);
 hub=core.commit(hub,scope,chat,{event_update:{importance:35,closed:true}});
 hub=core.commit(hub,scope,offline('bad',c),{event_update:{importance:'invalid'}});
 let branch=core.view(hub,scope);
 assert.equal(branch.history[1].applied,false);
 assert.equal(branch.events[1].audit.parse,'invalid');
 assert.ok(core.reflectionPlan(hub,scope,true).sourceEventIds.includes('event-bad'));
 const rewound=core.rewind(hub,scope,1,c);
 assert.equal(core.view(rewound,scope).history[1].discarded,true);
});
test('legacy unclassified offline event remains in audit, not fresh reflection or observed context',()=>{
 let hub=core.enable(null,scope,true);
 const legacy={...offline('legacy'),audit:{parse:'ok'},observed:[{actor:'mask',text:'私下想法不应被重读'}]};
 hub=core.commit(hub,scope,legacy,delta);
 assert.equal(core.view(hub,scope).events.length,1);
 assert.equal(core.reflectionPlan(hub,scope,true),null);
 assert.equal(core.offlineContext(hub,scope,'私下想法',b,{}).recentSituations.length,0);
});

test('ongoing meeting uses scene time, new meeting and intervening online events use real time',()=>{
 let hub=core.enable(null,scope,true);
 hub=core.commit(hub,scope,offline('chapter'),delta);
 const later='2026-12-02T00:00:00Z';
 assert.equal(core.offlineContext(hub,scope,'继续',later,{}, {sceneChapterIds:['chapter']}).time.elapsedMinutes,0);
 assert.equal(core.offlineContext(hub,scope,'过了30分钟',later,{}, {sceneChapterIds:['chapter'],sceneElapsedMinutes:30}).time.elapsedMinutes,30);
 assert.equal(core.offlineContext(hub,scope,'后来',later,{}, {sceneChapterIds:['chapter','missing'],sceneElapsedMinutes:10,sceneElapsedByChapter:{chapter:40,missing:10}}).time.elapsedMinutes,40);
 assert.ok(core.offlineContext(hub,scope,'新见面',later,{}, {sceneChapterIds:[]}).time.elapsedMinutes>0);
 hub=core.commit(hub,scope,chat,{event_update:{importance:35,closed:true}});
 assert.ok(core.offlineContext(hub,scope,'继续',later,{}, {sceneChapterIds:['chapter']}).time.elapsedMinutes>0);
});

test('mixed offline/online recovery rewinds to the same checkpoint and never invalidates unrelated app events silently',()=>{
 let hub=core.enable(null,scope,true);
 hub=core.commit(hub,scope,offline('first',a),delta);
 hub=core.commit(hub,scope,chat,{event_update:{importance:35,closed:true}});
 hub=core.commit(hub,scope,offline('last',c),delta);
 const rewound=core.rewindOfflineRecovery(hub,scope,b);
 const rows=core.view(rewound,scope).history;
 assert.equal(rows[0].invalidated,null);
 assert.equal(rows[1].needsRecompute,true);
 assert.equal(rows[2].discarded,true);
 assert.equal(core.offlineReflectionProgress(rewound,scope,['first']).pending,1);
 let replayed=core.commit(rewound,scope,{...chat,id:'chat-replay',replay:true},{event_update:{importance:35,closed:true}});
 replayed=core.commit(replayed,scope,{...offline('last',c),id:'last-replay'},delta);
 const result=core.view(replayed,scope);
 assert.deepEqual(result.history.filter(r=>!r.invalidated).map(r=>r.eventId),['event-first','chat-replay','last-replay']);
 assert.ok(!result.history.some(r=>r.needsRecompute));
 const other=core.commit(hub,scope,{id:'music',source:'music',time:'2026-12-01T00:05:00Z',witnessRoleId:'r',maskId:'m',branchId:'b',access:'participated',messageIds:['music'],observed:[{actor:'role',text:'听音乐'}]},{});
 assert.throws(()=>core.rewindOfflineRecovery(other,scope,b),/其他应用/);
});

test('offline actual behavior is reviewed without a fabricated decision; habits count meetings not real waiting time',()=>{
 let hub=core.enable(null,scope,true);
 const commit=(id,when,sceneId)=>{
  const e=offline(id,when);
  e.offlineSceneId=sceneId;
  e.audit.offlineBehavior={status:'quoted-self-report',action:'respond',intention:'分享赏花感受',reason:'共同赏花',quote:'一起赏花真开心',motives:[],deferred:[]};
  hub=core.commit(hub,scope,e,delta);
  const plan=core.reflectionPlan(hub,scope,true);
  assert.deepEqual(plan.requiredBehaviorIds,[e.id]);
  assert.equal(plan.events[0].behaviorDecision,null);
  assert.equal(plan.events[0].offlineBehavior.status,'quoted-self-report');
  const existing=plan.behaviorHabits?.[0];
  const raw=JSON.stringify({summary:'赏花相处',belief_ops:[],self_review:{assessment:'insufficient',insight:'无新自我认识',sourceIds:[]},other_cognition_ops:[],behavior_feedback:[{sourceEventId:e.id,assessment:'aligned',quote:'一起赏花真开心',observation:'表达了赏花感受',strategyAssessment:'sound',userQuote:'我喜欢兰花',strategyReason:'回应已表达的兴趣'}],habit_observations:[{sourceEventId:e.id,userQuote:'我喜欢兰花',roleQuote:'一起赏花真开心',trigger:'分享兴趣',cue:'喜欢兰花',strategy:'交流感受',...(existing?{patternId:existing.id,strategyId:existing.strategies[0].id}:{})}]});
  hub=core.commitReflection(hub,scope,plan,{id:'reflect-'+id,time:new Date(Date.parse(when)+60000).toISOString(),raw});
 };
 commit('one','2026-12-01T01:00:00Z','meeting-a');
 commit('two','2026-12-01T03:00:00Z','meeting-a');
 commit('three','2026-12-01T03:05:00Z','meeting-b');
 const state=core.view(hub,scope).state;
 assert.equal(state.behaviorFeedback.length,3);
 assert.ok(state.behaviorFeedback.every(r=>r.source==='offline'));
 assert.equal(state.behaviorHabits[0].episodes,2);
 assert.equal(state.behaviorHabits[0].strategies[0].uses,3);
 assert.equal(state.behaviorHabits[0].strategies[0].soundEpisodes,2);
 const next=core.offlineContext(hub,scope,'分享兴趣，喜欢兰花','2026-12-01T03:08:00Z',{});
 assert.equal(next.behaviorHabits[0].episodes,2);
 assert.ok(next.behaviorFeedback.length);
});

test('completed offline reference survives missing witness extraction without invented cognition',()=>{
 const hub=core.enable(null,scope,true);
 const original=offline('source-only',a);
 const sourceOnly={...original,observed:[],audit:{parse:'missing',perceptionVersion:1,experienceCaptured:true}};
 const saved=core.commit(hub,scope,sourceOnly,undefined),branch=core.view(saved,scope);
 assert.notEqual(saved,hub);
 assert.equal(branch.history[0].applied,false);
 assert.deepEqual(branch.events[0].messageIds,original.messageIds);
 assert.deepEqual(branch.events[0].observed,[]);
 assert.deepEqual(branch.state.emotion,[]);
 assert.equal(core.reflectionPlan(saved,scope,true),null);
 assert.equal(core.prepare(saved,scope,'什么',b,1).context.recentSituations.length,0);
 // Source-only rows never authorize an empty successful state change.
 assert.equal(core.commit(hub,scope,{...sourceOnly,audit:{...sourceOnly.audit,parse:'ok'}},delta),hub);
});
