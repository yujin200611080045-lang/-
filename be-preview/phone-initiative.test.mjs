import test from 'node:test';
import assert from 'node:assert/strict';
import {due,parseInitiative} from './phone-initiative.mjs';
import {createModelTasks} from './phone-model-tasks.mjs';
test('respect a decision to wait and do not leak unused message',()=>{
 assert.deepEqual(parseInitiative('{"action":"wait","nextMinutes":347,"message":"unused"}',[]),{minutes:347});
 assert.throws(()=>parseInitiative('{"action":"send","nextMinutes":-1}',[]));
 assert.throws(()=>parseInitiative('{"action":"send","nextMinutes":30,"message":""}',[]));
});
test('suppress recent repeated texts and bound scheduling',()=>{
 const raw='{"action":"send","nextMinutes":1,"message":"刚下课！"}';
 assert.deepEqual(parseInitiative(raw,[{role:'assistant',content:'刚下课'}]),{minutes:15});
 assert.deepEqual(parseInitiative(raw,[]),{minutes:15,text:'刚下课！'});
});
test('rolling budget and model-selected interval both gate the next check',()=>{
 const calls=Array.from({length:12},(_,i)=>100+i);
 assert.equal(due({calls,next:200},201),86400100);
 assert.equal(due({calls,next:200},86400100),200);
 assert.equal(due({calls,next:90000000},202),90000000);
});
test('only opted-in work runs behind hidden page, and still yields to typing',async()=>{
 const queue=createModelTasks({visible:()=>false});
 const normal=new AbortController();
 const background=queue.run(()=>assert.fail(),{background:true,signal:normal.signal});
 const rejected=assert.rejects(background);
 const job=queue.run(signal=>new Promise(resolve=>signal.addEventListener('abort',resolve)),{background:true,allowHidden:true,automatic:true});
 await new Promise(resolve=>setImmediate(resolve));
 queue.cancelAutomatic('hidden',true);
 assert.equal(queue.active(),true);
 queue.cancelAutomatic('typing');
 await assert.rejects(job,{code:'BE_TASK_DEFERRED'});
 normal.abort();await rejected;
});

test('ordinary pauses are bounded and explicit breaks protected',async()=>{
 const {initiativeDelay}=await import('./phone-initiative.mjs');
 for(const reason of ['rest','busy','dnd','other']){
  const plan=parseInitiative(JSON.stringify({action:'wait',reason,nextMinutes:720}),[]);
  assert.equal(initiativeDelay(plan),reason==='other'?180:720);
 }
});


test('initiative carries a creative action only with a real proactive send decision',()=>{
 const phoneAction={app:'creative',action:'create',format:'music',intent:'想录一段新写的原创小样'};
 const plan={action:'send',message:'我录一小段给你听',nextMinutes:90,phoneAction};
 assert.deepEqual(parseInitiative(JSON.stringify(plan),[]).creative,phoneAction);
 assert.equal(parseInitiative(JSON.stringify({...plan,action:'wait'}),[]).creative,undefined);
 assert.equal(parseInitiative(JSON.stringify(plan),[{role:'assistant',content:plan.message}]).creative,undefined);
});
