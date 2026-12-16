import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as core,StateStore,reflectionMessages} from './cognitive-core.mjs';
import {eventMemoryCandidates,archivedMemory} from './cognitive-memory.mjs';
import {archiveChronology,archiveFormatter,groupArchiveRows} from './cognitive-archive-view.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'};
const t=n=>new Date(Date.UTC(2026,11,15,15,50+n)).toISOString();
test('multiple independently sourced memories persist, recall, audit and rewind without duplicate legacy first item',()=>{
 let hub=core.enable(null,scope,true);
 for(let i=0;i<2;i++){
  const time=t(i*20),context=core.prepare(hub,scope,'交流',time,i).context;
  hub=core.commit(hub,scope,{id:'e'+i,source:'chat',time,chatIndex:i,replyId:'a'+i,messageIds:['u'+i,'a'+i],observed:[{actor:'mask',text:i===0?'我喜欢雨天':'我去买了陶瓷杯',messageId:'u'+i}],audit:{parse:'ok',context}},{appraisal:'我认真听了她的话',event_update:{importance:65,closed:true}});
 }
 const plan=core.reflectionPlan(hub,scope,true);
 assert.match(reflectionMessages(plan)[0].content,/memory_candidates/);
 const memories=[{text:'我知道她喜欢雨天',basis:'她明确告诉我',sourceIds:['e0']},{text:'我听她说去买了陶瓷杯',basis:'她说过',sourceIds:['e1']},{text:'无效',basis:'无效',sourceIds:['invented']},{text:'我知道她喜欢雨天',basis:'重复',sourceIds:['e0']},null];
 hub=core.commitReflection(hub,scope,plan,{id:'ref',time:t(30),raw:JSON.stringify({summary:'我了解到两件不同的事',belief_ops:[],self_review:{assessment:'insufficient',insight:'我暂时没有新反思',sourceIds:[]},memory_candidates:memories,memory_candidate:{text:'不得重复',basis:'旧字段',sourceIds:['e0']}})});
 const branch=StateStore.read(hub,scope),ref=branch.events.at(-1);
 assert.equal(eventMemoryCandidates(ref).length,2);
 assert.equal(branch.state.memory.length,2);
 assert.equal(ref.audit.changes.find(r=>r.key==='memory').after.length,2);
 const archive=archivedMemory(branch,t(31));
 assert.deepEqual(archive.map(r=>r.occurredAt),[t(0),t(20)]);
 assert.ok(archive.every(r=>r.time===t(30)));
 assert.equal(core.editableRecords(hub,scope,t(31)).filter(r=>r.collection==='memory').length,2);
 assert.ok(core.prepare(hub,scope,'陶瓷杯',t(31),2).context.memory.some(r=>r.text.includes('陶瓷杯')&&r.occurredAt===t(20)));
 assert.equal(core.memoryArchive(core.rewind(hub,scope,0,t(32)),scope,t(32)).length,0);
});
test('chronology distinguishes source event time, review time, corrections and unknown dates',()=>{
 const before=t(0),after=t(20),review=t(30);
 const view={events:[{id:'a',time:before,source:'chat'},{id:'b',time:after,source:'offline'},{id:'ref',time:review,source:'reflection'}],history:['a','b','ref'].map(eventId=>({eventId,applied:true}))};
 const project=archiveChronology(view),f=archiveFormatter('Asia/Shanghai');
 const a=project({eventId:'ref',sourceIds:['a']},{experience:true,correction:{time:t(35)}}),b=project({eventId:'ref',sourceIds:['b']},{experience:true}),c=project({text:'旧档无日期'});
 assert.equal(a.time,before);assert.equal(a.recorded,review);assert.equal(a.corrected,t(35));
 assert.equal(project({eventId:'ref'},{experience:true}).occurredAt,null);
 const rows=[{...a,text:'早'},{...c,text:'未知'},{...b,text:'晚'}];
 const grouped=groupArchiveRows(rows,f,30);
 assert.deepEqual(grouped.groups.flatMap(x=>x.rows.map(r=>r.text)),['晚','早','未知']);
 assert.notEqual(grouped.groups[0].day,grouped.groups[1].day);assert.equal(grouped.groups.at(-1).day,'时间未记录');
 assert.equal(groupArchiveRows(rows,f,1).total,3);assert.equal(groupArchiveRows(rows,f,1).groups[0].rows.length,1);
 assert.equal(project({eventId:'ref',evidence:[{reflectionId:'ref',eventId:'a'}]}).time,review);
});
