import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedState,linkedTransition,parseLinkedAction,linkedIncoming,linkedRolePrompt} from './phone-linked-accounts.mjs';
const time='2026-12-17T01:00:00Z',space={status:'active',inviteId:'one',openedAt:time,mealBook:{x:1}};
test('active space grants virtual account access, including old link states; no separate approval',()=>{
 for(const status of [undefined,'pending','declined','revoked']){
  const old={...space,linkedPhone:status?{status,id:'old',roleOpen:true}:undefined};
  const r=linkedState(old);assert.equal(r.status,'active');assert.equal(r.id,'space:one');assert.equal(r.roleOpen,false);assert.equal(r.linkedAt,time);
 }
 assert.equal(linkedState({...space,status:'pending'}),null);
 assert.equal(linkedState({...space,status:'cancelled',linkedPhone:{status:'active',id:'x',linkedAt:time}}),null);
 assert.equal(linkedTransition(space,'user','invite',{time}),null);
 assert.equal(linkedTransition(space,'role','accept',{time}),null);
 assert.equal(linkedTransition(space,'role','open',{time,expectedId:'wrong'}),null);
 assert.equal(parseLinkedAction('[[LINK_ACCEPT]]',space).action,undefined);
 assert.equal(parseLinkedAction('[[LINK_REVOKE]]',space).content,'');
});
test('switching opens only virtual messages; closing retains space grant and inactive space removes it',()=>{
 const inbox=[{name:'朋友',time:'2026-12-17T02:00:00Z',text:'秘密正文'}];
 const open=linkedTransition(space,'role','open',{time,expectedId:'space:one'});
 assert.equal(open.mealBook,space.mealBook);assert.equal(open.linkedPhone.roleOpen,true);
 assert.ok(!linkedRolePrompt(space,inbox).includes('秘密正文'));
 assert.ok(linkedRolePrompt(open,inbox).includes('秘密正文'));
 assert.equal(parseLinkedAction('[[LINK_OPEN]]',space).action,'open');
 assert.equal(parseLinkedAction('[[LINK_OPEN]]',space,false).action,undefined);
 assert.equal(parseLinkedAction('[[LINK_OPEN]][[LINK_CLOSE]]',space).action,undefined);
 const closed=linkedTransition(open,'role','close',{time});assert.equal(linkedState(closed).status,'active');assert.equal(linkedState(closed).roleOpen,false);
 assert.equal(linkedRolePrompt({...open,status:'cancelled'},inbox),'');
 assert.equal(linkedState({...space,linkedPhone:{status:'active',id:'existing',linkedAt:time,roleOpen:true}}).id,'existing');
});
test('only post-link incoming records generate notices, never seen records or outgoing messages',()=>{
 const threads=[{personId:'a',name:'同学',messages:[{id:'old',sender:'contact',time:'2026-12-16T01:00:00Z',text:'旧'},{id:'1',sender:'contact',time:'2026-12-17T02:00:00Z',text:'新'},{id:'2',sender:'role',time:'2026-12-17T02:00:00Z',text:'回复'}]}];
 assert.deepEqual(linkedIncoming(threads,time).map(x=>x.id),['1']);assert.deepEqual(linkedIncoming(threads,time,['1']),[]);
});

test('bound chat account data is injected only when the role has switched into it',()=>{
 const account={profile:{name:'绑定面具'},contacts:[{name:'联系人甲'}],groups:[{name:'群聊甲',recent:[{text:'群消息正文'}]}],moments:[{text:'朋友圈正文'}],recentMessages:[{text:'私聊正文'}]};
 const open=linkedTransition(space,'role','open',{time});
 assert.ok(!linkedRolePrompt(space,[],true,account).includes('群消息正文'));
 const prompt=linkedRolePrompt(open,[],true,account);
 for(const word of ['绑定面具','联系人甲','群消息正文','朋友圈正文','私聊正文'])assert.ok(prompt.includes(word));
 assert.equal(linkedRolePrompt({...open,status:'cancelled'},[],true,account),'');
});
