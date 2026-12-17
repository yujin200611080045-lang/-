import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C,roleCognitionCue,selectRoleRecords,recallSelfUnderstanding} from './cognitive-core.mjs';
import {rankCognitiveRecords} from './cognitive-retrieval.mjs';
import {relatedMemory} from './cognitive-memory.mjs';
const q='钢琴排练',cue='演出失败以后不愿登台',rows=[{id:'current',text:'钢琴排练'},{id:'context',text:cue},{id:'none',text:'买水果'}];
const card={text:cue,match:'wording',primaryScore:6,memoryId:'m1',memoryMeta:{},topics:[]};
test('contextual cues preserve direct priority and exclude unrelated records',()=>{
 const ranked=rankCognitiveRecords(rows,q,r=>r.text,Infinity,{contextQuery:cue});
 assert.deepEqual(ranked.map(r=>r.row.id),['current','context']);
 assert.equal(ranked[1].match,'context');
 assert.equal(roleCognitionCue(q,'',[card]),cue);
 assert.equal(roleCognitionCue(q,'',[{...card,match:'topic'}]),'');
 assert.equal(roleCognitionCue(q,'',[{...card,kind:'inference'}]),'');
 assert.equal(roleCognitionCue('甲'.repeat(901),cue,[]),'');
});
test('core baseline retained; contested belief-derived self records are not revived',()=>{
 assert.deepEqual(selectRoleRecords([{id:'fixed',text:'原有人格'},...rows],q,3,cue,1).map(r=>r.id),['fixed','current','context']);
 assert.deepEqual(recallSelfUnderstanding({self:[{id:'bad',text:cue,originBeliefId:'b'},...rows],beliefs:[{id:'b',status:'contested'}]},q,3,cue).map(r=>r.id),['current','context','none']);
});
test('association selection excludes already recalled cards',()=>{
 const ranked=['a','b','c'].map((memoryId,i)=>({memoryId,sourceIds:['shared'],score:i,text:'钢琴排练'}));
 const result=relatedMemory(ranked,[ranked[0]],{history:[],events:[]},'2026-12-17T00:00:00Z',{includeTopicOverlap:false,excludeIds:['a','b']});
 assert.deepEqual(result.map(r=>r.row.memoryId),['c']);
});
test('formal preparation skips retired planning material and still injects live memory',()=>{
 const scope={roleId:'r',maskId:'m',branchId:JSON.stringify(['r','m'])},time='2026-12-17T00:00:00Z';
 const hub=C.enable(null,scope,true);
 const memory=[{id:'a',eventId:'a',time,text:'钢琴排练时曾经演出失败'},{id:'b',eventId:'b',time,text:'买水果'}];
 const prepared=C.prepare(hub,scope,q,'2026-12-17T01:00:00Z',undefined,{memory,liveReply:true,recallSituations:[]});
 assert.equal(prepared.context.experienceCandidates.length,0);
 assert.equal(prepared.context.influencePaths,undefined);
 assert.ok(prepared.context.memory.some(r=>r.text.includes('演出失败')));
 assert.ok(C.replyPrompt(prepared,{}).stateBlock.includes('演出失败'));
});
