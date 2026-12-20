import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineContextWindow,offlineOnlineMemory,offlinePresenceInstruction} from './phone-offline.mjs';
const cutoff=Date.parse('2026-12-20T12:00:00Z');
const old={id:'offline:old',source:'offline',time:'2026-12-01T12:00:00Z',text:'在海边弹钢琴',knownText:'在海边弹钢琴'};
const online={id:'online:new',source:'online',time:'2026-12-20T11:30:00Z',text:'今天吃早餐'};
const fresh={id:'offline:new',source:'offline',time:'2026-12-20T10:00:00Z',text:'一起看电影',knownText:'一起看电影'};
const thread={remembered:[old],messages:[],summaries:[{sourceIds:[old.id],text:'海边弹钢琴'}]};
test('old offline experiences do not displace recent chat but relevant recall remains possible',()=>{
 const snap={rows:[old,online],cutoff};
 assert.ok(!timelineContextWindow(snap,'早安').ids.includes(old.id));
 const recall=timelineContextWindow(snap,'海边弹钢琴');
 assert.ok(recall.ids.includes(old.id));assert.match(recall.text,/19 天/);
 assert.ok(timelineContextWindow({rows:[old,fresh,online],cutoff},'早安').ids.includes(fresh.id));
});
test('unrelated old summary is not forced; related summary has original dates and direct duplicates are excluded',()=>{
 assert.equal(offlineOnlineMemory(thread,'早安',cutoff,[old]),'');
 assert.match(offlineOnlineMemory(thread,'海边弹钢琴',cutoff,[old]),/19 天/);
 assert.equal(offlineOnlineMemory(thread,'海边弹钢琴',cutoff,[old],{excludeDirectIds:[old.id]}),'');
 assert.equal(thread.remembered.length,1);
});
test('old location evidence remains historical, not proof of either present proximity or departure',()=>{
 const state={visit:'ongoing',time:old.time};
 const result=offlinePresenceInstruction(state,cutoff);
 assert.match(result,/未经近期确认/);assert.match(result,/不自行假定已经分别或异地/);
 assert.equal(state.visit,'ongoing');
 assert.match(offlinePresenceInstruction({visit:'ongoing',time:fresh.time},cutoff),/仍在持续/);
});
