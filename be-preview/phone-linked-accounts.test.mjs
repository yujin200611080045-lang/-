import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedTransition,parseLinkedAction,linkedIncoming,linkedRolePrompt} from './phone-linked-accounts.mjs';
const time='2026-12-17T01:00:00Z',space={status:'active',mealBook:{x:1}},pending=linkedTransition(space,'user','invite',{id:'one',time}),active=linkedTransition(pending,'role','accept',{time,expectedId:'one'});
test('link requires independent role acceptance; stale or duplicate actions cannot grant access',()=>{
 assert.equal(linkedTransition({status:'pending'},'user','invite',{id:'x',time}),null);
 assert.equal(linkedTransition(pending,'user','accept',{time}),null);
 assert.equal(linkedTransition(pending,'role','accept',{time,expectedId:'other'}),null);
 assert.equal(active.linkedPhone.status,'active');assert.equal(active.mealBook,space.mealBook);
 assert.equal(parseLinkedAction('同意\n[[LINK_ACCEPT]]',pending).action,'accept');
 assert.equal(parseLinkedAction('[[LINK_ACCEPT]]',pending,false).action,undefined);
 assert.equal(parseLinkedAction('[[LINK_ACCEPT]] [[LINK_DECLINE]]',pending).action,undefined);
});
test('closed account shows notices only; open account reveals messages and revocation removes access',()=>{
 const inbox=[{name:'朋友',time:'2026-12-17T02:00:00Z',text:'秘密正文'}];
 const open=linkedTransition(active,'role','open',{time,expectedId:'one'}),revoked=linkedTransition(open,'user','revoke',{time});
 assert.ok(!linkedRolePrompt(active,inbox).includes('秘密正文'));
 assert.ok(linkedRolePrompt(open,inbox).includes('秘密正文'));
 assert.equal(revoked.linkedPhone.roleOpen,false);assert.equal(linkedRolePrompt(revoked,inbox),'');
 assert.equal(parseLinkedAction('[[LINK_OPEN]]',revoked).action,undefined);
});
test('only post-link incoming records generate notices, never seen records or outgoing messages',()=>{
 const threads=[{personId:'a',name:'同学',messages:[{id:'old',sender:'contact',time:'2026-12-16T01:00:00Z',text:'旧'},{id:'1',sender:'contact',time:'2026-12-17T02:00:00Z',text:'新'},{id:'2',sender:'role',time:'2026-12-17T02:00:00Z',text:'回复'}]}];
 assert.deepEqual(linkedIncoming(threads,time).map(x=>x.id),['1']);
 assert.deepEqual(linkedIncoming(threads,time,['1']),[]);
});
