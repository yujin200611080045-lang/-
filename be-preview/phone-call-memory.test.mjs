import test from 'node:test';
import assert from 'node:assert/strict';
import {appExperienceView,experienceTimelineSnapshot,timelineContextWindow,offlineThread} from './phone-offline.mjs';
import {createHistoryIndex} from './phone-history-index.mjs';

test('a completed call is shared memory, never a pending user bubble',()=>{
 const cutoff=Date.now()-1000;
 const call={id:'c',cid:'r',mid:'m',time:new Date(cutoff-1000).toISOString(),role:'user',content:'[语音通话 · 去电]',callEvent:{duration:'00:35',summaryState:'pending',transcript:[{role:'user',content:'周日一起看画展'},{role:'assistant',content:'我来订票'}]}};
 const history=[call,{...call,id:'hidden',chatHidden:true},{...call,id:'other',mid:'m2'},{...call,id:'otherRole',cid:'r2'},{...call,id:'later',time:new Date(cutoff+500).toISOString()},{...call,id:'missed',callEvent:{result:'未接听',transcript:[]}}];
 const index=createHistoryIndex();
 assert.equal(index.hasUnanswered(history,'r','m'),false);
 assert.equal(index.model(history,'r','m').length,0);
 const read=()=>appExperienceView({roleId:'r',maskId:'m',calls:history,cutoff,historical:true});
 for(const status of ['pending','failed','done']){
  call.callEvent.summaryState=status;
  if(status==='done'){
   call.callEvent.summary='我答应订票，还没有买';
   call.callEvent.summaryAt=new Date(cutoff-500).toISOString();
  }
  const {shared,memory}=read();
  assert.deepEqual(shared.map(r=>r.id),['call:c']);
  assert.match(memory[0].text,/对方："周日一起看画展"/);
  const snapshot=experienceTimelineSnapshot(offlineThread({},'r'),[],{cutoff,sharedRecords:shared});
  const out=timelineContextWindow(snapshot,'嗯',{mode:'online'});
  assert.match(out.text,/此前语音通话/);
  assert.match(out.text,/我："我来订票"/);
  if(status==='done')assert.match(out.text,/还没有买/);
 }
 history.shift();
 assert.equal(read().shared.length,0);
});
