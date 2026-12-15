import assert from 'node:assert/strict';
import test from 'node:test';
import {CognitiveCore as core,StateStore} from './cognitive-core.mjs';
import {offlineCognition} from './phone-offline.mjs';
import {editSummary} from './memory-summary.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'}, t=n=>new Date(Date.UTC(2026,11,15,0,n)).toISOString();
function fixture(){
 const hub=core.enable(null,scope,true),branch=StateStore.read(hub,scope);
 const event={id:'e',time:t(0),source:'chat',memoryCandidate:{text:'午饭吃了米饭',basis:'当事人陈述'},observed:[]};
 return StateStore.write(hub,scope,{...branch,events:[event],history:[{eventId:'e',version:1,applied:true}],state:{...branch.state,otherProfile:[{id:'p',text:'喜欢米饭',category:'preference',topic:'饮食',status:'active',kind:'reported',confidence:80}],memory:[{...event.memoryCandidate,eventId:'e'}],subconscious:[{id:'l',text:'隐性假设',status:'candidate',strength:60,confidence:60,awareness:10,attentionHint:'关注饮食'}]}});
}
test('revision is branch-bound, preserves source and is read by online and offline context',()=>{
 const hub=fixture(),record=core.editableRecords(hub,scope,t(1)).find(r=>r.collection==='otherProfile');
 const next=core.reviseRecord(hub,scope,record.key,record.text,'偏爱面食',t(1));
 assert.deepEqual(StateStore.read(next,scope).state,StateStore.read(hub,scope).state);
 assert.deepEqual(StateStore.read(next,scope).events,StateStore.read(hub,scope).events);
 assert.equal(core.editableRecords(next,scope,t(2)).find(r=>r.key===record.key).text,'偏爱面食');
 assert.equal(core.editableRecords(next,{...scope,maskId:'other'},t(2)).length,0);
 assert.equal(core.prepare(next,scope,'今天吃什么',t(2)).context.playerCorrections.records[0].revision,'偏爱面食');
 assert.equal(offlineCognition(core.offlineContext(next,scope,'吃饭',t(2))).playerCorrections.records[0].revision,'偏爱面食');
 assert.equal(core.prepare(next,scope,'吃饭',t(0)).context.playerCorrections,undefined);
 assert.throws(()=>core.reviseRecord(next,scope,record.key,record.text,'旧页面保存',t(2)),/已变化/);
 assert.throws(()=>core.reviseRecord(next,scope,record.key,'偏爱面食',' ',t(2)),/有效修订/);
 const restored=core.reviseRecord(next,scope,record.key,'偏爱面食',null,t(3));
 assert.equal(core.prepare(restored,scope,'吃饭',t(4)).context.playerCorrections,undefined);
 assert.equal(core.prepare(restored,scope,'吃饭',t(2)).context.playerCorrections.records[0].revision,'偏爱面食');
});
test('memory archives deduplicate; invalidated evidence and changed understanding do not activate stale correction',()=>{
 let hub=fixture(),rows=core.editableRecords(hub,scope,t(1)),memory=rows.filter(r=>r.collection==='memory');
 assert.equal(memory.length,1);assert.equal(memory[0].row.time,t(0));
 hub=core.reviseRecord(hub,scope,memory[0].key,memory[0].text,'午饭吃了面条',t(1));
 let branch=StateStore.read(hub,scope);
 branch={...branch,history:branch.history.map(r=>({...r,invalidated:'deleted'}))};
 hub=StateStore.write(hub,scope,branch);
 assert.equal(core.prepare(hub,scope,'午饭',t(2)).context.playerCorrections,undefined);
});
test('unaware latent correction does not expose hidden belief; summary edits preserve range',()=>{
 let hub=fixture(),row=core.editableRecords(hub,scope,t(1)).find(r=>r.collection==='subconscious');
 hub=core.reviseRecord(hub,scope,row.key,row.text,'新的隐性假设',t(1));
 assert.equal(core.prepare(hub,scope,'饮食',t(2)).context.playerCorrections,undefined);
 const summaries=[{start:0,end:2,text:'旧记忆'}],edited=editSummary(summaries,'summary:0:2',{expectedText:'旧记忆',text:'新记忆',pinned:true,editedAt:t(2)});
 assert.equal(edited[0].end,2);assert.equal(edited[0].userEdited,true);assert.equal(summaries[0].text,'旧记忆');
});
