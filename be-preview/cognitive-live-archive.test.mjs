import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as core,StateStore,parseCognitivePayload,reflectionMessages} from './cognitive-core.mjs';
import {archivedMemory,memoryKey} from './cognitive-memory.mjs';
import {growthRecords,peerRecords,socialArchiveGroups,mergeExperienceRows} from './cognitive-archive-view.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-16T00:00:00Z',later='2026-12-16T00:10:00Z';
test('same API can persist independent evidence-backed memories; reflection only supersedes an explicitly selected item',()=>{
 let h=core.enable(null,scope,true);
 const input={id:'event',source:'chat',time,chatIndex:0,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:'小林今天来找你借书'},{actor:'role',text:'我下午去画画了'}],audit:{parse:'ok'}};
 const raw={event_update:{importance:55,closed:true},experience_candidates:[
  {text:'我下午去画画了。',actor:'role',quote:'我下午去画画了',focus:'self'},
  {text:'我听说小林来找我借书。',actor:'mask',quote:'小林今天来找你借书',focus:'social',person:'小林'},
  {text:'假记录',actor:'mask',quote:'没有说过',focus:'self'}
 ]};
 const parsed=parseCognitivePayload(JSON.stringify(raw));assert.equal(parsed.parse,'ok');
 h=core.commit(h,scope,input,parsed.delta);
 const branch=StateStore.read(h,scope);
 assert.equal(branch.state.memory.length,2);
 const records=core.editableRecords(h,scope,later);
 assert.equal(records.filter(r=>r.collection==='memory').length,2);
 assert.equal(growthRecords(records).length,0); // A self-focused experience is still a memory, not a growth record.
 assert.deepEqual(socialArchiveGroups(records).map(r=>r.name),['小林']);
 assert.equal(peerRecords(records).length,0);
 assert.ok(core.prepare(h,scope,'小林借书',later,1).context.memory.some(r=>r.person==='小林'));
 const plan=core.reflectionPlan(h,scope,true);assert.match(reflectionMessages(plan)[0].content,/replacesMemoryKeys/);
 const original=branch.state.memory[0];
 h=core.commitReflection(h,scope,plan,{id:'reflection',time:later,raw:JSON.stringify({summary:'我整理经历',belief_ops:[],self_review:{assessment:'insufficient',insight:'暂时没有新的反思',sourceIds:[]},memory_candidates:[{text:'我下午专门去画画。',basis:'原文',sourceIds:['event'],replacesMemoryKeys:[memoryKey(original),'fake']}]})});
 const next=StateStore.read(h,scope);
 assert.equal(next.state.memory.length,2);
 const active=archivedMemory(next,later);
 assert.equal(active.length,2);assert.ok(active.some(r=>r.person==='小林'));assert.ok(active.some(r=>r.text==='我下午专门去画画。'));
 const archive=archivedMemory(next,later,{includeConsolidated:true});
 assert.equal(archive.length,3);assert.deepEqual(archive.find(r=>r.text===original.text).consolidatedInto,['reflection']);
 assert.equal(archivedMemory(StateStore.read(core.rewind(h,scope,0,later),scope),later).length,0);
});
test('initial persona only is excluded; social impressions and relationship beliefs stay in peer view',()=>{
 const rec=(collection,row)=>({collection,row,text:row.text});
 const list=[rec('personality',{text:'静态人设',eventId:'init'}),rec('self',{text:'我的改变',eventId:'new'}),rec('beliefs',{text:'对我们的理解',scope:'relationship'}),rec('otherProfile',{text:'对她的印象'})];
 assert.deepEqual(growthRecords(list,{id:'init'}).map(r=>r.text),['我的改变']);
 assert.deepEqual(peerRecords(list,{id:'init'}).map(r=>r.text),['对我们的理解','对她的印象']);
});

test('reader deduplicates identical life and cognitive records by common source without losing revisions or distinct events',()=>{
 const cognitive=[{text:'修订后的经历',rawText:'去上钢琴课',sourceIds:['one'],details:['当时感受：平静']}];
 const life=[{id:'one:personal',text:'去上钢琴课',sourceIds:['one'],meta:'个人生活经历'},{id:'two:personal',text:'去上钢琴课',sourceIds:['two']},{id:'one:other',text:'课后思考',sourceIds:['one']}];
 const rows=mergeExperienceRows(cognitive,life);
 assert.equal(rows.length,3);
 assert.equal(rows[0].text,'修订后的经历');
 assert.deepEqual(rows[0].details,['当时感受：平静','个人生活经历']);
 assert.equal(cognitive[0].details.length,1);
 assert.ok(rows.some(r=>r.id==='two:personal'));
 assert.ok(rows.some(r=>r.id==='one:other'));
});
