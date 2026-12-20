import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineContextWindow,offlineOnlineMemory,offlinePresenceInstruction} from './phone-offline.mjs';
const cutoff=Date.parse('2026-12-20T12:00:00Z');
const old={id:'offline:old',source:'offline',time:'2026-12-01T12:00:00Z',text:'在海边弹钢琴',knownText:'在海边弹钢琴'};
const online=Array.from({length:9},(_,i)=>({id:'online:'+i,source:'online',time:'2026-12-20T10:0'+i+':00Z',text:'今天吃早餐'}));
const thread={remembered:[old],messages:[],summaries:[{sourceIds:[old.id],text:'海边弹钢琴'}]};
test('old scene leaves automatic context when later events displace it, not because wall time passes',()=>{
 const snap={rows:[old,...online],cutoff};
 assert.ok(!timelineContextWindow(snap,'早安').ids.includes(old.id));
 const recall=timelineContextWindow(snap,'海边弹钢琴');
 assert.ok(recall.ids.includes(old.id));assert.match(recall.text,/2026-12-01T12:00:00Z/);
 assert.ok(timelineContextWindow({rows:[old],cutoff},'早安').ids.includes(old.id));
 assert.deepEqual(timelineContextWindow({...snap,cutoff:cutoff+90*86400000},'海边弹钢琴'),recall);
});
test('unrelated summaries are not forced and relevant memories retain record labels without elapsed wall time',()=>{
 assert.equal(offlineOnlineMemory(thread,'早安',cutoff,[old]),'');
 const memory=offlineOnlineMemory(thread,'海边弹钢琴',cutoff,[old]);
 assert.match(memory,/非剧情时间/);assert.doesNotMatch(memory,/距本轮约/);
 assert.equal(offlineOnlineMemory(thread,'海边弹钢琴',cutoff+90*86400000,[old]),memory);
 assert.equal(offlineOnlineMemory(thread,'海边弹钢琴',cutoff,[old],{excludeDirectIds:[old.id]}),'');
 assert.equal(thread.remembered.length,1);
});
test('visit continuity follows evidence rather than age and does not assert exact current scene',()=>{
 const state={visit:'ongoing',time:old.time};
 const result=offlinePresenceInstruction(state,cutoff);
 assert.match(result,/没有明确结束依据/);assert.match(result,/不自行假定已经分别或异地/);
 assert.equal(offlinePresenceInstruction(state,cutoff+90*86400000),result);
 assert.match(offlinePresenceInstruction({...state,visit:'ended'},cutoff),/实际结束依据/);
 assert.equal(state.visit,'ongoing');
});
