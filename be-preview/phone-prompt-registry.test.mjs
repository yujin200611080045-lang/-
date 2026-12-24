import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {promptRegistry,resolvePromptRoute,promptRequestAudit,callSummaryRule} from './phone-prompt-registry.mjs';
const lab=readPhoneSource();
test('registry stable IDs are unique and existing routes are protected during migration',()=>{
 assert.equal(new Set(promptRegistry.map(x=>x.id)).size,promptRegistry.length);
 assert.ok(promptRegistry.every(x=>x.status==='legacy'&&!x.editable));
 assert.equal(resolvePromptRoute('offline-longform').id,'offline.longform');
 assert.equal(resolvePromptRoute('memory-summary').id,'memory.summary');
 assert.equal(resolvePromptRoute('unknown'),null);
});
test('shared chat transport never silently routes group or call into private chat',()=>{
 assert.equal(resolvePromptRoute('chat'),null);
 for(const id of ['chat.private','chat.group','chat.call.turn','chat.call.decision']){
  assert.equal(resolvePromptRoute('chat',id).id,id);
  assert.ok(lab.includes(id));
 }
 assert.equal(resolvePromptRoute('chat','offline.longform'),null);
});
test('request audit is metadata only and leaves messages and private content untouched',()=>{
 const messages=Object.freeze([Object.freeze({role:'system',content:'SECRET PERSONA'}),Object.freeze({role:'user',content:'PRIVATE CHAT'})]);
 const before=JSON.stringify(messages),audit=promptRequestAudit('chat',messages,'chat.private');
 assert.equal(JSON.stringify(messages),before);
 assert.equal(audit.systemChars,14);
 assert.equal(audit.messageCount,2);
 assert.equal(audit.registered,true);
 assert.ok(!/SECRET|PRIVATE CHAT/.test(JSON.stringify(audit)));
 assert.equal(promptRequestAudit('chat',messages).registered,false);
});
test('call summary instruction migration preserves exact original text',()=>{
 assert.equal(callSummaryRule,'根据提供的实际通话文字，以角色本人的第一人称（我）准确记录通话内容、重要信息、约定及未完成事项。assistant 是本人，user 是对方；注意区分对方说过的话、我的感受与已发生的事实，不编造。只输出中文总结。');
 assert.ok(lab.includes('window.__bePromptRegistry?.callSummaryRule??'));
 assert.ok(lab.includes("content:window.__bePromptRegistry?.callSummaryRule??'"+callSummaryRule+"'"));
});
