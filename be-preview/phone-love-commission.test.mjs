import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCommissionRequest,parseCommissionPlan,revealedCommissions,commissionSceneInstruction} from './phone-love-commission.mjs';
const plan=parseCommissionPlan(JSON.stringify({title:'惊喜',reply:'准备回信',setup:'准备礼物',cue:'他把一张蓝色纸片收进抽屉',reveal:'他取出亲手装订的画册送给她',conditions:'一起在家时'}));
const record={id:'p1',createdAt:'2026-12-17T01:00:00Z',requestedAt:'2026-12-17T00:59:00Z',brief:'秘密委托',plan};
const ch=(id,time,content,role='assistant',truncated=false)=>({id,time,content,role,truncated});
const cue=ch('1','2026-12-17T02:00:00Z',plan.cue),reveal=ch('2','2026-12-17T03:00:00Z',plan.reveal);
test('archive unlocks only after a later accepted chapter and an earlier real clue',()=>{
 assert.equal(revealedCommissions([record],[]).length,0);
 assert.equal(revealedCommissions([record],[cue]).length,0);
 assert.equal(revealedCommissions([record],[ch('0','2026-12-17T00:00:00Z',plan.cue),reveal]).length,0);
 assert.equal(revealedCommissions([record],[{...cue,content:plan.cue+plan.reveal}]).length,0);
 assert.equal(revealedCommissions([record],[cue,{...reveal,role:'user'}]).length,0);
 assert.equal(revealedCommissions([record],[cue,{...reveal,truncated:true}]).length,0);
 assert.equal(revealedCommissions([record],[{...cue,content:'改写'},reveal]).length,0);
 const rows=revealedCommissions([record,{...record,id:'p2',createdAt:'2026-12-17T04:00:00Z'}],[cue,reveal]);
 assert.equal(rows.length,1);assert.equal(rows[0].reveal.id,'2');assert.equal(rows[0].cue.id,'1');
});
test('pre-reveal prompt cannot expose the reveal and a role may decline a commission',()=>{
 assert.ok(!commissionSceneInstruction(record,[]).includes(plan.reveal));
 assert.ok(commissionSceneInstruction(record,[cue]).includes(plan.reveal));
 assert.equal(commissionSceneInstruction(record,[cue,reveal]),'');
 assert.equal(parseCommissionRequest('{"action":"wait","nextMinutes":120}').minutes,120);
});
