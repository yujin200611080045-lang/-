import test from 'node:test';
import assert from 'node:assert/strict';
import {activeAffect,affectContinuityRule,CognitiveCore as core,TimeEngine,compactReplyContext} from './cognitive-core.mjs';
test('older substantial feelings survive newer affect updates without fixed positive or negative labels',()=>{
 const rows=[{label:'失落',value:67,baseline:0,reason:'约好见面但没有见到',eventId:'a'},...Array.from({length:8},(_,i)=>({label:'new'+i,value:5+i,baseline:0,eventId:'e'+i}))];
 const selected=activeAffect(rows);assert.equal(selected.length,6);assert.equal(selected.find(r=>r.label==='失落').value,67);assert.ok(selected.some(r=>r.label==='new7'));assert.equal(rows.length,9);
 assert.equal(activeAffect([{label:'自定义',value:0,baseline:0}])[0].value,0);
});
test('affect projection uses elapsed time, does not invent a persistent negative floor',()=>{
 const state={emotion:[{label:'疲惫',value:80,baseline:0}],motivation:[],subconscious:[]};
 const evolved=TimeEngine.evolve(state,{elapsedMinutes:120,emotionHalfLife:120,evolutionVersion:12});
 assert.equal(activeAffect(evolved.emotion)[0].value,40);assert.equal(state.emotion[0].value,80);
});
test('live reply receives independent affect and appraisal guidance without forced conflict',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'},h=core.enable(null,scope,true);
 const prepared=core.prepare(h,scope,'我睡过头了','2026-12-19T08:00:00Z',undefined,{liveReply:true});
 const prompt=core.replyPrompt(prepared,{}).instruction;
 assert.ok(prompt.includes(affectContinuityRule));assert.match(prompt,/安慰别人也不证明自己的情绪已经恢复/);assert.match(prompt,/若有依据自然快速恢复也可以/);assert.match(prompt,/不要强制冲突/);assert.match(prompt,/不为保持和谐而压低人物实际感受/);assert.match(prompt,/不以礼貌回复推断本人已释怀/);assert.match(prompt,/不要求每次成功调节/);assert.match(prompt,/条件已成立时不要因通用交流规则而忽略/);
 const emotion=[{label:'失落',value:40,basis:'见面落空'}];assert.deepEqual(compactReplyContext({emotion,liveReply:true}).context.emotion,emotion);
});

test('unresolved commitment retains original observations and body state has elapsed time',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'};
 let h=core.enable(null,scope,true);
 const time='2026-12-19T08:00:00Z',later='2026-12-19T09:00:00Z';
 h=core.commit(h,scope,{id:'promise',source:'chat',time,chatIndex:1,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:'我明天去接你',messageId:'u'},{actor:'role',text:'好，我等你',messageId:'a'}],audit:{parse:'ok'}},{appraisal:'约好明天见面',event_update:{importance:70,closed:false},life_update:{body:'旅途疲惫'}});
 const p=core.prepare(h,scope,'我睡过头了',later,undefined,{liveReply:true});
 const pending=p.context.unresolved.find(r=>r.id==='promise');
 assert.equal(pending.status,'awaiting-confirmation');
 assert.equal(pending.time,time);assert.ok(pending.observed.some(r=>r.text==='我明天去接你'));
 assert.equal(p.context.personalLife.body.elapsedMinutes,60);
 assert.match(core.replyPrompt(p,{}).instruction,/道歉、解释、重新安排不等于原约定已经兑现/);
});

test('coping retrieval uses current affect as a bounded self cue, not a fixed personality type',async()=>{
 const {affectSelfRecallCue,affectRegulationRule}=await import('./cognitive-core.mjs');
 const rows=[{label:'失落',value:50,baseline:0,reason:'期待落空',eventId:'e'},{label:'平静',value:50,baseline:50,reason:'无关资料'}];
 const cue=affectSelfRecallCue(rows,new Map([['e',{source:'chat',understanding:'原定见面没有发生'}]]));
 assert.match(cue,/期待落空/);assert.match(cue,/原定见面没有发生/);assert.doesNotMatch(cue,/无关资料/);
 assert.equal(affectSelfRecallCue([{label:'失落',value:2,baseline:0}]),'');
 const scope={roleId:'r',maskId:'m',branchId:'b'},h=core.enable(null,scope,true);
 const p=core.prepare(h,scope,'今天怎么办','2026-12-19T08:00:00Z',undefined,{liveReply:true});
 assert.ok(core.replyPrompt(p,{}).instruction.includes(affectRegulationRule));
});

test('reply and reflection evaluate the role own purpose without equating reassurance with satisfaction',async()=>{
 const {reflectionMessages}=await import('./cognitive-core.mjs');
 const scope={roleId:'r',maskId:'m',branchId:'b'},h=core.enable(null,scope,true);
 const p=core.prepare(h,scope,'抱歉，我没赶上','2026-12-19T08:00:00Z',undefined,{liveReply:true});
 const prompt=core.replyPrompt(p,{}).instruction;
 assert.match(prompt,/不要默认放弃自己的需要/);
 assert.match(prompt,/只有心里想过、没有实施则不填/);
});

test('cognitive activation defaults on only for unconfigured scopes and respects explicit off',()=>{
 const a={roleId:'r',maskId:'m',branchId:'a'},b={roleId:'r',maskId:'other',branchId:'b'};
 assert.equal(core.view(null,a).enabled,false);
 assert.equal(core.view(core.enableForChat(null,a),a).enabled,true);
 const hub=core.enable(null,a,false);
 assert.equal(core.view(hub,a).enabled,false);
 assert.equal(core.view(hub,b).enabled,false);
 assert.equal(core.enableForChat(hub,a),hub);
 assert.equal(core.view(core.enableForChat(hub,b),b).enabled,true);
 assert.equal(core.prepare(hub,a,'你好','2026-12-19T08:00:00Z'),null);
});
test('voice card metrics are committed turn-local data, not current state or fabricated values',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-19T08:00:00Z';
 const input=(id,index)=>({id:'event-'+id,source:'chat',time,chatIndex:index,replyId:id,messageIds:[id],observed:[{actor:'role',text:'嗯',messageId:id}],audit:{parse:'ok'}});
 let hub=core.commit(core.enableForChat(null,scope),scope,input('a',0),{emotion_delta:[{label:'失落',delta:20,reason:'期待落空'}],event_update:{importance:40,closed:true}});
 const first=core.turnMetrics(hub,scope,'a');assert.equal(first.status,'applied');assert.equal(first.metrics.emotion[0].label,'失落');assert.ok(Number.isFinite(first.metrics.emotion[0].value));
 hub=core.commit(hub,scope,input('b',1),{emotion_delta:[{label:'失落',delta:-10,reason:'心情缓和'}],event_update:{importance:30,closed:true}});
 assert.deepEqual(core.turnMetrics(hub,scope,'a'),first);assert.notEqual(core.turnMetrics(hub,scope,'b').metrics.emotion[0].value,first.metrics.emotion[0].value);
 assert.equal(core.turnMetrics(hub,{...scope,maskId:'other'},'a').status,'missing');
 hub=core.commit(hub,scope,{...input('c',2),audit:{parse:'missing',error:'未返回认知'}},null);
 assert.equal(core.turnMetrics(hub,scope,'c').status,'failed');assert.equal(core.turnMetrics(hub,scope,'c').metrics,undefined);
});
