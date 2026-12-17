import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCommissionRequest,parseCommissionPlan,revealedCommissions,commissionSceneInstruction,startCommission,parseCommissionStep,applyCommissionStep,commissionClueInstruction,pendingCommission,commissionMemoryMaterials} from './phone-love-commission.mjs';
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

test('staged commissions require actual consultation history and never expose pending archives',()=>{
 let r=startCommission(record);
 assert.equal(r.timeline.length,2);assert.equal(r.phase,'consultation');
 assert.equal(commissionSceneInstruction(r,[cue]),'');
 const t='2026-12-18T02:00:00Z',step=parseCommissionStep(JSON.stringify({action:'advance',nextMinutes:1,messages:[{sender:'role',text:'再改一版'},{sender:'advisor',text:'好，明天确认'}],note:'不想太隆重',clue:{channel:'chat',text:'你最近有没有想听的曲子'}}),r,t);
 assert.equal(step.minutes,1440);r=applyCommissionStep(r,{...step,revision:{setup:'修订后方案'}},t);assert.equal(r.plan.setup,'修订后方案');assert.equal(r.revisions.length,2);
 assert.equal(r.phase,'design');assert.equal(r.timeline.length,4);assert.equal(r.notes.length,1);
 assert.ok(commissionClueInstruction(r,'chat',[]).includes(step.clue.text));
 const clueRow={id:'clue-chat',time:'2026-12-18T03:00:00Z',role:'assistant',channel:'chat',content:step.clue.text};
 assert.equal(commissionClueInstruction(r,'chat',[clueRow]),'');
 assert.equal(revealedCommissions([r],[clueRow,reveal]).length,0);
 r=applyCommissionStep(r,{action:'advance',messages:[],note:'',clue:null},'2026-12-19T02:00:00Z');
 r=applyCommissionStep(r,{action:'advance',messages:[],note:'',clue:null},'2026-12-20T02:00:00Z');
 const later={...reveal,time:'2026-12-21T03:00:00Z'};
 const archive=revealedCommissions([r],[clueRow,later]);assert.equal(archive.length,1);assert.equal(archive[0].cue.channel,'chat');assert.equal(archive[0].timeline.length,4);
 assert.equal(pendingCommission([r],[clueRow,later]),null);assert.equal(commissionMemoryMaterials([r],[clueRow]).length,0);assert.equal(commissionMemoryMaterials([r],[clueRow,later]).length,1);
});
