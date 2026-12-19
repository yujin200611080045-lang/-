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
 assert.ok(prompt.includes(affectContinuityRule));assert.match(prompt,/安慰别人也不证明自己的情绪已经恢复/);assert.match(prompt,/若有依据自然快速恢复也可以/);assert.match(prompt,/不要强制冲突/);
 const emotion=[{label:'失落',value:40,basis:'见面落空'}];assert.deepEqual(compactReplyContext({emotion,liveReply:true}).context.emotion,emotion);
});
