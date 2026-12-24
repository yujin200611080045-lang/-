import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C,StateStore as S} from './cognitive-core.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-16T00:00:00Z';
const entry={id:'proactive-message',cid:'r',mid:'m',role:'assistant',content:'今天练琴。',time,proactive:true};
test('delivered proactive message records only role evidence, with no inferred feelings',()=>{
 const h=C.enable(null,scope,true),n=C.recordRoleMessage(h,scope,entry,0,{id:'e1'});
 assert.notEqual(n,h);
 const b=S.read(n,scope),e=b.events[0];
 assert.equal(e.roleMessage,'proactive');assert.deepEqual(e.observed,[{actor:'role',text:entry.content,messageId:entry.id}]);
 assert.equal(e.importance,null);assert.deepEqual(e.emotion,[]);assert.deepEqual(e.relationship,[]);assert.deepEqual(e.motivation,[]);
 assert.equal(b.history[0].replyId,entry.id);assert.equal(b.history[0].applied,true);
 assert.equal(C.recordRoleMessage(n,scope,entry,0,{id:'duplicate'}),n);
 assert.equal(C.recordRoleMessage(h,scope,{...entry,mid:'other'},0,{id:'wrong'}),h);
 assert.equal(C.recordRoleMessage(h,scope,{...entry,role:'user'},0,{id:'wrong'}),h);
 assert.equal(C.recordRoleMessage(C.enable(h,scope,false),scope,entry,0,{id:'off'}).branches[JSON.stringify(['r','m','b'])].events.length,0);
 const plan=C.reflectionPlan(n,scope,true);assert.ok(plan.sourceEventIds.includes('e1'));assert.equal(plan.events[0].roleMessage,'proactive');
 const rewind=C.rewind(n,scope,0,time);
 assert.equal(S.read(rewind,scope).history[0].needsRecompute,true);
 const replay=C.recordRoleMessage(rewind,scope,{...entry,content:'修改后的内容'},0,{id:'e2',replay:true});
 assert.equal(S.read(replay,scope).history.at(-1).applied,true);assert.equal(S.read(replay,scope).events.at(-1).observed[0].text,'修改后的内容');
 const removed=C.rewind(replay,scope,0,time,{removedReplyIds:[entry.id]});
 assert.ok(S.read(removed,scope).history.every(r=>r.invalidated));
 const scheduled=C.recordRoleMessage(h,scope,{...entry,proactive:false,scheduled:true},0,{id:'scheduled'});
 assert.equal(S.read(scheduled,scope).events[0].roleMessage,'scheduled');
});
test('stale reflection fails before rebuilding a plan',()=>{
 const h=C.enable(null,scope,true);
 assert.equal(C.commitReflection(h,scope,{version:-1},{id:'stale',time,raw:'invalid'}),h);
});

// Every bubble gets an independent notification without exposing its ordinal or total.
{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('./phone-role-messages.mjs',import.meta.url),'utf8');
 const start=source.indexOf('async function notifyChatReply('),end=source.indexOf('async function notifyLinked(',start);
 const calls=[];
 const notify=Function('globalThis','registration',source.slice(start,end)+';return notifyChatReply')({Notification:{permission:'granted'}},async()=>({showNotification:async(title,options)=>{calls.push({title,...options})}}));
 await notify({id:'test'},'角色',['a','b','c','d']);
 if(calls.length!==4||calls.some(c=>c.body!=='发来一条消息'||c.title!=='角色')||new Set(calls.map(c=>c.tag)).size!==4)throw Error('Notification count privacy regression');
}
