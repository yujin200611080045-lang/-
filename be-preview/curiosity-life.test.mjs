import assert from 'node:assert/strict';
import {reciprocalConversationCue as cue,finalizeReplyLayout} from './cognitive-core.mjs';
import {normalizeLifeUpdate,evolveLife} from './cognitive-life.mjs';
const rows=(...bubbles)=>[{role:'user',content:'我在看电影'},...bubbles.map(content=>({role:'assistant',content})),{role:'user',content:'坠入'}];
for(const line of ['你看什么','你看什么？','展开说说','然后呢','跟我详细说说']){
 const m=rows(line,'我也喜欢电影');
 assert.equal(cue(m),'');
 for(const layout of ['single-v1','layered-v1']){
 const out=finalizeReplyLayout([{role:'system',content:'设定'},...m],{baseVariant:'N2-cn-v1',layout});
 assert.doesNotMatch(JSON.stringify(out),/默认这轮不再索取信息|连续催对方/);
 }
}
for(const line of ['我还在看呢','“你喜欢什么？”','我也喜欢电影','【引用消息】你呢？【回复】我选第一部','[表情包：然后呢]'])assert.equal(cue(rows(line)),'');
const recurring=[...rows('然后呢'),{role:'assistant',content:'还有呢？'},{role:'user',content:'没了'}];
assert.match(cue(recurring),/连续催对方/);
for(const layout of ['single-v1','layered-v1']){
 const out=finalizeReplyLayout([{role:'system',content:'设定'},...recurring],{baseVariant:'N2-cn-v1',layout});
 assert.match(JSON.stringify(out),/听到新细节也可以接着问/);
}
const step=(life,id,data)=>evolveLife(life,{id,time:'2026-12-0'+id+'T12:00:00Z',lifeUpdate:normalizeLifeUpdate(data)});
let life=step(null,'1',{plans:[{action:'create',text:'试一块新面料'}]});
const id=life.plans[0].id;
life=step(life,'2',{plans:[{action:'reschedule',id,dueInMinutes:60}]});
assert.equal(life.plans[0].status,'planned');
life=step(life,'3',{plans:[{action:'complete',id}],personalEvent:'新面料的垂感更好'});
assert.equal(life.plans[0].status,'completed');
assert.equal(life.plans.length,1);
assert.ok(life.events.some(e=>e.kind==='personal'));
