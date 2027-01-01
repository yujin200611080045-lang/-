import test from 'node:test';
import assert from 'node:assert/strict';
import {EventStore} from '../be-preview/cognitive-core.mjs';
import {appExperienceView,callExperienceRows} from '../be-preview/phone-offline.mjs';

const ended='2026-12-31T10:00:00Z';
const summarized='2026-12-31T10:30:00Z';
const between=Date.parse('2026-12-31T10:15:00Z');
const late=Date.parse('2026-12-31T11:00:00Z');
const scope={roleId:'r',maskId:'m',branchId:'private'};
const call={
 id:'a',cid:'r',mid:'m',time:ended,callEvent:{
  duration:'2:00',summaryState:'done',summaryAt:summarized,summary:'后写的总结专用文字',
  transcript:[{role:'user',content:'黄色雨伞东西放在许愿池旁边。'},
   ...Array.from({length:20},()=>({role:'assistant',content:'接下来我们聊其他内容。'.repeat(30)}))],
 },
};

test('call recall finds a relevant early utterance and excludes future summaries',()=>{
 const query='黄色雨伞放在哪里';
 const replay=callExperienceRows([call],'r','m',between,{historical:true,query})[0];
 assert.match(replay.text,/对方："黄色雨伞/);
 assert.doesNotMatch(replay.text,/后写的总结/);
 const current=callExperienceRows([call],'r','m',late,{historical:true,query})[0];
 assert.match(current.text,/后写的总结/);
 assert.equal(current.summaryAt,summarized);
 const legacy={...call,callEvent:{...call.callEvent,summaryAt:undefined}};
 assert.doesNotMatch(callExperienceRows([legacy],'r','m',late,{historical:true})[0].text,/后写的总结/);
 assert.match(callExperienceRows([legacy],'r','m',late)[0].text,/后写的总结/);
});

test('app provenance stays within scope and private drafts never enter shared history',()=>{
 const draft={id:'creative-draft:1',time:ended,text:'私稿正文'};
 const rows=appExperienceView({...scope,cutoff:late,calls:[call,{...call,id:'b',mid:'other'},{...call,id:'c',chatHidden:true}],works:[draft]});
 assert.deepEqual(rows.shared.map(row=>row.id),['call:a']);
 const evidence=rows.shared[0].provenance;
 assert.deepEqual(evidence.scope,scope);
 assert.equal(evidence.id,'a');
 assert.equal(evidence.visibility,'shared');
 assert.equal(evidence.occurredAt,ended);
 assert.equal(evidence.recordedAt,summarized);
 assert.equal(rows.memory.find(row=>row.id===draft.id).provenance.visibility,'role-only');
});

test('common event ingestion keeps participant evidence separate from reflection or phone records',()=>{
 const event={id:'t',time:ended,source:'chat',visibility:'participated',observed:[{actor:'role',text:'原话'}]};
 const logged=EventStore.append({events:[]},event,scope)[0];
 assert.deepEqual(logged.observed,event.observed);
 assert.equal(logged.provenance.visibility,'shared');
 assert.equal(logged.provenance.evidenceKind,'observed');
 assert.deepEqual(logged.provenance.scope,scope);
 assert.equal(EventStore.append({events:[logged]},event,scope),null);
 const phone=EventStore.append({events:[]},{...event,source:'inspectphone'},scope)[0];
 assert.equal(phone.provenance.visibility,'role-only');
 const reflection=EventStore.append({events:[]},{...event,source:'reflection'},scope)[0];
 assert.equal(reflection.provenance.evidenceKind,'interpretation');
});
