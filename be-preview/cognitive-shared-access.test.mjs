import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C, StateStore as S, recallSelfUnderstanding, roleCognitionContext, compactReplyContext} from './cognitive-core.mjs';
import {archivedMemory,eventMemoryCandidates,memoryCandidates,relatedMemory} from './cognitive-memory.mjs';

const time='2026-12-17T10:00:00Z',when='2026-12-17T11:00:00Z',scope={roleId:'r',maskId:'m',branchId:JSON.stringify(['r','m'])};
test('older relevant self-understanding is available and challenged beliefs are excluded',()=>{
 const rows=[{id:'old',text:'我不愿在演出失败后被评价'},{id:'bad',text:'演出失败就意味着一事无成',originBeliefId:'b'},{id:'new',text:'喜欢安静'},{id:'new2',text:'最近读书'},{id:'new3',text:'喜欢喝茶'}];
 const result=recallSelfUnderstanding({self:rows,beliefs:[{id:'b',status:'contested'}]},'演出失败',3);
 assert.equal(result[0].id,'old');assert.ok(!result.some(x=>x.id==='bad'));
});
test('accepted private phone and offstage events project into existing recall; no cross-scope or future leakage',()=>{
 let hub=C.enable(null,scope,true);
 hub=C.recordOffstage(hub,scope,{id:'o',time,article:{title:'排练',body:'一段已经写完的练习场景。'.repeat(25),summary:'今天参加钢琴排练，遇见了临时停电。',thread:'排练',reason:'排练中断',kind:'milestone',social:[]}});
 hub=C.recordPhoneSocial(hub,scope,{id:'p',time,raw:JSON.stringify({threads:[{name:'林西',context:'朋友',messages:[['contact','周六要去琴房吗'],['role','我会去']]}],social_edges:[]}),roleName:'角色',maskName:'面具'});
 const b=S.read(hub,scope), archive=archivedMemory(b,when);
 assert.ok(archive.some(x=>x.source==='offstage'&&x.text.includes('停电')));
 assert.ok(archive.some(x=>x.source==='inspectphone'&&x.kind==='reported'&&x.text.includes('林西')));
 assert.equal(archivedMemory(b,'2026-12-16T00:00:00Z').length,0);
 assert.ok(!archivedMemory({...b,history:b.history.map(h=>h.eventId==='o'?{...h,invalidated:true}:h)},when).some(x=>x.eventId==='o'));
 const context=C.prepare(hub,scope,'钢琴排练停电',when,undefined,{}).context;
 assert.ok(context.memory.some(x=>x.source==='offstage'));
 assert.equal(C.prepare(hub,{...scope,maskId:'other',branchId:'other'},'钢琴排练停电',when,undefined,{}),null);
});
test('live prompt carries one evidence-linked memory without promoting unrelated candidates',()=>{
 const hub=C.enable(null,scope,true);
 const memory=[{id:'a',eventId:'a',sourceIds:['source'],time,text:'钢琴排练遇到停电'},{id:'b',eventId:'b',sourceIds:['source'],time,text:'因此接受了不完美'},{id:'c',eventId:'c',time,text:'昨天去买水果'}];
 const prepared=C.prepare(hub,scope,'钢琴排练停电',when,undefined,{memory});
 assert.ok(prepared.context.memory.some(x=>x.text.includes('不完美')&&x.association?.type==='shared-source'));
 assert.equal(prepared.context.memory.filter(x=>x.association).length,1);
 assert.ok(!prepared.context.memory.some(x=>x.text.includes('水果')));
 const compact=compactReplyContext(prepared.context).context;
 assert.ok(compact.memory.some(x=>x.association));
 assert.ok(!compact.experienceCandidates);
 assert.ok(compact.cognitionUse);
 const projection=roleCognitionContext(prepared.context,['memory']);
 assert.equal(projection.memory,undefined);assert.ok(projection.cognitionUse);assert.equal(projection.personality.original,undefined);
});
