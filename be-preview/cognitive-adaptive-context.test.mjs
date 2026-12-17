import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C,compactReplyContext,recallLiveBeliefs} from './cognitive-core.mjs';
import {livePhoneSocialContext,phoneSocialContext} from './cognitive-phone-social.mjs';
import {recallOtherProfile} from './cognitive-other.mjs';
const time='2026-12-17T00:00:00Z',when='2026-12-17T01:00:00Z';
const event=(id,name,time,words)=>({id,source:'inspectphone',time,phoneThreads:[{personId:name,name,context:'朋友',messages:words.map(text=>({sender:'contact',text}))}]});
const events=[event('a','林西',time,Array.from({length:10},(_,i)=>'钢琴排练'+i)),event('b','韩青','2026-12-17T00:30:00Z',['买水果']),event('c','林西','2026-12-18T00:00:00Z',['未来事件']),event('d','林西','2026-12-17T00:40:00Z',['失效事件'])];
const branch={events,history:events.map(x=>({eventId:x.id,invalidated:x.id==='d'}))};
test('live phone projection is bounded, relevant, and excludes future and invalidated events',()=>{
 const rows=livePhoneSocialContext(branch,'钢琴排练',when);
 assert.deepEqual(rows.map(r=>r.name),['林西']);
 assert.equal(rows[0].messages.length,6);
 assert.ok(rows[0].messages.every(m=>!m.text.includes('事件')));
 assert.equal(livePhoneSocialContext(branch,'早安',when).length,0);
 assert.equal(livePhoneSocialContext(branch,'韩青呢',when)[0].name,'韩青');
 assert.equal(phoneSocialContext(branch,'早安',4,when).length,2);
});
test('ordinary claims retain one background item instead of filling all slots',()=>{
 const claims=Array.from({length:5},(_,i)=>({id:String(i),text:i===0?'钢琴排练':'水果'+i,status:'active',topic:i===0?'钢琴':'水果',category:'interest',evidence:[]}));
 assert.deepEqual(recallLiveBeliefs(claims,'钢琴排练').map(x=>x.id),['0','4']);
 assert.deepEqual(recallOtherProfile(claims,'钢琴排练',5,'',{liveReply:true}).map(x=>x.id),['0','4']);
 assert.equal(recallOtherProfile(claims,'钢琴排练',5).length,5);
});
test('live projection omits empty optional sections without changing audit context or essential identity',()=>{
 const ctx={liveReply:true,phoneSocial:[],selfReviews:[],memory:[{id:'a',text:'记忆'}],relationships:{current:{confirmedIdentity:'朋友'}},explicitSignals:[{kind:'boundary'}]};
 const {context,stats}=compactReplyContext(ctx);
 assert.equal(context.phoneSocial,undefined);
 assert.equal(context.selfReviews,undefined);
 assert.equal(context.liveReply,undefined);
 assert.equal(context.memory.length,1);
 assert.equal(context.relationships.current.confirmedIdentity,'朋友');
 assert.equal(context.explicitSignals.length,1);
 assert.equal(stats.phoneThreads,0);
 assert.ok(Array.isArray(ctx.phoneSocial));
 assert.ok(Array.isArray(compactReplyContext({...ctx,liveReply:false}).context.phoneSocial));
});
test('live preparation still exposes recalled memory and keeps original core persona',()=>{
 const scope={roleId:'r',maskId:'m',branchId:JSON.stringify(['r','m'])},hub=C.enable(null,scope,true);
 const prepared=C.prepare(hub,scope,'钢琴排练',when,undefined,{persona:'角色热爱音乐。',memory:[{id:'a',text:'钢琴排练停电',time}],liveReply:true,recallSituations:[]});
 assert.ok(prepared.context.memory.some(x=>x.text.includes('停电')));
 const projected=compactReplyContext(prepared.context).context;
 assert.equal(projected.personality.original,'角色热爱音乐。');
 assert.equal(projected.phoneSocial,undefined);
 assert.ok(C.replyPrompt(prepared,{}).stateBlock.includes('钢琴排练停电'));
});
